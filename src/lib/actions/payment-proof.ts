"use server";

// Análise do COMPROVANTE do Pix direto pelos admins (ver migração 047 e
// /api/payments/proof). Aprovar = mesmo caminho de um pagamento confirmado
// (processPaymentResult: baixa de estoque, status "Pagamento Confirmado").
// Recusar = o pedido continua aguardando pagamento e o cliente pode enviar
// outro comprovante pela página de pagamento, vendo o motivo.

import { revalidatePath } from "next/cache";
import { requireAdmin, requireAdminWrite } from "@/lib/auth/admin-guard";
import { createServiceClient } from "@/lib/supabase/server";
import { createUntypedServiceClient } from "@/lib/supabase/untyped";
import { sendProofRejectedEmail } from "@/lib/email/notify";
import { processPaymentResult } from "@/lib/payments/process";
import { PROOF_BUCKET, type PaymentProofFile, type PaymentProofStatus } from "@/lib/payments/proof";

export interface AdminPaymentProof {
  status: PaymentProofStatus;
  submittedAt: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  files: (PaymentProofFile & { url: string | null })[];
}

const SIGNED_URL_TTL_SECONDS = 60 * 60; // 1h — renovado a cada abertura do pedido

export async function getPaymentProofAdmin(orderId: string): Promise<AdminPaymentProof> {
  await requireAdmin();
  const service = createUntypedServiceClient();
  const { data } = await service
    .from("orders")
    .select("payment_proof_status, payment_proof_files, payment_proof_submitted_at, payment_proof_reviewed_at, payment_proof_rejection_reason")
    .eq("id", orderId)
    .single();

  const files = ((data?.payment_proof_files as PaymentProofFile[] | null) ?? []);
  const signed = await Promise.all(
    files.map(async (f) => {
      const { data: s } = await service.storage.from(PROOF_BUCKET).createSignedUrl(f.path, SIGNED_URL_TTL_SECONDS);
      return { ...f, url: s?.signedUrl ?? null };
    })
  );

  return {
    status: (data?.payment_proof_status as PaymentProofStatus) ?? "none",
    submittedAt: data?.payment_proof_submitted_at ?? null,
    reviewedAt: data?.payment_proof_reviewed_at ?? null,
    rejectionReason: data?.payment_proof_rejection_reason ?? null,
    files: signed,
  };
}

function revalidateOrder(orderId: string) {
  revalidatePath("/admin/pedidos");
  revalidatePath(`/admin/pedidos/${orderId}`);
  revalidatePath("/admin/dashboard");
}

export async function approvePaymentProof(orderId: string): Promise<{ error?: string }> {
  const guard = await requireAdminWrite();
  if ("error" in guard) return guard;

  const untyped = createUntypedServiceClient();
  const { data: order } = await untyped
    .from("orders")
    .select("payment_proof_status, payment_status")
    .eq("id", orderId)
    .single();
  if (!order) return { error: "Pedido não encontrado." };
  if (order.payment_status === "confirmed") return {};

  const result = await processPaymentResult({
    service: createServiceClient(),
    orderId,
    status: "approved",
    paidAt: new Date().toISOString(),
    changedBy: "admin",
    notes: order.payment_proof_status === "submitted"
      ? "Comprovante de pagamento aprovado"
      : "Pagamento confirmado manualmente",
  });
  if (result.error) return result;

  const now = new Date().toISOString();
  await untyped
    .from("orders")
    .update({
      payment_proof_status: order.payment_proof_status === "none" ? "none" : "approved",
      payment_proof_reviewed_at: now,
      payment_proof_reviewed_by: guard.hidden ? null : guard.id,
      payment_proof_rejection_reason: null,
    })
    .eq("id", orderId);

  revalidateOrder(orderId);
  return {};
}

export async function rejectPaymentProof(orderId: string, reason: string): Promise<{ error?: string }> {
  const guard = await requireAdminWrite();
  if ("error" in guard) return guard;

  const cleanReason = reason.trim().slice(0, 300);
  if (!cleanReason) return { error: "Escreva o motivo — o cliente vai ver essa mensagem." };

  const service = createUntypedServiceClient();
  const { data: order } = await service
    .from("orders")
    .select("payment_proof_status, payment_status")
    .eq("id", orderId)
    .single();
  if (!order) return { error: "Pedido não encontrado." };
  if (order.payment_status === "confirmed") return { error: "Esse pagamento já foi aprovado." };
  if (order.payment_proof_status !== "submitted") return { error: "Não há comprovante em análise neste pedido." };

  const { error } = await service
    .from("orders")
    .update({
      payment_proof_status: "rejected",
      payment_proof_reviewed_at: new Date().toISOString(),
      payment_proof_reviewed_by: guard.hidden ? null : guard.id,
      payment_proof_rejection_reason: cleanReason,
    })
    .eq("id", orderId);
  if (error) return { error: error.message };

  await sendProofRejectedEmail(orderId, cleanReason);
  revalidateOrder(orderId);
  return {};
}

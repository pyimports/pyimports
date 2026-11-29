import { sendStoreProofEmail } from "@/lib/email/notify";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createUntypedServiceClient } from "@/lib/supabase/untyped";
import {
  PROOF_BUCKET, PROOF_MAX_FILES,
  loadProofOrder, proofBlockedReason, validateProofFileMeta,
  type PaymentProofFile,
} from "@/lib/payments/proof";

// GET /api/payments/proof?orderId= — situação do comprovante, pra a página
// de pagamento do cliente se atualizar sozinha (em análise → aprovado/recusado).
export async function GET(request: NextRequest) {
  const orderId = request.nextUrl.searchParams.get("orderId") ?? "";
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return NextResponse.json({ error: "Pedido inválido." }, { status: 400 });
  const service = createUntypedServiceClient();
  const { data } = await service
    .from("orders")
    .select("status, payment_status, payment_proof_status, payment_proof_rejection_reason")
    .eq("id", orderId)
    .single();
  if (!data) return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  return NextResponse.json({
    approved: data.payment_status === "confirmed",
    cancelled: data.status === "cancelled",
    proofStatus: data.payment_proof_status,
    rejectionReason: data.payment_proof_rejection_reason,
  });
}

// POST /api/payments/proof — passo 2 do envio do comprovante (o passo 1,
// /api/payments/proof/sign, já subiu os arquivos direto no storage).
// Confere que os arquivos existem de verdade na pasta do pedido e marca o
// comprovante como "em análise" pros admins aprovarem/recusarem.
export async function POST(request: NextRequest) {
  let body: { orderId?: string; files?: PaymentProofFile[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Envio inválido." }, { status: 400 });
  }

  const order = await loadProofOrder(String(body.orderId ?? ""));
  if (!order) return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  const blocked = proofBlockedReason(order);
  if (blocked) return NextResponse.json({ error: blocked }, { status: 409 });

  const files = (Array.isArray(body.files) ? body.files : []).slice(0, PROOF_MAX_FILES);
  if (files.length === 0) return NextResponse.json({ error: "Anexe pelo menos um comprovante." }, { status: 400 });

  const service = createUntypedServiceClient();
  const { data: stored } = await service.storage.from(PROOF_BUCKET).list(order.id, { limit: 100 });
  const storedNames = new Set((stored ?? []).map((o) => o.name));

  const clean: PaymentProofFile[] = [];
  for (const f of files) {
    const path = String(f?.path ?? "");
    const [folder, fileName, extra] = path.split("/");
    if (extra !== undefined || folder !== order.id || !fileName?.startsWith("comprovante-") || !storedNames.has(fileName)) {
      return NextResponse.json({ error: "Arquivo do comprovante não encontrado. Envie de novo." }, { status: 400 });
    }
    const meta = { name: String(f.name ?? fileName).slice(0, 120), type: String(f.type ?? ""), size: Number(f.size) };
    const err = validateProofFileMeta(meta);
    if (err) return NextResponse.json({ error: err }, { status: 400 });
    clean.push({ path, ...meta });
  }

  // Comprovante recusado antes: os arquivos antigos saem do storage.
  const keep = new Set(clean.map((f) => f.path));
  const old = (order.payment_proof_files ?? []).map((f) => f.path).filter((p) => !keep.has(p));
  if (old.length) await service.storage.from(PROOF_BUCKET).remove(old);

  const now = new Date().toISOString();
  const { error } = await service
    .from("orders")
    .update({
      payment_proof_files: clean,
      payment_proof_status: "submitted",
      payment_proof_submitted_at: now,
      payment_proof_reviewed_at: null,
      payment_proof_reviewed_by: null,
      payment_proof_rejection_reason: null,
      updated_at: now,
    })
    .eq("id", order.id)
    .eq("status", "pending_payment");

  if (error) return NextResponse.json({ error: "Não foi possível registrar o comprovante." }, { status: 500 });

  // Aviso pra loja: comprovante novo pra analisar (aguardado; nunca lança erro).
  await sendStoreProofEmail(order.id);

  revalidatePath(`/admin/pedidos/${order.id}`);
  revalidatePath("/admin/pedidos");
  return NextResponse.json({ ok: true, submittedAt: now });
}

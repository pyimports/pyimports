import { createUntypedServiceClient } from "@/lib/supabase/untyped";

// Comprovante de pagamento do Pix direto (ver migração 047).
export const PROOF_BUCKET = "private-documents";
export const PROOF_MAX_FILES = 2;
export const PROOF_MAX_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export const PROOF_ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
  "image/heif": "heif",
  "application/pdf": "pdf",
};

export type PaymentProofStatus = "none" | "submitted" | "approved" | "rejected";

export interface PaymentProofFile {
  path: string;
  name: string;
  type: string;
  size: number;
}

export interface ProofOrderState {
  id: string;
  status: string;
  payment_status: string;
  payment_proof_status: PaymentProofStatus;
  payment_proof_files: PaymentProofFile[];
}

export async function loadProofOrder(orderId: string): Promise<ProofOrderState | null> {
  if (!/^[0-9a-f-]{36}$/i.test(orderId)) return null;
  const service = createUntypedServiceClient();
  const { data } = await service
    .from("orders")
    .select("id, status, payment_status, payment_proof_status, payment_proof_files")
    .eq("id", orderId)
    .single();
  return (data as ProofOrderState | null) ?? null;
}

// Mensagem de erro quando o pedido NÃO pode receber comprovante agora.
export function proofBlockedReason(order: ProofOrderState): string | null {
  if (order.payment_status === "confirmed" || order.payment_proof_status === "approved") {
    return "O pagamento deste pedido já foi aprovado.";
  }
  if (order.status !== "pending_payment") return "Este pedido não está mais aguardando pagamento.";
  if (order.payment_proof_status === "submitted") return "Seu comprovante já está em análise.";
  return null;
}

export function validateProofFileMeta(f: { name: string; type: string; size: number }): string | null {
  if (!PROOF_ALLOWED_TYPES[f.type]) return `"${f.name}": envie imagem (JPG, PNG, WEBP) ou PDF.`;
  if (!(f.size > 0)) return `"${f.name}" está vazio.`;
  if (f.size > PROOF_MAX_FILE_SIZE) return `"${f.name}" passou de 10 MB.`;
  return null;
}

import { NextRequest, NextResponse } from "next/server";
import { createUntypedServiceClient } from "@/lib/supabase/untyped";
import {
  PROOF_BUCKET, PROOF_MAX_FILES, PROOF_ALLOWED_TYPES,
  loadProofOrder, proofBlockedReason, validateProofFileMeta,
} from "@/lib/payments/proof";

// POST /api/payments/proof/sign — passo 1 do envio do comprovante: valida o
// pedido e os arquivos e devolve URLs assinadas pro NAVEGADOR subir os
// arquivos direto no storage (a Vercel limita o corpo da requisição a
// ~4,5 MB, então o arquivo não passa pelo servidor). Passo 2: POST
// /api/payments/proof registra o envio.
export async function POST(request: NextRequest) {
  let body: { orderId?: string; files?: { name: string; type: string; size: number }[] };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Envio inválido." }, { status: 400 });
  }

  const files = Array.isArray(body.files) ? body.files : [];
  if (files.length === 0) return NextResponse.json({ error: "Anexe pelo menos um comprovante." }, { status: 400 });
  if (files.length > PROOF_MAX_FILES) {
    return NextResponse.json({ error: `Envie no máximo ${PROOF_MAX_FILES} arquivos.` }, { status: 400 });
  }
  for (const f of files) {
    const err = validateProofFileMeta({ name: String(f?.name ?? "arquivo"), type: String(f?.type ?? ""), size: Number(f?.size) });
    if (err) return NextResponse.json({ error: err }, { status: 400 });
  }

  const order = await loadProofOrder(String(body.orderId ?? ""));
  if (!order) return NextResponse.json({ error: "Pedido não encontrado." }, { status: 404 });
  const blocked = proofBlockedReason(order);
  if (blocked) return NextResponse.json({ error: blocked }, { status: 409 });

  const service = createUntypedServiceClient();
  const stamp = Date.now();
  const uploads: { path: string; token: string; signedUrl: string }[] = [];
  for (let i = 0; i < files.length; i++) {
    const path = `${order.id}/comprovante-${stamp}-${i + 1}.${PROOF_ALLOWED_TYPES[files[i].type]}`;
    const { data, error } = await service.storage.from(PROOF_BUCKET).createSignedUploadUrl(path);
    if (error || !data) {
      return NextResponse.json({ error: "Não foi possível preparar o envio. Tente de novo." }, { status: 500 });
    }
    uploads.push({ path, token: data.token, signedUrl: data.signedUrl });
  }

  return NextResponse.json({ uploads });
}

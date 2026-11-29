"use client";

import React, { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { FileText, ExternalLink, CheckCircle2, XCircle, Clock, Receipt } from "lucide-react";
import { Button } from "@/components/common/Button";
import { Badge } from "@/components/common/Badge";
import { formatDateTime } from "@/lib/formatters";
import { approvePaymentProof, rejectPaymentProof, type AdminPaymentProof } from "@/lib/actions/payment-proof";

export const QUICK_REASONS = [
  "Comprovante ilegível",
  "Valor diferente do pedido",
  "Pagamento não caiu na conta",
  "Comprovante de outro pedido",
];

// Análise do comprovante do Pix direto — fica no topo da lateral do pedido
// enquanto houver algo pra analisar. Aprovar confirma o pagamento (baixa de
// estoque + "Pagamento Confirmado") e libera a etiqueta.
export function PaymentProofCard({
  orderId,
  proof,
  paymentConfirmed,
}: {
  orderId: string;
  proof: AdminPaymentProof;
  paymentConfirmed: boolean;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");

  const approve = () => {
    setError("");
    startTransition(async () => {
      const res = await approvePaymentProof(orderId);
      if (res.error) setError(res.error);
      router.refresh();
    });
  };

  const reject = () => {
    setError("");
    startTransition(async () => {
      const res = await rejectPaymentProof(orderId, reason);
      if (res.error) { setError(res.error); return; }
      setRejecting(false);
      setReason("");
      router.refresh();
    });
  };

  const statusBadge =
    proof.status === "submitted" ? <Badge variant="warning" label="Em análise" size="sm" />
    : proof.status === "approved" ? <Badge variant="success" label="Aprovado" size="sm" />
    : proof.status === "rejected" ? <Badge variant="danger" label="Recusado" size="sm" />
    : <Badge variant="neutral" label="Não enviado" size="sm" />;

  return (
    <div
      className={`bg-dark-surface rounded-2xl border p-5 space-y-4 ${
        proof.status === "submitted" ? "border-warning/50 shadow-[0_0_0_1px_rgba(245,158,11,0.15)]" : "border-dark-border"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-semibold text-muted uppercase tracking-wider flex items-center gap-1.5">
          <Receipt size={13} />
          Comprovante de pagamento
        </h3>
        {statusBadge}
      </div>

      {proof.status === "none" && !paymentConfirmed && (
        <p className="text-xs text-muted flex items-center gap-1.5">
          <Clock size={12} />
          Aguardando o cliente pagar e enviar o comprovante.
        </p>
      )}

      {proof.files.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {proof.files.map((f) => (
            <a
              key={f.path}
              href={f.url ?? undefined}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative aspect-square rounded-xl overflow-hidden border border-dark-border bg-dark-alt flex items-center justify-center"
              title="Abrir em tamanho real"
            >
              {f.type.startsWith("image/") && f.url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={f.url} alt={f.name} className="w-full h-full object-cover" />
              ) : (
                <div className="flex flex-col items-center gap-1.5 p-2 text-center">
                  <FileText size={28} className="text-accent" />
                  <span className="text-[10px] text-muted break-all line-clamp-2">{f.name}</span>
                </div>
              )}
              <span className="absolute inset-0 bg-black/0 group-hover:bg-black/50 transition-colors flex items-center justify-center">
                <ExternalLink size={18} className="text-white opacity-0 group-hover:opacity-100 transition-opacity" />
              </span>
            </a>
          ))}
        </div>
      )}

      {proof.submittedAt && (
        <p className="text-[11px] text-muted">Enviado em {formatDateTime(proof.submittedAt)}</p>
      )}
      {proof.status === "rejected" && proof.rejectionReason && (
        <p className="text-xs text-danger">Motivo enviado ao cliente: {proof.rejectionReason}</p>
      )}
      {proof.status === "approved" && proof.reviewedAt && (
        <p className="text-xs text-success flex items-center gap-1.5">
          <CheckCircle2 size={12} />
          Aprovado em {formatDateTime(proof.reviewedAt)} — anexe a etiqueta em Envio.
        </p>
      )}

      {!paymentConfirmed && proof.status === "submitted" && !rejecting && (
        <div className="grid grid-cols-2 gap-2 pt-1">
          <Button variant="accent" size="sm" onClick={approve} isLoading={isPending} leftIcon={<CheckCircle2 size={14} />}>
            Aprovar
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setRejecting(true)} disabled={isPending} leftIcon={<XCircle size={14} />}>
            Recusar
          </Button>
        </div>
      )}

      {rejecting && (
        <div className="space-y-2.5 pt-1">
          <p className="text-xs font-semibold text-dark-text">Motivo (o cliente vê essa mensagem)</p>
          <div className="flex flex-wrap gap-1.5">
            {QUICK_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className={`text-[11px] px-2 py-1 rounded-lg border transition-colors ${
                  reason === r ? "border-danger text-danger bg-danger/10" : "border-dark-border text-muted hover:border-danger/40"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            maxLength={300}
            placeholder="Ou escreva o motivo..."
            className="w-full bg-dark-alt border border-dark-border-light rounded-xl px-3 py-2 text-sm text-dark-text placeholder:text-muted focus:outline-none focus:border-danger/50 resize-none"
          />
          <div className="grid grid-cols-2 gap-2">
            <Button variant="secondary" size="sm" onClick={() => { setRejecting(false); setReason(""); }} disabled={isPending}>
              Voltar
            </Button>
            <Button variant="danger" size="sm" onClick={reject} isLoading={isPending}>
              Recusar comprovante
            </Button>
          </div>
        </div>
      )}

      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

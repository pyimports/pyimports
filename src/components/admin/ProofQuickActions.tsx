"use client";

import React, { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Check, X, Eye } from "lucide-react";
import { Modal } from "@/components/common/Modal";
import { Button } from "@/components/common/Button";
import { approvePaymentProof, rejectPaymentProof } from "@/lib/actions/payment-proof";
import { QUICK_REASONS } from "@/components/admin/PaymentProofCard";
import { routes } from "@/lib/routes";

// Lista de pedidos: comprovante em análise → Aprovar / Recusar ali mesmo.
export function ProofQuickActions({ orderId, orderNumber }: { orderId: string; orderNumber: string }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const [pending, start] = useTransition();

  const approve = () => {
    if (!confirm(`Aprovar o comprovante do pedido ${orderNumber}? O pagamento fica confirmado e o estoque é baixado.`)) return;
    start(async () => {
      const res = await approvePaymentProof(orderId);
      if (res.error) { alert(res.error); return; }
      router.refresh();
    });
  };

  const reject = () => {
    if (!reason.trim()) { setError("Escolha ou escreva o motivo."); return; }
    start(async () => {
      const res = await rejectPaymentProof(orderId, reason.trim());
      if (res.error) { setError(res.error); return; }
      setOpen(false);
      setReason("");
      router.refresh();
    });
  };

  return (
    <>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={approve}
          disabled={pending}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-success/15 text-success border border-success/30 hover:bg-success/25 disabled:opacity-50 transition-colors"
        >
          <Check size={13} /> Aprovar
        </button>
        <button
          type="button"
          onClick={() => { setError(""); setOpen(true); }}
          disabled={pending}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-danger/10 text-danger border border-danger/30 hover:bg-danger/20 disabled:opacity-50 transition-colors"
        >
          <X size={13} /> Recusar
        </button>
        <Link
          href={routes.admin.pedido(orderId)}
          title="Ver o comprovante"
          className="p-1.5 rounded-lg text-muted hover:text-accent transition-colors"
        >
          <Eye size={14} />
        </Link>
      </div>

      <Modal isOpen={open} onClose={() => setOpen(false)} title={`Recusar comprovante — ${orderNumber}`}>
        <div className="space-y-4">
          <p className="text-sm text-muted">O cliente vê o motivo e pode enviar um novo comprovante.</p>
          <div className="flex flex-wrap gap-2">
            {QUICK_REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(r)}
                className={[
                  "px-3 py-1.5 rounded-lg text-xs border transition-colors",
                  reason === r ? "bg-danger/15 border-danger/40 text-danger" : "border-dark-border text-muted hover:text-dark-text",
                ].join(" ")}
              >
                {r}
              </button>
            ))}
          </div>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            placeholder="Ou escreva o motivo..."
            className="w-full rounded-xl bg-dark-alt border border-dark-border px-3 py-2.5 text-sm text-dark-text placeholder:text-muted/60 focus:outline-none focus:border-danger/50 resize-none"
          />
          {error && <p className="text-xs text-danger">{error}</p>}
          <div className="flex gap-2 justify-end">
            <Button variant="secondary" size="sm" onClick={() => setOpen(false)} disabled={pending}>Cancelar</Button>
            <Button variant="danger" size="sm" onClick={reject} isLoading={pending}>Recusar comprovante</Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

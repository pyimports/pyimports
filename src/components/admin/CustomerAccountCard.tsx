"use client";

import { waPhone } from "@/lib/whatsapp";
import React, { useEffect, useState, useTransition } from "react";
import { KeyRound, Copy, CheckCircle2, UserRound, MessageCircle } from "lucide-react";
import { Button } from "@/components/common/Button";
import { getCustomerAccountStatus, resetCustomerPassword } from "@/lib/actions/customer-auth";

// "Esqueci minha senha" é pelo WhatsApp (o site não manda e-mail): aqui a
// equipe gera uma senha nova e manda pro cliente.
export function CustomerAccountCard({ customerId, customerName, phone }: { customerId: string; customerName: string; phone: string }) {
  const [hasAccount, setHasAccount] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  useEffect(() => {
    getCustomerAccountStatus(customerId).then((r) => setHasAccount(r.hasAccount)).catch(() => setHasAccount(false));
  }, [customerId]);

  const generate = () => {
    if (!confirm(`Gerar uma senha nova para ${customerName}? A senha antiga deixa de funcionar.`)) return;
    setError("");
    start(async () => {
      const res = await resetCustomerPassword(customerId);
      if (res.error || !res.password) { setError(res.error ?? "Erro ao gerar senha."); return; }
      setPassword(res.password);
    });
  };

  const waText = encodeURIComponent(
    `Olá ${customerName.split(" ")[0]}! Sua nova senha da loja é: ${password}\nEntre com seu e-mail e essa senha.`
  );

  return (
    <div className="bg-dark-surface rounded-2xl border border-dark-border p-5 space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-bold text-dark-text flex items-center gap-2">
          <UserRound size={15} className="text-accent" /> Conta no site
        </h2>
        {hasAccount !== null && (
          <span className={`text-xs font-semibold ${hasAccount ? "text-success" : "text-muted"}`}>
            {hasAccount ? "Tem conta (e-mail + senha)" : "Sem conta — compra antiga"}
          </span>
        )}
      </div>

      {hasAccount && !password && (
        <>
          <p className="text-xs text-muted">Cliente esqueceu a senha? Gere uma nova e mande no WhatsApp.</p>
          <Button variant="secondary" size="sm" leftIcon={<KeyRound size={14} />} onClick={generate} isLoading={pending}>
            Gerar nova senha
          </Button>
        </>
      )}

      {password && (
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 p-3 rounded-xl bg-dark-alt border border-accent/30">
            <span className="font-mono text-lg font-bold tracking-widest text-dark-text">{password}</span>
            <button
              type="button"
              onClick={() => { navigator.clipboard.writeText(password).catch(() => {}); setCopied(true); setTimeout(() => setCopied(false), 2000); }}
              className="text-xs text-muted hover:text-accent flex items-center gap-1"
            >
              {copied ? <CheckCircle2 size={13} /> : <Copy size={13} />} {copied ? "Copiado" : "Copiar"}
            </button>
          </div>
          <a
            href={`https://wa.me/${waPhone(phone)}?text=${waText}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-whatsapp text-white text-sm font-bold hover:brightness-110 transition"
          >
            <MessageCircle size={15} /> Mandar a senha no WhatsApp
          </a>
          <p className="text-[11px] text-muted">A senha aparece só agora — depois de sair desta tela não dá pra ver de novo.</p>
        </div>
      )}

      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

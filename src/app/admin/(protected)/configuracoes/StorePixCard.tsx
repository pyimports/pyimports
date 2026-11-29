"use client";

import React, { useEffect, useState, useTransition } from "react";
import { QRCodeSVG } from "qrcode.react";
import { QrCode, CheckCircle2, AlertTriangle, Copy } from "lucide-react";
import { Button } from "@/components/common/Button";
import { Input } from "@/components/common/Input";
import { Select } from "@/components/common/Select";
import { getStorePixAdmin, saveStorePix, type StorePixAdminState } from "@/lib/actions/store-pix";
import { PIX_KEY_TYPE_LABELS, type PixKeyType } from "@/lib/payments/pix-brcode";

const TYPE_OPTIONS = (Object.keys(PIX_KEY_TYPE_LABELS) as PixKeyType[]).map((v) => ({ value: v, label: PIX_KEY_TYPE_LABELS[v] }));
const PLACEHOLDERS: Record<PixKeyType, string> = {
  cpf: "000.000.000-00",
  cnpj: "00.000.000/0000-00",
  email: "pix@suaempresa.com",
  telefone: "(11) 99999-9999",
  aleatoria: "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx",
};

// Chave Pix que recebe os pagamentos do site (Pix direto + comprovante).
export function StorePixCard() {
  const [state, setState] = useState<StorePixAdminState | null>(null);
  const [keyType, setKeyType] = useState<PixKeyType>("cpf");
  const [key, setKey] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    getStorePixAdmin()
      .then((s) => {
        setState(s);
        setKeyType(s.keyType);
        setKey(s.key);
        setName(s.receiverName);
        setCity(s.city);
      })
      .catch(() => setError("Não foi possível carregar o Pix da loja."));
  }, []);

  const save = () => {
    setError("");
    setSaved(false);
    startTransition(async () => {
      const res = await saveStorePix({ keyType, key, receiverName: name, city });
      if (res.error) { setError(res.error); return; }
      if (res.state) {
        setState(res.state);
        setKey(res.state.key);
        setName(res.state.receiverName);
        setCity(res.state.city);
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    });
  };

  return (
    <div className="bg-dark-surface rounded-2xl border border-dark-border p-6 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-dark-text flex items-center gap-2">
            <QrCode size={18} className="text-accent" />
            Pix da loja
          </h2>
          <p className="text-xs text-muted mt-1 max-w-xl">
            Chave que recebe os pagamentos. Em cada pedido o site gera o QR Code e o copia e cola com o valor exato,
            o cliente paga e envia o comprovante — vocês aprovam no pedido.
          </p>
        </div>
        {state && (state.key
          ? <span className="text-xs font-semibold text-success flex items-center gap-1 whitespace-nowrap"><CheckCircle2 size={13} /> Configurado</span>
          : <span className="text-xs font-semibold text-warning flex items-center gap-1 whitespace-nowrap"><AlertTriangle size={13} /> Sem chave</span>)}
      </div>

      {state && !state.key && (
        <div className="flex items-start gap-2 p-3 rounded-xl bg-warning/5 border border-warning/25 text-xs text-warning">
          <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
          Enquanto a chave não for cadastrada, a página de pagamento pede pro cliente chamar no WhatsApp.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Select label="Tipo de chave" value={keyType} onChange={(v) => setKeyType(v as PixKeyType)} options={TYPE_OPTIONS} />
        <div className="md:col-span-2">
          <Input label="Chave Pix" value={key} onChange={(e) => setKey(e.target.value)} placeholder={PLACEHOLDERS[keyType]} />
        </div>
        <div className="md:col-span-2">
          <Input label="Nome do recebedor" value={name} onChange={(e) => setName(e.target.value)} placeholder="Como aparece no banco" maxLength={40} />
        </div>
        <Input label="Cidade" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Ex: Sao Paulo" maxLength={30} />
      </div>

      {error && <p className="text-xs text-danger">{error}</p>}

      <div className="flex items-center gap-3">
        <Button variant="accent" size="sm" onClick={save} isLoading={isPending}>
          {saved ? "Salvo!" : "Salvar Pix"}
        </Button>
        <span className="text-[11px] text-muted">Nome e cidade vão sem acento (exigência do Pix).</span>
      </div>

      {state?.sampleCode && (
        <div className="flex flex-col sm:flex-row items-start gap-4 pt-4 border-t border-dark-border">
          <div className="p-2 bg-white rounded-xl">
            <QRCodeSVG value={state.sampleCode} size={110} />
          </div>
          <div className="space-y-2 min-w-0 flex-1">
            <p className="text-xs font-semibold text-dark-text">Teste de R$ 1,00</p>
            <p className="text-xs text-muted">
              Escaneie no app do banco e confira se aparece o nome certo antes de liberar pros clientes (não precisa pagar).
            </p>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={copied ? <CheckCircle2 size={13} /> : <Copy size={13} />}
              onClick={() => {
                navigator.clipboard.writeText(state.sampleCode!).catch(() => {});
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
            >
              {copied ? "Copiado!" : "Copiar código de teste"}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

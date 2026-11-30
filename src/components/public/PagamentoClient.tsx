"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import {
  Copy, CheckCircle2, MessageCircle, Loader2, ImagePlus, FileText, X,
  Upload, Clock, AlertCircle, ShieldCheck, CreditCard, XCircle, Receipt, ClipboardPaste, ArrowLeft,
} from "lucide-react";
import { CheckoutSteps } from "@/components/public/CheckoutSteps";
import { Container } from "@/components/common/SectionHeader";
import { Button } from "@/components/common/Button";
import { routes } from "@/lib/routes";
import { formatCurrency } from "@/lib/formatters";
import { generateStoreWhatsAppLink } from "@/lib/whatsapp";
import type { PaymentProofStatus } from "@/lib/payments/proof";

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const ACCEPT = "image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf";
const SLOTS = 2;

interface PagamentoClientProps {
  orderId: string;
  orderNumber: string;
  total: number;
  method: "pix" | "card";
  pixCode: string | null;
  proofStatus: PaymentProofStatus;
  rejectionReason: string | null;
  cancelled: boolean;
  cardWhatsappLink: string | null;
  cardInstallments: number | null;
  whatsappNumber: string;
}

interface SlotFile {
  file: File;
  preview: string | null; // object URL (imagens)
}

// Pix e cartão usam a mesma tela: (1) pagar — QR Code do Pix ou o WhatsApp
// da vendedora (link do cartão) — e (2) enviar o comprovante pra aprovação.
export function PagamentoClient(props: PagamentoClientProps) {
  return <PixPayment {...props} />;
}

// ── Cartão — tela 1: pedido enviado pra vendedora no WhatsApp ──────────────
function CardSent({ orderNumber, total, cardWhatsappLink, cardInstallments }: PagamentoClientProps) {
  return (
    <>
        <div className="relative flex flex-col items-center gap-5 p-8 bg-dark-surface rounded-3xl border border-dark-border overflow-hidden text-center mb-4">
          <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-whatsapp/15 blur-3xl" />
          <div className="relative w-16 h-16 bg-whatsapp/10 rounded-full flex items-center justify-center">
            <CreditCard size={28} className="text-whatsapp" />
          </div>
          <div className="relative space-y-1.5">
            <h1 className="text-2xl font-bold text-dark-text">Pedido enviado pra vendedora!</h1>
            <p className="text-muted text-sm">
              Pedido <span className="font-mono text-dark-text">#{orderNumber}</span> · {formatCurrency(total)}
              {cardInstallments ? ` · ${cardInstallments}x no cartão` : ""}
            </p>
          </div>
          <p className="relative text-sm text-muted max-w-sm">
            Abrimos o WhatsApp com o seu pedido pronto. É só enviar a mensagem: a vendedora te manda o link
            do cartão de crédito pra finalizar.
          </p>
          {cardWhatsappLink && (
            <a href={cardWhatsappLink} target="_blank" rel="noopener noreferrer" className="relative w-full">
              <span className="w-full h-12 rounded-xl bg-whatsapp hover:bg-whatsapp-dark text-dark-bg font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-[0_6px_24px_-6px_rgba(37,211,102,0.6)]">
                <MessageCircle size={18} />
                Abrir o WhatsApp de novo
              </span>
            </a>
          )}
        </div>

        <p className="text-xs text-muted text-center mb-6">
          O WhatsApp não abriu? Toque no botão acima — a mensagem já vai preenchida.
        </p>
    </>
  );
}

// ── Pix direto + comprovante ────────────────────────────────────────────────
function PixPayment({
  orderId,
  orderNumber,
  total,
  pixCode,
  proofStatus: initialStatus,
  method,
  cardWhatsappLink,
  cardInstallments,
  rejectionReason: initialReason,
  cancelled: initialCancelled,
  whatsappNumber,
}: PagamentoClientProps) {
  const router = useRouter();
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<PaymentProofStatus>(initialStatus);
  const [reason, setReason] = useState<string | null>(initialReason);
  const [cancelled, setCancelled] = useState(initialCancelled);
  const [slots, setSlots] = useState<(SlotFile | null)[]>(Array(SLOTS).fill(null));
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const inputs = useRef<(HTMLInputElement | null)[]>([]);
  // Duas telas separadas: (1) QR Code/copia e cola e (2) envio do
  // comprovante (?etapa=comprovante). A 2 só abre pelo "Já paguei" — ou
  // direto se o comprovante anterior foi recusado. O voltar do navegador
  // também funciona (history).
  const [showProof, setShowProof] = useState(initialStatus === "rejected");
  const proofRef = useRef<HTMLDivElement | null>(null);
  const [pasteHint, setPasteHint] = useState("");

  useEffect(() => {
    const sync = () => {
      const onProofStep = new URLSearchParams(window.location.search).get("etapa") === "comprovante";
      setShowProof(onProofStep || initialStatus === "rejected");
    };
    sync();
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, [initialStatus]);

  const openProof = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("etapa", "comprovante");
    window.history.pushState({}, "", url);
    setShowProof(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const backToQr = () => {
    const url = new URL(window.location.href);
    url.searchParams.delete("etapa");
    window.history.pushState({}, "", url);
    setShowProof(false);
    setSendError("");
    setPasteHint("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Atualiza sozinho: em análise → aprovado (vai pra confirmação) / recusado.
  useEffect(() => {
    if (status !== "submitted") return;
    let stop = false;
    const poll = async () => {
      try {
        const res = await fetch(`/api/payments/proof?orderId=${orderId}`, { cache: "no-store" });
        if (!res.ok || stop) return;
        const json = (await res.json()) as {
          approved?: boolean; cancelled?: boolean; proofStatus?: PaymentProofStatus; rejectionReason?: string | null;
        };
        if (json.approved) { router.push(routes.pedidoConfirmado(orderId)); return; }
        if (json.cancelled) setCancelled(true);
        if (json.proofStatus && json.proofStatus !== "submitted") {
          setStatus(json.proofStatus);
          setReason(json.rejectionReason ?? null);
        }
      } catch {
        // rede instável — tenta no próximo ciclo
      }
    };
    const id = setInterval(poll, 5000);
    return () => { stop = true; clearInterval(id); };
  }, [status, orderId, router]);

  // Libera os object URLs das prévias ao sair.
  useEffect(() => () => slots.forEach((s) => s?.preview && URL.revokeObjectURL(s.preview)), [slots]);

  const handleCopy = () => {
    if (!pixCode) return;
    navigator.clipboard.writeText(pixCode).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 3000);
  };

  const pickFile = (index: number, file: File | undefined) => {
    setSendError("");
    if (!file) return;
    if (!ACCEPT.split(",").includes(file.type)) {
      setSendError("Envie uma imagem (print/foto) ou um PDF.");
      return;
    }
    if (file.size > MAX_FILE_SIZE) {
      setSendError("Arquivo muito grande — máximo 10 MB.");
      return;
    }
    setSlots((prev) => {
      const next = [...prev];
      next[index] = { file, preview: file.type.startsWith("image/") ? URL.createObjectURL(file) : null };
      return next;
    });
  };

  // Coloca o arquivo no primeiro quadrado livre (usado ao colar um print).
  const addToFreeSlot = (file: File) => {
    const free = slots.findIndex((s) => !s);
    if (free === -1) { setSendError("Os 2 quadrados já estão ocupados — remova um pra colar outro."); return; }
    pickFile(free, file);
  };

  // Ctrl+V / colar no celular: pega a imagem copiada (print) direto.
  useEffect(() => {
    if (!showProof || status === "submitted") return;
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items ?? []).find((i) => i.kind === "file");
      const file = item?.getAsFile();
      if (!file) return;
      e.preventDefault();
      const named = new File([file], file.name && file.name !== "image.png" ? file.name : `print-${Date.now()}.png`, { type: file.type });
      addToFreeSlot(named);
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showProof, status, slots]);

  const pasteFromClipboard = async () => {
    setSendError("");
    setPasteHint("");
    try {
      const items = await navigator.clipboard.read();
      for (const item of items) {
        const type = item.types.find((t) => t.startsWith("image/"));
        if (type) {
          const blob = await item.getType(type);
          addToFreeSlot(new File([blob], `print-${Date.now()}.${type.split("/")[1] || "png"}`, { type }));
          return;
        }
      }
      setPasteHint("Não achamos imagem copiada. Tire o print, copie e toque em colar de novo — ou use “Anexar arquivo”.");
    } catch {
      setPasteHint("Seu navegador não deixou colar por aqui. Use Ctrl+V nesta página ou “Anexar arquivo”.");
    }
  };

  const removeFile = (index: number) => {
    setSlots((prev) => {
      const next = [...prev];
      next[index] = null;
      return next;
    });
    if (inputs.current[index]) inputs.current[index]!.value = "";
  };

  const chosen = slots.filter((s): s is SlotFile => !!s);

  const handleSend = async () => {
    if (chosen.length === 0 || sending) return;
    setSending(true);
    setSendError("");
    try {
      // 1) URLs assinadas — o arquivo sobe direto pro storage.
      const signRes = await fetch("/api/payments/proof/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          files: chosen.map((s) => ({ name: s.file.name, type: s.file.type, size: s.file.size })),
        }),
      });
      const signJson = await signRes.json();
      if (!signRes.ok) throw new Error(signJson.error ?? "Não foi possível enviar.");
      const uploads = signJson.uploads as { path: string; signedUrl: string }[];

      // 2) Sobe cada arquivo.
      for (let i = 0; i < uploads.length; i++) {
        const body = new FormData();
        body.append("cacheControl", "3600");
        body.append("", chosen[i].file);
        const put = await fetch(uploads[i].signedUrl, { method: "PUT", body, headers: { "x-upsert": "false" } });
        if (!put.ok) throw new Error("Falha ao enviar o arquivo. Verifique sua internet e tente de novo.");
      }

      // 3) Registra o envio pra análise.
      const regRes = await fetch("/api/payments/proof", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          files: uploads.map((u, i) => ({ path: u.path, name: chosen[i].file.name, type: chosen[i].file.type, size: chosen[i].file.size })),
        }),
      });
      const regJson = await regRes.json();
      if (!regRes.ok) throw new Error(regJson.error ?? "Não foi possível registrar o comprovante.");

      setStatus("submitted");
      setReason(null);
      setSlots(Array(SLOTS).fill(null));
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (e) {
      setSendError(e instanceof Error ? e.message : "Não foi possível enviar.");
    } finally {
      setSending(false);
    }
  };

  const helpLink = generateStoreWhatsAppLink(whatsappNumber, `Preciso de ajuda com o pagamento do pedido #${orderNumber}`);

  if (cancelled) {
    return (
      <div className="py-12">
        <Container size="sm">
          <div className="flex flex-col items-center gap-4 p-8 bg-dark-surface rounded-3xl border border-dark-border text-center">
            <XCircle size={36} className="text-danger" />
            <h1 className="text-xl font-bold text-dark-text">Pedido #{orderNumber} cancelado</h1>
            <p className="text-sm text-muted">Se você já pagou, fale com a gente que resolvemos na hora.</p>
            <a href={helpLink} target="_blank" rel="noopener noreferrer" className="w-full">
              <Button variant="outline" fullWidth leftIcon={<MessageCircle size={16} />}>Falar no WhatsApp</Button>
            </a>
          </div>
        </Container>
      </div>
    );
  }

  return (
    <div className="py-12">
      <Container size="sm">
        <div className="mb-8">
          <CheckoutSteps currentStep={3} />
        </div>

        {/* ── Comprovante em análise ── */}
        {status === "submitted" ? (
          <div className="relative flex flex-col items-center gap-5 p-8 bg-dark-surface rounded-3xl border border-dark-border overflow-hidden text-center mb-6">
            <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-accent/15 blur-3xl" />
            <div className="relative w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center">
              <Clock size={28} className="text-accent" />
            </div>
            <div className="relative space-y-1.5">
              <h1 className="text-2xl font-bold text-dark-text">Comprovante em análise</h1>
              <p className="text-sm text-muted">
                Pedido <span className="font-mono text-dark-text">#{orderNumber}</span> · {formatCurrency(total)}
              </p>
            </div>
            <p className="relative text-sm text-muted max-w-sm">
              Recebemos o seu comprovante! Nossa equipe está conferindo o pagamento. Assim que for aprovado,
              esta página atualiza sozinha.
            </p>
            <div className="relative flex items-center gap-2 text-xs text-accent font-semibold">
              <Loader2 size={14} className="animate-spin" />
              Aguardando aprovação
            </div>
          </div>
        ) : (
          <>
            {showProof && (
              <button
                type="button"
                onClick={backToQr}
                disabled={sending}
                className="flex items-center gap-1.5 text-sm text-muted hover:text-accent transition-colors mb-4"
              >
                <ArrowLeft size={15} /> {method === "card" ? "Voltar" : "Voltar ao QR Code"}
              </button>
            )}
            <div className="text-center mb-6">
              <h1 className="text-2xl font-bold text-dark-text mb-2">{showProof ? "Enviar comprovante" : method === "card" ? "Pagamento no cartão" : "Pague com Pix"}</h1>
              <p className="text-muted">
                Pedido #{orderNumber} · Total: <span className="text-accent font-bold">{formatCurrency(total)}</span>
              </p>
            </div>

            {status === "rejected" && (
              <div className="flex items-start gap-3 mb-6 p-4 bg-danger/5 border border-danger/25 rounded-2xl">
                <AlertCircle size={18} className="text-danger flex-shrink-0 mt-0.5" />
                <div className="text-sm">
                  <p className="font-semibold text-danger">Seu comprovante não foi aprovado</p>
                  {reason && <p className="text-muted mt-0.5">Motivo: {reason}</p>}
                  <p className="text-muted mt-1">Envie um novo comprovante abaixo.</p>
                </div>
              </div>
            )}

            {/* ── Tela 1: QR Code / copia e cola (Pix) ou WhatsApp da vendedora (cartão) ── */}
            {showProof ? null : method === "card" ? (
              <CardSent
                orderId={orderId} orderNumber={orderNumber} total={total} method={method} pixCode={null}
                proofStatus={status} rejectionReason={reason} cancelled={cancelled}
                cardWhatsappLink={cardWhatsappLink} cardInstallments={cardInstallments} whatsappNumber={whatsappNumber}
              />
            ) : pixCode ? (
              <div className="relative flex flex-col items-center gap-5 p-6 sm:p-8 bg-dark-surface rounded-3xl border border-dark-border mb-4 overflow-hidden">
                <div className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-72 rounded-full bg-accent/20 blur-3xl" />
                <StepTitle n={1} title="Escaneie o QR Code ou copie o código" />
                <div className="relative p-4 rounded-3xl bg-gradient-to-br from-accent to-accent-light shadow-[0_8px_30px_-4px_rgba(59,130,246,0.45)]">
                  <div className="relative p-3 bg-white rounded-2xl">
                    <QRCodeSVG value={pixCode} size={240} level="H" fgColor="#0f172a" bgColor="#ffffff" />
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                      {/* Selo da loja no meio do QR (nível H aguenta o centro coberto) */}
                      <div className="w-16 h-16 rounded-full bg-white p-1 shadow-md">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src="/z-icon.png?v=2" alt="" className="w-full h-full object-contain" />
                      </div>
                    </div>
                  </div>
                </div>
                <p className="relative text-xs text-muted text-center">
                  O valor de <span className="text-dark-text font-semibold">{formatCurrency(total)}</span> já vem preenchido
                </p>
                <div className="relative w-full space-y-2">
                  <code className="block w-full bg-dark-alt rounded-xl px-3 py-2.5 text-[11px] text-muted font-mono break-all border border-dark-border max-h-20 overflow-y-auto">
                    {pixCode}
                  </code>
                  <Button
                    variant="accent"
                    fullWidth
                    onClick={handleCopy}
                    leftIcon={copied ? <CheckCircle2 size={16} /> : <Copy size={16} />}
                  >
                    {copied ? "Código copiado!" : "Copiar código Pix"}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3 mb-4 p-4 bg-warning/5 border border-warning/25 rounded-2xl">
                <AlertCircle size={18} className="text-warning flex-shrink-0 mt-0.5" />
                <p className="text-sm text-muted">
                  O Pix da loja está sendo configurado. Chame a gente no WhatsApp que enviamos a chave na hora.
                </p>
              </div>
            )}

            {/* ── 2. Comprovante — só depois do "Já paguei" ── */}
            {!showProof ? (
              <div className="mb-6">
                {/* Amarelo-ouro (mesmo dourado da logo) pra destacar do resto azul */}
                <button
                  type="button"
                  onClick={openProof}
                  className="w-full h-14 rounded-xl flex items-center justify-center gap-2 text-base font-bold text-[#1a1200] bg-gradient-to-b from-[#ffd84d] to-[#f2b705] shadow-[0_8px_28px_-8px_rgba(242,183,5,0.75)] hover:brightness-105 active:scale-[0.99] transition"
                >
                  <Receipt size={19} /> {method === "card" ? "Já paguei no cartão — enviar comprovante" : "Já paguei — enviar comprovante"}
                </button>
                <p className="text-xs text-muted text-center mt-2">{method === "card" ? "Pagou o link do cartão? Mande o print da aprovação do pagamento." : "Pagou o Pix? Toque aqui pra mandar o comprovante."}</p>
              </div>
            ) : (
            <div ref={proofRef} className="p-6 sm:p-8 bg-dark-surface rounded-3xl border border-dark-border mb-6 space-y-5 scroll-mt-24 animate-fade-in">
              <StepTitle n={2} title="Cole o print ou anexe o arquivo" />
              <p className="text-sm text-muted -mt-2">
                <span className="text-dark-text font-medium">Cole o print</span> do pagamento ou{" "}
                <span className="text-dark-text font-medium">anexe o arquivo</span> (foto ou PDF). Pode enviar até 2.
              </p>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={pasteFromClipboard}
                  disabled={sending}
                  className="flex items-center justify-center gap-2 h-12 rounded-xl border border-accent/40 bg-accent/10 text-accent text-sm font-semibold hover:bg-accent/15 transition-colors"
                >
                  <ClipboardPaste size={17} /> Colar print
                </button>
                <button
                  type="button"
                  onClick={() => { const free = slots.findIndex((s) => !s); inputs.current[free === -1 ? 0 : free]?.click(); }}
                  disabled={sending}
                  className="flex items-center justify-center gap-2 h-12 rounded-xl border border-dark-border bg-dark-alt text-dark-text text-sm font-semibold hover:border-accent/40 transition-colors"
                >
                  <Upload size={17} /> Anexar arquivo
                </button>
              </div>
              <p className="text-[11px] text-muted -mt-2 text-center">
                No computador também dá pra colar com <span className="font-semibold text-dark-text">Ctrl+V</span> aqui na página.
              </p>
              {pasteHint && <p className="text-xs text-warning text-center -mt-1">{pasteHint}</p>}

              <div className="grid grid-cols-2 gap-3">
                {slots.map((slot, i) => (
                  <div key={i} className="relative">
                    <input
                      ref={(el) => { inputs.current[i] = el; }}
                      type="file"
                      accept={ACCEPT}
                      className="hidden"
                      onChange={(e) => pickFile(i, e.target.files?.[0])}
                    />
                    {slot ? (
                      <div className="relative aspect-square rounded-2xl border border-accent/50 bg-dark-alt overflow-hidden">
                        {slot.preview ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={slot.preview} alt={slot.file.name} className="w-full h-full object-cover" />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-2 p-3 text-center">
                            <FileText size={34} className="text-accent" />
                            <span className="text-[11px] text-muted break-all line-clamp-2">{slot.file.name}</span>
                          </div>
                        )}
                        <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 to-transparent px-2.5 py-2 flex items-center gap-1.5">
                          <CheckCircle2 size={13} className="text-success flex-shrink-0" />
                          <span className="text-[11px] text-white truncate">{slot.file.name}</span>
                        </div>
                        <button
                          type="button"
                          onClick={() => removeFile(i)}
                          disabled={sending}
                          aria-label="Remover arquivo"
                          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-danger transition-colors"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => inputs.current[i]?.click()}
                        disabled={sending}
                        className="w-full aspect-square rounded-2xl border-2 border-dashed border-dark-border-light bg-dark-alt/60 hover:border-accent/60 hover:bg-accent/5 transition-all flex flex-col items-center justify-center gap-2 p-3 text-center"
                      >
                        <span className="w-12 h-12 rounded-full bg-accent/10 flex items-center justify-center">
                          <ImagePlus size={22} className="text-accent" />
                        </span>
                        <span className="text-sm font-semibold text-dark-text">
                          {i === 0 ? "Adicionar comprovante" : "Mais um arquivo"}
                        </span>
                        <span className="text-[11px] text-muted">{i === 0 ? "Print ou PDF" : "Opcional"}</span>
                      </button>
                    )}
                  </div>
                ))}
              </div>

              {sendError && (
                <div className="flex items-start gap-2 p-3 bg-danger/5 border border-danger/20 rounded-xl">
                  <AlertCircle size={15} className="text-danger flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-danger">{sendError}</p>
                </div>
              )}

              <Button
                variant="accent"
                fullWidth
                size="lg"
                onClick={handleSend}
                disabled={chosen.length === 0 || sending}
                isLoading={sending}
                leftIcon={!sending ? <Upload size={18} /> : undefined}
              >
                {sending ? "Enviando..." : "Enviar comprovante"}
              </Button>
              {chosen.length === 0 && (
                <p className="text-xs text-muted text-center -mt-2">Cole ou anexe pelo menos um comprovante pra liberar o envio</p>
              )}
            </div>
            )}
          </>
        )}

        <div className="flex items-center justify-center gap-2 text-xs text-muted mb-4">
          <ShieldCheck size={14} className="text-success" />
          Pagamento direto na conta da loja · comprovante conferido pela nossa equipe
        </div>

        <a href={helpLink} target="_blank" rel="noopener noreferrer">
          <Button variant="outline" fullWidth leftIcon={<MessageCircle size={16} />}>
            Preciso de ajuda — WhatsApp
          </Button>
        </a>
      </Container>
    </div>
  );
}

function StepTitle({ n, title }: { n: number; title: string }) {
  return (
    <div className="relative flex items-center gap-2.5 self-start">
      <span className="w-7 h-7 rounded-full bg-accent text-dark-bg text-sm font-bold flex items-center justify-center">{n}</span>
      <h2 className="text-base font-bold text-dark-text">{title}</h2>
    </div>
  );
}

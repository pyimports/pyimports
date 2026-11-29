"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, QrCode, CreditCard, Check, MessageCircle, Loader2, FileCheck2, Lock } from "lucide-react";
import Link from "next/link";
import { LoginForm } from "@/components/public/account/LoginForm";
import { getMyAccount, signOutCustomer, updateMyPhone, type MyAccount } from "@/lib/actions/customer-auth";
import { CheckoutSteps } from "@/components/public/CheckoutSteps";
import { Container } from "@/components/common/SectionHeader";
import { Button } from "@/components/common/Button";
import { Input } from "@/components/common/Input";
import { formatCurrency } from "@/lib/formatters";
import { maskPhone } from "@/lib/utils";
import { buildCardOrderMessage, generateStoreWhatsAppLink } from "@/lib/whatsapp";
import { useCartStore } from "@/store/cart-store";
import { createOrder } from "@/lib/actions/checkout";

type Method = "pix" | "card";
const INSTALLMENT_OPTIONS = Array.from({ length: 12 }, (_, i) => i + 1);

export default function CheckoutPage() {
  const router = useRouter();

  const {
    items,
    getSubtotal,
    getCouponDiscount,
    getInsuranceValue,
    getTotalPix,
    coupon_code,
    insurance_enabled,
    clearCart,
  } = useCartStore();

  // Passo 1 "Sua conta": só finaliza logado (e-mail + senha). Nome, e-mail e
  // telefone do pedido vêm da conta.
  const [account,        setAccount]        = useState<MyAccount | null>(null);
  const [accountLoading, setAccountLoading] = useState(true);
  const [loginToast,     setLoginToast]     = useState(false);
  const [phone,          setPhone]          = useState("");
  const name  = account?.name ?? "";
  const email = account?.email ?? "";

  useEffect(() => {
    getMyAccount()
      .then((a) => { setAccount(a); if (a?.phone) setPhone(a.phone); })
      .catch(() => setAccount(null))
      .finally(() => setAccountLoading(false));
  }, []);

  const handleLoggedIn = (a: MyAccount) => {
    setAccount(a);
    setPhone(a.phone ?? "");
    setLoginToast(true);
    setTimeout(() => setLoginToast(false), 4000);
    router.refresh();
  };

  const handleSwitchAccount = async () => {
    await signOutCustomer();
    setAccount(null);
    setPhone("");
    router.refresh();
  };
  // Pix: QR Code da loja + envio do comprovante na página de pagamento.
  // Cartão: o pedido vai pronto pro WhatsApp da vendedora, que manda o link.
  const [method,       setMethod]       = useState<Method>("pix");
  const [installments, setInstallments] = useState(1);

  const [submitting,   setSubmitting]   = useState(false);
  const [submitError,  setSubmitError]  = useState("");

  const subtotal  = getSubtotal();
  const discount  = getCouponDiscount();
  const insurance = getInsuranceValue();
  const total     = getTotalPix();

  const messageItems = items.map((i) => ({
    name: i.product_name,
    quantity: i.quantity,
    detail: i.variant_color_name && i.variant_size ? `Cor: ${i.variant_color_name} · Tam: ${i.variant_size}` : undefined,
  }));

  const handleSubmit = async () => {
    setSubmitError("");

    // O botão fica sempre clicável — quem avisa o que está errado é essa
    // validação aqui, não um `disabled` calado no botão.
    if (!account)             { setSubmitError("Entre na sua conta para finalizar o pedido."); return; }
    if (phone.replace(/\D/g, "").length < 10) { setSubmitError("Informe seu telefone / WhatsApp com DDD."); return; }
    // Conta antiga sem telefone: salva o que foi digitado agora.
    if (!account.phone) await updateMyPhone(phone);
    if (items.length === 0)   { setSubmitError("Seu carrinho está vazio.");   return; }

    // Cartão: abre a aba do WhatsApp JÁ no clique (antes do await) — senão o
    // navegador do celular bloqueia como pop-up. O endereço entra depois que
    // o pedido é criado.
    const waWindow = method === "card" ? window.open("", "_blank") : null;

    setSubmitting(true);

    const result = await createOrder({
      name,
      email,
      phone,
      items: items.map((i) => ({
        product_id: i.product_id,
        variant_size_id: i.variant_size_id,
        quantity: i.quantity,
      })),
      coupon_code:       coupon_code ?? undefined,
      insurance_enabled,
      payment_method:    method,
      card_installments: method === "card" ? installments : undefined,
    });

    if ("error" in result) {
      waWindow?.close();
      setSubmitting(false);
      setSubmitError(result.error);
      return;
    }

    if (method === "card") {
      const message = buildCardOrderMessage({
        orderNumber: result.orderNumber,
        customerName: name,
        items: messageItems,
        installments,
        total: result.total,
      });
      const link = generateStoreWhatsAppLink(result.whatsappNumber ?? "", message);
      if (waWindow) waWindow.location.href = link;
      else window.location.href = link;
    }

    // Pedido criado — limpa o carrinho (senão os itens "fantasma" continuam lá).
    clearCart();
    router.push(`/pagamento/${result.orderId}?method=${method}`);
  };

  const methodCard = (value: Method, icon: React.ReactNode, title: string, subtitle: string) => {
    const active = method === value;
    return (
      <button
        type="button"
        onClick={() => setMethod(value)}
        aria-pressed={active}
        className={[
          "relative flex items-center gap-3 p-4 rounded-xl border text-left transition-all w-full",
          active
            ? "border-accent bg-accent/10 shadow-[0_0_0_1px_var(--color-accent)]"
            : "border-dark-border hover:border-accent/40 hover:bg-dark-hover",
        ].join(" ")}
      >
        <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${active ? "bg-accent text-dark-bg" : "bg-dark-alt text-muted"}`}>
          {icon}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-dark-text">{title}</p>
          <p className="text-xs text-muted leading-snug">{subtitle}</p>
        </div>
        <span
          className={`ml-auto w-5 h-5 rounded-full border flex items-center justify-center flex-shrink-0 ${
            active ? "bg-accent border-accent text-dark-bg" : "border-dark-border-light"
          }`}
        >
          {active && <Check size={12} strokeWidth={3} />}
        </span>
      </button>
    );
  };

  return (
    <div className="py-12">
      <Container>
        <div className="mb-8">
          <CheckoutSteps currentStep={2} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Form */}
          <div className="lg:col-span-2 space-y-6">

            {/* 1 — Sua conta */}
            <div className="bg-dark-surface rounded-2xl border border-dark-border p-6 space-y-4">
              <div className="flex items-center gap-3">
                <StepBadge n={1} done={!!account} active={!account} />
                <h2 className="text-base font-bold text-dark-text">Sua conta</h2>
                {account && <Check size={16} className="text-success" strokeWidth={3} />}
              </div>

              {accountLoading ? (
                <div className="flex items-center gap-2 text-sm text-muted py-2">
                  <Loader2 size={16} className="animate-spin" /> Carregando sua conta...
                </div>
              ) : account ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm">
                      <span className="text-dark-text font-semibold">{account.name}</span>
                      <span className="text-muted ml-3">{account.email}</span>
                    </p>
                    <button type="button" onClick={handleSwitchAccount} className="text-xs text-muted hover:text-accent transition-colors">
                      Não é você? Trocar de conta
                    </button>
                  </div>
                  {!account.phone && (
                    <div className="max-w-xs">
                      <Input label="Telefone / WhatsApp" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} placeholder="(00) 00000-0000" maxLength={15} required />
                    </div>
                  )}
                </div>
              ) : (
                <LoginForm
                  next="/checkout"
                  onSuccess={handleLoggedIn}
                  secondaryAction={
                    <Link href="/carrinho" className="inline-flex items-center px-4 rounded-xl bg-dark-alt border border-dark-border text-sm font-semibold text-dark-text hover:border-accent/40 transition-colors">
                      Voltar ao carrinho
                    </Link>
                  }
                />
              )}
            </div>

            {/* 2 — Forma de pagamento (abre depois de entrar na conta) */}
            {!account ? (
              <div className="bg-dark-surface rounded-2xl border border-dark-border p-6 flex items-center gap-3 opacity-60">
                <StepBadge n={2} />
                <h2 className="text-base font-bold text-dark-text">Forma de pagamento</h2>
                <Lock size={14} className="text-muted ml-auto" />
              </div>
            ) : (
            <div className="bg-dark-surface rounded-2xl border border-dark-border p-6 space-y-4">
              <div className="flex items-center gap-3">
                <StepBadge n={2} active />
                <h2 className="text-base font-bold text-dark-text">Forma de pagamento</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {methodCard("pix", <QrCode size={20} />, "Pix", "QR Code ou copia e cola + envio do comprovante")}
                {methodCard("card", <CreditCard size={20} />, "Cartão de crédito", "Em até 12x, finalizado com a vendedora no WhatsApp")}
              </div>

              {method === "pix" && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-dark-alt border border-dark-border">
                  <FileCheck2 size={18} className="text-accent flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-muted leading-relaxed">
                    Na próxima tela aparece o <span className="text-dark-text font-semibold">QR Code Pix</span> com o valor
                    exato. Depois de pagar, você envia o <span className="text-dark-text font-semibold">comprovante</span> (print
                    ou PDF) ali mesmo e nossa equipe aprova o pedido.
                  </p>
                </div>
              )}

              {method === "card" && (
                <div className="space-y-5 pt-1">
                  {/* Parcelas */}
                  <div>
                    <div className="flex items-baseline justify-between mb-2.5">
                      <p className="text-sm font-semibold text-dark-text">Em quantas vezes?</p>
                      <p className="text-xs text-muted">Escolha as parcelas</p>
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                      {INSTALLMENT_OPTIONS.map((n) => {
                        const active = installments === n;
                        return (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setInstallments(n)}
                            aria-pressed={active}
                            className={[
                              "h-12 rounded-xl border text-sm font-bold tabular-nums transition-all",
                              active
                                ? "bg-accent border-accent text-dark-bg shadow-[0_6px_18px_-6px_var(--color-accent)]"
                                : "bg-dark-alt border-dark-border text-dark-text hover:border-accent/50",
                            ].join(" ")}
                          >
                            {n}x
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-[11px] text-muted mt-2">
                      O valor final das parcelas (com as taxas do cartão) é confirmado pela vendedora.
                    </p>
                  </div>

                  {/* Como funciona */}
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { n: 1, t: "Você finaliza o pedido aqui" },
                      { n: 2, t: "O WhatsApp abre com tudo preenchido" },
                      { n: 3, t: "A vendedora envia o link do cartão" },
                    ].map((s) => (
                      <div key={s.n} className="flex flex-col items-center text-center gap-1.5 p-3 rounded-xl bg-dark-alt border border-dark-border">
                        <span className="w-6 h-6 rounded-full bg-accent/15 text-accent text-xs font-bold flex items-center justify-center">{s.n}</span>
                        <span className="text-[11px] text-muted leading-tight">{s.t}</span>
                      </div>
                    ))}
                  </div>

                  {/* Prévia da mensagem — balão no estilo WhatsApp */}
                  <div>
                    <p className="text-sm font-semibold text-dark-text mb-2.5">Mensagem que vai pra vendedora</p>
                    <div className="rounded-2xl p-4 bg-[#0b141a] border border-dark-border">
                      <div className="ml-auto max-w-[92%] sm:max-w-[80%] rounded-2xl rounded-tr-sm bg-[#005c4b] px-3.5 py-2.5 shadow-md">
                        <p className="whitespace-pre-wrap break-words text-[13px] leading-relaxed text-[#e9edef]">
                          {buildCardOrderMessage({
                            orderNumber: "ZI·····",
                            customerName: name,
                            items: messageItems,
                            installments,
                            total,
                          }).replace(/\*/g, "")}
                        </p>
                        <p className="text-right text-[10px] text-[#e9edef]/60 mt-1">✓✓</p>
                      </div>
                    </div>
                    <p className="text-[11px] text-muted mt-2">O número do pedido entra automaticamente ao finalizar.</p>
                  </div>
                </div>
              )}
            </div>
            )}

          </div>

          {/* Summary */}
          <div className="space-y-4">
            <h2 className="text-base font-bold text-dark-text">Resumo do pedido</h2>
            <div className="bg-dark-surface rounded-2xl border border-dark-border p-5 space-y-3 sticky top-24">
              <div className="space-y-2 pb-3 border-b border-dark-border">
                {items.map((i) => (
                  <div key={`${i.product_id}-${i.variant_size_id ?? ""}`} className="flex justify-between gap-3 text-sm">
                    <span className="text-muted min-w-0 truncate">
                      <span className="text-dark-text font-semibold">{i.quantity}x</span> {i.product_name}
                    </span>
                    <span className="text-dark-text tabular-nums flex-shrink-0">{formatCurrency(i.price_pix * i.quantity)}</span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted">Subtotal</span>
                <span className="text-dark-text">{formatCurrency(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="flex justify-between text-sm">
                  <span className="text-muted">Cupom {coupon_code && `(${coupon_code})`}</span>
                  <span className="text-success">-{formatCurrency(discount)}</span>
                </div>
              )}
              <div className="flex justify-between text-sm">
                <span className="text-muted">Seguro da mercadoria</span>
                <span className={insurance > 0 ? "text-dark-text" : "text-success font-semibold"}>
                  {insurance > 0 ? formatCurrency(insurance) : "Grátis"}
                </span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted">Envio (Shopee)</span>
                <span className="text-dark-text">R$ 40,00 a R$ 80,00</span>
              </div>
              <p className="text-[11px] text-muted/70 -mt-2">Pagamento separado, pós finalização do pedido</p>
              <div className="border-t border-dark-border pt-3">
                <div className="flex justify-between">
                  <span className="text-sm font-semibold text-dark-text">
                    {method === "card" ? `Total (${installments}x no cartão)` : "Total a pagar"}
                  </span>
                  <span className="text-lg font-bold text-accent">{formatCurrency(total)}</span>
                </div>
                {method === "card" && (
                  <p className="text-[11px] text-muted mt-1 text-right">+ taxas do cartão, confirmadas pela vendedora</p>
                )}
              </div>

              {/* Erro de submit */}
              {submitError && (
                <div className="flex items-start gap-2 p-3 bg-danger/5 border border-danger/20 rounded-xl">
                  <AlertCircle size={15} className="text-danger flex-shrink-0 mt-0.5" />
                  <p className="text-xs text-danger">{submitError}</p>
                </div>
              )}

              {!account ? (
                <div className="w-full h-12 rounded-xl bg-dark-alt border border-dark-border text-sm font-semibold text-muted flex items-center justify-center gap-2">
                  <Lock size={15} /> Entre na sua conta para finalizar
                </div>
              ) : method === "card" ? (
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={submitting}
                  className="w-full h-12 rounded-xl bg-whatsapp hover:bg-whatsapp-dark text-dark-bg font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-[0_6px_24px_-6px_rgba(37,211,102,0.6)] disabled:opacity-70"
                >
                  {submitting ? <Loader2 size={18} className="animate-spin" /> : <MessageCircle size={18} />}
                  {submitting ? "Abrindo o WhatsApp..." : "Finalizar pedido no WhatsApp"}
                </button>
              ) : (
                <Button
                  variant="accent"
                  fullWidth
                  size="lg"
                  isLoading={submitting}
                  disabled={submitting}
                  onClick={handleSubmit}
                >
                  Finalizar pedido
                </Button>
              )}
              <p className="text-xs text-center text-muted">
                {method === "card"
                  ? "Você será levado ao WhatsApp da vendedora com o pedido pronto"
                  : "Na próxima tela: QR Code Pix e envio do comprovante"}
              </p>
            </div>
          </div>
        </div>
      </Container>

      {loginToast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-success/15 border border-success/40 text-success text-sm font-semibold shadow-xl animate-fade-in">
          <Check size={16} strokeWidth={3} /> Login feito! Agora é só escolher a forma de pagamento.
        </div>
      )}
    </div>
  );
}

function StepBadge({ n, active, done }: { n: number; active?: boolean; done?: boolean }) {
  return (
    <span
      className={[
        "w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 border",
        done ? "bg-success/15 border-success/40 text-success"
          : active ? "bg-accent border-accent text-white"
          : "bg-dark-alt border-dark-border text-muted",
      ].join(" ")}
    >
      {n}
    </span>
  );
}

"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Package, ArrowLeft, ChevronDown, LogOut } from "lucide-react";
import { Container } from "@/components/common/SectionHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { OrderDetailView } from "@/components/public/OrderDetailView";
import { OrderSummaryCard } from "@/components/public/OrderSummaryCard";
import { maskPhone } from "@/lib/utils";
import { decodeAccessKey, encodeAccessKey, validateAccessKey } from "@/lib/customer-access";
import { generateStoreWhatsAppLink } from "@/lib/whatsapp";
import { lookupOrdersByCpf, refreshOrdersByCpf, type PublicOrderDetail } from "@/lib/actions/order-lookup";
import { LoginForm } from "@/components/public/account/LoginForm";
import { signOutCustomer } from "@/lib/actions/customer-auth";
import { useRouter } from "next/navigation";

type SearchResult =
  | { kind: "single"; order: PublicOrderDetail }
  | { kind: "list"; orders: PublicOrderDetail[] };

interface Props {
  // Conta logada na loja ("email|telefone") — busca automática.
  accountKey?: string | null;
  // Acompanhar pedido exige login (e-mail + senha).
  loggedIn?: boolean;
  whatsappNumber: string;
  whatsappMessage?: string;
}

// "Sessão" leve neste navegador — guarda só o e-mail + telefone (o mesmo
// "segredo" usado pra destravar a busca) com validade de 30 dias, pra não
// pedir de novo a cada visita neste dispositivo. Não é autenticação de verdade (não
// existe senha no site), só evita redigitar; sair também é imediato.
const SAVED_CPF_KEY = "zelman_order_access";
const SAVED_CPF_DAYS = 30;

function clearSavedCpf() {
  try {
    window.localStorage.removeItem(SAVED_CPF_KEY);
  } catch {
    // idem
  }
}

export default function AcompanharPedidoClient({ accountKey, loggedIn, whatsappNumber, whatsappMessage }: Props) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  // Chave de acesso "email|telefone" (ver lib/customer-access.ts).
  const cpf = encodeAccessKey(email, phone);
  const [loading, setLoading] = useState(false);
  const [initializing, setInitializing] = useState(true);
  const [formError, setFormError] = useState("");
  const [lookupError, setLookupError] = useState("");
  const [result, setResult] = useState<SearchResult | null>(null);
  const [viewingOrder, setViewingOrder] = useState<PublicOrderDetail | null>(null);
  const [showFinished, setShowFinished] = useState(false);

  const resetSearchState = () => {
    setFormError("");
    setLookupError("");
    setResult(null);
    setViewingOrder(null);
    setShowFinished(false);
  };

  const handleSearch = useCallback(async (cpfOverride?: string) => {
    const cpfToUse = cpfOverride ?? cpf;
    resetSearchState();
    const invalid = validateAccessKey(cpfToUse);
    if (invalid) {
      setFormError(invalid);
      return;
    }
    setLoading(true);
    try {
      const res = await lookupOrdersByCpf(cpfToUse);
      if ("error" in res) {
        setLookupError(res.error);
        clearSavedCpf();
        return;
      }
      // "Aguardando pagamento" e "Cancelado" não aparecem aqui — poluem a
      // tela do cliente sem serem úteis (não dá nada pra acompanhar num
      // pedido que nunca foi pago ou que foi cancelado). Continuam existindo
      // no banco normalmente, só não aparecem nessa lista.
      const visibleOrders = res.orders.filter(
        (o) => o.status !== "pending_payment" && o.status !== "cancelled"
      );
      if (visibleOrders.length === 0) {
        setLookupError("Você ainda não tem pedidos pra acompanhar por aqui.");
        return;
      }
      setResult(visibleOrders.length === 1 ? { kind: "single", order: visibleOrders[0] } : { kind: "list", orders: visibleOrders });
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cpf]);

  // Ao carregar a página, tenta reaproveitar o CPF salvo neste dispositivo
  // (se ainda válido) e já busca os pedidos direto, sem o cliente digitar nada.
  useEffect(() => {
    const saved = accountKey ?? null;
    if (saved) {
      const d = decodeAccessKey(saved);
      setEmail(d.email);
      setPhone(maskPhone(d.phone));
      handleSearch(saved).finally(() => setInitializing(false));
    } else {
      setInitializing(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sem cron: quem "libera" o link de frete/atualiza status é o próprio load
  // desta página (ver lookupOrdersByCpf) — sem repetir a busca, o cliente só
  // vê a mudança dando F5 na mão. Repete em segundo plano, sem loading/spinner
  // e sem resetar o que o cliente já está vendo (lista aberta, pedido aberto,
  // "ver finalizados" etc), só troca os dados por baixo.
  const refreshQuietly = useCallback(async () => {
    const res = await refreshOrdersByCpf(cpf);
    if ("error" in res) return;
    const visibleOrders = res.orders.filter(
      (o) => o.status !== "pending_payment" && o.status !== "cancelled"
    );
    if (visibleOrders.length === 0) return;
    setResult(
      visibleOrders.length === 1
        ? { kind: "single", order: visibleOrders[0] }
        : { kind: "list", orders: visibleOrders }
    );
    setViewingOrder((prev) =>
      prev ? visibleOrders.find((o) => o.order_number === prev.order_number) ?? prev : prev
    );
  }, [cpf]);

  useEffect(() => {
    if (!result) return;
    const interval = setInterval(refreshQuietly, 5_000);
    return () => clearInterval(interval);
  }, [result, refreshQuietly]);

  // Além do polling, atualiza na hora assim que a aba volta a ficar visível
  // (ex: cliente saiu pro app do banco pagar e voltou) — sem isso, dava pra
  // ficar até 5s olhando pra tela desatualizada, ou pior, cair bem no
  // intervalo em que o admin liberou algo um instante antes de voltar.
  useEffect(() => {
    if (!result) return;
    const handleVisible = () => {
      if (document.visibilityState === "visible") refreshQuietly();
    };
    document.addEventListener("visibilitychange", handleVisible);
    window.addEventListener("focus", handleVisible);
    return () => {
      document.removeEventListener("visibilitychange", handleVisible);
      window.removeEventListener("focus", handleVisible);
    };
  }, [result, refreshQuietly]);

  const handleLogout = async () => {
    clearSavedCpf();
    setEmail("");
    setPhone("");
    resetSearchState();
    await signOutCustomer();
    router.refresh();
  };

  const showingDetail = result?.kind === "single" ? result.order : viewingOrder;
  const customerName = result?.kind === "single" ? result.order.customer_name : result?.orders[0]?.customer_name;

  return (
    <div className="w-full">
      <Container size="sm">
        {!result ? (
          <div className="text-center mb-10">
            <div className="w-14 h-14 bg-accent/10 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Package size={28} className="text-accent" />
            </div>
            <h1 className="text-2xl font-bold text-dark-text mb-2">Acompanhar pedido</h1>
            <p className="text-muted">Entre com o e-mail e a senha da sua conta pra ver seus pedidos.</p>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-4 mb-8 flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 bg-accent/10 rounded-2xl flex items-center justify-center flex-shrink-0">
                <Package size={22} className="text-accent" />
              </div>
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-dark-text truncate">Olá, {customerName}</h1>
                <p className="text-xs text-muted">Estes são os pedidos vinculados ao seu acesso</p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-dark-alt border border-dark-border text-xs font-medium text-dark-text hover:border-accent/40 transition-colors flex-shrink-0"
            >
              <LogOut size={14} />
              Sair da conta
            </button>
          </div>
        )}

        {initializing && (
          <div className="flex items-center justify-center py-16">
            <div className="w-6 h-6 border-2 border-accent/30 border-t-accent rounded-full animate-spin" />
          </div>
        )}

        {/* Esconde a busca quando já está vendo o detalhe de um pedido vindo de uma lista */}
        {!initializing && !loggedIn && (
          <div className="bg-dark-surface rounded-2xl border border-dark-border p-6 mb-8">
            <LoginForm next="/acompanhar-pedido" onSuccess={() => router.refresh()} />
          </div>
        )}

        {/* Resultado: detalhe direto (1 pedido) */}
        {showingDetail && (
          <div className="space-y-4">
            {result?.kind === "list" && (
              <button
                onClick={() => setViewingOrder(null)}
                className="flex items-center gap-1.5 text-sm text-muted hover:text-accent transition-colors"
              >
                <ArrowLeft size={14} />
                Voltar para meus pedidos
              </button>
            )}
            <OrderDetailView key={showingDetail.order_number} order={showingDetail} cpf={cpf} whatsappNumber={whatsappNumber} />
          </div>
        )}

        {/* Resultado: lista "Meus pedidos" — os em andamento ficam sempre
            visíveis direto; os finalizados só aparecem se o cliente quiser,
            clicando pra expandir (sem virar uma "categoria" fixa na tela). */}
        {result?.kind === "list" && !viewingOrder && (() => {
          const ongoing = result.orders.filter((o) => o.status !== "completed");
          const finished = result.orders.filter((o) => o.status === "completed");

          return (
            <div className="space-y-3 animate-fade-in">
              {ongoing.map((order) => (
                <OrderSummaryCard key={order.order_number} order={order} onSelect={() => setViewingOrder(order)} />
              ))}

              {finished.length > 0 && (
                <>
                  {!showFinished ? (
                    <button
                      onClick={() => setShowFinished(true)}
                      className="w-full flex items-center justify-center gap-2 py-3 text-sm text-muted hover:text-accent transition-colors"
                    >
                      Ver pedidos finalizados ({finished.length})
                      <ChevronDown size={15} />
                    </button>
                  ) : (
                    finished.map((order) => (
                      <OrderSummaryCard key={order.order_number} order={order} onSelect={() => setViewingOrder(order)} />
                    ))
                  )}
                </>
              )}
            </div>
          );
        })()}

        {/* Sem resultado: mensagem elegante + WhatsApp, conforme pedido */}
        {lookupError && (
          <EmptyState
            title={lookupError}
            action={{
              label: "Falar no WhatsApp",
              onClick: () => window.open(generateStoreWhatsAppLink(whatsappNumber, whatsappMessage), "_blank"),
              variant: "accent",
            }}
          />
        )}
      </Container>
    </div>
  );
}

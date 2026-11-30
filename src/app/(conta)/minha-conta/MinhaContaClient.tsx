"use client";

import React, { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard, Package, UserRound, ShieldCheck, Star, LifeBuoy, LogOut, Store,
  ArrowRight, ArrowLeft, Clock, Wallet, Truck, CheckCircle2, QrCode, MessageCircle,
  Lock, Mail, Phone, Loader2, RefreshCw, KeyRound, Eye, EyeOff, Sparkles, ShoppingBag, ChevronRight,
  Coins, Gift, PartyPopper,
} from "lucide-react";
import { AccountReviewForm, REVIEW_FACES } from "@/components/public/account/AccountReviewForm";
import { getMyReviewsData, type MyReviewsData, type MyReviewableOrder } from "@/lib/actions/account-reviews";
import { Input } from "@/components/common/Input";
import { StatusBadge } from "@/components/common/Badge";
import { OrderSummaryCard } from "@/components/public/OrderSummaryCard";
import { OrderDetailView } from "@/components/public/OrderDetailView";
import { formatCurrency, formatDateTime } from "@/lib/formatters";
import { maskPhone } from "@/lib/utils";
import { capitalizeWords } from "@/lib/name";
import { generateStoreWhatsAppLink } from "@/lib/whatsapp";
import { refreshOrdersByCpf, type PublicOrderDetail } from "@/lib/actions/order-lookup";
import {
  changeMyPassword, signOutCustomer, updateMyProfile, type MyAccount,
} from "@/lib/actions/customer-auth";

export type AccountTab = "inicio" | "pedidos" | "dados" | "seguranca" | "avaliacoes" | "ajuda";

const NAV: { id: AccountTab; label: string; hint: string; icon: React.ElementType }[] = [
  { id: "inicio", label: "Visão geral", hint: "Resumo da sua conta", icon: LayoutDashboard },
  { id: "pedidos", label: "Meus pedidos", hint: "Pagamentos e entregas", icon: Package },
  { id: "dados", label: "Meus dados", hint: "Nome e telefone", icon: UserRound },
  { id: "seguranca", label: "Segurança", hint: "Senha de acesso", icon: ShieldCheck },
  { id: "avaliacoes", label: "Avaliações e PontosZ", hint: "Avalie e ganhe pontos", icon: Star },
  { id: "ajuda", label: "Ajuda", hint: "Fale com a equipe", icon: LifeBuoy },
];

type OrderFilter = "todos" | "pagamento" | "analise" | "andamento" | "concluidos" | "cancelados";

const isOngoing = (o: PublicOrderDetail) => !["pending_payment", "completed", "cancelled"].includes(o.status);

// Pedido ainda sem pagamento confirmado: em que pé está o comprovante.
type PayStage = "awaiting" | "review" | "rejected";
const payStage = (o: PublicOrderDetail): PayStage =>
  o.payment_proof_status === "submitted" ? "review" : o.payment_proof_status === "rejected" ? "rejected" : "awaiting";
const needsPayment = (o: PublicOrderDetail) => o.status === "pending_payment" && payStage(o) !== "review";
const inReview = (o: PublicOrderDetail) => o.status === "pending_payment" && payStage(o) === "review";

function OrderStatusPill({ order }: { order: PublicOrderDetail }) {
  if (order.status !== "pending_payment") return <StatusBadge status={order.status} size="sm" />;
  const stage = payStage(order);
  const map = {
    awaiting: { label: "Aguardando pagamento", cls: "bg-warning/10 text-warning border-warning/30" },
    review: { label: "Comprovante em análise", cls: "bg-accent/10 text-accent border-accent/30" },
    rejected: { label: "Comprovante recusado", cls: "bg-danger/10 text-danger border-danger/30" },
  }[stage];
  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full border text-[11px] font-semibold ${map.cls}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current" /> {map.label}
    </span>
  );
}

function payActionLabel(o: PublicOrderDetail): string {
  const stage = payStage(o);
  if (stage === "review") return "Ver status";
  if (stage === "rejected") return "Enviar novo comprovante";
  return o.payment_method === "card" ? "Ver pagamento" : "Pagar / enviar comprovante";
}

interface Props {
  initialAccount: MyAccount;
  initialTab: AccountTab;
  accessKey: string | null;
  whatsappNumber: string;
  whatsappMessage?: string;
}

export function MinhaContaClient({ initialAccount, initialTab, accessKey, whatsappNumber, whatsappMessage }: Props) {
  const router = useRouter();
  const [account, setAccount] = useState(initialAccount);
  const [tab, setTab] = useState<AccountTab>(initialTab);
  const [orders, setOrders] = useState<PublicOrderDetail[] | null>(accessKey ? null : []);
  const [loadingOrders, setLoadingOrders] = useState(!!accessKey);
  const [openOrder, setOpenOrder] = useState<PublicOrderDetail | null>(null);
  const [signingOut, startSignOut] = useTransition();
  const [reviews, setReviews] = useState<MyReviewsData | null>(null);
  const [reviewing, setReviewing] = useState<MyReviewableOrder | null>(null);
  const [justReviewed, setJustReviewed] = useState(false);

  const loadReviews = useCallback(async () => {
    const res = await getMyReviewsData();
    setReviews("error" in res ? { points: 0, history: [], reviewable: [], reviews: [] } : res);
  }, []);
  useEffect(() => { loadReviews(); }, [loadReviews]);

  const startReview = (orderId: string) => {
    const o = reviews?.reviewable.find((r) => r.id === orderId);
    if (!o) return;
    go("avaliacoes");
    setTimeout(() => setReviewing(o), 0);
  };

  // quiet = atualização em segundo plano (sem "carregando", sem piscar a tela).
  const loadOrders = useCallback(async (quiet = false) => {
    if (!accessKey) return;
    if (!quiet) setLoadingOrders(true);
    try {
      const res = await refreshOrdersByCpf(accessKey);
      if ("error" in res) { if (!quiet) setOrders([]); return; }
      setOrders(res.orders);
    } catch {
      // rede instável — tenta de novo no próximo ciclo
    } finally {
      if (!quiet) setLoadingOrders(false);
    }
  }, [accessKey]);

  useEffect(() => { loadOrders(); }, [loadOrders]);

  // Tudo se atualiza sozinho: pedidos a cada 5s (status, link do frete,
  // etiqueta, comprovante aprovado/recusado), avaliações/PontosZ a cada 20s,
  // e na hora em que o cliente volta pra aba. Sem precisar dar F5.
  useEffect(() => {
    const ordersTimer = setInterval(() => { if (document.visibilityState === "visible") loadOrders(true); }, 5_000);
    const reviewsTimer = setInterval(() => { if (document.visibilityState === "visible") loadReviews(); }, 20_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") { loadOrders(true); loadReviews(); }
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      clearInterval(ordersTimer);
      clearInterval(reviewsTimer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [loadOrders, loadReviews]);

  // Link pra /minha-conta?aba=... dentro do próprio painel troca a aba.
  useEffect(() => { setTab(initialTab); setOpenOrder(null); }, [initialTab]);

  const go = (next: AccountTab) => {
    setTab(next);
    setOpenOrder(null);
    setReviewing(null);
    setJustReviewed(false);
    const url = new URL(window.location.href);
    if (next === "inicio") url.searchParams.delete("aba"); else url.searchParams.set("aba", next);
    window.history.replaceState({}, "", url);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const signOut = () =>
    startSignOut(async () => {
      await signOutCustomer();
      router.push("/");
      router.refresh();
    });

  const initials = account.name.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();
  const current = NAV.find((n) => n.id === tab)!;

  return (
    <div className="lg:grid lg:grid-cols-[290px_1fr] min-h-screen">
      {/* ── Menu lateral (computador) ── */}
      <aside className="hidden lg:flex flex-col sticky top-0 h-screen border-r border-dark-border bg-gradient-to-b from-dark-surface to-dark-bg">
        <div className="px-7 pt-7 pb-5">
          <Link href="/" aria-label="Voltar à loja">
            <Image src="/logo-china-imports-compact.png" alt="China Imports Tz" width={1241} height={325} unoptimized className="h-11 w-auto object-contain" />
          </Link>
        </div>

        <div className="mx-5 mb-5 p-4 rounded-2xl border border-[#f2b705]/25 bg-gradient-to-br from-[#f2b705]/10 via-transparent to-accent/10">
          <div className="flex items-center gap-3">
            <Avatar initials={initials} />
            <div className="min-w-0">
              <p className="text-sm font-bold text-dark-text truncate">{account.name}</p>
              <p className="text-[11px] text-muted truncate">{account.email}</p>
            </div>
          </div>
          <button type="button" onClick={() => go("avaliacoes")} className="mt-3 w-full flex items-center justify-between px-3 py-2 rounded-xl bg-dark-bg/60 border border-[#f2b705]/20 hover:border-[#f2b705]/50 transition-colors">
            <span className="flex items-center gap-1.5 text-xs text-muted"><Coins size={14} className="text-[#ffd84d]" /> PontosZ</span>
            <span className="text-sm font-extrabold text-[#ffd84d] tabular-nums">{reviews ? reviews.points : "…"}</span>
          </button>
        </div>

        <nav className="flex-1 px-3 space-y-1 overflow-y-auto">
          <p className="px-4 pb-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted/70">Minha conta</p>
          {NAV.map((n) => {
            const active = n.id === tab;
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => go(n.id)}
                className={[
                  "relative w-full flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-all",
                  active ? "bg-accent/10" : "hover:bg-dark-hover",
                ].join(" ")}
              >
                {active && <span className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-gradient-to-b from-[#ffd84d] to-[#f2b705]" />}
                <span className={[
                  "w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors",
                  active ? "bg-accent text-white shadow-[0_6px_18px_-6px_rgba(59,130,246,0.8)]" : "bg-dark-alt text-muted",
                ].join(" ")}>
                  <n.icon size={17} />
                </span>
                <span className="min-w-0">
                  <span className={`block text-sm font-semibold ${active ? "text-dark-text" : "text-dark-text/80"}`}>{n.label}</span>
                  <span className="block text-[11px] text-muted truncate">{n.hint}</span>
                </span>
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-dark-border space-y-1">
          <Link href="/" className="flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-muted hover:text-dark-text hover:bg-dark-hover transition-colors">
            <Store size={16} /> Voltar à loja
          </Link>
          <button type="button" onClick={signOut} disabled={signingOut} className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm text-muted hover:text-danger hover:bg-danger/5 transition-colors disabled:opacity-50">
            <LogOut size={16} /> {signingOut ? "Saindo..." : "Sair da conta"}
          </button>
        </div>
      </aside>

      {/* ── Conteúdo ── */}
      <div className="min-w-0">
        {/* Topo (celular) */}
        <header className="lg:hidden sticky top-0 z-30 bg-dark-bg/90 backdrop-blur border-b border-dark-border">
          <div className="flex items-center justify-between px-4 h-16">
            <Link href="/" aria-label="Voltar à loja">
              <Image src="/logo-china-imports-compact.png" alt="China Imports Tz" width={1241} height={325} unoptimized className="h-9 w-auto object-contain" />
            </Link>
            <Avatar initials={initials} small />
          </div>
          <div className="flex gap-2 overflow-x-auto px-4 pb-3 scrollbar-hide">
            {NAV.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => go(n.id)}
                className={[
                  "flex items-center gap-1.5 whitespace-nowrap px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors",
                  n.id === tab ? "bg-accent border-accent text-white" : "border-dark-border text-muted",
                ].join(" ")}
              >
                <n.icon size={13} /> {n.label}
              </button>
            ))}
          </div>
        </header>

        <main className="px-4 sm:px-8 lg:px-12 py-8 lg:py-10 max-w-5xl">
          <div className="mb-8">
            <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#f2b705]">Minha conta</p>
            <h1 className="mt-1 text-2xl sm:text-3xl font-extrabold text-dark-text tracking-tight">{current.label}</h1>
          </div>

          {tab === "inicio" && (
            <Overview
              account={account}
              orders={orders}
              loading={loadingOrders}
              reviews={reviews}
              onReview={startReview}
              onGo={go}
              onOpenOrder={(o) => { go("pedidos"); setTimeout(() => setOpenOrder(o), 0); }}
            />
          )}
          {tab === "pedidos" && (
            <Orders
              orders={orders}
              loading={loadingOrders}
              onReload={() => loadOrders()}
              openOrder={openOrder}
              setOpenOrder={setOpenOrder}
              accessKey={accessKey}
              whatsappNumber={whatsappNumber}
              reviewableIds={new Set((reviews?.reviewable ?? []).map((r) => r.id))}
              onReview={startReview}
            />
          )}
          {tab === "dados" && <Profile account={account} onSaved={(a) => { setAccount(a); router.refresh(); }} />}
          {tab === "seguranca" && <Security />}
          {tab === "avaliacoes" && (
            reviewing ? (
              <AccountReviewForm
                order={reviewing}
                onBack={() => setReviewing(null)}
                onDone={() => { setReviewing(null); setJustReviewed(true); loadReviews(); window.scrollTo({ top: 0, behavior: "smooth" }); }}
              />
            ) : (
              <Reviews data={reviews} justReviewed={justReviewed} onReview={(o) => setReviewing(o)} />
            )
          )}
          {tab === "ajuda" && <Help whatsappNumber={whatsappNumber} whatsappMessage={whatsappMessage} />}

          <button type="button" onClick={signOut} className="lg:hidden mt-10 w-full flex items-center justify-center gap-2 py-3 text-sm text-muted hover:text-danger">
            <LogOut size={15} /> Sair da conta
          </button>
        </main>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────

function Avatar({ initials, small }: { initials: string; small?: boolean }) {
  return (
    <span className={`relative flex-shrink-0 rounded-full p-[2px] bg-gradient-to-br from-[#ffd84d] via-[#f2b705] to-accent ${small ? "w-10 h-10" : "w-12 h-12"}`}>
      <span className="w-full h-full rounded-full bg-dark-bg flex items-center justify-center text-sm font-extrabold text-[#ffd84d]">
        {initials || "Z"}
      </span>
    </span>
  );
}

function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-dark-border bg-dark-surface ${className}`}>{children}</div>;
}

function StatCard({ icon: Icon, label, value, tone }: { icon: React.ElementType; label: string; value: string; tone: "blue" | "gold" | "green" | "amber" }) {
  const tones = {
    blue: "from-accent/20 text-accent",
    gold: "from-[#f2b705]/20 text-[#ffd84d]",
    green: "from-success/20 text-success",
    amber: "from-warning/20 text-warning",
  }[tone];
  return (
    <Card className="p-5 relative overflow-hidden">
      <div className={`pointer-events-none absolute -top-10 -right-10 w-28 h-28 rounded-full bg-gradient-to-br ${tones.split(" ")[0]} to-transparent blur-2xl`} />
      <span className={`relative w-10 h-10 rounded-xl bg-dark-alt border border-dark-border flex items-center justify-center ${tones.split(" ")[1]}`}>
        <Icon size={18} />
      </span>
      <p className="relative mt-4 text-2xl font-extrabold text-dark-text tabular-nums">{value}</p>
      <p className="relative text-xs text-muted mt-0.5">{label}</p>
    </Card>
  );
}

function Overview({
  account, orders, loading, reviews, onReview, onGo, onOpenOrder,
}: {
  account: MyAccount;
  orders: PublicOrderDetail[] | null;
  loading: boolean;
  reviews: MyReviewsData | null;
  onReview: (orderId: string) => void;
  onGo: (t: AccountTab) => void;
  onOpenOrder: (o: PublicOrderDetail) => void;
}) {
  const toReview = reviews?.reviewable ?? [];
  const list = orders ?? [];
  const pending = list.filter(needsPayment);
  const ongoing = list.filter(isOngoing);
  const spent = list.filter((o) => o.payment_status === "confirmed").reduce((s, o) => s + Number(o.total), 0);
  const latest = list[0];
  const hour = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hour12: false, timeZone: "America/Sao_Paulo" }).format(new Date()));
  const greeting = hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";

  return (
    <div className="space-y-6">
      {/* Boas-vindas */}
      <div className="relative overflow-hidden rounded-3xl border border-[#f2b705]/25 bg-gradient-to-br from-accent/25 via-dark-surface to-[#f2b705]/15 p-6 sm:p-8">
        <div className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-[#f2b705]/15 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 -left-10 w-64 h-64 rounded-full bg-accent/20 blur-3xl" />
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <p className="flex items-center gap-1.5 text-xs font-semibold text-[#ffd84d]"><Sparkles size={14} /> Cliente China Imports Tz</p>
              <button type="button" onClick={() => onGo("avaliacoes")} className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#f2b705]/15 border border-[#f2b705]/40 text-[11px] font-bold text-[#ffd84d] hover:bg-[#f2b705]/25 transition-colors">
                <Coins size={12} /> {reviews ? reviews.points : "…"} PontosZ
              </button>
            </div>
            <h2 className="mt-2 text-2xl sm:text-3xl font-extrabold text-dark-text">{greeting}, {account.firstName}!</h2>
            <p className="mt-1 text-sm text-muted max-w-md">
              Aqui você acompanha seus pedidos, paga o que estiver pendente e cuida dos dados da sua conta.
            </p>
          </div>
          <Link href="/" className="inline-flex items-center gap-2 self-start sm:self-auto px-5 py-3 rounded-xl text-sm font-bold text-[#1a1200] bg-gradient-to-b from-[#ffd84d] to-[#f2b705] shadow-[0_10px_30px_-10px_rgba(242,183,5,0.8)] hover:brightness-105 transition">
            <ShoppingBag size={16} /> Continuar comprando
          </Link>
        </div>
      </div>

      {/* Números */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <StatCard icon={Package} label="Pedidos feitos" value={loading ? "…" : String(list.length)} tone="blue" />
        <StatCard icon={Truck} label="Em andamento" value={loading ? "…" : String(ongoing.length)} tone="green" />
        <StatCard icon={Clock} label="Aguardando pagamento" value={loading ? "…" : String(pending.length)} tone="amber" />
        <StatCard icon={Wallet} label="Total em compras" value={loading ? "…" : formatCurrency(spent)} tone="gold" />
      </div>

      {/* Pagamento pendente em destaque */}
      {pending.length > 0 && (
        <Card className="p-5 border-warning/40 bg-warning/5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-warning/15 text-warning flex items-center justify-center flex-shrink-0"><QrCode size={18} /></span>
              <div>
                <p className="text-sm font-bold text-dark-text">
                  {pending.length === 1 ? `Pedido #${pending[0].order_number} aguardando pagamento` : `${pending.length} pedidos aguardando pagamento`}
                </p>
                <p className="text-xs text-muted mt-0.5">Pague o Pix e envie o comprovante pra gente liberar o pedido.</p>
              </div>
            </div>
            <Link href={`/pagamento/${pending[0].id}?method=${pending[0].payment_method}`} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-[#1a1200] bg-gradient-to-b from-[#ffd84d] to-[#f2b705] hover:brightness-105 transition">
              Pagar agora <ArrowRight size={15} />
            </Link>
          </div>
        </Card>
      )}

      {/* Pedido concluído pra avaliar */}
      {toReview.length > 0 && (
        <Card className="p-5 border-[#f2b705]/40 bg-gradient-to-r from-[#f2b705]/10 to-transparent">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-xl bg-[#f2b705]/15 text-[#ffd84d] flex items-center justify-center flex-shrink-0 text-xl">😍</span>
              <div>
                <p className="text-sm font-bold text-dark-text">
                  {toReview.length === 1 ? `Seu pedido #${toReview[0].order_number} foi concluído!` : `${toReview.length} pedidos concluídos pra avaliar`}
                </p>
                <p className="text-xs text-muted mt-0.5">Conte como foi e ganhe <strong className="text-[#ffd84d]">10 PontosZ</strong> por avaliação aprovada.</p>
              </div>
            </div>
            <button type="button" onClick={() => onReview(toReview[0].id)} className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-[#1a1200] bg-gradient-to-b from-[#ffd84d] to-[#f2b705] hover:brightness-105 transition">
              <Star size={15} /> Avaliar agora
            </button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
        {/* Último pedido */}
        <Card className="xl:col-span-3 p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-dark-text">Último pedido</h3>
            {list.length > 0 && (
              <button type="button" onClick={() => onGo("pedidos")} className="text-xs font-semibold text-accent hover:underline">Ver todos</button>
            )}
          </div>
          {loading ? (
            <div className="flex items-center gap-2 text-sm text-muted py-6"><Loader2 size={16} className="animate-spin" /> Carregando seus pedidos...</div>
          ) : !latest ? (
            <EmptyOrders />
          ) : (
            <button type="button" onClick={() => (latest.status === "pending_payment" ? (window.location.href = `/pagamento/${latest.id}?method=${latest.payment_method}`) : onOpenOrder(latest))} className="w-full text-left group">
              <div className="flex items-center gap-4">
                <Thumbs order={latest} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-bold text-dark-text">#{latest.order_number}</span>
                    <OrderStatusPill order={latest} />
                  </div>
                  <p className="text-xs text-muted mt-1 truncate">
                    {latest.items.map((i) => `${i.quantity}x ${i.product_name}`).join(" · ")}
                  </p>
                  <p className="text-xs text-muted mt-0.5">{formatDateTime(latest.created_at).replace(",", " às")}</p>
                </div>
                <div className="text-right flex-shrink-0">
                  <p className="text-base font-extrabold text-dark-text tabular-nums">{formatCurrency(Number(latest.total))}</p>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent mt-1 group-hover:gap-1.5 transition-all">
                    {latest.status === "pending_payment" ? (inReview(latest) ? "Ver status" : "Pagar") : "Acompanhar"} <ChevronRight size={13} />
                  </span>
                </div>
              </div>
            </button>
          )}
        </Card>

        {/* Atalhos */}
        <Card className="xl:col-span-2 p-6">
          <h3 className="text-sm font-bold text-dark-text mb-4">Atalhos</h3>
          <div className="space-y-2">
            {([
              { t: "pedidos", icon: Package, label: "Acompanhar pedidos" },
              { t: "dados", icon: UserRound, label: "Atualizar meus dados" },
              { t: "seguranca", icon: KeyRound, label: "Trocar minha senha" },
              { t: "ajuda", icon: MessageCircle, label: "Falar com a equipe" },
            ] as const).map((s) => (
              <button key={s.t} type="button" onClick={() => onGo(s.t)} className="w-full flex items-center gap-3 p-3 rounded-xl bg-dark-alt border border-dark-border hover:border-accent/40 transition-colors text-left">
                <s.icon size={16} className="text-accent" />
                <span className="text-sm text-dark-text flex-1">{s.label}</span>
                <ChevronRight size={15} className="text-muted" />
              </button>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}

function Thumbs({ order }: { order: PublicOrderDetail }) {
  const imgs = order.items.map((i) => i.product_image).filter(Boolean).slice(0, 2) as string[];
  return (
    <div className="relative w-16 h-16 flex-shrink-0">
      {imgs.length === 0 ? (
        <span className="w-16 h-16 rounded-xl bg-dark-alt border border-dark-border flex items-center justify-center"><Package size={20} className="text-muted" /></span>
      ) : (
        imgs.map((src, i) => (
          // eslint-disable-next-line @next/next/no-img-element
          <img key={i} src={src} alt="" className={`absolute w-14 h-14 rounded-xl object-cover border-2 border-dark-surface bg-dark-alt ${i === 0 ? "top-0 left-0 z-10" : "bottom-0 right-0 opacity-80"}`} />
        ))
      )}
    </div>
  );
}

function EmptyOrders() {
  return (
    <div className="text-center py-8">
      <span className="mx-auto w-14 h-14 rounded-2xl bg-dark-alt border border-dark-border flex items-center justify-center"><ShoppingBag size={22} className="text-muted" /></span>
      <p className="mt-3 text-sm font-semibold text-dark-text">Você ainda não fez nenhum pedido</p>
      <p className="text-xs text-muted mt-1">Quando comprar, ele aparece aqui pra você acompanhar.</p>
      <Link href="/" className="inline-flex items-center gap-1.5 mt-4 text-sm font-semibold text-accent hover:underline">Ver produtos <ArrowRight size={14} /></Link>
    </div>
  );
}

function Orders({
  orders, loading, onReload, openOrder, setOpenOrder, accessKey, whatsappNumber, reviewableIds, onReview,
}: {
  reviewableIds: Set<string>;
  onReview: (orderId: string) => void;
  orders: PublicOrderDetail[] | null;
  loading: boolean;
  onReload: () => void;
  openOrder: PublicOrderDetail | null;
  setOpenOrder: (o: PublicOrderDetail | null) => void;
  accessKey: string | null;
  whatsappNumber: string;
}) {
  const [filter, setFilter] = useState<OrderFilter>("todos");
  const list = useMemo(() => orders ?? [], [orders]);
  const counts = {
    todos: list.length,
    pagamento: list.filter(needsPayment).length,
    analise: list.filter(inReview).length,
    andamento: list.filter(isOngoing).length,
    concluidos: list.filter((o) => o.status === "completed").length,
    cancelados: list.filter((o) => o.status === "cancelled").length,
  };
  const shown = list.filter((o) =>
    filter === "todos" ? true
      : filter === "pagamento" ? needsPayment(o)
      : filter === "analise" ? inReview(o)
      : filter === "andamento" ? isOngoing(o)
      : filter === "concluidos" ? o.status === "completed"
      : o.status === "cancelled"
  );

  if (openOrder && accessKey) {
    const fresh = list.find((o) => o.id === openOrder.id) ?? openOrder;
    return (
      <div className="space-y-4">
        <button type="button" onClick={() => setOpenOrder(null)} className="flex items-center gap-1.5 text-sm text-muted hover:text-accent transition-colors">
          <ArrowLeft size={15} /> Voltar para meus pedidos
        </button>
        <OrderDetailView key={fresh.order_number} order={fresh} cpf={accessKey} whatsappNumber={whatsappNumber} />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex gap-2 overflow-x-auto scrollbar-hide -mx-1 px-1">
          {([
            ["todos", "Todos"], ["pagamento", "Aguardando pagamento"], ["analise", "Em análise"], ["andamento", "Em andamento"],
            ["concluidos", "Concluídos"], ["cancelados", "Cancelados"],
          ] as [OrderFilter, string][]).map(([v, label]) => (
            <button
              key={v}
              type="button"
              onClick={() => setFilter(v)}
              className={[
                "whitespace-nowrap px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors",
                filter === v ? "bg-accent/15 border-accent/50 text-accent" : "border-dark-border text-muted hover:text-dark-text",
              ].join(" ")}
            >
              {label} <span className="opacity-60">({counts[v]})</span>
            </button>
          ))}
        </div>
        <button type="button" onClick={onReload} disabled={loading} className="flex items-center gap-1.5 text-xs text-muted hover:text-accent disabled:opacity-50">
          <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Atualizar
        </button>
      </div>

      {loading && !orders ? (
        <Card className="p-10 flex items-center justify-center gap-2 text-sm text-muted"><Loader2 size={16} className="animate-spin" /> Carregando seus pedidos...</Card>
      ) : list.length === 0 ? (
        <Card className="p-6"><EmptyOrders /></Card>
      ) : shown.length === 0 ? (
        <Card className="p-8 text-center text-sm text-muted">Nenhum pedido nesse filtro.</Card>
      ) : (
        <div className="space-y-3">
          {shown.map((o) =>
            o.status === "pending_payment" ? (
              <Card key={o.id} className={`p-5 ${inReview(o) ? "border-accent/30" : payStage(o) === "rejected" ? "border-danger/30" : "border-warning/30"}`}>
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <Thumbs order={o} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-bold text-dark-text">#{o.order_number}</span>
                      <OrderStatusPill order={o} />
                    </div>
                    <p className="text-xs text-muted mt-1 truncate">{o.items.map((i) => `${i.quantity}x ${i.product_name}`).join(" · ")}</p>
                    <p className="text-xs text-muted mt-0.5">{formatDateTime(o.created_at).replace(",", " às")} · {o.payment_method === "card" ? "Cartão (WhatsApp)" : "Pix"}</p>
                  </div>
                  <div className="flex sm:flex-col items-center sm:items-end justify-between gap-2">
                    <p className="text-base font-extrabold text-dark-text tabular-nums">{formatCurrency(Number(o.total))}</p>
                    <Link href={`/pagamento/${o.id}?method=${o.payment_method}`} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-[#1a1200] bg-gradient-to-b from-[#ffd84d] to-[#f2b705] hover:brightness-105 transition">
                      {payActionLabel(o)} <ArrowRight size={13} />
                    </Link>
                  </div>
                </div>
              </Card>
            ) : (
              <div key={o.id} className="space-y-2">
                <OrderSummaryCard order={o} onSelect={() => setOpenOrder(o)} />
                {reviewableIds.has(o.id) && (
                  <button type="button" onClick={() => onReview(o.id)} className="w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-[#f2b705]/40 bg-[#f2b705]/10 hover:bg-[#f2b705]/15 transition-colors">
                    <span className="flex items-center gap-2 text-sm font-semibold text-[#ffd84d]"><Star size={15} /> Avaliar este pedido</span>
                    <span className="text-xs text-muted">+10 PontosZ</span>
                  </button>
                )}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

function Profile({ account, onSaved }: { account: MyAccount; onSaved: (a: MyAccount) => void }) {
  const [name, setName] = useState(account.name);
  const [phone, setPhone] = useState(maskPhone(account.phone || ""));
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const dirty = name.trim() !== account.name || phone.replace(/\D/g, "") !== (account.phone || "").replace(/\D/g, "");

  const save = () =>
    start(async () => {
      setMsg(null);
      const res = await updateMyProfile({ name, phone });
      if (res.error || !res.account) { setMsg({ ok: false, text: res.error ?? "Erro ao salvar." }); return; }
      onSaved(res.account);
      setMsg({ ok: true, text: "Dados atualizados!" });
    });

  return (
    <Card className="p-6 sm:p-8 max-w-2xl space-y-5">
      <div>
        <h3 className="text-base font-bold text-dark-text">Informações pessoais</h3>
        <p className="text-xs text-muted mt-1">Usamos esses dados nos seus pedidos e pra falar com você no WhatsApp.</p>
      </div>
      <Input label="Nome completo" value={name} onChange={(e) => setName(capitalizeWords(e.target.value))} autoComplete="name" />
      <Input label="Telefone / WhatsApp" value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} maxLength={15} leftIcon={<Phone size={15} />} autoComplete="tel" />
      <div>
        <Input label="E-mail" value={account.email} readOnly disabled leftIcon={<Mail size={15} />} />
        <p className="text-[11px] text-muted mt-1.5 flex items-center gap-1"><Lock size={11} /> O e-mail é o seu login e não pode ser trocado por aqui. Fale com a equipe se precisar.</p>
      </div>
      {msg && <p className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
      <button type="button" onClick={save} disabled={!dirty || pending} className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-accent text-white text-sm font-bold hover:brightness-110 disabled:opacity-50 transition">
        {pending ? <Loader2 size={16} className="animate-spin" /> : <CheckCircle2 size={16} />} Salvar alterações
      </button>
    </Card>
  );
}

function Security() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const can = current.length > 0 && next.length >= 6 && confirm.length >= 6;

  const save = () =>
    start(async () => {
      setMsg(null);
      const res = await changeMyPassword({ current, next, confirm });
      if (res.error) { setMsg({ ok: false, text: res.error }); return; }
      setCurrent(""); setNext(""); setConfirm("");
      setMsg({ ok: true, text: "Senha trocada com sucesso!" });
    });

  const type = show ? "text" : "password";
  return (
    <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 max-w-4xl">
      <Card className="xl:col-span-2 p-6 sm:p-8 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-bold text-dark-text">Trocar senha</h3>
            <p className="text-xs text-muted mt-1">Mínimo de 6 caracteres.</p>
          </div>
          <button type="button" onClick={() => setShow((s) => !s)} className="flex items-center gap-1 text-xs text-muted hover:text-dark-text">
            {show ? <EyeOff size={14} /> : <Eye size={14} />} {show ? "Esconder" : "Mostrar"}
          </button>
        </div>
        <Input label="Senha atual" type={type} value={current} onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" />
        <Input label="Nova senha" type={type} value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" />
        <Input
          label="Repita a nova senha"
          type={type}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          autoComplete="new-password"
          error={confirm && next !== confirm ? "As senhas não são iguais." : undefined}
        />
        {msg && <p className={`text-sm ${msg.ok ? "text-success" : "text-danger"}`}>{msg.text}</p>}
        <button type="button" onClick={save} disabled={!can || pending} className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-accent text-white text-sm font-bold hover:brightness-110 disabled:opacity-50 transition">
          {pending ? <Loader2 size={16} className="animate-spin" /> : <KeyRound size={16} />} Trocar senha
        </button>
      </Card>
      <Card className="p-6 bg-gradient-to-br from-success/10 to-transparent border-success/25 h-fit">
        <ShieldCheck size={22} className="text-success" />
        <h4 className="mt-3 text-sm font-bold text-dark-text">Sua conta protegida</h4>
        <ul className="mt-2 space-y-1.5 text-xs text-muted">
          <li>• Seus pedidos só aparecem com e-mail e senha.</li>
          <li>• Não compartilhe sua senha com ninguém.</li>
          <li>• Esqueceu? Peça uma nova no WhatsApp da loja.</li>
        </ul>
      </Card>
    </div>
  );
}

function Reviews({
  data, justReviewed, onReview,
}: {
  data: MyReviewsData | null;
  justReviewed: boolean;
  onReview: (o: MyReviewableOrder) => void;
}) {
  if (!data) {
    return <Card className="p-10 flex items-center justify-center gap-2 text-sm text-muted"><Loader2 size={16} className="animate-spin" /> Carregando...</Card>;
  }
  const statusLabel = { pending: "Em análise", approved: "Aprovada", rejected: "Não aprovada" } as const;
  const statusClass = {
    pending: "bg-warning/10 text-warning border-warning/30",
    approved: "bg-success/10 text-success border-success/30",
    rejected: "bg-danger/10 text-danger border-danger/30",
  } as const;

  return (
    <div className="space-y-6 max-w-4xl">
      {justReviewed && (
        <Card className="p-5 border-success/40 bg-success/10 flex items-start gap-3">
          <PartyPopper size={22} className="text-success flex-shrink-0" />
          <div>
            <p className="text-sm font-bold text-dark-text">Avaliação enviada! Obrigado ✨</p>
            <p className="text-xs text-muted mt-0.5">Nossa equipe vai conferir. Assim que for aprovada, você ganha 10 PontosZ.</p>
          </div>
        </Card>
      )}

      {/* PontosZ */}
      <div className="relative overflow-hidden rounded-3xl border border-[#f2b705]/40 bg-gradient-to-br from-[#f2b705]/20 via-dark-surface to-accent/15 p-6 sm:p-8">
        <div className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-[#f2b705]/20 blur-3xl" />
        <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div>
            <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.18em] text-[#ffd84d]"><Coins size={14} /> Seus PontosZ</p>
            <p className="mt-2 text-5xl font-black text-dark-text tabular-nums">{data.points}</p>
            <p className="mt-2 text-sm text-muted max-w-md">
              Cada avaliação aprovada vale <strong className="text-[#ffd84d]">10 PontosZ</strong>. Em breve você vai poder trocar por descontos e brindes.
            </p>
          </div>
          <span className="self-start sm:self-auto w-20 h-20 rounded-2xl bg-gradient-to-br from-[#ffd84d] to-[#f2b705] flex items-center justify-center shadow-[0_14px_40px_-12px_rgba(242,183,5,0.8)]">
            <Gift size={36} className="text-[#1a1200]" />
          </span>
        </div>
      </div>

      {/* Pedidos pra avaliar */}
      <Card className="p-6">
        <h3 className="text-sm font-bold text-dark-text">Pedidos para avaliar</h3>
        <p className="text-xs text-muted mt-0.5">Aparecem aqui assim que o pedido é concluído.</p>
        {data.reviewable.length === 0 ? (
          <p className="mt-5 text-sm text-muted">Nenhum pedido esperando avaliação agora.</p>
        ) : (
          <div className="mt-4 space-y-2">
            {data.reviewable.map((o) => (
              <div key={o.id} className="flex items-center gap-3 p-3 rounded-xl bg-dark-alt border border-dark-border">
                {o.items[0]?.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={o.items[0].image} alt="" className="w-12 h-12 rounded-lg object-cover flex-shrink-0" />
                ) : (
                  <span className="w-12 h-12 rounded-lg bg-dark-surface flex items-center justify-center flex-shrink-0"><Package size={18} className="text-muted" /></span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-sm font-bold text-dark-text">#{o.order_number}</p>
                  <p className="text-xs text-muted truncate">{o.items.map((i) => `${i.quantity}x ${i.name}`).join(" · ")}</p>
                </div>
                <button type="button" onClick={() => onReview(o)} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-[#1a1200] bg-gradient-to-b from-[#ffd84d] to-[#f2b705] hover:brightness-105 transition flex-shrink-0">
                  <Star size={13} /> Avaliar
                </button>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Minhas avaliações */}
      <Card className="p-6">
        <h3 className="text-sm font-bold text-dark-text">Minhas avaliações</h3>
        {data.reviews.length === 0 ? (
          <p className="mt-4 text-sm text-muted">Você ainda não enviou avaliações.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {data.reviews.map((r) => {
              const f = REVIEW_FACES.find((x) => x.rating === Math.round(r.rating));
              return (
                <div key={r.id} className="p-4 rounded-xl bg-dark-alt border border-dark-border">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2">
                      <span className="text-2xl">{f?.emoji}</span>
                      <div>
                        <p className="text-sm font-semibold text-dark-text">{f?.label} · <span className="font-mono">#{r.order_number}</span></p>
                        <p className="text-[11px] text-muted">{formatDateTime(r.created_at).replace(",", " às")}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {r.points_awarded && <span className="flex items-center gap-1 text-[11px] font-bold text-[#ffd84d]"><Coins size={12} /> +10</span>}
                      <span className={`px-2 py-0.5 rounded-full border text-[11px] font-semibold ${statusClass[r.status]}`}>{statusLabel[r.status]}</span>
                    </div>
                  </div>
                  <p className="mt-2 text-sm text-dark-text/90 leading-relaxed line-clamp-3">{r.description}</p>
                  {(r.images.length > 0 || r.videos.length > 0) && (
                    <p className="mt-2 text-[11px] text-muted">{r.images.length} foto(s) · {r.videos.length} vídeo(s)</p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* Extrato */}
      {data.history.length > 0 && (
        <Card className="p-6">
          <h3 className="text-sm font-bold text-dark-text">Extrato de PontosZ</h3>
          <div className="mt-3 divide-y divide-dark-border">
            {data.history.map((h) => (
              <div key={h.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <p className="text-dark-text">{h.reason}</p>
                  <p className="text-[11px] text-muted">{formatDateTime(h.created_at).replace(",", " às")}</p>
                </div>
                <span className={`font-bold tabular-nums ${h.points >= 0 ? "text-[#ffd84d]" : "text-danger"}`}>{h.points >= 0 ? "+" : ""}{h.points}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}

function Help({ whatsappNumber, whatsappMessage }: { whatsappNumber: string; whatsappMessage?: string }) {
  const wa = generateStoreWhatsAppLink(whatsappNumber, whatsappMessage ?? "Olá! Preciso de ajuda com minha conta.");
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-4xl">
      <Card className="relative overflow-hidden p-6 sm:p-8 md:col-span-2 border-whatsapp/30 bg-gradient-to-br from-whatsapp/10 via-dark-surface to-dark-surface">
        <MessageCircle size={26} className="text-whatsapp" />
        <h3 className="mt-3 text-xl font-extrabold text-dark-text">Fale com a nossa equipe</h3>
        <p className="mt-1 text-sm text-muted max-w-lg">Dúvidas sobre pagamento, envio ou produtos? Chame no WhatsApp que a gente responde rapidinho.</p>
        <a href={wa} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-whatsapp text-white text-sm font-bold hover:brightness-110 transition">
          <MessageCircle size={16} /> Chamar no WhatsApp
        </a>
      </Card>
      {[
        { href: "/atendimento", title: "Perguntas frequentes", text: "Pagamento, envio, prazos e mais." },
        { href: "/minha-conta?aba=pedidos", title: "Rastrear pedido", text: "Status e etiqueta de envio." },
      ].map((l) => (
        <Link key={l.href} href={l.href} className="group">
          <Card className="p-6 h-full hover:border-accent/40 transition-colors">
            <p className="text-sm font-bold text-dark-text flex items-center justify-between">{l.title} <ChevronRight size={16} className="text-muted group-hover:text-accent" /></p>
            <p className="text-xs text-muted mt-1">{l.text}</p>
          </Card>
        </Link>
      ))}
    </div>
  );
}

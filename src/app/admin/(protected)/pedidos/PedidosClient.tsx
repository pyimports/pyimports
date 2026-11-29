"use client";

import React, { useState, useEffect, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, ChevronRight } from "lucide-react";
import { StatusBadge } from "@/components/common/Badge";
import { SearchInput } from "@/components/common/SearchInput";
import { Select } from "@/components/common/Select";
import { OrderStatusSelect } from "@/components/admin/OrderStatusSelect";
import { ProofQuickActions } from "@/components/admin/ProofQuickActions";
import { formatCurrency, formatDate, formatTime } from "@/lib/formatters";
import { updateOrderStatus } from "@/lib/actions/orders";
import { routes } from "@/lib/routes";
import { ORDER_STATUS_LABELS } from "@/types";
import type { OrderStatus } from "@/types";
import type { AdminOrder } from "@/lib/db/orders";

const STATUS_OPTIONS = [
  { value: "", label: "Todos os status" },
  { value: "pending_payment",       label: ORDER_STATUS_LABELS.pending_payment },
  { value: "payment_confirmed",     label: ORDER_STATUS_LABELS.payment_confirmed },
  { value: "shipping_link_pending", label: ORDER_STATUS_LABELS.shipping_link_pending },
  { value: "shipping_paid",         label: ORDER_STATUS_LABELS.shipping_paid },
  { value: "label_issued",          label: ORDER_STATUS_LABELS.label_issued },
  { value: "completed",             label: ORDER_STATUS_LABELS.completed },
  { value: "cancelled",             label: ORDER_STATUS_LABELS.cancelled },
];

interface Props {
  initialOrders: AdminOrder[];
  proofSubmittedIds?: string[];
}

export function PedidosClient({ initialOrders, proofSubmittedIds = [] }: Props) {
  const proofSet = new Set(proofSubmittedIds);
  // Precisa de ação de alguém da equipe: comprovante Pix em análise ou
  // cliente de cartão que foi pro WhatsApp da vendedora.
  const needsAction = (o: AdminOrder) =>
    o.status === "pending_payment" && (proofSet.has(o.id) || o.payment_method === "card");
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  // Mesmo motivo do PedidoClient (detalhe do pedido): status muda pelo lado
  // do cliente a qualquer momento, o admin não deveria precisar de F5 pra ver.
  useEffect(() => {
    const interval = setInterval(() => router.refresh(), 5_000);
    const handleVisible = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    document.addEventListener("visibilitychange", handleVisible);
    window.addEventListener("focus", handleVisible);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisible);
      window.removeEventListener("focus", handleVisible);
    };
  }, [router]);

  // "Aguardando pagamento", "Pedido Finalizado" e "Cancelado" só aparecem na
  // lista quando o admin filtra especificamente por esse status — na visão
  // geral (sem filtro) ficam escondidos, pra não poluir a lista com pedidos
  // que ainda não pagaram, já foram concluídos ou foram cancelados.
  const HIDDEN_BY_DEFAULT: OrderStatus[] = ["pending_payment", "completed", "cancelled"];

  const filtered = initialOrders.filter((o) => {
    const q = search.toLowerCase();
    const matchSearch =
      !q ||
      o.order_number.toLowerCase().includes(q) ||
      o.customer_name.toLowerCase().includes(q) ||
      o.customer_email.toLowerCase().includes(q);
    const matchStatus = statusFilter === "__proof"
      ? proofSet.has(o.id)
      : statusFilter
      ? o.status === statusFilter
      : !HIDDEN_BY_DEFAULT.includes(o.status) || needsAction(o);
    return matchSearch && matchStatus;
  }).sort((a, b) => Number(proofSet.has(b.id)) - Number(proofSet.has(a.id)));

  const proofCount = initialOrders.filter((o) => proofSet.has(o.id)).length;

  const handleStatusChange = (orderId: string) => async (newStatus: OrderStatus) => {
    startTransition(async () => {
      await updateOrderStatus(orderId, newStatus);
      router.refresh();
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-dark-text">Pedidos</h1>
        <p className="text-sm text-muted mt-1">
          {filtered.length} pedido{filtered.length !== 1 ? "s" : ""}
        </p>
      </div>

      {proofCount > 0 && (
        <button
          type="button"
          onClick={() => setStatusFilter(statusFilter === "__proof" ? "" : "__proof")}
          className="w-full flex items-center justify-between gap-3 p-4 rounded-2xl border border-warning/40 bg-warning/10 hover:bg-warning/15 transition-colors text-left"
        >
          <span className="text-sm font-bold text-warning">
            {proofCount} comprovante{proofCount > 1 ? "s" : ""} de pagamento esperando análise
          </span>
          <span className="text-xs font-semibold text-warning whitespace-nowrap">
            {statusFilter === "__proof" ? "Ver todos os pedidos" : "Ver só esses →"}
          </span>
        </button>
      )}

      {/* Filtros */}
      <div className="flex flex-col sm:flex-row gap-3">
        <SearchInput
          value={search}
          onChange={setSearch}
          placeholder="Buscar por pedido, cliente ou e-mail..."
          className="flex-1"
        />
        <div className="w-full sm:w-52">
          <Select
            value={statusFilter}
            onChange={setStatusFilter}
            options={STATUS_OPTIONS}
            placeholder="Filtrar status"
          />
        </div>
      </div>

      {/* Celular: cartões */}
      <div className="lg:hidden space-y-2.5">
        {filtered.map((order) => {
          const proof = proofSet.has(order.id);
          return (
            <div
              key={order.id}
              className={[
                "rounded-2xl border bg-dark-surface overflow-hidden",
                proof ? "border-warning/50 shadow-[0_8px_30px_-12px_rgba(245,158,11,0.45)]" : "border-dark-border",
              ].join(" ")}
            >
              <Link href={routes.admin.pedido(order.id)} className="block p-4 active:bg-dark-hover">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[13px] font-bold text-dark-text">#{order.order_number}</p>
                    <p className="text-sm font-semibold text-dark-text truncate mt-1">{order.customer_name}</p>
                    <p className="text-[11px] text-muted truncate">{order.customer_email}</p>
                  </div>
                  <div className="text-right flex-shrink-0">
                    <p className="text-base font-extrabold text-dark-text tabular-nums">{formatCurrency(order.total)}</p>
                    <p className="text-[11px] text-muted mt-0.5">{formatDate(order.created_at)} · {formatTime(order.created_at)}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-wrap mt-3">
                  {proof ? (
                    <span className="px-2 py-0.5 rounded-full border border-warning/40 bg-warning/10 text-[11px] font-bold text-warning">Comprovante em análise</span>
                  ) : (
                    <StatusBadge status={order.status} size="sm" />
                  )}
                  {order.payment_method === "card" && (
                    <span className="px-2 py-0.5 rounded-full border border-whatsapp/30 bg-whatsapp/10 text-[11px] font-semibold text-whatsapp">Cartão</span>
                  )}
                  <span className="text-[11px] text-muted">{order.item_count} {order.item_count === 1 ? "item" : "itens"}</span>
                  <ChevronRight size={16} className="ml-auto text-muted" />
                </div>
              </Link>
              <div className="px-4 py-3 border-t border-dark-border bg-dark-alt/40">
                {proof ? (
                  <ProofQuickActions orderId={order.id} orderNumber={order.order_number} />
                ) : (
                  <OrderStatusSelect currentStatus={order.status} onStatusChange={handleStatusChange(order.id)} />
                )}
              </div>
            </div>
          );
        })}
        {filtered.length === 0 && (
          <div className="rounded-2xl border border-dark-border bg-dark-surface p-10 text-center text-sm text-muted">Nenhum pedido encontrado.</div>
        )}
      </div>

      {/* Computador: tabela */}
      <div className="hidden lg:block bg-dark-surface rounded-2xl border border-dark-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-dark-border bg-dark-alt">
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">Pedido</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">Cliente</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">Data</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">Itens</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">Total</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">Status</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider">Ações</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((order) => (
                <tr key={order.id} className="border-b border-dark-border last:border-0 hover:bg-dark-hover transition-colors">
                  <td className="px-4 py-3 font-mono text-xs font-medium text-dark-text">
                    {order.order_number}
                    {proofSet.has(order.id) && (
                      <span className="block mt-1 font-sans text-[10px] font-bold uppercase tracking-wide text-warning">Comprovante em análise</span>
                    )}
                    {order.status === "pending_payment" && order.payment_method === "card" && (
                      <span className="block mt-1 font-sans text-[10px] font-bold uppercase tracking-wide text-whatsapp">Cartão · WhatsApp</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="text-sm text-dark-text">{order.customer_name}</div>
                    <div className="text-xs text-muted">{order.customer_email}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                    {formatDate(order.created_at)}
                    <div className="text-[11px] text-muted/70">{formatTime(order.created_at)}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-muted">
                    {order.item_count} {order.item_count === 1 ? "item" : "itens"}
                  </td>
                  <td className="px-4 py-3 font-bold text-dark-text whitespace-nowrap">
                    {formatCurrency(order.total)}
                  </td>
                  <td className="px-4 py-3">
                    {proofSet.has(order.id) ? (
                      <ProofQuickActions orderId={order.id} orderNumber={order.order_number} />
                    ) : (
                      <OrderStatusSelect
                        currentStatus={order.status}
                        onStatusChange={handleStatusChange(order.id)}
                      />
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <Link href={routes.admin.pedido(order.id)}>
                      <button className="flex items-center gap-1.5 text-xs text-muted hover:text-accent transition-colors">
                        <Eye size={14} />
                        Ver
                      </button>
                    </Link>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12 text-center text-muted text-sm">
                    Nenhum pedido encontrado.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

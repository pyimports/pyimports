"use client";

import React, { useState, useOptimistic, useTransition } from "react";
import { Plus, Edit2, Trash2, AlertCircle, Clock } from "lucide-react";
import { Button } from "@/components/common/Button";
import { Badge } from "@/components/common/Badge";
import { Toggle } from "@/components/common/Toggle";
import { SearchInput } from "@/components/common/SearchInput";
import { formatCurrency } from "@/lib/formatters";
import { isPromotionLive, getPromotionCountdown, formatPromotionCountdown } from "@/lib/promotion";
import {
  createDiscountCampaign,
  updateDiscountCampaign,
  deleteDiscountCampaign,
  toggleDiscountCampaignActive,
} from "@/lib/actions/discount-campaigns";
import { DiscountCampaignFormModal } from "./DiscountCampaignFormModal";
import type { AdminDiscountCampaign, DiscountCampaignFormInput } from "@/lib/actions/discount-campaigns";
import type { AdminProduct } from "@/lib/db/admin";

interface SelectOption {
  value: string;
  label: string;
}

interface Props {
  initialCampaigns: AdminDiscountCampaign[];
  products: AdminProduct[];
  categories: SelectOption[];
}

function campaignStatus(c: AdminDiscountCampaign): { label: string; variant: "success" | "neutral" | "warning" } {
  if (!c.active) return { label: "Inativo", variant: "neutral" };
  const live = isPromotionLive({ promotional_active: c.active, promotional_starts_at: c.starts_at, promotional_ends_at: c.ends_at });
  if (live) return { label: "Ativo agora", variant: "success" };
  if (c.starts_at && new Date(c.starts_at).getTime() > Date.now()) return { label: "Agendado", variant: "warning" };
  return { label: "Encerrado", variant: "warning" };
}

export function DescontosClient({ initialCampaigns, products, categories }: Props) {
  const [campaigns, setOptimisticCampaigns] = useOptimistic(initialCampaigns);
  const [, startTransition] = useTransition();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<AdminDiscountCampaign | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const openCreate = () => {
    setEditing(null);
    setActionError(null);
    setFormOpen(true);
  };

  const openEdit = (campaign: AdminDiscountCampaign) => {
    setEditing(campaign);
    setActionError(null);
    setFormOpen(true);
  };

  const handleSave = async (input: DiscountCampaignFormInput): Promise<{ error?: string }> => {
    if (editing) {
      return updateDiscountCampaign(editing.id, input);
    }
    return createDiscountCampaign(input);
  };

  const handleToggle = (campaign: AdminDiscountCampaign) => {
    const next = !campaign.active;
    startTransition(async () => {
      setOptimisticCampaigns((prev) => prev.map((c) => (c.id === campaign.id ? { ...c, active: next } : c)));
      const res = await toggleDiscountCampaignActive(campaign.id, next);
      if (res.error) setActionError(res.error);
    });
  };

  const handleDelete = async (id: string) => {
    startTransition(async () => {
      setOptimisticCampaigns((prev) => prev.filter((c) => c.id !== id));
      const res = await deleteDiscountCampaign(id);
      if (res.error) setActionError(res.error);
    });
    setDeleteConfirm(null);
  };

  // Mapa produto -> nome da campanha, excluindo a que está sendo editada
  // agora (pra não avisar "já está em outra promoção" dos próprios produtos
  // dela mesma).
  const assignedElsewhere = new Map<string, string>();
  campaigns
    .filter((c) => c.id !== editing?.id)
    .forEach((c) => c.products.forEach((p) => assignedElsewhere.set(p.id, c.name)));

  const activeCount = campaigns.filter((c) => c.active).length;

  const filtered = campaigns.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return c.name.toLowerCase().includes(q) || c.products.some((p) => p.name.toLowerCase().includes(q));
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold text-dark-text">Área de Desconto</h1>
          <p className="text-sm text-muted mt-1">
            {filtered.length} de {campaigns.length} descontos · {activeCount} ativos
          </p>
        </div>
        <Button variant="accent" leftIcon={<Plus size={16} />} onClick={openCreate}>
          Novo desconto
        </Button>
      </div>

      {actionError && (
        <div className="flex items-center gap-2 rounded-xl bg-danger/10 border border-danger/30 px-4 py-3 text-sm text-danger">
          <AlertCircle size={15} className="flex-shrink-0" />
          {actionError}
          <button onClick={() => setActionError(null)} className="ml-auto text-danger/60 hover:text-danger text-xs underline">
            Fechar
          </button>
        </div>
      )}

      <SearchInput
        value={search}
        onChange={setSearch}
        placeholder="Buscar por nome do desconto ou produto..."
      />

      <div className="bg-dark-surface rounded-2xl border border-dark-border overflow-hidden">
        {campaigns.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-muted text-sm">Nenhum desconto criado ainda.</p>
            <button onClick={openCreate} className="mt-3 text-sm text-accent hover:underline">
              Criar o primeiro desconto
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-muted text-sm">Nenhum desconto encontrado com esse filtro.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-dark-border bg-dark-alt">
                  {["Desconto", "Produtos", "Preço Pix", "Prazo", "Status", "Ativo", "Ações"].map((h) => (
                    <th key={h} className="text-left px-4 py-3 text-xs font-semibold text-muted uppercase tracking-wider whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => {
                  const status = campaignStatus(c);
                  const countdown = c.ends_at ? getPromotionCountdown(c.ends_at) : null;
                  const previewNames = c.products.slice(0, 3).map((p) => p.name).join(", ");
                  const extraCount = c.products.length - 3;
                  return (
                    <tr key={c.id} className="border-b border-dark-border last:border-0 hover:bg-dark-hover transition-colors">
                      <td className="px-4 py-3 font-semibold text-dark-text">{c.name}</td>
                      <td className="px-4 py-3 text-xs text-muted max-w-[220px]">
                        <p className="truncate">{previewNames || "—"}{extraCount > 0 ? ` +${extraCount}` : ""}</p>
                        <p className="text-muted/70 mt-0.5">{c.products.length} produto{c.products.length === 1 ? "" : "s"}</p>
                      </td>
                      <td className="px-4 py-3 font-bold text-accent whitespace-nowrap">{formatCurrency(c.price_pix_promotional)}</td>
                      <td className="px-4 py-3 text-xs text-muted whitespace-nowrap">
                        {countdown ? (
                          <span className="flex items-center gap-1 text-warning font-medium">
                            <Clock size={11} />
                            {formatPromotionCountdown(countdown)}
                          </span>
                        ) : c.ends_at ? (
                          <span className="text-muted/60">Encerrado</span>
                        ) : (
                          <span className="text-muted/60">Sem prazo</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge label={status.label} variant={status.variant} size="sm" />
                      </td>
                      <td className="px-4 py-3">
                        <Toggle checked={c.active} onChange={() => handleToggle(c)} size="sm" />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <button onClick={() => openEdit(c)} className="text-muted hover:text-accent transition-colors" title="Editar desconto">
                            <Edit2 size={14} />
                          </button>
                          {deleteConfirm === c.id ? (
                            <div className="flex items-center gap-1.5">
                              <button onClick={() => handleDelete(c.id)} className="text-xs text-danger font-semibold hover:underline">
                                Confirmar
                              </button>
                              <button onClick={() => setDeleteConfirm(null)} className="text-xs text-muted hover:text-dark-text">
                                Cancelar
                              </button>
                            </div>
                          ) : (
                            <button onClick={() => setDeleteConfirm(c.id)} className="text-muted hover:text-danger transition-colors" title="Excluir desconto">
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <DiscountCampaignFormModal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        editing={editing}
        products={products}
        categories={categories}
        assignedElsewhere={assignedElsewhere}
        onSave={handleSave}
      />
    </div>
  );
}

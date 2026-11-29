"use client";

import React, { useState, useEffect, useMemo } from "react";
import { Search, X, AlertTriangle } from "lucide-react";
import { Modal } from "@/components/common/Modal";
import { Input } from "@/components/common/Input";
import { Select } from "@/components/common/Select";
import { Toggle } from "@/components/common/Toggle";
import { Button } from "@/components/common/Button";
import { formatCurrency } from "@/lib/formatters";
import { getPromotionCountdown, formatPromotionCountdown } from "@/lib/promotion";
import type { AdminDiscountCampaign, DiscountCampaignFormInput } from "@/lib/actions/discount-campaigns";
import type { AdminProduct } from "@/lib/db/admin";

// Busca sem acento/maiúscula — "tirzep" acha "Tirzepatida".
function normalize(s: string): string {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}
function fuzzyMatch(q: string, text: string): boolean {
  const hay = normalize(text);
  return normalize(q).split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
}

interface SelectOption {
  value: string;
  label: string;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  editing: AdminDiscountCampaign | null;
  products: AdminProduct[];
  categories: SelectOption[];
  // productId -> nome da campanha que já usa esse produto (outra campanha,
  // não a que está sendo editada agora) — só um aviso, nunca bloqueia.
  assignedElsewhere: Map<string, string>;
  onSave: (input: DiscountCampaignFormInput) => Promise<{ error?: string }>;
}

const EMPTY: DiscountCampaignFormInput = {
  name: "",
  pricePix: "",
  active: true,
  startsAt: "",
  endsAt: "",
  productIds: [],
};

function toInput(c: AdminDiscountCampaign): DiscountCampaignFormInput {
  return {
    name:      c.name,
    pricePix:  String(c.price_pix_promotional),
    active:    c.active,
    startsAt:  c.starts_at ? toLocalInputValue(c.starts_at) : "",
    endsAt:    c.ends_at   ? toLocalInputValue(c.ends_at)   : "",
    productIds: c.products.map((p) => p.id),
  };
}

// "2026-10-20T14:30:00+00:00" -> "2026-10-20T11:30" (datetime-local não aceita
// timezone no value, precisa já vir no horário local do navegador).
function toLocalInputValue(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function mainImage(product: AdminProduct): string | undefined {
  const media = product.media ?? [];
  return (media.find((m) => m.is_main) ?? media[0])?.thumbnail_url ?? (media.find((m) => m.is_main) ?? media[0])?.url;
}

// Seletor de produtos — busca por nome/SKU + filtro por categoria, lista com
// checkbox mostrando foto/preço/categoria, chips removíveis dos selecionados
// em cima. Avisa (sem bloquear) quando um produto já está em outra promoção.
function ProductPicker({
  products,
  categories,
  selected,
  onChange,
  assignedElsewhere,
  disabled,
}: {
  products: AdminProduct[];
  categories: SelectOption[];
  selected: string[];
  onChange: (ids: string[]) => void;
  assignedElsewhere: Map<string, string>;
  disabled?: boolean;
}) {
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const categoryName = useMemo(() => {
    const map = new Map(categories.map((c) => [c.value, c.label]));
    return (id: string | null) => (id ? map.get(id) ?? "—" : "—");
  }, [categories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return products.filter((p) => {
      const matchSearch = !q || fuzzyMatch(q, `${p.name} ${p.sku}`);
      const matchCategory = !categoryFilter || p.category_id === categoryFilter;
      return matchSearch && matchCategory;
    });
  }, [products, search, categoryFilter]);

  const toggle = (id: string) => {
    onChange(selected.includes(id) ? selected.filter((s) => s !== id) : [...selected, id]);
  };

  const selectedProducts = selected
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is AdminProduct => !!p);

  return (
    <div>
      <p className="text-sm font-medium text-dark-text mb-1.5">
        Produtos da promoção <span className="text-muted font-normal">({selected.length} selecionado{selected.length === 1 ? "" : "s"})</span>
      </p>

      {selectedProducts.length > 0 && (
        <div className="flex flex-wrap gap-1.5 mb-2">
          {selectedProducts.map((p) => (
            <span
              key={p.id}
              className="inline-flex items-center gap-1 bg-accent/10 border border-accent/30 text-accent text-xs font-medium rounded-lg px-2 py-1"
            >
              {p.name}
              <button type="button" onClick={() => toggle(p.id)} disabled={disabled} className="hover:text-danger">
                <X size={11} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="flex gap-2 mb-2">
        <div className="relative flex-1">
          <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted pointer-events-none" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou SKU..."
            disabled={disabled}
            className="w-full bg-dark-surface border border-dark-border-light rounded-xl pl-8 pr-3 py-2 text-xs text-dark-text placeholder-muted outline-none focus:border-accent focus:ring-2 focus:ring-accent/20 transition-all"
          />
        </div>
        <div className="w-40 flex-shrink-0">
          <Select
            value={categoryFilter}
            onChange={setCategoryFilter}
            options={[{ value: "", label: "Todas categorias" }, ...categories]}
            disabled={disabled}
          />
        </div>
      </div>

      <div className="max-h-64 overflow-y-auto bg-dark-alt border border-dark-border-light rounded-xl divide-y divide-dark-border">
        {filtered.length === 0 ? (
          <p className="px-3 py-3 text-xs text-muted">Nenhum produto encontrado.</p>
        ) : (
          filtered.map((p) => {
            const otherCampaign = assignedElsewhere.get(p.id);
            const image = mainImage(p);
            return (
              <label
                key={p.id}
                className="flex items-center gap-3 px-3 py-2.5 text-xs text-dark-text cursor-pointer hover:bg-dark-hover"
              >
                <input
                  type="checkbox"
                  checked={selected.includes(p.id)}
                  onChange={() => toggle(p.id)}
                  disabled={disabled}
                  className="accent-accent flex-shrink-0"
                />
                {image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={image} alt={p.name} className="w-9 h-9 rounded-lg object-cover border border-dark-border flex-shrink-0" />
                ) : (
                  <div className="w-9 h-9 rounded-lg bg-dark-surface border border-dark-border flex-shrink-0" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-dark-text truncate">{p.name}</p>
                  <p className="text-muted">
                    {p.sku} · {categoryName(p.category_id)} · {formatCurrency(p.price_pix ?? 0)}
                  </p>
                  {otherCampaign && !selected.includes(p.id) && (
                    <p className="flex items-center gap-1 text-warning mt-0.5">
                      <AlertTriangle size={10} />
                      Já está em: {otherCampaign}
                    </p>
                  )}
                </div>
              </label>
            );
          })
        )}
      </div>
    </div>
  );
}

export function DiscountCampaignFormModal({
  isOpen,
  onClose,
  editing,
  products,
  categories,
  assignedElsewhere,
  onSave,
}: Props) {
  const [form, setForm] = useState<DiscountCampaignFormInput>(EMPTY);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setForm(editing ? toInput(editing) : EMPTY);
      setError("");
    }
  }, [isOpen, editing]);

  const set = <K extends keyof DiscountCampaignFormInput>(key: K, value: DiscountCampaignFormInput[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    // Converte "datetime-local" pra ISO AQUI (no navegador) — new Date(...)
    // sem fuso usa o horário local de quem está rodando o código. Feito no
    // client, usa o fuso do admin (Brasil); feito na Server Action, usaria
    // o fuso do servidor (UTC, Vercel), adiantando a data/hora em 3h sem
    // avisar ninguém.
    const payload: DiscountCampaignFormInput = {
      ...form,
      startsAt: form.startsAt ? new Date(form.startsAt).toISOString() : "",
      endsAt:   form.endsAt   ? new Date(form.endsAt).toISOString()   : "",
    };
    const result = await onSave(payload);
    setSaving(false);
    if (result.error) {
      setError(result.error);
    } else {
      onClose();
    }
  };

  const isEdit = !!editing;

  // Produtos selecionados cujo preço original já é igual ou menor que o
  // promocional digitado — aviso não-bloqueante (o dono pode ter um motivo,
  // mas provavelmente é engano).
  const noRealDiscount = useMemo(() => {
    const promo = parseFloat(form.pricePix);
    if (isNaN(promo)) return [];
    return form.productIds
      .map((id) => products.find((p) => p.id === id))
      .filter((p): p is AdminProduct => !!p && p.price_pix != null && p.price_pix <= promo)
      .map((p) => p.name);
  }, [form.pricePix, form.productIds, products]);

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? "Editar desconto" : "Novo desconto"}
      size="xl"
      footer={
        <>
          <Button variant="secondary" size="sm" onClick={onClose} disabled={saving}>
            Cancelar
          </Button>
          <Button
            variant="accent"
            size="sm"
            onClick={handleSubmit as unknown as React.MouseEventHandler}
            disabled={saving}
          >
            {saving ? "Salvando…" : isEdit ? "Salvar alterações" : "Criar desconto"}
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {error && (
          <div className="rounded-xl bg-danger/10 border border-danger/30 px-4 py-3 text-sm text-danger">
            {error}
          </div>
        )}

        {/* Nome + Ativo */}
        <div className="flex items-end gap-4">
          <div className="flex-1">
            <Input
              label="Nome da promoção"
              required
              placeholder="Ex: Black Friday Tirzepatidas"
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              disabled={saving}
            />
          </div>
          <div className="flex-shrink-0 pb-0.5">
            <Toggle checked={form.active} onChange={(v) => set("active", v)} label="Ativa" disabled={saving} />
          </div>
        </div>

        {/* Preços promocionais — mesmo conceito do form de produto
            individual, só que aplicados a todos os produtos selecionados
            abaixo de uma vez. */}
        <div className="p-4 bg-dark-alt rounded-xl border border-dark-border space-y-4">
          <div>
            <div>
              <Input
                label="Preço Pix promocional (R$)"
                required
                type="number"
                step="0.01"
                value={form.pricePix}
                onChange={(e) => set("pricePix", e.target.value)}
                placeholder="—"
                disabled={saving}
              />
              <p className="text-xs text-muted mt-1">Valor COM desconto, aplicado a todos os produtos selecionados.</p>
            </div>
          </div>

          {noRealDiscount.length > 0 && (
            <p className="flex items-start gap-1.5 text-xs text-warning">
              <AlertTriangle size={13} className="flex-shrink-0 mt-0.5" />
              Sem desconto real pra: {noRealDiscount.join(", ")} (preço original já é igual ou menor).
            </p>
          )}

          <div className="pt-3 border-t border-dark-border/60">
            <p className="text-xs font-medium text-dark-text mb-0.5">Promoção com prazo</p>
            <p className="text-xs text-muted mb-3">Opcional — sem preencher, a promoção fica no ar até você desativar manualmente acima.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Início (opcional)"
                type="datetime-local"
                value={form.startsAt}
                onChange={(e) => set("startsAt", e.target.value)}
                disabled={saving}
              />
              <Input
                label="Fim (opcional)"
                type="datetime-local"
                value={form.endsAt}
                onChange={(e) => set("endsAt", e.target.value)}
                disabled={saving}
              />
            </div>
            {form.endsAt && (() => {
              const parts = getPromotionCountdown(new Date(form.endsAt).toISOString());
              return (
                <p className="text-xs font-semibold text-warning mt-2">
                  Pré-visualização: {parts ? `Encerra em ${formatPromotionCountdown(parts)}` : "Essa data/hora já passou"}
                </p>
              );
            })()}
          </div>

        </div>

        {/* Seleção de produtos */}
        <ProductPicker
          products={products}
          categories={categories}
          selected={form.productIds}
          onChange={(ids) => set("productIds", ids)}
          assignedElsewhere={assignedElsewhere}
          disabled={saving}
        />
      </form>
    </Modal>
  );
}

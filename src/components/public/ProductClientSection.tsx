"use client";

import React, { useState, useEffect, useRef } from "react";
import {
  ShoppingCart, Plus, Minus, Loader2, Tag, AlertCircle,
  QrCode, Truck, CreditCard, Zap, ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/common/Button";
import { useCartStore } from "@/store/cart-store";
import { useCartDrawerStore } from "@/store/cart-drawer-store";
import { resolveBasePrice, hasLiveDiscount, calculateQuantityDiscountPrice, buildQuantityPriceOptions, computeCardTotalForInstallments } from "@/lib/pricing";
import { PromotionCountdownLarge } from "@/components/public/PromotionCountdown";
import { useMoney } from "@/components/currency/CurrencyProvider";
import type { Product, ProductVariant, ProductVariantSize } from "@/types";

const UNLIMITED_STOCK_CAP = 9999;
const SIZE_REQUIRED_MESSAGE = "Selecione um tamanho para continuar.";

interface ProductClientSectionProps {
  product: Product;
  selectedVariant?: ProductVariant;
  selectedSize?: ProductVariantSize;
  colorSoldOut: boolean;
}

export const ProductClientSection = ({ product, selectedVariant, selectedSize, colorSoldOut }: ProductClientSectionProps) => {
  const [qty, setQty]     = useState(1);
  const [adding, setAdding] = useState(false);
  // Preço na moeda escolhida no header (USD/BRL) — ver CurrencyProvider.
  const { fmt, alt } = useMoney();
  const [sizeWarning, setSizeWarning] = useState(false);
  // Barra fixa do celular: aparece quando o botão principal sai da tela
  const ctaRef = useRef<HTMLButtonElement>(null);
  const [showBar, setShowBar] = useState(false);
  useEffect(() => {
    const el = ctaRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setShowBar(!e.isIntersecting && e.boundingClientRect.top < 0), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  });
  useEffect(() => {
    if (showBar) document.body.setAttribute("data-buybar", "");
    else document.body.removeAttribute("data-buybar");
    return () => document.body.removeAttribute("data-buybar");
  }, [showBar]);
  const { addItem, items } = useCartStore();
  const openDrawer = useCartDrawerStore((s) => s.openDrawer);

  const hasVariants = !!product.variants?.length;
  // Cor tem estoque, mas o cliente ainda não escolheu em qual tamanho —
  // trava quantidade/compra até ele escolher, em vez de assumir um tamanho.
  const sizeRequired = hasVariants && !selectedSize;

  const isAvailable = hasVariants
    ? !colorSoldOut
    : product.availability !== "out_of_stock";
  const inCart = items.find(
    (i) => i.product_id === product.id && (i.variant_size_id ?? null) === (selectedSize?.id ?? null)
  )?.quantity ?? 0;
  const stockLimit = hasVariants
    ? (selectedSize?.stock ?? 0)
    : product.track_stock ? (product.stock ?? 0) : UNLIMITED_STOCK_CAP;
  const maxAddable  = sizeRequired ? 1 : Math.max(0, stockLimit - inCart);

  // Volta a quantidade para 1 ao trocar de cor/tamanho — evita carregar uma
  // quantidade que excede o estoque da nova variação selecionada.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { setQty(1); }, [selectedSize?.id]);

  // O aviso de tamanho some sozinho assim que o cliente escolhe um.
  useEffect(() => {
    if (selectedSize) setSizeWarning(false);
  }, [selectedSize]);

  // ── Preço base efetivo (mesma lógica usada pelo cart-store e checkout) ────
  // Nunca usa price_tiers para derivar step — o step é sempre 10.
  const basePrice = resolveBasePrice(product);
  const hasTiers  = product.quantity_pricing_enabled && (product.price_tiers?.length ?? 0) > 0;

  const result = calculateQuantityDiscountPrice({
    basePrice,
    quantity:         qty,
    discountPerLevel: hasTiers ? 10 : 0,
  });



  // Cronômetro — só quando a promoção está no ar com Fim definido (igual
  // Loja Ocampos). O preço acima já é o promocional (resolveBasePrice).
  const pixRevertScheduled = hasLiveDiscount(product) && !!product.promotional_ends_at;

  const variantImage = selectedVariant?.media.find((m) => m.is_main) ?? selectedVariant?.media[0];
  const mainImage = product.media?.find((m) => m.type === "image" && m.is_main) ?? product.media?.[0];

  // ── Add to cart ──────────────────────────────────────────────────────────
  // base_price_pix = preço para qty=1 (fonte de verdade do cart-store).
  // cart-store recalcula price_pix com calculateQuantityDiscountPrice a cada
  // mudança de quantidade, garantindo consistência.
  const handleAdd = () => {
    if (adding) return;
    if (hasVariants && (!selectedVariant || !selectedSize)) {
      setSizeWarning(true);
      return;
    }
    const qtyToAdd = Math.min(qty, maxAddable);
    if (qtyToAdd <= 0) return;
    addItem({
      product_id:     product.id,
      product_name:   product.name,
      product_slug:   product.slug,
      product_sku:    product.sku,
      product_image:  hasVariants ? variantImage?.url : mainImage?.url,
      price_pix:      basePrice,
      base_price_pix: basePrice,
      price_tiers:    product.quantity_pricing_enabled ? product.price_tiers : undefined,
      price_card:     product.price_card,
      quantity:       qtyToAdd,
      track_stock:    hasVariants ? true : product.track_stock,
      stock:          hasVariants ? (selectedSize?.stock ?? 0) : product.stock,
      variant_size_id:    selectedSize?.id,
      variant_color_name: selectedVariant?.color_name,
      variant_color_hex:  selectedVariant?.color_hex,
      variant_size:       selectedSize?.size,
      variant_sku:        selectedSize?.sku,
    });
    setQty(1);
    // Botão gira ("Adicionando...") antes de abrir o carrinho lateral —
    // igual à Loja Ocampos. O item já entrou no carrinho.
    setAdding(true);
    setTimeout(() => {
      setAdding(false);
      openDrawer();
    }, 750);
  };

  // ── Bloco de preço — atualiza em tempo real a cada mudança de qty ────────
  const cardTotal12 = computeCardTotalForInstallments(result.total, 12);
  const priceBlock = (
    <div className="space-y-1.5">
      {hasLiveDiscount(product) && (
        <p className="text-sm text-muted line-through tabular-nums">{fmt(product.price_pix * qty)}</p>
      )}
      {/* Preço PIX total */}
      <div className="flex items-end gap-3 flex-wrap">
        <span className="text-[40px] sm:text-[46px] leading-none font-extrabold text-white tracking-tight tabular-nums">{fmt(result.total)}</span>
        <span className="mb-1 inline-flex items-center gap-1.5 h-7 px-2.5 rounded-full bg-[#22c55e]/12 border border-[#22c55e]/30 text-[11px] font-bold uppercase tracking-wider text-[#4ade80]">
          <QrCode size={12} /> no Pix
        </span>
      </div>
      {alt(result.total) && (
        <p className="text-[15px] text-[#8fa0cc] font-semibold tabular-nums">{alt(result.total)}</p>
      )}
      <p className="flex items-center gap-1.5 text-[13px] text-muted">
        <CreditCard size={14} className="text-[#8fb4ff]" />
        ou até <b className="text-dark-text font-semibold">12x de {fmt(cardTotal12 / 12)}</b> no cartão
      </p>

      {/* Detalhes quando qty > 1 */}
      {qty > 1 && (
        <div className="pt-1.5 border-t border-dark-border/40 space-y-0.5">
          <p className="text-xs text-muted">
            Preço unitário:{" "}
            <span className="font-semibold text-dark-text">{fmt(result.unitPrice)}</span>
          </p>
          <p className="text-xs text-muted">
            Total para {qty} unidades:{" "}
            <span className="font-semibold text-dark-text">{fmt(result.total)}</span>
          </p>
          {result.savings > 0 && (
            <p className="text-xs text-success font-semibold">
              Você economiza {fmt(result.savings)} neste combo
            </p>
          )}
        </div>
      )}

      {/* Badge de desconto por quantidade */}
      {result.unitSavings > 0 && (
        <div className="flex items-start gap-1.5 pt-1 border-t border-dark-border/50">
          <Tag size={12} className="text-accent flex-shrink-0 mt-0.5" />
          <p className="text-xs font-bold text-accent leading-snug">
            Desconto por quantidade aplicado
          </p>
        </div>
      )}

      {pixRevertScheduled && (
        <div className="pt-2 border-t border-dark-border/50">
          <PromotionCountdownLarge endsAt={product.promotional_ends_at!} />
        </div>
      )}
    </div>
  );

  // ── Garantias (mesmas do rodapé) ────────────────────────────────────────
  const stepsRow = (
    <div className="grid grid-cols-2 gap-2.5">
      {[
        { icon: Zap,         title: "Pix na hora",   text: "Aprovação rápida" },
        { icon: CreditCard,  title: "Até 12x",       text: "No cartão" },
        { icon: ShieldCheck, title: "Discreto",      text: "Embalagem neutra" },
        { icon: Truck,       title: "Rastreado",     text: "Todo o Brasil" },
      ].map(({ icon: Icon, title, text }) => (
        <div key={title} className="flex items-center gap-3 p-3 rounded-2xl border border-white/[0.07] bg-gradient-to-br from-white/[0.04] to-transparent">
          <span className="w-9 h-9 rounded-xl bg-[#e11d24]/12 border border-[#ff3b3b]/25 flex items-center justify-center flex-shrink-0">
            <Icon size={16} className="text-[#ff5a5a]" />
          </span>
          <span className="min-w-0">
            <span className="block text-[13px] font-bold text-white leading-tight">{title}</span>
            <span className="block text-[11px] text-muted truncate">{text}</span>
          </span>
        </div>
      ))}
    </div>
  );

  // Moldura premium do bloco de compra
  const shell = (children: React.ReactNode) => (
    <div className="space-y-4">
      <div className="relative rounded-[26px] p-[1.5px] bg-gradient-to-br from-[#ff3b3b]/70 via-white/10 to-[#3b82f6]/70">
        <div className="relative rounded-[25px] bg-[radial-gradient(120%_90%_at_0%_0%,rgba(225,29,36,0.12),transparent_55%),radial-gradient(120%_90%_at_100%_100%,rgba(59,130,246,0.14),transparent_55%)] bg-[#0b1129] p-5 sm:p-6 space-y-5">
          {children}
        </div>
      </div>
      {stepsRow}
    </div>
  );

  if (!isAvailable) {
    return shell(<>
        {priceBlock}
        <Button variant="secondary" fullWidth size="lg" disabled>Produto indisponível</Button>
      </>);
  }

  if (!sizeRequired && maxAddable <= 0) {
    return shell(<>
        {priceBlock}
        <Button variant="secondary" fullWidth size="lg" disabled>Quantidade máxima no carrinho</Button>
      </>);
  }

  return (
    <>
    {shell(<>
      {priceBlock}

      <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent" />

      {/* Seletor de quantidade */}
      <div className="flex items-center justify-between gap-3">
        <span className="text-[13px] font-semibold text-dark-text/90">Quantidade</span>
        <div className="flex items-center h-12 rounded-2xl border border-white/10 bg-black/25 p-1">
          <button
            onClick={() => setQty((p) => Math.max(1, p - 1))}
            disabled={qty <= 1}
            aria-label="Diminuir"
            className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-white/10 transition disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <Minus size={16} className="text-white" />
          </button>
          <span className="w-11 text-center font-extrabold text-white tabular-nums text-lg">{qty}</span>
          <button
            onClick={() => setQty((p) => Math.min(maxAddable, p + 1))}
            disabled={qty >= maxAddable}
            aria-label="Aumentar"
            className="w-10 h-10 rounded-xl flex items-center justify-center hover:bg-white/10 transition disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <Plus size={16} className="text-white" />
          </button>
        </div>
      </div>
      {(sizeRequired || product.track_stock || hasVariants || inCart > 0) && (
        <p className="-mt-2 text-xs text-muted text-right">
          {sizeRequired
            ? "Selecione um tamanho para ver o estoque"
            : inCart > 0
            ? `${maxAddable} disponíveis (${inCart} no carrinho)`
            : `${hasVariants ? selectedSize?.stock ?? 0 : product.stock} em estoque`}
        </p>
      )}

      {/* Aviso de tamanho obrigatório */}
      {sizeWarning && (
        <div className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5">
          <AlertCircle size={15} className="text-danger flex-shrink-0" />
          <p className="text-sm text-danger font-medium">{SIZE_REQUIRED_MESSAGE}</p>
        </div>
      )}

      {/* CTA */}
      <button
        ref={ctaRef}
        type="button"
        onClick={handleAdd}
        disabled={adding}
        className="group relative w-full h-[58px] rounded-2xl overflow-hidden bg-gradient-to-b from-[#ff4747] to-[#c4121a] text-white font-extrabold text-[16px] tracking-tight shadow-[0_18px_40px_-14px_rgba(255,42,42,0.85)] transition active:scale-[0.985] hover:brightness-110 disabled:opacity-80"
      >
        <span aria-hidden className="absolute inset-x-0 top-0 h-1/2 bg-white/[0.12]" />
        <span aria-hidden className="absolute inset-y-0 -left-1/3 w-1/3 skew-x-[-20deg] bg-white/25 blur-md translate-x-0 group-hover:translate-x-[420%] transition-transform duration-1000" />
        <span className="relative flex items-center justify-center gap-2.5">
          {adding ? <Loader2 size={19} className="animate-spin" /> : <ShoppingCart size={19} />}
          {adding
            ? "Adicionando..."
            : qty === 1
            ? "Adicionar ao carrinho"
            : `Adicionar ${qty} — ${fmt(result.total)}`}
        </span>
      </button>

      {/* Tabela de preço por quantidade (depois do botão de compra, igual
          Loja Ocampos). Linha da quantidade atual fica destacada. */}
      {hasTiers && (
        <div className="rounded-xl border border-dark-border overflow-hidden">
          <div className="grid grid-cols-3 bg-dark-alt px-4 py-2 text-[11px] font-bold text-muted uppercase tracking-wider">
            <span>Quantidade</span>
            <span className="text-center">Preço/un.</span>
            <span className="text-right">Desconto</span>
          </div>
          {buildQuantityPriceOptions(basePrice, product.price_tiers).map((opt, i, arr) => {
            const nextQty = arr[i + 1]?.quantity;
            const label = nextQty
              ? (nextQty - 1 > opt.quantity ? `${opt.quantity} a ${nextQty - 1}` : String(opt.quantity))
              : `${opt.quantity}+`;
            const unitDiscount = basePrice - opt.unitPrice;
            const isActiveRow = qty >= opt.quantity && (!nextQty || qty < nextQty);
            return (
              <div
                key={opt.quantity}
                className={["grid grid-cols-3 items-center px-4 py-2.5 text-sm border-t border-dark-border", isActiveRow ? "bg-accent-dim" : ""].join(" ")}
              >
                <span className="text-dark-text font-medium">{label}</span>
                <span className="text-center text-accent font-semibold">{fmt(opt.unitPrice)}</span>
                <span className="text-right text-muted">{unitDiscount > 0 ? `-${fmt(unitDiscount)}` : "—"}</span>
              </div>
            );
          })}
        </div>
      )}

    </>)}

    {/* Celular: barra fixa de compra quando o botão principal sai da tela */}
    <div
      className={[
        "lg:hidden fixed inset-x-0 bottom-0 z-40 transition-transform duration-300 ease-out",
        showBar ? "translate-y-0" : "translate-y-[120%]",
      ].join(" ")}
    >
      <div className="mx-2 mb-[calc(env(safe-area-inset-bottom)+8px)] rounded-2xl p-[1.5px] bg-gradient-to-r from-[#ff3b3b]/80 via-white/10 to-[#3b82f6]/80 shadow-[0_-10px_40px_-10px_rgba(0,0,0,0.8)]">
        <div className="flex items-center gap-3 rounded-[15px] bg-[#0b1129]/95 backdrop-blur-xl pl-4 pr-2 py-2">
          <div className="min-w-0 flex-1">
            <p className="text-[18px] leading-tight font-extrabold text-white tabular-nums">{fmt(result.total)}</p>
            <p className="text-[11px] text-[#4ade80] font-semibold">no Pix{alt(result.total) ? <span className="text-muted font-medium"> · {alt(result.total)}</span> : null}</p>
          </div>
          <button
            type="button"
            onClick={handleAdd}
            disabled={adding}
            className="h-12 px-5 rounded-xl bg-gradient-to-b from-[#ff4747] to-[#c4121a] text-white text-[14px] font-extrabold inline-flex items-center gap-2 shadow-[0_10px_24px_-10px_rgba(255,42,42,0.9)] active:scale-[0.97] transition"
          >
            {adding ? <Loader2 size={17} className="animate-spin" /> : <ShoppingCart size={17} />}
            {adding ? "Adicionando" : "Comprar"}
          </button>
        </div>
      </div>
    </div>
    </>
  );
};

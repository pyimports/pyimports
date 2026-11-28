"use client";

import React, { useState, useEffect } from "react";
import {
  ShoppingCart, Plus, Minus, Loader2, Tag, AlertCircle, MessageCircle,
  MousePointerClick, QrCode, Truck,
} from "lucide-react";
import { Button } from "@/components/common/Button";
import { useCartStore } from "@/store/cart-store";
import { useCartDrawerStore } from "@/store/cart-drawer-store";
import { resolveBasePrice, calculateQuantityDiscountPrice, buildQuantityPriceOptions } from "@/lib/pricing";
import { generateProductPurchaseWhatsAppLink } from "@/lib/whatsapp";
import { useMoney } from "@/components/currency/CurrencyProvider";
import type { Product, ProductVariant, ProductVariantSize } from "@/types";

const UNLIMITED_STOCK_CAP = 9999;
const SIZE_REQUIRED_MESSAGE = "Selecione um tamanho para continuar.";

interface ProductClientSectionProps {
  product: Product;
  selectedVariant?: ProductVariant;
  selectedSize?: ProductVariantSize;
  colorSoldOut: boolean;
  // Número da loja (Configurações) — sem ele, o botão de WhatsApp não aparece.
  whatsappNumber?: string;
}

export const ProductClientSection = ({ product, selectedVariant, selectedSize, colorSoldOut, whatsappNumber }: ProductClientSectionProps) => {
  const [qty, setQty]     = useState(1);
  const [adding, setAdding] = useState(false);
  // Preço na moeda escolhida no header (USD/BRL) — ver CurrencyProvider.
  const { fmt, alt } = useMoney();
  const [sizeWarning, setSizeWarning] = useState(false);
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
  const priceBlock = (
    <div className="pl-4 border-l-2 border-accent/60 py-3 pr-5 bg-dark-surface/60 rounded-r-2xl border border-dark-border space-y-1.5">

      {/* Preço PIX total */}
      <div className="flex items-baseline gap-2 flex-wrap">
        <span className="text-3xl font-bold text-accent">{fmt(result.total)}</span>
        <span className="text-sm text-muted font-medium whitespace-nowrap">no Pix</span>
      </div>
      {alt(result.total) && (
        <p className="text-sm text-muted tabular-nums">{alt(result.total)}</p>
      )}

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
    </div>
  );

  // ── Botão WhatsApp (igual Loja Ocampos) — mensagem já com produto,
  // cor/tamanho, quantidade e valor ───────────────────────────────────────
  const whatsappBtn = product.allow_whatsapp && whatsappNumber && (
    <a
      href={generateProductPurchaseWhatsAppLink({
        productName: product.name,
        colorName:   selectedVariant?.color_name,
        size:        selectedSize?.size,
        quantity:    qty,
        total:       result.total,
        storePhone:  whatsappNumber,
      })}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center justify-center gap-2 w-full py-3 rounded-xl border border-whatsapp/25 text-whatsapp hover:bg-whatsapp/10 hover:border-whatsapp/40 transition-all text-sm font-semibold"
    >
      <MessageCircle size={17} />
      Comprar via WhatsApp
    </a>
  );

  // ── Selos: escolher / pagar / receber ───────────────────────────────────
  const stepsRow = (
    <div className="grid grid-cols-3 gap-2 pt-3 border-t border-dark-border">
      {[
        { icon: MousePointerClick, label: "Escolha o produto" },
        { icon: QrCode,            label: "Pague no site via Pix" },
        { icon: Truck,             label: "Receba em casa" },
      ].map(({ icon: Icon, label }) => (
        <div key={label} className="flex flex-col items-center text-center gap-1.5">
          <div className="w-10 h-10 rounded-full bg-accent-dim flex items-center justify-center">
            <Icon size={18} className="text-accent" />
          </div>
          <span className="text-[11px] text-muted font-medium leading-tight">{label}</span>
        </div>
      ))}
    </div>
  );

  if (!isAvailable) {
    return (
      <div className="space-y-4">
        {priceBlock}
        <Button variant="secondary" fullWidth size="lg" disabled>Produto indisponível</Button>
        {whatsappBtn}
        {stepsRow}
      </div>
    );
  }

  if (!sizeRequired && maxAddable <= 0) {
    return (
      <div className="space-y-4">
        {priceBlock}
        <Button variant="secondary" fullWidth size="lg" disabled>Quantidade máxima no carrinho</Button>
        {whatsappBtn}
        {stepsRow}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {priceBlock}

      {/* Seletor de quantidade */}
      <div className="flex items-center gap-3 flex-wrap">
        <span className="text-sm text-muted">Quantidade:</span>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setQty((p) => Math.max(1, p - 1))}
            disabled={qty <= 1}
            className="w-9 h-9 rounded-lg border border-dark-border flex items-center justify-center hover:border-accent/40 hover:bg-dark-hover transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Minus size={14} className="text-muted" />
          </button>
          <span className="w-10 text-center font-bold text-dark-text tabular-nums text-base">{qty}</span>
          <button
            onClick={() => setQty((p) => Math.min(maxAddable, p + 1))}
            disabled={qty >= maxAddable}
            className="w-9 h-9 rounded-lg border border-dark-border flex items-center justify-center hover:border-accent/40 hover:bg-dark-hover transition-all disabled:opacity-40 disabled:cursor-not-allowed"
          >
            <Plus size={14} className="text-muted" />
          </button>
        </div>
        <span className="text-xs text-muted">
          {sizeRequired
            ? "Selecione um tamanho para ver o estoque"
            : !hasVariants && !product.track_stock
            ? "Estoque ilimitado"
            : inCart > 0
            ? `${maxAddable} disponíveis (${inCart} no carrinho)`
            : `${hasVariants ? selectedSize?.stock ?? 0 : product.stock} em estoque`}
        </span>
      </div>

      {/* Aviso de tamanho obrigatório */}
      {sizeWarning && (
        <div className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/10 px-3 py-2.5">
          <AlertCircle size={15} className="text-danger flex-shrink-0" />
          <p className="text-sm text-danger font-medium">{SIZE_REQUIRED_MESSAGE}</p>
        </div>
      )}

      {/* CTA */}
      <Button
        variant="accent"
        fullWidth
        size="lg"
        onClick={handleAdd}
        disabled={adding}
        leftIcon={adding ? <Loader2 size={18} className="animate-spin" /> : <ShoppingCart size={18} />}
        className="shadow-[0_6px_24px_rgba(59, 130, 246,0.3)]"
      >
        {adding
          ? "Adicionando..."
          : qty === 1
          ? "Adicionar ao carrinho"
          : `Adicionar ${qty} unidades — ${fmt(result.total)}`}
      </Button>

      {whatsappBtn}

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

      {stepsRow}
    </div>
  );
};

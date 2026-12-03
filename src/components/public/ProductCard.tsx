"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { routes } from "@/lib/routes";
import { ShoppingBag, PackageCheck, Clock } from "lucide-react";
import type { Product } from "@/types";
import { FULFILLMENT_TYPE_LABELS } from "@/types";
import { useMoney } from "@/components/currency/CurrencyProvider";
import { resolveBasePrice, hasLiveDiscount } from "@/lib/pricing";
import { PromotionCountdown } from "@/components/public/PromotionCountdown";
import { ProductBadge } from "@/components/shared/ProductBadge";

interface ProductCardProps {
  product: Product;
  showCategory?: boolean;
}

// "Tirzepatida 60 mg" → { base: "Tirzepatida", dose: "60 mg" } — a dosagem
// ganha destaque em vermelho. Sem dosagem no nome, mostra o nome inteiro.
export function splitDose(name: string): { base: string; dose: string | null } {
  const m = name.match(/^(.*?)[\s-]*(\d+(?:[.,]\d+)?\s?(?:mg|mcg|ml|ui|iu|u|g))\s*$/i);
  if (!m || !m[1].trim()) {
    // "Sculptra (2 frascos)" → o que está entre parênteses no fim também fica em vermelho
    const p = name.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
    return p && p[1].trim() ? { base: p[1].trim(), dose: p[2].trim() } : { base: name, dose: null };
  }
  return { base: m[1].trim(), dose: m[2].replace(/(\d)(mg|mcg|ml|ui|iu|u|g)$/i, "$1 $2") };
}

// Caixa do produto (estilo "moldura vermelho → azul"): só a foto, o nome com
// a dosagem e o preço. A caixa inteira abre a página do produto, que tem
// todas as informações e o botão de comprar.
export const ProductCard = ({ product, showCategory = false }: ProductCardProps) => {
  const { fmt, alt } = useMoney();

  const mainImage = product.media?.find((m) => m.is_main && m.type === "image");
  const pixBaseline = product.price_pix;
  const pixPrice = resolveBasePrice(product);
  const hasDiscount = hasLiveDiscount(product);
  const discountPercent = hasDiscount
    ? Math.round(((pixBaseline - product.price_promotional!) / pixBaseline) * 100)
    : 0;
  const { base, dose } = splitDose(product.name);
  const unavailable = product.availability === "out_of_stock";

  return (
    <Link
      href={routes.produto(product.slug)}
      aria-label={product.name}
      className="group block rounded-[22px] p-[2px] bg-gradient-to-br from-[#ff3b3b] via-[#1b2a66] to-[#3b82f6]
        transition-all duration-300 ease-out hover:-translate-y-1.5
        hover:shadow-[0_22px_50px_-18px_rgba(255,59,59,0.55)]
        focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
    >
      <div className="h-full rounded-[20px] overflow-hidden bg-[#0a0f24] flex flex-col">
        {/* Foto quadrada */}
        <div className="@container relative aspect-square overflow-hidden bg-dark-alt">
          {product.badge_image_url && (
            <ProductBadge
              url={product.badge_image_url}
              posX={product.badge_position_x ?? 50}
              posY={product.badge_position_y ?? 50}
              widthPct={product.badge_width_pct ?? 25}
              className="z-30 pointer-events-none"
            />
          )}

          {mainImage?.url ? (
            <Image
              src={mainImage.url}
              alt={mainImage.alt_text || product.name}
              fill
              sizes="(max-width: 1024px) 50vw, 25vw"
              className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
              unoptimized
            />
          ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-muted gap-3">
              <ShoppingBag size={44} strokeWidth={1} />
              <span className="text-xs text-muted/60">Sem imagem</span>
            </div>
          )}

          {/* Fita de desconto */}
          {hasDiscount && (
            <div
              className="absolute top-3.5 -left-[34px] w-[130px] -rotate-45 bg-danger text-white text-[11px] font-bold text-center py-1 whitespace-nowrap shadow-[0_1px_3px_rgba(0,0,0,0.15)] z-20 pointer-events-none"
              aria-hidden="true"
            >
              {discountPercent}% OFF
            </div>
          )}

          {/* Cronômetro da promoção */}
          {hasDiscount && product.promotional_ends_at && (
            <div className={`absolute left-1/2 -translate-x-1/2 z-20 pointer-events-none ${product.show_illustrative_badge ? "bottom-9" : "bottom-1"}`}>
              <PromotionCountdown endsAt={product.promotional_ends_at} />
            </div>
          )}

          {/* Pronta entrega / encomenda */}
          {product.fulfillment_type && (
            <span
              className={`absolute top-2.5 z-10 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-dark-bg/80 border border-white/15 text-white text-[9px] sm:text-[10px] font-bold uppercase tracking-wide backdrop-blur-sm ${hasDiscount ? "right-2.5" : "left-2.5"}`}
            >
              {product.fulfillment_type === "pronta_entrega" ? <PackageCheck size={11} /> : <Clock size={11} />}
              {FULFILLMENT_TYPE_LABELS[product.fulfillment_type]}
            </span>
          )}

          {product.show_illustrative_badge && (
            <div className="absolute bottom-3 left-3 right-3 z-10">
              <span className="block text-center py-1 rounded-full bg-dark-bg/85 text-danger text-[10px] font-bold uppercase tracking-wide backdrop-blur-sm">
                Imagem meramente ilustrativa
              </span>
            </div>
          )}

          {unavailable && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-20">
              <span className="text-white/90 text-sm font-semibold bg-dark-bg/90 px-4 py-2 rounded-xl border border-white/10">
                Indisponível
              </span>
            </div>
          )}
          {product.availability === "low_stock" && (
            <span className="absolute bottom-2.5 right-2.5 z-10 px-2 py-0.5 rounded-full bg-warning/90 text-[#1a1200] text-[9px] sm:text-[10px] font-bold uppercase">
              Últimas unidades
            </span>
          )}
        </div>

        {/* Nome + dosagem + preço */}
        <div className="flex-1 flex flex-col items-center justify-center text-center px-2.5 sm:px-3.5 pt-3 pb-3.5 sm:pt-3.5 sm:pb-4 bg-gradient-to-b from-[#0a0f24] to-[#0d1430]">
          {showCategory && product.category && (
            <span className="text-[10px] text-muted font-bold uppercase tracking-widest mb-1">{product.category.name}</span>
          )}
          <h3 className="w-full text-[14px] sm:text-[17px] font-extrabold leading-tight tracking-tight text-dark-text truncate" title={product.name}>
            {base}
            {dose && <span className="text-[#ff4b4b] whitespace-nowrap"> {dose}</span>}
          </h3>
          <p className="mt-1 text-[11.5px] sm:text-[13px] text-[#c9d2ef] whitespace-nowrap">
            {hasDiscount && <span className="text-muted line-through mr-1.5 tabular-nums">{fmt(pixBaseline)}</span>}
            <b className="text-white font-extrabold tabular-nums">{fmt(pixPrice)}</b> no Pix
          </p>
          {alt(pixPrice) && (
            <p className="mt-0.5 text-[10.5px] sm:text-[12px] text-muted tabular-nums whitespace-nowrap">{alt(pixPrice)}</p>
          )}
        </div>
      </div>
    </Link>
  );
};

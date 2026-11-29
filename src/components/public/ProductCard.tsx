"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { routes } from "@/lib/routes";
import { ShoppingBag, PackageCheck, Clock, Loader2 } from "lucide-react";
import type { Product } from "@/types";
import { FULFILLMENT_TYPE_LABELS } from "@/types";
import { Badge } from "@/components/common/Badge";
import { Button } from "@/components/common/Button";
import { useMoney } from "@/components/currency/CurrencyProvider";
import { useCartStore } from "@/store/cart-store";
import { useCartDrawerStore } from "@/store/cart-drawer-store";
import { resolveBasePrice, hasLiveDiscount } from "@/lib/pricing";
import { PromotionCountdown } from "@/components/public/PromotionCountdown";
import { ProductBadge } from "@/components/shared/ProductBadge";

// Tempo que o botão fica girando ("Adicionando...") antes de abrir o
// carrinho lateral — igual à Loja Ocampos. O item entra no carrinho na hora.
const ADD_TO_CART_DELAY_MS = 750;

interface ProductCardProps {
  product: Product;
  showCategory?: boolean;
}

export const ProductCard = ({ product, showCategory = false }: ProductCardProps) => {
  const addItem = useCartStore((s) => s.addItem);
  const openDrawer = useCartDrawerStore((s) => s.openDrawer);
  const [adding, setAdding] = React.useState(false);
  // Preço na moeda escolhida no header (USD/BRL) — ver CurrencyProvider.
  const { fmt, alt } = useMoney();

  const mainImage = product.media?.find((m) => m.is_main && m.type === "image");
  const cardImageShown = mainImage?.url;
  // Igual Loja Ocampos: price_pix é o preço ORIGINAL; enquanto a promoção
  // está no ar (toggle + prazo), o preço cobrado e mostrado troca sozinho
  // pro price_promotional (resolveBasePrice) e o original aparece riscado.
  const pixBaseline = product.price_pix;
  const pixPrice = resolveBasePrice(product);
  const hasDiscount = hasLiveDiscount(product);
  const discountPercent = hasDiscount
    ? Math.round(((pixBaseline - product.price_promotional!) / pixBaseline) * 100)
    : 0;

  const handleAddToCart = () => {
    if (product.availability === "out_of_stock" || adding) return;
    const baseUnitPrice = pixPrice;
    addItem({
      product_id:     product.id,
      product_name:   product.name,
      product_slug:   product.slug,
      product_sku:    product.sku,
      product_image:  mainImage?.url,
      price_pix:      baseUnitPrice,
      base_price_pix: baseUnitPrice,
      price_tiers:    product.quantity_pricing_enabled ? product.price_tiers : undefined,
      price_card:     product.price_card,
      quantity:       1,
      track_stock:    product.track_stock,
      stock:          product.stock,
    });
    setAdding(true);
    setTimeout(() => {
      setAdding(false);
      openDrawer();
    }, ADD_TO_CART_DELAY_MS);
  };

  return (
    <div
      className="group relative flex flex-col bg-dark-surface border border-dark-border-light rounded-2xl overflow-hidden
        transition-all duration-300 ease-out
        shadow-[0_0_0_1px_rgba(59,130,246,0.08),0_8px_24px_rgba(0,0,0,0.4)]
        hover:border-accent/40 hover:-translate-y-2
        hover:shadow-[0_28px_72px_rgba(0,0,0,0.6),_0_0_0_1px_rgba(59,130,246,0.25)]"
    >
      {/* Topo com brilho sutil no hover */}
      <div className="absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-accent/0 to-transparent group-hover:via-accent/40 transition-all duration-500 z-10" />

      {/* Clicar na imagem ou no texto abre a página do produto. O botão
          "Adicionar" fica FORA dos <Link> (botão dentro de <a> é HTML
          inválido e o clique navegaria junto). */}
      <Link href={routes.produto(product.slug)} className="contents" aria-label={product.name}>
      {/* Image — proporção 4:5 para mais presença visual */}
      <div className="relative aspect-[4/5] bg-dark-alt overflow-hidden">
        {/* Selo/badge customizado — posição/tamanho livres, configurados no
            admin. Fica DENTRO da área da imagem (que tem overflow-hidden),
            então nunca pode visualmente "escapar" para a seção de texto. */}
        {product.badge_image_url && (
          <ProductBadge
            url={product.badge_image_url}
            posX={product.badge_position_x ?? 50}
            posY={product.badge_position_y ?? 50}
            widthPct={product.badge_width_pct ?? 25}
            className="z-30 pointer-events-none"
          />
        )}

        {cardImageShown ? (
          <Image
            src={cardImageShown}
            alt={mainImage?.alt_text || product.name}
            fill
            className="object-cover group-hover:scale-107 transition-transform duration-700 ease-out"
            unoptimized
          />
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-muted gap-3">
            <ShoppingBag size={44} strokeWidth={1} />
            <span className="text-xs text-muted/60">Sem imagem</span>
          </div>
        )}

        {/* Overlay gradiente inferior para legibilidade */}
        <div className="absolute inset-0 bg-gradient-to-t from-dark-surface/80 via-transparent to-transparent" />

        {/* Fita de desconto — faixa diagonal vermelha no canto (igual Loja
            Ocampos); o overflow-hidden da foto corta as pontas. */}
        {hasDiscount && (
          <div
            className="absolute top-3.5 -left-[34px] w-[130px] -rotate-45 bg-danger text-white text-[11px] font-bold text-center py-1 whitespace-nowrap shadow-[0_1px_3px_rgba(0,0,0,0.15)] z-20 pointer-events-none"
            aria-hidden="true"
          >
            {discountPercent}% OFF
          </div>
        )}

        {/* Cronômetro — só quando a promoção tem Fim definido. Base da foto,
            centralizado (sobe um pouco se o aviso "ilustrativa" estiver lá). */}
        {hasDiscount && product.promotional_ends_at && (
          <div
            className={`absolute left-1/2 -translate-x-1/2 z-20 pointer-events-none ${
              product.show_illustrative_badge ? "bottom-10" : "bottom-2.5"
            }`}
          >
            <PromotionCountdown endsAt={product.promotional_ends_at} />
          </div>
        )}

        {/* Badges — vão pro lado direito quando a fita de desconto ocupa o
            canto esquerdo. */}
        <div className={`absolute top-3 flex flex-col gap-1.5 z-10 ${hasDiscount ? "right-3 items-end" : "left-3"}`}>
          {product.fulfillment_type && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-dark-bg/80 border border-accent/40 text-accent text-[10px] font-bold uppercase tracking-wide backdrop-blur-sm">
              {product.fulfillment_type === "pronta_entrega" ? (
                <PackageCheck size={11} />
              ) : (
                <Clock size={11} />
              )}
              {FULFILLMENT_TYPE_LABELS[product.fulfillment_type]}
            </span>
          )}
          {product.is_featured && (
            <Badge label="Destaque" variant="gold" size="sm" />
          )}
        </div>

        {/* Aviso — imagem meramente ilustrativa (liga/desliga por produto) */}
        {product.show_illustrative_badge && (
          <div className="absolute bottom-3 left-3 right-3 z-10">
            <span className="block text-center py-1 rounded-full bg-dark-bg/85 text-danger text-[10px] font-bold uppercase tracking-wide backdrop-blur-sm">
              Imagem meramente ilustrativa
            </span>
          </div>
        )}

        {/* Availability overlay for out of stock */}
        {product.availability === "out_of_stock" && (
          <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-20">
            <span className="text-white/90 text-sm font-semibold bg-dark-bg/90 px-4 py-2 rounded-xl border border-white/10">
              Indisponível
            </span>
          </div>
        )}

        {/* Low stock */}
        {product.availability === "low_stock" && (
          <div className="absolute bottom-10 left-3 z-10">
            <Badge label="Últimas unidades" variant="warning" size="sm" />
          </div>
        )}
      </div>
      </Link>

      {/* Content */}
      <div className="flex flex-col flex-1 p-3 sm:p-4 gap-1.5">
        <Link href={routes.produto(product.slug)} className="flex flex-col gap-1.5">
        {showCategory && product.category && (
          <span className="text-[10px] text-accent/70 font-bold uppercase tracking-widest">
            {product.category.name}
          </span>
        )}

        <h3 className="text-xs sm:text-sm font-bold uppercase text-dark-text line-clamp-2 group-hover:text-accent transition-colors duration-200 leading-snug text-center">
          {product.name}
        </h3>

        <p className="text-[11px] text-accent-light/80 leading-relaxed min-h-[2.25rem]">
          {product.short_description}
        </p>

        {/* Preço — "De X por Y" quando em promoção (original riscado). */}
        <div className="mt-2">
          {hasDiscount && (
            <span className="text-[11px] text-muted line-through mr-1.5 tabular-nums">
              {fmt(pixBaseline)}
            </span>
          )}
          <span className="text-base sm:text-xl font-bold text-accent tracking-tight">
            {fmt(pixPrice)}
          </span>
          <span className="text-[11px] text-muted ml-1">no Pix</span>
          {alt(pixPrice) && (
            <p className="text-[11px] text-muted tabular-nums mt-0.5">{alt(pixPrice)}</p>
          )}
        </div>

        </Link>

        <Button
          size="sm"
          fullWidth
          onClick={handleAddToCart}
          disabled={product.availability === "out_of_stock" || adding}
          leftIcon={adding ? <Loader2 size={13} className="animate-spin" /> : <ShoppingBag size={13} />}
          className="mt-auto bg-whatsapp text-dark-bg font-bold border-0 hover:bg-whatsapp-dark
            shadow-[0_4px_16px_rgba(37,211,102,0.25)] hover:shadow-[0_6px_24px_rgba(37,211,102,0.4)]"
        >
          {product.availability === "out_of_stock"
            ? "Indisponível"
            : adding
            ? "Adicionando..."
            : "Adicionar"}
        </Button>
      </div>
    </div>
  );
};

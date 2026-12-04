"use client";

import React, { useState } from "react";
import Link from "next/link";
import { FlaskConical, Pill, Syringe, Award, Calculator, ChevronRight } from "lucide-react";
import { ProductGallery } from "@/components/public/ProductGallery";
import { ProductClientSection } from "@/components/public/ProductClientSection";
import { splitDose } from "@/components/public/ProductCard";
import { AVAILABILITY_LABELS } from "@/types";
import { hasLiveDiscount } from "@/lib/pricing";
import type { Product, ProductVariant, ProductMedia } from "@/types";

interface Props {
  product: Product;
}

// Tamanhos ativos de uma variante — tamanho desativado no admin nunca
// aparece como opção pro cliente, mesmo que ainda tenha estoque > 0.
function activeSizes(variant?: ProductVariant) {
  return variant?.sizes.filter((s) => s.is_active) ?? [];
}

export function ProductPdpClient({ product }: Props) {
  // Cor desativada no admin nunca aparece como opção pro cliente.
  const variants = (product.variants ?? []).filter((v) => v.is_active);
  const hasVariants = variants.length > 0;

  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(variants[0]?.id);
  // Nenhum tamanho pré-selecionado — o cliente precisa escolher de propósito.
  const [selectedSizeId, setSelectedSizeId] = useState<string | undefined>(undefined);

  const selectedVariant = variants.find((v) => v.id === selectedVariantId);
  const selectedSize = selectedVariant?.sizes.find((s) => s.id === selectedSizeId);

  const handleSelectVariant = (v: ProductVariant) => {
    setSelectedVariantId(v.id);
    setSelectedSizeId(undefined);
  };

  const galleryMedia: ProductMedia[] = hasVariants && selectedVariant
    ? selectedVariant.media.map((m) => ({
        id:            m.id,
        product_id:    product.id,
        type:          "image" as const,
        url:           m.url,
        display_order: m.display_order,
        is_main:       m.is_main,
        created_at:    m.created_at,
      }))
    : (product.media ?? []);

  const colorSoldOut = !!selectedVariant && activeSizes(selectedVariant).every((s) => s.stock <= 0);
  const isAvailable = hasVariants
    ? !colorSoldOut
    : product.availability !== "out_of_stock";

  // Nome com a dose em vermelho (igual ao card) + destaques das especificações
  const { base, dose } = splitDose(product.name);
  const spec = (re: RegExp) => product.specifications?.find((x) => re.test(x.label))?.value;
  const brand = spec(/^(marca|fabricante)/i);
  const highlights = [
    { Icon: FlaskConical, label: "Dosagem", value: spec(/^(dosagem|ativos)/i) ?? dose ?? undefined },
    { Icon: Pill, label: "Apresentação", value: spec(/^apresenta/i) },
    { Icon: Syringe, label: "Uso", value: spec(/^(via|uso)/i) },
  ].filter((h): h is { Icon: typeof Pill; label: string; value: string } => !!h.value);

  const discountPct = hasLiveDiscount(product)
    ? Math.round(((product.price_pix - product.price_promotional!) / product.price_pix) * 100)
    : 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[1.05fr_1fr] gap-8 lg:gap-14 mb-14 lg:mb-20 items-start">

      {/* Galeria — key força reset do índice de imagem ao trocar de cor */}
      <div className="lg:sticky lg:top-28">
        <ProductGallery key={selectedVariant?.id ?? "legacy"} media={galleryMedia} productName={product.name} />
      </div>

      {/* Informações */}
      <div className="space-y-6">
        <div className="flex items-center gap-2 flex-wrap">
          {product.category && (
            <span className="inline-flex items-center h-7 px-3 rounded-full bg-[#e11d24]/10 border border-[#ff3b3b]/35 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#ff6b6b]">
              {product.category.name}
            </span>
          )}
          {brand && (
            <span className="inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-white/[0.05] border border-white/10 text-[10.5px] font-bold uppercase tracking-[0.16em] text-[#c9d2ef]">
              <Award size={12} className="text-[#8fb4ff]" /> {brand}
            </span>
          )}
          {discountPct > 0 && (
            <span className="inline-flex items-center h-7 px-3 rounded-full bg-white text-danger text-[11px] font-extrabold">
              {discountPct}% OFF
            </span>
          )}
        </div>

        <div>
          <h1 className="text-[30px] leading-[1.08] sm:text-[40px] lg:text-[46px] font-extrabold text-white tracking-tight">
            {base}
            {dose && <span className="text-[#ff4b4b] whitespace-nowrap"> {dose}</span>}
          </h1>
          <div className="mt-3 flex items-center gap-2.5 text-[13px] flex-wrap">
            <span className={["inline-flex items-center gap-2 font-semibold", isAvailable ? "text-[#4ade80]" : "text-danger"].join(" ")}>
              <span className="relative flex w-2 h-2">
                {isAvailable && <span className="absolute inset-0 rounded-full bg-[#4ade80] animate-ping opacity-60" />}
                <span className={["relative w-2 h-2 rounded-full", isAvailable ? "bg-[#4ade80]" : "bg-danger"].join(" ")} />
              </span>
              {hasVariants ? (isAvailable ? "Em estoque" : "Esgotado") : AVAILABILITY_LABELS[product.availability]}
            </span>
            {!hasVariants && product.track_stock && product.stock !== null && product.stock > 0 && product.stock <= 5 && (
              <span className="text-warning font-semibold">· Apenas {product.stock} restantes</span>
            )}
          </div>
        </div>

        {product.short_description && (
          <p className="text-[15px] text-[#aab4d4] leading-relaxed">{product.short_description}</p>
        )}

        {highlights.length > 0 && (
          <div className={["grid gap-2 sm:gap-3", highlights.length === 3 ? "grid-cols-3" : highlights.length === 2 ? "grid-cols-2" : "grid-cols-1"].join(" ")}>
            {highlights.map(({ Icon, label, value }) => (
              <div key={label} className="rounded-2xl border border-white/[0.08] bg-gradient-to-b from-white/[0.05] to-white/[0.01] px-2.5 py-3 sm:p-3.5 text-center">
                <Icon size={17} className="mx-auto text-[#ff5a5a]" />
                <p className="mt-1.5 text-[9.5px] sm:text-[10px] font-bold uppercase tracking-[0.14em] text-muted">{label}</p>
                <p className="mt-0.5 text-[12px] sm:text-[13px] font-bold text-white leading-tight line-clamp-2">{value}</p>
              </div>
            ))}
          </div>
        )}

        {/* Atalho pra calculadora (só frascos em mg) */}
        {dose && /mg$/i.test(dose) && (
          <Link
            href={`/calculadora?produto=${product.slug}`}
            className="group flex items-center gap-3 rounded-2xl border border-[#3b82f6]/30 bg-gradient-to-r from-[#3b82f6]/12 to-transparent px-3.5 py-3 transition-colors hover:border-[#3b82f6]/60"
          >
            <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#3b82f6] to-[#1d3fb8] text-white shadow-[0_0_14px_rgba(59,130,246,0.5)]">
              <Calculator size={17} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[13.5px] font-bold text-white">Calcular minha dose</span>
              <span className="block text-[12px] text-muted">Veja quantas unidades puxar na seringa U-100</span>
            </span>
            <ChevronRight size={18} className="text-[#8fb4ff] transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}

        {hasVariants && (
          <div className="space-y-5 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4">
            {variants.length > 1 && (
              <div>
                <p className="text-xs font-medium text-dark-text mb-2.5">
                  Cor selecionada: <span className="text-[#ff6b6b] font-semibold">{selectedVariant?.color_name}</span>
                </p>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {variants.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => handleSelectVariant(v)}
                      title={v.color_name}
                      aria-label={`Cor ${v.color_name}`}
                      className={[
                        "w-9 h-9 rounded-full border-2 transition-all duration-150",
                        v.id === selectedVariantId ? "border-[#ff3b3b] scale-110" : "border-dark-border hover:border-[#ff3b3b]/50",
                      ].join(" ")}
                      style={{ backgroundColor: v.color_hex }}
                    />
                  ))}
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-medium text-dark-text mb-2.5">
                {colorSoldOut
                  ? (variants.length > 1 ? "Cor esgotada" : "Esgotado")
                  : selectedSize
                  ? <>Tamanho selecionado: <span className="text-[#ff6b6b] font-semibold">{selectedSize.size}</span></>
                  : "Selecione um tamanho"}
              </p>
              {!colorSoldOut && (
                <div className="flex items-center gap-2 flex-wrap">
                  {activeSizes(selectedVariant).map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      disabled={s.stock <= 0}
                      onClick={() => setSelectedSizeId(s.id)}
                      className={[
                        "min-w-[44px] h-10 px-3 rounded-xl border text-sm font-semibold transition-all duration-150",
                        s.stock <= 0
                          ? "border-dark-border text-muted/40 line-through cursor-not-allowed"
                          : s.id === selectedSizeId
                          ? "border-[#ff3b3b] bg-[#e11d24]/15 text-white"
                          : "border-dark-border text-dark-text hover:border-[#ff3b3b]/50",
                      ].join(" ")}
                    >
                      {s.size}
                    </button>
                  ))}
                </div>
              )}
              {!colorSoldOut && selectedSize && (
                <p className="text-xs text-muted mt-2">Estoque disponível: {selectedSize.stock} unidades</p>
              )}
            </div>
          </div>
        )}

        <ProductClientSection
          product={product}
          selectedVariant={selectedVariant}
          selectedSize={selectedSize}
          colorSoldOut={colorSoldOut}
        />
      </div>
    </div>
  );
}

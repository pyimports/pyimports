"use client";

import React, { useState, useRef } from "react";
import Image from "next/image";
import { Play, ChevronLeft, ChevronRight, ShieldCheck } from "lucide-react";
import type { ProductMedia } from "@/types";

interface ProductGalleryProps {
  media: ProductMedia[];
  productName: string;
}

const SWIPE_THRESHOLD = 50;

// Galeria premium: moldura vermelho → azul (mesma do card), brilho atrás,
// selo de procedência e miniaturas com a mesma moldura na selecionada.
export const ProductGallery = ({ media, productName }: ProductGalleryProps) => {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const selected = media[selectedIndex];

  const goPrev = () => setSelectedIndex((i) => (i - 1 + media.length) % media.length);
  const goNext = () => setSelectedIndex((i) => (i + 1) % media.length);

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    if (Math.abs(delta) > SWIPE_THRESHOLD) {
      if (delta > 0) goPrev();
      else goNext();
    }
    touchStartX.current = null;
  };

  return (
    <div className="relative">
      {/* Brilho atrás da foto */}
      <div aria-hidden className="pointer-events-none absolute -inset-6 sm:-inset-10 rounded-[48px] bg-[radial-gradient(60%_55%_at_30%_25%,rgba(255,42,42,0.22),transparent_70%),radial-gradient(60%_55%_at_75%_80%,rgba(59,130,246,0.25),transparent_70%)] blur-2xl" />

      <div className="relative rounded-[28px] p-[2px] bg-gradient-to-br from-[#ff3b3b] via-[#1b2a66] to-[#3b82f6] shadow-[0_30px_80px_-30px_rgba(59,130,246,0.55)]">
        <div
          className="relative aspect-square rounded-[26px] overflow-hidden bg-[#0a0f24] group"
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          {!media.length ? (
            <div className="absolute inset-0 flex items-center justify-center text-muted text-sm">Sem imagem disponível</div>
          ) : selected?.type === "video" ? (
            <iframe
              src={selected.url}
              className="absolute inset-0 w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              title={`Vídeo: ${productName}`}
            />
          ) : selected ? (
            <Image
              key={selected.id}
              src={selected.url}
              alt={selected.alt_text || productName}
              fill
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover animate-fade-in transition-transform duration-[1200ms] ease-out lg:group-hover:scale-[1.04]"
              priority
              unoptimized
            />
          ) : null}

          {/* Brilho de vidro no topo */}
          <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/[0.06] to-transparent" />

          {/* Selo */}
          <span className="absolute top-3.5 left-3.5 z-10 inline-flex items-center gap-1.5 h-7 px-3 rounded-full bg-black/45 backdrop-blur-md border border-white/15 text-[10.5px] font-bold uppercase tracking-[0.14em] text-white/90">
            <ShieldCheck size={13} className="text-[#4ade80]" /> Original
          </span>

          {media.length > 1 && (
            <>
              <button
                type="button"
                onClick={goPrev}
                className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/45 backdrop-blur-md border border-white/15 hover:bg-black/70 flex items-center justify-center transition z-10"
                aria-label="Imagem anterior"
              >
                <ChevronLeft size={18} className="text-white" />
              </button>
              <button
                type="button"
                onClick={goNext}
                className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/45 backdrop-blur-md border border-white/15 hover:bg-black/70 flex items-center justify-center transition z-10"
                aria-label="Próxima imagem"
              >
                <ChevronRight size={18} className="text-white" />
              </button>
              <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 flex gap-1.5 z-10">
                {media.map((_, i) => (
                  <button
                    key={i}
                    onClick={() => setSelectedIndex(i)}
                    className={`h-1.5 rounded-full transition-all ${i === selectedIndex ? "w-6 bg-gradient-to-r from-[#ff3b3b] to-[#3b82f6]" : "w-1.5 bg-white/50 hover:bg-white/80"}`}
                    aria-label={`Ir para mídia ${i + 1}`}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Miniaturas */}
      {media.length > 1 && (
        <div className="relative flex gap-2.5 overflow-x-auto scrollbar-hide pt-4 pb-1">
          {media.map((item, i) => (
            <button
              key={item.id}
              onClick={() => setSelectedIndex(i)}
              className={[
                "flex-shrink-0 w-[68px] h-[68px] rounded-2xl p-[2px] transition-all duration-200",
                i === selectedIndex ? "bg-gradient-to-br from-[#ff3b3b] to-[#3b82f6] scale-[1.03]" : "bg-white/10 opacity-70 hover:opacity-100",
              ].join(" ")}
            >
              <span className="relative block w-full h-full rounded-[14px] overflow-hidden bg-[#0a0f24]">
                <Image
                  src={item.type === "video" ? item.thumbnail_url || item.url : item.url}
                  alt={item.alt_text || `Foto ${i + 1}`}
                  fill
                  className="object-cover"
                  unoptimized
                />
                {item.type === "video" && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                    <Play size={16} className="text-white" />
                  </span>
                )}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};

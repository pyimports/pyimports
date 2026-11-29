"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { BannerSlide } from "@/components/shared/BannerSlide";
import type { HomeBanner } from "@/types";

interface HeroBannerCarouselProps {
  banners: HomeBanner[];
}

const AUTOPLAY_INTERVAL = 5000;
const SWIPE_THRESHOLD   = 50;

export const HeroBannerCarousel = ({ banners }: HeroBannerCarouselProps) => {
  const [current, setCurrent] = useState(0);
  const [paused, setPaused]   = useState(false);
  const timerRef              = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartX           = useRef(0);
  const touchStartY           = useRef(0);

  const total = banners.length;

  const goTo = useCallback(
    (index: number) => setCurrent(((index % total) + total) % total),
    [total]
  );

  const prev = useCallback(() => goTo(current - 1), [current, goTo]);
  const next = useCallback(() => goTo(current + 1), [current, goTo]);

  useEffect(() => {
    if (paused || total <= 1) return;
    timerRef.current = setTimeout(next, AUTOPLAY_INTERVAL);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [current, paused, total, next]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  // Em telas de toque, o navegador às vezes dispara um mouseenter sintético
  // sem o mouseleave correspondente (emulação de :hover) — o autoplay ficava
  // pausado pra sempre depois do primeiro toque. Garante que nunca fica
  // travado em "pausado" por causa disso.
  const handleTouchEnd = (e: React.TouchEvent) => {
    const dx = touchStartX.current - e.changedTouches[0].clientX;
    const dy = touchStartY.current - e.changedTouches[0].clientY;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > SWIPE_THRESHOLD) {
      e.preventDefault();
      dx > 0 ? next() : prev();
    }
    setPaused(false);
  };

  if (total === 0) return null;

  return (
    /*
     * Full-bleed (mesmo formato da Loja Ocampos): o banner ocupa 100% da
     * largura da tela, encostado nas laterais, sem cantos arredondados nem
     * borda — tanto no celular quanto no desktop. Faixa baixa pra não
     * dominar a tela:
     *   aspect-[16/9]    → celular (imagem mobile 1280×720)
     *   sm:aspect-[3/1]  → tablet e desktop (imagem desktop 1800×600)
     * Mesmas proporções que o admin recomenda — imagem no tamanho
     * recomendado aparece inteira, sem corte em cima/embaixo.
     * As mesmas proporções são usadas no BannerPreview do admin.
     */
    <section
      className="relative w-full aspect-[16/9] sm:aspect-[3/1] overflow-hidden select-none"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {/* Slides — pré-carrega todos, exibe apenas o atual */}
      {banners.map((b, i) => (
        <div
          key={b.id}
          aria-hidden={i !== current}
          className={[
            "absolute inset-0 transition-opacity duration-700",
            i === current ? "opacity-100" : "opacity-0 pointer-events-none",
          ].join(" ")}
          // Camada própria já pintada: no Safari do iPhone o banner que
          // surgia por esmaecimento às vezes ficava branco.
          style={{ willChange: "opacity", transform: "translateZ(0)", WebkitBackfaceVisibility: "hidden", backfaceVisibility: "hidden" }}
        >
          <BannerSlide
            imageUrl={b.image_url}
            mobileImageUrl={b.image_mobile_url}
            desktopPosX={b.desktop_object_position_x ?? 50}
            desktopPosY={b.desktop_object_position_y ?? 50}
            desktopScale={b.desktop_scale ?? 1}
            mobilePosX={b.mobile_object_position_x ?? (b.desktop_object_position_x ?? 50)}
            mobilePosY={b.mobile_object_position_y ?? (b.desktop_object_position_y ?? 50)}
            mobileScale={b.mobile_scale ?? (b.desktop_scale ?? 1)}
            title={b.title}
            subtitle={b.subtitle}
            linkUrl={b.link_url}
            quantityPricing={b.linked_product}
          />
        </div>
      ))}

      {/* Sem setas laterais — atrapalhavam a leitura do texto do banner.
          Navegação continua disponível via dots, swipe (mobile) e autoplay. */}
      {total > 1 && (
        <>
          {/* Indicadores / dots */}
          <div className="absolute bottom-3 sm:bottom-5 left-0 right-0 z-20 flex justify-center gap-2">
            {banners.map((_, i) => (
              <button
                key={i}
                onClick={() => goTo(i)}
                aria-label={`Ir para banner ${i + 1}`}
                className={[
                  "rounded-full transition-all duration-300 touch-manipulation",
                  i === current
                    ? "w-6 h-2.5 bg-accent"
                    : "w-2.5 h-2.5 bg-white/40 hover:bg-white/70",
                ].join(" ")}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
};

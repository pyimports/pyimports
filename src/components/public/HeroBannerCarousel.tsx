"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import { BannerSlide } from "@/components/shared/BannerSlide";
import type { HomeBanner } from "@/types";

interface HeroBannerCarouselProps {
  banners: HomeBanner[];
  // Configurados em Admin → Banners → "Carrossel da home".
  autoplay?: boolean;
  intervalSeconds?: number;
  transition?: "slide" | "fade";
  // Duração do movimento: rápido 450 · suave 900 · bem suave 1500 (ms).
  transitionMs?: number;
}

const SWIPE_THRESHOLD = 50;

export const HeroBannerCarousel = ({
  banners,
  autoplay = true,
  intervalSeconds = 5,
  transition = "slide",
  transitionMs = 900,
}: HeroBannerCarouselProps) => {
  const SLIDE_MS = Math.min(3000, Math.max(200, transitionMs));
  const total = banners.length;
  const isSlide = transition === "slide" && total > 1;

  // No modo "deslizar" o trilho tem uma cópia do 1º banner no fim: do último
  // pro primeiro ele continua andando pro lado (igual carrossel) e, quando a
  // animação termina na cópia, volta pro 1º de verdade sem animação.
  const [index, setIndex]       = useState(0);
  const [animate, setAnimate]   = useState(true);
  const [paused, setPaused]     = useState(false);
  const timerRef                = useRef<ReturnType<typeof setTimeout> | null>(null);
  const touchStartX             = useRef(0);
  const touchStartY             = useRef(0);

  const current = total > 0 ? index % total : 0;

  // Altura da faixa acompanha a proporção REAL da arte do banner atual: a
  // imagem ocupa a largura toda da tela e aparece inteira (sem corte e sem
  // faixas laterais), seja 2400×560, 3:1 ou outra. Enquanto as imagens não
  // carregam, vale o padrão 30:7 (desktop) / 2:1 (celular).
  const sectionRef = useRef<HTMLElement | null>(null);
  const [width, setWidth] = useState(0);
  const [isDesktop, setIsDesktop] = useState(true);
  const [ratios, setRatios] = useState<Record<string, { d?: number; m?: number }>>({});

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const mq = window.matchMedia("(min-width: 640px)");
    const update = () => { setWidth(el.clientWidth); setIsDesktop(mq.matches); };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    mq.addEventListener("change", update);
    return () => { ro.disconnect(); mq.removeEventListener("change", update); };
  }, []);

  useEffect(() => {
    let alive = true;
    banners.forEach((b) => {
      const load = (url: string, key: "d" | "m") => {
        const img = new Image();
        img.onload = () => {
          if (!alive || !img.naturalWidth || !img.naturalHeight) return;
          const r = img.naturalWidth / img.naturalHeight;
          setRatios((prev) => ({ ...prev, [b.id]: { ...prev[b.id], [key]: r } }));
        };
        img.src = url;
      };
      load(b.image_url, "d");
      load(b.image_mobile_url || b.image_url, "m");
    });
    return () => { alive = false; };
  }, [banners]);

  const currentRatio = total > 0 ? ratios[banners[current].id]?.[isDesktop ? "d" : "m"] : undefined;
  const sectionHeight = width > 0 && currentRatio ? Math.round(width / currentRatio) : undefined;

  const goTo = useCallback(
    (i: number) => {
      setAnimate(true);
      if (isSlide) {
        // -1 (antes do 1º) vira o último, sem cópia do lado esquerdo.
        setIndex(i < 0 ? total - 1 : Math.min(i, total));
      } else {
        setIndex(((i % total) + total) % total);
      }
    },
    [isSlide, total]
  );

  const next = useCallback(() => goTo(index + 1), [index, goTo]);
  const prev = useCallback(() => goTo(index - 1), [index, goTo]);

  // Chegou na cópia do 1º → pula pro 1º real sem animação.
  useEffect(() => {
    if (!isSlide || index !== total) return;
    const t = setTimeout(() => {
      setAnimate(false);
      setIndex(0);
    }, SLIDE_MS);
    return () => clearTimeout(t);
  }, [index, isSlide, total, SLIDE_MS]);

  // Religa a animação depois do pulo silencioso.
  useEffect(() => {
    if (animate) return;
    const r = requestAnimationFrame(() => requestAnimationFrame(() => setAnimate(true)));
    return () => cancelAnimationFrame(r);
  }, [animate]);

  useEffect(() => {
    if (!autoplay || paused || total <= 1) return;
    timerRef.current = setTimeout(next, Math.max(2, intervalSeconds) * 1000);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [index, paused, total, next, autoplay, intervalSeconds]);

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
  };

  // Em telas de toque, o navegador às vezes dispara um mouseenter sintético
  // sem o mouseleave correspondente — garante que o autoplay não fica travado.
  const handleTouchEnd = (e: React.TouchEvent) => {
    const dx = touchStartX.current - e.changedTouches[0].clientX;
    const dy = touchStartY.current - e.changedTouches[0].clientY;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > SWIPE_THRESHOLD) {
      e.preventDefault();
      if (dx > 0) next(); else prev();
    }
    setPaused(false);
  };

  if (total === 0) return null;

  const renderSlide = (b: HomeBanner) => (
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
  );

  return (
    /*
     * Full-bleed: 100% da largura da tela. Proporções iguais às recomendadas
     * no admin (celular 1200×600 → 2:1; desktop 2400×560 → 30:7), sem corte.
     */
    <section
      ref={sectionRef}
      className={[
        "relative w-full overflow-hidden select-none",
        sectionHeight ? "" : "aspect-[2/1] sm:aspect-[30/7]",
      ].join(" ")}
      style={sectionHeight ? { height: sectionHeight, transition: `height ${SLIDE_MS}ms ease-in-out` } : undefined}
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
    >
      {isSlide ? (
        <div
          className="absolute inset-0 flex"
          style={{
            transform: `translate3d(-${index * 100}%, 0, 0)`,
            transition: animate
              ? `transform ${SLIDE_MS}ms ${SLIDE_MS >= 1200 ? "cubic-bezier(0.45, 0, 0.25, 1)" : "cubic-bezier(0.32, 0.72, 0, 1)"}`
              : "none",
            willChange: "transform",
          }}
        >
          {[...banners, banners[0]].map((b, i) => (
            <div
              key={i === total ? `${b.id}-clone` : b.id}
              aria-hidden={i % total !== current}
              className="relative w-full h-full flex-shrink-0"
            >
              {renderSlide(b)}
            </div>
          ))}
        </div>
      ) : (
        banners.map((b, i) => (
          <div
            key={b.id}
            aria-hidden={i !== current}
            className={[
              "absolute inset-0 transition-opacity ease-in-out",
              i === current ? "opacity-100" : "opacity-0 pointer-events-none",
            ].join(" ")}
            // Camada própria já pintada: no Safari do iPhone o banner que
            // surgia por esmaecimento às vezes ficava branco.
            style={{ transitionDuration: `${SLIDE_MS}ms`, willChange: "opacity", transform: "translateZ(0)", WebkitBackfaceVisibility: "hidden", backfaceVisibility: "hidden" }}
          >
            {renderSlide(b)}
          </div>
        ))
      )}

      {total > 1 && (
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
      )}
    </section>
  );
};

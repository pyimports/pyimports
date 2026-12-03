"use client";

import React from "react";
import { Clock, Zap } from "lucide-react";
import { getPromotionCountdown, formatPromotionCountdown } from "@/lib/promotion";

// Vermelho quando falta menos de 1 dia (urgência), âmbar no resto do tempo —
// mesmo critério da Loja Ocampos.
const URGENT_THRESHOLD_MS = 24 * 60 * 60 * 1000;

interface PromotionCountdownProps {
  endsAt: string;
  className?: string;
}

// Selo compacto na base da foto do card (ProductCard). Atualiza sozinho
// (tick a cada 30s, só minutos importam aqui) e some quando o prazo acaba.
export function PromotionCountdown({ endsAt, className = "" }: PromotionCountdownProps) {
  const [now, setNow] = React.useState<Date | null>(null);

  React.useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);

  // Sem `now` no primeiro render (SSR/hidratação) — evita mismatch.
  if (!now) return null;

  const parts = getPromotionCountdown(endsAt, now);
  if (!parts) return null;

  const urgent = parts.totalMs < URGENT_THRESHOLD_MS;

  // Vermelho premium com brilho branco passando (.promo-timer no globals.css);
  // raio de "oferta relâmpago", que pisca na última 24h.
  // Tamanho pela largura da FOTO do card (@container no ProductCard), não da
  // tela: card estreito → "Relâmpago"; médio/largo → "OFERTA RELÂMPAGO".
  return (
    <div
      className={`promo-timer inline-flex items-center whitespace-nowrap rounded-full px-2.5 @min-[270px]:px-3 py-[5px] gap-1 @min-[230px]:gap-1.5 text-white text-[9.5px] @min-[230px]:text-[10.5px] @min-[270px]:text-[11.5px] font-extrabold ${className}`}
    >
      <Zap
        strokeWidth={2.5}
        className={`flex-shrink-0 w-3 h-3 @min-[270px]:w-[13px] @min-[270px]:h-[13px] fill-white/25 drop-shadow-[0_0_4px_rgba(255,255,255,0.7)] ${urgent ? "animate-pulse" : ""}`}
      />
      <span className="font-bold text-white/85">
        <span className="text-[8.5px] @min-[230px]:hidden">Relâmpago</span>
        <span className="hidden @min-[230px]:inline uppercase text-[8px] tracking-[0.06em] @min-[270px]:text-[9.5px] @min-[270px]:tracking-[0.1em]">Oferta relâmpago</span>
      </span>
      <span aria-hidden className="w-px h-2.5 @min-[270px]:h-3 bg-white/45" />
      <span className="tabular-nums">{formatPromotionCountdown(parts)}</span>
    </div>
  );
}

function splitRemaining(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  return {
    days:    Math.floor(totalSeconds / 86400),
    hours:   Math.floor((totalSeconds % 86400) / 3600),
    minutes: Math.floor((totalSeconds % 3600) / 60),
    seconds: totalSeconds % 60,
  };
}

// Versão grande pra página do produto — manchete sem caixa, "d" some quando
// zero, tiquetaqueia a cada segundo.
export function PromotionCountdownLarge({ endsAt, className = "" }: PromotionCountdownProps) {
  const target = new Date(endsAt).getTime();
  const [remainingMs, setRemainingMs] = React.useState<number | null>(null);

  React.useEffect(() => {
    setRemainingMs(Math.max(0, target - Date.now()));
    const timer = setInterval(() => setRemainingMs(Math.max(0, target - Date.now())), 1000);
    return () => clearInterval(timer);
  }, [target]);

  if (remainingMs == null || remainingMs <= 0) return null;

  const { days, hours, minutes, seconds } = splitRemaining(remainingMs);
  const blocks = [
    ...(days > 0 ? [{ value: days, unit: "d" }] : []),
    { value: hours, unit: "h" },
    { value: minutes, unit: "m" },
    { value: seconds, unit: "s" },
  ];

  return (
    <div className={`text-center ${className}`}>
      <div className="flex items-center justify-center gap-1 mb-1">
        <Clock size={10} className="text-accent" />
        <span className="text-[9px] font-bold text-accent uppercase tracking-widest">Promoção encerra em</span>
      </div>
      <div className="flex items-baseline justify-center gap-0.5 flex-wrap">
        {blocks.flatMap((b, i) => [
          <span
            key={`v-${i}`}
            className="text-lg sm:text-xl font-extrabold text-dark-text tabular-nums tracking-tight"
          >
            {String(b.value).padStart(2, "0")}
          </span>,
          <span key={`u-${i}`} className="text-[10px] sm:text-xs text-muted mx-0.5 self-center">
            {b.unit}
          </span>,
        ])}
      </div>
    </div>
  );
}

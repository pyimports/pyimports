"use client";

import React, { useState, useTransition } from "react";
import { GalleryHorizontal, Layers, CheckCircle2, Timer, Zap, Wind, Feather } from "lucide-react";
import { Button } from "@/components/common/Button";
import { Toggle } from "@/components/common/Toggle";
import { saveBannerCarouselSettings } from "@/lib/actions/banners";
import type { BannerCarouselSettings } from "@/lib/db/settings";

const SPEED_PRESETS = [3, 5, 7, 10];

// Como o carrossel da home se comporta: passa sozinho ou não, quantos
// segundos cada banner fica na tela e o efeito da troca.
export function CarouselSettingsCard({ initial }: { initial: BannerCarouselSettings }) {
  const [autoplay, setAutoplay] = useState(initial.autoplay);
  const [seconds, setSeconds] = useState(initial.intervalSeconds);
  const [transition, setTransition] = useState(initial.transition);
  const [speed, setSpeed] = useState(initial.speed);
  const [saved, setSaved] = useState(initial);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();

  const dirty =
    autoplay !== saved.autoplay || seconds !== saved.intervalSeconds || transition !== saved.transition || speed !== saved.speed;

  const save = () => {
    setMsg(null);
    startTransition(async () => {
      const next = { autoplay, intervalSeconds: seconds, transition, speed };
      const res = await saveBannerCarouselSettings(next);
      if (res.error) { setMsg({ ok: false, text: res.error }); return; }
      setSaved(next);
      setMsg({ ok: true, text: "Carrossel atualizado na home!" });
      setTimeout(() => setMsg(null), 3000);
    });
  };

  return (
    <div className="bg-dark-surface border border-dark-border rounded-2xl p-5 space-y-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-dark-text flex items-center gap-2">
            <GalleryHorizontal size={17} className="text-accent" />
            Carrossel da home
          </h2>
          <p className="text-xs text-muted mt-1">
            Os banners aparecem na ordem da lista abaixo: o 1º da lista é o 1º na home.
          </p>
        </div>
        <div className="flex items-center gap-2.5 flex-shrink-0">
          <span className="text-sm text-dark-text">Passar sozinho</span>
          <Toggle checked={autoplay} onChange={setAutoplay} />
        </div>
      </div>

      <div className={["grid grid-cols-1 md:grid-cols-2 gap-5 transition-opacity", autoplay ? "" : "opacity-40 pointer-events-none"].join(" ")}>
        {/* Velocidade */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-sm font-medium text-dark-text flex items-center gap-1.5">
              <Timer size={14} className="text-muted" /> Tempo de cada banner
            </p>
            <span className="text-sm font-bold text-accent tabular-nums">{seconds}s</span>
          </div>
          <input
            type="range"
            min={2}
            max={15}
            step={1}
            value={seconds}
            onChange={(e) => setSeconds(Number(e.target.value))}
            className="w-full accent-[#3b82f6] cursor-pointer"
            aria-label="Segundos por banner"
          />
          <div className="flex gap-1.5">
            {SPEED_PRESETS.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setSeconds(s)}
                className={[
                  "flex-1 py-1.5 rounded-lg text-xs font-semibold border transition-all",
                  seconds === s
                    ? "bg-accent/15 border-accent/40 text-accent"
                    : "border-dark-border text-muted hover:border-accent/30",
                ].join(" ")}
              >
                {s === 3 ? "Rápido · 3s" : s === 5 ? "Normal · 5s" : s === 7 ? "Calmo · 7s" : "Lento · 10s"}
              </button>
            ))}
          </div>
        </div>

        {/* Efeito */}
        <div className="space-y-2.5">
          <p className="text-sm font-medium text-dark-text">Efeito da troca</p>
          <div className="grid grid-cols-2 gap-2">
            {([
              { v: "slide", label: "Deslizar", hint: "Anda pro lado, igual carrossel", Icon: GalleryHorizontal },
              { v: "fade", label: "Esmaecer", hint: "Um some e o outro aparece", Icon: Layers },
            ] as const).map(({ v, label, hint, Icon }) => (
              <button
                key={v}
                type="button"
                onClick={() => setTransition(v)}
                className={[
                  "text-left p-3 rounded-xl border transition-all",
                  transition === v
                    ? "bg-accent/10 border-accent/50 ring-1 ring-accent/30"
                    : "border-dark-border hover:border-accent/30",
                ].join(" ")}
              >
                <Icon size={16} className={transition === v ? "text-accent" : "text-muted"} />
                <p className="mt-1.5 text-sm font-semibold text-dark-text">{label}</p>
                <p className="text-[11px] text-muted leading-snug">{hint}</p>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Velocidade do movimento — vale também com "Passar sozinho" desligado
          (clique nos pontinhos / arrastar no celular). */}
      <div className="space-y-2.5">
        <p className="text-sm font-medium text-dark-text">
          {transition === "slide" ? "Velocidade do deslizar" : "Velocidade do esmaecer"}
        </p>
        <div className="grid grid-cols-3 gap-2">
          {([
            { v: "fast", label: "Rápido", hint: "Troca ligeira", Icon: Zap },
            { v: "smooth", label: "Suave", hint: "Movimento macio", Icon: Wind },
            { v: "very_smooth", label: "Bem suave", hint: "Lento e elegante", Icon: Feather },
          ] as const).map(({ v, label, hint, Icon }) => (
            <button
              key={v}
              type="button"
              onClick={() => setSpeed(v)}
              className={[
                "text-left p-3 rounded-xl border transition-all",
                speed === v
                  ? "bg-accent/10 border-accent/50 ring-1 ring-accent/30"
                  : "border-dark-border hover:border-accent/30",
              ].join(" ")}
            >
              <Icon size={16} className={speed === v ? "text-accent" : "text-muted"} />
              <p className="mt-1.5 text-sm font-semibold text-dark-text">{label}</p>
              <p className="text-[11px] text-muted leading-snug">{hint}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="flex items-center gap-3 pt-1">
        <Button variant="accent" size="sm" onClick={save} isLoading={isPending} disabled={!dirty}>
          Salvar carrossel
        </Button>
        {msg && (
          <span className={["text-xs font-medium flex items-center gap-1", msg.ok ? "text-success" : "text-danger"].join(" ")}>
            {msg.ok && <CheckCircle2 size={13} />} {msg.text}
          </span>
        )}
      </div>
    </div>
  );
}

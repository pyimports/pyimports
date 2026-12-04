"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Check, ChevronDown, Copy, Droplet, FlaskConical, RotateCcw, Syringe, Target,
  TriangleAlert, CalendarDays, MessageCircle, Package, Sparkles,
} from "lucide-react";

// Calculadora de reconstituição: converte a dose (mg/mcg) no volume e nas
// unidades da seringa de insulina U-100 (100 unidades = 1 mL).
//   concentração (mg/mL) = mg do frasco ÷ mL de diluente
//   volume (mL)          = dose (mg) ÷ concentração
//   unidades             = volume × 100

export interface CalcProduct {
  slug: string;
  name: string;   // nome sem a dose ("Tirzepatida")
  mg: number;     // conteúdo do frasco em mg
  image: string | null;
}

const VIAL_PRESETS = [5, 10, 15, 20, 30, 60];
const DILUENT_PRESETS = [0.5, 1, 1.5, 2, 2.5, 3];
const DOSE_PRESETS_MG = [0.25, 0.5, 1, 2, 2.5, 5, 7.5, 10, 12.5, 15];
const DOSE_PRESETS_MCG = [100, 250, 500, 1000, 2000];
const SYRINGES = [
  { ml: 0.3, units: 30 },
  { ml: 0.5, units: 50 },
  { ml: 1, units: 100 },
] as const;
const FREQUENCIES = [
  { id: "w1", label: "1x por semana", perWeek: 1 },
  { id: "w2", label: "2x por semana", perWeek: 2 },
  { id: "d1", label: "Todo dia", perWeek: 7 },
] as const;

type DoseUnit = "mg" | "mcg";

const fmt = (n: number, max = 2) => n.toLocaleString("pt-BR", { maximumFractionDigits: max });

function parseNum(s: string): number | null {
  const n = parseFloat(s.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : null;
}

// Número que "corre" até o valor novo (sensação de cálculo ao vivo).
function useCountUp(target: number | null, ms = 450) {
  const [val, setVal] = useState<number | null>(target);
  const from = useRef<number>(target ?? 0);
  useEffect(() => {
    if (target == null) { setVal(null); return; }
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const start = from.current;
    if (reduce || start === target) { from.current = target; setVal(target); return; }
    const t0 = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms);
      const e = 1 - Math.pow(1 - k, 3);
      setVal(start + (target - start) * e);
      if (k < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(raf); from.current = target; };
  }, [target, ms]);
  return val;
}

// ── Peças de UI ─────────────────────────────────────────────────────────────

function Step({ n, title, icon, children, aside }: {
  n: number; title: string; icon: React.ReactNode; children: React.ReactNode; aside?: React.ReactNode;
}) {
  return (
    <section className="rounded-[22px] p-px bg-gradient-to-br from-white/[0.12] via-white/[0.04] to-white/[0.08]">
      <div className="h-full rounded-[21px] bg-[#0a0f24]/90 backdrop-blur-sm p-4 sm:p-5">
        <header className="mb-3.5 flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#ff4141] to-[#b3121a] text-[12px] font-extrabold text-white shadow-[0_0_14px_rgba(255,59,59,0.45)]">
            {n}
          </span>
          <h2 className="text-[14.5px] font-bold text-white">{title}</h2>
          <span className="ml-auto flex items-center gap-2 text-[#8fb4ff]">{aside}{icon}</span>
        </header>
        {children}
      </div>
    </section>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`h-10 min-w-0 rounded-xl px-1 text-[13.5px] font-bold tabular-nums transition-all duration-150 active:scale-[0.96] ${
        active
          ? "bg-gradient-to-b from-[#ff4545] to-[#c8141b] text-white shadow-[0_6px_18px_-6px_rgba(255,59,59,0.8),inset_0_1px_0_rgba(255,255,255,0.35)]"
          : "bg-white/[0.04] border border-white/10 text-[#c9d2ef] hover:border-[#ff3b3b]/50 hover:text-white"
      }`}
    >
      {children}
    </button>
  );
}

// Valor escolhido por preset OU digitado ("Outro"). `custom` só vale quando
// `value` é null — assim um clique num preset sempre vence o campo livre.
function PresetPicker({ presets, value, custom, suffix, onPreset, onCustom, cols }: {
  presets: number[]; value: number | null; custom: string; suffix: string;
  onPreset: (v: number) => void; onCustom: (s: string) => void; cols: string;
}) {
  const customActive = value === null;
  return (
    <div className={`grid gap-2 ${cols}`}>
      {presets.map((p) => (
        <Chip key={p} active={value === p} onClick={() => onPreset(p)}>
          {fmt(p)} {suffix}
        </Chip>
      ))}
      <label
        className={`col-span-2 flex h-10 items-center rounded-xl border px-3 text-sm transition-colors ${
          customActive ? "border-[#ff3b3b] bg-[#e11d24]/10" : "border-white/10 bg-white/[0.04]"
        }`}
      >
        <input
          inputMode="decimal"
          placeholder="Outro"
          value={custom}
          onChange={(e) => onCustom(e.target.value)}
          onFocus={() => onCustom(custom)}
          className="w-full min-w-0 bg-transparent font-bold tabular-nums text-white outline-none placeholder:font-medium placeholder:text-muted text-[16px] sm:text-sm"
        />
        <span className="ml-1 text-xs text-muted">{suffix}</span>
      </label>
    </div>
  );
}

// Seringa U-100 desenhada em SVG: vidro, escala, líquido neon até a marca e
// o êmbolo acompanhando. Travada no máximo se a dose não couber.
function SyringeGraphic({ units, capacity }: { units: number; capacity: number }) {
  const x0 = 58, x1 = 330, w = x1 - x0;
  const fill = Math.min(Math.max(units, 0), capacity) / capacity;
  const step = capacity === 100 ? 2 : 1;
  const ticks: number[] = [];
  for (let u = 0; u <= capacity; u += step) ticks.push(u);
  const labelEvery = capacity === 30 ? 5 : 10;
  const fx = x0 + fill * w;
  const ease = "cubic-bezier(.2,.8,.2,1)";

  return (
    <svg viewBox="0 0 380 104" className="w-full" role="img" aria-label={`Seringa preenchida até ${fmt(units, 1)} unidades`}>
      <defs>
        <linearGradient id="tz-liquid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#9cc2ff" />
          <stop offset=".45" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#1d3fb8" />
        </linearGradient>
        <linearGradient id="tz-glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".22" />
          <stop offset=".35" stopColor="#ffffff" stopOpacity=".05" />
          <stop offset="1" stopColor="#ffffff" stopOpacity=".12" />
        </linearGradient>
        <linearGradient id="tz-steel" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f1f5f9" />
          <stop offset="1" stopColor="#64748b" />
        </linearGradient>
        <filter id="tz-glow" x="-20%" y="-60%" width="140%" height="220%">
          <feGaussianBlur stdDeviation="3.2" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
      </defs>

      {/* agulha + canhão */}
      <line x1="4" y1="44" x2="42" y2="44" stroke="url(#tz-steel)" strokeWidth="1.8" strokeLinecap="round" />
      <path d="M40 38 h14 l4 3 v6 l-4 3 h-14 z" fill="#ff3b3b" opacity=".9" />

      {/* líquido com brilho */}
      <rect
        x={x0} y="31" height="26" rx="2"
        width={Math.max(fx - x0, 0)}
        fill="url(#tz-liquid)" filter="url(#tz-glow)"
        style={{ transition: `width .5s ${ease}` }}
      />
      {/* cilindro de vidro */}
      <rect x={x0} y="30" width={w} height="28" rx="4" fill="url(#tz-glass)" stroke="rgba(201,210,239,.55)" strokeWidth="1.2" />
      <rect x={x0 + 4} y="33" width={w - 8} height="3" rx="1.5" fill="#fff" opacity=".18" />

      {/* êmbolo */}
      <g style={{ transform: `translateX(${fx - x0}px)`, transition: `transform .5s ${ease}` }}>
        <rect x={x0 - 3} y="29" width="7" height="30" rx="2" fill="#1b2340" stroke="#ff4b4b" strokeWidth="1.2" />
        <rect x={x0 + 4} y="41" width={x1 - x0 + 18} height="6" rx="1" fill="#2a3358" />
      </g>
      <rect x={x1 + 20} y="24" width="7" height="40" rx="2.5" fill="#3b4470" />
      <rect x={x1 - 2} y="27" width="5" height="34" rx="1.5" fill="#3b4470" />

      {/* escala */}
      {ticks.map((u) => {
        const x = x0 + (u / capacity) * w;
        const major = u % labelEvery === 0;
        return (
          <g key={u}>
            <line x1={x} y1="30" x2={x} y2={major ? 41 : 35} stroke="#e6ebff" strokeOpacity={major ? 0.95 : 0.45} strokeWidth={major ? 1.1 : 0.7} />
            {major && (
              <text x={x} y="78" textAnchor="middle" fontSize="9.5" fontWeight="600" fill="#8f9bc4" fontFamily="ui-monospace, monospace">{u}</text>
            )}
          </g>
        );
      })}

      {/* marcador */}
      {units > 0 && (
        <g style={{ transform: `translateX(${fx}px)`, transition: `transform .5s ${ease}` }}>
          <rect x="-22" y="2" width="44" height="16" rx="8" fill="#ff3b3b" />
          <text x="0" y="13.5" textAnchor="middle" fontSize="9.5" fontWeight="800" fill="#fff">{fmt(Math.min(units, capacity), 1)} un</text>
          <path d="M-4 18 h8 l-4 5 z" fill="#ff3b3b" />
          <line x1="0" y1="24" x2="0" y2="62" stroke="#ff6b6b" strokeWidth="1.3" strokeDasharray="2.5 2.5" />
        </g>
      )}
    </svg>
  );
}

// ── Calculadora ─────────────────────────────────────────────────────────────

export function DoseCalculator({ products, initialSlug }: { products: CalcProduct[]; initialSlug?: string }) {
  const initial = products.find((p) => p.slug === initialSlug) ?? null;
  const startVial = initial?.mg ?? 15;

  const [productSlug, setProductSlug] = useState<string | null>(initial?.slug ?? null);
  const [vial, setVial] = useState<number | null>(VIAL_PRESETS.includes(startVial) ? startVial : null);
  const [vialCustom, setVialCustom] = useState(VIAL_PRESETS.includes(startVial) ? "" : String(startVial));
  const [diluent, setDiluent] = useState<number | null>(2);
  const [diluentCustom, setDiluentCustom] = useState("");
  const [syringeIdx, setSyringeIdx] = useState(2);
  const [doseUnit, setDoseUnit] = useState<DoseUnit>("mg");
  const [dose, setDose] = useState<number | null>(2.5);
  const [doseCustom, setDoseCustom] = useState("");
  const [freqId, setFreqId] = useState<string>("w1");
  const [showTable, setShowTable] = useState(false);
  const [copied, setCopied] = useState(false);

  const product = products.find((p) => p.slug === productSlug) ?? null;
  const stripRef = useRef<HTMLDivElement>(null);
  const resultRef = useRef<HTMLElement>(null);
  const [resultVisible, setResultVisible] = useState(true);

  // Produto escolhido aparece na faixa (rola até ele)
  useEffect(() => {
    if (!productSlug) return;
    const el = stripRef.current?.querySelector<HTMLElement>(`[data-slug="${productSlug}"]`);
    const strip = stripRef.current;
    if (el && strip) strip.scrollTo({ left: el.offsetLeft - strip.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [productSlug]);

  // Celular: barra fixa com o resultado enquanto o painel não está na tela
  useEffect(() => {
    const el = resultRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setResultVisible(e.isIntersecting), { threshold: 0.15 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const showBar = !resultVisible;
  useEffect(() => {
    if (showBar) document.body.setAttribute("data-buybar", "");
    else document.body.removeAttribute("data-buybar");
    return () => document.body.removeAttribute("data-buybar");
  }, [showBar]);
  const syringe = SYRINGES[syringeIdx];
  const freq = FREQUENCIES.find((f) => f.id === freqId) ?? FREQUENCIES[0];
  const vialMg = vial ?? parseNum(vialCustom);
  const diluentMl = diluent ?? parseNum(diluentCustom);
  const doseRaw = dose ?? parseNum(doseCustom);
  const doseMg = doseRaw == null ? null : doseUnit === "mcg" ? doseRaw / 1000 : doseRaw;

  const result = useMemo(() => {
    if (!vialMg || !diluentMl || !doseMg) return null;
    const concentration = vialMg / diluentMl;
    const volume = doseMg / concentration;
    const units = volume * 100;
    const doses = Math.floor(vialMg / doseMg + 1e-9);
    return { concentration, volume, units, doses };
  }, [vialMg, diluentMl, doseMg]);

  const shownUnits = useCountUp(result ? Math.round(result.units * 10) / 10 : null);

  const nearby = useMemo(() => {
    if (!result || !doseMg) return [];
    const base = [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5, 7.5, 10, 12.5, 15];
    return Array.from(new Set([...base, doseMg]))
      .filter((d) => d <= (vialMg ?? 0))
      .sort((a, b) => a - b)
      .map((d) => ({ dose: d, units: (d / result.concentration) * 100, current: d === doseMg }));
  }, [result, doseMg, vialMg]);

  const overCapacity = !!result && result.units > syringe.units;
  const tooSmall = !!result && result.units < 2;
  const overVial = !!doseMg && !!vialMg && doseMg > vialMg;

  // Duração do frasco na frequência escolhida
  const duration = useMemo(() => {
    if (!result || result.doses < 1) return null;
    const days = Math.round((result.doses / freq.perWeek) * 7);
    if (days < 14) return `${days} dia${days === 1 ? "" : "s"}`;
    const weeks = result.doses / freq.perWeek;
    return `${fmt(weeks, 1)} semana${weeks === 1 ? "" : "s"}`;
  }, [result, freq]);

  const doseLabel = doseRaw == null ? "—" : `${fmt(doseRaw)} ${doseUnit}`;

  function pickVial(mg: number) {
    if (VIAL_PRESETS.includes(mg)) { setVial(mg); setVialCustom(""); }
    else { setVial(null); setVialCustom(String(mg).replace(".", ",")); }
  }

  function pickProduct(p: CalcProduct | null) {
    setProductSlug(p?.slug ?? null);
    if (p) pickVial(p.mg);
  }

  function reset() {
    setProductSlug(null);
    setVial(15); setVialCustom(""); setDiluent(2); setDiluentCustom("");
    setSyringeIdx(2); setDoseUnit("mg"); setDose(2.5); setDoseCustom(""); setFreqId("w1");
  }

  const summary = result
    ? [
        "Cálculo de dose — China Imports TZ",
        product ? `Produto: ${product.name} ${fmt(product.mg)} mg` : null,
        `Frasco: ${fmt(vialMg!)} mg | Diluente: ${fmt(diluentMl!)} mL`,
        `Concentração: ${fmt(result.concentration)} mg/mL`,
        `Dose: ${doseLabel}`,
        `Aspirar até: ${fmt(result.units, 1)} unidades (${fmt(result.volume, 3)} mL) na seringa U-100 de ${fmt(syringe.ml, 1)} mL`,
        `Rendimento: ${result.doses} dose${result.doses === 1 ? "" : "s"}${duration ? ` (≈ ${duration} usando ${freq.label.toLowerCase()})` : ""}`,
      ].filter(Boolean).join("\n")
    : "";

  async function copy() {
    if (!result) return;
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard bloqueado — ignora */ }
  }

  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_420px] [&>*]:min-w-0">
      {/* Entradas */}
      <div className="grid gap-4 md:grid-cols-2 [&>*]:min-w-0">
        {products.length > 0 && (
          <div className="md:col-span-2">
            <Step n={1} title="Escolha o produto" icon={<Package size={16} />}>
              <div ref={stripRef} className="relative -mx-1 flex gap-2.5 overflow-x-auto scrollbar-hide px-1 pb-1">
                <button
                  type="button"
                  onClick={() => pickProduct(null)}
                  aria-pressed={!product}
                  className={`flex-shrink-0 flex flex-col items-center justify-center gap-1 w-[92px] h-[176px] rounded-2xl border text-[11.5px] font-bold transition-all ${
                    !product ? "border-[#ff3b3b] bg-[#e11d24]/12 text-white" : "border-white/10 bg-white/[0.03] text-muted hover:text-white"
                  }`}
                >
                  <Sparkles size={18} className={!product ? "text-[#ff6b6b]" : ""} />
                  Manual
                </button>
                {products.map((p) => {
                  const active = p.slug === productSlug;
                  return (
                    <button
                      key={p.slug}
                      data-slug={p.slug}
                      type="button"
                      onClick={() => pickProduct(p)}
                      aria-pressed={active}
                      className={`flex-shrink-0 w-[136px] rounded-2xl p-px transition-all ${
                        active ? "bg-gradient-to-br from-[#ff3b3b] to-[#3b82f6] shadow-[0_10px_24px_-10px_rgba(255,59,59,0.7)]" : "bg-white/10 hover:bg-white/20"
                      }`}
                    >
                      <span className="flex flex-col h-[174px] rounded-[15px] overflow-hidden bg-[#0a0f24]">
                        <span className="relative aspect-square overflow-hidden bg-[#0d1430]">
                          {p.image && (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={p.image} alt="" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover scale-[1.28] origin-[50%_52%]" />
                          )}
                        </span>
                        <span className="flex-1 flex flex-col items-center justify-center px-1.5 leading-tight">
                          <span className="block w-full truncate text-[12px] font-bold text-white">{p.name}</span>
                          <span className="text-[12px] font-extrabold text-[#ff4b4b]">{fmt(p.mg)} mg</span>
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </Step>
          </div>
        )}

        <Step n={products.length ? 2 : 1} title="Conteúdo do frasco" icon={<FlaskConical size={16} />}>
          <PresetPicker
            presets={VIAL_PRESETS} value={vial} custom={vialCustom} suffix="mg" cols="grid-cols-4"
            onPreset={(v) => { setVial(v); setVialCustom(""); setProductSlug(null); }}
            onCustom={(s) => { setVial(null); setVialCustom(s); setProductSlug(null); }}
          />
        </Step>

        <Step n={products.length ? 3 : 2} title="Água bacteriostática" icon={<Droplet size={16} />}>
          <PresetPicker
            presets={DILUENT_PRESETS} value={diluent} custom={diluentCustom} suffix="mL" cols="grid-cols-4"
            onPreset={(v) => { setDiluent(v); setDiluentCustom(""); }}
            onCustom={(s) => { setDiluent(null); setDiluentCustom(s); }}
          />
        </Step>

        <div className="md:col-span-2">
          <Step n={products.length ? 4 : 3} title="Seringa de insulina U-100" icon={<Syringe size={16} />}>
            <div className="grid grid-cols-3 gap-2">
              {SYRINGES.map((s, i) => {
                const active = syringeIdx === i;
                return (
                  <button
                    key={s.ml}
                    type="button"
                    onClick={() => setSyringeIdx(i)}
                    aria-pressed={active}
                    className={`rounded-xl px-2 py-2.5 text-center transition-all active:scale-[0.98] ${
                      active
                        ? "bg-gradient-to-b from-[#ff4545] to-[#c8141b] shadow-[0_6px_18px_-6px_rgba(255,59,59,0.8),inset_0_1px_0_rgba(255,255,255,0.35)]"
                        : "bg-white/[0.04] border border-white/10 hover:border-[#ff3b3b]/50"
                    }`}
                  >
                    <span className="block text-[14px] font-extrabold text-white">{fmt(s.ml, 1)} mL</span>
                    <span className={`block text-[11px] ${active ? "text-white/80" : "text-muted"}`}>{s.units} unidades</span>
                  </button>
                );
              })}
            </div>
          </Step>
        </div>

        <div className="md:col-span-2">
          <Step
            n={products.length ? 5 : 4}
            title="Dose por aplicação"
            icon={<Target size={16} />}
            aside={
              <span className="flex rounded-lg border border-white/10 bg-white/[0.04] p-0.5 text-[11px] font-bold">
                {(["mg", "mcg"] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => { setDoseUnit(u); setDose(u === "mg" ? 2.5 : 250); setDoseCustom(""); }}
                    className={`rounded-md px-2.5 py-0.5 transition-colors ${doseUnit === u ? "bg-[#e11d24] text-white" : "text-muted hover:text-white"}`}
                  >
                    {u}
                  </button>
                ))}
              </span>
            }
          >
            <PresetPicker
              presets={doseUnit === "mg" ? DOSE_PRESETS_MG : DOSE_PRESETS_MCG}
              value={dose} custom={doseCustom} suffix={doseUnit}
              cols={doseUnit === "mg" ? "grid-cols-3 sm:grid-cols-6" : "grid-cols-3 sm:grid-cols-7"}
              onPreset={(v) => { setDose(v); setDoseCustom(""); }}
              onCustom={(s) => { setDose(null); setDoseCustom(s); }}
            />
          </Step>
        </div>

        <div className="md:col-span-2">
          <Step n={products.length ? 6 : 5} title="Frequência de uso" icon={<CalendarDays size={16} />}>
            <div className="grid grid-cols-3 gap-2">
              {FREQUENCIES.map((f) => (
                <Chip key={f.id} active={freqId === f.id} onClick={() => setFreqId(f.id)}>
                  <span className="text-[12.5px]">{f.label}</span>
                </Chip>
              ))}
            </div>
          </Step>
        </div>
      </div>

      {/* Resultado */}
      <aside ref={resultRef} className="scroll-mt-28 lg:sticky lg:top-28 rounded-[28px] p-[1.5px] bg-gradient-to-br from-[#ff3b3b] via-[#1b2a66] to-[#3b82f6] shadow-[0_40px_90px_-35px_rgba(59,130,246,0.6)]">
        <div className="relative overflow-hidden rounded-[27px] bg-[#070b1c] p-5">
          <div aria-hidden className="pointer-events-none absolute -top-24 -right-16 h-56 w-56 rounded-full bg-[#3b82f6]/25 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-[#ff2a2a]/20 blur-3xl" />

          <div className="relative mb-4 flex items-center justify-between">
            <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#ff6b6b]">Resultado</span>
            <div className="flex items-center gap-2">
              <span className="rounded-md border border-white/10 bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-[#c9d2ef]">
                U-100 · {syringe.units} un
              </span>
              <button type="button" onClick={reset} aria-label="Recomeçar" title="Recomeçar" className="rounded-md p-1 text-muted transition-colors hover:bg-white/10 hover:text-white">
                <RotateCcw size={14} />
              </button>
            </div>
          </div>

          {product && (
            <div className="relative mb-3 flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] p-2 pr-3">
              {product.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={product.image} alt="" className="h-10 w-10 rounded-xl object-cover" />
              )}
              <p className="text-[13px] font-bold text-white truncate">
                {product.name} <span className="text-[#ff4b4b]">{fmt(product.mg)} mg</span>
              </p>
            </div>
          )}

          <div className="relative rounded-2xl border border-white/10 bg-gradient-to-b from-white/[0.05] to-transparent px-3 pb-1 pt-3">
            <SyringeGraphic units={result?.units ?? 0} capacity={syringe.units} />
          </div>

          <div className="relative mt-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-5 text-center">
            <p className="text-[12px] text-muted">Aspirar na seringa até a marca de</p>
            <p className="mt-1 flex items-baseline justify-center gap-2">
              <span className="text-[54px] leading-none font-black tabular-nums bg-gradient-to-b from-white to-[#9cc2ff] bg-clip-text text-transparent drop-shadow-[0_0_24px_rgba(59,130,246,0.45)]">
                {shownUnits != null ? fmt(shownUnits, 1) : "—"}
              </span>
              <span className="text-lg font-bold text-[#c9d2ef]">unidades</span>
            </p>
            <p className="mt-2 font-mono text-[11.5px] text-muted">
              volume exato: <span className="text-[#c9d2ef]">{result ? `${fmt(result.volume, 3)} mL` : "—"}</span>
            </p>
          </div>

          <div className="relative mt-3 grid grid-cols-3 gap-2">
            {[
              ["Concentração", result ? `${fmt(result.concentration)} mg/mL` : "—"],
              ["Rendimento", result ? `${result.doses} dose${result.doses === 1 ? "" : "s"}` : "—"],
              ["Duração", duration ?? "—"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-2xl border border-white/10 bg-white/[0.03] px-2 py-3 text-center">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-muted">{k}</p>
                <p className="mt-1 text-[13px] font-extrabold tabular-nums text-white leading-tight">{v}</p>
              </div>
            ))}
          </div>
          {duration && <p className="relative mt-1.5 text-center text-[11px] text-muted">Duração usando {freq.label.toLowerCase()}</p>}

          {(overCapacity || tooSmall || overVial) && (
            <div className="relative mt-3 flex gap-2 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-[12px] leading-relaxed text-amber-200">
              <TriangleAlert size={15} className="mt-0.5 flex-shrink-0 text-amber-400" />
              <span>
                {overVial
                  ? "A dose é maior que o conteúdo do frasco."
                  : overCapacity
                    ? `A dose passa da capacidade da seringa (${syringe.units} un). Use uma seringa maior ou menos água.`
                    : "Volume muito pequeno para medir com precisão. Use mais água para facilitar a leitura."}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowTable((v) => !v)}
            className="relative mt-4 flex w-full items-center justify-between border-t border-white/10 pt-3 text-[12px] font-semibold text-muted transition-colors hover:text-white"
          >
            Tabela de doses com esta diluição
            <ChevronDown size={14} className={`transition-transform ${showTable ? "rotate-180" : ""}`} />
          </button>
          {showTable && result && (
            <div className="relative mt-2 max-h-56 overflow-y-auto rounded-xl border border-white/10">
              <table className="w-full text-[12px] tabular-nums">
                <thead className="sticky top-0 bg-[#0d1430] text-muted">
                  <tr><th className="px-3 py-1.5 text-left font-semibold">Dose</th><th className="px-3 py-1.5 text-right font-semibold">Unidades</th><th className="px-3 py-1.5 text-right font-semibold">mL</th></tr>
                </thead>
                <tbody>
                  {nearby.map((r) => (
                    <tr key={r.dose} className={r.current ? "bg-[#ff3b3b]/12 text-[#ff8080] font-bold" : "text-[#c9d2ef]"}>
                      <td className="px-3 py-1.5">{fmt(r.dose)} mg</td>
                      <td className={`px-3 py-1.5 text-right ${r.units > syringe.units ? "text-white/25" : ""}`}>{fmt(r.units, 1)}</td>
                      <td className="px-3 py-1.5 text-right">{fmt(r.units / 100, 3)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <div className="relative mt-4 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={copy}
              disabled={!result}
              className="flex h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] text-[13.5px] font-bold text-white transition-colors hover:bg-white/[0.09] disabled:opacity-40"
            >
              {copied ? <Check size={15} className="text-[#4ade80]" /> : <Copy size={15} />}
              {copied ? "Copiado" : "Copiar"}
            </button>
            <a
              href={result ? `https://wa.me/?text=${encodeURIComponent(summary)}` : undefined}
              target="_blank"
              rel="noopener noreferrer"
              aria-disabled={!result}
              className={`flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#2fe076] to-[#16a34a] text-[13.5px] font-extrabold text-white shadow-[0_8px_20px_-8px_rgba(34,197,94,0.8)] transition hover:brightness-110 ${result ? "" : "pointer-events-none opacity-40"}`}
            >
              <MessageCircle size={15} /> Enviar
            </a>
          </div>
        </div>
      </aside>

      {/* Celular: resultado sempre à vista enquanto preenche */}
      <button
        type="button"
        onClick={() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
        className={`lg:hidden fixed inset-x-3 z-40 bottom-[calc(env(safe-area-inset-bottom)+12px)] rounded-2xl p-px bg-gradient-to-r from-[#ff3b3b] via-[#1b2a66] to-[#3b82f6] shadow-[0_18px_40px_-12px_rgba(0,0,0,0.8)] transition-all duration-300 ${showBar ? "translate-y-0 opacity-100" : "translate-y-[140%] opacity-0 pointer-events-none"}`}
        aria-label="Ver resultado"
      >
        <span className="flex items-center gap-3 rounded-[15px] bg-[#070b1c]/95 backdrop-blur-md px-4 py-3">
          <Syringe size={18} className="text-[#8fb4ff] flex-shrink-0" />
          <span className="flex-1 text-left">
            <span className="block text-[10.5px] font-bold uppercase tracking-[0.14em] text-muted">Aspirar até</span>
            <span className="block text-[20px] leading-none font-black tabular-nums text-white">
              {result ? fmt(result.units, 1) : "—"} <span className="text-[13px] font-bold text-[#c9d2ef]">unidades</span>
            </span>
          </span>
          <span className="flex items-center gap-1 rounded-xl bg-gradient-to-b from-[#ff4545] to-[#c8141b] px-3 py-2 text-[12.5px] font-extrabold text-white">
            Ver resultado <ChevronDown size={14} />
          </span>
        </span>
      </button>
    </div>
  );
}

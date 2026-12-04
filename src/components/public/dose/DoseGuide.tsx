"use client";

import React, { useState } from "react";
import { ChevronDown } from "lucide-react";

// Passo a passo da reconstituição, com ilustrações em SVG no padrão da loja
// (azul neon + vermelho sobre navy), e perguntas frequentes.

const R = "#ff3b3b";      // vermelho da loja
const B = "#3b82f6";      // azul da loja
const BL = "#8fb4ff";     // azul claro (líquido)
const S = "#c9d2ef";      // traço
const GLASS = "rgba(255,255,255,0.06)";

function Vial({ x, y, powder = true, liquid = 0 }: { x: number; y: number; powder?: boolean; liquid?: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x="6" y="0" width="20" height="8" rx="2" fill={R} />
      <rect x="9" y="8" width="14" height="6" fill="#64748b" />
      <rect x="0" y="14" width="32" height="46" rx="5" fill={GLASS} stroke={S} strokeWidth="1.4" />
      {liquid > 0 && <rect x="2" y={58 - liquid} width="28" height={liquid} rx="3" fill={BL} opacity=".55" />}
      {powder && <path d="M3 57 q13 -9 26 0 v1 h-26z" fill="#fff" opacity=".85" />}
      <rect x="5" y="26" width="22" height="14" rx="2" fill="#1b2a66" stroke={B} strokeWidth=".8" />
    </g>
  );
}

function Bottle({ x, y, flip = false }: { x: number; y: number; flip?: boolean }) {
  return (
    <g transform={`translate(${x} ${y}) ${flip ? "rotate(180 18 35)" : ""}`}>
      <rect x="10" y="0" width="16" height="8" rx="2" fill={B} />
      <rect x="12" y="8" width="12" height="6" fill="#64748b" />
      <rect x="0" y="14" width="36" height="56" rx="6" fill={GLASS} stroke={S} strokeWidth="1.4" />
      <rect x="4" y="34" width="28" height="34" rx="3" fill={BL} opacity=".4" />
      {!flip && <text x="18" y="29" textAnchor="middle" fontSize="7" fontWeight="800" fill={BL}>BAC</text>}
    </g>
  );
}

function SyringeShape({ x, y, angle = 0, fill = 0.4, len = 120 }: { x: number; y: number; angle?: number; fill?: number; len?: number }) {
  const body = len - 40;
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      <line x1="0" y1="0" x2="22" y2="0" stroke="#94a3b8" strokeWidth="1.5" />
      <rect x="22" y="-4" width="8" height="8" rx="1" fill={R} />
      <rect x="30" y="-7" width={body * fill} height="14" fill={BL} opacity=".7" />
      <rect x="30" y="-7" width={body} height="14" rx="2" fill="none" stroke={S} strokeWidth="1.4" />
      {Array.from({ length: 9 }).map((_, i) => (
        <line key={i} x1={36 + i * (body - 12) / 8} y1="-7" x2={36 + i * (body - 12) / 8} y2="-3" stroke={S} strokeWidth="0.8" />
      ))}
      <rect x={30 + body * fill - 2} y="-6" width="4" height="12" fill={R} />
      <rect x={30 + body * fill} y="-2" width={body * (1 - fill) + 8} height="4" fill="#3b4470" />
      <rect x={len - 2} y="-9" width="4" height="18" rx="1" fill="#3b4470" />
    </g>
  );
}

const Arrow = ({ d }: { d: string }) => (
  <path d={d} fill="none" stroke={R} strokeWidth="2" strokeLinecap="round" markerEnd="url(#tz-arrow)" />
);

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <svg viewBox="-8 -22 216 150" width="216" height="150" preserveAspectRatio="xMidYMid meet" className="block w-full h-auto max-h-full" aria-hidden>
      <defs>
        <marker id="tz-arrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 0 L10 5 L0 10 z" fill={R} />
        </marker>
      </defs>
      {children}
    </svg>
  );
}

const Illustrations = {
  kit: () => (
    <Frame>
      <Vial x={28} y={38} />
      <Bottle x={72} y={28} />
      <SyringeShape x={118} y={92} angle={-28} fill={0} len={80} />
      <rect x="128" y="34" width="34" height="24" rx="3" fill={GLASS} stroke={S} strokeWidth="1.4" />
      <text x="145" y="49" textAnchor="middle" fontSize="7" fontWeight="800" fill={S}>70%</text>
    </Frame>
  ),
  clean: () => (
    <Frame>
      <Vial x={52} y={44} />
      <Bottle x={112} y={34} />
      <ellipse cx="68" cy="34" rx="18" ry="6" fill="none" stroke={BL} strokeWidth="1.5" transform="rotate(-12 68 34)" />
      <Arrow d="M40 22 q28 -14 56 0" />
      <ellipse cx="130" cy="24" rx="16" ry="5" fill="none" stroke={BL} strokeWidth="1.5" transform="rotate(-12 130 24)" />
      <path d="M150 70 l4 4 l8 -10" fill="none" stroke="#4ade80" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </Frame>
  ),
  draw: () => (
    <Frame>
      <Bottle x={82} y={-10} flip />
      <text x="100" y="22" textAnchor="middle" fontSize="7" fontWeight="800" fill={BL}>BAC</text>
      <SyringeShape x={100} y={58} angle={90} fill={0.5} len={68} />
      <Arrow d="M140 112 v-28" />
      <text x="146" y="102" fontSize="8" fill={S}>puxe</text>
    </Frame>
  ),
  inject: () => (
    <Frame>
      <Vial x={76} y={54} powder liquid={8} />
      <SyringeShape x={86} y={66} angle={-118} fill={0.25} len={90} />
      <path d="M80 72 q-2 10 4 22" fill="none" stroke={BL} strokeWidth="2" strokeDasharray="3 3" />
      <text x="128" y="104" fontSize="8" fill={S}>pela parede,</text>
      <text x="128" y="114" fontSize="8" fill={S}>devagar</text>
    </Frame>
  ),
  mix: () => (
    <Frame>
      <Vial x={84} y={34} powder={false} liquid={40} />
      <Arrow d="M64 52 a40 22 0 0 0 72 0" />
      <Arrow d="M136 88 a40 22 0 0 1 -72 0" />
      <path d="M150 30 l18 18 M168 30 l-18 18" stroke={R} strokeWidth="2.5" strokeLinecap="round" />
      <text x="146" y="62" fontSize="7" fontWeight="700" fill={R}>não agite</text>
    </Frame>
  ),
  store: () => (
    <Frame>
      <rect x="54" y="8" width="70" height="104" rx="8" fill={GLASS} stroke={S} strokeWidth="1.4" />
      <line x1="54" y1="44" x2="124" y2="44" stroke={S} strokeWidth="1.4" />
      <rect x="114" y="20" width="4" height="16" rx="2" fill={S} />
      <rect x="114" y="54" width="4" height="22" rx="2" fill={S} />
      <Vial x={73} y={50} powder={false} liquid={40} />
      <rect x="140" y="30" width="44" height="22" rx="11" fill={B} />
      <text x="162" y="45" textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff">2–8°C</text>
    </Frame>
  ),
  dose: () => (
    <Frame>
      <SyringeShape x={20} y={60} fill={0.42} len={160} />
      <path d="M78 34 v18" stroke={R} strokeWidth="2" />
      <path d="M73 30 h10 l-5 6 z" fill={R} />
      <rect x="54" y="8" width="48" height="20" rx="10" fill={R} />
      <text x="78" y="22" textAnchor="middle" fontSize="10" fontWeight="800" fill="#fff">33 un</text>
      <text x="40" y="96" fontSize="8" fill={S}>aspire até a marca da calculadora</text>
    </Frame>
  ),
};

const STEPS: { title: string; text: string; art: keyof typeof Illustrations }[] = [
  { art: "kit", title: "Separe o material", text: "Frasco com o pó, água bacteriostática, seringas novas e álcool 70%. Trabalhe numa superfície limpa." },
  { art: "clean", title: "Higienize", text: "Lave bem as mãos. Passe álcool 70% nas tampas de borracha dos dois frascos e espere secar." },
  { art: "draw", title: "Aspire a água", text: "Com o frasco de água virado para baixo, puxe exatamente a quantidade de mL escolhida na calculadora." },
  { art: "inject", title: "Injete devagar pela parede", text: "Coloque a agulha no frasco do pó e deixe a água escorrer pela parede de vidro, sem jogar direto sobre o pó." },
  { art: "mix", title: "Misture com suavidade", text: "Gire o frasco entre os dedos até o pó dissolver por completo. Não agite. A solução deve ficar transparente." },
  { art: "store", title: "Guarde na geladeira", text: "Mantenha entre 2 e 8 °C, longe da luz. Anote no frasco a data da preparação." },
  { art: "dose", title: "Na hora de usar", text: "Limpe a tampa com álcool, aspire até a marca de unidades mostrada na calculadora e retire as bolhas de ar." },
];

const FAQ: [string, string][] = [
  ["O que é a seringa U-100?", "É a seringa de insulina padrão: cada 1 mL é dividido em 100 unidades. Uma seringa de 0,5 mL tem 50 unidades, e a de 0,3 mL tem 30."],
  ["Como a conta é feita?", "Concentração = mg do frasco ÷ mL de água. Depois, volume = dose ÷ concentração, e unidades = volume × 100."],
  ["Quanta água devo usar?", "Mais água deixa cada unidade com menos medicamento, o que facilita medir doses pequenas. Menos água concentra mais, bom para doses grandes que não caberiam na seringa."],
  ["Posso mudar a dose depois?", "Sim. A concentração do frasco não muda: basta trocar a dose aqui e ler a nova marca na seringa."],
  ["E se o frasco já vier líquido?", "Alguns frascos já vêm prontos (ex.: 60 mg/3 mL). Nesse caso, escolha o conteúdo em mg e, em água, coloque o volume total do frasco em mL."],
];

export function DoseGuide() {
  const [open, setOpen] = useState<number | null>(0);
  return (
    <>
      <section className="mt-16" id="como-preparar">
        <div className="mb-8 text-center">
          <p className="mb-2 text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#ff6b6b]">Passo a passo</p>
          <h2 className="text-[26px] font-extrabold tracking-tight text-white sm:text-[34px]">Como preparar o frasco</h2>
          <p className="mx-auto mt-2 max-w-xl text-[14px] text-[#aab4d4]">
            Siga os passos abaixo usando os valores de água e de unidades da calculadora.
          </p>
        </div>

        <ol className="grid gap-3 sm:gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((s, i) => {
            const Art = Illustrations[s.art];
            return (
              <li key={s.title} className="group rounded-[22px] p-px bg-gradient-to-br from-white/[0.12] via-white/[0.04] to-white/[0.08] hover:from-[#ff3b3b]/60 hover:to-[#3b82f6]/60 transition-colors">
                <div className="flex h-full flex-row sm:flex-col overflow-hidden rounded-[21px] bg-[#0a0f24]">
                  <div className="relative flex-shrink-0 w-[132px] sm:w-auto self-stretch sm:self-auto flex items-center sm:block sm:aspect-[216/150] bg-[radial-gradient(80%_80%_at_50%_100%,rgba(59,130,246,0.18),transparent_70%)] px-1.5 pt-7 pb-2 sm:px-3">
                    <span className="absolute left-2.5 top-2.5 sm:left-3 sm:top-3 flex h-6 w-6 sm:h-7 sm:w-7 items-center justify-center rounded-full bg-gradient-to-br from-[#ff4141] to-[#b3121a] text-[12px] font-extrabold text-white shadow-[0_0_14px_rgba(255,59,59,0.45)]">
                      {i + 1}
                    </span>
                    <Art />
                  </div>
                  <div className="flex-1 min-w-0 py-3.5 pr-4 pl-1 sm:p-4 sm:pt-3">
                    <h3 className="mb-1 text-[14.5px] font-bold text-white">{s.title}</h3>
                    <p className="text-[13px] sm:text-[13.5px] leading-relaxed text-[#aab4d4]">{s.text}</p>
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </section>

      <section className="mx-auto mt-16 max-w-3xl">
        <h2 className="mb-5 text-center text-[22px] font-extrabold tracking-tight text-white sm:text-[26px]">Perguntas frequentes</h2>
        <div className="space-y-2.5">
          {FAQ.map(([q, a], i) => {
            const isOpen = open === i;
            return (
              <div key={q} className={`rounded-2xl border transition-colors ${isOpen ? "border-[#ff3b3b]/40 bg-white/[0.04]" : "border-white/10 bg-white/[0.02]"}`}>
                <button
                  type="button"
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left text-[14.5px] font-bold text-white"
                >
                  {q}
                  <ChevronDown size={16} className={`flex-shrink-0 text-muted transition-transform ${isOpen ? "rotate-180 text-[#ff6b6b]" : ""}`} />
                </button>
                {isOpen && <p className="px-4 pb-4 -mt-1 text-[13.5px] leading-relaxed text-[#aab4d4]">{a}</p>}
              </div>
            );
          })}
        </div>
        <p className="mt-6 text-center text-[12px] text-muted">
          Ferramenta de cálculo apenas. Siga sempre a prescrição e a orientação de um profissional de saúde.
        </p>
      </section>
    </>
  );
}

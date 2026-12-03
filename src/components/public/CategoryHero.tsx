import React from "react";
import Link from "next/link";
import { ChevronRight, ShieldCheck, Zap, Truck, Syringe, FlaskConical, Sparkles, LayoutGrid } from "lucide-react";
import { routes } from "@/lib/routes";

interface CategoryHeroProps {
  title: string;
  eyebrow: string;
  icon: React.ReactNode;
  description?: string | null;
  count: number;
  countLabel: string;          // "disponíveis", "em promoção agora"…
  images?: string[];           // fotos dos produtos (pilha de miniaturas)
}

// Cabeçalho premium das páginas de categoria e de Promoções: moldura neon
// vermelho → azul (mesma do card), brilhos, grade técnica ao fundo, título
// grande em degradê, contador com miniaturas dos produtos e selos de confiança.
export function CategoryHero({ title, eyebrow, icon, description, count, countLabel, images = [] }: CategoryHeroProps) {
  const thumbs = images.filter(Boolean).slice(0, 4);

  return (
    <section className="relative rounded-[30px] p-[1.5px] bg-gradient-to-br from-[#ff3b3b]/80 via-[#1b2a66] to-[#3b82f6]/80 shadow-[0_40px_90px_-40px_rgba(59,130,246,0.55)]">
      <div className="relative overflow-hidden rounded-[29px] bg-[#0a0f24] px-5 pt-5 pb-9 sm:px-10 sm:pt-7 sm:pb-12">
        {/* Brilhos */}
        <div aria-hidden className="pointer-events-none absolute -top-32 -left-24 w-[420px] h-[420px] rounded-full bg-[#ff2a2a]/25 blur-[90px]" />
        <div aria-hidden className="pointer-events-none absolute -bottom-40 -right-24 w-[480px] h-[480px] rounded-full bg-[#3b82f6]/25 blur-[100px]" />
        {/* Grade técnica, sumindo nas bordas */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.22] [background-image:linear-gradient(rgba(143,180,255,0.18)_1px,transparent_1px),linear-gradient(90deg,rgba(143,180,255,0.18)_1px,transparent_1px)] [background-size:34px_34px] [mask-image:radial-gradient(ellipse_at_center,black_20%,transparent_75%)]"
        />
        {/* Linha de luz no topo */}
        <div aria-hidden className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-2/3 h-px bg-gradient-to-r from-transparent via-white/50 to-transparent" />

        {/* Breadcrumb */}
        <nav className="relative flex justify-center sm:justify-start">
          <span className="inline-flex items-center gap-1.5 h-8 px-3.5 rounded-full bg-white/[0.04] border border-white/10 backdrop-blur-md text-[12px]">
            <Link href={routes.home} className="text-muted hover:text-white transition-colors">Início</Link>
            <ChevronRight size={12} className="text-muted/60" />
            <span className="text-white font-semibold">{title}</span>
          </span>
        </nav>

        <div className="relative mt-8 sm:mt-6 flex flex-col items-center text-center">
          {/* Selo */}
          <span className="inline-flex items-center gap-2 h-8 pl-1.5 pr-3.5 rounded-full bg-gradient-to-r from-[#e11d24]/25 to-[#3b82f6]/20 border border-white/15 text-[10.5px] sm:text-[11px] font-bold uppercase tracking-[0.18em] text-white/90">
            <span className="flex items-center justify-center w-5 h-5 rounded-full bg-gradient-to-br from-[#ff4141] to-[#b3121a] text-white shadow-[0_0_12px_rgba(255,59,59,0.6)]">
              {icon}
            </span>
            {eyebrow}
          </span>

          {/* Título */}
          <h1 className="mt-4 text-[40px] leading-[1.02] sm:text-6xl lg:text-7xl font-extrabold tracking-tight bg-gradient-to-b from-white via-white to-[#9fb0e0] bg-clip-text text-transparent drop-shadow-[0_6px_30px_rgba(59,130,246,0.35)]">
            {title}
          </h1>
          <span aria-hidden className="mt-4 block h-[3px] w-20 rounded-full bg-gradient-to-r from-[#ff3b3b] via-white/80 to-[#3b82f6] shadow-[0_0_14px_rgba(255,59,59,0.6)]" />

          {description && (
            <p className="mt-5 max-w-2xl text-[14.5px] sm:text-[15.5px] text-[#aab4d4] leading-relaxed">{description}</p>
          )}

          {/* Contador com miniaturas */}
          <div className="mt-6 inline-flex max-w-full items-center gap-3 h-12 pl-2 pr-4 sm:pr-5 rounded-full bg-white/[0.04] border border-white/10 backdrop-blur-md">
            {thumbs.length > 0 && (
              <span className="flex flex-shrink-0 -space-x-2.5">
                {thumbs.map((src, i) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={i}
                    src={src}
                    alt=""
                    className="w-8 h-8 rounded-full object-cover ring-2 ring-[#0a0f24] bg-[#0d1430]"
                    loading="lazy"
                  />
                ))}
              </span>
            )}
            <span className="text-[13px] sm:text-[13.5px] text-[#c9d2ef] whitespace-nowrap">
              <b className="text-white font-extrabold tabular-nums">{count}</b>{" "}
              produto{count !== 1 ? "s" : ""} {countLabel}
            </span>
          </div>

          {/* Selos de confiança */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[11.5px] sm:text-[12.5px] text-muted">
            <span className="inline-flex items-center gap-1.5"><ShieldCheck size={14} className="text-[#4ade80]" /> Produtos originais</span>
            <span className="inline-flex items-center gap-1.5"><Zap size={14} className="text-[#ffb020]" /> Pix aprovado na hora</span>
            <span className="inline-flex items-center gap-1.5"><Truck size={14} className="text-[#8fb4ff]" /> Envio discreto e rastreado</span>
          </div>
        </div>
      </div>
    </section>
  );
}

// Selo + ícone por categoria (pelo slug) — usado no cabeçalho.
export function categoryEyebrow(slug: string): { eyebrow: string; icon: React.ReactNode } {
  const s = slug.toLowerCase();
  if (/tirz|reta|sema|glp/.test(s)) return { eyebrow: "Linha GLP-1", icon: <Syringe size={11} strokeWidth={2.5} /> };
  if (/pept/.test(s)) return { eyebrow: "Alta pureza", icon: <FlaskConical size={11} strokeWidth={2.5} /> };
  if (/estet|toxin|botox|preench/.test(s)) return { eyebrow: "Linha estética", icon: <Sparkles size={11} strokeWidth={2.5} /> };
  return { eyebrow: "Categoria", icon: <LayoutGrid size={11} strokeWidth={2.5} /> };
}

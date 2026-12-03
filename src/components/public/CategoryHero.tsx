import React from "react";
import Link from "next/link";
import { ChevronRight, Syringe, FlaskConical, Sparkles, LayoutGrid } from "lucide-react";
import { routes } from "@/lib/routes";

interface CategoryHeroProps {
  title: string;
  eyebrow?: string;
  icon: React.ReactNode;
  description?: string | null;
  count: number;
  countLabel: string;          // "disponíveis", "em promoção agora"…
  images?: string[];           // fotos dos produtos (pilha de miniaturas)
}

// Cabeçalho das páginas de categoria e de Promoções — uma faixa fina (o
// mínimo possível pra não atrapalhar os produtos): moldura neon vermelho →
// azul, ícone, nome, contador e o caminho Início › Categoria à direita.
export function CategoryHero({ title, icon, count, countLabel }: CategoryHeroProps) {
  return (
    <section className="rounded-2xl p-px bg-gradient-to-r from-[#ff3b3b]/70 via-[#1b2a66] to-[#3b82f6]/70">
      <div className="relative overflow-hidden flex items-center gap-3 rounded-[15px] bg-[#0a0f24] px-3.5 py-2.5 sm:px-4 sm:py-3">
        <div aria-hidden className="pointer-events-none absolute -left-10 top-1/2 -translate-y-1/2 w-40 h-24 rounded-full bg-[#ff2a2a]/20 blur-2xl" />
        <span className="relative flex-shrink-0 flex items-center justify-center w-8 h-8 rounded-xl bg-gradient-to-br from-[#ff4141] to-[#b3121a] text-white shadow-[0_0_14px_rgba(255,59,59,0.5)]">
          {icon}
        </span>
        <div className="relative min-w-0 flex items-baseline gap-2.5 flex-wrap">
          <h1 className="text-[18px] sm:text-[22px] font-extrabold tracking-tight text-white leading-none">{title}</h1>
          <span className="text-[12px] sm:text-[13px] text-muted whitespace-nowrap">
            <b className="text-white/90 tabular-nums">{count}</b> produto{count !== 1 ? "s" : ""} {countLabel}
          </span>
        </div>
        <nav className="relative ml-auto hidden sm:flex items-center gap-1.5 text-[12px] text-muted">
          <Link href={routes.home} className="hover:text-white transition-colors">Início</Link>
          <ChevronRight size={12} className="text-muted/60" />
          <span className="text-white/80 font-medium">{title}</span>
        </nav>
      </div>
    </section>
  );
}

// Selo + ícone por categoria (pelo slug) — usado no cabeçalho.
export function categoryEyebrow(slug: string): { eyebrow: string; icon: React.ReactNode } {
  const s = slug.toLowerCase();
  if (/tirz|reta|sema|glp/.test(s)) return { eyebrow: "Linha GLP-1", icon: <Syringe size={15} strokeWidth={2.25} /> };
  if (/pept/.test(s)) return { eyebrow: "Alta pureza", icon: <FlaskConical size={15} strokeWidth={2.25} /> };
  if (/estet|toxin|botox|preench/.test(s)) return { eyebrow: "Linha estética", icon: <Sparkles size={15} strokeWidth={2.25} /> };
  return { eyebrow: "Categoria", icon: <LayoutGrid size={15} strokeWidth={2.25} /> };
}

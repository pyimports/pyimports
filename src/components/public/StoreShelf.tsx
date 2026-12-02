"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Sparkles, PackageSearch } from "lucide-react";
import { ProductCard } from "@/components/public/ProductCard";
import type { Category, Product } from "@/types";

interface StoreShelfProps {
  eyebrow: string;
  title: string;
  products: Product[];
  // Lista completa usada pelas abas de categoria (na home, "Todos" mostra os
  // destaques e cada categoria mostra todos os produtos dela).
  allProducts?: Product[];
  categories: Category[];
  viewAllHref?: string;
  // h1 na página "Todos os produtos"; h2 na home
  as?: "h1" | "h2";
  // Abas de categoria que filtram a grade.
  showTabs?: boolean;
}

const ALL = "__all";

// Vitrine compacta: selo + título com barra vermelha à esquerda, "Ver todos"
// na mesma linha, e abas de categoria (com contagem) que filtram a grade na
// hora — sem o título gigante centralizado de antes.
export function StoreShelf({ eyebrow, title, products, allProducts, categories, viewAllHref, as = "h2", showTabs = true }: StoreShelfProps) {
  const [active, setActive] = useState(ALL);

  // Todas as categorias do menu, na mesma ordem (as sem produto mostram 0
  // e, ao tocar, "Em breve").
  const pool = allProducts ?? products;
  const tabs = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of pool) counts.set(p.category_id, (counts.get(p.category_id) ?? 0) + 1);
    return categories.map((c) => ({ id: c.id, label: c.name, count: counts.get(c.id) ?? 0 }));
  }, [pool, categories]);

  const visible = active === ALL ? products : pool.filter((p) => p.category_id === active);
  const Heading = as;

  return (
    <section>
      {/* Cabeçalho */}
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#ff5a5a]">
            <Sparkles size={13} /> {eyebrow}
          </span>
          <div className="mt-1.5 flex items-center gap-2.5 sm:gap-3">
            <span className="w-1 sm:w-1.5 h-6 sm:h-8 rounded-full bg-gradient-to-b from-[#ff3b3b] to-[#3b82f6] flex-shrink-0" aria-hidden />
            <Heading className="text-[19px] sm:text-3xl font-extrabold tracking-tight text-dark-text leading-tight">
              {title}
            </Heading>
          </div>
        </div>
        {viewAllHref && (
          <Link
            href={viewAllHref}
            className="group flex-shrink-0 inline-flex items-center gap-1 sm:gap-1.5 h-9 sm:h-10 px-3 sm:px-4 rounded-full border border-dark-border bg-dark-surface text-[12px] sm:text-[13px] font-semibold text-dark-text hover:border-[#ff3b3b]/60 hover:text-white transition-colors"
          >
            Ver todos <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
          </Link>
        )}
      </div>

      {/* Abas de categoria */}
      {showTabs && tabs.length > 0 && (
        <div className="mt-4 -mx-4 px-4 sm:mx-0 sm:px-0 flex gap-1.5 overflow-x-auto scrollbar-hide" role="tablist" aria-label="Filtrar por categoria">
          {[{ id: ALL, label: "Todos", count: products.length }, ...tabs].map((t) => {
            const on = active === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setActive(t.id)}
                className={[
                  "flex-shrink-0 inline-flex items-center gap-1.5 h-8 pl-3 pr-1.5 rounded-full text-[12px] font-semibold border transition-all",
                  on
                    ? "bg-gradient-to-r from-[#e11d24] to-[#b3121a] border-transparent text-white shadow-[0_6px_16px_-8px_rgba(255,42,42,0.9)]"
                    : "bg-dark-surface border-dark-border text-dark-text/80 hover:border-[#ff3b3b]/50 hover:text-white",
                ].join(" ")}
              >
                {t.label}
                <span className={`min-w-[20px] h-5 px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums ${on ? "bg-white/20 text-white" : "bg-dark-alt text-muted"}`}>
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Grade */}
      <div className="mt-6">
        {visible.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-16 text-center">
            <PackageSearch size={36} className="text-muted" />
            <p className="text-sm font-semibold text-dark-text">{active === ALL ? "Sem produtos disponíveis" : "Em breve"}</p>
            <p className="text-xs text-muted">Novos produtos serão adicionados em breve.</p>
          </div>
        ) : (
          <div key={active} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6 animate-fade-in">
            {visible.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import React from "react";
import { ChevronRight, AlertTriangle, FileText, ListChecks, Sparkles } from "lucide-react";
import { ProductPdpClient } from "@/components/public/ProductPdpClient";
import { ProductCard } from "@/components/public/ProductCard";
import { Container } from "@/components/common/SectionHeader";
import { getProductBySlug as dbGetProductBySlug, getRelatedProducts as dbGetRelatedProducts } from "@/lib/db/products";
import { getProductBySlug as mockGetProductBySlug, getRelatedProducts as mockGetRelatedProducts } from "@/data/mock-products";
import { routes } from "@/lib/routes";
import type { Product } from "@/types";
import { ogMetadata } from "@/lib/og";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    const p = await dbGetProductBySlug(slug);
    if (!p) return { title: "Produto" };
    const description = p.short_description?.trim() || "Entrega discreta para todo o Brasil. Pague no Pix ou em até 12x no cartão.";
    return {
      title: p.name,
      description,
      ...ogMetadata({ title: `${p.name} | China Imports Tz`, description, path: `/produtos/${slug}`, image: { kind: "product", slug } }),
    };
  } catch {
    const p = mockGetProductBySlug(slug);
    return { title: p?.name ?? "Produto" };
  }
}

export default async function ProdutoPage({ params }: Props) {
  const { slug } = await params;

  // Busca produto com fallback para mock
  let product: Product | null = null;
  try {
    product = await dbGetProductBySlug(slug);
  } catch {
    product = mockGetProductBySlug(slug) ?? null;
  }

  if (!product) notFound();

  // Busca relacionados com fallback para mock (independente da busca de produto)
  let related: Product[] = [];
  try {
    related = await dbGetRelatedProducts(product.id, product.category_id);
  } catch {
    related = mockGetRelatedProducts(product.id, product.category_id);
  }

  const specs = product.specifications ?? [];
  const hasDesc = !!product.description?.trim();

  return (
    <div className="relative pt-6 pb-16 sm:pt-10 overflow-hidden">
      {/* Brilhos de fundo da página */}
      <div aria-hidden className="pointer-events-none absolute -top-40 -left-40 w-[620px] h-[620px] rounded-full bg-[#e11d24]/[0.07] blur-3xl" />
      <div aria-hidden className="pointer-events-none absolute top-40 -right-40 w-[620px] h-[620px] rounded-full bg-[#3b82f6]/[0.08] blur-3xl" />
      <Container>

        {/* Breadcrumb */}
        <nav className="relative flex items-center gap-1.5 text-[12px] text-muted mb-6 sm:mb-10 flex-wrap">
          <Link href={routes.home} className="hover:text-white transition-colors">Início</Link>
          {product.category && (
            <>
              <ChevronRight size={12} className="text-muted/50" />
              <Link href={routes.categoria(product.category.slug)} className="hover:text-white transition-colors">
                {product.category.name}
              </Link>
            </>
          )}
          <ChevronRight size={12} className="text-muted/50" />
          <span className="text-dark-text/80 font-medium truncate max-w-[200px]">{product.name}</span>
        </nav>

        <div className="relative">
          <ProductPdpClient product={product} />
        </div>

        {/* Descrição + especificações */}
        {(hasDesc || specs.length > 0 || product.warnings) && (
          <section className="relative grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] gap-4 lg:gap-6 mb-16 lg:mb-24">
            {hasDesc && (
              <div className="relative rounded-[26px] border border-white/[0.07] bg-gradient-to-br from-[#0f1733] to-[#0a0f24] p-6 sm:p-8 overflow-hidden">
                <div aria-hidden className="absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-[#ff3b3b]/60 to-transparent" />
                <SectionTitle icon={<FileText size={16} />} eyebrow="Sobre o produto" title="Descrição" />
                <p className="mt-5 text-[15px] text-[#b3bddc] leading-[1.75] whitespace-pre-line">{product.description}</p>
              </div>
            )}

            {(specs.length > 0 || product.warnings) && (
              <div className="relative rounded-[26px] border border-white/[0.07] bg-gradient-to-br from-[#0f1733] to-[#0a0f24] p-6 sm:p-8 overflow-hidden">
                <div aria-hidden className="absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-[#3b82f6]/70 to-transparent" />
                {specs.length > 0 && (
                  <>
                    <SectionTitle icon={<ListChecks size={16} />} eyebrow="Ficha técnica" title="Especificações" />
                    <dl className="mt-5 grid grid-cols-2 gap-2 sm:gap-2.5">
                      {specs.map((spec, i) => (
                        <div key={i} className="rounded-2xl border border-white/[0.06] bg-white/[0.025] px-3 py-2.5 sm:px-4 sm:py-3">
                          <dt className="text-[10px] font-bold uppercase tracking-[0.16em] text-muted">{spec.label}</dt>
                          <dd className="mt-1 text-[13px] sm:text-[14px] font-semibold text-white leading-snug">{spec.value}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                )}
                {product.warnings && (
                  <div className={["flex items-start gap-3 p-4 rounded-2xl bg-[#f59e0b]/[0.07] border border-[#f59e0b]/25", specs.length > 0 ? "mt-5" : ""].join(" ")}>
                    <AlertTriangle size={16} className="text-warning flex-shrink-0 mt-0.5" />
                    <p className="text-[13px] text-warning/90 leading-relaxed whitespace-pre-line">{product.warnings}</p>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* Relacionados */}
        {related.length > 0 && (
          <section className="relative">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.16em] text-[#ff5a5a]">
              <Sparkles size={13} /> Continue explorando
            </span>
            <div className="mt-1.5 mb-6 flex items-center gap-2.5 sm:gap-3">
              <span className="w-1 sm:w-1.5 h-6 sm:h-8 rounded-full bg-gradient-to-b from-[#ff3b3b] to-[#3b82f6]" aria-hidden />
              <h2 className="text-[19px] sm:text-3xl font-extrabold tracking-tight text-dark-text">Você também pode gostar</h2>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

      </Container>
    </div>
  );
}

function SectionTitle({ icon, eyebrow, title }: { icon: React.ReactNode; eyebrow: string; title: string }) {
  return (
    <div className="flex items-center gap-3">
      <span className="w-10 h-10 rounded-xl bg-[#e11d24]/12 border border-[#ff3b3b]/25 flex items-center justify-center text-[#ff5a5a]">{icon}</span>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted">{eyebrow}</p>
        <h2 className="text-lg font-extrabold text-white tracking-tight leading-tight">{title}</h2>
      </div>
    </div>
  );
}

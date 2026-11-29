import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ProductCard } from "@/components/public/ProductCard";
import { Container } from "@/components/common/SectionHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { getPromotionalProducts } from "@/lib/db/products";
import { hasLiveDiscount } from "@/lib/pricing";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Promoções" };

// Nunca cacheia — a lista precisa respeitar o prazo das promoções (um
// produto some daqui sozinho assim que o Fim configurado passa).
export const revalidate = 0;

// Categoria virtual PROMOÇÕES (igual Loja Ocampos): todo produto, de
// qualquer categoria, com desconto de verdade no ar agora — toggle ligado,
// dentro do prazo e preço promocional menor que o Preço Pix.
export default async function PromocoesPage() {
  const candidates = await getPromotionalProducts();
  const products = candidates.filter((p) => hasLiveDiscount(p));

  return (
    <div className="py-16">
      <Container>

        {/* Breadcrumb */}
        <nav className="flex items-center gap-1.5 text-xs text-muted mb-10 flex-wrap">
          <Link href={routes.home} className="hover:text-accent transition-colors">Início</Link>
          <ChevronRight size={12} className="text-muted/50" />
          <span className="text-dark-text/80 font-medium">Promoções</span>
        </nav>

        <div className="mb-4 text-center">
          <h1 className="text-3xl md:text-5xl font-bold text-dark-text mb-2 tracking-tight">Promoções</h1>
          <p className="text-sm text-muted/70">
            {products.length} produto{products.length !== 1 ? "s" : ""} em promoção agora
          </p>
        </div>

        <div className="divider-gold my-10" />

        {products.length === 0 ? (
          <EmptyState
            title="Sem promoções no momento"
            description="Volte em breve — novas promoções aparecem aqui automaticamente."
          />
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-6">
            {products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

      </Container>
    </div>
  );
}

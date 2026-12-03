import type { Metadata } from "next";
import { BadgePercent } from "lucide-react";
import { CategoryHero } from "@/components/public/CategoryHero";
import { ProductCard } from "@/components/public/ProductCard";
import { Container } from "@/components/common/SectionHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { getPromotionalProducts } from "@/lib/db/products";
import { hasLiveDiscount } from "@/lib/pricing";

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
    <div className="pt-6 pb-16 sm:pt-10">
      <Container>

        <CategoryHero
          title="Promoções"
          eyebrow="Ofertas por tempo limitado"
          icon={<BadgePercent size={12} strokeWidth={2.5} />}
          description="Descontos reais, por tempo limitado. Quando o cronômetro zera, o preço volta ao normal."
          count={products.length}
          countLabel="em promoção agora"
          images={products.map((p) => p.media?.find((m) => m.is_main && m.type === "image")?.url ?? "")}
        />

        <div className="h-10 sm:h-14" />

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

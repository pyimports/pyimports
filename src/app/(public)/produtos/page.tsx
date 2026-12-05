import type { Metadata } from "next";
import { ogMetadata } from "@/lib/og";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { StoreShelf } from "@/components/public/StoreShelf";
import { Container } from "@/components/common/SectionHeader";
import { getTopLevelCategories as dbGetTopLevelCategories } from "@/lib/db/categories";
import { getProductsByCategoryIds as dbGetProductsByCategoryIds } from "@/lib/db/products";
import { mockCategories } from "@/data/mock-categories";
import { getProductsByCategoryIds as mockGetProductsByCategoryIds } from "@/data/mock-products";
import { routes } from "@/lib/routes";
import type { Category, Product } from "@/types";

export const metadata: Metadata = {
  title: "Todos os produtos",
  ...ogMetadata({ title: "Todos os produtos | China Imports Tz", description: "Medicamentos e peptídeos importados com entrega discreta para todo o Brasil.", path: "/produtos", image: { kind: "page", page: "produtos" } }),
};

// Catálogo completo, separado por categoria. A home mostra só os destaques
// e o "Ver todos" traz pra cá.
export default async function TodosProdutosPage() {
  let categories: Category[];
  try {
    categories = await dbGetTopLevelCategories();
  } catch {
    categories = mockCategories.filter((c) => c.is_active && !c.parent_id);
  }

  let products: Product[];
  try {
    products = await dbGetProductsByCategoryIds(categories.map((c) => c.id));
  } catch {
    products = mockGetProductsByCategoryIds(categories.map((c) => c.id));
  }


  return (
    <div className="pt-8 pb-16">
      <Container>
        <nav className="flex items-center gap-1.5 text-xs text-muted mb-8 flex-wrap">
          <Link href={routes.home} className="hover:text-accent transition-colors">Início</Link>
          <ChevronRight size={12} className="text-muted/50" />
          <span className="text-dark-text/80 font-medium">Todos os produtos</span>
        </nav>

        <StoreShelf as="h1" eyebrow={`${products.length} produto${products.length !== 1 ? "s" : ""}`} title="Todos os produtos" products={products} categories={categories} />
      </Container>
    </div>
  );
}

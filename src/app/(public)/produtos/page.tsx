import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { ProductCard } from "@/components/public/ProductCard";
import { EmptyState } from "@/components/common/EmptyState";
import { Container } from "@/components/common/SectionHeader";
import { getTopLevelCategories as dbGetTopLevelCategories } from "@/lib/db/categories";
import { getProductsByCategoryIds as dbGetProductsByCategoryIds } from "@/lib/db/products";
import { mockCategories } from "@/data/mock-categories";
import { getProductsByCategoryIds as mockGetProductsByCategoryIds } from "@/data/mock-products";
import { routes } from "@/lib/routes";
import type { Category, Product } from "@/types";

export const metadata: Metadata = { title: "Todos os produtos" };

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

  const sections = categories
    .map((cat) => ({ category: cat, products: products.filter((p) => p.category_id === cat.id) }))
    .filter((s) => s.products.length > 0);

  return (
    <div className="pt-8 pb-16">
      <Container>
        <nav className="flex items-center gap-1.5 text-xs text-muted mb-8 flex-wrap">
          <Link href={routes.home} className="hover:text-accent transition-colors">Início</Link>
          <ChevronRight size={12} className="text-muted/50" />
          <span className="text-dark-text/80 font-medium">Todos os produtos</span>
        </nav>

        <div className="mb-4 text-center">
          <h1 className="text-3xl md:text-5xl font-extrabold uppercase text-dark-text mb-2 tracking-wide">Todos os produtos</h1>
          <p className="text-sm text-muted/70">
            {products.length} produto{products.length !== 1 ? "s" : ""} disponíve{products.length !== 1 ? "is" : "l"}
          </p>
        </div>

        <div className="divider-gold my-6" />

        {sections.length === 0 ? (
          <EmptyState title="Sem produtos disponíveis" description="Novos produtos serão adicionados em breve." />
        ) : (
          <div className="space-y-14">
            {sections.map(({ category, products: catProducts }) => (
              <section key={category.id}>
                <h2 className="text-xl md:text-2xl font-bold text-dark-text tracking-tight mb-6">{category.name}</h2>
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
                  {catProducts.map((product) => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </Container>
    </div>
  );
}

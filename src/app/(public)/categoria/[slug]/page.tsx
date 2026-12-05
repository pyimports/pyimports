import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CategoryHero, categoryEyebrow } from "@/components/public/CategoryHero";
import { ProductShowcase } from "@/components/public/ProductShowcase";
import { Container } from "@/components/common/SectionHeader";
import {
  getCategoryBySlug as dbGetCategoryBySlug,
  getChildCategories as dbGetChildCategories,
} from "@/lib/db/categories";
import { getProductsByCategoryIds as dbGetProductsByCategoryIds } from "@/lib/db/products";
import { getCategoryBySlug as mockGetCategoryBySlug } from "@/data/mock-categories";
import { getProductsByCategoryIds as mockGetProductsByCategoryIds } from "@/data/mock-products";
import { routes } from "@/lib/routes";
import type { Category, Product } from "@/types";
import { ogMetadata } from "@/lib/og";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    const cat = await dbGetCategoryBySlug(slug);
    if (!cat) return { title: "Categoria" };
    const description = cat.short_description?.trim() || `${cat.name} com entrega discreta para todo o Brasil. Pix ou até 12x no cartão.`;
    return {
      title: cat.name,
      description,
      ...ogMetadata({ title: `${cat.name} | China Imports Tz`, description, path: `/categoria/${slug}`, image: { kind: "category", slug } }),
    };
  } catch {
    const cat = mockGetCategoryBySlug(slug);
    return { title: cat?.name ?? "Categoria" };
  }
}

export default async function CategoriaPage({ params }: Props) {
  const { slug } = await params;

  // Busca categoria com fallback para mock
  let category: Category | null = null;
  try {
    category = await dbGetCategoryBySlug(slug);
  } catch {
    category = mockGetCategoryBySlug(slug) ?? null;
  }

  if (!category) notFound();

  // Busca subcategorias (categorias-filhas) — só existem no banco real, não no mock
  let children: Category[] = [];
  try {
    children = await dbGetChildCategories(category.id);
  } catch {
    children = [];
  }

  // Exatamente 1 subcategoria ativa: pula a seleção e vai direto pros produtos dela
  if (children.length === 1) {
    redirect(routes.categoria(children[0].slug));
  }

  // Categoria-pai com 2+ subcategorias: produtos de todas elas, com filtro em
  // pílula (TODOS + cada subcategoria). Categoria-folha (sem filhas): produtos
  // dela mesma, sem filtro.
  const categoryIds = children.length > 1 ? children.map((c) => c.id) : [category.id];

  let products: Product[] = [];
  try {
    products = await dbGetProductsByCategoryIds(categoryIds);
  } catch {
    products = mockGetProductsByCategoryIds(categoryIds);
  }

  return (
    <div className="pt-4 pb-16 sm:pt-6">
      <Container>

        <CategoryHero
          title={category.name}
          {...categoryEyebrow(category.slug)}
          description={category.full_description ?? category.short_description}
          count={products.length}
          countLabel={products.length !== 1 ? "disponíveis" : "disponível"}
          images={products.map((p) => p.media?.find((m) => m.is_main && m.type === "image")?.url ?? "")}
        />

        <div className="h-5 sm:h-7" />

        <ProductShowcase products={products} filterCategories={children.length > 1 ? children : []} />

      </Container>
    </div>
  );
}

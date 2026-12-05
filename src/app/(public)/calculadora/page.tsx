import type { Metadata } from "next";
import { ogMetadata } from "@/lib/og";
import { Calculator } from "lucide-react";
import { Container } from "@/components/common/SectionHeader";
import { CategoryHero } from "@/components/public/CategoryHero";
import { DoseCalculator, type CalcProduct } from "@/components/public/dose/DoseCalculator";
import { DoseGuide } from "@/components/public/dose/DoseGuide";
import { getTopLevelCategories } from "@/lib/db/categories";
import { getProductsByCategoryIds } from "@/lib/db/products";

export const metadata: Metadata = {
  title: "Calculadora de Dosagem",
  description: "Converta a dose em mg no volume e nas unidades exatas da seringa de insulina U-100.",
  ...ogMetadata({ title: "Calculadora de dosagem | China Imports Tz", description: "Descubra quantas unidades aspirar na seringa de insulina U-100 em segundos.", path: "/calculadora", image: { kind: "page", page: "calculadora" } }),
};

export const revalidate = 300;

// "Tirzepatida 60 mg" → { name: "Tirzepatida", mg: 60 }. Só frascos em mg
// (toxinas em U/UI e kits sem dose no nome ficam de fora).
function parseMg(fullName: string): { name: string; mg: number } | null {
  const m = fullName.match(/^(.*?)[\s-]*(\d+(?:[.,]\d+)?)\s?mg\s*$/i);
  if (!m || !m[1].trim()) return null;
  const mg = parseFloat(m[2].replace(",", "."));
  return mg > 0 ? { name: m[1].trim(), mg } : null;
}

export default async function CalculadoraPage({ searchParams }: { searchParams: Promise<{ produto?: string }> }) {
  const { produto } = await searchParams;

  let products: CalcProduct[] = [];
  try {
    const cats = await getTopLevelCategories();
    const all = await getProductsByCategoryIds(cats.map((c) => c.id));
    const seen = new Set<string>();
    for (const p of all) {
      const parsed = parseMg(p.name);
      if (!parsed || seen.has(p.slug)) continue;
      seen.add(p.slug);
      products.push({
        slug: p.slug,
        name: parsed.name,
        mg: parsed.mg,
        image: p.media?.find((m) => m.is_main && m.type === "image")?.url ?? null,
      });
    }
    products.sort((a, b) => a.name.localeCompare(b.name, "pt-BR") || a.mg - b.mg);
  } catch {
    products = [];
  }

  return (
    <div className="pt-4 pb-16 sm:pt-6">
      <Container>
        <CategoryHero
          title="Calculadora de Dosagem"
          icon={<Calculator size={15} strokeWidth={2.25} />}
          count={products.length}
          countLabel="prontos para calcular"
        />
        <p className="mt-4 mb-6 text-[14px] text-[#aab4d4] max-w-2xl">
          Escolha o produto, a água e a dose: a calculadora mostra exatamente até onde puxar na seringa de insulina U-100.
        </p>

        <DoseCalculator products={products} initialSlug={produto} />
        <DoseGuide />
      </Container>
    </div>
  );
}

import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { CartDrawer } from "@/components/public/CartDrawer";
import { CartSettingsSync } from "@/components/public/CartSettingsSync";
import { MaintenanceScreen } from "@/components/public/MaintenanceScreen";
import { ProductCard } from "@/components/public/ProductCard";
import { HeroBannerCarousel } from "@/components/public/HeroBannerCarousel";
import { EmptyState } from "@/components/common/EmptyState";
import { Container } from "@/components/common/SectionHeader";
import { getTopLevelCategories as dbGetTopLevelCategories } from "@/lib/db/categories";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { getFeaturedProducts, getProductsByCategoryIds as dbGetProductsByCategoryIds } from "@/lib/db/products";
import { routes } from "@/lib/routes";
import { getActiveAnnouncements } from "@/lib/db/announcements";
import { getActiveBanners } from "@/lib/db/banners";
import { BANNER_SPEED_MS, getBannerCarouselSettings, getPublicStoreSettings, isMaintenanceModeActive } from "@/lib/db/settings";
import { generateStoreWhatsAppLink } from "@/lib/whatsapp";
import { mockCategories } from "@/data/mock-categories";
import { getProductsByCategoryIds as mockGetProductsByCategoryIds } from "@/data/mock-products";
import type { Category, Product, Announcement, HomeBanner } from "@/types";

export default async function HomePage() {
  const settings = await getPublicStoreSettings();

  if (await isMaintenanceModeActive()) {
    return (
      <MaintenanceScreen
        whatsappLink={generateStoreWhatsAppLink(settings.whatsapp_number, settings.whatsapp_default_message)}
      />
    );
  }

  let categories: Category[];
  try {
    categories = await dbGetTopLevelCategories();
  } catch {
    categories = mockCategories.filter((c) => c.is_active && !c.parent_id);
  }

  // Home mostra só os DESTAQUES (marcados com a estrela em Admin → Produtos).
  // Enquanto nenhum estiver marcado, mostra os 8 primeiros do catálogo pra
  // home não ficar vazia.
  let products: Product[];
  try {
    products = await getFeaturedProducts();
    if (products.length === 0) {
      products = (await dbGetProductsByCategoryIds(categories.map((c) => c.id))).slice(0, 8);
    }
  } catch {
    products = mockGetProductsByCategoryIds(categories.map((c) => c.id)).slice(0, 8);
  }

  let announcements: Announcement[] = [];
  try {
    announcements = await getActiveAnnouncements();
  } catch {
    announcements = [];
  }

  const carousel = await getBannerCarouselSettings();

  let banners: HomeBanner[] = [];
  try {
    banners = await getActiveBanners();
  } catch {
    banners = [];
  }


  return (
    <>
      <PublicNavbar
        categories={categories}
        announcements={announcements}
        whatsappNumber={settings.whatsapp_number}
        whatsappMessage={settings.whatsapp_default_message}
      />
      <main className="pt-[106px] md:pt-[84px]">
        {/* Banner fora do Container: ocupa a largura toda da tela */}
        {banners.length > 0 && (
          <div className="mt-4 sm:mt-6">
            <HeroBannerCarousel
              banners={banners}
              autoplay={carousel.autoplay}
              intervalSeconds={carousel.intervalSeconds}
              transition={carousel.transition}
              transitionMs={BANNER_SPEED_MS[carousel.speed]}
            />
          </div>
        )}
        <div className="pt-8 pb-16">
          <Container>

            <div className="flex flex-col items-center text-center mb-8">
              <span className="inline-flex items-center px-4 py-1 rounded-full border border-accent/40 bg-accent/10 text-[11px] font-bold uppercase tracking-[0.2em] text-accent">
                Destaques
              </span>
              <h1 className="mt-4 text-3xl md:text-4xl font-extrabold text-dark-text tracking-tight">Produtos em destaque</h1>
              <p className="mt-2 text-sm text-muted">Selecionados pela nossa equipe para você</p>
              <Link
                href={routes.produtos}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-dark-text/80 hover:text-accent transition-colors"
              >
                Ver todos <ArrowRight size={15} />
              </Link>
            </div>

            {products.length === 0 ? (
              <EmptyState
                title="Sem produtos disponíveis"
                description="Novos produtos serão adicionados em breve."
              />
            ) : (
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 lg:gap-6">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
            )}

            <div className="mt-12 flex justify-center">
              <Link
                href={routes.produtos}
                className="inline-flex items-center gap-2 px-7 py-3 rounded-full bg-accent text-white text-sm font-bold hover:brightness-110 transition"
              >
                Ver todos os produtos <ArrowRight size={16} />
              </Link>
            </div>
          </Container>
        </div>
      </main>
      <PublicFooter categories={categories} whatsappNumber={settings.whatsapp_number} />
      <WhatsAppButton phone={settings.whatsapp_number} message={settings.whatsapp_default_message} team={settings.whatsapp_team} groups={settings.whatsapp_groups} />
      <CartDrawer />
      <CartSettingsSync insurancePercentage={settings.insurance_percentage} />
    </>
  );
}

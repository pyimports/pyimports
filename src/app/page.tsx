import { PublicNavbar } from "@/components/layout/PublicNavbar";
import { PublicFooter } from "@/components/layout/PublicFooter";
import { WhatsAppButton } from "@/components/layout/WhatsAppButton";
import { CartDrawer } from "@/components/public/CartDrawer";
import { CartSettingsSync } from "@/components/public/CartSettingsSync";
import { MaintenanceScreen } from "@/components/public/MaintenanceScreen";
import { StoreShelf } from "@/components/public/StoreShelf";
import { HeroBannerCarousel } from "@/components/public/HeroBannerCarousel";
import { Container } from "@/components/common/SectionHeader";
import { getTopLevelCategories as dbGetTopLevelCategories } from "@/lib/db/categories";
import { getFeaturedProducts, getProductsByCategoryIds as dbGetProductsByCategoryIds } from "@/lib/db/products";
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
  // Enquanto nenhum estiver marcado, mostra TODOS os produtos ativos pra
  // home não ficar vazia.
  // As abas de categoria filtram TODOS os produtos ativos (não só os destaques).
  let products: Product[];
  let allProducts: Product[];
  try {
    const [featured, all] = await Promise.all([
      getFeaturedProducts(),
      dbGetProductsByCategoryIds(categories.map((c) => c.id)),
    ]);
    allProducts = all;
    products = featured.length > 0 ? featured : all;
  } catch {
    allProducts = mockGetProductsByCategoryIds(categories.map((c) => c.id));
    products = allProducts;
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

            <StoreShelf eyebrow="Destaques" title="Produtos em destaque" products={products} allProducts={allProducts} categories={categories}/>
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

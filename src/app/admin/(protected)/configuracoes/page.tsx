import { createClient } from "@/lib/supabase/server";
import { getAdminStoreSettings, getAdminUsers } from "@/lib/db/settings";
import { resolveConfigSection } from "@/lib/admin-config-sections";
import { ConfiguracoesClient } from "./ConfiguracoesClient";
import { UsdPricingCard } from "./UsdPricingCard";
import { StorePixCard } from "./StorePixCard";

// Admin → Configurações, dividido em subcategorias (?aba=) — ver
// lib/admin-config-sections.ts e o submenu no AdminSidebar.
export default async function ConfiguracoesPage({
  searchParams,
}: {
  searchParams: Promise<{ aba?: string }>;
}) {
  const section = resolveConfigSection((await searchParams).aba);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [settings, admins] = await Promise.all([
    getAdminStoreSettings(),
    getAdminUsers(user?.id),
  ]);

  return (
    <div className="space-y-6 max-w-4xl">
      <ConfiguracoesClient
        key={section}
        section={section}
        initialSettings={settings}
        initialAdmins={admins}
        currentAdminId={user?.id ?? ""}
      />
      {section === "pix" && <StorePixCard />}
      {section === "dolar" && <UsdPricingCard />}
    </div>
  );
}

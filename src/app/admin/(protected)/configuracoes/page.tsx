import { createClient } from "@/lib/supabase/server";
import { getAdminStoreSettings, getAdminUsers } from "@/lib/db/settings";
import { ConfiguracoesClient } from "./ConfiguracoesClient";
import { UsdPricingCard } from "./UsdPricingCard";
import { StorePixCard } from "./StorePixCard";

export default async function ConfiguracoesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [settings, admins] = await Promise.all([
    getAdminStoreSettings(),
    getAdminUsers(),
  ]);

  return (
    <div className="space-y-6">
      <ConfiguracoesClient
        initialSettings={settings}
        initialAdmins={admins}
        currentAdminId={user?.id ?? ""}
      />
      <StorePixCard />
      <UsdPricingCard />
    </div>
  );
}

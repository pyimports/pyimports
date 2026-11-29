import React from "react";
import { MaintenanceScreen } from "@/components/public/MaintenanceScreen";
import { getPublicStoreSettings, isMaintenanceModeActive } from "@/lib/db/settings";
import { generateStoreWhatsAppLink } from "@/lib/whatsapp";

// Painel "Minha conta": tela própria, sem o menu/rodapé da loja. O menu
// lateral do painel fica no próprio MinhaContaClient.
export default async function ContaLayout({ children }: { children: React.ReactNode }) {
  const settings = await getPublicStoreSettings();
  if (await isMaintenanceModeActive()) {
    return (
      <MaintenanceScreen
        whatsappLink={generateStoreWhatsAppLink(settings.whatsapp_number, settings.whatsapp_default_message)}
      />
    );
  }
  return <div className="min-h-screen bg-dark-bg">{children}</div>;
}

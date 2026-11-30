import React from "react";
import Link from "next/link";
import Image from "next/image";
import { MaintenanceScreen } from "@/components/public/MaintenanceScreen";
import { getPublicStoreSettings, isMaintenanceModeActive } from "@/lib/db/settings";
import { generateStoreWhatsAppLink } from "@/lib/whatsapp";

// Telas de conta (criar conta, entrar, esqueci a senha) numa tela SOZINHA:
// sem o menu e o rodapé da loja — só a logo, o formulário e "Voltar ao site".
export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  const settings = await getPublicStoreSettings();
  if (await isMaintenanceModeActive()) {
    return (
      <MaintenanceScreen
        whatsappLink={generateStoreWhatsAppLink(settings.whatsapp_number, settings.whatsapp_default_message)}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-dark-bg">
      <main className="flex-1 flex flex-col items-center justify-center px-5 py-12">
        <Link href="/" className="mb-10" aria-label="China Imports Tz">
          <Image
            src="/logo-china-imports.png"
            alt="China Imports Tz"
            width={1241}
            height={385}
            priority
            unoptimized
            className="h-20 sm:h-24 w-auto object-contain"
          />
        </Link>
        <div className="w-full flex justify-center">{children}</div>
        <Link
          href="/"
          className="mt-8 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-accent transition-colors"
        >
          ← Voltar ao site
        </Link>
      </main>
    </div>
  );
}

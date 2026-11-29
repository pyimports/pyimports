import React from "react";
import Link from "next/link";
import Image from "next/image";
import { MaintenanceScreen } from "@/components/public/MaintenanceScreen";
import { getPublicStoreSettings, isMaintenanceModeActive } from "@/lib/db/settings";
import { generateStoreWhatsAppLink } from "@/lib/whatsapp";

// Telas de conta (criar conta, entrar, esqueci a senha) numa tela SOZINHA:
// sem o menu e o rodapé da loja — só a logo, o botão Home e o formulário.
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
      <header className="w-full max-w-7xl mx-auto px-5 sm:px-10 pt-6 sm:pt-8 flex items-center justify-between">
        <Link href="/" aria-label="Voltar para a loja" className="flex-shrink-0">
          <Image
            src="/z-icon.png"
            alt="Zelman Imports"
            width={64}
            height={64}
            unoptimized
            className="h-11 w-11 sm:h-14 sm:w-14 object-contain transition-transform duration-300 hover:scale-105"
          />
        </Link>
        <Link
          href="/"
          className="px-6 sm:px-8 py-2.5 sm:py-3 rounded-xl bg-accent text-white text-sm sm:text-base font-bold shadow-[0_8px_24px_-8px_rgba(59,130,246,0.7)] hover:brightness-110 transition"
        >
          Home
        </Link>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-5 py-12">
        <Link href="/" className="mb-10" aria-label="Zelman Imports">
          <Image
            src="/nova-logo-zelman.webp"
            alt="Zelman Imports"
            width={960}
            height={320}
            priority
            unoptimized
            className="h-14 sm:h-16 w-auto object-contain"
          />
        </Link>
        <div className="w-full flex justify-center">{children}</div>
      </main>
    </div>
  );
}

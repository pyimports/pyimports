import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { CurrencyProvider } from "@/components/currency/CurrencyProvider";
import { getUsdDisplay } from "@/lib/db/usdDisplay";
import { NavigationProgress } from "@/components/layout/NavigationProgress";
import { preload } from "react-dom";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

// Celular: largura real do aparelho, sem zoom inicial. (O zoom ao tocar nos
// campos é resolvido no globals.css — fonte de 16px nos campos.)
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0a0d1f",
};

// Domínio fixo: a imagem da prévia precisa de endereço absoluto (o
// NEXT_PUBLIC_APP_URL local é localhost). Trocar aqui se mudar o domínio.
const SITE_URL = "https://zelmanimport.vercel.app";
const SITE_DESCRIPTION =
  "Importação de medicamentos e peptídeos com entrega discreta para todo o Brasil. Pague no Pix ou no cartão em até 12x.";

// Prévia do link (WhatsApp, Instagram, etc.): título, descrição e a imagem
// grande src/app/opengraph-image.jpg (1200×630).
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "China Imports Tz | Medicamentos e Peptídeos",
    template: "%s | China Imports Tz",
  },
  description: SITE_DESCRIPTION,
  applicationName: "China Imports Tz",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "China Imports Tz",
    title: "China Imports Tz | Medicamentos e Peptídeos",
    description: SITE_DESCRIPTION,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: "China Imports Tz | Medicamentos e Peptídeos",
    description: SITE_DESCRIPTION,
  },
  robots: { index: false, follow: false },
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Cotação do dólar / botão USD-BRL (ver CurrencyProvider). Desligado no
  // admin = { enabled: false } e o site fica só em reais.
  const usd = await getUsdDisplay();
  // Logos da tela de abertura/carregando baixam primeiro.
  preload("/z-icon.png", { as: "image", fetchPriority: "high" });
  preload("/logo-china-imports-compact.png", { as: "image", fetchPriority: "high" });
  return (
    <html lang="pt-BR" className={inter.variable}>
      <body className="bg-dark-bg text-dark-text antialiased min-h-screen">
        {/* Tela de abertura — some quando a página termina de carregar (e
            sozinha depois de 3,5 s mesmo se o script falhar). */}
        <div
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `<div id="boot-splash" class="boot-splash" aria-hidden="true"><div class="boot-splash__mark"><span class="boot-splash__ring"></span><img src="/z-icon.png" alt=""></div><img src="/logo-china-imports-compact.png" alt="" class="boot-splash__logo"><div class="boot-splash__track"><span></span></div></div>`,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var d=document.getElementById("boot-splash");if(!d)return;var t0=Date.now();function h(){var w=Math.max(0,600-(Date.now()-t0));setTimeout(function(){d.classList.add("is-done");setTimeout(function(){d.remove()},500)},w)}if(document.readyState==="complete")h();else window.addEventListener("load",h);setTimeout(h,2500)})();`,
          }}
        />
        <NavigationProgress />
        <CurrencyProvider enabled={usd.enabled} rate={usd.rate}>{children}</CurrencyProvider>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { CurrencyProvider } from "@/components/currency/CurrencyProvider";
import { getUsdDisplay } from "@/lib/db/usdDisplay";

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
  return (
    <html lang="pt-BR" className={inter.variable}>
      <body className="bg-dark-bg text-dark-text antialiased min-h-screen">
        <CurrencyProvider enabled={usd.enabled} rate={usd.rate}>{children}</CurrencyProvider>
      </body>
    </html>
  );
}

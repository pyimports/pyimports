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

export const metadata: Metadata = {
  title: {
    default: "Zelman Imports",
    template: "%s | Zelman Imports",
  },
  description: "Loja premium com produtos de alta qualidade.",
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

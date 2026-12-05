import type { Metadata } from "next";

// Prévia de link (WhatsApp, Instagram, Telegram…): cada página aponta pra
// uma arte 1200×630 gerada em /api/og no padrão da loja. O `v` muda quando o
// layout da arte muda — força o WhatsApp a buscar a imagem nova.
export const OG_VERSION = "2";
const SITE_NAME = "China Imports Tz";

export type OgTarget =
  | { kind: "product"; slug: string }
  | { kind: "category"; slug: string }
  | { kind: "qr"; code: string }
  | { kind: "page"; page: "promocoes" | "calculadora" | "produtos" | "avaliacoes" | "atendimento" };

export function ogImageUrl(t: OgTarget): string {
  const q = new URLSearchParams();
  if (t.kind === "product") q.set("p", t.slug);
  else if (t.kind === "category") q.set("c", t.slug);
  else if (t.kind === "qr") q.set("q", t.code);
  else q.set("page", t.page);
  q.set("v", OG_VERSION);
  return `/api/og?${q.toString()}`;
}

// Monta openGraph + twitter completos (o openGraph do filho SUBSTITUI o do
// layout raiz, então siteName/locale vão junto).
export function ogMetadata(opts: { title: string; description?: string; path: string; image: OgTarget }): Pick<Metadata, "openGraph" | "twitter"> {
  const url = ogImageUrl(opts.image);
  const image = { url, width: 1200, height: 630, alt: opts.title, type: "image/jpeg" };
  return {
    openGraph: {
      type: "website",
      locale: "pt_BR",
      siteName: SITE_NAME,
      title: opts.title,
      description: opts.description,
      url: opts.path,
      images: [image],
    },
    twitter: {
      card: "summary_large_image",
      title: opts.title,
      description: opts.description,
      images: [url],
    },
  };
}

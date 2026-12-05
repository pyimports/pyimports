import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { createUntypedServiceClient } from "@/lib/supabase/untyped";
import { getAdminSessionForApi } from "@/lib/auth/admin-guard";
import { normalizeRecord } from "@/lib/qr-codes";
import { ogMetadata } from "@/lib/og";
import { QrProductView, QrStatusView } from "@/components/qr/QrProductView";

// Página oficial do produto aberta pelo QR Code. Fora do menu e do layout da
// loja; não indexada. Sempre lida do banco na hora (desativar vale na hora).
export const dynamic = "force-dynamic";

interface Props {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ preview?: string }>;
}

const load = cache(async (code: string) => {
  if (!/^[a-z0-9]{6,16}$/.test(code)) return null;
  try {
    const db = createUntypedServiceClient();
    const { data } = await db.from("qr_codes").select("*").eq("code", code).maybeSingle();
    return data ? normalizeRecord(data) : null;
  } catch {
    return null;
  }
});

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params;
  const rec = await load(code.toLowerCase());
  return {
    title: rec?.is_active ? `${rec.product_name} — Página oficial` : "Página oficial do produto",
    robots: { index: false, follow: false },
    ...(rec?.is_active
      ? ogMetadata({
          title: `${rec.product_name} — Página oficial do produto`,
          description: rec.brand_name ? `${rec.brand_name} · Registro vinculado ao sistema da China Imports Tz.` : "Registro vinculado ao sistema da China Imports Tz.",
          path: `/qr/${rec.code}`,
          image: { kind: "qr", code: rec.code },
        })
      : {}),
  };
}

export default async function QrPage({ params, searchParams }: Props) {
  const { code } = await params;
  const { preview } = await searchParams;
  const rec = await load(code.toLowerCase());
  if (!rec) notFound();

  // Admin logado pode ver a página de um QR ainda desativado (?preview=1).
  const isAdminPreview = preview === "1" && !!(await getAdminSessionForApi());

  if (!rec.is_active && !isAdminPreview) return <QrStatusView kind="inactive" />;

  return <QrProductView data={rec} preview={!rec.is_active && isAdminPreview} />;
}

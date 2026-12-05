// Central de QR Codes — tipos e validação compartilhados (cliente e servidor).
import { SITE_URL } from "@/lib/site";

export interface QrInfoItem {
  label: string;
  value: string;
}

export interface QrCodeRecord {
  id: string;
  code: string;                    // fixo — vai no QR e nunca muda
  product_name: string;
  product_image_url: string | null;
  brand_name: string | null;
  brand_logo_url: string | null;
  description: string | null;
  info: QrInfoItem[];
  is_active: boolean;
  is_protected: boolean;           // etiquetas impressas — nunca pode ser excluído
  created_at: string;
  updated_at: string;
}

export interface QrCodeInput {
  product_name: string;
  product_image_url: string | null;
  brand_name: string | null;
  brand_logo_url: string | null;
  description: string | null;
  info: QrInfoItem[];
  is_active: boolean;
}

export const QR_LIMITS = {
  productName: 120,
  brandName: 80,
  description: 2000,
  infoItems: 24,
  infoLabel: 60,
  infoValue: 300,
} as const;

// Link público do QR — sempre no domínio de produção (nunca localhost).
export function qrPublicUrl(code: string): string {
  return `${SITE_URL}/qr/${code}`;
}

const clean = (s: unknown, max: number): string =>
  typeof s === "string" ? s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim().slice(0, max) : "";

function cleanUrl(u: unknown): string | null {
  const s = clean(u, 1000);
  if (!s) return null;
  try {
    const url = new URL(s);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

// Normaliza e valida o que vem do formulário. Devolve o dado limpo ou um erro.
export function validateQrInput(raw: Partial<QrCodeInput>): { data?: QrCodeInput; error?: string } {
  const product_name = clean(raw.product_name, QR_LIMITS.productName);
  if (product_name.length < 2) return { error: "Informe o nome do produto (mínimo 2 caracteres)." };

  if (raw.product_image_url && !cleanUrl(raw.product_image_url)) return { error: "Imagem do produto inválida." };
  if (raw.brand_logo_url && !cleanUrl(raw.brand_logo_url)) return { error: "Logo da marca inválida." };

  const info = (Array.isArray(raw.info) ? raw.info : [])
    .map((i) => ({ label: clean(i?.label, QR_LIMITS.infoLabel), value: clean(i?.value, QR_LIMITS.infoValue) }))
    .filter((i) => i.label || i.value);
  if (info.length > QR_LIMITS.infoItems) return { error: `No máximo ${QR_LIMITS.infoItems} informações.` };
  if (info.some((i) => !i.label || !i.value)) return { error: "Cada informação precisa de um título e de um valor." };

  return {
    data: {
      product_name,
      product_image_url: cleanUrl(raw.product_image_url),
      brand_name: clean(raw.brand_name, QR_LIMITS.brandName) || null,
      brand_logo_url: cleanUrl(raw.brand_logo_url),
      description: clean(raw.description, QR_LIMITS.description) || null,
      info,
      is_active: !!raw.is_active,
    },
  };
}

// Proteção também no código (vale mesmo sem a coluna da migração 056):
// QRs impressos em massa — nunca podem ser excluídos.
export const PROTECTED_QR_CODES = new Set<string>([
  "empjs4bat3", // cliente — 1000+ etiquetas (dez/2026)
]);

export function normalizeRecord(row: Record<string, unknown>): QrCodeRecord {
  return {
    id: String(row.id),
    code: String(row.code),
    product_name: String(row.product_name ?? ""),
    product_image_url: (row.product_image_url as string) ?? null,
    brand_name: (row.brand_name as string) ?? null,
    brand_logo_url: (row.brand_logo_url as string) ?? null,
    description: (row.description as string) ?? null,
    info: Array.isArray(row.info) ? (row.info as QrInfoItem[]) : [],
    is_active: !!row.is_active,
    is_protected: !!row.is_protected || PROTECTED_QR_CODES.has(String(row.code)),
    created_at: String(row.created_at ?? ""),
    updated_at: String(row.updated_at ?? ""),
  };
}

export function formatRegistryDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" });
  } catch {
    return "";
  }
}

import { createUntypedServiceClient } from "@/lib/supabase/untyped";
import { buildPixBrCode } from "./pix-brcode";

export interface StorePixSettings {
  key: string | null;
  receiverName: string | null;
  city: string | null;
}

// Chave Pix da loja (Admin → Configurações → Pix da loja). Só servidor.
export async function getStorePixSettings(): Promise<StorePixSettings> {
  const service = createUntypedServiceClient();
  const { data } = await service
    .from("store_settings_private")
    .select("pix_key, pix_beneficiary_name, pix_city")
    .eq("lock", true)
    .single();
  const row = data as { pix_key: string | null; pix_beneficiary_name: string | null; pix_city: string | null } | null;
  return {
    key: row?.pix_key || null,
    receiverName: row?.pix_beneficiary_name || null,
    city: row?.pix_city || null,
  };
}

// Código Pix copia e cola do pedido (valor exato + número do pedido).
// null quando a loja ainda não cadastrou a chave.
export async function buildOrderPixCode(orderNumber: string, total: number): Promise<string | null> {
  const pix = await getStorePixSettings();
  if (!pix.key) return null;
  return buildPixBrCode({
    key: pix.key,
    receiverName: pix.receiverName ?? "",
    city: pix.city ?? "",
    amount: total,
    txid: orderNumber,
  });
}

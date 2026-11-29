"use server";

// "Pix da loja" (Admin → Configurações): a chave que recebe os pagamentos do
// Pix direto. O QR Code / copia e cola de cada pedido é gerado com ela.

import { revalidatePath } from "next/cache";
import { requireAdmin, requireAdminWrite } from "@/lib/auth/admin-guard";
import { createUntypedServiceClient } from "@/lib/supabase/untyped";
import { getStorePixSettings } from "@/lib/payments/pix-direct";
import {
  buildPixBrCode, detectPixKeyType, normalizePixKey, sanitizePixText, type PixKeyType,
} from "@/lib/payments/pix-brcode";

export interface StorePixAdminState {
  key: string;
  keyType: PixKeyType;
  receiverName: string;
  city: string;
  // Código de exemplo (R$ 1,00) pra o admin testar no app do banco.
  sampleCode: string | null;
}

function sample(key: string | null, name: string, city: string): string | null {
  if (!key) return null;
  return buildPixBrCode({ key, receiverName: name, city, amount: 1, txid: "TESTE" });
}

export async function getStorePixAdmin(): Promise<StorePixAdminState> {
  await requireAdmin();
  const pix = await getStorePixSettings();
  return {
    key: pix.key ?? "",
    keyType: pix.key ? detectPixKeyType(pix.key) : "cpf",
    receiverName: pix.receiverName ?? "",
    city: pix.city ?? "",
    sampleCode: sample(pix.key, pix.receiverName ?? "", pix.city ?? ""),
  };
}

export async function saveStorePix(input: {
  keyType: PixKeyType;
  key: string;
  receiverName: string;
  city: string;
}): Promise<{ error?: string; state?: StorePixAdminState }> {
  const guard = await requireAdminWrite();
  if ("error" in guard) return guard;

  const key = normalizePixKey(input.keyType, input.key);
  if (typeof key !== "string") return { error: key.error };

  const receiverName = sanitizePixText(input.receiverName, 25);
  const city = sanitizePixText(input.city, 15);
  if (!receiverName) return { error: "Informe o nome do recebedor (como está no banco)." };
  if (!city) return { error: "Informe a cidade." };

  const service = createUntypedServiceClient();
  const { error } = await service
    .from("store_settings_private")
    .update({ pix_key: key, pix_beneficiary_name: receiverName, pix_city: city })
    .eq("lock", true);
  if (error) return { error: error.message };

  revalidatePath("/admin/configuracoes");
  return {
    state: { key, keyType: input.keyType, receiverName, city, sampleCode: sample(key, receiverName, city) },
  };
}

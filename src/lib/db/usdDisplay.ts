import { cache } from "react";
import { createUsdServiceClient } from "@/lib/usd/usdEngine";

export interface UsdDisplay {
  enabled: boolean;
  // Cotação da loja (manual ou comercial + margem). null = sem cotação.
  rate: number | null;
}

// Lido 1x por requisição (cache do React). Chave desligada, migração ainda
// não aplicada ou qualquer erro = { enabled: false } → site como sempre.
export const getUsdDisplay = cache(async (): Promise<UsdDisplay> => {
  try {
    const service = createUsdServiceClient();
    const [{ data: s }, { data: eff }] = await Promise.all([
      service.from("usd_pricing_settings").select("enabled").eq("id", true).maybeSingle(),
      service.rpc("usd_effective_rate"),
    ]);
    const rate = eff != null ? Number(eff) : null;
    return { enabled: !!s?.enabled && !!rate && rate > 0, rate };
  } catch {
    return { enabled: false, rate: null };
  }
});

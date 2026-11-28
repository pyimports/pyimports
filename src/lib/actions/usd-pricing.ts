"use server";

// Painel "Preço seguindo o dólar" (Configurações do admin). Motor em
// src/lib/usd/usdEngine.ts; regras em supabase/migrations/044_usd_pricing.sql.

import { requireAdmin, requireAdminWrite } from "@/lib/auth/admin-guard";
import { createUsdServiceClient, refreshUsdRateAndApply, revalidateStorePrices } from "@/lib/usd/usdEngine";

export interface UsdPricingAdminState {
  enabled: boolean;
  marketRate: number | null;
  rateSource: string | null;
  rateUpdatedAt: string | null;
  manualRate: number | null;
  marginPercent: number | null;
  effectiveRate: number | null;
  activatedAt: string | null;
  lastAppliedAt: string | null;
  lastError: string | null;
  lastErrorAt: string | null;
  followingCount: number;
}

async function readState(): Promise<UsdPricingAdminState> {
  const service = createUsdServiceClient();
  const [{ data: s, error }, { data: eff }, { count: following }] = await Promise.all([
    service.from("usd_pricing_settings").select("*").eq("id", true).single(),
    service.rpc("usd_effective_rate"),
    service.from("products").select("id", { count: "exact", head: true }).not("usd_price_pix", "is", null),
  ]);
  if (error) throw new Error("MIGRATION_MISSING");
  return {
    enabled: !!s?.enabled,
    marketRate: s?.market_rate != null ? Number(s.market_rate) : null,
    rateSource: s?.rate_source ?? null,
    rateUpdatedAt: s?.rate_updated_at ?? null,
    manualRate: s?.manual_rate != null ? Number(s.manual_rate) : null,
    marginPercent: s?.margin_percent != null ? Number(s.margin_percent) : null,
    effectiveRate: eff != null ? Number(eff) : null,
    activatedAt: s?.activated_at ?? null,
    lastAppliedAt: s?.last_applied_at ?? null,
    lastError: s?.last_error ?? null,
    lastErrorAt: s?.last_error_at ?? null,
    followingCount: s?.enabled ? following ?? 0 : 0,
  };
}

export async function getUsdPricingAdmin(): Promise<UsdPricingAdminState | { missing: true }> {
  await requireAdmin();
  try {
    return await readState();
  } catch {
    return { missing: true };
  }
}

type Result = { error?: string; state?: UsdPricingAdminState };

async function guard(): Promise<string | null> {
  const session = await requireAdminWrite();
  return "error" in session ? session.error : null;
}

// Ligar: busca a cotação na hora e grava o valor-base em dólar de TODOS os
// produtos a partir do preço em reais atual — nenhum preço muda agora.
// Desligar: para de seguir o dólar; os preços ficam como estão.
export async function setUsdPricingEnabled(enabled: boolean): Promise<Result> {
  const denied = await guard();
  if (denied) return { error: denied };
  const service = createUsdServiceClient();

  if (enabled) {
    const { data: s } = await service.from("usd_pricing_settings").select("market_rate, manual_rate").eq("id", true).single();
    if (s?.manual_rate == null) {
      const run = await refreshUsdRateAndApply(service);
      const { data: after } = await service.from("usd_pricing_settings").select("market_rate").eq("id", true).single();
      if (after?.market_rate == null) return { error: run.rateError ?? "Não consegui buscar a cotação do dólar. Tente de novo." };
    }
    const now = new Date().toISOString();
    const { error } = await service.from("usd_pricing_settings").update({ enabled: true, activated_at: now, updated_at: now }).eq("id", true);
    if (error) return { error: error.message };
    await service.rpc("sync_product_usd_base", { p_product_id: null });
  } else {
    const { error } = await service
      .from("usd_pricing_settings")
      .update({ enabled: false, updated_at: new Date().toISOString() })
      .eq("id", true);
    if (error) return { error: error.message };
  }
  revalidateStorePrices();
  return { state: await readState() };
}

export async function refreshUsdRateNow(): Promise<Result> {
  const denied = await guard();
  if (denied) return { error: denied };
  const run = await refreshUsdRateAndApply(createUsdServiceClient());
  return { error: run.rateError ?? undefined, state: await readState() };
}

// Cotação travada na mão (null = volta pra automática). Com a chave ligada,
// os preços passam a usar a nova cotação na hora.
export async function setUsdManualRate(rate: number | null): Promise<Result> {
  const denied = await guard();
  if (denied) return { error: denied };
  if (rate != null && !(rate >= 1 && rate <= 50)) return { error: "Informe uma cotação válida (ex.: 5,80)." };
  const service = createUsdServiceClient();
  const { error } = await service
    .from("usd_pricing_settings")
    .update({ manual_rate: rate, updated_at: new Date().toISOString() })
    .eq("id", true);
  if (error) return { error: error.message };
  await service.rpc("apply_usd_pricing");
  revalidateStorePrices();
  return { state: await readState() };
}

// Margem % em cima da cotação (vazio = sem margem).
export async function setUsdMargin(percent: number | null): Promise<Result> {
  const denied = await guard();
  if (denied) return { error: denied };
  if (percent != null && !(percent >= 0 && percent <= 100)) return { error: "Margem entre 0 e 100%." };
  const service = createUsdServiceClient();
  const { error } = await service
    .from("usd_pricing_settings")
    .update({ margin_percent: percent, updated_at: new Date().toISOString() })
    .eq("id", true);
  if (error) return { error: error.message };
  await service.rpc("apply_usd_pricing");
  revalidateStorePrices();
  return { state: await readState() };
}

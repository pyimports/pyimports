import { revalidatePath } from "next/cache";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";

// Motor do "preço seguindo o dólar" (ver supabase/migrations/044_usd_pricing.sql),
// trazido da Loja Ocampos. Busca a cotação comercial USD→BRL em fontes
// públicas (a seguinte só se a anterior falhar) e, com a chave ligada,
// aplica nos produtos. Proteções:
//   • fonte fora do ar → nada muda, fica a última cotação boa;
//   • cotação absurda (fora de 2–20) ou pulo de mais de 15% de uma vez em
//     relação à última → ignorada e registrada como erro pro admin ver.

// Cliente service role SEM o tipo Database gerado — a tabela
// usd_pricing_settings e as funções usd_* não estão em database.types.ts.
export function createUsdServiceClient() {
  return createSupabaseClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}
export type UsdService = ReturnType<typeof createUsdServiceClient>;

const MAX_JUMP = 0.15;

async function fetchJson(url: string): Promise<unknown> {
  const res = await fetch(url, {
    cache: "no-store",
    signal: AbortSignal.timeout(10_000),
    headers: { "User-Agent": "Mozilla/5.0 (compatible; LojaCotacao/1.0)", Accept: "application/json" },
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

export async function fetchUsdBrlRate(): Promise<{ rate: number; source: string; notes?: string }> {
  const errors: string[] = [];
  try {
    const j = (await fetchJson("https://economia.awesomeapi.com.br/json/last/USD-BRL")) as { USDBRL?: { bid?: string } };
    const rate = Number(j.USDBRL?.bid);
    if (rate > 0) return { rate, source: "AwesomeAPI" };
    errors.push("AwesomeAPI sem cotação");
  } catch (e) {
    errors.push(`AwesomeAPI: ${(e as Error).message}`);
  }
  try {
    const j = (await fetchJson("https://query1.finance.yahoo.com/v8/finance/chart/BRL=X?interval=1h&range=1d")) as {
      chart?: { result?: { meta?: { regularMarketPrice?: number } }[] };
    };
    const rate = Number(j.chart?.result?.[0]?.meta?.regularMarketPrice);
    if (rate > 0) return { rate, source: "Yahoo Finanças", notes: errors.join(" | ") };
    errors.push("Yahoo sem cotação");
  } catch (e) {
    errors.push(`Yahoo: ${(e as Error).message}`);
  }
  try {
    const fmt = (d: Date) => `${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}-${d.getUTCFullYear()}`;
    const end = new Date();
    const start = new Date(end.getTime() - 7 * 86_400_000);
    const url =
      "https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/CotacaoMoedaPeriodo(moeda=@moeda,dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)" +
      `?@moeda=%27USD%27&@dataInicial=%27${fmt(start)}%27&@dataFinalCotacao=%27${fmt(end)}%27&$format=json&$select=cotacaoVenda,dataHoraCotacao`;
    const j = (await fetchJson(url)) as { value?: { cotacaoVenda: number }[] };
    const last = j.value?.[j.value.length - 1];
    const rate = Number(last?.cotacaoVenda);
    if (rate > 0) return { rate, source: "Banco Central (PTAX)", notes: errors.join(" | ") };
    errors.push("Banco Central sem cotação");
  } catch (e) {
    errors.push(`Banco Central: ${(e as Error).message}`);
  }
  try {
    const j = (await fetchJson("https://open.er-api.com/v6/latest/USD")) as { rates?: { BRL?: number } };
    const rate = Number(j.rates?.BRL);
    if (rate > 0) return { rate, source: "ExchangeRate-API", notes: errors.join(" | ") };
    errors.push("ExchangeRate-API sem cotação");
  } catch (e) {
    errors.push(`ExchangeRate-API: ${(e as Error).message}`);
  }
  throw new Error(errors.join(" | "));
}

export function revalidateStorePrices() {
  revalidatePath("/admin/produtos");
  revalidatePath("/produtos/[slug]", "page");
  revalidatePath("/categoria/[slug]", "page");
  revalidatePath("/");
}

export interface UsdRunResult {
  rate: number | null;
  notes?: string;
  rateError: string | null;
  applied: number;
  skipped?: boolean;
}

// Busca a cotação nova (com as proteções) e, se a chave estiver ligada,
// aplica nos preços. minIntervalMs > 0 = não busca de novo se a última
// busca boa foi há menos que isso (protege a rota pública do agendador).
export async function refreshUsdRateAndApply(service: UsdService, minIntervalMs = 0): Promise<UsdRunResult> {
  const { data: settings } = await service
    .from("usd_pricing_settings")
    .select("enabled, market_rate, rate_updated_at")
    .eq("id", true)
    .single();
  const previous = settings?.market_rate != null ? Number(settings.market_rate) : null;

  if (minIntervalMs > 0 && settings?.rate_updated_at) {
    const age = Date.now() - new Date(settings.rate_updated_at).getTime();
    if (age < minIntervalMs) return { rate: previous, rateError: null, applied: 0, skipped: true };
  }

  let rate: number | null = null;
  let rateError: string | null = null;
  let notes: string | undefined;
  try {
    const fetched = await fetchUsdBrlRate();
    notes = fetched.notes;
    if (fetched.rate < 2 || fetched.rate > 20) {
      rateError = `Cotação fora do normal ignorada: R$ ${fetched.rate.toFixed(4)}`;
    } else if (previous && Math.abs(fetched.rate / previous - 1) > MAX_JUMP) {
      rateError = `Cotação ignorada (pulo de ${((fetched.rate / previous - 1) * 100).toFixed(1)}% de uma vez): R$ ${fetched.rate.toFixed(4)}. Se o dólar mudou mesmo, trave a cotação na mão.`;
    } else {
      rate = fetched.rate;
      const now = new Date().toISOString();
      await service
        .from("usd_pricing_settings")
        .update({ market_rate: fetched.rate, rate_source: fetched.source, rate_updated_at: now, last_error: null, last_error_at: null, updated_at: now })
        .eq("id", true);
    }
  } catch (e) {
    rateError = `Não consegui buscar a cotação: ${(e as Error).message}`;
  }
  if (rateError) {
    await service.from("usd_pricing_settings").update({ last_error: rateError, last_error_at: new Date().toISOString() }).eq("id", true);
  }

  let applied = 0;
  if (settings?.enabled) {
    const { data } = await service.rpc("apply_usd_pricing");
    applied = Number(data ?? 0);
  }
  // Sempre revalida: mesmo sem preço mudado, a cotação exibida no header mudou.
  revalidateStorePrices();
  return { rate, notes, rateError, applied };
}

// Depois que o admin salva um produto com a chave ligada: o preço em reais
// digitado vira a nova referência (recalcula o valor-base em dólar), senão
// a próxima rodada da cotação sobrescreveria o preço digitado.
export async function syncUsdBaseForProduct(productId: string): Promise<void> {
  try {
    await createUsdServiceClient().rpc("sync_product_usd_base", { p_product_id: productId });
  } catch (e) {
    console.error("[usd] sync_product_usd_base falhou:", e);
  }
}

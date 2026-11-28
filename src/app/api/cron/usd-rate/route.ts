// Cotação do dólar de hora em hora — chamada pelo agendador do banco
// (pg_cron "pyimports-cotacao-dolar", ver migração 044). Busca a cotação e,
// se "Preço seguindo o dólar" estiver ligado, atualiza os preços.
// Se CRON_SECRET existir na Vercel, exige o cabeçalho Authorization. Sem
// ele, a rota só busca de novo se a última busca tiver mais de 10 min —
// chamar repetido não faz nada além disso.
import { NextRequest, NextResponse } from "next/server";
import { createUsdServiceClient, refreshUsdRateAndApply } from "@/lib/usd/usdEngine";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  try {
    const result = await refreshUsdRateAndApply(createUsdServiceClient(), 10 * 60_000);
    return NextResponse.json(result);
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 500 });
  }
}

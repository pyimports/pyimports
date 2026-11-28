// Cotação atual da loja pro navegador conferir sozinho (CurrencyProvider
// pergunta a cada 1 min e quando o cliente volta pra aba). Cache curto na
// Vercel (30s) — muitos clientes abertos não viram muitas consultas ao banco.
import { NextResponse } from "next/server";
import { getUsdDisplay } from "@/lib/db/usdDisplay";

export async function GET() {
  const usd = await getUsdDisplay();
  return NextResponse.json(usd, {
    headers: { "Cache-Control": "public, s-maxage=30, stale-while-revalidate=30" },
  });
}

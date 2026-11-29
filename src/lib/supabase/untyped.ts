import { createClient } from "@supabase/supabase-js";

// Service role SEM a tipagem gerada (database.types.ts) — pra tabelas/colunas
// novas que ainda não estão nos tipos. Só servidor.
export function createUntypedServiceClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } }
  );
}

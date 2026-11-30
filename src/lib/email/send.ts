import "server-only";
import { Resend } from "resend";
import { createUntypedServiceClient } from "@/lib/supabase/untyped";
import { STORE_NAME } from "@/lib/site";

// Envio de e-mail (Resend) — igual à Loja Ocampo.
//
// Configuração (Vercel → Settings → Environment Variables):
//   RESEND_API_KEY  chave da conta Resend
//   EMAIL_FROM      remetente no domínio verificado no Resend,
//                   ex: "China Imports Tz <contato@chinaimportstz.com.br>"
// Sem RESEND_API_KEY nada é enviado: o envio fica registrado como "skipped"
// em email_logs (o site segue normal).
//
// Sempre AGUARDADO por quem chama (nunca "solto"): na Vercel um envio solto
// pode ser cortado antes de sair. Nunca lança erro — e-mail que falha não
// pode atrapalhar o pedido/cadastro que já deu certo. Todo resultado vai pra
// email_logs (sent / failed / skipped).

export interface EmailInput {
  kind: string;
  to: string;
  subject: string;
  html: string;
  text: string;
  orderId?: string | null;
}

export async function sendEmail(input: EmailInput): Promise<"sent" | "failed" | "skipped"> {
  const service = createUntypedServiceClient();
  const log = async (status: "sent" | "failed" | "skipped", extra: { error?: string; resend_id?: string } = {}) => {
    try {
      await service.from("email_logs").insert({
        kind: input.kind,
        to_email: input.to,
        subject: input.subject,
        order_id: input.orderId ?? null,
        status,
        error: extra.error ?? null,
        resend_id: extra.resend_id ?? null,
      });
    } catch {
      // log é só diagnóstico
    }
  };

  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey || !input.to) {
    await log("skipped", { error: !apiKey ? "RESEND_API_KEY não configurada" : "sem destinatário" });
    return "skipped";
  }

  try {
    const resend = new Resend(apiKey);
    // O SDK NÃO lança erro quando o Resend recusa — devolve { error }.
    const result = await resend.emails.send({
      from: process.env.EMAIL_FROM || `${STORE_NAME} <onboarding@resend.dev>`,
      to: input.to,
      subject: input.subject,
      html: input.html,
      text: input.text,
    });
    if (result.error) {
      await log("failed", { error: JSON.stringify(result.error).slice(0, 500) });
      return "failed";
    }
    await log("sent", { resend_id: result.data?.id });
    return "sent";
  } catch (err) {
    await log("failed", { error: err instanceof Error ? err.message : String(err) });
    return "failed";
  }
}

// Já mandou esse e-mail pra esse pedido? (status não repete)
export async function alreadySent(orderId: string, kind: string): Promise<boolean> {
  const { data } = await createUntypedServiceClient()
    .from("email_logs")
    .select("id")
    .eq("order_id", orderId)
    .eq("kind", kind)
    .eq("status", "sent")
    .limit(1);
  return (data ?? []).length > 0;
}

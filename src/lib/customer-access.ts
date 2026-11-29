// Acesso público do cliente aos próprios pedidos (Acompanhar Pedido,
// confirmação de frete/etiqueta, avaliações) SEM CPF: o checkout só pede
// nome, telefone e e-mail. A "chave" é e-mail + telefone usados na compra —
// os dois juntos, pra ninguém ver o pedido de outra pessoa só sabendo o e-mail.
//
// A chave trafega como uma string só ("email|telefone") pra manter as
// assinaturas das Server Actions simples.

import type { SupabaseClient } from "@supabase/supabase-js";

export function normalizeAccessEmail(email: string): string {
  return email.trim().toLowerCase();
}

// Só dígitos, sem o 55 do Brasil na frente — compara DDD + número.
export function normalizeAccessPhone(phone: string): string {
  let d = phone.replace(/\D/g, "");
  if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
  return d;
}

export function encodeAccessKey(email: string, phone: string): string {
  return `${normalizeAccessEmail(email)}|${normalizeAccessPhone(phone)}`;
}

export function decodeAccessKey(key: string): { email: string; phone: string } {
  const i = (key ?? "").lastIndexOf("|");
  if (i < 0) return { email: "", phone: "" };
  return { email: normalizeAccessEmail(key.slice(0, i)), phone: normalizeAccessPhone(key.slice(i + 1)) };
}

export function validateAccessKey(key: string): string | null {
  const { email, phone } = decodeAccessKey(key);
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Informe o e-mail usado na compra.";
  if (phone.length < 10 || phone.length > 11) return "Informe o telefone com DDD usado na compra.";
  return null;
}

// IDs dos clientes cujo e-mail E telefone batem com a chave. O telefone é
// conferido no cadastro do cliente e também nos pedidos dele (se a pessoa
// trocou de número numa compra mais nova, o antigo continua valendo).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function resolveAccessCustomerIds(service: SupabaseClient<any>, key: string): Promise<string[]> {
  if (validateAccessKey(key)) return [];
  const { email, phone } = decodeAccessKey(key);

  const { data: customers } = await service
    .from("customers")
    .select("id, phone")
    .eq("email", email);
  const list = (customers ?? []) as { id: string; phone: string | null }[];
  if (list.length === 0) return [];

  const matched = new Set(list.filter((c) => normalizeAccessPhone(c.phone ?? "") === phone).map((c) => c.id));

  const { data: orders } = await service
    .from("orders")
    .select("customer_id, customer_phone")
    .in("customer_id", list.map((c) => c.id));
  for (const o of (orders ?? []) as { customer_id: string | null; customer_phone: string | null }[]) {
    if (o.customer_id && normalizeAccessPhone(o.customer_phone ?? "") === phone) matched.add(o.customer_id);
  }

  return [...matched];
}

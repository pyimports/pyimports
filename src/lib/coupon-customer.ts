import "server-only";
import { createUntypedServiceClient } from "@/lib/supabase/untyped";

// Regras de cupom que dependem de QUEM está comprando:
//  - cupom exclusivo (customer_specific_id): só o cliente escolhido no admin
//    pode usar — confere pelo e-mail da conta ou pelo telefone;
//  - limite por cliente (max_uses_per_customer): conta os usos pelo e-mail.
// Usado no carrinho (validateCouponPublic) e, de novo, no checkout (createOrder),
// que é quem realmente vale — o carrinho só avisa antes.

export interface CouponBuyer {
  email: string;
  phone: string;
}

interface CouponCustomerFields {
  id: string;
  customer_specific_id: string | null;
  max_uses_per_customer: number | null;
}

// Telefone só com dígitos, sem o 55 do Brasil na frente.
export function phoneKey(phone: string | null | undefined): string {
  let d = String(phone ?? "").replace(/\D/g, "");
  if (d.length >= 12 && d.startsWith("55")) d = d.slice(2);
  return d;
}

// Mesmo telefone? Aceita com ou sem o 9 na frente do celular
// (mesmo DDD + mesmos 8 últimos dígitos).
export function samePhone(a: string | null | undefined, b: string | null | undefined): boolean {
  const x = phoneKey(a);
  const y = phoneKey(b);
  if (x.length < 10 || y.length < 10) return false;
  if (x === y) return true;
  return x.slice(0, 2) === y.slice(0, 2) && x.slice(-8) === y.slice(-8);
}

// Devolve a mensagem de erro, ou null se o comprador pode usar o cupom.
// buyer = null quando ninguém está logado (só acontece no carrinho).
export async function checkCouponBuyer(
  coupon: CouponCustomerFields,
  buyer: CouponBuyer | null
): Promise<string | null> {
  const service = createUntypedServiceClient();

  if (coupon.customer_specific_id) {
    if (!buyer) return "Este cupom é exclusivo de um cliente. Entre na sua conta para usar.";
    const { data: owner } = await service
      .from("customers")
      .select("email, phone")
      .eq("id", coupon.customer_specific_id)
      .maybeSingle();
    const o = owner as { email: string | null; phone: string | null } | null;
    if (!o) return "Este cupom não está mais disponível.";
    const sameEmail = !!o.email && o.email.trim().toLowerCase() === buyer.email.trim().toLowerCase();
    if (!sameEmail && !samePhone(o.phone, buyer.phone)) {
      return "Este cupom é exclusivo de outro cliente.";
    }
  }

  if (coupon.max_uses_per_customer && buyer) {
    const { count } = await service
      .from("coupon_usages")
      .select("id", { count: "exact", head: true })
      .eq("coupon_id", coupon.id)
      .eq("customer_email", buyer.email.trim().toLowerCase());
    if ((count ?? 0) >= coupon.max_uses_per_customer) {
      return coupon.max_uses_per_customer === 1
        ? "Você já usou este cupom."
        : `Você já usou este cupom ${coupon.max_uses_per_customer} vezes (limite por cliente).`;
    }
  }

  return null;
}

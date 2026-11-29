import { notFound, redirect } from "next/navigation";
import { getOrderByIdAdmin } from "@/lib/db/orders";
import { getPublicStoreSettings } from "@/lib/db/settings";
import { routes } from "@/lib/routes";
import { PagamentoClient } from "@/components/public/PagamentoClient";
import { buildOrderPixCode } from "@/lib/payments/pix-direct";
import { createUntypedServiceClient } from "@/lib/supabase/untyped";
import { buildCardOrderMessage, generateStoreWhatsAppLink } from "@/lib/whatsapp";
import type { PaymentProofStatus } from "@/lib/payments/proof";

export const dynamic = "force-dynamic";

export default async function PagamentoPage({
  params,
}: {
  params: Promise<{ orderId: string }>;
}) {
  const { orderId } = await params;

  const order = await getOrderByIdAdmin(orderId);
  if (!order) notFound();

  if (order.payment_status === "confirmed") {
    redirect(routes.pedidoConfirmado(orderId));
  }

  const settings = await getPublicStoreSettings();

  const { data: proof } = await createUntypedServiceClient()
    .from("orders")
    .select("payment_proof_status, payment_proof_rejection_reason")
    .eq("id", orderId)
    .single();

  const isCard = order.payment_method === "card";

  // Código Pix gerado na hora com a chave atual da loja + valor exato.
  const pixCode = isCard ? null : await buildOrderPixCode(order.order_number, Number(order.total));

  // Cartão: link pra reabrir a conversa com a vendedora, mensagem pronta.
  let cardWhatsappLink: string | null = null;
  let cardInstallments: number | null = null;
  if (isCard) {
    const match = /em (\d{1,2})x/.exec(order.internal_notes ?? "");
    cardInstallments = match ? Number(match[1]) : 1;
    const message = buildCardOrderMessage({
      orderNumber: order.order_number,
      customerName: order.customer_name,
      customerEmail: order.customer_email,
      items: (order.items ?? []).map((i) => ({
        name: i.product_name,
        quantity: i.quantity,
        detail: i.variant_color_name && i.variant_size ? `Cor: ${i.variant_color_name} · Tam: ${i.variant_size}` : undefined,
      })),
      installments: cardInstallments,
      total: Number(order.total),
    });
    cardWhatsappLink = generateStoreWhatsAppLink(settings.whatsapp_number, message);
  }

  return (
    <PagamentoClient
      orderId={orderId}
      orderNumber={order.order_number}
      total={Number(order.total)}
      method={isCard ? "card" : "pix"}
      pixCode={pixCode}
      proofStatus={(proof?.payment_proof_status as PaymentProofStatus) ?? "none"}
      rejectionReason={proof?.payment_proof_rejection_reason ?? null}
      cancelled={order.status === "cancelled"}
      cardWhatsappLink={cardWhatsappLink}
      cardInstallments={cardInstallments}
      whatsappNumber={settings.whatsapp_number}
    />
  );
}

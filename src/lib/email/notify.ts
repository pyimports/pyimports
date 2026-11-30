import "server-only";
import { createUntypedServiceClient } from "@/lib/supabase/untyped";
import { SITE_URL, STORE_NAME } from "@/lib/site";
import type { OrderStatus } from "@/types";
import { alreadySent, sendEmail } from "./send";
import { esc, infoBox, itemsTable, money, renderEmail } from "./layout";

// E-mails pro cliente (e aviso de venda pra loja), igual à Loja Ocampo.
// Todas as funções são aguardadas por quem chama e nunca lançam erro.

interface OrderForEmail {
  id: string;
  order_number: string;
  customer_name: string;
  customer_email: string;
  customer_phone: string | null;
  total: number;
  payment_method: "pix" | "card";
  internal_notes: string | null;
  items: { name: string; quantity: number; subtotal: number }[];
}

async function loadOrder(orderId: string): Promise<OrderForEmail | null> {
  const { data } = await createUntypedServiceClient()
    .from("orders")
    .select("id, order_number, customer_name, customer_email, customer_phone, total, payment_method, internal_notes, order_items ( product_name, quantity, subtotal )")
    .eq("id", orderId)
    .maybeSingle();
  if (!data) return null;
  return {
    ...data,
    total: Number(data.total),
    items: ((data.order_items ?? []) as { product_name: string; quantity: number; subtotal: number }[]).map((i) => ({
      name: i.product_name,
      quantity: i.quantity,
      subtotal: Number(i.subtotal),
    })),
  } as OrderForEmail;
}

const firstName = (name: string) => esc(name.trim().split(/\s+/)[0] || "cliente");
const ordersUrl = `${SITE_URL}/minha-conta?aba=pedidos`;
const payUrl = (o: OrderForEmail) => `${SITE_URL}/pagamento/${o.id}?method=${o.payment_method}`;
const plain = (...lines: string[]) => lines.join("\n");

async function storeEmail(): Promise<string | null> {
  const { data } = await createUntypedServiceClient().from("store_settings_public").select("email").eq("lock", true).maybeSingle();
  return (data?.email as string | null) || null;
}

// ── Boas-vindas ─────────────────────────────────────────────────────────────
export async function sendWelcomeEmail(to: string, name: string): Promise<void> {
  try {
    await sendEmail({
      kind: "welcome",
      to,
      subject: `Bem-vindo à ${STORE_NAME}, ${name.split(" ")[0]}! ✈️`,
      html: renderEmail({
        preheader: "Sua conta foi criada. Aproveite os importados da China Imports Tz.",
        badge: "Conta criada",
        title: `Bem-vindo, ${name.split(" ")[0]}!`,
        intro: `Que bom ter você com a gente, ${firstName(name)}. Sua conta na <strong style="color:#ffd84d;">${STORE_NAME}</strong> está pronta.`,
        bodyHtml: infoBox(
          `<strong style="color:#ffd84d;">Na sua conta você pode:</strong><br>
           • Acompanhar seus pedidos e pagamentos<br>
           • Enviar o comprovante do Pix ou do cartão<br>
           • Avaliar suas compras e ganhar <strong style="color:#ffd84d;">PontosZ</strong>`,
          "blue"
        ),
        cta: { label: "Ver produtos", url: SITE_URL },
        note: "Entre sempre com este e-mail e a senha que você criou.",
      }),
      text: plain(`Bem-vindo à ${STORE_NAME}, ${name}!`, "", "Sua conta está pronta.", `Loja: ${SITE_URL}`),
    });
  } catch { /* nunca atrapalha o cadastro */ }
}

// ── Pedido recebido ─────────────────────────────────────────────────────────
export async function sendOrderReceivedEmail(orderId: string): Promise<void> {
  try {
    const o = await loadOrder(orderId);
    if (!o || (await alreadySent(o.id, "order_received"))) return;
    const isCard = o.payment_method === "card";
    const installments = /em (\d{1,2})x/.exec(o.internal_notes ?? "")?.[1];
    await sendEmail({
      kind: "order_received",
      to: o.customer_email,
      orderId: o.id,
      subject: `Recebemos seu pedido #${o.order_number} 🛍️`,
      html: renderEmail({
        preheader: isCard ? "A vendedora vai te mandar o link do cartão no WhatsApp." : "Pague o Pix e envie o comprovante pra liberar seu pedido.",
        badge: `Pedido #${o.order_number}`,
        title: "Pedido recebido!",
        intro: `Oi, ${firstName(o.customer_name)}! Recebemos o seu pedido. Confira os itens:`,
        bodyHtml:
          itemsTable(o.items, o.total) +
          infoBox(
            isCard
              ? `<strong style="color:#ffd84d;">Próximo passo — cartão${installments ? ` em ${installments}x` : ""}:</strong><br>
                 A vendedora te manda o link de pagamento no WhatsApp. Depois de pagar, envie o print da aprovação na página do pedido.`
              : `<strong style="color:#ffd84d;">Próximo passo — Pix:</strong><br>
                 Pague pelo QR Code ou copia e cola e envie o comprovante na página do pedido. Assim que nossa equipe aprovar, seu pedido segue.`
          ),
        cta: { label: isCard ? "Ver meu pedido" : "Pagar com Pix", url: payUrl(o) },
      }),
      text: plain(
        `Pedido #${o.order_number} recebido!`,
        ...o.items.map((i) => `${i.quantity}x ${i.name}`),
        `Total: ${money(o.total)}`,
        isCard ? "A vendedora vai te mandar o link do cartão no WhatsApp." : "Pague o Pix e envie o comprovante:",
        payUrl(o)
      ),
    });
  } catch { /* nunca atrapalha o pedido */ }
}

// ── Mudança de status ───────────────────────────────────────────────────────
const STATUS_EMAILS: Partial<Record<OrderStatus, {
  subject: (n: string) => string;
  badge: string;
  title: string;
  intro: string;
  box?: { html: string; tone: "gold" | "red" | "blue" };
  cta?: { label: string; url: string };
}>> = {
  payment_confirmed: {
    subject: (n) => `✅ Pagamento aprovado — pedido #${n}`,
    badge: "Pagamento aprovado",
    title: "Pagamento confirmado!",
    intro: "Recebemos o seu pagamento. Agora é com a gente: vamos preparar o envio do seu pedido.",
    box: { html: "Assim que o link do frete for liberado, você recebe outro e-mail e ele aparece na sua conta.", tone: "blue" },
    cta: { label: "Acompanhar pedido", url: ordersUrl },
  },
  shipping_link_pending: {
    subject: (n) => `🚚 Link do frete liberado — pedido #${n}`,
    badge: "Frete liberado",
    title: "Seu link de frete está pronto",
    intro: "O link pra pagar o frete do seu pedido já está liberado na sua conta.",
    box: { html: "Depois de pagar, informe seu nome e o ID do pedido da Shopee na página do pedido.", tone: "gold" },
    cta: { label: "Pagar o frete", url: ordersUrl },
  },
  shipping_paid: {
    subject: (n) => `Frete confirmado — pedido #${n}`,
    badge: "Frete pago",
    title: "Frete confirmado!",
    intro: "Recebemos os dados do frete. Agora vamos emitir a etiqueta e despachar o seu pedido.",
    cta: { label: "Acompanhar pedido", url: ordersUrl },
  },
  label_issued: {
    subject: (n) => `📦 Seu pedido #${n} foi enviado!`,
    badge: "Pedido enviado",
    title: "Seu pedido está a caminho!",
    intro: "A etiqueta de envio foi emitida e já está disponível na sua conta.",
    box: { html: "Confira a etiqueta na página do pedido e confirme que está tudo certo.", tone: "blue" },
    cta: { label: "Ver etiqueta", url: ordersUrl },
  },
  completed: {
    subject: (n) => `Pedido #${n} concluído — avalie e ganhe 10 PontosZ ⭐`,
    badge: "Pedido concluído",
    title: "Obrigado pela compra!",
    intro: "Seu pedido foi concluído. Conta pra gente como foi a sua experiência?",
    box: { html: `Cada avaliação aprovada vale <strong style="color:#ffd84d;">10 PontosZ</strong> — em breve trocáveis por descontos e brindes.`, tone: "gold" },
    cta: { label: "Avaliar meu pedido", url: `${SITE_URL}/minha-conta?aba=avaliacoes` },
  },
  cancelled: {
    subject: (n) => `Pedido #${n} cancelado`,
    badge: "Pedido cancelado",
    title: "Seu pedido foi cancelado",
    intro: "Se você já pagou ou acha que foi engano, fale com a gente no WhatsApp que resolvemos na hora.",
    cta: { label: "Minha conta", url: ordersUrl },
  },
};

export async function sendOrderStatusEmail(orderId: string, status: OrderStatus): Promise<void> {
  try {
    const tpl = STATUS_EMAILS[status];
    if (!tpl) return;
    const kind = `status_${status}`;
    const o = await loadOrder(orderId);
    if (!o || (await alreadySent(o.id, kind))) return;
    await sendEmail({
      kind,
      to: o.customer_email,
      orderId: o.id,
      subject: tpl.subject(o.order_number),
      html: renderEmail({
        preheader: tpl.intro,
        badge: `${tpl.badge} · #${o.order_number}`,
        title: tpl.title,
        intro: `Oi, ${firstName(o.customer_name)}! ${tpl.intro}`,
        bodyHtml: (tpl.box ? infoBox(tpl.box.html, tpl.box.tone) : "") + itemsTable(o.items, o.total),
        cta: tpl.cta,
      }),
      text: plain(tpl.subject(o.order_number), "", tpl.intro, tpl.cta ? tpl.cta.url : SITE_URL),
    });

    // Venda confirmada → aviso pra loja (igual Ocampo).
    if (status === "payment_confirmed") await sendStoreSaleEmail(o);
  } catch { /* nunca atrapalha a mudança de status */ }
}

// ── Comprovante recusado ────────────────────────────────────────────────────
export async function sendProofRejectedEmail(orderId: string, reason: string): Promise<void> {
  try {
    const o = await loadOrder(orderId);
    if (!o) return;
    await sendEmail({
      kind: "proof_rejected",
      to: o.customer_email,
      orderId: o.id,
      subject: `Precisamos de um novo comprovante — pedido #${o.order_number}`,
      html: renderEmail({
        preheader: "Seu comprovante não foi aprovado. Envie um novo pela página do pedido.",
        badge: `Pedido #${o.order_number}`,
        title: "Comprovante não aprovado",
        intro: `Oi, ${firstName(o.customer_name)}! Conferimos o comprovante que você enviou e ele não foi aprovado.`,
        bodyHtml: infoBox(`<strong style="color:#fca5a5;">Motivo:</strong> ${esc(reason)}`, "red"),
        cta: { label: "Enviar novo comprovante", url: payUrl(o) },
        note: "Seu pedido continua aberto — é só mandar o comprovante certo.",
      }),
      text: plain(`Comprovante não aprovado — pedido #${o.order_number}`, `Motivo: ${reason}`, "Envie um novo:", payUrl(o)),
    });
  } catch { /* nunca atrapalha */ }
}

// ── Avisos pra loja ─────────────────────────────────────────────────────────
async function sendStoreSaleEmail(o: OrderForEmail): Promise<void> {
  const to = await storeEmail();
  if (!to || (await alreadySent(o.id, "store_sale"))) return;
  await sendEmail({
    kind: "store_sale",
    to,
    orderId: o.id,
    subject: `💰 Venda confirmada: ${money(o.total)} — pedido #${o.order_number}`,
    html: renderEmail({
      preheader: `${o.customer_name} · ${money(o.total)}`,
      badge: "Venda confirmada",
      title: `Pedido #${o.order_number}`,
      intro: `<strong style="color:#ffffff;">${esc(o.customer_name)}</strong><br>${esc(o.customer_email)} · ${esc(o.customer_phone ?? "")}<br>Pagamento: ${o.payment_method === "card" ? "Cartão" : "Pix"}`,
      bodyHtml: itemsTable(o.items, o.total),
      cta: { label: "Abrir no painel", url: `${SITE_URL}/admin/pedidos/${o.id}` },
    }),
    text: plain(`Venda confirmada — pedido #${o.order_number}`, `Cliente: ${o.customer_name} (${o.customer_email})`, `Total: ${money(o.total)}`),
  });
}

export async function sendStoreProofEmail(orderId: string): Promise<void> {
  try {
    const o = await loadOrder(orderId);
    const to = await storeEmail();
    if (!o || !to) return;
    await sendEmail({
      kind: "store_proof",
      to,
      orderId: o.id,
      subject: `🧾 Comprovante pra analisar — pedido #${o.order_number} (${money(o.total)})`,
      html: renderEmail({
        preheader: `${o.customer_name} enviou o comprovante.`,
        badge: "Comprovante enviado",
        title: `Pedido #${o.order_number}`,
        intro: `<strong style="color:#ffffff;">${esc(o.customer_name)}</strong> enviou o comprovante (${o.payment_method === "card" ? "cartão" : "Pix"}). Confira e aprove ou recuse no painel.`,
        bodyHtml: itemsTable(o.items, o.total),
        cta: { label: "Analisar comprovante", url: `${SITE_URL}/admin/pedidos/${o.id}` },
      }),
      text: plain(`Comprovante pra analisar — pedido #${o.order_number}`, `${SITE_URL}/admin/pedidos/${o.id}`),
    });
  } catch { /* nunca atrapalha */ }
}

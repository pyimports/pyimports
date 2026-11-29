// wa.me exige o número COM o código do país. Número brasileiro salvo sem o
// 55 (10 ou 11 dígitos, ex. 19982117771) ganha o 55 aqui — senão o WhatsApp
// lia como número de outro país.
export function waPhone(phone: string): string {
  const d = String(phone ?? "").replace(/\D/g, "");
  return d.length === 10 || d.length === 11 ? `55${d}` : d;
}


interface WhatsAppOrderData {
  orderNumber: string;
  customerName: string;
  items: { name: string; quantity: number; unitPrice?: number }[];
  total: number;
  storePhone: string;
}

interface WhatsAppSupportData {
  customerName?: string;
  productName?: string;
  storePhone: string;
}

export const generateOrderWhatsAppLink = ({
  orderNumber,
  customerName,
  items,
  total,
  storePhone,
}: WhatsAppOrderData): string => {
  const itemsList = items
    .map((i) =>
      i.unitPrice !== undefined
        ? `• ${i.name} × ${i.quantity} (R$ ${i.unitPrice.toFixed(2).replace(".", ",")} cada)`
        : `• ${i.name} × ${i.quantity}`
    )
    .join("\n");
  const text = `Olá! Sou ${customerName} e fiz o pedido *${orderNumber}*.

${itemsList}

*Total: R$ ${total.toFixed(2).replace(".", ",")}*

Gostaria de mais informações sobre meu pedido.`;
  return `https://wa.me/${waPhone(storePhone)}?text=${encodeURIComponent(text)}`;
};

export const generateSupportWhatsAppLink = ({
  customerName,
  productName,
  storePhone,
}: WhatsAppSupportData): string => {
  const text = productName
    ? `Olá! ${customerName ? `Sou ${customerName} e t` : "T"}enho uma dúvida sobre o produto *${productName}*.`
    : `Olá! ${customerName ? `Sou ${customerName} e p` : "P"}reciso de ajuda.`;
  return `https://wa.me/${waPhone(storePhone)}?text=${encodeURIComponent(text)}`;
};

export const generateStatusWhatsAppLink = ({
  orderNumber,
  customerName,
  newStatus,
  storePhone,
}: {
  orderNumber: string;
  customerName: string;
  newStatus: string;
  storePhone: string;
}): string => {
  const statusMessages: Record<string, string> = {
    payment_confirmed: `Olá ${customerName}! Confirmamos o pagamento do seu pedido *${orderNumber}*. Em breve vamos separar seu pedido! 📦`,
    awaiting_separation: `Olá ${customerName}! Seu pedido *${orderNumber}* está sendo separado! 🔄`,
    shipped: `Olá ${customerName}! Seu pedido *${orderNumber}* foi enviado! 🚚 Em breve você receberá o código de rastreamento.`,
    delivered: `Olá ${customerName}! Confirmamos a entrega do seu pedido *${orderNumber}*. Esperamos que goste! ✅`,
  };
  const text =
    statusMessages[newStatus] ||
    `Olá ${customerName}! Atualização sobre seu pedido *${orderNumber}*.`;
  return `https://wa.me/${waPhone(storePhone)}?text=${encodeURIComponent(text)}`;
};

export const generateStoreWhatsAppLink = (storePhone: string, message?: string): string =>
  message
    ? `https://wa.me/${waPhone(storePhone)}?text=${encodeURIComponent(message)}`
    : `https://wa.me/${waPhone(storePhone)}`;

interface WhatsAppProductPurchaseData {
  productName: string;
  colorName?: string;
  size?: string;
  quantity: number;
  total: number;
  storePhone: string;
}

// Mensagem de intenção de compra de UM produto (PDP) — diferente de
// generateSupportWhatsAppLink (dúvida genérica): já inclui cor/tamanho
// escolhidos, quantidade e valor, pra o atendimento já saber exatamente o
// que o cliente quer comprar.
export const generateProductPurchaseWhatsAppLink = ({
  productName,
  colorName,
  size,
  quantity,
  total,
  storePhone,
}: WhatsAppProductPurchaseData): string => {
  const lines = ["Olá, tenho interesse neste produto:", "", `Produto: ${productName}`];
  if (colorName) lines.push(`Cor: ${colorName}`);
  if (size) lines.push(`Tamanho: ${size}`);
  lines.push(`Quantidade: ${quantity}`);
  lines.push(`Valor: R$ ${total.toFixed(2).replace(".", ",")}`);
  const text = lines.join("\n");
  return `https://wa.me/${waPhone(storePhone)}?text=${encodeURIComponent(text)}`;
};

// ── Compra no cartão de crédito (via vendedora no WhatsApp) ─────────────────
// "Bom dia" / "Boa tarde" / "Boa noite" pelo horário de Brasília.
export function brazilGreeting(date: Date = new Date()): string {
  const hour = Number(
    new Intl.DateTimeFormat("en-US", { timeZone: "America/Sao_Paulo", hour: "2-digit", hour12: false }).format(date)
  ) % 24;
  if (hour >= 5 && hour < 12) return "Bom dia";
  if (hour >= 12 && hour < 18) return "Boa tarde";
  return "Boa noite";
}

export interface CardOrderMessageItem {
  name: string;
  quantity: number;
  detail?: string; // ex: "Cor: Preto · Tam: M"
}

export function buildCardOrderMessage(params: {
  orderNumber?: string;
  customerName?: string;
  customerEmail?: string;
  items: CardOrderMessageItem[];
  installments: number;
  total: number;
  greeting?: string;
}): string {
  const money = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const lines: string[] = [];
  lines.push(`${params.greeting ?? brazilGreeting()}!`);
  lines.push("");
  lines.push("Gostaria de fazer uma compra no *cartão de crédito*.");
  lines.push("");
  // Sem emojis: o WhatsApp Web/Desktop troca emoji fora do BMP por "�" quando
  // a mensagem vem por link wa.me. Só negrito e "•", que aparecem sempre.
  if (params.orderNumber) lines.push(`*Pedido:* #${params.orderNumber}`);
  if (params.customerName?.trim()) lines.push(`*Nome:* ${params.customerName.trim()}`);
  if (params.customerEmail?.trim()) lines.push(`*E-mail:* ${params.customerEmail.trim()}`);
  if (params.orderNumber || params.customerName?.trim() || params.customerEmail?.trim()) lines.push("");
  lines.push("*Produtos:*");
  for (const item of params.items) {
    lines.push(`• ${item.quantity}x ${item.name}${item.detail ? ` (${item.detail})` : ""}`);
  }
  lines.push("");
  lines.push(`*Parcelas:* ${params.installments}x`);
  lines.push(`*Valor do pedido:* ${money(params.total)}`);
  lines.push("");
  lines.push("Aguardo o link de pagamento. Obrigado!");
  return lines.join("\n");
}

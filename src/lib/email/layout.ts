import { SITE_URL, STORE_NAME } from "@/lib/site";

// Modelo visual dos e-mails: azul-escuro + dourado, com a logo. Feito com
// tabelas e estilos inline (é o que funciona em Gmail, Outlook e celular).

export function esc(value: string | null | undefined): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function money(v: number): string {
  return Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

export interface EmailBlock {
  preheader: string;      // texto que aparece na lista de e-mails, ao lado do assunto
  badge?: string;         // etiqueta pequena acima do título
  title: string;
  intro: string;          // HTML já escapado
  bodyHtml?: string;      // conteúdo extra (tabela de itens, motivo, etc.)
  cta?: { label: string; url: string };
  note?: string;          // HTML já escapado, texto menor abaixo do botão
}

export function renderEmail(b: EmailBlock): string {
  const button = b.cta
    ? `<tr><td align="center" style="padding:8px 32px 8px;">
         <a href="${b.cta.url}" target="_blank" style="display:inline-block;background:#f2b705;background-image:linear-gradient(#ffd84d,#f2b705);color:#1a1200;font-weight:800;font-size:15px;text-decoration:none;padding:14px 30px;border-radius:12px;">${esc(b.cta.label)}</a>
       </td></tr>`
    : "";
  return `<!DOCTYPE html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><title>${esc(b.title)}</title></head>
<body style="margin:0;padding:0;background:#0a0d1f;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(b.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#0a0d1f;">
  <tr><td align="center" style="padding:32px 12px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;font-family:'Segoe UI',Arial,Helvetica,sans-serif;">
      <tr><td align="center" style="padding:0 0 22px;">
        <a href="${SITE_URL}" target="_blank"><img src="${SITE_URL}/email-logo.png" width="200" alt="${STORE_NAME}" style="display:block;width:200px;height:auto;border:0;"></a>
      </td></tr>
      <tr><td style="background:#121838;border:1px solid #2a3470;border-radius:20px;overflow:hidden;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr><td style="height:4px;background:#f2b705;background-image:linear-gradient(90deg,#3b82f6,#f2b705,#3b82f6);font-size:0;line-height:0;">&nbsp;</td></tr>
          <tr><td style="padding:30px 32px 8px;">
            ${b.badge ? `<p style="margin:0 0 10px;font-size:11px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:#ffd84d;">${esc(b.badge)}</p>` : ""}
            <h1 style="margin:0 0 12px;font-size:24px;line-height:1.25;color:#ffffff;font-weight:800;">${esc(b.title)}</h1>
            <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#c4cbe3;">${b.intro}</p>
            ${b.bodyHtml ?? ""}
          </td></tr>
          ${button}
          ${b.note ? `<tr><td style="padding:10px 32px 0;"><p style="margin:0;font-size:12px;line-height:1.6;color:#8f9abd;text-align:center;">${b.note}</p></td></tr>` : ""}
          <tr><td style="padding:26px 32px 30px;"></td></tr>
        </table>
      </td></tr>
      <tr><td align="center" style="padding:22px 16px 0;font-size:12px;line-height:1.7;color:#6f7aa0;">
        <strong style="color:#ffd84d;">${STORE_NAME}</strong> · Importados premium com entrega discreta<br>
        <a href="${SITE_URL}/minha-conta" target="_blank" style="color:#8fb4ff;text-decoration:none;">Minha conta</a>
        &nbsp;·&nbsp;
        <a href="${SITE_URL}" target="_blank" style="color:#8fb4ff;text-decoration:none;">Visitar a loja</a><br>
        <span style="color:#4f5a80;">Você recebeu este e-mail porque tem uma conta ou um pedido na ${STORE_NAME}.</span>
      </td></tr>
    </table>
  </td></tr>
</table>
</body></html>`;
}

export function itemsTable(items: { name: string; quantity: number; subtotal?: number }[], total: number): string {
  const rows = items
    .map(
      (i) => `<tr>
        <td style="padding:10px 0;border-bottom:1px solid #26306b;font-size:14px;color:#e8ecf7;">${i.quantity}x ${esc(i.name)}</td>
        <td align="right" style="padding:10px 0;border-bottom:1px solid #26306b;font-size:14px;color:#c4cbe3;white-space:nowrap;">${i.subtotal != null ? money(i.subtotal) : ""}</td>
      </tr>`
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;background:#0e1330;border:1px solid #26306b;border-radius:14px;">
    <tr><td style="padding:6px 18px 4px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${rows}
        <tr><td style="padding:12px 0 8px;font-size:14px;font-weight:700;color:#ffffff;">Total</td>
            <td align="right" style="padding:12px 0 8px;font-size:18px;font-weight:800;color:#ffd84d;">${money(total)}</td></tr>
      </table>
    </td></tr>
  </table>`;
}

export function infoBox(html: string, tone: "gold" | "red" | "blue" = "gold"): string {
  const c = { gold: ["#2a2410", "#f2b705"], red: ["#2a1218", "#ef4444"], blue: ["#0f1d40", "#3b82f6"] }[tone];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;">
    <tr><td style="background:${c[0]};border:1px solid ${c[1]};border-radius:12px;padding:14px 16px;font-size:14px;line-height:1.6;color:#e8ecf7;">${html}</td></tr>
  </table>`;
}

// Pix "copia e cola" estático (BR Code, padrão EMV do Banco Central) gerado
// pelo próprio site com a chave da loja — sem gateway nenhum. Já vem com o
// valor exato do pedido e o número do pedido no identificador (txid), então
// o cliente só confirma no app do banco. O mesmo texto vira o QR Code.

export type PixKeyType = "cpf" | "cnpj" | "email" | "telefone" | "aleatoria";

export const PIX_KEY_TYPE_LABELS: Record<PixKeyType, string> = {
  cpf: "CPF",
  cnpj: "CNPJ",
  email: "E-mail",
  telefone: "Telefone",
  aleatoria: "Chave aleatória",
};

// Deixa a chave no formato que o Banco Central exige dentro do BR Code.
export function normalizePixKey(type: PixKeyType, raw: string): string | { error: string } {
  const value = raw.trim();
  const digits = value.replace(/\D/g, "");
  switch (type) {
    case "cpf":
      return digits.length === 11 ? digits : { error: "CPF precisa ter 11 números." };
    case "cnpj":
      return digits.length === 14 ? digits : { error: "CNPJ precisa ter 14 números." };
    case "email":
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value) ? value.toLowerCase() : { error: "E-mail inválido." };
    case "telefone": {
      const local = digits.startsWith("55") && digits.length >= 12 ? digits.slice(2) : digits;
      return local.length === 10 || local.length === 11 ? `+55${local}` : { error: "Telefone com DDD, ex: (11) 99999-9999." };
    }
    case "aleatoria":
      return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
        ? value.toLowerCase()
        : { error: "Chave aleatória inválida (formato xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx)." };
  }
}

// Descobre o tipo de uma chave já salva (só pra mostrar no admin).
export function detectPixKeyType(key: string): PixKeyType {
  if (key.includes("@")) return "email";
  if (key.startsWith("+")) return "telefone";
  if (/^\d{14}$/.test(key)) return "cnpj";
  if (/^\d{11}$/.test(key)) return "cpf";
  return "aleatoria";
}

// Nome/cidade no BR Code: sem acento, só caracteres simples, limite de tamanho.
export function sanitizePixText(text: string, max: number): string {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .toUpperCase()
    .slice(0, max);
}

function field(id: string, value: string): string {
  return id + String(value.length).padStart(2, "0") + value;
}

// CRC16-CCITT (polinômio 0x1021, valor inicial 0xFFFF) — exigido no fim do BR Code.
function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let b = 0; b < 8; b++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

export function buildPixBrCode(params: {
  key: string;
  receiverName: string;
  city: string;
  amount: number;
  txid?: string;
}): string {
  const name = sanitizePixText(params.receiverName, 25) || "LOJA";
  const city = sanitizePixText(params.city, 15) || "SAO PAULO";
  const txid = (params.txid ?? "").replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "***";
  const amount = Math.max(0, Number(params.amount) || 0).toFixed(2);

  const merchantAccount = field("00", "br.gov.bcb.pix") + field("01", params.key);

  const payload =
    field("00", "01") +
    field("26", merchantAccount) +
    field("52", "0000") +
    field("53", "986") +
    field("54", amount) +
    field("58", "BR") +
    field("59", name) +
    field("60", city) +
    field("62", field("05", txid)) +
    "6304";

  return payload + crc16(payload);
}

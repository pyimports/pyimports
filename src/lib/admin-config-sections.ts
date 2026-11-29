// Subcategorias de Admin → Configurações (menu lateral + página). Cada uma
// abre só o seu conteúdo: /admin/configuracoes?aba=<id>.

export type ConfigSectionId =
  | "loja"
  | "whatsapp"
  | "manutencao"
  | "pix"
  | "dolar"
  | "seguro"
  | "frete"
  | "equipe";

export interface ConfigSection {
  id: ConfigSectionId;
  label: string;
  description: string;
}

export const CONFIG_GROUPS: { label: string; sections: ConfigSection[] }[] = [
  {
    label: "Loja",
    sections: [
      { id: "loja", label: "Dados da loja", description: "Nome, e-mail de contato, endereço e CNPJ/CPF." },
      { id: "whatsapp", label: "WhatsApp", description: "Número que recebe os clientes e a mensagem padrão." },
      { id: "manutencao", label: "Manutenção", description: "Tira a loja do ar temporariamente." },
    ],
  },
  {
    label: "Vendas",
    sections: [
      { id: "pix", label: "Pix da loja", description: "Chave que recebe os pagamentos (QR Code + comprovante)." },
      { id: "dolar", label: "Preço em dólar", description: "Cotação e preços calculados a partir do dólar." },
      { id: "seguro", label: "Seguro da mercadoria", description: "Porcentagem cobrada quando o cliente ativa o seguro." },
    ],
  },
  {
    label: "Envio",
    sections: [
      { id: "frete", label: "Frete (Shopee)", description: "Links de pagamento do frete e horário de liberação." },
    ],
  },
  {
    label: "Equipe",
    sections: [
      { id: "equipe", label: "Usuários do painel", description: "Quem acessa o admin e com qual permissão." },
    ],
  },
];

export const CONFIG_SECTIONS: ConfigSection[] = CONFIG_GROUPS.flatMap((g) => g.sections);

export function resolveConfigSection(value: string | string[] | undefined): ConfigSectionId {
  const v = Array.isArray(value) ? value[0] : value;
  return (CONFIG_SECTIONS.find((s) => s.id === v)?.id ?? "loja") as ConfigSectionId;
}

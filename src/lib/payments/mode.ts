// Modo de pagamento ativo do site inteiro — usado tanto no server
// (getPaymentProvider) quanto no client (PagamentoClient), por isso fica
// isolado num arquivo sem imports de servidor.
//
// "pix_direto" (atual): sem gateway. O cliente paga um Pix direto na chave
// da loja (QR Code + copia e cola gerados pelo site com o valor exato) e
// envia o comprovante na página de pagamento; um admin aprova ou recusa no
// painel do pedido. Ver pix-direct-provider.ts e migração 047.
//
// "manual": o pedido só é registrado; o link de pagamento é enviado pelo
// WhatsApp e a confirmação é manual.
//
// "gateway": usa o gateway configurado (SupraPay/PicPay) com Pix embutido.
export const PAYMENT_MODE: "pix_direto" | "manual" | "gateway" = "pix_direto";

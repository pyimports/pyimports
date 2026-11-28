// Onde a cotação/botão USD-BRL aparece: só nas páginas de vitrine. No
// carrinho, checkout, pagamento e pedido os valores são sempre em reais
// (é o que o cliente paga no Pix) — lá o botão não faria nada e confundiria.
// Usado pelo header (client) e pelos layouts (espaço da faixa no celular).
export function showsCurrencyUi(pathname: string): boolean {
  return !/^\/(carrinho|checkout|pagamento|pedido-confirmado|acompanhar-pedido|admin)(\/|$)/.test(pathname);
}

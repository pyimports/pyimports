// Regras do prazo da promoção — compartilhadas pelo form de produto e pela
// Área de Desconto (mesmas da Loja Ocampos).
export function validatePromotionWindow(data: {
  promotional_starts_at?: string | null;
  promotional_ends_at?: string | null;
}): string | null {
  if (data.promotional_starts_at && data.promotional_ends_at) {
    if (new Date(data.promotional_ends_at).getTime() <= new Date(data.promotional_starts_at).getTime()) {
      return "O fim da promoção precisa ser depois do início.";
    }
  }
  return null;
}

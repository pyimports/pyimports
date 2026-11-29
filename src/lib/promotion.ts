// Única fonte de verdade pra decidir se um produto "está em promoção
// agora" — usado tanto pra exibição (fita, cronômetro, categoria
// Promoções) quanto pelo preço de verdade cobrado no checkout (ver
// resolveBasePrice em lib/pricing.ts, que troca pro price_promotional
// exatamente enquanto isPromotionLive for true).
export interface PromotionWindow {
  promotional_active: boolean;
  promotional_starts_at?: string | null;
  promotional_ends_at?: string | null;
}

export function isPromotionLive(product: PromotionWindow, now: Date = new Date()): boolean {
  if (!product.promotional_active) return false;
  const t = now.getTime();
  if (product.promotional_starts_at && t < new Date(product.promotional_starts_at).getTime()) return false;
  if (product.promotional_ends_at && t > new Date(product.promotional_ends_at).getTime()) return false;
  return true;
}

export interface PromotionCountdownParts {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
}

// null quando não há prazo definido ou o prazo já passou.
export function getPromotionCountdown(
  endsAt: string | null | undefined,
  now: Date = new Date()
): PromotionCountdownParts | null {
  if (!endsAt) return null;
  const totalMs = new Date(endsAt).getTime() - now.getTime();
  if (totalMs <= 0) return null;

  const totalMinutes = Math.floor(totalMs / 60_000);
  const days = Math.floor(totalMinutes / (24 * 60));
  const hours = Math.floor((totalMinutes % (24 * 60)) / 60);
  const minutes = totalMinutes % 60;

  return { totalMs, days, hours, minutes };
}

// "2d 14h 32min" / "14h 32min" / "32min" — sempre omite unidades zeradas
// à esquerda, nunca mostra "0d".
export function formatPromotionCountdown(parts: PromotionCountdownParts): string {
  const { days, hours, minutes } = parts;
  if (days > 0) return `${days}d ${hours}h ${minutes}min`;
  if (hours > 0) return `${hours}h ${minutes}min`;
  return `${minutes}min`;
}

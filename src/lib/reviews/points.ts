// PontosZ — fora do "use server" (não pode virar ação pública).
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Svc = any;

export const POINTS_PER_REVIEW = 10;

// Chamado quando o admin aprova uma avaliação. Idempotente (review_id único).
export async function awardReviewPoints(service: Svc, reviewId: string): Promise<void> {
  const { data: review } = await service
    .from("customer_reviews")
    .select("id, order_number, customer_id, order_id, is_manual")
    .eq("id", reviewId)
    .maybeSingle();
  if (!review || review.is_manual) return;
  let customerId: string | null = review.customer_id;
  if (!customerId && review.order_id) {
    const { data: o } = await service.from("orders").select("customer_id").eq("id", review.order_id).maybeSingle();
    customerId = o?.customer_id ?? null;
  }
  if (!customerId) return;
  await service.from("customer_points").upsert(
    { customer_id: customerId, points: POINTS_PER_REVIEW, reason: `Avaliação aprovada — pedido #${review.order_number}`, review_id: review.id },
    { onConflict: "review_id", ignoreDuplicates: true }
  );
}

"use server";

// Avaliações pela "Minha conta" + PontosZ.
// - Só pedido CONCLUÍDO (status completed) da própria conta pode ser avaliado.
// - Fotos (até 4) e vídeos (até 2) sobem direto pro storage com URL
//   assinada (vídeo passa do limite de corpo da Vercel).
// - Entra como "pending"; o admin aprova em Admin → Avaliações. Ao aprovar,
//   o cliente ganha 10 PontosZ (ver awardReviewPoints).

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createUntypedServiceClient } from "@/lib/supabase/untyped";
import { brasiliaToday } from "@/lib/timezone";
import { routes } from "@/lib/routes";


const IMAGE_BUCKET = "customer-review-images";
const VIDEO_BUCKET = "customer-review-videos";
const MAX_IMAGES = 4;
const MAX_VIDEOS = 2;
const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/3gpp"];

export interface ReviewableOrderItem {
  name: string;
  quantity: number;
  image?: string;
}

export interface MyReviewableOrder {
  id: string;
  order_number: string;
  completed_at: string;
  items: ReviewableOrderItem[];
}

export interface MyReview {
  id: string;
  order_number: string;
  rating: number;
  description: string;
  status: "pending" | "approved" | "rejected";
  created_at: string;
  images: string[];
  videos: string[];
  points_awarded: boolean;
}

export interface MyPointsEntry {
  id: string;
  points: number;
  reason: string;
  created_at: string;
}

export interface MyReviewsData {
  points: number;
  history: MyPointsEntry[];
  reviewable: MyReviewableOrder[];
  reviews: MyReview[];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Svc = any;

async function getMyCustomer(): Promise<{ ids: string[]; primaryId: string | null; name: string } | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return null;
  const service = createUntypedServiceClient();
  const { data } = await service
    .from("customers")
    .select("id, name, auth_user_id")
    .or(`auth_user_id.eq.${user.id},email.eq.${user.email.toLowerCase()}`);
  const rows = (data ?? []) as { id: string; name: string; auth_user_id: string | null }[];
  if (rows.length === 0) return { ids: [], primaryId: null, name: "" };
  const primary = rows.find((r) => r.auth_user_id === user.id) ?? rows[0];
  return { ids: rows.map((r) => r.id), primaryId: primary.id, name: primary.name };
}

async function loadOwnedCompletedOrder(service: Svc, customerIds: string[], orderId: string) {
  const { data: order } = await service
    .from("orders")
    .select("id, order_number, status, customer_id, customer_name, payment_confirmed_at, created_at, order_items ( product_name, quantity )")
    .eq("id", orderId)
    .maybeSingle();
  if (!order || !customerIds.includes(order.customer_id)) return { error: "Pedido não encontrado." as const };
  if (order.status !== "completed") return { error: "Só dá pra avaliar pedidos concluídos." as const };
  const { data: existing } = await service.from("customer_reviews").select("id").eq("order_id", order.id).maybeSingle();
  if (existing) return { error: "Esse pedido já foi avaliado." as const };
  return { order };
}

export async function getMyReviewsData(): Promise<MyReviewsData | { error: string }> {
  const me = await getMyCustomer();
  if (!me) return { error: "Entre na sua conta." };
  if (me.ids.length === 0) return { points: 0, history: [], reviewable: [], reviews: [] };
  const service = createUntypedServiceClient();

  const [{ data: orders }, { data: reviews }, { data: points }] = await Promise.all([
    service
      .from("orders")
      .select("id, order_number, status, updated_at, created_at, order_items ( product_name, quantity, product_image )")
      .in("customer_id", me.ids)
      .order("created_at", { ascending: false }),
    service
      .from("customer_reviews")
      .select("id, order_id, order_number, rating, description, status, created_at, images, videos, customer_id")
      .in("customer_id", me.ids)
      .order("created_at", { ascending: false }),
    service
      .from("customer_points")
      .select("id, points, reason, created_at, review_id")
      .in("customer_id", me.ids)
      .order("created_at", { ascending: false }),
  ]);

  // Avaliações antigas (antes da conta) ficam ligadas só ao pedido.
  const allOrderIds = ((orders ?? []) as { id: string }[]).map((o) => o.id);
  let legacy: unknown[] = [];
  if (allOrderIds.length > 0) {
    const { data } = await service
      .from("customer_reviews")
      .select("id, order_id, order_number, rating, description, status, created_at, images, videos, customer_id")
      .in("order_id", allOrderIds)
      .is("customer_id", null);
    legacy = data ?? [];
  }
  const myReviews = ([...(reviews ?? []), ...legacy] as {
    id: string; order_id: string | null; order_number: string; rating: number; description: string;
    status: MyReview["status"]; created_at: string; images: string[] | null; videos: string[] | null; customer_id: string | null;
  }[]).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const reviewedOrderIds = new Set(myReviews.map((r) => r.order_id).filter(Boolean));
  const awarded = new Set(((points ?? []) as { review_id: string | null }[]).map((p) => p.review_id).filter(Boolean));

  const reviewable: MyReviewableOrder[] = ((orders ?? []) as {
    id: string; order_number: string; status: string; updated_at: string; created_at: string;
    order_items: { product_name: string; quantity: number; product_image: string | null }[] | null;
  }[])
    .filter((o) => o.status === "completed" && !reviewedOrderIds.has(o.id))
    .map((o) => ({
      id: o.id,
      order_number: o.order_number,
      completed_at: o.updated_at ?? o.created_at,
      items: (o.order_items ?? []).map((i) => ({ name: i.product_name, quantity: i.quantity, image: i.product_image ?? undefined })),
    }));

  const history = ((points ?? []) as MyPointsEntry[]).map((p) => ({ id: p.id, points: p.points, reason: p.reason, created_at: p.created_at }));
  return {
    points: history.reduce((s, p) => s + p.points, 0),
    history,
    reviewable,
    reviews: myReviews.map((r) => ({
      id: r.id,
      order_number: r.order_number,
      rating: Number(r.rating),
      description: r.description,
      status: r.status,
      created_at: r.created_at,
      images: r.images ?? [],
      videos: r.videos ?? [],
      points_awarded: awarded.has(r.id),
    })),
  };
}

export interface ReviewMediaRequest {
  name: string;
  type: string;
  size: number;
}

export async function signReviewMediaUploads(
  orderId: string,
  files: ReviewMediaRequest[]
): Promise<{ error?: string; uploads?: { kind: "image" | "video"; signedUrl: string; publicUrl: string }[] }> {
  const me = await getMyCustomer();
  if (!me || me.ids.length === 0) return { error: "Entre na sua conta." };
  const service = createUntypedServiceClient();
  const owned = await loadOwnedCompletedOrder(service, me.ids, orderId);
  if ("error" in owned) return { error: owned.error };

  const images = files.filter((f) => IMAGE_TYPES.includes(f.type));
  const videos = files.filter((f) => VIDEO_TYPES.includes(f.type));
  if (images.length + videos.length !== files.length) return { error: "Envie fotos (JPG, PNG, WEBP) ou vídeos (MP4, MOV, WEBM)." };
  if (images.length > MAX_IMAGES) return { error: `Máximo de ${MAX_IMAGES} fotos.` };
  if (videos.length > MAX_VIDEOS) return { error: `Máximo de ${MAX_VIDEOS} vídeos.` };
  if (images.some((f) => f.size > MAX_IMAGE_BYTES)) return { error: "Foto muito grande — máximo 10 MB." };
  if (videos.some((f) => f.size > MAX_VIDEO_BYTES)) return { error: "Vídeo muito grande — máximo 50 MB." };

  const uploads: { kind: "image" | "video"; signedUrl: string; publicUrl: string }[] = [];
  for (const f of files) {
    const kind = VIDEO_TYPES.includes(f.type) ? "video" : "image";
    const bucket = kind === "video" ? VIDEO_BUCKET : IMAGE_BUCKET;
    const ext = (f.name.split(".").pop() ?? (kind === "video" ? "mp4" : "jpg")).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 5) || "bin";
    const path = `${orderId}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
    const { data, error } = await service.storage.from(bucket).createSignedUploadUrl(path);
    if (error || !data) return { error: "Não foi possível preparar o envio. Tente de novo." };
    uploads.push({ kind, signedUrl: data.signedUrl, publicUrl: service.storage.from(bucket).getPublicUrl(path).data.publicUrl });
  }
  return { uploads };
}

export async function submitAccountReview(input: {
  orderId: string;
  rating: number;
  description: string;
  images: string[];
  videos: string[];
}): Promise<{ error?: string; ok?: true }> {
  const me = await getMyCustomer();
  if (!me || me.ids.length === 0) return { error: "Entre na sua conta." };
  if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) return { error: "Escolha como foi sua experiência." };
  const description = input.description.trim();
  if (description.length < 5) return { error: "Conte um pouco mais sobre sua experiência." };
  if (description.length > 1500) return { error: "Texto muito longo (máximo 1500 caracteres)." };
  if (input.images.length > MAX_IMAGES || input.videos.length > MAX_VIDEOS) return { error: "Muitos arquivos." };

  const service = createUntypedServiceClient();
  const owned = await loadOwnedCompletedOrder(service, me.ids, input.orderId);
  if ("error" in owned) return { error: owned.error };
  const order = owned.order;

  // Só aceita arquivos enviados pra ESTE pedido, nos buckets das avaliações.
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL!.replace(/\/$/, "");
  const okUrl = (url: string, bucket: string) => url.startsWith(`${base}/storage/v1/object/public/${bucket}/${order.id}/`);
  if (!input.images.every((u) => okUrl(u, IMAGE_BUCKET)) || !input.videos.every((u) => okUrl(u, VIDEO_BUCKET))) {
    return { error: "Arquivo inválido. Envie as fotos/vídeos de novo." };
  }

  const { error } = await service.from("customer_reviews").insert({
    order_id: order.id,
    customer_id: order.customer_id,
    customer_name: order.customer_name,
    order_number: order.order_number,
    rating: input.rating,
    recommends: input.rating >= 4,
    purchase_date: order.payment_confirmed_at ?? order.created_at,
    delivery_date: brasiliaToday(),
    description,
    products: (order.order_items ?? []).map((i: { product_name: string; quantity: number }) => ({ name: i.product_name, quantity: i.quantity })),
    images: input.images,
    videos: input.videos,
    status: "pending",
  });
  if (error) {
    if (error.code === "23505") return { error: "Esse pedido já foi avaliado." };
    return { error: "Não foi possível enviar sua avaliação. Tente novamente." };
  }

  revalidatePath(routes.admin.avaliacoes);
  return { ok: true };
}

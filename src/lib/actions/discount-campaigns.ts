"use server";

// "Área de Desconto" do admin (igual Loja Ocampos): aplica um mesmo preço
// promocional + prazo opcional a VÁRIOS produtos de uma vez. Grava direto
// nos mesmos campos do form de produto (price_promotional,
// promotional_active, promotional_starts_at/ends_at) — a loja
// (resolveBasePrice/isPromotionLive) nem sabe se o valor veio daqui.
// As tabelas discount_campaigns/discount_campaign_products são só o
// controle de quais produtos pertencem a qual promoção nomeada.
// Migração: supabase/migrations/046_promotions_and_discount_campaigns.sql

import { revalidatePath } from "next/cache";
import { requireAdmin, requireAdminWrite } from "@/lib/auth/admin-guard";
import { createUsdServiceClient, syncUsdBaseForProduct } from "@/lib/usd/usdEngine";
import { validatePromotionWindow } from "@/lib/validation/promotion";

type Service = ReturnType<typeof createUsdServiceClient>;

async function requireWrite(): Promise<Service | { error: string }> {
  const guard = await requireAdminWrite();
  if ("error" in guard) return { error: guard.error };
  return createUsdServiceClient();
}

// ── Types ───────────────────────────────────────────────────────────────────

export interface AdminDiscountCampaign {
  id: string;
  name: string;
  price_pix_promotional: number;
  active: boolean;
  starts_at: string | null;
  ends_at: string | null;
  created_at: string;
  updated_at: string;
  products: { id: string; name: string }[];
}

// Tudo string pra binding com inputs. startsAt/endsAt chegam JÁ em ISO
// (convertidos no NAVEGADOR, no fuso do admin) — nunca converter
// datetime-local aqui, que roda em UTC na Vercel.
export interface DiscountCampaignFormInput {
  name: string;
  pricePix: string;
  active: boolean;
  startsAt: string;
  endsAt: string;
  productIds: string[];
}

function validate(input: DiscountCampaignFormInput): string | null {
  if (!input.name.trim()) return "Dê um nome pra essa promoção (ex: Black Friday Tirzepatidas).";
  if (input.productIds.length === 0) return "Selecione pelo menos um produto.";

  const pricePix = parseFloat(input.pricePix);
  if (!input.pricePix.trim() || isNaN(pricePix) || pricePix <= 0) {
    return "Informe o Preço Pix promocional (obrigatório).";
  }

  // Fim no passado: a limpeza automática desligaria a promoção segundos
  // depois de salvar, dando a impressão de que "não salvou".
  if (input.endsAt && new Date(input.endsAt).getTime() <= Date.now()) {
    return "O fim da promoção não pode ser no passado.";
  }

  return validatePromotionWindow({
    promotional_starts_at: input.startsAt || null,
    promotional_ends_at:   input.endsAt   || null,
  });
}

function revalidateStore() {
  revalidatePath("/admin/descontos");
  revalidatePath("/admin/produtos");
  revalidatePath("/promocoes");
  revalidatePath("/produtos/[slug]", "page");
  revalidatePath("/categoria/[slug]", "page");
  revalidatePath("/");
}

// Preço em dólar (quando ligado) usa o preço em reais como referência —
// re-sincroniza depois de mexer no preço promocional em massa.
async function syncUsd(productIds: string[]) {
  await Promise.all(productIds.map((id) => syncUsdBaseForProduct(id)));
}

// ── Leitura ─────────────────────────────────────────────────────────────────

export async function listDiscountCampaigns(): Promise<AdminDiscountCampaign[]> {
  await requireAdmin();
  const service = createUsdServiceClient();

  const { data: campaigns, error } = await service
    .from("discount_campaigns")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw new Error(error.message);
  if (!campaigns || campaigns.length === 0) return [];

  const { data: links } = await service
    .from("discount_campaign_products")
    .select("campaign_id, product_id, products (id, name)")
    .in("campaign_id", campaigns.map((c) => c.id));

  const productsByCampaign = new Map<string, { id: string; name: string }[]>();
  (links ?? []).forEach((row) => {
    const product = row.products as unknown as { id: string; name: string } | null;
    if (!product) return;
    const list = productsByCampaign.get(row.campaign_id) ?? [];
    list.push({ id: product.id, name: product.name });
    productsByCampaign.set(row.campaign_id, list);
  });

  return campaigns.map((c) => ({
    id:                    c.id,
    name:                  c.name,
    price_pix_promotional: Number(c.price_pix_promotional),
    active:                c.active,
    starts_at:             c.starts_at,
    ends_at:               c.ends_at,
    created_at:            c.created_at,
    updated_at:            c.updated_at,
    products:              productsByCampaign.get(c.id) ?? [],
  }));
}

// ── Escrita ─────────────────────────────────────────────────────────────────

async function applyCampaignToProducts(
  service: Service,
  productIds: string[],
  values: {
    price_promotional: number;
    promotional_active: boolean;
    promotional_starts_at: string | null;
    promotional_ends_at: string | null;
  }
): Promise<void> {
  if (productIds.length === 0) return;
  await service.from("products").update(values).in("id", productIds);
  await syncUsd(productIds);
}

// Desliga a promoção nos produtos que SAÍRAM da campanha (ou quando ela é
// desativada/excluída). Não apaga o price_promotional guardado — só para
// de aplicar, igual desligar o toggle no form do produto.
async function clearPromotionOnProducts(service: Service, productIds: string[]): Promise<void> {
  if (productIds.length === 0) return;
  await service.from("products").update({ promotional_active: false }).in("id", productIds);
}

// Troca os produtos da campanha pelo novo conjunto. Um produto só tem um
// preço promocional por vez, então quem entra aqui sai de qualquer outra
// campanha (a mais recente vence). Devolve os ids que SAÍRAM.
async function syncCampaignProducts(
  service: Service,
  campaignId: string,
  productIds: string[]
): Promise<{ removedIds: string[] }> {
  const { data: existingRows } = await service
    .from("discount_campaign_products")
    .select("product_id")
    .eq("campaign_id", campaignId);

  const existingIds = (existingRows ?? []).map((r) => r.product_id as string);
  const removedIds = existingIds.filter((id) => !productIds.includes(id));

  await service.from("discount_campaign_products").delete().eq("campaign_id", campaignId);

  if (productIds.length > 0) {
    await service.from("discount_campaign_products").delete().in("product_id", productIds);
    await service.from("discount_campaign_products").insert(
      productIds.map((product_id) => ({ campaign_id: campaignId, product_id }))
    );
  }

  return { removedIds };
}

function buildProductValues(input: DiscountCampaignFormInput) {
  return {
    price_promotional:     parseFloat(input.pricePix),
    promotional_active:    input.active,
    promotional_starts_at: input.startsAt || null,
    promotional_ends_at:   input.endsAt   || null,
  };
}

function campaignRow(input: DiscountCampaignFormInput) {
  return {
    name:                  input.name.trim(),
    price_pix_promotional: parseFloat(input.pricePix),
    active:                input.active,
    starts_at:             input.startsAt || null,
    ends_at:               input.endsAt   || null,
  };
}

export async function createDiscountCampaign(
  input: DiscountCampaignFormInput
): Promise<{ error?: string; id?: string }> {
  const service = await requireWrite();
  if ("error" in service) return { error: service.error };

  const err = validate(input);
  if (err) return { error: err };

  const { data: campaign, error } = await service
    .from("discount_campaigns")
    .insert(campaignRow(input))
    .select("id")
    .single();

  if (error || !campaign) return { error: error?.message ?? "Erro ao criar desconto." };

  await syncCampaignProducts(service, campaign.id, input.productIds);
  await applyCampaignToProducts(service, input.productIds, buildProductValues(input));

  revalidateStore();
  return { id: campaign.id };
}

export async function updateDiscountCampaign(
  id: string,
  input: DiscountCampaignFormInput
): Promise<{ error?: string }> {
  const service = await requireWrite();
  if ("error" in service) return { error: service.error };

  const err = validate(input);
  if (err) return { error: err };

  const { error } = await service.from("discount_campaigns").update(campaignRow(input)).eq("id", id);
  if (error) return { error: error.message };

  const { removedIds } = await syncCampaignProducts(service, id, input.productIds);
  await clearPromotionOnProducts(service, removedIds);
  await applyCampaignToProducts(service, input.productIds, buildProductValues(input));

  revalidateStore();
  return {};
}

// Liga/desliga rápido pela lista: ao ligar reaplica preço/prazo nos
// produtos; ao desligar só desliga promotional_active neles.
export async function toggleDiscountCampaignActive(
  id: string,
  active: boolean
): Promise<{ error?: string }> {
  const service = await requireWrite();
  if ("error" in service) return { error: service.error };

  const { data: campaign, error: fetchError } = await service
    .from("discount_campaigns")
    .select("*")
    .eq("id", id)
    .single();

  if (fetchError || !campaign) return { error: "Desconto não encontrado." };

  if (active && campaign.ends_at && new Date(campaign.ends_at).getTime() <= Date.now()) {
    return { error: "O prazo desse desconto já passou — edite e atualize (ou limpe) o fim antes de reativar." };
  }

  const { error } = await service.from("discount_campaigns").update({ active }).eq("id", id);
  if (error) return { error: error.message };

  const { data: links } = await service
    .from("discount_campaign_products")
    .select("product_id")
    .eq("campaign_id", id);
  const productIds = (links ?? []).map((l) => l.product_id as string);

  if (active) {
    await applyCampaignToProducts(service, productIds, {
      price_promotional:     Number(campaign.price_pix_promotional),
      promotional_active:    true,
      promotional_starts_at: campaign.starts_at,
      promotional_ends_at:   campaign.ends_at,
    });
  } else {
    await clearPromotionOnProducts(service, productIds);
  }

  revalidateStore();
  return {};
}

export async function deleteDiscountCampaign(id: string): Promise<{ error?: string }> {
  const service = await requireWrite();
  if ("error" in service) return { error: service.error };

  const { data: links } = await service
    .from("discount_campaign_products")
    .select("product_id")
    .eq("campaign_id", id);
  const productIds = (links ?? []).map((l) => l.product_id as string);

  await clearPromotionOnProducts(service, productIds);

  const { error } = await service.from("discount_campaigns").delete().eq("id", id);
  if (error) return { error: error.message };

  revalidateStore();
  return {};
}

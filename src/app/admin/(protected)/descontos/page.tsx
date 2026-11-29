import type { Metadata } from "next";
import { listDiscountCampaigns } from "@/lib/actions/discount-campaigns";
import { getAllProductsAdmin, getCategoriesForSelect } from "@/lib/db/admin";
import { DescontosClient } from "./DescontosClient";

export const metadata: Metadata = { title: "Área de Desconto" };

export default async function DescontosPage() {
  const [campaigns, products, categories] = await Promise.all([
    listDiscountCampaigns(),
    getAllProductsAdmin(),
    getCategoriesForSelect(),
  ]);
  return <DescontosClient initialCampaigns={campaigns} products={products} categories={categories} />;
}

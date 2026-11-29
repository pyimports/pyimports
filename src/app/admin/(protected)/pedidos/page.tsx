import type { Metadata } from "next";
import { getAllOrdersAdmin } from "@/lib/db/orders";
import { mockOrders } from "@/data/mock-orders";
import { PedidosClient } from "./PedidosClient";
import type { AdminOrder } from "@/lib/db/orders";
import { createUntypedServiceClient } from "@/lib/supabase/untyped";

export const metadata: Metadata = { title: "Pedidos" };

function mockToAdminOrders(): AdminOrder[] {
  return mockOrders.map((o) => ({
    ...o,
    customer_id: o.customer_id ?? "",
    item_count: o.items?.length ?? 0,
  }));
}

export default async function PedidosPage() {
  let orders: AdminOrder[];

  try {
    orders = await getAllOrdersAdmin();
  } catch {
    orders = mockToAdminOrders();
  }

  // Comprovantes Pix esperando análise — aparecem sempre, com destaque.
  let proofSubmittedIds: string[] = [];
  try {
    const { data } = await createUntypedServiceClient()
      .from("orders")
      .select("id")
      .eq("payment_proof_status", "submitted")
      .neq("payment_status", "confirmed");
    proofSubmittedIds = (data ?? []).map((r) => r.id as string);
  } catch {
    // lista segue normal sem o destaque
  }

  return <PedidosClient initialOrders={orders} proofSubmittedIds={proofSubmittedIds} />;
}

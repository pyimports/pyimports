import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

// Página antiga: "Acompanhar pedido" agora é o painel Minha conta → Meus
// pedidos (que manda pro login se o cliente não estiver logado). Mantida só
// pra links/favoritos antigos não quebrarem.
export default function AcompanharPedidoPage() {
  redirect("/minha-conta?aba=pedidos");
}

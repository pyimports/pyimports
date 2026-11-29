import type { Metadata } from "next";
import AcompanharPedidoClient from "./AcompanharPedidoClient";
import { getPublicStoreSettings } from "@/lib/db/settings";
import { getMyAccount } from "@/lib/actions/customer-auth";
import { encodeAccessKey } from "@/lib/customer-access";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Acompanhar pedido",
  description: "Localize sua compra pelo e-mail e telefone usados no pedido.",
};

export default async function AcompanharPedidoPage() {
  const [settings, account] = await Promise.all([getPublicStoreSettings(), getMyAccount()]);
  // Cliente logado: os pedidos abrem direto, sem digitar e-mail/telefone.
  const accountKey = account?.phone ? encodeAccessKey(account.email, account.phone) : null;
  return (
    <AcompanharPedidoClient
      accountKey={accountKey}
      loggedIn={!!account}
      whatsappNumber={settings.whatsapp_number}
      whatsappMessage={settings.whatsapp_default_message}
    />
  );
}

import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMyAccount } from "@/lib/actions/customer-auth";
import { encodeAccessKey } from "@/lib/customer-access";
import { getPublicStoreSettings } from "@/lib/db/settings";
import { MinhaContaClient, type AccountTab } from "./MinhaContaClient";

export const metadata: Metadata = { title: "Minha conta" };
export const dynamic = "force-dynamic";

const TABS: AccountTab[] = ["inicio", "pedidos", "dados", "seguranca", "avaliacoes", "ajuda"];

export default async function MinhaContaPage({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  const account = await getMyAccount();
  if (!account) redirect("/entrar?next=/minha-conta");

  const aba = (await searchParams).aba;
  const initialTab = (TABS.includes(aba as AccountTab) ? aba : "inicio") as AccountTab;
  const settings = await getPublicStoreSettings();

  return (
    <MinhaContaClient
      initialAccount={account}
      initialTab={initialTab}
      accessKey={account.phone ? encodeAccessKey(account.email, account.phone) : null}
      whatsappNumber={settings.whatsapp_number}
      whatsappMessage={settings.whatsapp_default_message}
    />
  );
}

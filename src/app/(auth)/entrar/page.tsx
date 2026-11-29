import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMyAccount } from "@/lib/actions/customer-auth";
import { safeNext } from "@/lib/safe-next";
import { EntrarClient } from "./EntrarClient";

export const metadata: Metadata = { title: "Entrar" };
export const dynamic = "force-dynamic";

export default async function EntrarPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getMyAccount()) redirect(next ?? "/minha-conta");

  return (
    <div className="w-full max-w-[420px]">
      <EntrarClient next={next} />
    </div>
  );
}

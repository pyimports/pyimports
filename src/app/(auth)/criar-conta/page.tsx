import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getMyAccount } from "@/lib/actions/customer-auth";
import { safeNext } from "@/lib/safe-next";
import { CriarContaClient } from "./CriarContaClient";

export const metadata: Metadata = { title: "Criar conta" };
export const dynamic = "force-dynamic";

export default async function CriarContaPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safeNext((await searchParams).next);
  if (await getMyAccount()) redirect(next ?? "/minha-conta");

  return (
    <div className="w-full max-w-[400px]">
      <CriarContaClient next={next} />
    </div>
  );
}

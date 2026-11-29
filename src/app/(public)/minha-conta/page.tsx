import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Mail, Package, Phone, ShoppingBag, UserRound } from "lucide-react";
import { Container } from "@/components/common/SectionHeader";
import { getMyAccount } from "@/lib/actions/customer-auth";
import { SignOutButton } from "./SignOutButton";

export const metadata: Metadata = { title: "Minha conta" };
export const dynamic = "force-dynamic";

export default async function MinhaContaPage() {
  const account = await getMyAccount();
  if (!account) redirect("/entrar?next=/minha-conta");

  return (
    <div className="py-14">
      <Container size="sm">
        <div className="max-w-xl mx-auto space-y-6">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl bg-accent/15 flex items-center justify-center flex-shrink-0">
              <UserRound size={26} className="text-accent" />
            </div>
            <div className="min-w-0">
              <h1 className="text-2xl font-bold text-dark-text truncate">Olá, {account.firstName}!</h1>
              <p className="text-sm text-muted">Sua conta na loja</p>
            </div>
          </div>

          <div className="bg-dark-surface border border-dark-border rounded-2xl p-6 space-y-3 text-sm">
            <p className="flex items-center gap-2 text-dark-text"><UserRound size={15} className="text-muted" /> {account.name}</p>
            <p className="flex items-center gap-2 text-dark-text"><Mail size={15} className="text-muted" /> {account.email}</p>
            <p className="flex items-center gap-2 text-dark-text"><Phone size={15} className="text-muted" /> {account.phone || "—"}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Link href="/acompanhar-pedido" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-accent text-white text-sm font-bold hover:brightness-110 transition">
              <Package size={16} /> Meus pedidos
            </Link>
            <Link href="/" className="flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-dark-alt border border-dark-border text-dark-text text-sm font-semibold hover:border-accent/40 transition">
              <ShoppingBag size={16} /> Continuar comprando
            </Link>
          </div>

          <SignOutButton />
        </div>
      </Container>
    </div>
  );
}

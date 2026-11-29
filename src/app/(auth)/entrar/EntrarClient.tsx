"use client";

import { useRouter } from "next/navigation";
import { LoginForm } from "@/components/public/account/LoginForm";

export function EntrarClient({ next }: { next: string | null }) {
  const router = useRouter();
  return (
    <div className="bg-dark-surface border border-dark-border rounded-2xl p-6 sm:p-8 space-y-6 shadow-2xl shadow-black/20">
      <div>
        <h1 className="text-xl font-bold text-dark-text">Entrar na sua conta</h1>
        <p className="text-sm text-muted mt-1">Use o e-mail e a senha que você cadastrou na loja.</p>
      </div>
      <LoginForm
        next={next ?? undefined}
        stacked
        onSuccess={() => {
          router.push(next ?? "/minha-conta");
          router.refresh();
        }}
      />
    </div>
  );
}

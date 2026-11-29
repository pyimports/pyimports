"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, Lock, Mail } from "lucide-react";
import { Button } from "@/components/common/Button";
import { Input } from "@/components/common/Input";
import { signInCustomer, type MyAccount } from "@/lib/actions/customer-auth";

interface Props {
  // Pra onde a criação de conta volta depois (ex.: /checkout).
  next?: string;
  onSuccess: (account: MyAccount) => void;
  // Botão "Voltar ao carrinho" ao lado de "Entrar" (checkout).
  secondaryAction?: React.ReactNode;
  // Tela estreita (página Entrar): campos um embaixo do outro.
  stacked?: boolean;
}

export function LoginForm({ next, onSuccess, secondaryAction, stacked }: Props) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const qs = next ? `?next=${encodeURIComponent(next)}` : "";
  const canSubmit = email.includes("@") && password.length > 0;

  const submit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!canSubmit || loading) return;
    setError("");
    setLoading(true);
    const res = await signInCustomer({ email, password });
    setLoading(false);
    if (res.error || !res.account) {
      setError(res.error ?? "Não foi possível entrar.");
      return;
    }
    onSuccess(res.account);
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className={stacked ? "grid grid-cols-1 gap-4" : "grid grid-cols-1 md:grid-cols-2 gap-4"}>
        <Input
          label="E-mail"
          type="email"
          autoComplete="email"
          placeholder="exemplo@email.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          leftIcon={<Mail size={15} />}
        />
        <div className="relative">
          <Input
            label="Senha"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Digite sua senha"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            leftIcon={<Lock size={15} />}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            className="absolute right-3 bottom-3 text-muted hover:text-dark-text transition-colors"
            aria-label={show ? "Esconder senha" : "Mostrar senha"}
          >
            {show ? <EyeOff size={16} /> : <Eye size={16} />}
          </button>
        </div>
      </div>

      {error && (
        <p className="text-sm text-danger bg-danger/10 border border-danger/20 rounded-xl px-3 py-2">{error}</p>
      )}

      <div className={stacked ? "flex flex-col-reverse gap-4 [&>div:last-child]:w-full [&>div:last-child>button]:w-full" : "flex flex-col-reverse sm:flex-row sm:items-end justify-between gap-4"}>
        <div className="space-y-1 text-sm">
          <p className="text-dark-text/90">
            Não possui uma conta?{" "}
            <Link href={`/criar-conta${qs}`} className="text-accent font-semibold hover:underline">
              Clique aqui para criar uma
            </Link>
            .
          </p>
          <Link href="/esqueci-senha" className="text-muted hover:text-accent transition-colors">
            Esqueci minha senha
          </Link>
        </div>
        <div className="flex gap-2 sm:flex-shrink-0">
          {secondaryAction}
          <Button
            type="submit"
            variant="accent"
            isLoading={loading}
            disabled={!canSubmit}
            rightIcon={<ArrowRight size={16} />}
          >
            Entrar na sua conta
          </Button>
        </div>
      </div>
    </form>
  );
}

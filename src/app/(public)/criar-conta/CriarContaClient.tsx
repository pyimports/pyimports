"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, ArrowLeft, Eye, EyeOff, PartyPopper, ShoppingBag } from "lucide-react";
import { Button } from "@/components/common/Button";
import { Input } from "@/components/common/Input";
import { capitalizeWords, hasFullName } from "@/lib/name";
import { maskPhone } from "@/lib/utils";
import { isValidEmail } from "@/lib/email";
import { signUpCustomer } from "@/lib/actions/customer-auth";

type Step = "name" | "details" | "welcome";

export function CriarContaClient({ next }: { next: string | null }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>("name");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [firstName, setFirstName] = useState("");
  const emailRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (step === "details") emailRef.current?.focus();
  }, [step]);

  const nameOk = hasFullName(name);
  const detailsOk =
    isValidEmail(email) && phone.replace(/\D/g, "").length >= 10 && password.length >= 6 && confirm.length >= 6;

  const goDetails = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!nameOk) { setError("Coloque nome e sobrenome."); return; }
    setError("");
    setStep("details");
  };

  const create = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (loading) return;
    if (password !== confirm) { setError("As senhas não são iguais."); return; }
    setError("");
    setLoading(true);
    const res = await signUpCustomer({ name, email, phone, password, passwordConfirm: confirm });
    setLoading(false);
    if (res.error || !res.account) { setError(res.error ?? "Não foi possível criar a conta."); return; }
    setFirstName(res.account.firstName);
    setStep("welcome");
    router.refresh();
  };

  const loginHref = `/entrar${next ? `?next=${encodeURIComponent(next)}` : ""}`;

  if (step === "welcome") {
    return (
      <div className="text-center animate-fade-in">
        <h1 className="text-3xl md:text-4xl font-extrabold text-dark-text tracking-tight">Bem vindo, {firstName}!</h1>
        <p className="mt-2 text-sm text-muted">Sua conta foi criada. Nas próximas compras é só entrar com e-mail e senha.</p>

        {/* Comemoração */}
        <div className="relative mx-auto my-10 h-56 max-w-md" aria-hidden>
          {[
            "left-[8%] top-[10%] bg-accent", "left-[22%] top-[40%] bg-warning", "left-[70%] top-[8%] bg-success",
            "left-[85%] top-[38%] bg-accent", "left-[40%] top-[2%] bg-warning", "left-[58%] top-[30%] bg-accent",
            "left-[14%] top-[70%] bg-success", "left-[80%] top-[72%] bg-warning", "left-[50%] top-[80%] bg-accent",
          ].map((c, i) => (
            <span
              key={i}
              className={`absolute w-2.5 h-2.5 rounded-full ${c} opacity-80 animate-pulse`}
              style={{ animationDelay: `${i * 120}ms` }}
            />
          ))}
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="w-32 h-32 rounded-full bg-accent/15 border border-accent/30 flex items-center justify-center shadow-[0_0_80px_-10px_rgba(59,130,246,0.6)]">
              <PartyPopper size={56} className="text-accent" />
            </div>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-center gap-3">
          {next === "/checkout" ? (
            <Button variant="accent" size="lg" rightIcon={<ArrowRight size={17} />} onClick={() => router.push("/checkout")}>
              Continuar para o pagamento
            </Button>
          ) : (
            <Button variant="accent" size="lg" leftIcon={<ShoppingBag size={17} />} onClick={() => router.push(next || "/")}>
              Voltar às compras
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-dark-surface border border-dark-border rounded-2xl p-6 sm:p-8 shadow-2xl shadow-black/20">
        {step === "name" ? (
          <form onSubmit={goDetails} className="space-y-5">
            <div>
              <h1 className="text-xl font-bold text-dark-text">Bem vindo!</h1>
              <p className="text-sm text-muted mt-1">Insira o seu nome para começar a criação da sua conta na nossa loja.</p>
            </div>
            <Input
              label="Nome completo *"
              placeholder="Ex: Maria Silva"
              value={name}
              onChange={(e) => setName(capitalizeWords(e.target.value))}
              autoComplete="name"
              autoCapitalize="words"
              autoFocus
            />
            {error && <p className="text-sm text-danger">{error}</p>}
            <Button type="submit" variant="accent" fullWidth disabled={!nameOk} rightIcon={<ArrowRight size={16} />}>
              Continuar
            </Button>
          </form>
        ) : (
          <form onSubmit={create} className="space-y-4">
            <div>
              <button
                type="button"
                onClick={() => { setStep("name"); setError(""); }}
                className="flex items-center gap-1 text-xs text-muted hover:text-accent transition-colors mb-3"
              >
                <ArrowLeft size={13} /> Trocar nome
              </button>
              <h1 className="text-xl font-bold text-dark-text">Falta pouco, {name.trim()}</h1>
              <p className="text-sm text-muted mt-1">Preencha as informações a seguir para ativar sua conta.</p>
            </div>
            <Input ref={emailRef} label="E-mail *" type="email" autoComplete="email" placeholder="seu@email.com" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input label="Telefone / WhatsApp *" autoComplete="tel" placeholder="(00) 00000-0000" maxLength={15} value={phone} onChange={(e) => setPhone(maskPhone(e.target.value))} />
            <div className="relative">
              <Input label="Senha *" type={show ? "text" : "password"} autoComplete="new-password" placeholder="Mínimo de 6 caracteres" value={password} onChange={(e) => setPassword(e.target.value)} />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 bottom-3 text-muted hover:text-dark-text" aria-label={show ? "Esconder senha" : "Mostrar senha"}>
                {show ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <Input
              label="Repita a senha *"
              type={show ? "text" : "password"}
              autoComplete="new-password"
              placeholder="Digite a senha de novo"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              error={confirm && password !== confirm ? "As senhas não são iguais." : undefined}
            />
            {error && <p className="text-sm text-danger bg-danger/10 border border-danger/20 rounded-xl px-3 py-2">{error}</p>}
            <Button type="submit" variant="accent" fullWidth isLoading={loading} disabled={!detailsOk || password !== confirm}>
              Criar conta
            </Button>
          </form>
        )}
      </div>

      <p className="text-center text-sm text-dark-text/80">
        Já tem uma conta?{" "}
        <Link href={loginHref} className="text-accent font-semibold hover:underline">
          Clique aqui para entrar
        </Link>
        .
      </p>
    </div>
  );
}

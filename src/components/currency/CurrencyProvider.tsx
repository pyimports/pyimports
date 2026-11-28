"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatCurrency } from "@/lib/formatters";

// Moeda que o CLIENTE escolheu ver (botão 🇺🇸 USD / 🇧🇷 BRL do cabeçalho).
// Só existe com a chave "Preço seguindo o dólar" ligada no admin; desligada,
// tudo continua em reais e nada disso aparece. O pagamento é SEMPRE em reais
// (Pix) — isto é só a exibição dos preços na vitrine.

export type DisplayCurrency = "BRL" | "USD";

interface Ctx {
  enabled: boolean;
  rate: number | null;
  currency: DisplayCurrency;
  setCurrency: (c: DisplayCurrency) => void;
}

const CurrencyContext = createContext<Ctx>({ enabled: false, rate: null, currency: "BRL", setCurrency: () => {} });

const STORAGE_KEY = "py_currency";

// Confere a cotação a cada 1 min (e quando o cliente volta pra aba). Se
// mudou, atualiza o cabeçalho na hora e pede ao servidor os preços novos
// (router.refresh — sem recarregar a página, sem perder o lugar/carrinho).
const POLL_MS = 60_000;

export function CurrencyProvider({
  enabled: enabledProp,
  rate: rateProp,
  poll = true,
  children,
}: {
  enabled: boolean;
  rate: number | null;
  poll?: boolean;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [enabled, setEnabled] = useState(enabledProp);
  const [rate, setRate] = useState(rateProp);
  const current = useRef({ enabled: enabledProp, rate: rateProp });

  // Valor novo vindo do servidor (navegação/refresh) sempre prevalece.
  useEffect(() => {
    setEnabled(enabledProp);
    setRate(rateProp);
    current.current = { enabled: enabledProp, rate: rateProp };
  }, [enabledProp, rateProp]);

  useEffect(() => {
    if (!poll) return;
    let alive = true;
    const check = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch("/api/public/usd-rate", { cache: "no-store" });
        if (!res.ok) return;
        const next = (await res.json()) as { enabled: boolean; rate: number | null };
        if (!alive) return;
        const prev = current.current;
        const changed =
          next.enabled !== prev.enabled ||
          (next.rate ?? 0).toFixed(4) !== (prev.rate ?? 0).toFixed(4);
        if (!changed) return;
        current.current = { enabled: next.enabled, rate: next.rate };
        setEnabled(next.enabled);
        setRate(next.rate);
        router.refresh();
      } catch {
        // sem internet / erro passageiro — tenta de novo no próximo ciclo
      }
    };
    const timer = setInterval(check, POLL_MS);
    const onVisible = () => {
      if (document.visibilityState === "visible") check();
    };
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onVisible);
    return () => {
      alive = false;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onVisible);
    };
  }, [poll, router]);

  // Começa em BRL (igual ao servidor) e só depois de montar lê a escolha
  // salva — evita erro de hidratação.
  const [currency, setCurrencyState] = useState<DisplayCurrency>("BRL");

  useEffect(() => {
    if (!enabled) return;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "USD") setCurrencyState("USD");
    } catch {}
  }, [enabled]);

  const setCurrency = useCallback((c: DisplayCurrency) => {
    setCurrencyState(c);
    try {
      localStorage.setItem(STORAGE_KEY, c);
    } catch {}
  }, []);

  const value = useMemo(
    () => ({ enabled: enabled && !!rate, rate, currency: enabled && rate ? currency : "BRL", setCurrency }),
    [enabled, rate, currency, setCurrency]
  );
  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export function useCurrency() {
  return useContext(CurrencyContext);
}

export function formatUsd(value: number): string {
  return `US$ ${value.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// fmt(brl): preço principal na moeda escolhida.
// alt(brl): a outra moeda, pra linha pequena embaixo do preço — null quando
// a chave está desligada (aí não mostra nada).
export function useMoney() {
  const { enabled, rate, currency } = useCurrency();
  return useMemo(() => {
    const toUsd = (brl: number) => (rate ? brl / rate : 0);
    return {
      fmt: (brl: number) => (enabled && currency === "USD" ? formatUsd(toUsd(brl)) : formatCurrency(brl)),
      alt: (brl: number): string | null => (!enabled ? null : currency === "USD" ? formatCurrency(brl) : formatUsd(toUsd(brl))),
    };
  }, [enabled, rate, currency]);
}

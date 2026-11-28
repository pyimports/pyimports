"use client";

import React from "react";
import { useCurrency, type DisplayCurrency } from "./CurrencyProvider";

// Bandeiras em SVG — emoji de bandeira não aparece no Windows (vira "US"/"BR").
function FlagUS({ className = "" }: { className?: string }) {
  const stripe = 16 / 13;
  return (
    <svg viewBox="0 0 24 16" className={className} aria-hidden>
      <rect width="24" height="16" fill="#fff" />
      {Array.from({ length: 7 }).map((_, i) => (
        <rect key={i} y={i * 2 * stripe} width="24" height={stripe} fill="#B22234" />
      ))}
      <rect width="10.4" height={stripe * 7} fill="#3C3B6E" />
      {[1.6, 4, 6.4, 8.8].map((x) =>
        [1.3, 3.4, 5.5, 7.6].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.45" fill="#fff" />)
      )}
    </svg>
  );
}

function FlagBR({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 16" className={className} aria-hidden>
      <rect width="24" height="16" fill="#009C3B" />
      <polygon points="12,1.6 22,8 12,14.4 2,8" fill="#FFDF00" />
      <circle cx="12" cy="8" r="3.9" fill="#002776" />
      <path d="M8.3 7.3 Q12 6.2 15.7 8.4" stroke="#fff" strokeWidth="0.6" fill="none" />
    </svg>
  );
}

const flagClass = "w-[18px] h-3 rounded-[2px] ring-1 ring-black/10 flex-shrink-0";

// "1 USD R$ 5,88" + botão 🇺🇸 USD / 🇧🇷 BRL. Só aparece com a chave ligada.
// variant "header" = ao lado da conta/carrinho (desktop); "strip" = faixa
// fina embaixo do cabeçalho no celular.
export function CurrencySwitcher({ variant = "header" }: { variant?: "header" | "strip" }) {
  const { enabled, rate, currency, setCurrency } = useCurrency();
  if (!enabled || !rate) return null;

  const option = (c: DisplayCurrency, label: string, flag: React.ReactNode) => {
    const active = currency === c;
    return (
      <button
        type="button"
        onClick={() => setCurrency(c)}
        aria-pressed={active}
        className={[
          "inline-flex items-center gap-1.5 rounded-lg font-bold transition-all",
          variant === "strip" ? "px-2 py-[3px] text-[11px]" : "px-2.5 py-1.5 text-xs",
          active ? "bg-accent text-white shadow-[0_2px_10px_rgba(0,0,0,0.12)]" : "text-dark-text/60 hover:text-dark-text",
        ].join(" ")}
      >
        {flag}
        {label}
      </button>
    );
  };

  return (
    <div className={["flex items-center", variant === "strip" ? "gap-2.5" : "gap-3"].join(" ")}>
      <p className={["whitespace-nowrap tabular-nums text-muted", variant === "strip" ? "text-[11px]" : "text-xs"].join(" ")}>
        1 USD <span className="font-bold text-dark-text">R$ {rate.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
      </p>
      <div
        role="group"
        aria-label="Moeda dos preços"
        className="inline-flex items-center gap-0.5 rounded-xl border border-dark-border bg-dark-surface p-0.5"
      >
        {option("USD", "USD", <FlagUS className={flagClass} />)}
        {option("BRL", "BRL", <FlagBR className={flagClass} />)}
      </div>
    </div>
  );
}

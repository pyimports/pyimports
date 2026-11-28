"use client";

import React, { useEffect, useState, useTransition } from "react";
import { DollarSign, RefreshCw, AlertTriangle, Info } from "lucide-react";
import { Toggle } from "@/components/common/Toggle";
import { Button } from "@/components/common/Button";
import { Input } from "@/components/common/Input";
import {
  getUsdPricingAdmin,
  setUsdPricingEnabled,
  refreshUsdRateNow,
  setUsdManualRate,
  setUsdMargin,
  type UsdPricingAdminState,
} from "@/lib/actions/usd-pricing";

const brl = (n: number) => `R$ ${n.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;
const ago = (iso: string | null) => {
  if (!iso) return "—";
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  return h < 24 ? `há ${h}h` : new Date(iso).toLocaleString("pt-BR");
};
const parseNum = (v: string): number | null => {
  const t = v.trim().replace(/\./g, "").replace(",", ".");
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
};

// "Preço seguindo o dólar" (trazido da Loja Ocampos). Se a migração 044
// ainda não foi aplicada no banco, o card avisa em vez de quebrar.
export function UsdPricingCard() {
  const [state, setState] = useState<UsdPricingAdminState | null>(null);
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState("");
  const [manual, setManual] = useState("");
  const [margin, setMargin] = useState("");
  const [isPending, startTransition] = useTransition();

  const load = (s: UsdPricingAdminState) => {
    setState(s);
    setManual(s.manualRate != null ? String(s.manualRate).replace(".", ",") : "");
    setMargin(s.marginPercent != null ? String(s.marginPercent).replace(".", ",") : "");
  };

  useEffect(() => {
    getUsdPricingAdmin().then((r) => {
      if ("missing" in r) setMissing(true);
      else load(r);
    });
  }, []);

  if (missing) {
    return (
      <div className="rounded-2xl border border-warning/30 bg-warning/5 p-6 flex items-start gap-3">
        <AlertTriangle size={18} className="text-warning flex-shrink-0 mt-0.5" />
        <div>
          <h2 className="text-sm font-bold text-dark-text">Preço seguindo o dólar</h2>
          <p className="text-xs text-muted mt-1">
            Falta criar as tabelas no banco: rode o arquivo supabase/migrations/044_usd_pricing.sql no SQL Editor do Supabase.
          </p>
        </div>
      </div>
    );
  }

  const run = (fn: () => Promise<{ error?: string; state?: UsdPricingAdminState }>) => {
    setError("");
    startTransition(async () => {
      const r = await fn();
      if (r.state) load(r.state);
      if (r.error) setError(r.error);
    });
  };

  return (
    <div
      className={[
        "rounded-2xl border p-6 space-y-5 transition-colors",
        state?.enabled ? "border-accent/50 bg-gradient-to-br from-accent/[0.07] via-dark-surface to-dark-surface" : "border-dark-border bg-dark-surface",
      ].join(" ")}
    >
      <div className="flex items-start gap-3">
        <span
          className={[
            "w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 border",
            state?.enabled ? "bg-accent/15 border-accent/40 text-accent" : "bg-dark-alt border-dark-border text-muted",
          ].join(" ")}
        >
          <DollarSign size={19} />
        </span>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h2 className="text-sm font-bold text-dark-text">Preço seguindo o dólar</h2>
          </div>
          <p className="text-xs text-muted mt-1 leading-relaxed">
            Ligado: os preços em reais acompanham o dólar, atualizando sozinhos a cada hora, e aparecem a cotação e o
            botão 🇺🇸 USD / 🇧🇷 BRL no cabeçalho, com o valor em dólar embaixo dos preços. No dia em que você liga,
            nenhum preço muda. O pagamento continua sempre em reais. Desligado: a loja fica como sempre.
          </p>
        </div>
        {state && (
          <Toggle
            checked={state.enabled}
            disabled={isPending}
            onChange={(next) => run(() => setUsdPricingEnabled(next))}
          />
        )}
      </div>

      {!state ? (
        <p className="text-sm text-muted">Carregando...</p>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-3">
            <div className="rounded-xl border border-dark-border bg-dark-alt/60 p-3">
              <p className="text-[11px] text-muted uppercase tracking-wide">Dólar da loja</p>
              <p className="text-lg font-bold text-dark-text tabular-nums mt-0.5">{state.effectiveRate ? brl(state.effectiveRate) : "—"}</p>
              <p className="text-[11px] text-muted">{state.manualRate != null ? "travado na mão" : "automático"}</p>
            </div>
            <div className="rounded-xl border border-dark-border bg-dark-alt/60 p-3">
              <p className="text-[11px] text-muted uppercase tracking-wide">Dólar comercial</p>
              <p className="text-lg font-bold text-dark-text tabular-nums mt-0.5">{state.marketRate ? brl(state.marketRate) : "—"}</p>
              <p className="text-[11px] text-muted">{ago(state.rateUpdatedAt)}{state.rateSource ? ` · ${state.rateSource}` : ""}</p>
            </div>
            <div className="rounded-xl border border-dark-border bg-dark-alt/60 p-3">
              <p className="text-[11px] text-muted uppercase tracking-wide">Seguindo o dólar</p>
              <p className="text-lg font-bold text-dark-text tabular-nums mt-0.5">{state.followingCount}</p>
              <p className="text-[11px] text-muted">produtos</p>
            </div>
          </div>

          {state.lastError && (
            <div className="flex items-start gap-2 p-3 rounded-xl bg-warning/5 border border-warning/25 text-xs text-warning">
              <AlertTriangle size={14} className="flex-shrink-0 mt-0.5" />
              <span>
                {state.lastError} <span className="text-muted">({ago(state.lastErrorAt)})</span>. Os preços continuam com a última
                cotação boa.
              </span>
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Input
                label="Travar cotação na mão (opcional)"
                placeholder="Vazio = automática (ex.: 5,80)"
                inputMode="decimal"
                value={manual}
                onChange={(e) => setManual(e.target.value)}
              />
              <div className="flex gap-2">
                <Button
                  size="sm"
                  variant="accent"
                  isLoading={isPending}
                  onClick={() => {
                    const n = parseNum(manual);
                    if (Number.isNaN(n)) return setError("Cotação inválida.");
                    run(() => setUsdManualRate(n));
                  }}
                >
                  Salvar cotação
                </Button>
                {state.manualRate != null && (
                  <Button size="sm" variant="outline" disabled={isPending} onClick={() => run(() => setUsdManualRate(null))}>
                    Voltar pra automática
                  </Button>
                )}
              </div>
            </div>
            <div className="space-y-2">
              <Input
                label="Margem em cima do dólar (%)"
                placeholder="Vazio = sem margem"
                inputMode="decimal"
                value={margin}
                onChange={(e) => setMargin(e.target.value)}
              />
              <Button
                size="sm"
                variant="accent"
                isLoading={isPending}
                onClick={() => {
                  const n = parseNum(margin);
                  if (Number.isNaN(n)) return setError("Margem inválida.");
                  run(() => setUsdMargin(n));
                }}
              >
                Salvar margem
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 flex-wrap pt-1 border-t border-dark-border">
            <p className="flex items-center gap-1.5 text-[11px] text-muted pt-3">
              <Info size={12} /> Última aplicação nos preços: {ago(state.lastAppliedAt)}
            </p>
            <Button
              size="sm"
              variant="outline"
              leftIcon={<RefreshCw size={13} />}
              isLoading={isPending}
              onClick={() => run(refreshUsdRateNow)}
              className="mt-3"
            >
              Atualizar cotação agora
            </Button>
          </div>

          {error && <p className="text-xs text-danger">{error}</p>}
        </>
      )}
    </div>
  );
}

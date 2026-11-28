"use client";

import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import Image from "next/image";
import { ShoppingCart, X, Minus, Plus, Trash2 } from "lucide-react";
import { formatCurrency } from "@/lib/formatters";
import { useCartStore } from "@/store/cart-store";
import { useCartDrawerStore } from "@/store/cart-drawer-store";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import { routes } from "@/lib/routes";

// Carrinho lateral (trazido da Loja Ocampos): abre pela direita sem sair da
// página e sem ocupar a tela toda — no celular fica em 70% da largura,
// sobrando uma faixa da página escurecida à esquerda; no desktop trava em
// max-w-md. "Ver carrinho" leva pra /carrinho (cupom, frete etc.).
export function CartDrawer() {
  const open       = useCartDrawerStore((s) => s.open);
  const closeDrawer = useCartDrawerStore((s) => s.closeDrawer);

  const items          = useCartStore((s) => s.items);
  const subtotal       = useCartStore((s) => s.getSubtotal());
  const insuranceTotal = useCartStore((s) => s.getInsuranceValue());
  const removeItem     = useCartStore((s) => s.removeItem);
  const updateQuantity = useCartStore((s) => s.updateQuantity);

  // Portal só no client (document não existe no SSR).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") closeDrawer(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [open, closeDrawer]);

  if (!mounted) return null;

  // O painel fica sempre montado (só escondido via CSS) — assim as fotos dos
  // itens já carregam quando o produto entra no carrinho, e o painel abre
  // sem atraso.
  return createPortal(
    <div className={`fixed inset-0 z-[90] ${open ? "" : "pointer-events-none"}`} aria-hidden={!open}>
      <div
        className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
          open ? "opacity-100" : "opacity-0"
        }`}
        onClick={closeDrawer}
      />

      <aside
        role="dialog"
        aria-label="Carrinho de compras"
        className={`absolute right-0 top-0 bottom-0 w-[70%] max-w-md bg-dark-surface border-l border-dark-border-light shadow-2xl flex flex-col transition-transform duration-300 ease-out ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-dark-border flex-shrink-0">
          <h2 className="text-base font-bold text-dark-text">Carrinho de compras</h2>
          <button
            onClick={closeDrawer}
            aria-label="Fechar"
            className="flex items-center justify-center w-8 h-8 rounded-lg border border-dark-border-light text-muted hover:text-dark-text hover:border-accent/50 hover:bg-dark-alt transition-colors"
          >
            <X size={16} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {items.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center gap-3">
              <ShoppingCart size={36} className="text-muted/40" />
              <p className="text-sm text-muted">Seu carrinho está vazio</p>
            </div>
          ) : (
            <div className="space-y-4">
              {items.map((item) => {
                const atMax = item.track_stock && item.quantity >= (item.stock ?? 0);
                return (
                  <div key={`${item.product_id}-${item.variant_size_id ?? ""}`} className="flex gap-3">
                    <div className="relative w-14 h-14 flex-shrink-0 bg-dark-alt rounded-lg overflow-hidden border border-dark-border">
                      {item.product_image ? (
                        <Image
                          src={item.product_image}
                          alt={item.product_name}
                          fill
                          sizes="56px"
                          className="object-cover"
                          unoptimized
                        />
                      ) : null}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-dark-text line-clamp-2 leading-snug">
                        {item.product_name}
                      </p>
                      {item.variant_size_id && (
                        <p className="text-[11px] text-muted mt-0.5 flex items-center gap-1.5 flex-wrap">
                          {item.variant_color_name && item.variant_color_name !== "Padrão" && (
                            <span className="inline-flex items-center gap-1">
                              {item.variant_color_hex && (
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-dark-border-light"
                                  style={{ backgroundColor: item.variant_color_hex }}
                                />
                              )}
                              {item.variant_color_name}
                            </span>
                          )}
                          {item.variant_size && <span>Tam. {item.variant_size}</span>}
                        </p>
                      )}
                      <div className="flex items-center justify-between mt-2">
                        <div className="flex items-center gap-1">
                          <button
                            onClick={() => updateQuantity(item.product_id, item.quantity - 1, item.variant_size_id)}
                            aria-label="Diminuir quantidade"
                            className="w-6 h-6 rounded-md border border-dark-border flex items-center justify-center hover:border-accent/40 hover:bg-dark-hover transition-colors"
                          >
                            <Minus size={11} className="text-muted" />
                          </button>
                          <span className="w-6 text-center text-xs font-medium text-dark-text tabular-nums">
                            {item.quantity}
                          </span>
                          <button
                            onClick={() => updateQuantity(item.product_id, item.quantity + 1, item.variant_size_id)}
                            disabled={atMax}
                            aria-label="Aumentar quantidade"
                            className="w-6 h-6 rounded-md border border-dark-border flex items-center justify-center hover:border-accent/40 hover:bg-dark-hover transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Plus size={11} className="text-muted" />
                          </button>
                        </div>
                        <span className="text-sm font-bold text-accent">
                          {formatCurrency(item.price_pix * item.quantity)}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => removeItem(item.product_id, item.variant_size_id)}
                      aria-label="Remover item"
                      className="self-start text-muted hover:text-danger transition-colors p-1"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {items.length > 0 && (
          <div className="px-5 py-4 border-t border-dark-border space-y-3 flex-shrink-0">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted">Subtotal:</span>
              <span className="font-semibold text-dark-text">{formatCurrency(subtotal)}</span>
            </div>
            {insuranceTotal > 0 && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted">Seguro da mercadoria:</span>
                <span className="font-semibold text-dark-text">+{formatCurrency(insuranceTotal)}</span>
              </div>
            )}
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted">Total:</span>
              <span className="text-lg font-bold text-dark-text">{formatCurrency(subtotal + insuranceTotal)}</span>
            </div>
            {/* Celular (painel estreito): "Finalizar compra" em linha inteira,
                baixo e sem quebrar texto, com "Ver carrinho" como link
                discreto embaixo. A partir do sm, os dois lado a lado. */}
            <div className="flex flex-col sm:flex-row-reverse gap-2 sm:gap-2.5">
              <Link
                href={routes.checkout}
                onClick={closeDrawer}
                className="sm:flex-1 inline-flex items-center justify-center h-10 px-4 text-sm font-semibold whitespace-nowrap rounded-full bg-accent text-dark-bg hover:bg-accent-light transition-colors"
              >
                Finalizar compra
              </Link>
              <Link
                href={routes.carrinho}
                onClick={closeDrawer}
                className="sm:flex-1 inline-flex items-center justify-center h-8 sm:h-10 px-4 text-xs sm:text-sm font-medium whitespace-nowrap text-muted sm:text-dark-text underline underline-offset-2 sm:no-underline sm:rounded-full sm:border sm:border-dark-border-light hover:text-accent sm:hover:border-accent transition-colors"
              >
                Ver carrinho
              </Link>
            </div>
          </div>
        )}
      </aside>
    </div>,
    document.body
  );
}

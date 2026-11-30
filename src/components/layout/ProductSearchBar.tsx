"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Search, X, Loader2, PackageSearch, ChevronRight } from "lucide-react";
import { createPortal } from "react-dom";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import { routes } from "@/lib/routes";
import { formatCurrency } from "@/lib/formatters";
import { hasLiveDiscount, resolveBasePrice } from "@/lib/pricing";
import { searchProductsAction, type ProductSearchResult } from "@/lib/actions/search";

// variant "icon" (padrão): botão-ícone que abre um painel com a busca.
// variant "inline": barra larga sempre visível ("Pesquisar produtos..."),
// resultados num painel logo abaixo — header desktop (estilo Loja Ocampos)
// e dentro do menu mobile.
// variant "mobile": barra do topo no celular. Ao tocar abre uma BUSCA EM
// TELA CHEIA (estilo app): campo em cima com o teclado já aberto, resultados
// em lista grande e "Cancelar". Evita a lista abrindo por cima da barra e o
// teclado do iPhone empurrando/escondendo o painel.
export const ProductSearchBar = ({ variant = "icon" }: { variant?: "icon" | "inline" | "mobile" }) => {
  if (variant === "mobile") return <MobileSearch />;
  return <DesktopSearch variant={variant} />;
};

const DesktopSearch = ({ variant }: { variant: "icon" | "inline" }) => {
  const inline = variant === "inline";
  const [open,    setOpen]    = useState(false);
  const [query,   setQuery]   = useState("");
  const [results, setResults] = useState<ProductSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);

  const ref       = useRef<HTMLDivElement>(null);
  const inputRef  = useRef<HTMLInputElement>(null);
  const requestId = useRef(0);

  // Fecha ao clicar fora, mesmo padrão do AnnouncementBell
  useEffect(() => {
    if (!open) return;
    const handleClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [open]);

  useEffect(() => {
    if (open && !inline) inputRef.current?.focus();
  }, [open, inline]);

  // Busca com debounce de 300ms — não dispara uma requisição por tecla
  useEffect(() => {
    const term = query.trim();
    if (!term) {
      setResults([]);
      setSearched(false);
      setLoading(false);
      return;
    }

    setLoading(true);
    const currentRequest = ++requestId.current;

    const timer = setTimeout(async () => {
      const found = await searchProductsAction(term);
      if (requestId.current !== currentRequest) return; // resposta antiga, ignora
      setResults(found);
      setSearched(true);
      setLoading(false);
    }, 300);

    return () => clearTimeout(timer);
  }, [query]);

  const handleClose = () => {
    setOpen(false);
    setQuery("");
    setResults([]);
    setSearched(false);
  };

  if (inline) {
    const showPanel = open && searched && !loading;
    return (
      <div ref={ref} className="relative w-full">
        <div className="flex items-center gap-2 md:gap-2.5 h-10 md:h-11 px-3 md:px-4 rounded-xl md:rounded-full bg-dark-surface border border-dark-border focus-within:border-accent/50 transition-colors">
          <Search size={16} className="text-muted flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)}
            placeholder="Buscar produtos..."
            aria-label="Pesquisar produtos"
            className="flex-1 min-w-0 bg-transparent text-sm text-dark-text placeholder:text-muted focus:outline-none"
          />
          {loading && <Loader2 size={16} className="text-muted animate-spin flex-shrink-0" />}
          {query && !loading && (
            <button onClick={handleClose} aria-label="Limpar busca" className="text-muted hover:text-dark-text transition-colors flex-shrink-0">
              <X size={16} />
            </button>
          )}
        </div>

        {showPanel && (
          <div className="fixed left-3 right-3 top-[60px] md:absolute md:left-0 md:right-0 md:top-full md:mt-2 z-50 animate-fade-in rounded-2xl overflow-hidden bg-dark-surface border border-accent/25 shadow-[0_0_0_1px_rgba(59,130,246,0.1),0_24px_64px_rgba(0,0,0,0.55)]">
      {searched && !loading && (
        <div className="max-h-96 overflow-y-auto divide-y divide-dark-border">
          {results.length === 0 ? (
            <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
              <PackageSearch size={28} className="text-muted" />
              <p className="text-sm text-muted">Nenhum produto encontrado</p>
            </div>
          ) : (
            results.map((product) => {
              const hasDiscount =
                hasLiveDiscount(product);

              return (
                <Link
                  key={product.id}
                  href={routes.produto(product.slug)}
                  onClick={handleClose}
                  className="flex items-center gap-3 px-4 py-3 hover:bg-dark-alt/40 transition-colors"
                >
                  <div className="relative w-12 h-12 rounded-lg bg-dark-alt overflow-hidden flex-shrink-0">
                    {product.image_url && (
                      <Image
                        src={product.image_url}
                        alt={product.name}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-dark-text truncate">{product.name}</p>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      {hasDiscount && (
                        <span className="text-xs text-muted line-through">
                          {formatCurrency(product.price_pix)}
                        </span>
                      )}
                      <span className="text-sm font-semibold text-accent">
                        {formatCurrency(resolveBasePrice(product))}
                      </span>
                    </div>
                  </div>
                </Link>
              );
            })
          )}
        </div>
      )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Buscar produtos"
        className="relative flex items-center justify-center w-11 h-11 rounded-xl bg-dark-surface border border-dark-border text-dark-text/70 hover:text-accent hover:border-accent/50 hover:shadow-[0_0_16px_rgba(59,130,246,0.25)] transition-all duration-200"
      >
        <Search size={20} />
      </button>

      {open && (
        <div className="fixed top-14 inset-x-4 mt-2 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:left-auto sm:mt-3 sm:w-96 z-50 animate-fade-in">
          <div className="relative rounded-2xl overflow-hidden bg-dark-surface border border-accent/25 shadow-[0_0_0_1px_rgba(59,130,246,0.1),0_24px_64px_rgba(0,0,0,0.55)]">
            <div className="absolute top-0 left-6 right-6 h-px bg-gradient-to-r from-transparent via-accent/60 to-transparent" />

            <div className="flex items-center gap-2 px-4 py-3.5 border-b border-dark-border">
              <Search size={16} className="text-accent flex-shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar produtos..."
                className="flex-1 min-w-0 bg-transparent text-sm text-dark-text placeholder:text-muted focus:outline-none"
              />
              {loading && <Loader2 size={16} className="text-muted animate-spin flex-shrink-0" />}
              <button
                onClick={handleClose}
                aria-label="Fechar busca"
                className="text-muted hover:text-dark-text transition-colors flex-shrink-0"
              >
                <X size={16} />
              </button>
            </div>

            {searched && !loading && (
              <div className="max-h-96 overflow-y-auto divide-y divide-dark-border">
                {results.length === 0 ? (
                  <div className="flex flex-col items-center gap-2 px-4 py-8 text-center">
                    <PackageSearch size={28} className="text-muted" />
                    <p className="text-sm text-muted">Nenhum produto encontrado</p>
                  </div>
                ) : (
                  results.map((product) => {
                    const hasDiscount =
                      hasLiveDiscount(product);

                    return (
                      <Link
                        key={product.id}
                        href={routes.produto(product.slug)}
                        onClick={handleClose}
                        className="flex items-center gap-3 px-4 py-3 hover:bg-dark-alt/40 transition-colors"
                      >
                        <div className="relative w-12 h-12 rounded-lg bg-dark-alt overflow-hidden flex-shrink-0">
                          {product.image_url && (
                            <Image
                              src={product.image_url}
                              alt={product.name}
                              fill
                              sizes="48px"
                              className="object-cover"
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-dark-text truncate">{product.name}</p>
                          <div className="flex items-center gap-1.5 mt-0.5">
                            {hasDiscount && (
                              <span className="text-xs text-muted line-through">
                                {formatCurrency(product.price_pix)}
                              </span>
                            )}
                            <span className="text-sm font-semibold text-accent">
                              {formatCurrency(resolveBasePrice(product))}
                            </span>
                          </div>
                        </div>
                      </Link>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

function useProductSearch(query: string) {
  const [results, setResults] = useState<ProductSearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const requestId = useRef(0);

  useEffect(() => {
    const term = query.trim();
    if (!term) {
      setResults([]);
      setSearched(false);
      setLoading(false);
      return;
    }
    setLoading(true);
    const current = ++requestId.current;
    const timer = setTimeout(async () => {
      try {
        const found = await searchProductsAction(term);
        if (requestId.current !== current) return;
        setResults(found);
        setSearched(true);
      } finally {
        if (requestId.current === current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [query]);

  return { results, loading, searched };
}

function MobileSearch() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const { results, loading, searched } = useProductSearch(query);
  // A tela cheia vai direto no <body> (portal): dentro do topo do site, que
  // tem fundo desfocado, um "fixed" ficaria preso ao tamanho do topo.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useBodyScrollLock(open);

  // A tela de busca fica sempre montada (escondida): assim o foco no campo
  // acontece DENTRO do toque, que é o único jeito do iPhone abrir o teclado.
  const openSearch = () => {
    setOpen(true);
    inputRef.current?.focus();
  };
  const close = () => {
    inputRef.current?.blur();
    setOpen(false);
    setQuery("");
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      {/* Barra no topo (só abre a busca) */}
      <button
        type="button"
        onClick={openSearch}
        aria-label="Buscar produtos"
        className="w-full flex items-center gap-2 h-10 px-3 rounded-xl bg-dark-surface border border-dark-border text-left active:border-accent/50 transition-colors"
      >
        <Search size={16} className="text-muted flex-shrink-0" />
        <span className="text-[15px] text-muted truncate">Buscar produtos...</span>
      </button>

      {/* Busca em tela cheia */}
      {mounted && createPortal(<div
        className={[
          "fixed inset-0 z-[70] flex flex-col bg-dark-bg h-[100dvh] transition-opacity duration-150",
          open ? "opacity-100" : "opacity-0 pointer-events-none",
        ].join(" ")}
        aria-hidden={!open}
        role="dialog"
        aria-label="Buscar produtos"
      >
        <div className="flex items-center gap-2 px-3 pb-3 pt-[calc(env(safe-area-inset-top)+12px)] border-b border-dark-border bg-dark-bg">
          <div className="flex flex-1 min-w-0 items-center gap-2 h-11 px-3 rounded-xl bg-dark-surface border border-accent/40">
            <Search size={17} className="text-accent flex-shrink-0" />
            <input
              ref={inputRef}
              tabIndex={open ? 0 : -1}
              type="search"
              inputMode="search"
              enterKeyHint="search"
              autoComplete="off"
              autoCorrect="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="O que você procura?"
              aria-label="Pesquisar produtos"
              className="flex-1 min-w-0 bg-transparent text-base text-dark-text placeholder:text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {loading && <Loader2 size={17} className="text-muted animate-spin flex-shrink-0" />}
            {query && !loading && (
              <button
                type="button"
                onClick={() => { setQuery(""); inputRef.current?.focus(); }}
                aria-label="Limpar"
                className="w-7 h-7 rounded-full bg-dark-alt flex items-center justify-center text-muted flex-shrink-0"
              >
                <X size={14} />
              </button>
            )}
          </div>
          <button type="button" onClick={close} className="px-2 h-11 text-sm font-semibold text-accent flex-shrink-0">
            Cancelar
          </button>
        </div>

        <div className="flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
          {!query.trim() ? (
            <div className="flex flex-col items-center text-center gap-2 px-8 pt-16">
              <span className="w-14 h-14 rounded-2xl bg-dark-surface border border-dark-border flex items-center justify-center">
                <Search size={24} className="text-accent" />
              </span>
              <p className="text-sm font-semibold text-dark-text mt-2">Busque pelo nome do produto</p>
              <p className="text-xs text-muted">Ex.: tirzepatida, retatrutida, peptídeos</p>
            </div>
          ) : searched && !loading && results.length === 0 ? (
            <div className="flex flex-col items-center text-center gap-2 px-8 pt-16">
              <PackageSearch size={32} className="text-muted" />
              <p className="text-sm font-semibold text-dark-text">Nenhum produto encontrado</p>
              <p className="text-xs text-muted">Confira a escrita ou tente outro nome.</p>
            </div>
          ) : (
            <ul className="divide-y divide-dark-border">
              {results.map((product) => {
                const hasDiscount = hasLiveDiscount(product);
                return (
                  <li key={product.id}>
                    <Link href={routes.produto(product.slug)} onClick={close} className="flex items-center gap-3 px-4 py-3 active:bg-dark-surface">
                      <div className="relative w-16 h-16 rounded-xl bg-dark-surface border border-dark-border overflow-hidden flex-shrink-0">
                        {product.image_url && <Image src={product.image_url} alt={product.name} fill sizes="64px" className="object-cover" />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] font-semibold text-dark-text leading-snug line-clamp-2">{product.name}</p>
                        <div className="flex items-center gap-2 mt-1">
                          {hasDiscount && <span className="text-xs text-muted line-through">{formatCurrency(product.price_pix)}</span>}
                          <span className="text-[15px] font-bold text-accent">{formatCurrency(resolveBasePrice(product))}</span>
                        </div>
                      </div>
                      <ChevronRight size={18} className="text-muted flex-shrink-0" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>, document.body)}
    </>
  );
}

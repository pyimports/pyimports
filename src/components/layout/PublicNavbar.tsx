"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { ShoppingCart, Menu, X, ChevronRight, UserRound } from "lucide-react";
import { useCartStore } from "@/store/cart-store";
import { useCartDrawerStore } from "@/store/cart-drawer-store";
import { routes } from "@/lib/routes";
import { formatCurrency } from "@/lib/formatters";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import { AnnouncementBell } from "@/components/layout/AnnouncementBell";
import { ProductSearchBar } from "@/components/layout/ProductSearchBar";
import { CurrencySwitcher } from "@/components/currency/CurrencySwitcher";
import { useCurrency } from "@/components/currency/CurrencyProvider";
import { showsCurrencyUi } from "@/components/currency/currencyPaths";
import type { Category, Announcement } from "@/types";

interface Props {
  categories: Category[];
  announcements?: Announcement[];
  whatsappNumber?: string;
  whatsappMessage?: string;
}

// Header no formato da Loja Ocampos:
//   Desktop — linha 1: logo | busca larga | avisos + carrinho (pílula com
//   subtotal); linha 2: categorias em maiúsculas, centralizadas.
//   Celular — hambúrguer à esquerda, logo centralizada, avisos + carrinho à
//   direita; busca e categorias ficam dentro do menu.
// Altura: 56px no celular (h-14) e 84px no desktop (h-14 + h-7) — o <main>
// das páginas usa pt-[106px] md:pt-[84px] (no celular o topo tem 2 linhas: 56px + busca).
export const PublicNavbar = ({ categories, announcements = [] }: Props) => {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const pathname = usePathname();

  const itemCount      = useCartStore((s) => s.getItemCount());
  const subtotal       = useCartStore((s) => s.getSubtotal());
  const openCartDrawer = useCartDrawerStore((s) => s.openDrawer);

  // Carrinho vem do localStorage: só mostra valores depois de montar (no
  // servidor é sempre vazio — sem isso, erro de hidratação).
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  useBodyScrollLock(menuOpen);

  // Botão USD/BRL + cotação — só com "Preço seguindo o dólar" ligado no
  // admin e só nas páginas de vitrine (ver currencyPaths).
  const { enabled: usdEnabled } = useCurrency();
  const showCurrency = usdEnabled && showsCurrencyUi(pathname);

  // Fecha o menu ao trocar de página.
  useEffect(() => setMenuOpen(false), [pathname]);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handler, { passive: true });
    return () => window.removeEventListener("scroll", handler);
  }, []);

  const categoryLinks = [
    { label: "Início", href: routes.home },
    // PROMOÇÕES junta produtos de QUALQUER categoria com promoção no ar
    // agora (igual Loja Ocampos) — não é uma categoria de verdade.
    { label: "Promoções", href: routes.promocoes },
    ...categories.map((cat) => ({ label: cat.name, href: routes.categoria(cat.slug) })),
  ];
  // Acompanhar pedido e atendimento ficam dentro de "Minha conta" (ícone de pessoa).
  const siteLinks = [
    { label: "Avaliações",        href: routes.avaliacoes },
  ];

  const isActive = (href: string): boolean => {
    if (href === routes.home) return pathname === routes.home;
    return pathname.startsWith(href);
  };

  const desktopLink = (link: { label: string; href: string }) => {
    const active = isActive(link.href);
    return (
      <Link
        key={link.label}
        href={link.href}
        className={[
          "relative text-xs font-bold uppercase tracking-wider whitespace-nowrap transition-colors duration-200 group pb-0.5",
          active ? "text-accent" : "text-dark-text/80 hover:text-accent",
        ].join(" ")}
      >
        {link.label}
        <span
          className={[
            "absolute bottom-0 left-0 h-0.5 rounded-full bg-accent transition-all duration-300",
            active ? "w-full" : "w-0 group-hover:w-full",
          ].join(" ")}
        />
      </Link>
    );
  };

  const mobileLink = (link: { label: string; href: string }) => {
    const active = isActive(link.href);
    return (
      <Link
        key={link.label}
        href={link.href}
        onClick={() => setMenuOpen(false)}
        className={[
          "flex items-center justify-between px-4 py-3.5 rounded-xl font-bold uppercase tracking-wide text-sm transition-colors",
          active
            ? "bg-accent/10 text-accent border border-accent/20"
            : "text-dark-text/80 hover:bg-dark-alt hover:text-accent",
        ].join(" ")}
      >
        {link.label}
        <ChevronRight size={16} className={active ? "text-accent" : "text-muted"} />
      </Link>
    );
  };

  return (
    <>
      <header
        className={[
          "fixed top-0 left-0 right-0 z-40 transition-all duration-300 border-b",
          scrolled
            ? "bg-dark-bg/98 backdrop-blur-md border-accent/10 shadow-[0_4px_32px_rgba(0,0,0,0.8)]"
            : "bg-dark-bg/90 backdrop-blur-sm border-accent/[0.06]",
        ].join(" ")}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          {/* ── Linha 1 ──
              Celular: menu à esquerda | logo no centro | conta + carrinho à direita
                       (a busca vai pra linha de baixo, na largura toda).
              Computador: logo | busca no meio | ações à direita. */}
          <div className="relative flex items-center h-14 gap-2 sm:gap-3 md:gap-6">

            {/* Hambúrguer — só celular, à esquerda */}
            <button
              className="md:hidden flex items-center justify-center w-10 h-10 rounded-xl bg-dark-surface border border-dark-border text-dark-text/70 hover:text-accent hover:border-accent/40 transition-all flex-shrink-0"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? "Fechar menu" : "Abrir menu"}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>

            {/* Logo — centralizada no celular */}
            <Link href={routes.home} className="flex items-center flex-shrink-0 absolute left-1/2 -translate-x-1/2 md:static md:translate-x-0">
              <Image
                src="/logo-china-imports-compact.png"
                alt="China Imports Tz"
                width={1241}
                height={325}
                priority
                unoptimized
                className="h-10 sm:h-11 md:h-[52px] w-auto max-w-[46vw] md:max-w-none object-contain transition-transform duration-300 hover:scale-105"
              />
            </Link>

            {/* Busca — computador (no celular fica na linha de baixo) */}
            <div className="hidden md:flex flex-1 min-w-0 md:max-w-3xl">
              <ProductSearchBar variant="inline" />
            </div>

            {/* Ações — direita */}
            <div className="flex items-center gap-2 sm:gap-3 flex-shrink-0 ml-auto">
              {showCurrency && (
                <div className="hidden md:block mr-1">
                  <CurrencySwitcher />
                </div>
              )}
              {/* Avisos — só desktop (no celular não cabe ao lado da busca) */}
              <div className="hidden md:block">
                <AnnouncementBell announcements={announcements} />
              </div>

              {/* Conta do cliente — só computador (no celular fica no menu ☰) */}
              <Link
                href="/minha-conta"
                aria-label="Minha conta"
                title="Minha conta"
                className="hidden md:flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-dark-surface border border-dark-border text-dark-text/80 hover:text-accent hover:border-accent/40 transition-all flex-shrink-0"
              >
                <UserRound size={18} />
              </Link>

              {/* Carrinho — pílula com subtotal no desktop, só ícone no celular */}
              <button
                type="button"
                onClick={openCartDrawer}
                aria-label="Carrinho de compras"
                className="relative flex items-center justify-center sm:justify-start gap-2 h-10 w-10 sm:h-11 sm:w-auto sm:pl-4 sm:pr-4 rounded-xl sm:rounded-full bg-accent text-white font-semibold text-sm hover:bg-accent-light transition-colors flex-shrink-0"
              >
                <ShoppingCart size={17} />
                <span className="hidden sm:inline tabular-nums">{formatCurrency(mounted ? subtotal : 0)}</span>
                {mounted && itemCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 bg-white text-accent text-[11px] font-bold rounded-full flex items-center justify-center leading-none shadow-sm">
                    {itemCount > 99 ? "99+" : itemCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* ── Linha 2 (só celular): busca na largura toda ── */}
          <div className="md:hidden pb-2.5">
            <ProductSearchBar variant="mobile" />
          </div>

          {/* Faixa da cotação — só celular (no desktop fica na linha 1). */}
          {showCurrency && (
            <div className="md:hidden flex items-center justify-center h-8 border-t border-dark-border/60">
              <CurrencySwitcher variant="strip" />
            </div>
          )}

          {/* ── Linha 2 (só desktop): categorias + seções do site ── */}
          <nav className="hidden md:flex items-center justify-center gap-7 lg:gap-9 h-7 border-t border-dark-border/60">
            {categoryLinks.map(desktopLink)}
            <span className="h-4 w-px bg-dark-border" aria-hidden />
            {siteLinks.map(desktopLink)}
          </nav>
        </div>
      </header>

      {/* Header é fixo: com a faixa da cotação no celular ele fica 32px mais
          alto — este espaçador empurra a página pra baixo na mesma medida. */}
      {showCurrency && <div className="md:hidden h-8" aria-hidden />}

      {/* ── Menu Mobile ── */}
      {menuOpen && (
        <div className={["md:hidden fixed inset-0 z-30 overflow-y-auto", showCurrency ? "pt-[138px]" : "pt-[106px]"].join(" ")}>
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setMenuOpen(false)} />

          <div className="relative bg-dark-bg border-b border-accent/10 shadow-2xl">
            <div className="max-w-7xl mx-auto px-4 py-3 space-y-1">
              {/* Minha conta — primeiro item, em destaque */}
              <Link
                href="/minha-conta"
                onClick={() => setMenuOpen(false)}
                className="flex items-center gap-3 p-3.5 mb-2 rounded-2xl border border-accent/30 bg-gradient-to-r from-accent/15 to-transparent active:bg-accent/20"
              >
                <span className="w-11 h-11 rounded-full bg-accent text-white flex items-center justify-center flex-shrink-0 shadow-[0_6px_18px_-6px_rgba(59,130,246,0.8)]">
                  <UserRound size={20} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-dark-text">Minha conta</span>
                  <span className="block text-xs text-muted">Pedidos, pagamentos, dados e PontosZ</span>
                </span>
                <ChevronRight size={18} className="text-accent flex-shrink-0" />
              </Link>

              <p className="px-4 pt-1 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-muted/70">
                Categorias
              </p>
              {categoryLinks.map(mobileLink)}

              <div className="h-px bg-dark-border my-2" />
              {siteLinks.map(mobileLink)}
            </div>
          </div>
        </div>
      )}
    </>
  );
};

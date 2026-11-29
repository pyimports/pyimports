"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard, ShoppingCart, Package, Users, LayoutGrid, X, ExternalLink, LogOut, ChevronRight, Settings,
} from "lucide-react";
import { routes } from "@/lib/routes";
import { NAV_GROUPS } from "@/components/admin/AdminSidebar";
import { NotificationBell } from "@/components/admin/NotificationBell";
import { AdminProfileMenu } from "@/components/admin/AdminProfileMenu";
import { CONFIG_GROUPS } from "@/lib/admin-config-sections";
import { logoutAdmin } from "@/lib/actions/auth";

// Admin no CELULAR (abaixo de lg): topo compacto com o nome da tela, barra
// de navegação fixa embaixo (estilo app) e um menu completo em tela cheia.
// No computador nada disso aparece — fica o menu lateral de sempre.

interface Props {
  adminName: string;
  adminEmail: string;
  adminRole: string;
  pendingProofs: number;
}

const TABS = [
  { label: "Início", href: routes.admin.dashboard, icon: LayoutDashboard },
  { label: "Pedidos", href: routes.admin.pedidos, icon: ShoppingCart },
  { label: "Produtos", href: routes.admin.produtos, icon: Package },
  { label: "Clientes", href: routes.admin.clientes, icon: Users },
];

const ALL_ITEMS: { label: string; href: string }[] = NAV_GROUPS.flatMap((g) => g.items as { label: string; href: string }[]);

function titleFor(pathname: string): string {
  if (pathname === "/admin/produtos/novo") return "Novo produto";
  if (/^\/admin\/produtos\/[^/]+\/editar/.test(pathname)) return "Editar produto";
  if (/^\/admin\/pedidos\/[^/]+/.test(pathname)) return "Pedido";
  if (/^\/admin\/clientes\/[^/]+/.test(pathname)) return "Cliente";
  const match = [...ALL_ITEMS]
    .sort((a, b) => b.href.length - a.href.length)
    .find((i) => pathname === i.href || pathname.startsWith(i.href + "/"));
  return match?.label ?? "Painel";
}

export function AdminMobileNav({ adminName, adminEmail, adminRole, pendingProofs }: Props) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  // Fecha o menu ao trocar de página e trava a rolagem do fundo com ele aberto.
  useEffect(() => { setMenuOpen(false); }, [pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = prev; };
  }, [menuOpen]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/");
  const tabActive = TABS.some((t) => isActive(t.href));
  const title = titleFor(pathname);

  return (
    <>
      {/* ── Topo ── */}
      <header className="lg:hidden sticky top-0 z-40 flex-shrink-0 bg-dark-bg/85 backdrop-blur-xl border-b border-dark-border pt-[env(safe-area-inset-top)]">
        <div className="flex items-center gap-3 h-14 px-4">
          <Link href={routes.admin.dashboard} aria-label="Dashboard" className="flex-shrink-0">
            <Image src="/z-icon.png" alt="Zelman" width={36} height={36} unoptimized className="w-9 h-9 rounded-full" />
          </Link>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#f2b705] leading-none">Painel Zelman</p>
            <h1 className="text-[17px] font-bold text-dark-text truncate leading-tight mt-0.5">{title}</h1>
          </div>
          <NotificationBell />
          <AdminProfileMenu name={adminName} email={adminEmail} role={adminRole} />
        </div>
      </header>

      {/* ── Barra de baixo ── */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-dark-surface/90 backdrop-blur-xl border-t border-dark-border pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5 h-16">
          {TABS.map((t) => {
            const active = isActive(t.href);
            const badge = t.href === routes.admin.pedidos && pendingProofs > 0 ? pendingProofs : 0;
            return (
              <Link key={t.href} href={t.href} className="relative flex flex-col items-center justify-center gap-1">
                {active && <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-b-full bg-gradient-to-r from-[#ffd84d] to-[#f2b705]" />}
                <span className={`relative flex items-center justify-center w-11 h-7 rounded-full transition-colors ${active ? "bg-accent/15 text-accent" : "text-muted"}`}>
                  <t.icon size={20} strokeWidth={active ? 2.4 : 2} />
                  {badge > 0 && (
                    <span className="absolute -top-1 right-0 min-w-[18px] h-[18px] px-1 rounded-full bg-warning text-[10px] font-bold text-[#1a1200] flex items-center justify-center shadow">
                      {badge > 9 ? "9+" : badge}
                    </span>
                  )}
                </span>
                <span className={`text-[10px] font-semibold ${active ? "text-dark-text" : "text-muted"}`}>{t.label}</span>
              </Link>
            );
          })}
          <button type="button" onClick={() => setMenuOpen(true)} className="relative flex flex-col items-center justify-center gap-1">
            {!tabActive && <span className="absolute top-0 left-1/2 -translate-x-1/2 w-8 h-[3px] rounded-b-full bg-gradient-to-r from-[#ffd84d] to-[#f2b705]" />}
            <span className={`flex items-center justify-center w-11 h-7 rounded-full ${!tabActive ? "bg-accent/15 text-accent" : "text-muted"}`}>
              <LayoutGrid size={20} />
            </span>
            <span className={`text-[10px] font-semibold ${!tabActive ? "text-dark-text" : "text-muted"}`}>Menu</span>
          </button>
        </div>
      </nav>

      {/* ── Menu em tela cheia ── */}
      {menuOpen && (
        <div className="lg:hidden fixed inset-0 z-50 bg-dark-bg/95 backdrop-blur-xl overflow-y-auto animate-fade-in">
          <div className="pt-[env(safe-area-inset-top)] pb-[calc(env(safe-area-inset-bottom)+24px)]">
            <div className="sticky top-0 z-10 flex items-center justify-between h-14 px-4 bg-dark-bg/90 backdrop-blur border-b border-dark-border">
              <div className="flex items-center gap-2.5">
                <Image src="/z-icon.png" alt="" width={32} height={32} unoptimized className="w-8 h-8 rounded-full" />
                <span className="text-base font-bold text-dark-text">Menu</span>
              </div>
              <button type="button" onClick={() => setMenuOpen(false)} aria-label="Fechar menu" className="w-10 h-10 rounded-full bg-dark-surface border border-dark-border flex items-center justify-center text-dark-text">
                <X size={18} />
              </button>
            </div>

            <div className="px-4 pt-5 space-y-6">
              {/* Quem está logado */}
              <div className="flex items-center gap-3 p-4 rounded-2xl border border-[#f2b705]/25 bg-gradient-to-br from-[#f2b705]/10 via-dark-surface to-accent/10">
                <span className="w-11 h-11 rounded-full p-[2px] bg-gradient-to-br from-[#ffd84d] to-accent flex-shrink-0">
                  <span className="w-full h-full rounded-full bg-dark-bg flex items-center justify-center text-sm font-extrabold text-[#ffd84d]">
                    {adminName.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase() || "A"}
                  </span>
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-dark-text truncate">{adminName}</p>
                  <p className="text-xs text-muted truncate">{adminEmail}</p>
                </div>
              </div>

              {NAV_GROUPS.filter((g) => g.label !== "Sistema").map((g) => (
                <section key={g.label}>
                  <p className="px-1 mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted">{g.label}</p>
                  <div className="grid grid-cols-3 gap-2.5">
                    {g.items.map((item) => {
                      const active = isActive(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          className={[
                            "flex flex-col items-center justify-center gap-2 aspect-[1/0.9] rounded-2xl border text-center px-1 transition-colors",
                            active ? "bg-accent/15 border-accent/50" : "bg-dark-surface border-dark-border active:bg-dark-hover",
                          ].join(" ")}
                        >
                          <span className={`w-10 h-10 rounded-xl flex items-center justify-center ${active ? "bg-accent text-white" : "bg-dark-alt text-accent"}`}>
                            <item.icon size={19} />
                          </span>
                          <span className="text-[11px] font-semibold text-dark-text leading-tight">{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ))}

              {/* Configurações com as subcategorias */}
              <section>
                <p className="px-1 mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-muted flex items-center gap-1.5">
                  <Settings size={12} /> Configurações
                </p>
                <div className="rounded-2xl border border-dark-border bg-dark-surface divide-y divide-dark-border overflow-hidden">
                  {CONFIG_GROUPS.flatMap((g) => g.sections).map((s) => (
                    <Link
                      key={s.id}
                      href={`${routes.admin.configuracoes}?aba=${s.id}`}
                      className="flex items-center justify-between px-4 py-3.5 active:bg-dark-hover"
                    >
                      <span>
                        <span className="block text-sm font-semibold text-dark-text">{s.label}</span>
                        <span className="block text-[11px] text-muted">{s.description}</span>
                      </span>
                      <ChevronRight size={16} className="text-muted flex-shrink-0" />
                    </Link>
                  ))}
                </div>
              </section>

              <div className="grid grid-cols-2 gap-2.5">
                <a href={routes.home} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 h-12 rounded-xl bg-dark-surface border border-dark-border text-sm font-semibold text-dark-text">
                  <ExternalLink size={16} /> Ver loja
                </a>
                <form action={logoutAdmin}>
                  <button type="submit" className="w-full flex items-center justify-center gap-2 h-12 rounded-xl bg-danger/10 border border-danger/30 text-sm font-semibold text-danger">
                    <LogOut size={16} /> Sair
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

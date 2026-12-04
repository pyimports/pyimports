import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ShieldCheck, Truck, Zap, CreditCard, ChevronDown, ArrowUp, UserRound, PackageCheck } from "lucide-react";
import { routes } from "@/lib/routes";
import { generateStoreWhatsAppLink } from "@/lib/whatsapp";
import type { Category } from "@/types";

interface Props {
  categories: Category[];
  whatsappNumber: string;
}

const WhatsAppIcon = ({ className = "w-4 h-4" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" className={`${className} fill-current`} aria-hidden>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/>
    <path d="M12 0C5.373 0 0 5.373 0 12c0 2.127.558 4.122 1.532 5.85L.057 23.945l6.27-1.647A11.944 11.944 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.805 9.805 0 01-5.001-1.368l-.359-.214-3.72.976 1.001-3.617-.235-.372A9.817 9.817 0 012.182 12C2.182 6.566 6.566 2.182 12 2.182S21.818 6.566 21.818 12 17.434 21.818 12 21.818z"/>
  </svg>
);

const TRUST = [
  { Icon: Zap, title: "Pix na hora", text: "Aprovação rápida" },
  { Icon: CreditCard, title: "Até 12x", text: "No cartão" },
  { Icon: ShieldCheck, title: "Discreto", text: "Embalagem neutra" },
  { Icon: Truck, title: "Rastreado", text: "Todo o Brasil" },
];

const INFO = ["Política de Privacidade", "Termos de Uso", "Política de Envios", "Trocas e Devoluções"];

// Seção de links: no celular abre/fecha (details), no computador fica aberta em coluna.
function LinkSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <>
      <details className="md:hidden group rounded-2xl border border-white/[0.07] bg-white/[0.02] open:bg-white/[0.03]">
        <summary className="list-none flex items-center justify-between px-4 h-14 cursor-pointer select-none [&::-webkit-details-marker]:hidden">
          <span className="text-[13px] font-bold uppercase tracking-[0.16em] text-dark-text">{title}</span>
          <span className="w-8 h-8 rounded-full bg-white/5 flex items-center justify-center transition-transform group-open:rotate-180">
            <ChevronDown size={16} className="text-[#ff5a5a]" />
          </span>
        </summary>
        <ul className="px-4 pb-4 -mt-1 space-y-1">{children}</ul>
      </details>
      <div className="hidden md:block">
        <h4 className="text-xs font-bold text-dark-text/80 mb-5 uppercase tracking-widest">{title}</h4>
        <ul className="space-y-3">{children}</ul>
      </div>
    </>
  );
}

const linkCls =
  "flex items-center justify-between md:inline py-2.5 md:py-0 text-sm text-muted hover:text-white transition-colors border-b border-white/[0.05] last:border-0 md:border-0";

export const PublicFooter = ({ categories, whatsappNumber }: Props) => (
  <footer className="relative bg-[#060914] overflow-hidden">
    {/* Brilhos de fundo + linha vermelho→azul no topo */}
    <div className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[700px] h-[260px] rounded-full bg-[#e11d24]/10 blur-3xl" aria-hidden />
    <div className="h-[2px] bg-gradient-to-r from-transparent via-[#ff3b3b] to-[#3b82f6] opacity-70" />

    <div className="relative max-w-6xl mx-auto px-4 sm:px-6 pt-10 md:pt-14 pb-[calc(env(safe-area-inset-bottom)+28px)]">
      {/* Garantias */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2.5 md:gap-4 mb-10 md:mb-14">
        {TRUST.map(({ Icon, title, text }) => (
          <div key={title} className="flex items-center gap-3 p-3.5 md:p-4 rounded-2xl border border-white/[0.07] bg-gradient-to-br from-white/[0.04] to-transparent">
            <span className="w-10 h-10 rounded-xl bg-[#e11d24]/12 border border-[#ff3b3b]/25 flex items-center justify-center flex-shrink-0">
              <Icon size={18} className="text-[#ff5a5a]" />
            </span>
            <span className="min-w-0">
              <span className="block text-[13px] md:text-sm font-bold text-white leading-tight">{title}</span>
              <span className="block text-[11px] md:text-xs text-muted truncate">{text}</span>
            </span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 md:gap-10 mb-10 md:mb-12">
        {/* Marca */}
        <div className="md:col-span-2 rounded-3xl md:rounded-none p-6 md:p-0 border md:border-0 border-white/[0.07] bg-gradient-to-br from-[#0f1733] to-[#0a0f24] md:bg-none text-center md:text-left">
          <Link href={routes.home} className="inline-block mb-4">
            <Image
              src="/logo-china-imports-compact.png"
              alt="China Imports Tz"
              width={1241}
              height={325}
              unoptimized
              className="h-12 md:h-12 w-auto object-contain mx-auto md:mx-0"
            />
          </Link>
          <p className="text-[11px] font-bold uppercase tracking-[0.22em] text-[#ff5a5a] mb-2">Importação de medicamentos e peptídeos</p>
          <p className="text-sm text-muted leading-relaxed max-w-sm mx-auto md:mx-0 mb-6">
            Produtos com procedência, atendimento especializado e entrega discreta em todo o Brasil.
          </p>
          <div className="flex flex-col sm:flex-row gap-2.5 sm:justify-center md:justify-start">
            <a
              href={generateStoreWhatsAppLink(whatsappNumber)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2.5 h-12 px-6 rounded-xl bg-whatsapp text-white text-sm font-bold shadow-[0_10px_28px_-12px_rgba(37,211,102,0.8)] hover:brightness-110 transition"
            >
              <WhatsAppIcon className="w-5 h-5" />
              Falar no WhatsApp
            </a>
            <Link
              href="/minha-conta"
              className="inline-flex items-center justify-center gap-2 h-12 px-6 rounded-xl border border-white/10 bg-white/[0.04] text-sm font-semibold text-dark-text hover:border-[#ff3b3b]/50 transition"
            >
              <UserRound size={17} />
              Minha conta
            </Link>
          </div>
        </div>

        {/* Loja */}
        <LinkSection title="Loja">
          {[
            { label: "Início", href: routes.home },
            { label: "Promoções", href: routes.promocoes },
            { label: "Calculadora de dosagem", href: routes.calculadora },
            ...categories.map((cat) => ({ label: cat.name, href: routes.categoria(cat.slug) })),
            { label: "Meus pedidos", href: routes.acompanharPedido },
          ].map((link) => (
            <li key={link.href}>
              <Link href={link.href} className={linkCls}>
                {link.label}
                <ChevronDown size={14} className="-rotate-90 text-muted/50 md:hidden" />
              </Link>
            </li>
          ))}
        </LinkSection>

        {/* Informações */}
        <LinkSection title="Informações">
          {INFO.map((label) => (
            <li key={label}>
              <span className={linkCls}>{label}</span>
            </li>
          ))}
        </LinkSection>
      </div>

      {/* Base */}
      <div className="h-px bg-gradient-to-r from-transparent via-white/10 to-transparent mb-6" />
      <div className="flex flex-col md:flex-row items-center justify-between gap-5">
        <div className="flex flex-wrap items-center justify-center gap-2">
          {["Pix", "Visa", "Mastercard", "Elo"].map((b) => (
            <span key={b} className="px-3 h-8 inline-flex items-center rounded-lg border border-white/10 bg-white/[0.04] text-[11px] font-bold tracking-wide text-dark-text/80">
              {b}
            </span>
          ))}
          <span className="px-3 h-8 inline-flex items-center gap-1.5 rounded-lg border border-success/25 bg-success/10 text-[11px] font-bold text-success">
            <PackageCheck size={13} /> Compra segura
          </span>
        </div>
        <div className="flex flex-col md:flex-row items-center gap-3 md:gap-6">
          <p className="text-xs text-muted/70 text-center">
            © {new Date().getFullYear()} China Imports Tz. Todos os direitos reservados.
          </p>
          <a href="#top" className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-white transition-colors">
            <ArrowUp size={14} /> Voltar ao topo
          </a>
        </div>
      </div>
    </div>
  </footer>
);

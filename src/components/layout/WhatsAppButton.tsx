"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { X } from "lucide-react";
import { useBodyScrollLock } from "@/lib/useBodyScrollLock";
import { waPhone } from "@/lib/whatsapp";
import type { WhatsAppGroupLink, WhatsAppTeamMember, WhatsAppTeamTab } from "@/lib/db/settings";

type TeamTabId = WhatsAppTeamTab;
const TAB_LABELS: { id: TeamTabId; label: string }[] = [
  { id: "vendedoras", label: "Vendedoras" },
  { id: "gerencia", label: "Gerência" },
  { id: "site", label: "Resp. Site" },
];

const QUOTE_MESSAGE = "Olá! Vim pelo site da China Imports Tz e gostaria de tirar uma dúvida.";
const GREETING = "Olá, posso te ajudar?";

type View = "menu" | "groups" | "team";

// Nas telas de compra o botão flutuante cobria o "Copiar" do Pix no celular —
// elas já têm o próprio botão "Preciso de ajuda — WhatsApp".
const HIDDEN_ON = ["/checkout", "/pagamento"];

const waLink = (phone: string) => `https://wa.me/${waPhone(phone)}?text=${encodeURIComponent(QUOTE_MESSAGE)}`;

// Botão flutuante de WhatsApp. Em vez de mandar direto pra um número, abre
// uma "tela de celular" no estilo do WhatsApp com duas opções: entrar nos
// grupos VIP ou falar com alguém da equipe (abas Vendedoras / Gerência /
// Resp. Site). Equipe e grupos: Admin → Configurações → WhatsApp
// (store_settings_public.whatsapp_team / whatsapp_groups). Sem ninguém
// cadastrado, usa o número da loja.
export const WhatsAppButton = ({
  phone,
  team = [],
  groups = [],
}: {
  phone: string;
  message?: string;
  team?: WhatsAppTeamMember[];
  groups?: WhatsAppGroupLink[];
}) => {
  const members: WhatsAppTeamMember[] = team.length > 0
    ? team
    : [{ name: "Atendimento China Imports", role: "Vendedora", phone, tab: "vendedoras" }];
  const TEAM_TABS = TAB_LABELS
    .map((t) => ({ ...t, contacts: members.filter((m) => m.tab === t.id) }))
    .filter((t) => t.contacts.length > 0);
  const WHATSAPP_GROUPS = groups;
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<View>("menu");
  const [teamTab, setTeamTab] = useState<TeamTabId>("vendedoras");
  // Sem grupos cadastrados o botão já abre direto na equipe.
  const startView: View = groups.length > 0 ? "menu" : "team";
  const [clock, setClock] = useState<Date | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  useBodyScrollLock(open);

  // Relógio real na barra de status (só existe com o menu aberto — nada
  // renderizado no servidor pra divergir na hidratação) + Esc fecha.
  useEffect(() => {
    if (!open) return;
    setClock(new Date());
    const id = setInterval(() => setClock(new Date()), 10_000);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus();
    return () => {
      clearInterval(id);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function openSheet() {
    setView(startView);
    setTeamTab(TEAM_TABS[0]?.id ?? "vendedoras");
    setOpen(true);
  }

  function close() {
    setOpen(false);
    setView(startView);
  }

  const activeTab = TEAM_TABS.find((t) => t.id === teamTab) ?? TEAM_TABS[0];
  const timeLabel = clock?.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) ?? "";
  const headerTitle = view === "menu" ? "China Imports Tz" : view === "groups" ? "Grupos VIP" : "Fale com a gente";
  const headerSub = view === "menu" ? "online" : view === "groups" ? `${WHATSAPP_GROUPS.length} grupos` : "equipe China Imports Tz";

  if (HIDDEN_ON.some((p) => pathname.startsWith(p))) return null;

  return (
    <>
      <div className="wa-float fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-50">
        <button
          type="button"
          onClick={openSheet}
          aria-label="Falar no WhatsApp"
          aria-haspopup="dialog"
          title="Falar no WhatsApp"
          className="relative w-14 h-14 bg-whatsapp rounded-full flex items-center justify-center shadow-lg shadow-whatsapp/30 hover:scale-110 active:scale-95 transition-transform duration-200"
        >
          <span className="absolute inset-0 rounded-full bg-whatsapp animate-ping opacity-20" />
          <WhatsAppIcon className="relative w-7 h-7 fill-white" />
        </button>
      </div>

      {open && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm animate-fade-in"
          onMouseDown={(e) => e.target === e.currentTarget && close()}
          role="dialog"
          aria-modal="true"
          aria-label="Fale com a China Imports Tz pelo WhatsApp"
        >
          {/* Moldura de celular: bezel escuro, câmera, botões laterais */}
          <div className="relative flex h-[min(86vh,680px)] w-full max-w-[360px] flex-col rounded-[44px] bg-gradient-to-b from-[#2a2a2a] to-[#111] p-2.5 shadow-[0_30px_80px_-20px_rgba(0,0,0,0.65)] ring-1 ring-[#f2b705]/35 animate-slide-up">
            <span className="absolute -left-[2px] top-24 h-10 w-[3px] rounded-l-full bg-[#1a1a1a]" aria-hidden />
            <span className="absolute -left-[2px] top-40 h-14 w-[3px] rounded-l-full bg-[#1a1a1a]" aria-hidden />
            <span className="absolute -right-[2px] top-32 h-16 w-[3px] rounded-r-full bg-[#1a1a1a]" aria-hidden />
            <div className="absolute left-1/2 top-4 z-10 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-black ring-[3px] ring-[#2a2a2a]" aria-hidden />

            <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[32px] bg-[#efeae2]">
              {/* Barra de status: hora real; sinal/wi-fi/bateria decorativos */}
              <div className="flex shrink-0 items-center justify-between bg-[#075e54] px-5 pb-1 pt-7 text-white">
                <span className="text-[12px] font-bold tabular-nums">{timeLabel}</span>
                <div className="flex items-center gap-1.5" aria-hidden>
                  <SignalBarsIcon className="h-2.5 w-3.5" />
                  <WifiIcon className="h-2.5 w-3.5" />
                  <BatteryIcon className="h-2.5 w-4" />
                </div>
              </div>

              {/* Cabeçalho do "chat" */}
              <div className="flex shrink-0 items-center gap-3 bg-[#075e54] px-4 pb-3 pt-1 text-white">
                {view !== "menu" && groups.length > 0 ? (
                  <button
                    type="button"
                    onClick={() => setView("menu")}
                    aria-label="Voltar"
                    className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/10"
                  >
                    <svg viewBox="0 0 20 20" fill="none" className="h-5 w-5">
                      <path d="M12.5 15 7.5 10l5-5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </button>
                ) : (
                  <Image src="/z-icon.png" alt="" width={36} height={36} unoptimized className="h-9 w-9 rounded-full ring-1 ring-[#f2b705]/60" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-bold leading-tight">{headerTitle}</p>
                  <p className="text-[11.5px] text-white/70">{headerSub}</p>
                </div>
                <button
                  ref={closeRef}
                  type="button"
                  onClick={close}
                  aria-label="Fechar"
                  className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                >
                  <X size={20} />
                </button>
              </div>

              {view === "team" && (
                <div className="flex shrink-0 border-b border-black/5 bg-white" role="tablist">
                  {TEAM_TABS.map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={teamTab === tab.id}
                      onClick={() => setTeamTab(tab.id)}
                      className={`flex-1 px-1 py-2.5 text-center text-[11.5px] font-bold uppercase tracking-wide transition-colors ${
                        teamTab === tab.id ? "border-b-2 border-[#25D366] text-[#075e54]" : "text-[#667781] hover:text-[#075e54]"
                      }`}
                    >
                      {tab.label} <span className="font-normal">({tab.contacts.length})</span>
                    </button>
                  ))}
                </div>
              )}

              <div
                className="flex-1 overflow-y-auto overscroll-contain"
                style={{ backgroundImage: "radial-gradient(rgba(0,0,0,0.035) 1px, transparent 1px)", backgroundSize: "18px 18px" }}
              >
                {view === "menu" && (
                  <div className="divide-y divide-black/5 bg-white/60">
                    <MenuRow
                      icon="👥"
                      bg="#25D366"
                      title="Grupos VIP no WhatsApp"
                      subtitle="Novidades e promoções em primeira mão"
                      onClick={() => setView("groups")}
                    />
                    <MenuRow
                      icon="💬"
                      bg="#b8860b"
                      title="Fale com a gente"
                      subtitle="Vendedoras, gerência e suporte do site"
                      onClick={() => setView("team")}
                    />
                  </div>
                )}

                {view === "groups" && (
                  <div className="divide-y divide-black/5 bg-white/60">
                    {WHATSAPP_GROUPS.length === 0 ? (
                      <p className="p-5 text-center text-[13px] text-[#54656f]">Nenhum grupo disponível no momento.</p>
                    ) : (
                      WHATSAPP_GROUPS.map((g) => (
                        <ContactLink key={g.inviteLink} href={g.inviteLink} avatar="👥" bg="#25D366">
                          <p className="truncate text-[14.5px] font-bold text-[#111b21]">{g.label}</p>
                          <p className="truncate text-[12.5px] text-[#667781]">Grupo no WhatsApp</p>
                        </ContactLink>
                      ))
                    )}
                  </div>
                )}

                {view === "team" && (
                  <div className="divide-y divide-black/5 bg-white/60" role="tabpanel">
                    {activeTab.contacts.map((p) => (
                      <ContactLink key={p.name + p.phone} href={waLink(p.phone)} avatar={p.name[0]} bg="#b8860b">
                        <p className="truncate text-[14.5px] font-bold text-[#111b21]">
                          {p.name} <span className="font-normal text-[#667781]">· {p.role}</span>
                        </p>
                        <p className="mt-0.5 flex items-center gap-1 truncate text-[12.5px] text-[#667781]">
                          <DoubleCheckIcon className="h-3.5 w-3.5 shrink-0 text-[#53bdeb]" />
                          {GREETING}
                        </p>
                      </ContactLink>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="mx-auto mb-1 mt-2 h-[5px] w-28 shrink-0 rounded-full bg-white/25" aria-hidden />
          </div>
        </div>
      )}
    </>
  );
};

function MenuRow({ icon, bg, title, subtitle, onClick }: { icon: string; bg: string; title: string; subtitle: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-3 px-4 py-3.5 text-left transition-colors hover:bg-black/[0.03] active:bg-black/[0.05]"
    >
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[19px]" style={{ backgroundColor: bg }}>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-[14.5px] font-bold text-[#111b21]">{title}</p>
        <p className="truncate text-[12.5px] text-[#667781]">{subtitle}</p>
      </div>
      <svg viewBox="0 0 20 20" fill="none" className="h-4 w-4 shrink-0 text-[#8696a0]">
        <path d="M7.5 5 12.5 10l-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}

// Linha clicável inteira. Grupos ganham o botão "Entrar" (entrar num grupo
// é um pedido maior que abrir uma conversa); pessoas mostram só a prévia.
function ContactLink({ href, avatar, bg, children }: { href: string; avatar: string; bg: string; children: React.ReactNode }) {
  const isGroup = href.includes("chat.whatsapp.com");
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-black/[0.03] active:bg-black/[0.05]"
    >
      <span
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[17px] font-extrabold text-white"
        style={{ backgroundColor: bg }}
      >
        {avatar}
      </span>
      <div className="min-w-0 flex-1">{children}</div>
      {isGroup && <span className="shrink-0 rounded-full bg-[#25D366] px-3.5 py-1.5 text-[12px] font-bold text-white">Entrar</span>}
    </a>
  );
}

function WhatsAppIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z" />
      <path d="M12 0C5.373 0 0 5.373 0 12c0 2.127.558 4.122 1.532 5.85L.057 23.945l6.27-1.647A11.944 11.944 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.805 9.805 0 01-5.001-1.368l-.359-.214-3.72.976 1.001-3.617-.235-.372A9.817 9.817 0 012.182 12C2.182 6.566 6.566 2.182 12 2.182S21.818 6.566 21.818 12 17.434 21.818 12 21.818z" />
    </svg>
  );
}

function DoubleCheckIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 11" fill="none" className={className} aria-hidden>
      <path d="M1 5.5 4 8.5 10 1.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M5.5 5.5 8.5 8.5 14.5 1.5" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SignalBarsIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 11" fill="currentColor" className={className}>
      <rect x="0" y="7" width="2.6" height="4" rx="0.6" />
      <rect x="4.5" y="5" width="2.6" height="6" rx="0.6" />
      <rect x="9" y="3" width="2.6" height="8" rx="0.6" />
      <rect x="13.4" y="0" width="2.6" height="11" rx="0.6" />
    </svg>
  );
}

function WifiIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 12" fill="none" className={className}>
      <path d="M1 4.3a10 10 0 0 1 14 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M3.6 7.1a6.3 6.3 0 0 1 8.8 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M6.3 9.8a2.6 2.6 0 0 1 3.4 0" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

function BatteryIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 12" fill="none" className={className}>
      <rect x="0.75" y="0.75" width="19.5" height="10.5" rx="2.5" stroke="currentColor" strokeWidth="1.3" />
      <rect x="21.5" y="4" width="1.8" height="4" rx="0.8" fill="currentColor" />
      <rect x="2.3" y="2.3" width="15.4" height="7.4" rx="1.3" fill="currentColor" />
    </svg>
  );
}

import React from "react";
import { ScanLine, Fingerprint, CalendarCheck2, Package, ExternalLink, PowerOff, SearchX } from "lucide-react";
import { formatRegistryDate, type QrInfoItem } from "@/lib/qr-codes";

// Página oficial do produto (aberta pela câmera do celular) — também usada na
// prévia ao vivo do admin. Sem dependências de servidor: recebe tudo pronto.

export interface QrViewData {
  code: string;
  product_name: string;
  product_image_url: string | null;
  brand_name: string | null;
  brand_logo_url: string | null;
  description: string | null;
  info: QrInfoItem[];
  created_at: string | null;
}

const STORE_NAME = "China Imports TZ";
const STORE_URL = "https://chinaimportstz.vercel.app";

export const formatQrCode = (code: string) => code.toUpperCase().replace(/(.{5})(?=.)/g, "$1-");

function Backdrop() {
  return (
    <>
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[620px] h-[460px] rounded-full bg-[#3b82f6]/20 blur-[110px]" />
      <div aria-hidden className="pointer-events-none absolute top-[38%] -left-40 w-[420px] h-[420px] rounded-full bg-[#ff2a2a]/[0.13] blur-[110px]" />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.2] [background-image:linear-gradient(rgba(143,180,255,0.18)_1px,transparent_1px),linear-gradient(90deg,rgba(143,180,255,0.18)_1px,transparent_1px)] [background-size:34px_34px] [mask-image:radial-gradient(ellipse_at_50%_30%,black_25%,transparent_75%)]"
      />
    </>
  );
}

function Footer() {
  return (
    <footer className="relative mt-12 pb-8 text-center">
      <div aria-hidden className="mx-auto mb-6 h-px w-40 bg-gradient-to-r from-transparent via-white/25 to-transparent" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-china-imports.png" alt={STORE_NAME} className="mx-auto h-7 w-auto opacity-90" />
      <p className="mt-3 text-[11.5px] leading-relaxed text-[#7f8bb3]">
        Página oficial gerada pelo sistema da {STORE_NAME}.
      </p>
      <a href={STORE_URL} className="mt-2 inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#8fb4ff] hover:text-white transition-colors">
        Visitar a loja <ExternalLink size={11} />
      </a>
      <p className="mt-3 text-[10.5px] text-[#5d6890]">© {new Date().getFullYear()} {STORE_NAME}</p>
    </footer>
  );
}

function Shell({ children, compact = false }: { children: React.ReactNode; compact?: boolean }) {
  return (
    <div className={`relative isolate overflow-hidden bg-[#060a1a] text-white ${compact ? "min-h-full" : "min-h-[100dvh]"}`}>
      <Backdrop />
      <div className="relative mx-auto w-full max-w-[480px] px-5 pt-8">{children}</div>
    </div>
  );
}

export function QrProductView({ data, compact = false, preview = false }: { data: QrViewData; compact?: boolean; preview?: boolean }) {
  const brandInitial = (data.brand_name ?? data.product_name).trim().charAt(0).toUpperCase();
  const registered = data.created_at ? formatRegistryDate(data.created_at) : null;

  return (
    <Shell compact={compact}>
      {preview && (
        <div className="mb-5 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-center text-[11.5px] font-semibold text-amber-200">
          Pré-visualização — só administradores veem esta página assim
        </div>
      )}

      {/* Marca */}
      <header className="flex flex-col items-center text-center">
        <div className="relative">
          <div aria-hidden className="absolute -inset-3 rounded-[28px] bg-gradient-to-br from-[#ff3b3b]/30 to-[#3b82f6]/30 blur-xl" />
          <div className="relative rounded-[22px] p-px bg-gradient-to-br from-white/40 via-white/10 to-white/25">
            <div className="flex h-[76px] min-w-[76px] max-w-[200px] items-center justify-center rounded-[21px] bg-white/[0.06] backdrop-blur-md px-3">
              {data.brand_logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={data.brand_logo_url} alt={data.brand_name ?? "Marca"} className="max-h-[52px] max-w-[176px] w-auto object-contain" />
              ) : (
                <span className="text-[30px] font-black bg-gradient-to-b from-white to-[#9fb0e0] bg-clip-text text-transparent">{brandInitial}</span>
              )}
            </div>
          </div>
        </div>
        {data.brand_name && (
          <p className="mt-3 text-[11px] font-bold uppercase tracking-[0.28em] text-[#c9d2ef]">{data.brand_name}</p>
        )}

        <span className="mt-5 inline-flex items-center gap-2 h-8 pl-1.5 pr-3.5 rounded-full border border-white/12 bg-white/[0.04] backdrop-blur-md text-[10.5px] font-bold uppercase tracking-[0.2em] text-white/90">
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-[#ff4141] to-[#b3121a] shadow-[0_0_12px_rgba(255,59,59,0.55)]">
            <ScanLine size={11} strokeWidth={2.6} />
          </span>
          Página oficial do produto
        </span>
      </header>

      {/* Foto */}
      <div className="relative mt-7">
        <div aria-hidden className="pointer-events-none absolute -inset-6 rounded-[44px] bg-[radial-gradient(60%_55%_at_30%_25%,rgba(255,42,42,0.22),transparent_70%),radial-gradient(60%_55%_at_75%_80%,rgba(59,130,246,0.28),transparent_70%)] blur-2xl" />
        <div className="relative rounded-[30px] p-[2px] bg-gradient-to-br from-[#ff3b3b] via-[#1b2a66] to-[#3b82f6] shadow-[0_30px_80px_-30px_rgba(59,130,246,0.6)]">
          <div className="relative aspect-square overflow-hidden rounded-[28px] bg-[radial-gradient(80%_70%_at_50%_45%,#16224d_0%,#0a0f24_70%)]">
            {data.product_image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={data.product_image_url} alt={data.product_name} className="absolute inset-0 h-full w-full object-cover" />
            ) : (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-[#5d6890]">
                <Package size={48} strokeWidth={1.2} />
                <span className="text-[12px]">Sem imagem</span>
              </div>
            )}
            <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-1/3 bg-gradient-to-b from-white/[0.07] to-transparent" />
          </div>
        </div>
      </div>

      {/* Nome + descrição */}
      <section className="mt-8 text-center">
        <h1 className="text-[30px] leading-[1.08] font-extrabold tracking-tight bg-gradient-to-b from-white via-white to-[#a9b8e6] bg-clip-text text-transparent break-words">
          {data.product_name || "Nome do produto"}
        </h1>
        <span aria-hidden className="mx-auto mt-4 block h-[3px] w-16 rounded-full bg-gradient-to-r from-[#ff3b3b] via-white/80 to-[#3b82f6] shadow-[0_0_14px_rgba(255,59,59,0.55)]" />
        {data.description && (
          <p className="mt-5 whitespace-pre-line text-[14.5px] leading-relaxed text-[#aab4d4]">{data.description}</p>
        )}
      </section>

      {/* Informações documentadas */}
      {data.info.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 flex items-center gap-2 text-[10.5px] font-extrabold uppercase tracking-[0.22em] text-[#ff6b6b]">
            <span className="h-px w-5 bg-[#ff6b6b]/60" /> Informações do produto
          </h2>
          <div className="rounded-[22px] p-px bg-gradient-to-br from-white/[0.14] via-white/[0.04] to-white/[0.1]">
            <dl className="divide-y divide-white/[0.07] rounded-[21px] bg-[#0a0f24]/85 backdrop-blur-md">
              {data.info.map((item, i) => (
                <div key={i} className="px-4 py-3.5">
                  <dt className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#7f8bb3]">{item.label}</dt>
                  <dd className="mt-1 text-[14.5px] font-semibold text-white break-words whitespace-pre-line">{item.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </section>
      )}

      {/* Registro no sistema */}
      <section className="mt-6">
        <div className="relative overflow-hidden rounded-[22px] border border-[#3b82f6]/25 bg-gradient-to-br from-[#3b82f6]/[0.12] via-[#0a0f24]/80 to-[#0a0f24]/80 p-4">
          <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-[#3b82f6]/20 blur-2xl" />
          <div className="relative flex items-start gap-3">
            <span className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#3b82f6] to-[#1d3fb8] shadow-[0_0_16px_rgba(59,130,246,0.5)]">
              <Fingerprint size={19} />
            </span>
            <div className="min-w-0">
              <p className="text-[13.5px] font-bold text-white">Código vinculado a um registro no sistema</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#aab4d4]">
                Este QR Code corresponde ao registro abaixo, cadastrado no sistema da {STORE_NAME}.
              </p>
            </div>
          </div>
          <div className="relative mt-4 grid grid-cols-2 gap-2">
            <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
              <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#7f8bb3]">Registro</p>
              <p className="mt-0.5 font-mono text-[13px] font-bold tracking-wider text-white">{formatQrCode(data.code)}</p>
            </div>
            <div className="rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2.5">
              <p className="text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#7f8bb3]">Situação</p>
              <p className="mt-0.5 inline-flex items-center gap-1.5 text-[13px] font-bold text-[#4ade80]">
                <span className="relative flex h-2 w-2">
                  <span className="absolute inset-0 rounded-full bg-[#4ade80] opacity-60 animate-ping" />
                  <span className="relative h-2 w-2 rounded-full bg-[#4ade80]" />
                </span>
                Ativo
              </p>
            </div>
          </div>
          {registered && (
            <p className="relative mt-3 flex items-center gap-1.5 text-[11.5px] text-[#7f8bb3]">
              <CalendarCheck2 size={13} className="text-[#8fb4ff]" /> Cadastrado em {registered}
            </p>
          )}
        </div>
      </section>

      <Footer />
    </Shell>
  );
}

// Código existe mas foi desativado — não mostra nenhuma informação do produto.
export function QrStatusView({ kind }: { kind: "inactive" | "not-found" }) {
  const inactive = kind === "inactive";
  const Icon = inactive ? PowerOff : SearchX;
  return (
    <Shell>
      <div className="flex min-h-[70dvh] flex-col items-center justify-center text-center">
        <div className="relative">
          <div aria-hidden className="absolute -inset-4 rounded-full bg-gradient-to-br from-[#ff3b3b]/30 to-[#3b82f6]/30 blur-2xl" />
          <div className="relative flex h-20 w-20 items-center justify-center rounded-[24px] border border-white/15 bg-white/[0.05] backdrop-blur-md">
            <Icon size={32} className={inactive ? "text-[#ffb020]" : "text-[#ff6b6b]"} strokeWidth={1.8} />
          </div>
        </div>
        <span className="mt-6 text-[10.5px] font-extrabold uppercase tracking-[0.24em] text-[#ff6b6b]">
          {inactive ? "Código desativado" : "Código não encontrado"}
        </span>
        <h1 className="mt-3 text-[26px] font-extrabold tracking-tight text-white">
          {inactive ? "Página indisponível no momento" : "Não encontramos este código"}
        </h1>
        <p className="mt-3 max-w-[340px] text-[14px] leading-relaxed text-[#aab4d4]">
          {inactive
            ? "Este QR Code está desativado e as informações deste produto não estão disponíveis agora."
            : "O endereço lido não corresponde a nenhum produto cadastrado. Confira se o QR Code foi escaneado por completo."}
        </p>
        <a
          href={STORE_URL}
          className="mt-7 inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-b from-[#ff4545] to-[#c8141b] px-5 text-[14px] font-extrabold text-white shadow-[0_10px_26px_-10px_rgba(255,59,59,0.8)] transition hover:brightness-110"
        >
          Ir para a loja <ExternalLink size={15} />
        </a>
      </div>
      <Footer />
    </Shell>
  );
}

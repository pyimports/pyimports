"use client";

import React, { useRef, useState, useTransition } from "react";
import Link from "next/link";
import {
  Plus, QrCode, Pencil, Trash2, Link2, Check, Download, FileImage, FileCode2, ExternalLink, Package, CalendarDays, TriangleAlert,
} from "lucide-react";
import { Toggle } from "@/components/common/Toggle";
import { QrCodeArt, downloadQrPng, downloadQrSvg, qrFileName } from "@/components/qr/QrCodeArt";
import { formatQrCode } from "@/components/qr/QrProductView";
import { setQrCodeActive, deleteQrCode } from "@/lib/actions/qr-codes";
import { qrPublicUrl, type QrCodeRecord } from "@/lib/qr-codes";
import { routes } from "@/lib/routes";

const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric", timeZone: "America/Sao_Paulo" });

function QrCard({ rec, onChange, onDelete }: { rec: QrCodeRecord; onChange: (r: QrCodeRecord) => void; onDelete: (id: string) => void }) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [copied, setCopied] = useState(false);
  const [busy, startTransition] = useTransition();
  const url = qrPublicUrl(rec.code);
  const file = qrFileName(rec.product_name, rec.code);

  const toggle = (active: boolean) => {
    onChange({ ...rec, is_active: active });
    startTransition(async () => {
      const r = await setQrCodeActive(rec.id, active);
      if (r.error) { alert(r.error); onChange({ ...rec, is_active: !active }); }
    });
  };

  const remove = () => {
    if (!confirm(`Excluir o QR Code de "${rec.product_name}"?\n\nQuem escanear um QR já impresso verá "código não encontrado". Esta ação não pode ser desfeita.`)) return;
    startTransition(async () => {
      const r = await deleteQrCode(rec.id);
      if (r.error) alert(r.error);
      else onDelete(rec.id);
    });
  };

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* bloqueado */ }
  };

  return (
    <article className={`group relative rounded-[22px] p-px transition-all ${rec.is_active ? "bg-gradient-to-br from-[#ff3b3b]/70 via-[#1b2a66] to-[#3b82f6]/70" : "bg-white/10"} ${busy ? "opacity-70" : ""}`}>
      <div className="h-full rounded-[21px] bg-[#0a0f24] p-4">
        <div className="flex gap-4">
          {/* Foto */}
          <div className="relative h-[92px] w-[92px] flex-shrink-0 overflow-hidden rounded-2xl bg-[#0d1430] border border-white/10">
            {rec.product_image_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={rec.product_image_url} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full items-center justify-center text-muted"><Package size={28} strokeWidth={1.3} /></span>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                {rec.brand_name && <p className="truncate text-[10px] font-bold uppercase tracking-[0.18em] text-muted">{rec.brand_name}</p>}
                <h3 className="truncate text-[15.5px] font-extrabold text-white">{rec.product_name}</h3>
              </div>
              <span className={`flex-shrink-0 inline-flex items-center gap-1.5 h-6 px-2.5 rounded-full text-[10.5px] font-bold ${rec.is_active ? "bg-[#4ade80]/12 text-[#4ade80] border border-[#4ade80]/30" : "bg-white/[0.05] text-muted border border-white/10"}`}>
                <span className={`h-1.5 w-1.5 rounded-full ${rec.is_active ? "bg-[#4ade80]" : "bg-muted"}`} />
                {rec.is_active ? "Ativo" : "Desativado"}
              </span>
            </div>
            <p className="mt-1.5 font-mono text-[11.5px] text-[#8fb4ff]">{formatQrCode(rec.code)}</p>
            <p className="mt-1 flex items-center gap-1.5 text-[11.5px] text-muted"><CalendarDays size={12} /> Criado em {fmtDate(rec.created_at)}</p>
          </div>

          {/* QR (no celular fica oculto, mas continua no DOM pros downloads) */}
          <div className="hidden sm:block flex-shrink-0 rounded-xl bg-white p-1 shadow-[0_8px_24px_-10px_rgba(59,130,246,0.6)]">
            <QrCodeArt ref={svgRef} value={url} size={84} title={`QR Code de ${rec.product_name}`} />
          </div>
        </div>

        {/* Ações */}
        <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.07] pt-3.5">
          <Toggle checked={rec.is_active} onChange={toggle} size="sm" />
          <span className="mr-auto text-[11.5px] text-muted">{rec.is_active ? "Publicado" : "Rascunho"}</span>

          <Link href={routes.admin.qrCode(rec.id)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-[12px] font-semibold text-white hover:border-[#3b82f6]/50 transition-colors">
            <Pencil size={13} /> Editar
          </Link>
          <button type="button" onClick={copy} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-[12px] font-semibold text-white hover:border-[#3b82f6]/50 transition-colors">
            {copied ? <Check size={13} className="text-[#4ade80]" /> : <Link2 size={13} />} {copied ? "Copiado" : "Link"}
          </button>
          <button type="button" title="Baixar PNG (alta resolução)" onClick={() => svgRef.current && downloadQrPng(svgRef.current, file)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-[12px] font-semibold text-white hover:border-[#3b82f6]/50 transition-colors">
            <FileImage size={13} /> PNG
          </button>
          <button type="button" title="Baixar SVG (vetorial para gráfica)" onClick={() => svgRef.current && downloadQrSvg(svgRef.current, file)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-[12px] font-semibold text-white hover:border-[#3b82f6]/50 transition-colors">
            <FileCode2 size={13} /> SVG
          </button>
          <a href={`${url}${rec.is_active ? "" : "?preview=1"}`} target="_blank" rel="noopener noreferrer" title="Abrir página" className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-white hover:border-[#3b82f6]/50 transition-colors">
            <ExternalLink size={13} />
          </a>
          <button type="button" onClick={remove} title="Excluir" className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/[0.04] text-muted hover:text-danger hover:border-danger/50 transition-colors">
            <Trash2 size={13} />
          </button>
        </div>
      </div>
    </article>
  );
}

export function QrCodesClient({ initial, loadError }: { initial: QrCodeRecord[]; loadError?: string }) {
  const [items, setItems] = useState(initial);
  const active = items.filter((i) => i.is_active).length;

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <section className="relative overflow-hidden rounded-[24px] p-px bg-gradient-to-r from-[#ff3b3b]/70 via-[#1b2a66] to-[#3b82f6]/70">
        <div className="relative flex flex-col gap-4 rounded-[23px] bg-[#0a0f24] p-5 sm:flex-row sm:items-center">
          <div aria-hidden className="pointer-events-none absolute -left-16 -top-16 h-48 w-48 rounded-full bg-[#ff2a2a]/20 blur-3xl" />
          <div aria-hidden className="pointer-events-none absolute -right-10 -bottom-20 h-48 w-48 rounded-full bg-[#3b82f6]/20 blur-3xl" />
          <span className="relative flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff4141] to-[#b3121a] text-white shadow-[0_0_20px_rgba(255,59,59,0.5)]">
            <QrCode size={24} />
          </span>
          <div className="relative flex-1">
            <h1 className="text-[22px] font-extrabold tracking-tight text-white">QR Codes</h1>
            <p className="mt-0.5 text-[13px] text-muted">
              Páginas oficiais de produto abertas pela câmera do celular ·{" "}
              <b className="text-white">{items.length}</b> cadastrado{items.length !== 1 ? "s" : ""}, <b className="text-[#4ade80]">{active}</b> ativo{active !== 1 ? "s" : ""}
            </p>
          </div>
          <Link
            href={routes.admin.novoQrCode}
            className="relative inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#ff4545] to-[#c8141b] px-5 text-[14px] font-extrabold text-white shadow-[0_10px_26px_-10px_rgba(255,59,59,0.8)] transition hover:brightness-110"
          >
            <Plus size={17} /> Novo QR Code
          </Link>
        </div>
      </section>

      {loadError && (
        <div className="flex gap-2.5 rounded-2xl border border-amber-400/30 bg-amber-400/10 p-4 text-[13px] text-amber-200">
          <TriangleAlert size={17} className="mt-0.5 flex-shrink-0 text-amber-400" /> {loadError}
        </div>
      )}

      {!loadError && items.length === 0 ? (
        <div className="relative overflow-hidden rounded-[24px] border border-dashed border-white/15 bg-white/[0.02] px-6 py-14 text-center">
          <div aria-hidden className="pointer-events-none absolute left-1/2 top-0 h-40 w-72 -translate-x-1/2 rounded-full bg-[#3b82f6]/15 blur-3xl" />
          <div className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-white/15 bg-white/[0.04]">
            <QrCode size={30} className="text-[#8fb4ff]" />
          </div>
          <h2 className="relative mt-5 text-[18px] font-extrabold text-white">Nenhum QR Code ainda</h2>
          <p className="relative mx-auto mt-1.5 max-w-sm text-[13.5px] text-muted">
            Cadastre o produto, confira a prévia e baixe o QR em PNG ou SVG para imprimir na etiqueta.
          </p>
          <Link href={routes.admin.novoQrCode} className="relative mt-6 inline-flex h-11 items-center gap-2 rounded-xl bg-gradient-to-b from-[#ff4545] to-[#c8141b] px-5 text-[14px] font-extrabold text-white">
            <Plus size={17} /> Criar o primeiro
          </Link>
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {items.map((rec) => (
            <QrCard
              key={rec.id}
              rec={rec}
              onChange={(r) => setItems((prev) => prev.map((x) => (x.id === r.id ? r : x)))}
              onDelete={(id) => setItems((prev) => prev.filter((x) => x.id !== id))}
            />
          ))}
        </div>
      )}

      <p className="flex items-center justify-center gap-1.5 text-center text-[11.5px] text-muted">
        <Download size={12} /> O link de cada QR é fixo: editar as informações não muda o código impresso.
      </p>
    </div>
  );
}

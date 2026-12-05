"use client";

import React, { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft, Package, Award, ListChecks, Globe, Upload, X, Plus, Trash2, ChevronUp, ChevronDown, Loader2,
  Link2, Check, FileImage, FileCode2, ExternalLink, Smartphone, QrCode, Save, Lock,
} from "lucide-react";
import { Toggle } from "@/components/common/Toggle";
import { QrProductView, formatQrCode } from "@/components/qr/QrProductView";
import { QrCodeArt, downloadQrPng, downloadQrSvg, qrFileName } from "@/components/qr/QrCodeArt";
import { createQrCode, updateQrCode, protectQrCode } from "@/lib/actions/qr-codes";
import { ShieldCheck, ShieldPlus } from "lucide-react";
import { QR_LIMITS, qrPublicUrl, type QrCodeRecord, type QrInfoItem } from "@/lib/qr-codes";
import { routes } from "@/lib/routes";

const SUGGESTIONS = ["Fabricante", "Lote", "Fabricação", "Validade", "Concentração", "Apresentação", "Armazenamento", "Origem"];

const inputCls =
  "w-full h-11 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 text-[16px] sm:text-[14px] text-white placeholder:text-muted/70 outline-none transition-colors focus:border-[#3b82f6]/60 focus:bg-white/[0.06]";

function Section({ icon, title, hint, children }: { icon: React.ReactNode; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="rounded-[22px] p-px bg-gradient-to-br from-white/[0.12] via-white/[0.04] to-white/[0.08]">
      <div className="rounded-[21px] bg-[#0a0f24] p-4 sm:p-5">
        <header className="mb-4 flex items-start gap-3">
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ff4141] to-[#b3121a] text-white shadow-[0_0_14px_rgba(255,59,59,0.45)]">{icon}</span>
          <div>
            <h2 className="text-[15px] font-bold text-white">{title}</h2>
            {hint && <p className="mt-0.5 text-[12px] text-muted">{hint}</p>}
          </div>
        </header>
        {children}
      </div>
    </section>
  );
}

function Field({ label, counter, children }: { label: string; counter?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 flex items-center justify-between text-[12px] font-semibold text-[#c9d2ef]">
        {label}
        {counter && <span className="font-mono text-[10.5px] text-muted">{counter}</span>}
      </span>
      {children}
    </label>
  );
}

function ImagePicker({ value, onChange, kind, label, contain = false }: {
  value: string | null; onChange: (url: string | null) => void; kind: "produto" | "logo"; label: string; contain?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("kind", kind);
      const res = await fetch("/api/admin/upload-qr", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Falha no envio");
      onChange(json.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Falha no envio");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div>
      <span className="mb-1.5 block text-[12px] font-semibold text-[#c9d2ef]">{label}</span>
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={`relative flex flex-shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-dashed transition-colors ${
            kind === "logo" ? "h-20 w-32" : "h-28 w-28"
          } ${value ? "border-white/15 bg-[#0d1430]" : "border-white/20 bg-white/[0.03] hover:border-[#3b82f6]/60"}`}
        >
          {value ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={value} alt="" className={`h-full w-full ${contain ? "object-contain p-2" : "object-cover"}`} />
          ) : (
            <span className="flex flex-col items-center gap-1 text-muted">
              <Upload size={18} />
              <span className="text-[11px] font-semibold">Enviar</span>
            </span>
          )}
          {uploading && (
            <span className="absolute inset-0 flex items-center justify-center bg-black/60"><Loader2 size={20} className="animate-spin text-white" /></span>
          )}
        </button>
        <div className="space-y-2 text-[11.5px] text-muted">
          <p>PNG, JPEG ou WEBP · até 8 MB{kind === "logo" ? " · fundo transparente fica melhor" : " · quadrada fica melhor"}</p>
          <div className="flex gap-2">
            <button type="button" onClick={() => inputRef.current?.click()} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-[12px] font-semibold text-white hover:border-[#3b82f6]/50">
              <Upload size={13} /> {value ? "Trocar" : "Escolher"}
            </button>
            {value && (
              <button type="button" onClick={() => onChange(null)} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.04] px-2.5 text-[12px] font-semibold text-muted hover:text-danger hover:border-danger/50">
                <X size={13} /> Remover
              </button>
            )}
          </div>
          {error && <p className="text-danger">{error}</p>}
        </div>
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        className="hidden"
        onChange={(e) => {
          const input = e.currentTarget;
          const f = input.files?.[0];
          // limpa o campo só depois do envio (permite reenviar o mesmo arquivo)
          if (f) upload(f).finally(() => { input.value = ""; });
        }}
      />
    </div>
  );
}

// Moldura de celular com a página oficial renderizada em escala.
function PhonePreview({ children }: { children: React.ReactNode }) {
  const W = 390, SCALE = 0.74;
  return (
    <div className="mx-auto" style={{ width: W * SCALE + 20 }}>
      <div className="relative rounded-[42px] p-[10px] bg-gradient-to-b from-[#2a3358] via-[#141a33] to-[#0a0e20] shadow-[0_30px_70px_-25px_rgba(59,130,246,0.55),inset_0_0_0_1px_rgba(255,255,255,0.12)]">
        <div className="absolute left-1/2 top-[18px] z-20 h-[18px] w-[86px] -translate-x-1/2 rounded-full bg-black" />
        <div className="relative overflow-hidden rounded-[32px] bg-[#060a1a]" style={{ height: 600 * SCALE + 80 }}>
          <div className="h-full overflow-y-auto scrollbar-hide">
            <div style={{ width: W, transform: `scale(${SCALE})`, transformOrigin: "top left", paddingTop: 34 }}>{children}</div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Proteção para QR impresso em massa: liga uma vez e não desliga pelo painel.
function ProtectBox({ id, initial }: { id: string; initial: boolean }) {
  const [on, setOn] = useState(initial);
  const [err, setErr] = useState<string | null>(null);
  const [busy, start] = useTransition();
  if (on) {
    return (
      <div className="mt-3 flex items-start gap-3 rounded-2xl border border-[#fbbf24]/30 bg-[#fbbf24]/[0.07] p-3.5">
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-[#fbbf24]/15 text-[#fbbf24]"><ShieldCheck size={18} /></span>
        <div>
          <p className="text-[14px] font-bold text-white">QR protegido</p>
          <p className="mt-0.5 text-[12px] text-muted">Etiquetas impressas usam este código. Ele não pode ser excluído; os dados podem ser editados normalmente.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="mt-3 rounded-2xl border border-white/10 bg-white/[0.02] p-3.5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[14px] font-bold text-white">Proteger QR impresso</p>
          <p className="mt-0.5 text-[12px] text-muted">Use quando o QR for para a gráfica: ele nunca mais poderá ser excluído.</p>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (!confirm("Proteger este QR Code?\n\nDepois de protegido ele NÃO poderá ser excluído pelo painel (as informações continuam editáveis).")) return;
            setErr(null);
            start(async () => {
              const r = await protectQrCode(id);
              if (r.error) setErr(r.error);
              else setOn(true);
            });
          }}
          className="inline-flex h-9 flex-shrink-0 items-center gap-1.5 rounded-lg border border-[#fbbf24]/40 bg-[#fbbf24]/10 px-3 text-[12.5px] font-bold text-[#fbbf24] hover:bg-[#fbbf24]/20 disabled:opacity-60"
        >
          <ShieldPlus size={14} /> Proteger
        </button>
      </div>
      {err && <p className="mt-2 text-[12px] text-danger">{err}</p>}
    </div>
  );
}

export function QrCodeEditor({ record, justCreated = false }: { record?: QrCodeRecord; justCreated?: boolean }) {
  const router = useRouter();
  const [saving, startSaving] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);
  const [mobileTab, setMobileTab] = useState<"form" | "preview">("form");
  const svgRef = useRef<SVGSVGElement>(null);

  const [productName, setProductName] = useState(record?.product_name ?? "");
  const [productImage, setProductImage] = useState<string | null>(record?.product_image_url ?? null);
  const [brandName, setBrandName] = useState(record?.brand_name ?? "");
  const [brandLogo, setBrandLogo] = useState<string | null>(record?.brand_logo_url ?? null);
  const [description, setDescription] = useState(record?.description ?? "");
  const [info, setInfo] = useState<QrInfoItem[]>(record?.info?.length ? record.info : [{ label: "", value: "" }]);
  const [active, setActive] = useState(record?.is_active ?? false);

  const url = record ? qrPublicUrl(record.code) : null;

  const setItem = (i: number, patch: Partial<QrInfoItem>) => setInfo((prev) => prev.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const move = (i: number, d: -1 | 1) =>
    setInfo((prev) => {
      const j = i + d;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  const addItem = (label = "") =>
    setInfo((prev) => {
      const empty = prev.findIndex((x) => !x.label && !x.value);
      if (empty >= 0 && label) return prev.map((x, k) => (k === empty ? { label, value: "" } : x));
      return prev.length >= QR_LIMITS.infoItems ? prev : [...prev, { label, value: "" }];
    });

  const payload = () => ({
    product_name: productName,
    product_image_url: productImage,
    brand_name: brandName || null,
    brand_logo_url: brandLogo,
    description: description || null,
    info: info.filter((x) => x.label.trim() || x.value.trim()),
    is_active: active,
  });

  const submit = () => {
    setError(null);
    startSaving(async () => {
      if (record) {
        const r = await updateQrCode(record.id, payload());
        if (r.error) { setError(r.error); return; }
        setSaved(true);
        setTimeout(() => setSaved(false), 2200);
        router.refresh();
      } else {
        const r = await createQrCode(payload());
        if (r.error || !r.id) { setError(r.error ?? "Erro ao criar."); return; }
        router.replace(`${routes.admin.qrCode(r.id)}?criado=1`);
      }
    });
  };

  const copy = async () => {
    if (!url) return;
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1600); } catch { /* bloqueado */ }
  };

  const previewData = {
    code: record?.code ?? "xxxxxxxxxx",
    product_name: productName,
    product_image_url: productImage,
    brand_name: brandName || null,
    brand_logo_url: brandLogo,
    description: description || null,
    info: info.filter((x) => x.label.trim() && x.value.trim()),
    created_at: record?.created_at ?? new Date().toISOString(),
  };

  const qrPanel = (
    <section className="rounded-[22px] p-px bg-gradient-to-br from-[#ff3b3b]/70 via-[#1b2a66] to-[#3b82f6]/70">
      <div className="relative overflow-hidden rounded-[21px] bg-[#070b1c] p-4">
        <div aria-hidden className="pointer-events-none absolute -right-12 -top-12 h-40 w-40 rounded-full bg-[#3b82f6]/25 blur-3xl" />
        <div className="relative mb-3 flex items-center gap-2">
          <QrCode size={16} className="text-[#ff6b6b]" />
          <span className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-[#ff6b6b]">QR Code</span>
          {record && <span className="ml-auto font-mono text-[11px] text-[#8fb4ff]">{formatQrCode(record.code)}</span>}
        </div>

        {record && url ? (
          <>
            <div className="relative mx-auto w-fit rounded-2xl bg-white p-2 shadow-[0_18px_40px_-16px_rgba(59,130,246,0.7)]">
              <QrCodeArt ref={svgRef} value={url} size={176} title={`QR Code de ${record.product_name}`} />
            </div>
            <p className="relative mt-3 flex items-center justify-center gap-1.5 text-[11px] text-muted">
              <Lock size={11} /> Link fixo — não muda ao editar
            </p>
            <div className="relative mt-2 flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] p-1.5 pl-3">
              <span className="min-w-0 flex-1 truncate font-mono text-[11.5px] text-[#c9d2ef]">{url.replace("https://", "")}</span>
              <button type="button" onClick={copy} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/[0.08] px-2.5 text-[12px] font-semibold text-white hover:bg-white/[0.14]">
                {copied ? <Check size={13} className="text-[#4ade80]" /> : <Link2 size={13} />} {copied ? "Copiado" : "Copiar"}
              </button>
            </div>
            <div className="relative mt-2.5 grid grid-cols-2 gap-2">
              <button type="button" onClick={() => svgRef.current && downloadQrPng(svgRef.current, qrFileName(record.product_name, record.code))} className="flex h-10 items-center justify-center gap-2 rounded-xl bg-gradient-to-b from-[#ff4545] to-[#c8141b] text-[13px] font-extrabold text-white shadow-[0_8px_20px_-8px_rgba(255,59,59,0.8)] hover:brightness-110">
                <FileImage size={15} /> PNG
              </button>
              <button type="button" onClick={() => svgRef.current && downloadQrSvg(svgRef.current, qrFileName(record.product_name, record.code))} className="flex h-10 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.05] text-[13px] font-bold text-white hover:bg-white/[0.09]">
                <FileCode2 size={15} /> SVG
              </button>
            </div>
            <p className="relative mt-2 text-center text-[10.5px] text-muted">PNG 2400 px para uso geral · SVG vetorial para gráfica</p>
            <a href={`${url}${record.is_active ? "" : "?preview=1"}`} target="_blank" rel="noopener noreferrer" className="relative mt-3 flex h-10 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] text-[12.5px] font-semibold text-[#c9d2ef] hover:text-white">
              <ExternalLink size={14} /> Abrir página {record.is_active ? "publicada" : "(prévia)"}
            </a>
          </>
        ) : (
          <div className="relative rounded-2xl border border-dashed border-white/15 bg-white/[0.02] px-4 py-8 text-center">
            <QrCode size={34} className="mx-auto text-[#8fb4ff]/60" />
            <p className="mt-3 text-[13px] font-semibold text-white">O QR Code é gerado ao salvar</p>
            <p className="mt-1 text-[12px] text-muted">Ele recebe um endereço fixo no domínio da loja.</p>
          </div>
        )}
      </div>
    </section>
  );

  return (
    <div className="space-y-5">
      {/* Topo */}
      <div className="flex items-center gap-3">
        <Link href={routes.admin.qrCodes} aria-label="Voltar" className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] text-white hover:border-white/25">
          <ArrowLeft size={18} />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-muted">QR Codes</p>
          <h1 className="truncate text-[20px] font-extrabold tracking-tight text-white">{record ? record.product_name : "Novo QR Code"}</h1>
        </div>
        {record && (
          <span className={`hidden sm:inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-[11px] font-bold ${active ? "bg-[#4ade80]/12 text-[#4ade80] border border-[#4ade80]/30" : "bg-white/[0.05] text-muted border border-white/10"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${active ? "bg-[#4ade80]" : "bg-muted"}`} /> {active ? "Ativo" : "Desativado"}
          </span>
        )}
      </div>

      {/* Abas no celular */}
      <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1 lg:hidden">
        {(["form", "preview"] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setMobileTab(t)}
            className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-[13px] font-bold transition-colors ${mobileTab === t ? "bg-[#e11d24] text-white" : "text-muted"}`}
          >
            {t === "form" ? <><Package size={14} /> Informações</> : <><Smartphone size={14} /> Prévia e QR</>}
          </button>
        ))}
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
        {/* Formulário */}
        <div className={`space-y-4 ${mobileTab === "form" ? "" : "hidden lg:block"}`}>
          <Section icon={<Package size={17} />} title="Produto" hint="O que o cliente vê no topo da página.">
            <div className="space-y-4">
              <Field label="Nome do produto *" counter={`${productName.length}/${QR_LIMITS.productName}`}>
                <input value={productName} maxLength={QR_LIMITS.productName} onChange={(e) => setProductName(e.target.value)} placeholder="Ex.: Tirzepatida 60 mg" className={inputCls} />
              </Field>
              <ImagePicker label="Imagem do produto" kind="produto" value={productImage} onChange={setProductImage} />
              <Field label="Descrição" counter={`${description.length}/${QR_LIMITS.description}`}>
                <textarea
                  value={description}
                  maxLength={QR_LIMITS.description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  placeholder="Texto de apresentação do produto."
                  className={`${inputCls} h-auto py-3 leading-relaxed resize-y`}
                />
              </Field>
            </div>
          </Section>

          <Section icon={<Award size={17} />} title="Marca" hint="Aparece em destaque no topo da página.">
            <div className="space-y-4">
              <Field label="Nome da marca" counter={`${brandName.length}/${QR_LIMITS.brandName}`}>
                <input value={brandName} maxLength={QR_LIMITS.brandName} onChange={(e) => setBrandName(e.target.value)} placeholder="Ex.: USA Peptides" className={inputCls} />
              </Field>
              <ImagePicker label="Logo da marca" kind="logo" value={brandLogo} onChange={setBrandLogo} contain />
            </div>
          </Section>

          <Section icon={<ListChecks size={17} />} title="Informações documentadas" hint="Dados do produto exibidos em lista (lote, validade, fabricante…).">
            <div className="mb-3 flex flex-wrap gap-1.5">
              {SUGGESTIONS.filter((s) => !info.some((i) => i.label.toLowerCase() === s.toLowerCase())).map((s) => (
                <button key={s} type="button" onClick={() => addItem(s)} className="inline-flex h-7 items-center gap-1 rounded-full border border-white/10 bg-white/[0.03] px-2.5 text-[11.5px] font-semibold text-[#c9d2ef] hover:border-[#ff3b3b]/50 hover:text-white">
                  <Plus size={11} /> {s}
                </button>
              ))}
            </div>
            <div className="space-y-2.5">
              {info.map((item, i) => (
                <div key={i} className="rounded-2xl border border-white/10 bg-white/[0.02] p-2.5">
                  <div className="flex items-start gap-2">
                    <div className="grid flex-1 gap-2 sm:grid-cols-[180px_1fr]">
                      <input value={item.label} maxLength={QR_LIMITS.infoLabel} onChange={(e) => setItem(i, { label: e.target.value })} placeholder="Título (ex.: Lote)" className={`${inputCls} h-10 font-semibold`} />
                      <input value={item.value} maxLength={QR_LIMITS.infoValue} onChange={(e) => setItem(i, { value: e.target.value })} placeholder="Valor (ex.: TZ-2026-11)" className={`${inputCls} h-10`} />
                    </div>
                    <div className="flex flex-col gap-1 sm:flex-row">
                      <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Subir" className="flex h-[19px] w-8 sm:h-10 items-center justify-center rounded-lg border border-white/10 text-muted hover:text-white disabled:opacity-30"><ChevronUp size={14} /></button>
                      <button type="button" onClick={() => move(i, 1)} disabled={i === info.length - 1} aria-label="Descer" className="flex h-[19px] w-8 sm:h-10 items-center justify-center rounded-lg border border-white/10 text-muted hover:text-white disabled:opacity-30"><ChevronDown size={14} /></button>
                    </div>
                    <button type="button" onClick={() => setInfo((prev) => (prev.length === 1 ? [{ label: "", value: "" }] : prev.filter((_, k) => k !== i)))} aria-label="Remover" className="flex h-10 w-9 items-center justify-center rounded-lg border border-white/10 text-muted hover:text-danger hover:border-danger/50"><Trash2 size={14} /></button>
                  </div>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => addItem()} disabled={info.length >= QR_LIMITS.infoItems} className="mt-3 inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-white/15 text-[13px] font-semibold text-[#c9d2ef] hover:border-[#3b82f6]/60 hover:text-white disabled:opacity-40">
              <Plus size={15} /> Adicionar informação
            </button>
          </Section>

          <Section icon={<Globe size={17} />} title="Publicação">
            <div className="flex items-start justify-between gap-4 rounded-2xl border border-white/10 bg-white/[0.02] p-3.5">
              <div>
                <p className="text-[14px] font-bold text-white">{active ? "Ativo — página no ar" : "Desativado — rascunho"}</p>
                <p className="mt-0.5 text-[12px] text-muted">
                  {active
                    ? "Quem escanear o QR vê a página oficial do produto."
                    : "Quem escanear vê “código desativado”, sem nenhuma informação do produto."}
                </p>
              </div>
              <Toggle checked={active} onChange={setActive} />
            </div>
            {record && <ProtectBox id={record.id} initial={record.is_protected} />}
          </Section>
        </div>

        {/* Prévia + QR */}
        <aside className={`space-y-4 lg:sticky lg:top-6 ${mobileTab === "preview" ? "" : "hidden lg:block"}`}>
          {qrPanel}
          <div>
            <p className="mb-2.5 flex items-center justify-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-muted">
              <Smartphone size={13} /> Prévia ao vivo
            </p>
            <PhonePreview>
              <QrProductView data={previewData} compact />
            </PhonePreview>
          </div>
        </aside>
      </div>

      {/* Barra de salvar */}
      <div className="sticky bottom-[calc(env(safe-area-inset-bottom)+76px)] lg:bottom-4 z-30">
        <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-[#070b1c]/95 p-2.5 pl-4 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.9)] backdrop-blur-md">
          <p className={`min-w-0 flex-1 line-clamp-2 text-[12px] sm:text-[12.5px] leading-snug ${error ? "text-danger" : saved || justCreated ? "text-[#4ade80]" : "text-muted"}`}>
            {error ?? (saved ? "Alterações salvas — o link do QR continua o mesmo." : justCreated ? "QR Code criado! Baixe em PNG ou SVG no painel ao lado." : record ? "Edite e salve. O QR impresso continua válido." : "Preencha e salve para gerar o QR Code.")}
          </p>
          <Link href={routes.admin.qrCodes} className="hidden sm:inline-flex h-10 items-center rounded-xl px-4 text-[13px] font-semibold text-muted hover:text-white">Cancelar</Link>
          <button
            type="button"
            onClick={submit}
            disabled={saving}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-gradient-to-b from-[#ff4545] to-[#c8141b] px-5 text-[13.5px] font-extrabold text-white shadow-[0_8px_20px_-8px_rgba(255,59,59,0.8)] hover:brightness-110 disabled:opacity-60"
          >
            {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
            {record ? "Salvar" : "Criar QR Code"}
          </button>
        </div>
      </div>
    </div>
  );
}

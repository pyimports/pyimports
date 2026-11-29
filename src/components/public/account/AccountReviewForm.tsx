"use client";

import React, { useEffect, useRef, useState } from "react";
import { ArrowLeft, ImagePlus, Video, X, AlertTriangle, Loader2, Send, Coins, Play } from "lucide-react";
import { signReviewMediaUploads, submitAccountReview, type MyReviewableOrder } from "@/lib/actions/account-reviews";

// Escala de rostinhos → nota 1 a 5 (salva em customer_reviews.rating).
export const REVIEW_FACES = [
  { rating: 1, emoji: "😡", label: "Péssimo" },
  { rating: 2, emoji: "😕", label: "Não gostei" },
  { rating: 3, emoji: "😐", label: "Regular" },
  { rating: 4, emoji: "😊", label: "Gostei" },
  { rating: 5, emoji: "😍", label: "Amei!" },
] as const;

const MAX_IMAGES = 4;
const MAX_VIDEOS = 2;
const IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const VIDEO_TYPES = ["video/mp4", "video/quicktime", "video/webm", "video/3gpp"];

interface Media {
  file: File;
  url: string; // prévia local
  kind: "image" | "video";
}

export function AccountReviewForm({
  order,
  onBack,
  onDone,
}: {
  order: MyReviewableOrder;
  onBack: () => void;
  onDone: () => void;
}) {
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [media, setMedia] = useState<Media[]>([]);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [progress, setProgress] = useState("");
  const imageInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);

  useEffect(() => () => media.forEach((m) => URL.revokeObjectURL(m.url)), [media]);

  const images = media.filter((m) => m.kind === "image");
  const videos = media.filter((m) => m.kind === "video");

  const addFiles = (files: FileList | null, kind: "image" | "video") => {
    setError("");
    if (!files) return;
    const next: Media[] = [];
    for (const f of Array.from(files)) {
      const types = kind === "image" ? IMAGE_TYPES : VIDEO_TYPES;
      if (!types.includes(f.type)) { setError(kind === "image" ? "Foto em JPG, PNG ou WEBP." : "Vídeo em MP4, MOV ou WEBM."); continue; }
      if (kind === "image" && f.size > 10 * 1024 * 1024) { setError("Foto muito grande — máximo 10 MB."); continue; }
      if (kind === "video" && f.size > 50 * 1024 * 1024) { setError("Vídeo muito grande — máximo 50 MB."); continue; }
      next.push({ file: f, url: URL.createObjectURL(f), kind });
    }
    setMedia((prev) => {
      const limit = kind === "image" ? MAX_IMAGES : MAX_VIDEOS;
      const already = prev.filter((m) => m.kind === kind).length;
      return [...prev, ...next.slice(0, Math.max(0, limit - already))];
    });
  };

  const remove = (url: string) => setMedia((prev) => prev.filter((m) => m.url !== url));

  const canSend = rating > 0 && text.trim().length >= 5 && !sending;
  const face = REVIEW_FACES.find((f) => f.rating === rating);

  const send = async () => {
    if (!canSend) return;
    setSending(true);
    setError("");
    try {
      let imageUrls: string[] = [];
      let videoUrls: string[] = [];
      if (media.length > 0) {
        setProgress("Preparando envio...");
        const signed = await signReviewMediaUploads(
          order.id,
          media.map((m) => ({ name: m.file.name, type: m.file.type, size: m.file.size }))
        );
        if (signed.error || !signed.uploads) throw new Error(signed.error ?? "Erro ao preparar o envio.");
        for (let i = 0; i < media.length; i++) {
          setProgress(`Enviando ${media[i].kind === "video" ? "vídeo" : "foto"} ${i + 1} de ${media.length}...`);
          const body = new FormData();
          body.append("cacheControl", "3600");
          body.append("", media[i].file);
          const put = await fetch(signed.uploads[i].signedUrl, { method: "PUT", body, headers: { "x-upsert": "false" } });
          if (!put.ok) throw new Error("Falha ao enviar um arquivo. Verifique a internet e tente de novo.");
        }
        imageUrls = signed.uploads.filter((u) => u.kind === "image").map((u) => u.publicUrl);
        videoUrls = signed.uploads.filter((u) => u.kind === "video").map((u) => u.publicUrl);
      }
      setProgress("Enviando avaliação...");
      const res = await submitAccountReview({ orderId: order.id, rating, description: text, images: imageUrls, videos: videoUrls });
      if (res.error) throw new Error(res.error);
      onDone();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível enviar.");
    } finally {
      setSending(false);
      setProgress("");
    }
  };

  return (
    <div className="space-y-5 max-w-3xl">
      <button type="button" onClick={onBack} disabled={sending} className="flex items-center gap-1.5 text-sm text-muted hover:text-accent transition-colors">
        <ArrowLeft size={15} /> Voltar
      </button>

      <div className="rounded-2xl border border-dark-border bg-dark-surface p-6 sm:p-8 space-y-7">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#f2b705]">Avaliar pedido #{order.order_number}</p>
          <p className="mt-1 text-sm text-muted">{order.items.map((i) => `${i.quantity}x ${i.name}`).join(" · ")}</p>
        </div>

        {/* Rostinhos */}
        <div>
          <h3 className="text-base font-bold text-dark-text">Como foi sua experiência?</h3>
          <div className="mt-4 grid grid-cols-5 gap-2 sm:gap-3">
            {REVIEW_FACES.map((f) => {
              const active = rating === f.rating;
              return (
                <button
                  key={f.rating}
                  type="button"
                  onClick={() => setRating(f.rating)}
                  aria-pressed={active}
                  className={[
                    "flex flex-col items-center gap-1.5 py-3 sm:py-4 rounded-2xl border transition-all",
                    active
                      ? "border-[#f2b705]/70 bg-[#f2b705]/10 shadow-[0_10px_30px_-12px_rgba(242,183,5,0.7)] -translate-y-0.5"
                      : "border-dark-border bg-dark-alt hover:border-accent/40",
                  ].join(" ")}
                >
                  <span className={`text-3xl sm:text-4xl transition-transform ${active ? "scale-125" : rating ? "grayscale opacity-50" : ""}`}>{f.emoji}</span>
                  <span className={`text-[10px] sm:text-xs font-semibold ${active ? "text-[#ffd84d]" : "text-muted"}`}>{f.label}</span>
                </button>
              );
            })}
          </div>
          {face && <p className="mt-3 text-center text-sm text-dark-text">Você escolheu: <strong>{face.emoji} {face.label}</strong></p>}
        </div>

        {/* Texto */}
        <div>
          <label className="block text-sm font-semibold text-dark-text mb-2">Conte como foi</label>
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, 1500))}
            rows={5}
            placeholder="O que achou do produto, da entrega, do atendimento..."
            className="w-full rounded-xl bg-dark-alt border border-dark-border px-4 py-3 text-sm text-dark-text placeholder:text-muted/60 focus:outline-none focus:border-accent/60 resize-none"
          />
          <p className="text-right text-[11px] text-muted mt-1">{text.length}/1500</p>
        </div>

        {/* Aviso etiqueta Shopee */}
        <div className="flex items-start gap-3 p-4 rounded-xl border border-warning/40 bg-warning/10">
          <AlertTriangle size={20} className="text-warning flex-shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-bold text-warning">Atenção: não exponha seus dados!</p>
            <p className="text-dark-text/80 mt-1 leading-relaxed">
              Antes de enviar foto ou vídeo, <strong>cubra ou corte a etiqueta da Shopee</strong>: ela mostra seu nome,
              endereço, telefone e código de rastreio. Mostre só o produto.
            </p>
          </div>
        </div>

        {/* Fotos e vídeos */}
        <div>
          <div className="flex items-baseline justify-between mb-3">
            <h4 className="text-sm font-semibold text-dark-text">Fotos e vídeos <span className="text-muted font-normal">(opcional)</span></h4>
            <span className="text-[11px] text-muted">até {MAX_IMAGES} fotos e {MAX_VIDEOS} vídeos</span>
          </div>
          <input ref={imageInput} type="file" accept={IMAGE_TYPES.join(",")} multiple className="hidden" onChange={(e) => { addFiles(e.target.files, "image"); e.target.value = ""; }} />
          <input ref={videoInput} type="file" accept={VIDEO_TYPES.join(",")} multiple className="hidden" onChange={(e) => { addFiles(e.target.files, "video"); e.target.value = ""; }} />
          <div className="grid grid-cols-2 gap-3">
            <button type="button" disabled={sending || images.length >= MAX_IMAGES} onClick={() => imageInput.current?.click()} className="flex items-center justify-center gap-2 h-12 rounded-xl border border-accent/40 bg-accent/10 text-accent text-sm font-semibold hover:bg-accent/15 disabled:opacity-40 transition-colors">
              <ImagePlus size={17} /> Adicionar fotos
            </button>
            <button type="button" disabled={sending || videos.length >= MAX_VIDEOS} onClick={() => videoInput.current?.click()} className="flex items-center justify-center gap-2 h-12 rounded-xl border border-accent/40 bg-accent/10 text-accent text-sm font-semibold hover:bg-accent/15 disabled:opacity-40 transition-colors">
              <Video size={17} /> Adicionar vídeo
            </button>
          </div>
          {media.length > 0 && (
            <div className="mt-3 grid grid-cols-3 sm:grid-cols-4 gap-2">
              {media.map((m) => (
                <div key={m.url} className="relative aspect-square rounded-xl overflow-hidden border border-dark-border bg-dark-alt">
                  {m.kind === "image" ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={m.url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <>
                      <video src={m.url} className="w-full h-full object-cover" muted playsInline preload="metadata" />
                      <span className="absolute inset-0 flex items-center justify-center"><span className="w-9 h-9 rounded-full bg-black/60 flex items-center justify-center"><Play size={16} className="text-white" /></span></span>
                    </>
                  )}
                  <button type="button" onClick={() => remove(m.url)} disabled={sending} aria-label="Remover" className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/70 text-white flex items-center justify-center hover:bg-danger transition-colors">
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {error && <p className="text-sm text-danger bg-danger/10 border border-danger/20 rounded-xl px-3 py-2">{error}</p>}

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 border-t border-dark-border">
          <p className="flex items-center gap-2 text-xs text-muted">
            <Coins size={16} className="text-[#ffd84d]" />
            Ganhe <strong className="text-[#ffd84d]">10 PontosZ</strong> quando sua avaliação for aprovada.
          </p>
          <button
            type="button"
            onClick={send}
            disabled={!canSend}
            className="inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl text-sm font-bold text-[#1a1200] bg-gradient-to-b from-[#ffd84d] to-[#f2b705] shadow-[0_10px_30px_-10px_rgba(242,183,5,0.8)] hover:brightness-105 disabled:opacity-40 disabled:shadow-none transition"
          >
            {sending ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            {sending ? progress || "Enviando..." : "Enviar avaliação"}
          </button>
        </div>
        {!canSend && !sending && (
          <p className="text-[11px] text-muted text-right -mt-4">Escolha um rostinho e escreva pelo menos uma frase.</p>
        )}
      </div>
    </div>
  );
}

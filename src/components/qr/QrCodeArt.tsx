"use client";

import React, { forwardRef } from "react";
import { QRCodeSVG } from "qrcode.react";

// QR Code vetorial (biblioteca gratuita qrcode.react, gerado no navegador —
// sem API externa). Fundo branco, módulos pretos, correção de erro "Q" (25%)
// e margem de segurança de 4 módulos para etiquetas pequenas.
export const QR_LEVEL = "Q" as const;
export const QR_MARGIN = 4;

export const QrCodeArt = forwardRef<SVGSVGElement, { value: string; size?: number; className?: string; title?: string }>(
  function QrCodeArt({ value, size = 256, className, title }, ref) {
    return (
      <QRCodeSVG
        ref={ref}
        value={value}
        size={size}
        level={QR_LEVEL}
        marginSize={QR_MARGIN}
        bgColor="#FFFFFF"
        fgColor="#000000"
        title={title}
        className={className}
      />
    );
  }
);

function svgMarkup(svg: SVGSVGElement): string {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.removeAttribute("class");
  clone.removeAttribute("style");
  // tamanho físico sugerido; o arquivo é vetorial e escala sem perder nitidez
  clone.setAttribute("width", "1024");
  clone.setAttribute("height", "1024");
  return `<?xml version="1.0" encoding="UTF-8"?>\n${new XMLSerializer().serializeToString(clone)}`;
}

function save(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function downloadQrSvg(svg: SVGSVGElement, filename: string) {
  save(new Blob([svgMarkup(svg)], { type: "image/svg+xml" }), `${filename}.svg`);
}

// PNG em alta resolução (2400 px) desenhado a partir do vetor — sem
// suavização, para as bordas dos módulos ficarem perfeitas na impressão.
export async function downloadQrPng(svg: SVGSVGElement, filename: string, px = 2400) {
  const src = URL.createObjectURL(new Blob([svgMarkup(svg)], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.decoding = "sync";
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Falha ao gerar a imagem"));
      img.src = src;
    });
    const canvas = document.createElement("canvas");
    canvas.width = px;
    canvas.height = px;
    const ctx = canvas.getContext("2d")!;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, px, px);
    ctx.drawImage(img, 0, 0, px, px);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
    if (blob) save(blob, `${filename}.png`);
  } finally {
    URL.revokeObjectURL(src);
  }
}

export function qrFileName(productName: string, code: string) {
  const slug = productName
    .normalize("NFD").replace(/[̀-ͯ]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")
    .slice(0, 40);
  return `qrcode-${slug || "produto"}-${code}`;
}

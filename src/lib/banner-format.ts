// Padrão único dos banners da home (o mesmo do banner "Clientes Shopee"):
// todos com o mesmo tamanho — arte em outra proporção é recusada no upload.
export const BANNER_FORMATS = {
  desktop: { width: 2400, height: 560, label: "2400×560" },
  mobile: { width: 1200, height: 600, label: "1200×600" },
} as const;

export type BannerKind = keyof typeof BANNER_FORMATS;

// Folga de 3% na proporção (exports de editores variam alguns pixels).
const TOLERANCE = 0.03;
// Abaixo disso a arte fica borrada esticada na largura da tela.
const MIN_WIDTH: Record<BannerKind, number> = { desktop: 1600, mobile: 800 };

export function checkBannerDimensions(kind: BannerKind, width: number, height: number): string | null {
  const f = BANNER_FORMATS[kind];
  if (!width || !height) return "Não foi possível ler o tamanho da imagem.";
  const target = f.width / f.height;
  const ratio = width / height;
  const name = kind === "desktop" ? "desktop" : "celular";
  if (Math.abs(ratio - target) / target > TOLERANCE) {
    return `Imagem ${name} fora do padrão: ${width}×${height}. Use ${f.label} — o mesmo tamanho de todos os banners.`;
  }
  if (width < MIN_WIDTH[kind]) {
    return `Imagem ${name} pequena demais (${width}×${height}): vai ficar borrada. Use ${f.label}.`;
  }
  return null;
}

// Lê largura/altura direto do arquivo (PNG, JPEG, WEBP) — no servidor.
export function readImageSize(buf: Uint8Array): { width: number; height: number } | null {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const ascii = (o: number, n: number) => String.fromCharCode(...buf.subarray(o, o + n));
  try {
    if (buf[0] === 0x89 && ascii(1, 3) === "PNG") {
      return { width: dv.getUint32(16), height: dv.getUint32(20) };
    }
    if (buf[0] === 0xff && buf[1] === 0xd8) {
      let i = 2;
      while (i + 9 < buf.length) {
        if (buf[i] !== 0xff) { i++; continue; }
        const marker = buf[i + 1];
        const len = dv.getUint16(i + 2);
        if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
          return { width: dv.getUint16(i + 7), height: dv.getUint16(i + 5) };
        }
        i += 2 + len;
      }
      return null;
    }
    if (ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") {
      const chunk = ascii(12, 4);
      if (chunk === "VP8X") {
        const w = 1 + (buf[24] | (buf[25] << 8) | (buf[26] << 16));
        const h = 1 + (buf[27] | (buf[28] << 8) | (buf[29] << 16));
        return { width: w, height: h };
      }
      if (chunk === "VP8L") {
        const n = dv.getUint32(21, true);
        return { width: (n & 0x3fff) + 1, height: ((n >> 14) & 0x3fff) + 1 };
      }
      if (chunk === "VP8 ") {
        return { width: dv.getUint16(26, true) & 0x3fff, height: dv.getUint16(28, true) & 0x3fff };
      }
    }
  } catch {
    return null;
  }
  return null;
}

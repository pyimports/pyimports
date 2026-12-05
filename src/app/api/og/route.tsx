import type { CSSProperties, ReactElement } from "react";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { createUntypedServiceClient } from "@/lib/supabase/untyped";
import { hasLiveDiscount } from "@/lib/pricing";
import { SITE_URL } from "@/lib/site";

// Arte da prévia de link (WhatsApp etc.) — 1200×630, padrão da loja:
// navy escuro, brilho vermelho→azul, moldura neon e a logo oficial.
//   ?p=<slug>      produto (foto do produto + nome + dados principais)
//   ?c=<slug>      categoria (até 3 fotos de produtos da categoria)
//   ?q=<código>    página oficial do QR Code
//   ?page=<nome>   páginas da loja (promocoes, calculadora, produtos…)
// Sai em JPEG (leve — o WhatsApp ignora imagens pesadas) e fica em cache na CDN.

export const runtime = "nodejs";

const W = 1200;
const H = 630;
const RED = "#ff3b3b";
const BLUE = "#3b82f6";
const BG = "#060a1a";
const MUTED = "#9aa6cf";

type Media = { url: string; type: string; is_main: boolean | null; display_order: number | null };
type Row = {
  name: string; slug: string; category_id: string; is_featured: boolean | null; display_order: number | null;
  price_pix: number | null; price_promotional: number | null; promotional_active: boolean;
  promotional_starts_at: string | null; promotional_ends_at: string | null;
  specifications: { label: string; value: string }[] | null;
  product_media: Media[] | null;
};
const PRODUCT_SELECT =
  "name, slug, category_id, is_featured, display_order, price_pix, price_promotional, promotional_active, promotional_starts_at, promotional_ends_at, specifications, product_media(url, type, is_main, display_order)";

const mainImage = (r: Row) => {
  const imgs = (r.product_media ?? []).filter((m) => m.type === "image");
  return (imgs.find((m) => m.is_main) ?? imgs.sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))[0])?.url ?? null;
};

// ── Fontes (Inter, a mesma do site) ─────────────────────────────────────────
let fontsCache: Promise<{ name: string; data: ArrayBuffer; weight: 500 | 700 | 800; style: "normal" }[]> | null = null;
function loadFonts() {
  fontsCache ??= (async () => {
    const weights = [500, 700, 800] as const;
    const out = await Promise.all(
      weights.map(async (w) => {
        const css = await (await fetch(`https://fonts.googleapis.com/css2?family=Inter:wght@${w}&display=swap`)).text();
        const src = css.match(/src: url\((.+?)\) format\('(opentype|truetype)'\)/)?.[1];
        if (!src) throw new Error("fonte");
        return { name: "Inter", data: await (await fetch(src)).arrayBuffer(), weight: w, style: "normal" as const };
      })
    );
    return out;
  })().catch((e) => { fontsCache = null; throw e; });
  return fontsCache;
}

// ── Imagens → data URL (o gerador não lê WEBP; converte e reduz) ────────────
async function toDataUrl(url: string | null, size: number, format: "jpeg" | "png" = "jpeg", fit: "cover" | "contain" = "cover") {
  if (!url) return null;
  try {
    const res = await fetch(url.startsWith("http") ? url : `${SITE_URL}${url}`);
    if (!res.ok) return null;
    const buf = Buffer.from(await res.arrayBuffer());
    let img = sharp(buf).resize(size, fit === "cover" ? size : undefined, { fit, withoutEnlargement: fit === "contain" });
    img = format === "png" ? img.png() : img.jpeg({ quality: 88 });
    return `data:image/${format};base64,${(await img.toBuffer()).toString("base64")}`;
  } catch {
    return null;
  }
}

// ── Peças visuais ───────────────────────────────────────────────────────────
// Fundo desenhado em SVG (brilhos suaves + grade discreta + filetes neon)
// e convertido uma vez só — o gerador de imagem não faz blur nem padrões.
let backdropCache: Promise<string> | null = null;
function backdrop() {
  backdropCache ??= (async () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
      <defs>
        <pattern id="g" width="42" height="42" patternUnits="userSpaceOnUse">
          <path d="M42 0H0V42" fill="none" stroke="rgba(143,180,255,0.07)" stroke-width="1"/>
        </pattern>
        <radialGradient id="r" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(150 120) scale(560 460)">
          <stop offset="0" stop-color="#ff2a2a" stop-opacity="0.34"/><stop offset="1" stop-color="#ff2a2a" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="b" cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(1080 560) scale(640 520)">
          <stop offset="0" stop-color="#3b82f6" stop-opacity="0.36"/><stop offset="1" stop-color="#3b82f6" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="v" cx="600" cy="315" r="760" gradientUnits="userSpaceOnUse">
          <stop offset="0.55" stop-color="#060a1a" stop-opacity="0"/><stop offset="1" stop-color="#060a1a" stop-opacity="0.9"/>
        </radialGradient>
        <linearGradient id="n" x1="0" x2="1"><stop offset="0" stop-color="${RED}"/><stop offset="0.5" stop-color="#7c3aed"/><stop offset="1" stop-color="${BLUE}"/></linearGradient>
      </defs>
      <rect width="100%" height="100%" fill="${BG}"/>
      <rect width="100%" height="100%" fill="url(#g)"/>
      <rect width="100%" height="100%" fill="url(#r)"/>
      <rect width="100%" height="100%" fill="url(#b)"/>
      <rect width="100%" height="100%" fill="url(#v)"/>
      <rect width="100%" height="5" fill="url(#n)"/>
      <rect y="${H - 5}" width="100%" height="5" fill="url(#n)"/>
    </svg>`;
    const png = await sharp(Buffer.from(svg)).png().toBuffer();
    return `data:image/png;base64,${png.toString("base64")}`;
  })();
  return backdropCache;
}

function Backdrop({ src }: { src: string }) {
  // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
  return <img src={src} width={W} height={H} style={{ position: "absolute", left: 0, top: 0 }} />;
}

function NeonPhoto({ src, size, radius = 34, rotate = 0, style }: { src: string; size: number; radius?: number; rotate?: number; style?: CSSProperties }) {
  return (
    <div
      style={{
        display: "flex", padding: 4, borderRadius: radius + 4,
        backgroundImage: `linear-gradient(135deg, ${RED} 0%, #1b2a66 50%, ${BLUE} 100%)`,
        boxShadow: "0 30px 70px -20px rgba(0,0,0,0.9), 0 0 60px -10px rgba(59,130,246,0.55), 0 0 50px -16px rgba(255,59,59,0.6)",
        ...(rotate ? { transform: `rotate(${rotate}deg)` } : {}),
        ...style,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text */}
      <img src={src} width={size} height={size} style={{ borderRadius: radius, objectFit: "cover" }} />
    </div>
  );
}

function Eyebrow({ text, color = "#ff6b6b" }: { text: string; color?: string }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
      <div style={{ width: 34, height: 3, borderRadius: 3, display: "flex", backgroundImage: `linear-gradient(90deg, ${RED}, ${BLUE})` }} />
      <div style={{ display: "flex", fontSize: 19, fontWeight: 800, letterSpacing: 5, color, textTransform: "uppercase" }}>{text}</div>
    </div>
  );
}

function Chips({ items }: { items: string[] }) {
  if (!items.length) return null;
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 12 }}>
      {items.map((t) => (
        <div
          key={t}
          style={{
            display: "flex", alignItems: "center", height: 46, padding: "0 20px", borderRadius: 999,
            border: "1.5px solid rgba(143,180,255,0.35)", backgroundColor: "rgba(143,180,255,0.08)",
            color: "#e6ebff", fontSize: 21, fontWeight: 700,
          }}
        >
          {t}
        </div>
      ))}
    </div>
  );
}

function Footer({ left }: { left: string }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", height: 1, backgroundImage: "linear-gradient(90deg, rgba(143,180,255,0.28), rgba(143,180,255,0))" }} />
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 24, fontSize: 19, fontWeight: 500, color: MUTED, whiteSpace: "nowrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <div style={{ display: "flex", width: 10, height: 10, borderRadius: 99, backgroundColor: "#4ade80", boxShadow: "0 0 12px #4ade80" }} />
          {left}
        </div>
        <div style={{ display: "flex", color: "#c9d4ff", fontWeight: 700 }}>chinaimportstz.vercel.app</div>
      </div>
    </div>
  );
}

const nameSize = (name: string) => (name.length > 34 ? 44 : name.length > 22 ? 50 : name.length > 14 ? 58 : 66);
const keepUnits = (t: string) => t.replace(/(d)s+(mg|mcg|ml|ui|u|g)/gi, "$1 $2");

// Layout 1 — produto em destaque (produto e QR Code)
function ProductArt({ bg, photo, logo, eyebrow, brand, name, chips, footer }: {
  bg: string; photo: string | null; logo: string | null; eyebrow: string; brand?: string | null; name: string; chips: string[]; footer: string;
}) {
  return (
    <div style={{ width: W, height: H, display: "flex", backgroundColor: BG, fontFamily: "Inter", position: "relative" }}>
      <Backdrop src={bg} />
      <div style={{ position: "absolute", left: 54, top: 49, display: "flex" }}>
        {photo ? (
          <NeonPhoto src={photo} size={524} />
        ) : (
          <div style={{ width: 532, height: 532, borderRadius: 38, display: "flex", backgroundColor: "#0d1430", border: "2px solid rgba(255,255,255,0.1)" }} />
        )}
      </div>
      <div style={{ position: "absolute", left: 640, top: 58, right: 54, bottom: 50, display: "flex", flexDirection: "column" }}>
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
          <img src={logo} width={290} height={90} style={{ objectFit: "contain", objectPosition: "left" }} />
        )}
        <div style={{ display: "flex", flexDirection: "column", marginTop: 40, gap: 16 }}>
          <Eyebrow text={eyebrow} />
          {brand && <div style={{ display: "flex", fontSize: 22, fontWeight: 700, color: MUTED, letterSpacing: 1 }}>{brand}</div>}
          <div style={{ display: "flex", fontSize: nameSize(name), fontWeight: 800, color: "#ffffff", lineHeight: 1.05, letterSpacing: -1.5 }}>{keepUnits(name)}</div>
        </div>
        <div style={{ display: "flex", marginTop: 26 }}>
          <Chips items={chips} />
        </div>
        <div style={{ display: "flex", flex: 1 }} />
        <Footer left={footer} />
      </div>
    </div>
  );
}

// Layout 2 — páginas e categorias (título grande + leque de produtos)
function PageArt({ bg, photos, logo, eyebrow, title, subtitle, chips }: {
  bg: string; photos: string[]; logo: string | null; eyebrow: string; title: string; subtitle: string; chips: string[];
}) {
  const [a, b, c] = photos;
  return (
    <div style={{ width: W, height: H, display: "flex", backgroundColor: BG, fontFamily: "Inter", position: "relative" }}>
      <Backdrop src={bg} />
      <div style={{ position: "absolute", left: 64, top: 58, width: 600, bottom: 50, display: "flex", flexDirection: "column" }}>
        {logo && (
          // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
          <img src={logo} width={300} height={93} style={{ objectFit: "contain", objectPosition: "left" }} />
        )}
        <div style={{ display: "flex", flexDirection: "column", marginTop: 44, gap: 18 }}>
          <Eyebrow text={eyebrow} />
          <div style={{ display: "flex", fontSize: title.length > 18 ? 62 : 76, fontWeight: 800, color: "#ffffff", lineHeight: 1.02, letterSpacing: -2 }}>{title}</div>
          <div style={{ display: "flex", fontSize: 25, fontWeight: 500, color: MUTED, lineHeight: 1.35, maxWidth: 560 }}>{subtitle}</div>
        </div>
        <div style={{ display: "flex", marginTop: 26 }}>
          <Chips items={chips} />
        </div>
        <div style={{ display: "flex", flex: 1 }} />
        <Footer left="Entrega discreta para todo o Brasil" />
      </div>

      {/* leque de produtos */}
      <div style={{ position: "absolute", left: 630, top: 0, width: 540, height: H, display: "flex", alignItems: "center", justifyContent: "center" }}>
        {b && <NeonPhoto src={b} size={250} radius={26} rotate={-9} style={{ position: "absolute", left: 30, top: 170, opacity: 0.92 }} />}
        {c && <NeonPhoto src={c} size={250} radius={26} rotate={9} style={{ position: "absolute", left: 250, top: 170, opacity: 0.92 }} />}
        {a && <NeonPhoto src={a} size={330} radius={30} style={{ position: "absolute", left: 103, top: 140 }} />}
      </div>
    </div>
  );
}

const PAGES: Record<string, { eyebrow: string; title: string; subtitle: string; chips: string[] }> = {
  promocoes: { eyebrow: "Ofertas por tempo limitado", title: "Promoções", subtitle: "Descontos reais enquanto o cronômetro estiver rodando.", chips: ["Preço especial no Pix", "Até 12x no cartão"] },
  calculadora: { eyebrow: "Ferramenta gratuita", title: "Calculadora de dosagem", subtitle: "Descubra quantas unidades aspirar na seringa em segundos.", chips: ["Seringa U-100", "mg e mcg"] },
  produtos: { eyebrow: "Catálogo completo", title: "Todos os produtos", subtitle: "Medicamentos e peptídeos importados com entrega discreta.", chips: ["Pix ou 12x no cartão", "Envio rastreado"] },
  avaliacoes: { eyebrow: "Quem comprou aprova", title: "Avaliações", subtitle: "Opiniões reais de clientes da China Imports Tz.", chips: ["Clientes verificados"] },
  atendimento: { eyebrow: "Fale com a gente", title: "Atendimento", subtitle: "Tire suas dúvidas pelo WhatsApp com a nossa equipe.", chips: ["Resposta rápida", "WhatsApp"] },
};

// Selos com o que NÃO está no nome (sem repetir "60 mg" etc.)
const cleanChips = (values: string[], name: string, max = 3) => {
  const n = name.toLowerCase().replace(/\s+/g, " ");
  const out: string[] = [];
  for (const raw of values) {
    const v = (raw ?? "").replace(/\s*\(.*?\)\s*/g, " ").replace(/\s+/g, " ").trim();
    if (!v || v.length > 28 || n.includes(v.toLowerCase()) || out.includes(v)) continue;
    out.push(v);
    if (out.length === max) break;
  }
  return out;
};
const specChips = (specs: { label: string; value: string }[] | null | undefined, name: string) => {
  const want = ["dosagem", "concentração", "apresentação", "quantidade", "conteúdo"];
  return cleanChips((specs ?? []).filter((s) => s?.value && want.includes(s.label.trim().toLowerCase())).map((s) => s.value), name);
};

async function render(searchParams: URLSearchParams): Promise<ReactElement | null> {
  const db = createUntypedServiceClient();
  const logoP = toDataUrl("/logo-china-imports.png", 600, "png", "contain");

  const p = searchParams.get("p");
  if (p) {
    const { data } = await db.from("products").select(PRODUCT_SELECT).eq("slug", p).eq("is_active", true).maybeSingle();
    if (!data) return null;
    const row = data as unknown as Row;
    const { data: cat } = await db.from("categories").select("name").eq("id", row.category_id).maybeSingle();
    const [photo, logo] = await Promise.all([toDataUrl(mainImage(row), 524), logoP]);
    const live = hasLiveDiscount(row);
    return (
      <ProductArt
        bg={await backdrop()}
        photo={photo} logo={logo}
        eyebrow={live ? "Oferta por tempo limitado" : (cat?.name as string) ?? "Produto"}
        name={row.name}
        chips={specChips(row.specifications, row.name)}
        footer="Pix ou até 12x no cartão"
      />
    );
  }

  const q = searchParams.get("q");
  if (q) {
    const { data } = await db.from("qr_codes").select("*").eq("code", q.toLowerCase()).maybeSingle();
    if (!data || !data.is_active) return null;
    const info = Array.isArray(data.info) ? (data.info as { label: string; value: string }[]) : [];
    const [photo, logo] = await Promise.all([toDataUrl(data.product_image_url, 524), logoP]);
    return (
      <ProductArt
        bg={await backdrop()}
        photo={photo} logo={logo}
        eyebrow="Página oficial do produto"
        brand={data.brand_name}
        name={data.product_name}
        chips={cleanChips(info.map((i) => i.value), data.product_name)}
        footer="Código vinculado ao sistema"
      />
    );
  }

  const c = searchParams.get("c");
  if (c) {
    const { data: cat } = await db.from("categories").select("id, name, short_description").eq("slug", c).eq("is_active", true).maybeSingle();
    if (!cat) return null;
    const { data: kids } = await db.from("categories").select("id").eq("parent_id", cat.id).eq("is_active", true);
    const ids = [cat.id, ...(kids ?? []).map((k) => k.id)];
    const { data: rows } = await db.from("products").select(PRODUCT_SELECT).in("category_id", ids).eq("is_active", true).order("display_order", { ascending: true });
    const list = (rows ?? []) as unknown as Row[];
    const photos = (await Promise.all(list.map(mainImage).filter(Boolean).slice(0, 3).map((u) => toDataUrl(u, 330)))).filter(Boolean) as string[];
    const n = list.length;
    return (
      <PageArt
        bg={await backdrop()}
        photos={photos} logo={await logoP}
        eyebrow="Categoria"
        title={cat.name}
        subtitle={(cat.short_description as string)?.slice(0, 110) || "Produtos importados com entrega discreta para todo o Brasil."}
        chips={[`${n} produto${n === 1 ? "" : "s"}`, "Pix ou 12x no cartão"]}
      />
    );
  }

  const page = searchParams.get("page");
  const preset = page ? PAGES[page] : null;
  if (preset) {
    const { data: rows } = await db.from("products").select(PRODUCT_SELECT).eq("is_active", true).order("display_order", { ascending: true }).limit(60);
    let list = (rows ?? []) as unknown as Row[];
    if (page === "promocoes") {
      const promo = list.filter((r) => hasLiveDiscount(r));
      if (promo.length) list = promo;
    } else {
      list = [...list.filter((r) => r.is_featured), ...list.filter((r) => !r.is_featured)];
    }
    // uma foto por categoria, pra variar o leque
    const seen = new Set<string>();
    let picks = list.filter((r) => mainImage(r) && !seen.has(r.category_id) && seen.add(r.category_id)).slice(0, 3);
    if (picks.length < 3) picks = [...picks, ...list.filter((r) => mainImage(r) && !picks.includes(r))].slice(0, 3);
    const photos = (await Promise.all(picks.map((r) => toDataUrl(mainImage(r), 330)))).filter(Boolean) as string[];
    return <PageArt bg={await backdrop()} photos={photos} logo={await logoP} {...preset} />;
  }

  return null;
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  try {
    const [el, fonts] = await Promise.all([render(searchParams), loadFonts().catch(() => undefined)]);
    if (!el) return Response.redirect(`${SITE_URL}/opengraph-image.jpg`, 302);
    const png = await new ImageResponse(el, { width: W, height: H, fonts }).arrayBuffer();
    const jpg = await sharp(Buffer.from(png)).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
    return new Response(new Uint8Array(jpg), {
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch (e) {
    console.error("[og]", e);
    return Response.redirect(`${SITE_URL}/opengraph-image.jpg`, 302);
  }
}

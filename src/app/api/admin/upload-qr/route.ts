import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAdminSessionForApi, READ_ONLY_ERROR } from "@/lib/auth/admin-guard";

// Imagens da Central de QR Codes (foto do produto e logo da marca).
const ALLOWED = new Map([
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);
const MAX_SIZE = 8 * 1024 * 1024; // 8 MB
const BUCKET = "qr-codes";

// POST /api/admin/upload-qr — sobe a imagem e devolve a URL pública
export async function POST(request: NextRequest) {
  const admin = await getAdminSessionForApi();
  if (!admin) return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  if (admin.role === "viewer") return NextResponse.json({ error: READ_ONLY_ERROR }, { status: 403 });

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "FormData inválido" }, { status: 400 });
  }
  const file = form.get("file");
  if (!(file instanceof File)) return NextResponse.json({ error: "Envie um arquivo." }, { status: 400 });

  const ext = ALLOWED.get(file.type);
  if (!ext) return NextResponse.json({ error: "Tipo não permitido. Use PNG, JPEG ou WEBP." }, { status: 400 });
  if (file.size > MAX_SIZE) return NextResponse.json({ error: "Arquivo muito grande. Máximo: 8 MB." }, { status: 400 });

  const kind = form.get("kind") === "logo" ? "logo" : "produto";
  const name = `${kind}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const service = createServiceClient();

  const { data: buckets } = await service.storage.listBuckets();
  if (!buckets?.some((b) => b.name === BUCKET)) {
    await service.storage.createBucket(BUCKET, { public: true });
  }

  const { error } = await service.storage
    .from(BUCKET)
    .upload(name, new Uint8Array(await file.arrayBuffer()), { contentType: file.type, upsert: false });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data: { publicUrl } } = service.storage.from(BUCKET).getPublicUrl(name);
  return NextResponse.json({ url: publicUrl });
}

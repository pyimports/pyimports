import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAdminSessionForApi, READ_ONLY_ERROR } from "@/lib/auth/admin-guard";
import { checkBannerDimensions, readImageSize, type BannerKind } from "@/lib/banner-format";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
]);
const MAX_IMAGE_SIZE = 10 * 1024 * 1024; // 10 MB
const BUCKET = "banners";

// POST /api/admin/upload-banner — sobe imagem para banners/{name}
export async function POST(request: NextRequest) {
  const admin = await getAdminSessionForApi();
  if (!admin) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  if (admin.role === "viewer") {
    return NextResponse.json({ error: READ_ONLY_ERROR }, { status: 403 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "FormData inválido" }, { status: 400 });
  }

  const file = formData.get("file") as File | null;
  if (!file) {
    return NextResponse.json({ error: "Campo obrigatório: file" }, { status: 400 });
  }

  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Tipo não permitido. Use JPEG, PNG ou WEBP." },
      { status: 400 }
    );
  }

  if (file.size > MAX_IMAGE_SIZE) {
    return NextResponse.json(
      { error: "Arquivo muito grande. Máximo: 10 MB." },
      { status: 400 }
    );
  }

  const ext = file.name.split(".").pop()?.toLowerCase() ?? "jpg";
  const uniqueName = `${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;

  const bytes = await file.arrayBuffer();

  // Todos os banners no mesmo tamanho (padrão "Clientes Shopee").
  const kind: BannerKind = formData.get("kind") === "mobile" ? "mobile" : "desktop";
  const size = readImageSize(new Uint8Array(bytes));
  const sizeError = size
    ? checkBannerDimensions(kind, size.width, size.height)
    : "Não foi possível ler o tamanho da imagem. Use PNG, JPEG ou WEBP.";
  if (sizeError) {
    return NextResponse.json({ error: sizeError }, { status: 400 });
  }
  const service = createServiceClient();

  // Garante que o bucket existe (cria se não existir)
  const { data: buckets } = await service.storage.listBuckets();
  const bucketExists = buckets?.some((b) => b.name === BUCKET);
  if (!bucketExists) {
    await service.storage.createBucket(BUCKET, { public: true });
  }

  const { error: uploadError } = await service.storage
    .from(BUCKET)
    .upload(uniqueName, new Uint8Array(bytes), {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 500 });
  }

  const {
    data: { publicUrl },
  } = service.storage.from(BUCKET).getPublicUrl(uniqueName);

  return NextResponse.json({ url: publicUrl, storagePath: uniqueName });
}

// DELETE /api/admin/upload-banner?path=xxx — remove imagem do bucket
export async function DELETE(request: NextRequest) {
  const admin = await getAdminSessionForApi();
  if (!admin) {
    return NextResponse.json({ error: "Não autorizado" }, { status: 401 });
  }
  if (admin.role === "viewer") {
    return NextResponse.json({ error: READ_ONLY_ERROR }, { status: 403 });
  }

  const storagePath = request.nextUrl.searchParams.get("path");
  if (!storagePath) {
    return NextResponse.json({ error: "path é obrigatório" }, { status: 400 });
  }

  if (storagePath.includes("..")) {
    return NextResponse.json({ error: "path inválido" }, { status: 400 });
  }

  const service = createServiceClient();
  const { error } = await service.storage.from(BUCKET).remove([storagePath]);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}

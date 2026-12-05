"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { createUntypedServiceClient } from "@/lib/supabase/untyped";
import { requireAdmin, requireAdminWrite } from "@/lib/auth/admin-guard";
import { normalizeRecord, validateQrInput, type QrCodeInput, type QrCodeRecord } from "@/lib/qr-codes";

// Central de QR Codes — toda leitura/escrita passa pelo servidor com a service
// role; a tabela tem RLS ligado e nenhuma policy pública (migração 055).

const PROTECTED_MSG = "Este QR Code é protegido (etiquetas impressas) e não pode ser excluído.";
const MISSING_TABLE = "A tabela de QR Codes ainda não foi criada no banco (migração 055).";

function friendly(err: { message?: string; code?: string } | null): string {
  if (!err) return "Erro desconhecido.";
  if (/protegido/.test(err.message ?? "")) return PROTECTED_MSG;
  if (err.code === "42P01" || /qr_codes/.test(err.message ?? "") && /does not exist|schema cache/.test(err.message ?? "")) return MISSING_TABLE;
  return err.message ?? "Erro ao salvar.";
}

// Código curto e imprevisível (10 caracteres a-z0-9) — vai no QR.
function newCode(): string {
  const alphabet = "abcdefghijkmnpqrstuvwxyz23456789"; // sem 0/o/1/l (leitura humana)
  const bytes = randomBytes(10);
  return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export async function listQrCodes(): Promise<{ data: QrCodeRecord[]; error?: string }> {
  await requireAdmin();
  const db = createUntypedServiceClient();
  const { data, error } = await db.from("qr_codes").select("*").order("created_at", { ascending: false });
  if (error) return { data: [], error: friendly(error) };
  return { data: (data ?? []).map(normalizeRecord) };
}

export async function getQrCode(id: string): Promise<QrCodeRecord | null> {
  await requireAdmin();
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const db = createUntypedServiceClient();
  const { data } = await db.from("qr_codes").select("*").eq("id", id).maybeSingle();
  return data ? normalizeRecord(data) : null;
}

export async function createQrCode(input: QrCodeInput): Promise<{ id?: string; error?: string }> {
  const session = await requireAdminWrite();
  if ("error" in session) return { error: session.error };
  const { data: clean, error: vErr } = validateQrInput(input);
  if (!clean) return { error: vErr };

  const db = createUntypedServiceClient();
  for (let attempt = 0; attempt < 4; attempt++) {
    const { data, error } = await db
      .from("qr_codes")
      .insert({ ...clean, code: newCode(), created_by: session.hidden ? null : session.id })
      .select("id")
      .single();
    if (!error && data) {
      revalidatePath("/admin/qr-codes");
      return { id: data.id as string };
    }
    if (error?.code !== "23505") return { error: friendly(error) }; // 23505 = código repetido → tenta outro
  }
  return { error: "Não foi possível gerar um código único. Tente novamente." };
}

export async function updateQrCode(id: string, input: QrCodeInput): Promise<{ error?: string }> {
  const session = await requireAdminWrite();
  if ("error" in session) return { error: session.error };
  const { data: clean, error: vErr } = validateQrInput(input);
  if (!clean) return { error: vErr };

  const db = createUntypedServiceClient();
  // `code` nunca entra no update — o link do QR permanece o mesmo.
  const { data, error } = await db.from("qr_codes").update(clean).eq("id", id).select("code").maybeSingle();
  if (error) return { error: friendly(error) };
  if (!data) return { error: "QR Code não encontrado." };
  revalidatePath("/admin/qr-codes");
  revalidatePath(`/qr/${data.code}`);
  return {};
}

export async function setQrCodeActive(id: string, active: boolean): Promise<{ error?: string }> {
  const session = await requireAdminWrite();
  if ("error" in session) return { error: session.error };
  const db = createUntypedServiceClient();
  const { data, error } = await db.from("qr_codes").update({ is_active: active }).eq("id", id).select("code").maybeSingle();
  if (error) return { error: friendly(error) };
  if (!data) return { error: "QR Code não encontrado." };
  revalidatePath("/admin/qr-codes");
  revalidatePath(`/qr/${data.code}`);
  return {};
}

// Liga a proteção — sem volta pelo sistema (só por SQL, ver migração 056).
export async function protectQrCode(id: string): Promise<{ error?: string }> {
  const session = await requireAdminWrite();
  if ("error" in session) return { error: session.error };
  const db = createUntypedServiceClient();
  const { data, error } = await db.from("qr_codes").update({ is_protected: true }).eq("id", id).select("code").maybeSingle();
  if (error) {
    if (/is_protected/.test(error.message ?? "")) return { error: "A proteção ainda não foi instalada no banco (migração 056)." };
    return { error: friendly(error) };
  }
  if (!data) return { error: "QR Code não encontrado." };
  revalidatePath("/admin/qr-codes");
  return {};
}

export async function deleteQrCode(id: string): Promise<{ error?: string }> {
  const session = await requireAdminWrite();
  if ("error" in session) return { error: session.error };
  const db = createUntypedServiceClient();
  // QR protegido (etiquetas impressas) nunca é excluído — checado aqui e
  // também por trigger no banco (migração 056).
  const { data: cur, error: readErr } = await db.from("qr_codes").select("*").eq("id", id).maybeSingle();
  if (readErr) return { error: friendly(readErr) };
  if (!cur) return { error: "QR Code não encontrado." };
  if (normalizeRecord(cur).is_protected) return { error: PROTECTED_MSG };
  const { data, error } = await db.from("qr_codes").delete().eq("id", id).select("code").maybeSingle();
  if (error) return { error: friendly(error) };
  revalidatePath("/admin/qr-codes");
  if (data?.code) revalidatePath(`/qr/${data.code}`);
  return {};
}

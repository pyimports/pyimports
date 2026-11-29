"use server";

// Conta do cliente na loja (e-mail + senha). Usa o Supabase Auth, o mesmo do
// admin — mas conta de cliente NÃO tem perfil em admin_profiles, então não
// entra no painel (ver middleware.ts) e não ganha acesso nenhum no banco.
//
// A conta é criada pelo servidor já confirmada (o projeto não tem serviço de
// e-mail pra mandar confirmação). Esqueci a senha = WhatsApp da loja; a
// vendedora gera uma senha nova em Admin → Clientes.

import crypto from "crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createUntypedServiceClient } from "@/lib/supabase/untyped";
import { requireAdmin, requireAdminWrite } from "@/lib/auth/admin-guard";
import { capitalizeWords, hasFullName } from "@/lib/name";
import { isValidEmail } from "@/lib/email";
import { sendWelcomeEmail } from "@/lib/email/notify";

export interface MyAccount {
  name: string;
  firstName: string;
  email: string;
  phone: string;
}

const MIN_PASSWORD = 6;

function phoneDigits(phone: string): string {
  return phone.replace(/\D/g, "");
}

// Conta logada neste navegador (ou null). Admin logado na loja também é
// tratado como cliente com o e-mail dele.
export async function getMyAccount(): Promise<MyAccount | null> {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return null;

  const service = createUntypedServiceClient();
  const { data: byId } = await service
    .from("customers")
    .select("name, email, phone")
    .eq("auth_user_id", user.id)
    .maybeSingle();
  let row = byId as { name: string; email: string; phone: string | null } | null;
  if (!row) {
    const { data: byEmail } = await service
      .from("customers")
      .select("name, email, phone")
      .eq("email", user.email.toLowerCase())
      .maybeSingle();
    row = byEmail as typeof row;
  }

  const meta = (user.user_metadata ?? {}) as { name?: string; phone?: string };
  const name = row?.name || meta.name || user.email.split("@")[0];
  return {
    name,
    firstName: name.split(/\s+/)[0],
    email: (row?.email || user.email).toLowerCase(),
    phone: row?.phone || meta.phone || "",
  };
}

export async function signUpCustomer(input: {
  name: string;
  email: string;
  phone: string;
  password: string;
  passwordConfirm: string;
}): Promise<{ error?: string; account?: MyAccount }> {
  const name = capitalizeWords(input.name.trim().replace(/\s+/g, " "));
  const email = input.email.trim().toLowerCase();
  const phone = input.phone.trim();

  if (!hasFullName(name)) return { error: "Coloque nome e sobrenome." };
  if (!isValidEmail(email)) return { error: "E-mail inválido." };
  if (phoneDigits(phone).length < 10) return { error: "Informe o telefone com DDD." };
  if (input.password.length < MIN_PASSWORD) return { error: `A senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.` };
  if (input.password !== input.passwordConfirm) return { error: "As senhas não são iguais." };

  const service = createUntypedServiceClient();
  const { data: created, error: createError } = await service.auth.admin.createUser({
    email,
    password: input.password,
    email_confirm: true,
    user_metadata: { name, phone },
  });
  if (createError || !created?.user) {
    const msg = createError?.message ?? "";
    if (/already|registered|exists/i.test(msg)) {
      return { error: "Já existe uma conta com esse e-mail. Entre com sua senha ou use “Esqueci minha senha”." };
    }
    return { error: "Não foi possível criar a conta. Tente novamente." };
  }

  // Cadastro do cliente (pode já existir de compras antigas com esse e-mail).
  const { error: upsertError } = await service
    .from("customers")
    .upsert({ name, email, phone, auth_user_id: created.user.id }, { onConflict: "email" });
  if (upsertError) {
    await service.auth.admin.deleteUser(created.user.id);
    return { error: "Não foi possível criar a conta. Tente novamente." };
  }

  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password: input.password });
  if (signInError) return { error: "Conta criada! Agora é só entrar com seu e-mail e senha." };

  revalidatePath("/", "layout");
  await sendWelcomeEmail(email, name);
  return { account: { name, firstName: name.split(" ")[0], email, phone } };
}

export async function signInCustomer(input: {
  email: string;
  password: string;
}): Promise<{ error?: string; account?: MyAccount }> {
  const email = input.email.trim().toLowerCase();
  if (!isValidEmail(email)) return { error: "Informe seu e-mail." };
  if (!input.password) return { error: "Informe sua senha." };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password: input.password });
  if (error || !data.user) return { error: "E-mail ou senha incorretos." };

  // Liga a conta ao cadastro do cliente, se ainda não estiver ligado.
  const service = createUntypedServiceClient();
  await service
    .from("customers")
    .update({ auth_user_id: data.user.id })
    .eq("email", email)
    .is("auth_user_id", null);

  revalidatePath("/", "layout");
  const account = await getMyAccount();
  return { account: account ?? undefined };
}

export async function signOutCustomer(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
}

// Cliente sem telefone salvo (conta antiga) completa no checkout.
export async function updateMyPhone(phone: string): Promise<{ error?: string }> {
  if (phoneDigits(phone).length < 10) return { error: "Informe o telefone com DDD." };
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return { error: "Entre na sua conta." };
  const service = createUntypedServiceClient();
  await service.from("customers").update({ phone: phone.trim() }).eq("email", user.email.toLowerCase());
  return {};
}

// ---------------------------------------------------------------------------
// Admin → Clientes: situação da conta e "gerar nova senha" (esqueci a senha
// pelo WhatsApp — o site não manda e-mail).
// ---------------------------------------------------------------------------

export async function getCustomerAccountStatus(customerId: string): Promise<{ hasAccount: boolean }> {
  await requireAdmin();
  const { data } = await createUntypedServiceClient()
    .from("customers")
    .select("auth_user_id")
    .eq("id", customerId)
    .maybeSingle();
  return { hasAccount: !!(data as { auth_user_id: string | null } | null)?.auth_user_id };
}

export async function resetCustomerPassword(customerId: string): Promise<{ error?: string; password?: string }> {
  const guard = await requireAdminWrite();
  if ("error" in guard) return guard;

  const service = createUntypedServiceClient();
  const { data } = await service.from("customers").select("auth_user_id").eq("id", customerId).maybeSingle();
  const authUserId = (data as { auth_user_id: string | null } | null)?.auth_user_id;
  if (!authUserId) return { error: "Esse cliente ainda não criou conta no site." };

  // Não deixa mexer em conta de admin por aqui.
  const { data: admin } = await service.from("admin_profiles").select("id").eq("id", authUserId).maybeSingle();
  if (admin) return { error: "Essa conta é de um administrador — troque a senha pelo login do admin." };

  // 8 caracteres fáceis de ditar (sem 0/O, 1/l/I).
  const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
  const password = Array.from(crypto.randomBytes(8), (b) => alphabet[b % alphabet.length]).join("");

  const { error } = await service.auth.admin.updateUserById(authUserId, { password });
  if (error) return { error: "Não foi possível gerar a nova senha." };
  return { password };
}

// ---------------------------------------------------------------------------
// Painel "Minha conta": editar dados e trocar senha.
// ---------------------------------------------------------------------------

export async function updateMyProfile(input: { name: string; phone: string }): Promise<{ error?: string; account?: MyAccount }> {
  const name = capitalizeWords(input.name.trim().replace(/\s+/g, " "));
  const phone = input.phone.trim();
  if (!hasFullName(name)) return { error: "Coloque nome e sobrenome." };
  if (phoneDigits(phone).length < 10) return { error: "Informe o telefone com DDD." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return { error: "Entre na sua conta." };

  const service = createUntypedServiceClient();
  const { error } = await service
    .from("customers")
    .upsert({ name, email: user.email.toLowerCase(), phone, auth_user_id: user.id }, { onConflict: "email" });
  if (error) return { error: "Não foi possível salvar. Tente novamente." };
  await service.auth.admin.updateUserById(user.id, { user_metadata: { ...(user.user_metadata ?? {}), name, phone } });

  revalidatePath("/minha-conta");
  const account = await getMyAccount();
  return { account: account ?? undefined };
}

export async function changeMyPassword(input: { current: string; next: string; confirm: string }): Promise<{ error?: string }> {
  if (input.next.length < MIN_PASSWORD) return { error: `A nova senha precisa ter pelo menos ${MIN_PASSWORD} caracteres.` };
  if (input.next !== input.confirm) return { error: "As senhas novas não são iguais." };
  if (input.next === input.current) return { error: "A nova senha precisa ser diferente da atual." };

  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user?.email) return { error: "Entre na sua conta." };

  // Confere a senha atual antes de trocar.
  const { error: checkError } = await supabase.auth.signInWithPassword({ email: user.email, password: input.current });
  if (checkError) return { error: "Senha atual incorreta." };

  const { error } = await supabase.auth.updateUser({ password: input.next });
  if (error) return { error: "Não foi possível trocar a senha. Tente novamente." };
  return {};
}

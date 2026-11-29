import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

// Roda nas rotas do admin e nas páginas da loja que usam a conta do cliente.
//
// 1. RENOVAÇÃO AUTOMÁTICA DE TOKEN
//    O access_token do Supabase expira em 1h. getUser() detecta o token
//    expirado, usa o refresh_token e atualiza o cookie — vale tanto pro
//    admin quanto pro cliente logado na loja.
//
// 2. PROTEÇÃO DO ADMIN
//    Existe conta de CLIENTE (e-mail + senha na loja) no mesmo Supabase Auth.
//    Por isso "estar logado" não basta: só entra no painel quem tem perfil em
//    admin_profiles. Cliente logado que abre /admin vê a tela de login do admin.

export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // getUser() valida o token no servidor Supabase e renova se expirado.
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;
  if (!pathname.startsWith("/admin")) return response;

  // Policy "admin pode ler próprio perfil" (auth.uid() = id) permite essa leitura.
  let isAdmin = false;
  if (user) {
    const { data: profile } = await supabase
      .from("admin_profiles")
      .select("id")
      .eq("id", user.id)
      .maybeSingle();
    isAdmin = !!profile;
  }

  const isLoginPage = pathname === "/admin/login";

  if (!isAdmin && !isLoginPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/login";
    return NextResponse.redirect(url);
  }

  if (isAdmin && isLoginPage) {
    const url = request.nextUrl.clone();
    url.pathname = "/admin/dashboard";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/checkout",
    "/entrar",
    "/criar-conta",
    "/minha-conta",
    "/acompanhar-pedido",
  ],
};

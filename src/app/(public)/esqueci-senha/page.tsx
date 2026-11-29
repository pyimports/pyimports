import type { Metadata } from "next";
import Link from "next/link";
import { KeyRound, MessageCircle } from "lucide-react";
import { Container } from "@/components/common/SectionHeader";
import { getPublicStoreSettings } from "@/lib/db/settings";
import { generateStoreWhatsAppLink } from "@/lib/whatsapp";

export const metadata: Metadata = { title: "Esqueci minha senha" };

// O site não envia e-mail: a vendedora gera uma senha nova em Admin → Clientes
// e manda pro cliente no WhatsApp.
export default async function EsqueciSenhaPage() {
  const settings = await getPublicStoreSettings();
  const link = generateStoreWhatsAppLink(
    settings.whatsapp_number,
    "Olá! Esqueci a senha da minha conta no site. Meu e-mail de cadastro é: "
  );

  return (
    <div className="py-14">
      <Container size="sm">
        <div className="max-w-md mx-auto bg-dark-surface border border-dark-border rounded-2xl p-6 sm:p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-accent/10 flex items-center justify-center mx-auto">
            <KeyRound size={26} className="text-accent" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-dark-text">Esqueceu a senha?</h1>
            <p className="text-sm text-muted mt-2">
              Chame a gente no WhatsApp com o e-mail da sua conta. A equipe gera uma senha nova pra você na hora.
            </p>
          </div>
          <a
            href={link}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-whatsapp text-white text-sm font-bold hover:brightness-110 transition"
          >
            <MessageCircle size={17} /> Pedir nova senha no WhatsApp
          </a>
          <Link href="/entrar" className="block text-sm text-muted hover:text-accent transition-colors">
            Lembrei a senha — voltar pro login
          </Link>
        </div>
      </Container>
    </div>
  );
}

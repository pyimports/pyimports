import React from "react";
import { AdminSidebar } from "@/components/admin/AdminSidebar";
import { AdminTopbar } from "@/components/admin/AdminTopbar";
import { AdminMobileNav } from "@/components/admin/AdminMobileNav";
import { BreadcrumbProvider } from "@/components/admin/BreadcrumbContext";

interface AdminShellProps {
  children: React.ReactNode;
  adminName: string;
  adminEmail: string;
  adminRole: string;
  pendingProofs?: number;
}

// Computador: menu lateral + topo com breadcrumb.
// Celular: topo compacto + barra de navegação embaixo + menu em tela cheia
// (AdminMobileNav). No celular quem rola é a PÁGINA (não uma caixa com
// overflow): o Safari do iPhone deixava de desenhar o conteúdo de baixo
// quando a rolagem era dentro de um container com elementos fixos por cima.
// No computador o painel fica preso na tela (fixed inset-0): com 100dvh o
// Chrome errava a altura depois de mudar o zoom e cortava o painel na metade.
export const AdminShell = ({ children, adminName, adminEmail, adminRole, pendingProofs = 0 }: AdminShellProps) => {
  return (
    <BreadcrumbProvider>
      <div className="flex min-h-[100dvh] bg-dark-bg lg:fixed lg:inset-0 lg:min-h-0 lg:overflow-hidden">
        <div className="hidden lg:flex">
          <AdminSidebar />
        </div>
        <div className="flex flex-col flex-1 min-w-0 lg:overflow-hidden">
          <div className="hidden lg:block">
            <AdminTopbar adminName={adminName} adminEmail={adminEmail} adminRole={adminRole} />
          </div>
          <AdminMobileNav adminName={adminName} adminEmail={adminEmail} adminRole={adminRole} pendingProofs={pendingProofs} />
          <main className="admin-main flex-1 lg:overflow-y-auto px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+96px)] lg:p-6">
            <div className="max-w-7xl mx-auto">{children}</div>
          </main>
        </div>
      </div>
    </BreadcrumbProvider>
  );
};

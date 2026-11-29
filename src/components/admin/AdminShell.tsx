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
// (AdminMobileNav).
export const AdminShell = ({ children, adminName, adminEmail, adminRole, pendingProofs = 0 }: AdminShellProps) => {
  return (
    <BreadcrumbProvider>
      <div className="flex h-[100dvh] bg-dark-bg overflow-hidden">
        <div className="hidden lg:flex">
          <AdminSidebar />
        </div>
        <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
          <div className="hidden lg:block">
            <AdminTopbar adminName={adminName} adminEmail={adminEmail} adminRole={adminRole} />
          </div>
          <AdminMobileNav adminName={adminName} adminEmail={adminEmail} adminRole={adminRole} pendingProofs={pendingProofs} />
          <main className="admin-main flex-1 overflow-y-auto overscroll-contain px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+96px)] lg:p-6">
            <div className="max-w-7xl mx-auto">{children}</div>
          </main>
        </div>
      </div>
    </BreadcrumbProvider>
  );
};

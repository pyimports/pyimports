"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { signOutCustomer } from "@/lib/actions/customer-auth";

export function SignOutButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() =>
        start(async () => {
          await signOutCustomer();
          router.push("/");
          router.refresh();
        })
      }
      className={`flex items-center justify-center gap-1.5 w-full py-2.5 text-sm text-muted hover:text-danger transition-colors disabled:opacity-50 ${className}`}
    >
      <LogOut size={15} /> {pending ? "Saindo..." : "Sair da conta"}
    </button>
  );
}

import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth/admin-guard";
import { QrCodeEditor } from "../QrCodeEditor";

export const metadata: Metadata = { title: "Novo QR Code — Admin" };

export default async function NovoQrCodePage() {
  await requireAdmin();
  return (
    <div className="max-w-6xl mx-auto">
      <QrCodeEditor />
    </div>
  );
}

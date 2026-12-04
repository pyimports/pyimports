import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getQrCode } from "@/lib/actions/qr-codes";
import { QrCodeEditor } from "../QrCodeEditor";

export const metadata: Metadata = { title: "Editar QR Code — Admin" };
export const dynamic = "force-dynamic";

export default async function EditarQrCodePage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ criado?: string }>;
}) {
  const { id } = await params;
  const { criado } = await searchParams;
  const record = await getQrCode(id);
  if (!record) notFound();
  return (
    <div className="max-w-6xl mx-auto">
      <QrCodeEditor record={record} justCreated={criado === "1"} />
    </div>
  );
}

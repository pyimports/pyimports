import type { Metadata } from "next";
import { listQrCodes } from "@/lib/actions/qr-codes";
import { QrCodesClient } from "./QrCodesClient";

export const metadata: Metadata = { title: "QR Codes — Admin" };
export const dynamic = "force-dynamic";

export default async function QrCodesPage() {
  const { data, error } = await listQrCodes();
  return (
    <div className="max-w-5xl mx-auto">
      <QrCodesClient initial={data} loadError={error} />
    </div>
  );
}

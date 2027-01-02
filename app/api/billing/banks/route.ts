import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth/auth";
import { getIndonesianBanks } from "@/server/billing/indonesian-banks-service";

/**
 * Proxy server untuk mengambil daftar bank resmi Indonesia dari API open-source
 * (`mhdfrhan/list-bank-indonesia`) dengan cache 24 jam dan fallback lokal.
 */
export async function GET() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ message: "Sesi Anda sudah berakhir." }, { status: 401 });
  }

  const result = await getIndonesianBanks();
  return NextResponse.json(result, {
    headers: {
      "Cache-Control":
        result.source === "open_source_api"
          ? "private, max-age=3600"
          : "private, max-age=300",
    },
  });
}

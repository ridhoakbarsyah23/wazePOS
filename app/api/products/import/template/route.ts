import { headers } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/server/auth/auth";
import { canManageBusiness, getWorkspaceContext } from "@/server/auth/auth-session";
import {
  createProductImportTemplateCsv,
  createProductImportTemplateWorkbook,
} from "@/server/catalog/product-import-file";
import { hasPlanFeature } from "@/shared/billing/plans";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) {
    return NextResponse.json({ message: "Sesi Anda sudah berakhir." }, { status: 401 });
  }

  const context = await getWorkspaceContext(session.user.id);
  const membership = context.membership;
  if (!membership || !canManageBusiness(membership.role)) {
    return NextResponse.json(
      { message: "Anda tidak memiliki akses untuk mengunduh template produk." },
      { status: 403 },
    );
  }

  const allowInventory = hasPlanFeature(context.currentSubscription?.plan, "inventoryStock");
  const format = new URL(request.url).searchParams.get("format")?.toLowerCase() === "csv" ? "csv" : "xlsx";

  if (format === "csv") {
    const csv = createProductImportTemplateCsv(allowInventory);
    return new NextResponse(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="template-produk-wazepos.csv"',
        "Cache-Control": "no-store",
      },
    });
  }

  const workbook = await createProductImportTemplateWorkbook(allowInventory);
  return new NextResponse(new Uint8Array(workbook), {
    status: 200,
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": 'attachment; filename="template-produk-wazepos.xlsx"',
      "Cache-Control": "no-store",
    },
  });
}

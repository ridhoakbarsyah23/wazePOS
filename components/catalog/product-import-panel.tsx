"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Loader2,
  Store,
  Upload,
  X,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Category, Outlet, Product } from "@/components/catalog/product-manager";
import {
  MAX_PRODUCT_IMPORT_FILE_BYTES,
  MAX_PRODUCT_IMPORT_ROWS,
  type ProductImportPreviewResult,
} from "@/shared/catalog/product-import";

const money = (value: number) => `Rp ${value.toLocaleString("id-ID")}`;

type ProductImportPanelProps = {
  outlets: Outlet[];
  allowInventory: boolean;
  onClose: () => void;
  onImported: (result: {
    message: string;
    createdProducts: Product[];
    createdCategories: Category[];
  }) => void;
  onError: (message: string) => void;
};

export function ProductImportPanel({
  outlets,
  allowInventory,
  onClose,
  onImported,
  onError,
}: ProductImportPanelProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [selectedOutletId, setSelectedOutletId] = useState(outlets[0]?.id ?? "");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<ProductImportPreviewResult | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [rowFilter, setRowFilter] = useState<"all" | "invalid">("all");
  const [isPreviewing, setIsPreviewing] = useState(false);
  const [isCommitting, setIsCommitting] = useState(false);

  async function requestPreview(file: File, outletId: string) {
    setPreviewError(null);
    setPreview(null);
    setRowFilter("all");

    if (file.size > MAX_PRODUCT_IMPORT_FILE_BYTES) {
      setPreviewError("Ukuran file maksimal 2 MB.");
      return;
    }

    setIsPreviewing(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("mode", "preview");
      if (outletId) formData.append("outletId", outletId);

      const res = await fetch("/api/products/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        setPreviewError(data.message ?? "File tidak dapat dipratinjau.");
        return;
      }

      setPreview(data as ProductImportPreviewResult);
    } catch {
      setPreviewError("Tidak dapat terhubung ke server untuk memeriksa file.");
    } finally {
      setIsPreviewing(false);
    }
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null;
    if (!file) return;
    setSelectedFile(file);
    void requestPreview(file, selectedOutletId);
  }

  function handleOutletChange(nextOutletId: string) {
    setSelectedOutletId(nextOutletId);
    if (selectedFile) {
      void requestPreview(selectedFile, nextOutletId);
    }
  }

  async function handleCommitImport() {
    if (!selectedFile || !preview || preview.summary.validRows === 0 || preview.summary.exceedsQuota) {
      return;
    }

    setIsCommitting(true);
    setPreviewError(null);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      formData.append("mode", "commit");
      if (selectedOutletId) formData.append("outletId", selectedOutletId);

      const res = await fetch("/api/products/import", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (!res.ok) {
        const message = data.message ?? "Import produk gagal diproses.";
        setPreviewError(message);
        onError(message);
        return;
      }

      onImported({
        message: data.message ?? "Produk berhasil diimpor.",
        createdProducts: Array.isArray(data.createdProducts) ? data.createdProducts : [],
        createdCategories: Array.isArray(data.createdCategories) ? data.createdCategories : [],
      });
    } catch {
      const message = "Tidak dapat terhubung ke server saat menyimpan produk.";
      setPreviewError(message);
      onError(message);
    } finally {
      setIsCommitting(false);
    }
  }

  const visibleRows =
    preview?.rows.filter((row) => (rowFilter === "invalid" ? row.errors.length > 0 : true)) ?? [];
  const busy = isPreviewing || isCommitting;

  return (
    <Card className="border-[#63b792]/45 bg-[#f9fcfa] shadow-sm">
      <CardHeader className="flex flex-row items-start justify-between gap-4 pb-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base">
            <FileSpreadsheet className="size-4 text-[#198760]" />
            Import Produk Massal (Excel / CSV)
          </CardTitle>
          <CardDescription className="mt-1 text-xs">
            Masukkan hingga {MAX_PRODUCT_IMPORT_ROWS} produk sekaligus. Kategori yang belum ada akan dibuat otomatis saat import.
          </CardDescription>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={onClose}
          disabled={busy}
          aria-label="Tutup panel import produk"
        >
          <X className="size-4" />
        </Button>
      </CardHeader>

      <CardContent className="space-y-5">
        {/* Langkah 1: Template & Gerai */}
        <div className="grid gap-4 rounded-xl border border-[#e2ece6] bg-white p-4 sm:grid-cols-[1fr_auto] sm:items-end">
          <div className="space-y-2">
            <p className="m-0 text-xs font-extrabold text-[#15211d]">
              1. Unduh template lalu isi daftar produk Anda
            </p>
            <p className="m-0 text-xs leading-relaxed text-[#627069]">
              Kolom wajib: <strong>Nama Produk</strong>, <strong>Kategori</strong>, dan{" "}
              <strong>Harga Jual</strong>. SKU dan Harga Modal bersifat opsional.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <Button asChild type="button" variant="outline" size="sm">
                <a href="/api/products/import/template?format=xlsx" download>
                  <Download className="size-3.5" />
                  Template Excel (.xlsx)
                </a>
              </Button>
              <Button asChild type="button" variant="outline" size="sm">
                <a href="/api/products/import/template?format=csv" download>
                  <Download className="size-3.5" />
                  Template CSV (.csv)
                </a>
              </Button>
            </div>
          </div>

          {allowInventory && outlets.length > 0 && (
            <div className="space-y-1.5 sm:min-w-[220px]">
              <Label htmlFor="import-outlet" className="flex items-center gap-1 text-xs font-bold">
                <Store className="size-3.5 text-[#198760]" />
                Gerai Stok Awal
              </Label>
              <select
                id="import-outlet"
                value={selectedOutletId}
                onChange={(e) => handleOutletChange(e.target.value)}
                disabled={busy}
                className="h-10 w-full rounded-xl border border-[#dbe5df] bg-white px-3 text-sm font-semibold text-[#15211d] outline-none transition focus:border-[#23a473] focus:ring-4 focus:ring-[#23a473]/10"
              >
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Langkah 2: Pilih File */}
        <div className="space-y-2">
          <p className="m-0 text-xs font-extrabold text-[#15211d]">
            2. Unggah file untuk pratinjau sebelum disimpan
          </p>
          <div className="flex flex-col items-start justify-between gap-3 rounded-xl border border-dashed border-[#9ccbb4] bg-white p-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-center gap-3">
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eaf7f0] text-[#198760]">
                {isPreviewing ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : (
                  <Upload className="size-5" />
                )}
              </span>
              <div className="min-w-0">
                <p className="m-0 truncate text-sm font-bold text-[#15211d]">
                  {selectedFile ? selectedFile.name : "Pilih file .xlsx atau .csv"}
                </p>
                <p className="m-0 mt-0.5 text-xs text-[#627069]">
                  {isPreviewing
                    ? "Memeriksa kolom, SKU duplikat, dan kuota paket..."
                    : "Maksimal 2 MB · Maksimal 500 baris produk per file"}
                </p>
              </div>
            </div>

            <div className="flex w-full shrink-0 gap-2 sm:w-auto">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={handleFileChange}
                className="sr-only"
                aria-label="Pilih file Excel atau CSV produk"
                disabled={busy}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full sm:w-auto"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="size-3.5" />
                {selectedFile ? "Ganti File" : "Pilih File"}
              </Button>
            </div>
          </div>
        </div>

        {/* Pesan Error Unggahan / Header */}
        {previewError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-xs text-rose-800"
          >
            <XCircle className="mt-0.5 size-4 shrink-0 text-rose-600" />
            <span>{previewError}</span>
          </div>
        )}

        {/* Hasil Pratinjau */}
        {preview && (
          <div className="space-y-4">
            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-[#e2ece6] bg-white px-3.5 py-2.5">
                <span className="text-[11px] font-semibold text-[#627069]">Total Baris</span>
                <p className="m-0 mt-0.5 text-lg font-extrabold text-[#15211d]">
                  {preview.summary.totalRows}
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
                <span className="text-[11px] font-semibold text-emerald-800">Siap Diimpor</span>
                <p className="m-0 mt-0.5 text-lg font-extrabold text-emerald-900">
                  {preview.summary.validRows}
                </p>
              </div>
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 px-3.5 py-2.5">
                <span className="text-[11px] font-semibold text-rose-800">Bermasalah</span>
                <p className="m-0 mt-0.5 text-lg font-extrabold text-rose-900">
                  {preview.summary.invalidRows}
                </p>
              </div>
              <div className="rounded-xl border border-[#e2ece6] bg-white px-3.5 py-2.5">
                <span className="text-[11px] font-semibold text-[#627069]">Kategori Baru</span>
                <p className="m-0 mt-0.5 text-lg font-extrabold text-[#198760]">
                  {preview.summary.newCategories.length}
                </p>
              </div>
            </div>

            {preview.summary.newCategories.length > 0 && (
              <div className="rounded-xl border border-[#cce6d9] bg-[#eaf7f0]/75 px-3.5 py-2.5 text-xs text-[#106348]">
                <strong>Kategori baru yang akan dibuat otomatis:</strong>{" "}
                {preview.summary.newCategories.join(", ")}
              </div>
            )}

            {preview.summary.quotaLimit !== null && (
              <div
                className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs ${
                  preview.summary.exceedsQuota
                    ? "border-rose-200 bg-rose-50 text-rose-800"
                    : "border-[#f0dfae] bg-[#fffaf0] text-[#80652a]"
                }`}
              >
                <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                <span>
                  {preview.summary.exceedsQuota
                    ? `Jumlah produk valid (${preview.summary.validRows}) melebihi sisa kuota paket Anda (${preview.summary.quotaRemaining} dari ${preview.summary.quotaLimit} produk aktif). Kurangi baris pada file atau upgrade ke wazePOS Bisnis.`
                    : `Sisa kuota katalog aktif Anda: ${preview.summary.quotaRemaining} dari ${preview.summary.quotaLimit} produk.`}
                </span>
              </div>
            )}

            {preview.rows.length > 0 && (
              <div className="space-y-2">
                {preview.summary.invalidRows > 0 && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#627069]">
                      Baris bermasalah akan dilewati otomatis jika Anda tetap melanjutkan import.
                    </span>
                    <div className="inline-flex rounded-lg border border-[#dbe5df] bg-white p-0.5">
                      <button
                        type="button"
                        onClick={() => setRowFilter("all")}
                        className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-bold transition ${
                          rowFilter === "all"
                            ? "bg-[#198760] text-white"
                            : "text-[#627069] hover:text-[#15211d]"
                        }`}
                      >
                        Semua ({preview.rows.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setRowFilter("invalid")}
                        className={`cursor-pointer rounded-md px-2.5 py-1 text-xs font-bold transition ${
                          rowFilter === "invalid"
                            ? "bg-rose-600 text-white"
                            : "text-[#627069] hover:text-[#15211d]"
                        }`}
                      >
                        Bermasalah ({preview.summary.invalidRows})
                      </button>
                    </div>
                  </div>
                )}

                <div className="max-h-[340px] overflow-auto rounded-xl border border-[#e2ece6] bg-white">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="w-14">Baris</TableHead>
                        <TableHead>Nama Produk</TableHead>
                        <TableHead>Kategori</TableHead>
                        <TableHead>SKU</TableHead>
                        <TableHead className="text-right">Harga Jual</TableHead>
                        <TableHead className="text-right">Modal</TableHead>
                        {allowInventory && <TableHead className="text-right">Stok Awal</TableHead>}
                        <TableHead>Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {visibleRows.map((row) => {
                        const isValid = row.errors.length === 0;
                        return (
                          <TableRow
                            key={`${row.rowNumber}-${row.sku ?? row.name}`}
                            className={isValid ? "" : "bg-rose-50/50"}
                          >
                            <TableCell className="font-mono text-xs text-[#627069]">
                              #{row.rowNumber}
                            </TableCell>
                            <TableCell className="font-semibold text-[#15211d]">
                              {row.name || <span className="italic text-[#82928a]">(kosong)</span>}
                            </TableCell>
                            <TableCell>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="text-xs text-[#15211d]">
                                  {row.categoryName || (
                                    <span className="italic text-[#82928a]">(kosong)</span>
                                  )}
                                </span>
                                {row.categoryStatus === "new" && (
                                  <Badge variant="outline" className="text-[10px] text-[#198760]">
                                    Baru
                                  </Badge>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="font-mono text-xs text-[#627069]">
                              {row.sku ?? "—"}
                            </TableCell>
                            <TableCell className="text-right font-semibold tabular-nums">
                              {row.sellingPrice !== null ? money(row.sellingPrice) : "—"}
                            </TableCell>
                            <TableCell className="text-right text-xs text-[#627069] tabular-nums">
                              {money(row.costPrice)}
                            </TableCell>
                            {allowInventory && (
                              <TableCell className="text-right text-xs tabular-nums">
                                {row.trackStock ? row.initialStock : "Nonaktif"}
                              </TableCell>
                            )}
                            <TableCell>
                              {isValid ? (
                                <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                                  <CheckCircle2 className="size-3.5 shrink-0" />
                                  Siap
                                </span>
                              ) : (
                                <ul className="m-0 list-disc pl-4 text-xs text-rose-700">
                                  {row.errors.map((err) => (
                                    <li key={err}>{err}</li>
                                  ))}
                                </ul>
                              )}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            <div className="flex flex-col-reverse justify-end gap-2 border-t border-[#e2ece6] pt-3 sm:flex-row">
              <Button type="button" variant="ghost" size="sm" onClick={onClose} disabled={busy}>
                Batal
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={handleCommitImport}
                disabled={
                  busy || preview.summary.validRows === 0 || preview.summary.exceedsQuota
                }
              >
                {isCommitting ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Menyimpan...
                  </>
                ) : (
                  <>
                    <Upload className="size-4" />
                    Import {preview.summary.validRows} Produk Valid
                  </>
                )}
              </Button>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

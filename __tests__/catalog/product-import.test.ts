import { describe, expect, it } from "vitest";
import {
  createProductImportTemplateCsv,
  createProductImportTemplateWorkbook,
  parseProductImportFile,
  parseXlsxBuffer,
} from "@/server/catalog/product-import-file";
import {
  parseCsvText,
  parseSpreadsheetInteger,
  validateProductImportRows,
} from "@/shared/catalog/product-import";

describe("product import parsers", () => {
  it("mengurai CSV dengan pemisah koma, titik koma Excel Indonesia, BOM, dan tanda kutip", () => {
    const csvSemicolon =
      '\uFEFFNama Produk;Kategori;SKU;Harga Jual;Harga Modal\r\n"Kopi Susu; Aren";Minuman;ksa-01;Rp 18.000;9.000\r\nTeh Manis;Minuman;;5000;2000\r\n';
    const rows = parseCsvText(csvSemicolon);

    expect(rows).toHaveLength(3);
    expect(rows[0].cells).toEqual(["Nama Produk", "Kategori", "SKU", "Harga Jual", "Harga Modal"]);
    expect(rows[1]).toEqual({
      rowNumber: 2,
      cells: ["Kopi Susu; Aren", "Minuman", "ksa-01", "Rp 18.000", "9.000"],
    });
    expect(rows[2]).toEqual({
      rowNumber: 3,
      cells: ["Teh Manis", "Minuman", "", "5000", "2000"],
    });
  });

  it("mengurai angka Rupiah dengan format titik, koma, atau desimal .00", () => {
    expect(parseSpreadsheetInteger("Rp 18.000")).toBe(18000);
    expect(parseSpreadsheetInteger("1.250.000")).toBe(1250000);
    expect(parseSpreadsheetInteger("18,000")).toBe(18000);
    expect(parseSpreadsheetInteger("15000.00")).toBe(15000);
    expect(parseSpreadsheetInteger("0")).toBe(0);
    expect(parseSpreadsheetInteger("abc")).toBeNull();
  });

  it("melakukan round-trip penuh dari template XLSX yang dibuat write-excel-file", async () => {
    const workbookBuffer = await createProductImportTemplateWorkbook(true);
    const parsedRows = parseXlsxBuffer(workbookBuffer);

    expect(parsedRows.length).toBe(4);
    expect(parsedRows[0].cells).toEqual([
      "Nama Produk",
      "Kategori",
      "SKU",
      "Harga Jual",
      "Harga Modal",
      "Stok Awal",
      "Batas Stok Minimum",
      "Pantau Stok",
    ]);
    expect(parsedRows[1].cells).toEqual([
      "Kopi Susu Aren",
      "Minuman",
      "KSA-001",
      "18000",
      "9000",
      "50",
      "10",
      "Ya",
    ]);

    const viaDispatcher = parseProductImportFile({
      fileName: "template-produk-wazepos.xlsx",
      buffer: workbookBuffer,
    });
    expect(viaDispatcher).toEqual(parsedRows);
  });

  it("menghasilkan template CSV valid dengan BOM untuk paket Tumbuh (tanpa kolom stok)", () => {
    const csv = createProductImportTemplateCsv(false);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    const rows = parseCsvText(csv);
    expect(rows[0].cells).toEqual(["Nama Produk", "Kategori", "SKU", "Harga Jual", "Harga Modal"]);
    expect(rows).toHaveLength(4);
  });
});

describe("validateProductImportRows", () => {
  it("memvalidasi baris, mendeteksi kategori baru, SKU duplikat, modal > jual, dan kuota paket", () => {
    const rawRows = parseCsvText([
      "Nama Produk,Kategori,SKU,Harga Jual,Harga Modal,Stok Awal,Batas Stok Minimum,Pantau Stok",
      "Kopi Susu Aren,minuman,ksa-001,Rp 18.000,9000,20,5,Ya",
      "Matcha Latte,Minuman Baru,KSA-001,22000,10000,15,5,Ya",
      "Croissant Butter,Pastry,CRS-001,25000,12000,10,3,Ya",
      "Produk Rugi,Minuman,RUGI-1,10000,15000,5,2,Ya",
      "SKU Sudah Ada,Minuman,EXIST-1,12000,5000,5,2,Ya",
    ].join("\n"));

    const result = validateProductImportRows({
      rawRows,
      existingCategories: [{ id: "cat-1", name: "Minuman" }],
      existingSkus: ["EXIST-1"],
      allowInventory: true,
      activeProductCount: 99,
      maxProducts: 100,
    });

    expect(result.missingRequiredHeaders).toEqual([]);
    expect(result.summary.totalRows).toBe(5);
    expect(result.summary.validRows).toBe(2);
    expect(result.summary.invalidRows).toBe(3);
    expect(result.summary.newCategories).toEqual(["Pastry"]);
    expect(result.summary.quotaLimit).toBe(100);
    expect(result.summary.quotaRemaining).toBe(1);
    expect(result.summary.exceedsQuota).toBe(true);

    // Baris 1: match kategori eksisting case-insensitive & SKU uppercase
    expect(result.rows[0].categoryId).toBe("cat-1");
    expect(result.rows[0].categoryName).toBe("Minuman");
    expect(result.rows[0].categoryStatus).toBe("existing");
    expect(result.rows[0].sku).toBe("KSA-001");
    expect(result.rows[0].errors).toEqual([]);

    // Baris 2: SKU duplikat di dalam file
    expect(result.rows[1].errors[0]).toContain("duplikat di dalam file");

    // Baris 3: kategori baru Pastry
    expect(result.rows[2].categoryStatus).toBe("new");
    expect(result.rows[2].errors).toEqual([]);

    // Baris 4: modal > harga jual
    expect(result.rows[3].errors).toContain("Harga modal tidak boleh melebihi harga jual.");

    // Baris 5: SKU sudah ada di database
    expect(result.rows[4].errors[0]).toContain("sudah dipakai produk lain");
  });

  it("menolak file jika header wajib tidak ditemukan", () => {
    const rawRows = parseCsvText("Kode,Keterangan\nA1,Contoh");
    const result = validateProductImportRows({
      rawRows,
      existingCategories: [],
      existingSkus: [],
      allowInventory: false,
      activeProductCount: 0,
      maxProducts: 100,
    });

    expect(result.missingRequiredHeaders).toEqual(["Nama Produk", "Kategori", "Harga Jual"]);
    expect(result.summary.validRows).toBe(0);
  });
});

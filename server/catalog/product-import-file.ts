import { inflateRawSync } from "node:zlib";
import type { Cell, SheetData } from "write-excel-file/node";
import {
  MAX_PRODUCT_IMPORT_FILE_BYTES,
  MAX_PRODUCT_IMPORT_ROWS,
  parseCsvText,
  type RawSpreadsheetRow,
} from "@/shared/catalog/product-import";

const MAX_ZIP_ENTRIES = 100;
const MAX_XML_ENTRY_BYTES = 10 * 1024 * 1024; // 10 MB uncompressed cap (zip-bomb protection)

type ZipEntryInfo = {
  name: string;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
};

/**
 * Membaca arsip ZIP standar (XLSX) tanpa dependensi eksternal dengan batas ketat
 * terhadap zip-bomb dan tanpa ekspansi entitas XML eksternal (XXE-safe).
 */
function readZipEntries(buffer: Buffer): Map<string, ZipEntryInfo> {
  if (buffer.length < 22 || buffer.readUInt32LE(0) !== 0x04034b50) {
    throw new Error("File Excel (.xlsx) tidak valid atau rusak.");
  }

  // Cari End of Central Directory (EOCD) dari belakang (maks 64 KB comment)
  const searchStart = Math.max(0, buffer.length - 65_557);
  let eocdOffset = -1;
  for (let i = buffer.length - 22; i >= searchStart; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset === -1) {
    throw new Error("Struktur arsip Excel (.xlsx) tidak valid.");
  }

  const totalEntries = buffer.readUInt16LE(eocdOffset + 10);
  const centralDirOffset = buffer.readUInt32LE(eocdOffset + 16);

  if (totalEntries > MAX_ZIP_ENTRIES) {
    throw new Error("File Excel terlalu kompleks untuk diimpor.");
  }

  const entries = new Map<string, ZipEntryInfo>();
  let offset = centralDirOffset;

  for (let i = 0; i < totalEntries; i++) {
    if (offset + 46 > buffer.length || buffer.readUInt32LE(offset) !== 0x02014b50) {
      throw new Error("Header arsip Excel (.xlsx) tidak valid.");
    }

    const compressionMethod = buffer.readUInt16LE(offset + 10);
    const compressedSize = buffer.readUInt32LE(offset + 20);
    const uncompressedSize = buffer.readUInt32LE(offset + 24);
    const fileNameLength = buffer.readUInt16LE(offset + 28);
    const extraLength = buffer.readUInt16LE(offset + 30);
    const commentLength = buffer.readUInt16LE(offset + 32);
    const localHeaderOffset = buffer.readUInt32LE(offset + 42);

    const name = buffer
      .subarray(offset + 46, offset + 46 + fileNameLength)
      .toString("utf8")
      .replace(/^\/+/, "");

    entries.set(name, {
      name,
      compressionMethod,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });

    offset += 46 + fileNameLength + extraLength + commentLength;
  }

  return entries;
}

function extractZipText(buffer: Buffer, entries: Map<string, ZipEntryInfo>, path: string): string | null {
  const entry = entries.get(path.replace(/^\/+/, ""));
  if (!entry) return null;

  if (entry.uncompressedSize > MAX_XML_ENTRY_BYTES) {
    throw new Error("Ukuran konten Excel melebihi batas aman.");
  }

  const localOffset = entry.localHeaderOffset;
  if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== 0x04034b50) {
    throw new Error("Entri file Excel (.xlsx) rusak.");
  }

  const nameLen = buffer.readUInt16LE(localOffset + 26);
  const extraLen = buffer.readUInt16LE(localOffset + 28);
  const dataStart = localOffset + 30 + nameLen + extraLen;
  const dataEnd = dataStart + entry.compressedSize;
  if (dataEnd > buffer.length) {
    throw new Error("Entri file Excel (.xlsx) terpotong.");
  }

  const compressedData = buffer.subarray(dataStart, dataEnd);

  if (entry.compressionMethod === 0) {
    return compressedData.toString("utf8");
  }
  if (entry.compressionMethod === 8) {
    const inflated = inflateRawSync(compressedData, { maxOutputLength: MAX_XML_ENTRY_BYTES });
    return inflated.toString("utf8");
  }

  throw new Error("Metode kompresi file Excel tidak didukung.");
}

function decodeXmlEntities(text: string): string {
  return text.replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/g, (_, entity: string) => {
    if (entity === "amp") return "&";
    if (entity === "lt") return "<";
    if (entity === "gt") return ">";
    if (entity === "quot") return '"';
    if (entity === "apos") return "'";
    if (entity.startsWith("#x") || entity.startsWith("#X")) {
      const code = Number.parseInt(entity.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    }
    if (entity.startsWith("#")) {
      const code = Number.parseInt(entity.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    }
    return "";
  });
}

function parseSharedStrings(xml: string | null): string[] {
  if (!xml) return [];
  const strings: string[] = [];
  const siRegex = /<si\b[^>]*>([\s\S]*?)<\/si>/g;
  const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
  let siMatch: RegExpExecArray | null;

  while ((siMatch = siRegex.exec(xml)) !== null) {
    const body = siMatch[1];
    let combined = "";
    let tMatch: RegExpExecArray | null;
    tRegex.lastIndex = 0;
    while ((tMatch = tRegex.exec(body)) !== null) {
      combined += decodeXmlEntities(tMatch[1]);
    }
    strings.push(combined);
  }

  return strings;
}

function resolveFirstWorksheetPath(buffer: Buffer, entries: Map<string, ZipEntryInfo>): string {
  const workbookXml = extractZipText(buffer, entries, "xl/workbook.xml");
  const relsXml = extractZipText(buffer, entries, "xl/_rels/workbook.xml.rels");

  if (workbookXml && relsXml) {
    const firstSheetMatch = workbookXml.match(/<sheet\b[^>]*\br:id="([^"]+)"/);
    if (firstSheetMatch) {
      const targetRelId = firstSheetMatch[1];
      const relRegex = /<Relationship\b[^>]*>/g;
      let relMatch: RegExpExecArray | null;
      while ((relMatch = relRegex.exec(relsXml)) !== null) {
        const tag = relMatch[0];
        const idMatch = tag.match(/\bId="([^"]+)"/);
        const targetMatch = tag.match(/\bTarget="([^"]+)"/);
        if (idMatch?.[1] === targetRelId && targetMatch?.[1]) {
          const rawTarget = targetMatch[1].replace(/^\/+/, "");
          const normalizedPath = rawTarget.startsWith("xl/") ? rawTarget : `xl/${rawTarget}`;
          if (entries.has(normalizedPath)) return normalizedPath;
        }
      }
    }
  }

  if (entries.has("xl/worksheets/sheet1.xml")) {
    return "xl/worksheets/sheet1.xml";
  }

  const anySheet = Array.from(entries.keys()).find((key) =>
    /^xl\/worksheets\/sheet\d+\.xml$/i.test(key),
  );
  if (!anySheet) {
    throw new Error("Worksheet tidak ditemukan di dalam file Excel (.xlsx).");
  }
  return anySheet;
}

function columnLettersToIndex(letters: string): number {
  let index = 0;
  for (let i = 0; i < letters.length; i++) {
    index = index * 26 + (letters.charCodeAt(i) - 64);
  }
  return index - 1;
}

export function parseXlsxBuffer(buffer: Buffer): RawSpreadsheetRow[] {
  const entries = readZipEntries(buffer);
  const sharedStrings = parseSharedStrings(extractZipText(buffer, entries, "xl/sharedStrings.xml"));
  const sheetPath = resolveFirstWorksheetPath(buffer, entries);
  const sheetXml = extractZipText(buffer, entries, sheetPath);
  if (!sheetXml) {
    throw new Error("Konten worksheet Excel tidak dapat dibaca.");
  }

  const rows: RawSpreadsheetRow[] = [];
  const rowRegex = /<row\b([^>]*)>([\s\S]*?)<\/row>/g;
  const cellRegex = /<c\b([^>]*)(?:\/>|>([\s\S]*?)<\/c>)/g;
  let rowMatch: RegExpExecArray | null;
  let fallbackRowNumber = 0;

  while ((rowMatch = rowRegex.exec(sheetXml)) !== null) {
    fallbackRowNumber++;
    const rowAttrs = rowMatch[1];
    const rowContent = rowMatch[2];
    const rAttr = rowAttrs.match(/\br="(\d+)"/);
    const rowNumber = rAttr ? Number.parseInt(rAttr[1], 10) : fallbackRowNumber;

    const cells: string[] = [];
    let cellMatch: RegExpExecArray | null;
    cellRegex.lastIndex = 0;

    while ((cellMatch = cellRegex.exec(rowContent)) !== null) {
      const attrs = cellMatch[1];
      const inner = cellMatch[2] ?? "";
      const refMatch = attrs.match(/\br="([A-Z]+)\d+"/i);
      const colIndex = refMatch ? columnLettersToIndex(refMatch[1].toUpperCase()) : cells.length;
      const typeMatch = attrs.match(/\bt="([^"]+)"/);
      const cellType = typeMatch?.[1] ?? "";

      let value = "";
      if (cellType === "inlineStr") {
        const tRegex = /<t\b[^>]*>([\s\S]*?)<\/t>/g;
        let tMatch: RegExpExecArray | null;
        while ((tMatch = tRegex.exec(inner)) !== null) {
          value += decodeXmlEntities(tMatch[1]);
        }
      } else {
        const vMatch = inner.match(/<v\b[^>]*>([\s\S]*?)<\/v>/);
        const rawVal = vMatch ? decodeXmlEntities(vMatch[1]) : "";
        if (cellType === "s") {
          const sharedIdx = Number.parseInt(rawVal, 10);
          value = Number.isFinite(sharedIdx) ? (sharedStrings[sharedIdx] ?? "") : "";
        } else if (cellType === "b") {
          value = rawVal === "1" ? "Ya" : "Tidak";
        } else {
          value = rawVal;
        }
      }

      while (cells.length <= colIndex) {
        cells.push("");
      }
      cells[colIndex] = value.trim();
    }

    if (cells.some((cell) => cell.length > 0)) {
      rows.push({ rowNumber, cells });
    }
  }

  return rows;
}

export function parseProductImportFile(input: {
  fileName: string;
  buffer: Buffer;
}): RawSpreadsheetRow[] {
  if (input.buffer.length === 0) {
    throw new Error("File yang diunggah kosong.");
  }
  if (input.buffer.length > MAX_PRODUCT_IMPORT_FILE_BYTES) {
    throw new Error("Ukuran file maksimal 2 MB.");
  }

  const lowerName = input.fileName.toLowerCase();
  const isZipMagic =
    input.buffer.length >= 4 && input.buffer.readUInt32LE(0) === 0x04034b50;

  let rawRows: RawSpreadsheetRow[];
  if (lowerName.endsWith(".xlsx") || isZipMagic) {
    rawRows = parseXlsxBuffer(input.buffer);
  } else if (lowerName.endsWith(".csv") || lowerName.endsWith(".txt")) {
    rawRows = parseCsvText(input.buffer.toString("utf8"));
  } else {
    throw new Error("Format file harus .xlsx (Excel) atau .csv.");
  }

  if (rawRows.length > MAX_PRODUCT_IMPORT_ROWS + 1) {
    throw new Error(
      `Maksimal ${MAX_PRODUCT_IMPORT_ROWS} baris produk per sekali import. Bagi file menjadi beberapa bagian.`,
    );
  }

  return rawRows;
}

const TEMPLATE_HEADERS = [
  "Nama Produk",
  "Kategori",
  "SKU",
  "Harga Jual",
  "Harga Modal",
  "Stok Awal",
  "Batas Stok Minimum",
  "Pantau Stok",
] as const;

const TEMPLATE_SAMPLE_ROWS = [
  ["Kopi Susu Aren", "Minuman", "KSA-001", 18000, 9000, 50, 10, "Ya"],
  ["Teh Tarik Dingin", "Minuman", "TTD-002", 14000, 6000, 40, 10, "Ya"],
  ["Roti Bakar Cokelat", "Makanan", "RBC-003", 15000, 7500, 25, 5, "Ya"],
] as const;

export async function createProductImportTemplateWorkbook(allowInventory: boolean): Promise<Buffer> {
  const headers = allowInventory ? TEMPLATE_HEADERS : TEMPLATE_HEADERS.slice(0, 5);

  const headerRow: Cell[] = headers.map((label) => ({
    value: label,
    fontWeight: "bold",
    backgroundColor: "#073d2f",
    textColor: "#ffffff",
  }));

  const sampleData: SheetData = [
    headerRow,
    ...TEMPLATE_SAMPLE_ROWS.map((row) => {
      const sliced = allowInventory ? row : row.slice(0, 5);
      return sliced.map((val, idx): Cell => {
        if (idx === 3 || idx === 4) {
          return { value: Number(val), format: "#,##0" };
        }
        return { value: val };
      });
    }),
  ];

  const guideData: SheetData = [
    [
      { value: "Kolom", fontWeight: "bold", backgroundColor: "#eaf6f0", textColor: "#073d2f" },
      { value: "Wajib?", fontWeight: "bold", backgroundColor: "#eaf6f0", textColor: "#073d2f" },
      { value: "Keterangan", fontWeight: "bold", backgroundColor: "#eaf6f0", textColor: "#073d2f" },
    ],
    [{ value: "Nama Produk" }, { value: "Ya" }, { value: "Maksimal 120 karakter." }],
    [
      { value: "Kategori" },
      { value: "Ya" },
      { value: "Jika kategori belum ada di toko, akan dibuat otomatis saat import." },
    ],
    [
      { value: "SKU" },
      { value: "Opsional" },
      { value: "Kode produk/barcode unik (maksimal 50 karakter). Boleh dikosongkan." },
    ],
    [{ value: "Harga Jual" }, { value: "Ya" }, { value: "Angka bulat dalam Rupiah (contoh: 18000)." }],
    [
      { value: "Harga Modal" },
      { value: "Opsional" },
      { value: "Default 0. Tidak boleh melebihi Harga Jual." },
    ],
    ...(allowInventory
      ? [
          [
            { value: "Stok Awal" },
            { value: "Opsional" },
            { value: "Default 0. Dicatat sebagai stok awal di gerai terpilih." },
          ],
          [
            { value: "Batas Stok Minimum" },
            { value: "Opsional" },
            { value: "Default 5. Untuk peringatan stok menipis." },
          ],
          [
            { value: "Pantau Stok" },
            { value: "Opsional" },
            { value: 'Isi "Ya" atau "Tidak" (default "Ya").' },
          ],
        ]
      : []),
  ];

  const { default: writeXlsxFile } = await import("write-excel-file/node");

  return writeXlsxFile([
    {
      data: sampleData,
      sheet: "Produk",
      stickyRowsCount: 1,
      columns: allowInventory
        ? [
            { width: 26 },
            { width: 18 },
            { width: 16 },
            { width: 14 },
            { width: 14 },
            { width: 12 },
            { width: 20 },
            { width: 14 },
          ]
        : [{ width: 26 }, { width: 18 }, { width: 16 }, { width: 14 }, { width: 14 }],
    },
    {
      data: guideData,
      sheet: "Panduan",
      columns: [{ width: 22 }, { width: 12 }, { width: 58 }],
    },
  ]).toBuffer();
}

export function createProductImportTemplateCsv(allowInventory: boolean): string {
  const headers = allowInventory ? TEMPLATE_HEADERS : TEMPLATE_HEADERS.slice(0, 5);
  const lines = [
    headers.join(","),
    ...TEMPLATE_SAMPLE_ROWS.map((row) => {
      const sliced = allowInventory ? row : row.slice(0, 5);
      return sliced
        .map((val) => {
          const text = String(val);
          return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
        })
        .join(",");
    }),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

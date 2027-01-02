export const MAX_PRODUCT_IMPORT_FILE_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_PRODUCT_IMPORT_ROWS = 500;

export type ProductImportFieldKey =
  | "name"
  | "categoryName"
  | "sku"
  | "sellingPrice"
  | "costPrice"
  | "initialStock"
  | "lowStockThreshold"
  | "trackStock";

export type RawSpreadsheetRow = {
  rowNumber: number;
  cells: string[];
};

export type ParsedProductImportRow = {
  rowNumber: number;
  name: string;
  categoryName: string;
  categoryId: string | null;
  categoryStatus: "existing" | "new" | "missing";
  sku: string | null;
  sellingPrice: number | null;
  costPrice: number;
  initialStock: number;
  lowStockThreshold: number;
  trackStock: boolean;
  errors: string[];
};

export type ProductImportPreviewSummary = {
  totalRows: number;
  validRows: number;
  invalidRows: number;
  newCategories: string[];
  activeProductCount: number;
  quotaLimit: number | null;
  quotaRemaining: number | null;
  exceedsQuota: boolean;
};

export type ProductImportPreviewResult = {
  summary: ProductImportPreviewSummary;
  rows: ParsedProductImportRow[];
  missingRequiredHeaders: string[];
};

const HEADER_ALIASES: Record<ProductImportFieldKey, string[]> = {
  name: ["namaproduk", "nama", "produk", "namamenu", "menu", "name", "productname", "product"],
  categoryName: ["kategori", "kategoriproduk", "namakategori", "category", "categoryname"],
  sku: ["sku", "kode", "kodebarang", "kodeproduk", "kodesku", "barcode"],
  sellingPrice: ["hargajual", "harga", "hargasatuan", "sellingprice", "price"],
  costPrice: ["hargamodal", "hpp", "modal", "hargabeli", "costprice", "cost"],
  initialStock: ["stokawal", "stok", "jumlahstok", "initialstock", "stock", "qty"],
  lowStockThreshold: [
    "batasstokminimum",
    "stokminimum",
    "batasminimum",
    "minstok",
    "lowstockthreshold",
    "threshold",
  ],
  trackStock: ["pantaustok", "lacakstok", "trackstock", "kelolastok"],
};

export function normalizeHeaderKey(raw: string): string {
  return raw
    .replace(/^\uFEFF/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

export function mapHeaderColumns(
  headerCells: string[],
): Partial<Record<ProductImportFieldKey, number>> {
  const columnMap: Partial<Record<ProductImportFieldKey, number>> = {};

  headerCells.forEach((cell, index) => {
    const normalized = normalizeHeaderKey(cell);
    if (!normalized) return;
    for (const [field, aliases] of Object.entries(HEADER_ALIASES) as Array<
      [ProductImportFieldKey, string[]]
    >) {
      if (columnMap[field] === undefined && aliases.includes(normalized)) {
        columnMap[field] = index;
        break;
      }
    }
  });

  return columnMap;
}

/**
 * Mengurai teks CSV dengan deteksi otomatis pemisah koma (,), titik koma (;)
 * untuk Excel regional Indonesia, atau tab (\t), termasuk dukungan tanda kutip RFC 4180.
 */
export function parseCsvText(input: string): RawSpreadsheetRow[] {
  const cleaned = input.replace(/^\uFEFF/, "");
  if (!cleaned.trim()) return [];

  const firstLineEnd = cleaned.search(/\r?\n/);
  const firstLine = firstLineEnd === -1 ? cleaned : cleaned.slice(0, firstLineEnd);
  const delimiter = detectCsvDelimiter(firstLine);

  const rows: RawSpreadsheetRow[] = [];
  let currentCells: string[] = [];
  let currentValue = "";
  let inQuotes = false;
  let rowStartNumber = 1;
  let currentLineNumber = 1;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          currentValue += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        if (ch === "\n") currentLineNumber++;
        currentValue += ch;
      }
      continue;
    }

    if (ch === '"' && currentValue.length === 0) {
      inQuotes = true;
      continue;
    }

    if (ch === delimiter) {
      currentCells.push(currentValue.trim());
      currentValue = "";
      continue;
    }

    if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && next === "\n") i++;
      currentCells.push(currentValue.trim());
      if (currentCells.some((cell) => cell.length > 0)) {
        rows.push({ rowNumber: rowStartNumber, cells: currentCells });
      }
      currentCells = [];
      currentValue = "";
      currentLineNumber++;
      rowStartNumber = currentLineNumber;
      continue;
    }

    currentValue += ch;
  }

  currentCells.push(currentValue.trim());
  if (currentCells.some((cell) => cell.length > 0)) {
    rows.push({ rowNumber: rowStartNumber, cells: currentCells });
  }

  return rows;
}

function detectCsvDelimiter(headerLine: string): "," | ";" | "\t" {
  let commas = 0;
  let semicolons = 0;
  let tabs = 0;
  let inQuotes = false;

  for (let i = 0; i < headerLine.length; i++) {
    const ch = headerLine[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (!inQuotes) {
      if (ch === ",") commas++;
      else if (ch === ";") semicolons++;
      else if (ch === "\t") tabs++;
    }
  }

  if (semicolons > commas && semicolons >= tabs) return ";";
  if (tabs > commas && tabs > semicolons) return "\t";
  return ",";
}

/**
 * Mengurai angka bulat dari sel spreadsheet termasuk format Rupiah Indonesia
 * seperti "Rp 18.000", "18.000", "18,000", atau "18000".
 */
export function parseSpreadsheetInteger(raw: string): number | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  let cleaned = trimmed.replace(/^rp\.?\s*/i, "").replace(/\s+/g, "");

  // Format pemisah ribuan titik/koma berulang: 18.000 atau 1.250.000 atau 18,000
  if (/^-?\d{1,3}(\.\d{3})+$/.test(cleaned)) {
    cleaned = cleaned.replace(/\./g, "");
  } else if (/^-?\d{1,3}(,\d{3})+$/.test(cleaned)) {
    cleaned = cleaned.replace(/,/g, "");
  } else if (/^-?\d+[.,]0+$/.test(cleaned)) {
    // Angka bulat yang disimpan Excel dengan desimal .00 / ,00
    cleaned = cleaned.replace(/[.,]0+$/, "");
  }

  if (!/^-?\d+$/.test(cleaned)) return null;
  const parsed = Number(cleaned);
  if (!Number.isSafeInteger(parsed)) return null;
  return parsed;
}

export function parseSpreadsheetBoolean(raw: string, defaultValue: boolean): boolean | null {
  const normalized = raw.trim().toLowerCase();
  if (!normalized) return defaultValue;
  if (["ya", "y", "yes", "true", "1", "aktif"].includes(normalized)) return true;
  if (["tidak", "tdk", "t", "no", "n", "false", "0", "nonaktif"].includes(normalized)) return false;
  return null;
}

export function validateProductImportRows(input: {
  rawRows: RawSpreadsheetRow[];
  existingCategories: Array<{ id: string; name: string }>;
  existingSkus: string[];
  allowInventory: boolean;
  activeProductCount: number;
  maxProducts: number;
}): ProductImportPreviewResult {
  if (input.rawRows.length === 0) {
    return {
      summary: {
        totalRows: 0,
        validRows: 0,
        invalidRows: 0,
        newCategories: [],
        activeProductCount: input.activeProductCount,
        quotaLimit: input.maxProducts < 9999 ? input.maxProducts : null,
        quotaRemaining:
          input.maxProducts < 9999
            ? Math.max(0, input.maxProducts - input.activeProductCount)
            : null,
        exceedsQuota: false,
      },
      rows: [],
      missingRequiredHeaders: ["Nama Produk", "Kategori", "Harga Jual"],
    };
  }

  const [headerRow, ...dataRows] = input.rawRows;
  const columnMap = mapHeaderColumns(headerRow.cells);

  const missingRequiredHeaders: string[] = [];
  if (columnMap.name === undefined) missingRequiredHeaders.push("Nama Produk");
  if (columnMap.categoryName === undefined) missingRequiredHeaders.push("Kategori");
  if (columnMap.sellingPrice === undefined) missingRequiredHeaders.push("Harga Jual");

  const quotaLimit = input.maxProducts < 9999 ? input.maxProducts : null;
  const quotaRemaining =
    quotaLimit === null ? null : Math.max(0, quotaLimit - input.activeProductCount);

  if (missingRequiredHeaders.length > 0) {
    return {
      summary: {
        totalRows: dataRows.length,
        validRows: 0,
        invalidRows: dataRows.length,
        newCategories: [],
        activeProductCount: input.activeProductCount,
        quotaLimit,
        quotaRemaining,
        exceedsQuota: false,
      },
      rows: [],
      missingRequiredHeaders,
    };
  }

  const existingCategoryLookup = new Map<string, { id: string; name: string }>();
  for (const cat of input.existingCategories) {
    existingCategoryLookup.set(cat.name.trim().toLowerCase(), cat);
  }

  const existingSkuSet = new Set(
    input.existingSkus.map((sku) => sku.trim().toUpperCase()).filter(Boolean),
  );
  const seenFileSkus = new Set<string>();
  const newCategoriesMap = new Map<string, string>();

  const rows: ParsedProductImportRow[] = dataRows.map((raw) => {
    const getCell = (key: ProductImportFieldKey) => {
      const idx = columnMap[key];
      if (idx === undefined) return "";
      return (raw.cells[idx] ?? "").trim();
    };

    const errors: string[] = [];

    const name = getCell("name");
    if (!name) {
      errors.push("Nama produk wajib diisi.");
    } else if (name.length > 120) {
      errors.push("Nama produk maksimal 120 karakter.");
    }

    const rawCategory = getCell("categoryName");
    let categoryName = rawCategory;
    let categoryId: string | null = null;
    let categoryStatus: "existing" | "new" | "missing" = "missing";

    if (!rawCategory) {
      errors.push("Kategori wajib diisi.");
    } else if (rawCategory.length > 80) {
      errors.push("Nama kategori maksimal 80 karakter.");
    } else {
      const key = rawCategory.toLowerCase();
      const matched = existingCategoryLookup.get(key);
      if (matched) {
        categoryId = matched.id;
        categoryName = matched.name;
        categoryStatus = "existing";
      } else {
        categoryStatus = "new";
        if (!newCategoriesMap.has(key)) {
          newCategoriesMap.set(key, rawCategory);
        }
        categoryName = newCategoriesMap.get(key) ?? rawCategory;
      }
    }

    const rawSku = getCell("sku");
    let sku: string | null = null;
    if (rawSku) {
      if (rawSku.length > 50) {
        errors.push("SKU maksimal 50 karakter.");
      } else {
        const normalizedSku = rawSku.toUpperCase();
        sku = normalizedSku;
        if (existingSkuSet.has(normalizedSku)) {
          errors.push(`SKU "${normalizedSku}" sudah dipakai produk lain.`);
        } else if (seenFileSkus.has(normalizedSku)) {
          errors.push(`SKU "${normalizedSku}" duplikat di dalam file.`);
        } else {
          seenFileSkus.add(normalizedSku);
        }
      }
    }

    const rawSellingPrice = getCell("sellingPrice");
    const sellingPrice = parseSpreadsheetInteger(rawSellingPrice);
    if (!rawSellingPrice) {
      errors.push("Harga jual wajib diisi.");
    } else if (sellingPrice === null) {
      errors.push("Harga jual harus berupa angka bulat.");
    } else if (sellingPrice < 0) {
      errors.push("Harga jual tidak boleh negatif.");
    } else if (sellingPrice > 2_000_000_000) {
      errors.push("Harga jual terlalu besar.");
    }

    const rawCostPrice = getCell("costPrice");
    let costPrice = 0;
    if (rawCostPrice) {
      const parsedCost = parseSpreadsheetInteger(rawCostPrice);
      if (parsedCost === null) {
        errors.push("Harga modal harus berupa angka bulat.");
      } else if (parsedCost < 0) {
        errors.push("Harga modal tidak boleh negatif.");
      } else if (parsedCost > 2_000_000_000) {
        errors.push("Harga modal terlalu besar.");
      } else {
        costPrice = parsedCost;
      }
    }

    if (sellingPrice !== null && costPrice > sellingPrice) {
      errors.push("Harga modal tidak boleh melebihi harga jual.");
    }

    let trackStock = input.allowInventory;
    const rawTrackStock = getCell("trackStock");
    if (input.allowInventory && rawTrackStock) {
      const parsedTrack = parseSpreadsheetBoolean(rawTrackStock, true);
      if (parsedTrack === null) {
        errors.push('Kolom Pantau Stok harus diisi "Ya" atau "Tidak".');
      } else {
        trackStock = parsedTrack;
      }
    }

    let initialStock = 0;
    const rawInitialStock = getCell("initialStock");
    if (input.allowInventory && rawInitialStock) {
      const parsedStock = parseSpreadsheetInteger(rawInitialStock);
      if (parsedStock === null) {
        errors.push("Stok awal harus berupa angka bulat.");
      } else if (parsedStock < 0) {
        errors.push("Stok awal tidak boleh negatif.");
      } else if (parsedStock > 10_000_000) {
        errors.push("Stok awal terlalu besar.");
      } else {
        initialStock = parsedStock;
      }
    }

    let lowStockThreshold = 5;
    const rawThreshold = getCell("lowStockThreshold");
    if (input.allowInventory && rawThreshold) {
      const parsedThreshold = parseSpreadsheetInteger(rawThreshold);
      if (parsedThreshold === null) {
        errors.push("Batas stok minimum harus berupa angka bulat.");
      } else if (parsedThreshold < 0) {
        errors.push("Batas stok minimum tidak boleh negatif.");
      } else if (parsedThreshold > 10_000_000) {
        errors.push("Batas stok minimum terlalu besar.");
      } else {
        lowStockThreshold = parsedThreshold;
      }
    }

    if (!input.allowInventory || !trackStock) {
      initialStock = 0;
    }

    return {
      rowNumber: raw.rowNumber,
      name,
      categoryName,
      categoryId,
      categoryStatus,
      sku,
      sellingPrice,
      costPrice,
      initialStock,
      lowStockThreshold,
      trackStock: input.allowInventory && trackStock,
      errors,
    };
  });

  const validRowsList = rows.filter((row) => row.errors.length === 0);
  const validNewCategories = new Map<string, string>();
  for (const row of validRowsList) {
    if (row.categoryStatus === "new" && row.categoryName) {
      const key = row.categoryName.toLowerCase();
      if (!validNewCategories.has(key)) {
        validNewCategories.set(key, row.categoryName);
      }
    }
  }

  const exceedsQuota = quotaRemaining !== null && validRowsList.length > quotaRemaining;

  return {
    summary: {
      totalRows: rows.length,
      validRows: validRowsList.length,
      invalidRows: rows.length - validRowsList.length,
      newCategories: Array.from(validNewCategories.values()),
      activeProductCount: input.activeProductCount,
      quotaLimit,
      quotaRemaining,
      exceedsQuota,
    },
    rows,
    missingRequiredHeaders: [],
  };
}

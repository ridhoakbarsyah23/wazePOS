"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Building2, Check, ChevronDown, LoaderCircle, PencilLine, Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import {
  FALLBACK_INDONESIAN_BANKS,
  type BankCategory,
  type BankOption,
} from "@/shared/billing/indonesian-banks";

type BanksApiResponse = {
  banks?: BankOption[];
  source?: "open_source_api" | "fallback";
};

const CATEGORY_LABELS: Record<BankCategory, string> = {
  popular: "Bank Populer",
  ewallet: "E-Wallet",
  bank: "Bank Lainnya di Indonesia",
};

const CATEGORY_ORDER: BankCategory[] = ["popular", "ewallet", "bank"];

export function SenderBankCombobox({
  id = "sender-bank",
  value,
  onChange,
  disabled = false,
}: {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const manualInputRef = useRef<HTMLInputElement>(null);

  const [banks, setBanks] = useState<BankOption[]>(FALLBACK_INDONESIAN_BANKS);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [manualMode, setManualMode] = useState(false);

  useEffect(() => {
    let active = true;
    void fetch("/api/billing/banks", { method: "GET", credentials: "include" })
      .then(async (response) => {
        if (!response.ok) return;
        const payload = (await response.json()) as BanksApiResponse;
        if (active && Array.isArray(payload.banks) && payload.banks.length > 0) {
          setBanks(payload.banks);
        }
      })
      .catch(() => {
        // Fallback lokal sudah aktif secara default.
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      searchInputRef.current?.focus();
    });

    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpen(false);
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const selectedBank = useMemo(() => {
    const normalized = value.trim().toLowerCase();
    if (!normalized) return null;
    return (
      banks.find(
        (bank) =>
          bank.name.toLowerCase() === normalized || bank.fullName.toLowerCase() === normalized,
      ) ?? null
    );
  }, [banks, value]);

  const groupedBanks = useMemo(() => {
    const trimmed = query.trim().toLowerCase();
    const filtered = trimmed
      ? banks.filter(
          (bank) =>
            bank.name.toLowerCase().includes(trimmed) ||
            bank.fullName.toLowerCase().includes(trimmed) ||
            bank.code.toLowerCase().includes(trimmed),
        )
      : banks;

    return CATEGORY_ORDER.map((category) => ({
      category,
      label: CATEGORY_LABELS[category],
      items: filtered.filter((bank) => bank.category === category),
    })).filter((group) => group.items.length > 0);
  }, [banks, query]);

  function handleSelectBank(bank: BankOption) {
    onChange(bank.name);
    setManualMode(false);
    setQuery("");
    setOpen(false);
  }

  function switchToManualMode() {
    setManualMode(true);
    setOpen(false);
    if (query.trim() && !value.trim()) {
      onChange(query.trim().slice(0, 60));
    }
    setQuery("");
    requestAnimationFrame(() => {
      manualInputRef.current?.focus();
    });
  }

  if (manualMode) {
    return (
      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <Input
            ref={manualInputRef}
            id={id}
            value={value}
            maxLength={60}
            disabled={disabled}
            placeholder="Ketik nama bank / e-wallet pengirim"
            onChange={(event) => onChange(event.target.value)}
          />
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              setManualMode(false);
              setOpen(true);
            }}
            className="h-10 shrink-0 rounded-xl border border-line-strong bg-card px-3 text-xs font-semibold text-ink-secondary transition-colors hover:bg-subtle hover:text-ink disabled:opacity-50"
          >
            Pilih daftar
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        id={id}
        type="button"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-controls={`${id}-listbox`}
        disabled={disabled}
        onClick={() => setOpen((current) => !current)}
        className="flex h-10 w-full items-center justify-between gap-2 rounded-xl border border-line-strong bg-subtle px-3.5 text-left text-sm text-ink outline-none transition-all duration-150 hover:border-brand/50 focus-visible:border-brand focus-visible:bg-card focus-visible:ring-4 focus-visible:ring-brand-accent/12 disabled:cursor-not-allowed disabled:opacity-50"
      >
        <span className="flex min-w-0 items-center gap-2 truncate">
          <Building2 className="size-4 shrink-0 text-ink-muted" />
          {value.trim() ? (
            <span className="truncate font-semibold text-ink">
              {selectedBank ? selectedBank.name : value}
            </span>
          ) : (
            <span className="truncate text-ink-subtle">Pilih bank atau e-wallet pengirim</span>
          )}
          {selectedBank && (
            <span className="shrink-0 rounded-md bg-card px-1.5 py-0.5 font-mono text-[10px] font-bold text-ink-muted ring-1 ring-line-strong/60">
              {selectedBank.code}
            </span>
          )}
        </span>
        <ChevronDown
          className={`size-4 shrink-0 text-ink-muted transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 z-50 mt-1.5 overflow-hidden rounded-2xl border border-line-strong bg-card shadow-lg">
          <div className="flex items-center gap-2 border-b border-line-strong/70 bg-subtle px-3 py-2">
            <Search className="size-4 shrink-0 text-ink-muted" />
            <input
              ref={searchInputRef}
              type="text"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Cari nama bank, e-wallet, atau kode (mis. 014)..."
              className="w-full bg-transparent text-sm text-ink placeholder:text-ink-subtle focus:outline-none"
            />
            {loading && <LoaderCircle className="size-3.5 shrink-0 animate-spin text-ink-muted" />}
          </div>

          <div
            id={`${id}-listbox`}
            role="listbox"
            className="max-h-64 overflow-y-auto p-1.5"
          >
            {groupedBanks.length > 0 ? (
              groupedBanks.map((group) => (
                <div key={group.category} className="mb-1.5 last:mb-0">
                  <p className="m-0 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.08em] text-ink-muted">
                    {group.label}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map((bank) => {
                      const isSelected = selectedBank?.id === bank.id;
                      const showFullName =
                        bank.fullName.toLowerCase() !== bank.name.toLowerCase();
                      return (
                        <button
                          key={bank.id}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onClick={() => handleSelectBank(bank)}
                          className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition-colors ${
                            isSelected
                              ? "bg-brand-soft text-brand-deep"
                              : "text-ink hover:bg-subtle"
                          }`}
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold">
                              {bank.name}
                            </span>
                            {showFullName && (
                              <span className="block truncate text-[11px] text-ink-muted">
                                {bank.fullName}
                              </span>
                            )}
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5">
                            <span className="rounded-md bg-subtle px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-muted">
                              {bank.code}
                            </span>
                            {isSelected && <Check className="size-4 text-brand" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            ) : (
              <div className="px-3 py-5 text-center text-xs text-ink-muted">
                Bank &ldquo;{query}&rdquo; tidak ditemukan di daftar.
              </div>
            )}
          </div>

          <div className="border-t border-line-strong/70 bg-subtle/60 p-1.5">
            <button
              type="button"
              onClick={switchToManualMode}
              className="flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-xs font-semibold text-brand-deep transition-colors hover:bg-brand-soft"
            >
              <PencilLine className="size-3.5 shrink-0" />
              <span>Bank tidak ada di daftar? Ketik manual</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

import { StrictMode } from "react";
import { act, fireEvent, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import gsap from "gsap";
import { MarketingPage } from "@/components/marketing/marketing-page";

let reduced = false;
let listeners: Array<{ query: string; listener: EventListener }> = [];
const matches = (query: string) => query.includes("prefers-reduced-motion: reduce") ? reduced
  : query.includes("prefers-reduced-motion: no-preference") ? !reduced
  : query.includes("max-width") ? false : true;

beforeEach(() => { vi.useFakeTimers();
  reduced = false;
  listeners = [];
  vi.stubGlobal("matchMedia", (query: string) => ({
    media: query,
    get matches() { return matches(query); },
    addEventListener: (_: string, listener: EventListener) => { listeners.push({ query, listener }); },
    removeEventListener: (_: string, listener: EventListener) => { listeners = listeners.filter((item) => item.listener !== listener); },
    addListener: (listener: EventListener) => { listeners.push({ query, listener }); },
    removeListener: (listener: EventListener) => { listeners = listeners.filter((item) => item.listener !== listener); },
  }));
  vi.stubGlobal("scrollTo", vi.fn());
});

afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const page = <MarketingPage trialUrl="/register" whatsappGeneralUrl="https://example.com/contact" whatsappTrialUrl="https://example.com/trial" />;

describe("GSAP landing lifecycle", () => {
  it("menampilkan harga terbuka, uji coba 14 hari, QRIS manual, laporan dasar, dan domain wazepos.com", () => {
    reduced = true;
    const view = render(page);
    const text = view.container.textContent ?? "";

    expect(text).toContain("Rp39.000");
    expect(text).toContain("Rp390.000");
    expect(text).toContain("Rp99.000");
    expect(text).toContain("Rp990.000");
    expect(text).toContain("Rp49.000");
    expect(text).toContain("Rp490.000");
    expect(text).toContain("14 hari");
    expect(text).not.toContain("7 hari");
    expect(text).toContain("Pembayaran QRIS (pencatatan manual)");
    expect(text).toContain("Laporan penjualan dasar di layar");
    expect(text).toContain("wazepos.com/pos");
    expect(text).not.toContain("app.wazepos.id");
    view.unmount();
  });

  it("membersihkan ScrollTrigger dan style saat unmount, termasuk StrictMode", () => {
    const baseline = ScrollTrigger.getAll().length;
    const view = render(<StrictMode>{page}</StrictMode>);
    const hero = view.container.querySelector<HTMLElement>(".hero-visual")!;
    expect(ScrollTrigger.getAll().length).toBeGreaterThan(baseline);
    view.unmount();
    expect(ScrollTrigger.getAll().length).toBe(baseline);
    expect(gsap.getTweensOf(hero)).toHaveLength(0);
    expect(hero.style.opacity).toBe("");
    expect(hero.style.transform).toBe("");
  }, 30_000);

  it("reduced motion tidak menyembunyikan konten atau membuat ScrollTrigger", () => {
    reduced = true;
    const baseline = ScrollTrigger.getAll().length;
    const view = render(page);
    expect(ScrollTrigger.getAll().length).toBe(baseline);
    view.container.querySelectorAll<HTMLElement>("[data-reveal], .hero-visual").forEach((element) => {
      expect(element.style.opacity).not.toBe("0");
      expect(element.style.visibility).not.toBe("hidden");
    });
    view.unmount();
  });

  it("menghentikan gerakan ketika preferensi reduced motion berubah", () => {
    const baseline = ScrollTrigger.getAll().length;
    const view = render(page);
    expect(ScrollTrigger.getAll().length).toBeGreaterThan(baseline);
    act(() => {
      reduced = true;
      // Force the same responsive rebuild GSAP uses for live media changes.
      gsap.matchMediaRefresh();
    });
    expect(ScrollTrigger.getAll().length).toBe(baseline);
    expect(view.container.querySelector<HTMLElement>(".hero-visual")!.style.opacity).toBe("");
    view.unmount();
  });

  it("menganimasikan buka dan tutup FAQ dengan GSAP serta membersihkan tween saat unmount", () => {
    const view = render(page);
    const firstBtn = view.container.querySelector<HTMLButtonElement>("#faq-question-0")!;
    const secondBtn = view.container.querySelector<HTMLButtonElement>("#faq-question-1")!;
    const firstPanel = view.container.querySelector<HTMLElement>("#faq-answer-0")!;
    const secondPanel = view.container.querySelector<HTMLElement>("#faq-answer-1")!;

    expect(firstBtn.getAttribute("aria-expanded")).toBe("true");
    expect(secondBtn.getAttribute("aria-expanded")).toBe("false");
    expect(firstPanel.style.display).toBe("block");
    expect(secondPanel.style.display).toBe("none");

    // Buka FAQ kedua -> FAQ pertama menutup halus & FAQ kedua membuka halus
    fireEvent.click(secondBtn);
    expect(firstBtn.getAttribute("aria-expanded")).toBe("false");
    expect(secondBtn.getAttribute("aria-expanded")).toBe("true");
    expect(gsap.getTweensOf(firstPanel).length).toBeGreaterThan(0);
    expect(gsap.getTweensOf(secondPanel).length).toBeGreaterThan(0);

    // Tutup kembali FAQ kedua
    fireEvent.click(secondBtn);
    expect(secondBtn.getAttribute("aria-expanded")).toBe("false");
    expect(gsap.getTweensOf(secondPanel).length).toBeGreaterThan(0);

    view.unmount();
    expect(gsap.getTweensOf(firstPanel)).toHaveLength(0);
    expect(gsap.getTweensOf(secondPanel)).toHaveLength(0);
  });
});

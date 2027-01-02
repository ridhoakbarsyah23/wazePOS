import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { FloatingWhatsAppButton } from "@/components/marketing/floating-whatsapp-button";

const defaultProps = {
  generalUrl: "https://wa.me/6281390277240?text=general",
  trialUrl: "https://wa.me/6281390277240?text=trial",
  pricingUrl: "https://wa.me/6281390277240?text=pricing",
};

describe("FloatingWhatsAppButton", () => {
  it("merender tombol pemicu yang aksesibel dengan panel tertutup di awal", () => {
    render(<FloatingWhatsAppButton {...defaultProps} />);

    const trigger = screen.getByRole("button", { name: "Chat tim wazePOS via WhatsApp" });
    expect(trigger).toBeTruthy();
    expect(trigger.getAttribute("aria-expanded")).toBe("false");
    expect(trigger.getAttribute("aria-haspopup")).toBe("dialog");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("membuka panel topik cepat WhatsApp dengan tautan yang tepat dan menutup saat Escape atau klik luar", () => {
    render(
      <div>
        <button type="button">Elemen luar</button>
        <FloatingWhatsAppButton {...defaultProps} />
      </div>,
    );

    const trigger = screen.getByRole("button", { name: "Chat tim wazePOS via WhatsApp" });
    fireEvent.click(trigger);

    const dialog = screen.getByRole("dialog", { name: "Chat Tim wazePOS" });
    expect(dialog).toBeTruthy();
    expect(trigger.getAttribute("aria-expanded")).toBe("true");

    const links = Array.from(dialog.querySelectorAll("a"));
    expect(links).toHaveLength(3);
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      defaultProps.pricingUrl,
      defaultProps.trialUrl,
      defaultProps.generalUrl,
    ]);
    links.forEach((link) => {
      expect(link.getAttribute("target")).toBe("_blank");
      expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    });

    // Tutup dengan Escape dan kembalikan fokus ke tombol pemicu
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(trigger);

    // Buka lagi lalu tutup dengan klik di luar
    fireEvent.click(trigger);
    expect(screen.getByRole("dialog")).toBeTruthy();
    fireEvent.mouseDown(screen.getByRole("button", { name: "Elemen luar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("menutup panel setelah memilih topik WhatsApp", () => {
    render(<FloatingWhatsAppButton {...defaultProps} />);

    fireEvent.click(screen.getByRole("button", { name: "Chat tim wazePOS via WhatsApp" }));
    const pricingLink = screen.getByRole("link", { name: /Tanya Paket & Harga/i });
    fireEvent.click(pricingLink);

    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("menyembunyikan widget saat menu navigasi mobile sedang terbuka", () => {
    const { container } = render(<FloatingWhatsAppButton {...defaultProps} hidden />);
    const wrapper = container.firstElementChild as HTMLElement;
    const button = container.querySelector("button")!;

    expect(wrapper.getAttribute("aria-hidden")).toBe("true");
    expect(button.getAttribute("tabindex")).toBe("-1");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});

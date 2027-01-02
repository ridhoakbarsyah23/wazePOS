import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { DashboardOnboardingChecklist } from "@/components/dashboard/dashboard-onboarding-checklist";

describe("DashboardOnboardingChecklist", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("menampilkan pintasan Import Excel/CSV dan menyimpan status tutup di localStorage", () => {
    const firstRender = render(
      <DashboardOnboardingChecklist
        businessId="biz-123"
        hasCategories={false}
        hasProducts={false}
        hasSales={false}
        outletSlug="gerai-utama"
      />,
    );

    const importLink = screen.getByRole("link", { name: /Import Excel\/CSV/i });
    expect(importLink.getAttribute("href")).toBe("/products?import=1");

    const closeBtn = screen.getByRole("button", { name: "Tutup panduan memulai" });
    fireEvent.click(closeBtn);

    expect(screen.queryByText("Langkah Memulai wazePOS")).toBeNull();
    expect(window.localStorage.getItem("wazepos:onboarding-dismissed:biz-123")).toBe("1");

    firstRender.unmount();

    // Render ulang tetap tertutup karena tersimpan di localStorage
    render(
      <DashboardOnboardingChecklist
        businessId="biz-123"
        hasCategories={false}
        hasProducts={false}
        hasSales={false}
        outletSlug="gerai-utama"
      />,
    );
    expect(screen.queryByText("Langkah Memulai wazePOS")).toBeNull();
  });
});

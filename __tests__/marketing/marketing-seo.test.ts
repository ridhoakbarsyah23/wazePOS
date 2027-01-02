import { describe, expect, it } from "vitest";
import { getMarketingStructuredData, serializeJsonLd } from "@/shared/marketing/marketing-seo";
import { plans, TRIAL_DURATION_DAYS } from "@/shared/billing/plans";

describe("marketing SEO structured data", () => {
  it("menghasilkan skema Organization, WebSite, SoftwareApplication, dan FAQPage yang lengkap", () => {
    const items = getMarketingStructuredData("https://wazepos.com", [
      "https://www.instagram.com/wazepos",
    ]);

    expect(items.map((item) => item["@type"])).toEqual([
      "Organization",
      "WebSite",
      "SoftwareApplication",
      "FAQPage",
    ]);

    const org = items[0];
    expect(org.name).toBe("wazePOS");
    expect(org.url).toBe("https://wazepos.com/");
    expect("sameAs" in org && org.sameAs).toEqual(["https://www.instagram.com/wazepos"]);

    const website = items[1];
    expect(website.alternateName).toBe("wazepos.com");
    expect(website.inLanguage).toBe("id-ID");

    const software = items[2];
    expect(software.applicationSubCategory).toBe("Point of Sale (POS)");
    expect(software.featureList.length).toBeGreaterThanOrEqual(5);
    expect(software.offers.map((offer) => offer.price)).toEqual([
      "0",
      String(plans.tumbuh.monthlyPrice),
      String(plans.tumbuh.annualPrice),
      String(plans.bisnis.monthlyPrice),
      String(plans.bisnis.annualPrice),
    ]);
    expect(software.offers[0].name).toContain(`${TRIAL_DURATION_DAYS} Hari`);
  });

  it("melakukan escape karakter < pada serialisasi JSON-LD agar aman dari XSS", () => {
    const serialized = serializeJsonLd({ text: "</script><script>alert(1)</script>" });
    expect(serialized).not.toContain("<");
    expect(serialized).toContain("\\u003c/script>");
  });
});

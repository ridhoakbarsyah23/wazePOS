import { plans, type PlanId } from "@/shared/billing/plans";

const INSTAGRAM_URL = "https://www.instagram.com/wazepos/";
const DEFAULT_SOCIAL_URLS = [INSTAGRAM_URL] as const;

function parseSocialUrls(raw: string | undefined): string[] {
  const fromEnv = raw
    ? raw
        .split(",")
        .map((entry) => entry.trim())
        .filter((entry) => {
          try {
            const parsed = new URL(entry);
            return parsed.protocol === "https:";
          } catch {
            return false;
          }
        })
    : [];

  return Array.from(new Set([...DEFAULT_SOCIAL_URLS, ...fromEnv]));
}

export const siteConfig = {
  name: "wazePOS",
  tagline: "Jual. Pantau. Tumbuh.",
  trialUrl: process.env.NEXT_PUBLIC_TRIAL_URL?.trim() || "/register",
  whatsappNumber: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.replace(/\D/g, "") || "6281390277240",
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL?.trim() || "http://localhost:3000",
  instagramUrl: INSTAGRAM_URL,
  socialUrls: parseSocialUrls(process.env.NEXT_PUBLIC_SOCIAL_URLS),
};

export type WhatsAppContext = "general" | "trial" | "pricing";

const whatsappMessages: Record<WhatsAppContext, string> = {
  general: "Halo tim wazePOS, saya ingin memperoleh informasi lebih lanjut mengenai wazePOS.",
  trial: "Halo tim wazePOS, saya tertarik mengikuti uji coba gratis wazePOS dan ingin memperoleh informasi lebih lanjut.",
  pricing: "Halo tim wazePOS, saya ingin memperoleh informasi mengenai paket dan harga wazePOS.",
};

export function getWhatsAppUrl(context: WhatsAppContext = "general") {
  return `https://wa.me/${siteConfig.whatsappNumber}?text=${encodeURIComponent(whatsappMessages[context])}`;
}

export function getPlanWhatsAppUrl(planId: PlanId) {
  const plan = plans[planId];
  const message =
    planId === "bisnis"
      ? `Halo tim wazePOS, saya tertarik dengan paket ${plan.name} dan ingin konsultasi kebutuhan gerai saya.`
      : `Halo tim wazePOS, saya tertarik dengan paket ${plan.name} dan ingin konsultasi sebelum berlangganan.`;
  return `https://wa.me/${siteConfig.whatsappNumber}?text=${encodeURIComponent(message)}`;
}

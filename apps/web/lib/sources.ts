import type { Messages } from "@/lib/i18n/mn";

// Газрын мэдээллийн нээлттэй эх сурвалж ба лицензийн дурдлага (decision 0013).
export const SOURCE_CREDIT: Record<string, { label: string; href: string }> = {
  osm: { label: "© OpenStreetMap contributors (ODbL)", href: "https://www.openstreetmap.org/copyright" },
  overture: {
    label: "© Overture Maps Foundation (CDLA-Permissive-2.0)",
    href: "https://docs.overturemaps.org/attribution/",
  },
  foursquare: {
    label: "Foursquare Open Source Places (Apache-2.0)",
    href: "https://opensource.foursquare.com/os-places/",
  },
};

/** Сүлжээ компанийн сайтаас авсан салбар (source = "brand:<домэйн>", decision 0018). */
export const sourceCredit = (s: string, t: Messages): { label: string; href: string } | null => {
  if (SOURCE_CREDIT[s]) return SOURCE_CREDIT[s]!;
  if (!s.startsWith("brand:")) return null;
  const domain = s.slice(6).replace(/^test-/, "");
  return { label: t.place.companySite(domain), href: `https://${domain}` };
};

/** Вэб хаягийг харагдах хэлбэрт: "https://www.x.mn/" → "x.mn". */
export const shortUrl = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

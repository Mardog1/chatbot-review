// Газрын мэдээллийн нээлттэй эх сурвалж ба лицензийн дурдлага (decision 0013).
export const SOURCE_CREDIT: Record<string, { label: string; href: string }> = {
  osm: { label: "© OpenStreetMap contributors (ODbL)", href: "https://www.openstreetmap.org/copyright" },
  overture: {
    label: "© Overture Maps Foundation (CDLA-Permissive-2.0)",
    href: "https://docs.overturemaps.org/attribution/",
  },
};

/** Вэб хаягийг харагдах хэлбэрт: "https://www.x.mn/" → "x.mn". */
export const shortUrl = (u: string) => u.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

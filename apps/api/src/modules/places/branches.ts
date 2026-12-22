// Сүлжээ компаниудын салбарын CSV мөрийг санд оруулах хэлбэрт (decision 0018). scripts/import-branches.ts болон E2E
// (/dev/branch-row) хоёул энийг ашиглана: цэвэрлэх дүрэм нэг газарт.
import { inUlaanbaatar, normalizeAddress, normalizeHours, normalizePhone } from "./normalize.js";
import type { Category, PlaceInput } from "./service.js";

/** Брэнд бүрийн тохиргоо: нэрийн хувилбарууд (OSM/Overture-д ингэж бичигдсэн байдаг), ангилал, вэб. */
export const BRANDS: Record<string, { aliases: string[]; category: Category; website: string }> = {
  "tdbm.mn": {
    aliases: ["ХХБ", "TDB", "TDBM", "Худалдаа хөгжлийн банк", "Худалдаа хөгжил банк", "Trade and Development Bank"],
    category: "bank",
    website: "https://www.tdbm.mn/",
  },
  "xacbank.mn": {
    aliases: ["Хас банк", "ХасБанк", "XacBank", "Xac Bank", "Khas Bank"],
    category: "bank",
    website: "https://xacbank.mn/",
  },
  "statebank.mn": {
    aliases: ["Төрийн банк", "State Bank", "Turiin bank"],
    category: "bank",
    website: "https://www.statebank.mn/",
  },
  "mobicom.mn": { aliases: ["Мобиком", "Mobicom"], category: "service", website: "https://www.mobicom.mn/" },
  "skytel.mn": { aliases: ["Скайтел", "Skytel"], category: "service", website: "https://www.skytel.mn/" },
  "apteka.mn": {
    aliases: ["Apteka", "Аптека", "Азифарма", "Asia Pharma", "Азифарм", "Ази фарм", "Asiapharma"],
    category: "pharmacy",
    website: "https://apteka.mn/",
  },
};

/** RFC 4180 CSV (талбар дотор таслал, мөр шилжилт, "" байж болно). */
export function parseCsv(text: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  const t = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < t.length; i++) {
    const c = t[i]!;
    if (quoted) {
      if (c === '"' && t[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && t[i + 1] === "\n") i++;
      row.push(field);
      if (row.some((x) => x !== "")) rows.push(row);
      row = [];
      field = "";
    } else field += c;
  }
  row.push(field);
  if (row.some((x) => x !== "")) rows.push(row);
  const [head, ...body] = rows;
  return body.map((r) => Object.fromEntries(head!.map((h, i) => [h, r[i] ?? ""])));
}

/** CSV мөр → PlaceInput. Мэдэхгүй брэнд, нэргүй, УБ-ээс гадуурх бол шалтгааныг буцаана. */
export function branchToInput(
  r: Record<string, string>,
  sourcePrefix = "brand:",
): PlaceInput | "unknownBrand" | "noName" | "outsideUb" {
  const brand = BRANDS[r.source ?? ""];
  if (!brand) return "unknownBrand";
  const name = (r.name ?? "").trim().replace(/\s+/g, " ");
  if (!name) return "noName";
  const lat = Number(r.lat);
  const lng = Number(r.lng);
  if (!inUlaanbaatar(lat, lng)) return "outsideUb";
  return {
    source: `${sourcePrefix}${r.source}`,
    sourceId: r.source_id ?? "",
    name,
    category: brand.category,
    kind: r.kind || null,
    lat,
    lng,
    address: normalizeAddress(r.address),
    phone: normalizePhone(r.phone),
    openingHours: normalizeHours(r.opening_hours),
    website: brand.website,
    attribution: `Эх сурвалж: ${r.source} (компанийн вэбсайт)`,
    license: `facts:${r.source_url ?? r.source}`,
    raw: r,
    aliases: brand.aliases,
  };
}

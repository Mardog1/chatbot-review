import type { ChatMessages } from "../../i18n/chat/index.js";
import { detectCategory, detectSubtype, wants24h, wantsRating } from "../../lexicon/intents.js";
import { skeleton } from "../../lexicon/normalize.js";
import type { ChatEvent, Location, SearchPlaces } from "./types.js";

/** Тодорхой ангиллын газар хайсан асуултыг LLM-гүйгээр хариулна. null бол дүрмээр шийдэх боломжгүй. */
export async function answerByRules(
  text: string,
  location: Location,
  search: SearchPlaces,
  msg: ChatMessages,
  emit: (e: ChatEvent) => void,
): Promise<boolean> {
  const category = detectCategory(text);
  if (wants24h(text))
    return answer24h(
      category,
      category ? (detectSubtype(text, category) ?? undefined) : undefined,
      location,
      search,
      msg,
      emit,
    );
  if (!category) return false;
  const sort = wantsRating(text) ? "rating" : "distance";
  const subtype = detectSubtype(text, category) ?? undefined;
  // Зөвхөн "засвар" гэвэл юуг засуулахыг асууна (хамаагүй үйлчилгээ жагсаахгүй).
  if (category === "service" && !subtype && /(^| )zasvar/.test(skeleton(text))) {
    emit({ t: "text", v: msg.places.repairWhat });
    return true;
  }
  let items = subtype ? await search({ location, category, subtype, sort, limit: 5 }) : [];
  // Дэд төрөл олдохгүй бол ангиллаар хайгаад, яг тохирохыг олоогүйгээ шударгаар хэлнэ.
  const fallback = !!subtype && !items.length;
  if (!items.length) items = await search({ location, category, sort, limit: 5 });
  const label = msg.category[category];
  if (!items.length) {
    emit({ t: "text", v: msg.places.none(label) });
    return true;
  }
  emit({
    t: "text",
    v: fallback
      ? msg.places.noExact(label)
      : sort === "rating"
        ? // Review-тэй газар нэг ч байхгүй бол "үнэлгээ сайтай" гэж хэлэхгүй (эзэмшигч 2026-12-23).
          items.some((p) => p.rating)
          ? msg.places.topRated(label)
          : msg.places.noRated(label)
        : msg.places.nearest(label),
  });
  emit({ t: "places", items });
  if (items.some((p) => p.verified === false)) emit({ t: "text", v: msg.places.unverifiedNote });
  emit({ t: "text", v: msg.places.askReview });
  emit({ t: "review_ask" });
  return true;
}

/** 24 цагийн газар: ангилалтай бол тэр ангиллаас, үгүй бол бүх ангиллаас. Олдохгүй бол шударгаар хэлнэ. */
async function answer24h(
  category: ReturnType<typeof detectCategory>,
  subtype: { kinds: string[]; names: string[] } | undefined,
  location: Location,
  search: SearchPlaces,
  msg: ChatMessages,
  emit: (e: ChatEvent) => void,
) {
  const label = category ? msg.category[category] : msg.anyPlace;
  // "24 цагийн PC": дэд төрөлтэй бол зөвхөн тэр төрлөөс (караоке холилдохгүй).
  const items = await search({
    location,
    category: category ?? undefined,
    subtype,
    open24: true,
    sort: "distance",
    limit: 5,
  });
  emit({ t: "meta", source: "rules", reason: "open24" });
  if (!items.length) {
    emit({ t: "text", v: msg.places.none24(label) });
    if (category) {
      const near = await search({ location, category, subtype, sort: "distance", limit: 3 });
      if (near.length) {
        emit({ t: "text", v: msg.places.nearestCheckHours(label) });
        emit({ t: "places", items: near });
        if (near.some((p) => p.verified === false)) emit({ t: "text", v: msg.places.unverifiedNote });
      }
    }
    return true;
  }
  emit({ t: "text", v: msg.places.open24(label) });
  emit({ t: "places", items });
  emit({ t: "text", v: msg.places.open24Source });
  if (items.some((p) => p.verified === false)) emit({ t: "text", v: msg.places.unverifiedNote });
  emit({ t: "review_ask" });
  return true;
}

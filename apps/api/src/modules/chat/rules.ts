import { CATEGORY_LABEL, detectCategory, detectSubtype, wants24h, wantsRating } from "../../lexicon/intents.js";
import { skeleton } from "../../lexicon/normalize.js";
import type { ChatEvent, Location, SearchPlaces } from "./types.js";

/** Тодорхой ангиллын газар хайсан асуултыг LLM-гүйгээр хариулна. null бол дүрмээр шийдэх боломжгүй. */
export async function answerByRules(
  text: string,
  location: Location,
  search: SearchPlaces,
  emit: (e: ChatEvent) => void,
): Promise<boolean> {
  const category = detectCategory(text);
  if (wants24h(text))
    return answer24h(
      category,
      category ? (detectSubtype(text, category) ?? undefined) : undefined,
      location,
      search,
      emit,
    );
  if (!category) return false;
  const sort = wantsRating(text) ? "rating" : "distance";
  const subtype = detectSubtype(text, category) ?? undefined;
  // Зөвхөн "засвар" гэвэл юуг засуулахыг асууна (хамаагүй үйлчилгээ жагсаахгүй).
  if (category === "service" && !subtype && /(^| )zasvar/.test(skeleton(text))) {
    emit({
      t: "text",
      v: 'Юу засуулах вэ? Жишээ нь: "Машин засвар", "Утас засвар", "Компьютер засвар", "Гутал засвар", "Дугуй засвар".',
    });
    return true;
  }
  let items = subtype ? await search({ location, category, subtype, sort, limit: 5 }) : [];
  // Дэд төрөл олдохгүй бол ангиллаар хайгаад, яг тохирохыг олоогүйгээ шударгаар хэлнэ.
  const fallback = !!subtype && !items.length;
  if (!items.length) items = await search({ location, category, sort, limit: 5 });
  const label = CATEGORY_LABEL[category];
  if (!items.length) {
    emit({ t: "text", v: `Ойролцоо ${label} олдсонгүй 😕 Газрын мэдээлэл одоогоор нэмэгдэж байна.` });
    return true;
  }
  emit({
    t: "text",
    v: fallback
      ? `Яг тохирох газар ойролцоо олдсонгүй 😕 Ойрхон ${label}:`
      : sort === "rating"
        ? `Танд ойрхон, үнэлгээ сайтай ${label}:`
        : `Танд хамгийн ойрхон ${label}:`,
  });
  emit({ t: "places", items });
  emit({ t: "text", v: "Эдгээрээс аль нэгэнд нь очсон бол review үлдээгээрэй, бусдад их тус болно 🙌" });
  emit({ t: "review_ask" });
  return true;
}

/** 24 цагийн газар: ангилалтай бол тэр ангиллаас, үгүй бол бүх ангиллаас. Олдохгүй бол шударгаар хэлнэ. */
async function answer24h(
  category: ReturnType<typeof detectCategory>,
  subtype: { kinds: string[]; names: string[] } | undefined,
  location: Location,
  search: SearchPlaces,
  emit: (e: ChatEvent) => void,
) {
  const label = category ? CATEGORY_LABEL[category] : "газар";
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
    emit({
      t: "text",
      v: `Ойролцоо 24 цаг ажилладаг ${label} манай мэдээлэлд алга 😕 Ажиллах цаг бүртгэгдсэн газар цөөн байна. Мэдэх газар байвал review-д бичээрэй.`,
    });
    if (category) {
      const near = await search({ location, category, subtype, sort: "distance", limit: 3 });
      if (near.length) {
        emit({ t: "text", v: `Хамгийн ойрхон ${label} (цагийг нь урьдчилан шалгаарай):` });
        emit({ t: "places", items: near });
      }
    }
    return true;
  }
  emit({ t: "text", v: `🌙 Танд ойрхон, 24 цаг ажилладаг ${label}:` });
  emit({ t: "places", items });
  emit({
    t: "text",
    v: 'Цагийг OpenStreetMap-аас авсан. "Ихэвчлэн 24 цаг" гэсэн нь GS25, CU зэрэг сүлжээ тул зарим салбар өөр цагтай байж болно.',
  });
  emit({ t: "review_ask" });
  return true;
}

export const NO_LLM_FALLBACK =
  'Одоогоор би ойрхон газар, бараа бүтээгдэхүүний асуултад хариулж чадна. Жишээ: "Ойрхон хоолны газар", "Шатахуун хаанаас авах вэ?", "Гоо сайхны бараа санал болго", "Бараанд review үлдээх".';

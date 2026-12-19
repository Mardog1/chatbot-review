import { CATEGORY_LABEL, detectCategory, detectSubtype, wantsRating } from "../../lexicon/intents.js";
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
  if (!category) return false;
  const sort = wantsRating(text) ? "rating" : "distance";
  const subtype = detectSubtype(text, category) ?? undefined;
  // Зөвхөн "засвар" гэвэл юуг засуулахыг асууна (хамаагүй үйлчилгээ жагсаахгүй).
  if (category === "service" && !subtype && /(^| )zasvar/.test(skeleton(text))) {
    emit({ t: "text", v: "Юу засуулах вэ? Жишээ нь: \"Машин засвар\", \"Утас засвар\", \"Компьютер засвар\", \"Гутал засвар\", \"Дугуй засвар\"." });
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

export const NO_LLM_FALLBACK =
  "Одоогоор би ойрхон газар, бараа бүтээгдэхүүний асуултад хариулж чадна. Жишээ: \"Ойрхон хоолны газар\", \"Шатахуун хаанаас авах вэ?\", \"Гоо сайхны бараа санал болго\", \"Бараанд review үлдээх\".";

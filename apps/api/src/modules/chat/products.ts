import { detectProductIntent, PRODUCT_LABEL, type ProductIntent } from "../../lexicon/products.js";
import type { ChatEvent, SearchProducts } from "./types.js";

// Бараа бүтээгдэхүүний асуулт. Review үлдээх / заавар → дүрмээр. Зөвлөгөө → Claude байвал Claude
// (search_products хэрэгслээр манай review + ерөнхий мэдлэг), байхгүй бол манай review-ээр дүрмээр.

export const PRODUCT_REVIEW_HOWTO = [
  "Бараанд review үлдээх нь амархан:",
  "1) Доорх \"⭐ Бараанд review үлдээх\" товчийг дар.",
  "2) Барааны нэр (жишээ нь \"Nivea Soft\"), брэнд, ангиллыг бич. Өмнө нь нэмэгдсэн бол автоматаар олно.",
  "3) 1-5 од өгөөд, хүсвэл сэтгэгдэл бич.",
  "4) Нэрээрээ эсвэл \"Нэргүй хэрэглэгч\" гэж нийтлэхээ сонго, хадгалах зөвшөөрлийг тэмдэглээд \"Нийтлэх\" дар.",
].join("\n");

export { detectProductIntent, type ProductIntent };

/** Дүрмээр хариулах бол true. Claude руу явуулах бол false. */
export async function answerProductByRules(
  intent: ProductIntent,
  deps: { searchProducts: SearchProducts; llm: boolean },
  emit: (e: ChatEvent) => void,
): Promise<boolean> {
  const label = PRODUCT_LABEL[intent.category ?? "other"];
  if (intent.review || intent.howto) {
    emit({ t: "meta", source: "rules", reason: "product_review" });
    emit({ t: "text", v: PRODUCT_REVIEW_HOWTO });
    emit({ t: "product_review", category: intent.category });
    return true;
  }
  if (deps.llm) return false;
  emit({ t: "meta", source: "rules", reason: "products" });
  const items = await deps.searchProducts({ category: intent.category ?? undefined, limit: 5 });
  if (!items.length) {
    emit({
      t: "text",
      v: `Одоогоор манай хэрэглэгчид ${label}-нд review үлдээгээгүй байна 😕 Та хэрэглэж байсан бараагаа үнэлбэл бусдад их тус болно.`,
    });
  } else {
    emit({ t: "text", v: `Манай хэрэглэгчдийн үнэлгээгээр ${label}:` });
    emit({ t: "products", items });
    emit({ t: "text", v: "Та хэрэглэж байсан бол review үлдээгээрэй 🙌" });
  }
  emit({ t: "product_review", category: intent.category });
  return true;
}

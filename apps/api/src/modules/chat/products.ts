import type { ChatMessages } from "../../i18n/chat/index.js";
import { detectProductIntent, type ProductIntent } from "../../lexicon/products.js";
import type { ChatEvent, SearchProducts } from "./types.js";

// Бараа бүтээгдэхүүний асуулт. Review үлдээх / заавар → дүрмээр. Зөвлөгөө → Claude байвал Claude
// (search_products хэрэгслээр манай review + ерөнхий мэдлэг), байхгүй бол манай review-ээр дүрмээр.

export { detectProductIntent, type ProductIntent };

/** Дүрмээр хариулах бол true. Claude руу явуулах бол false. */
export async function answerProductByRules(
  intent: ProductIntent,
  deps: { searchProducts: SearchProducts; llm: boolean },
  msg: ChatMessages,
  emit: (e: ChatEvent) => void,
): Promise<boolean> {
  const label = msg.product[intent.category ?? "other"];
  if (intent.review || intent.howto) {
    emit({ t: "meta", source: "rules", reason: "product_review" });
    emit({ t: "text", v: msg.products.howto });
    emit({ t: "product_review", category: intent.category });
    return true;
  }
  if (deps.llm) return false;
  emit({ t: "meta", source: "rules", reason: "products" });
  const items = await deps.searchProducts({ category: intent.category ?? undefined, limit: 5 });
  if (!items.length) {
    emit({ t: "text", v: msg.products.none(label) });
  } else {
    emit({ t: "text", v: msg.products.rated(label) });
    emit({ t: "products", items });
    emit({ t: "text", v: msg.products.askReview });
  }
  emit({ t: "product_review", category: intent.category });
  return true;
}

import type { Db } from "../../db.js";
import { skeleton } from "../../lexicon/normalize.js";
import { PRODUCT_CATEGORIES, type ProductCategory } from "../../lexicon/products.js";

export { PRODUCT_CATEGORIES, type ProductCategory };

export interface Product {
  id: string;
  name: string;
  brand: string | null;
  category: ProductCategory;
}

interface Row {
  id: string;
  name: string;
  brand: string | null;
  category: ProductCategory;
}

const toProduct = (r: Row): Product => ({ id: r.id, name: r.name, brand: r.brand, category: r.category });

/** skeleton эдгээр бичгийг хасдаг тул түлхүүрт тусад нь нэмнэ: эс бөгөөс бүх солонгос нэр нэг бараа болно. */
const CJK = /[\p{Script=Hangul}\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}ー]/gu;
/** Давхардал шалгах түлхүүр: кирилл/латин, том/жижиг, зай, тэмдэгт ялгахгүй. Үсэг, тоогүй нэрд хоосон. */
export const productKey = (name: string) =>
  skeleton(name).replace(/\s/g, "") + (name.normalize("NFKC").match(CJK)?.join("") ?? "");
const likeEscape = (s: string) => s.replace(/[%_\\]/g, "");

export function createCatalogService(db: Db) {
  return {
    /** Нэр нь (name_key) ижил бараа байвал түүнийг, үгүй бол шинээр үүсгэнэ. */
    async findOrCreate(input: {
      name: string;
      brand?: string | null;
      category: ProductCategory;
      createdBy: string;
    }): Promise<{ product: Product; created: boolean }> {
      const key = productKey(input.name);
      const ins = await db.query<Row>(
        `INSERT INTO catalog.products (name, name_key, brand, category, created_by) VALUES ($1,$2,$3,$4,$5)
         ON CONFLICT (name_key) DO NOTHING RETURNING id, name, brand, category`,
        [input.name.trim(), key, input.brand?.trim() || null, input.category, input.createdBy],
      );
      if (ins.rows[0]) return { product: toProduct(ins.rows[0]), created: true };
      const r = await db.query<Row>("SELECT id, name, brand, category FROM catalog.products WHERE name_key = $1", [
        key,
      ]);
      return { product: toProduct(r.rows[0]!), created: false };
    },

    async get(id: string): Promise<Product | null> {
      const r = await db.query<Row>("SELECT id, name, brand, category FROM catalog.products WHERE id = $1", [id]);
      return r.rows[0] ? toProduct(r.rows[0]) : null;
    },

    async getMany(ids: string[]): Promise<Map<string, Product>> {
      if (!ids.length) return new Map();
      const r = await db.query<Row>(
        "SELECT id, name, brand, category FROM catalog.products WHERE id = ANY($1::uuid[])",
        [ids],
      );
      return new Map(r.rows.map((row) => [row.id, toProduct(row)]));
    },

    /** Нэр/брэнд (кирилл, латин аль ч) болон ангиллаар хайна. */
    async search(opts: { q?: string; category?: ProductCategory; limit?: number }): Promise<Product[]> {
      const params: unknown[] = [Math.min(opts.limit ?? 20, 100)];
      const conds: string[] = [];
      if (opts.category) {
        params.push(opts.category);
        conds.push(`category = $${params.length}`);
      }
      if (opts.q?.trim()) {
        // Зөвхөн тэмдэгтээс бүтсэн хайлт ("%") хоосон загвар болж бүх барааг буцаахаас сэргийлнэ.
        const key = productKey(opts.q);
        if (!key) return [];
        params.push(`%${key}%`);
        params.push(`%${likeEscape(opts.q.toLowerCase())}%`);
        conds.push(`(name_key LIKE $${params.length - 1} OR lower(coalesce(brand, '')) LIKE $${params.length})`);
      }
      const r = await db.query<Row>(
        `SELECT id, name, brand, category FROM catalog.products ${conds.length ? `WHERE ${conds.join(" AND ")}` : ""}
         ORDER BY created_at DESC LIMIT $1`,
        params,
      );
      return r.rows.map(toProduct);
    },
  };
}

export type CatalogService = ReturnType<typeof createCatalogService>;

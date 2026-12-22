"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { PRODUCT_CATEGORIES, type ProductCategory, productMeta } from "@/lib/categories";
import { useT } from "@/lib/i18n";
import type { Product } from "@/lib/types";

export interface ProductDraft {
  name: string;
  brand: string;
  category: ProductCategory;
}

const INPUT =
  "w-full rounded-2xl border border-zinc-200 bg-zinc-50/60 px-4 py-3 outline-none focus:border-brand-light focus:bg-white focus:ring-4 focus:ring-teal-500/15";

/** Шинэ (эсвэл нэрээр олох) барааны нэр, брэнд, ангилал. */
export function ProductFields({ value, onChange }: { value: ProductDraft; onChange: (v: ProductDraft) => void }) {
  const t = useT();
  const [matches, setMatches] = useState<Product[]>([]);

  // Бичиж байхад ижил нэртэй бараа байгаа эсэхийг харуулна (давхардлаас сэргийлнэ).
  useEffect(() => {
    if (value.name.trim().length < 2) return setMatches([]);
    const timer = setTimeout(() => {
      api<{ items: Product[] }>(`/products?q=${encodeURIComponent(value.name.trim())}`)
        .then((r) => setMatches(r.items.slice(0, 4)))
        .catch(() => setMatches([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [value.name]);

  return (
    <div className="mt-4 space-y-3">
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-zinc-700">{t.product.name}</span>
        <input
          value={value.name}
          onChange={(e) => onChange({ ...value, name: e.target.value })}
          maxLength={120}
          required
          placeholder={t.product.namePlaceholder}
          className={INPUT}
        />
      </label>
      {matches.length > 0 && (
        <div className="flex flex-wrap gap-1.5" data-testid="product-matches">
          <span className="w-full text-xs text-zinc-500">{t.product.existing}</span>
          {matches.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onChange({ name: m.name, brand: m.brand ?? "", category: m.category })}
              className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-bold text-zinc-700 hover:bg-teal-50 hover:text-brand"
            >
              {productMeta(m.category).emoji} {m.brand ? `${m.brand} · ` : ""}
              {m.name}
            </button>
          ))}
        </div>
      )}
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold text-zinc-700">{t.product.brand}</span>
        <input
          value={value.brand}
          onChange={(e) => onChange({ ...value, brand: e.target.value })}
          maxLength={60}
          placeholder={t.product.brandPlaceholder}
          className={INPUT}
        />
      </label>
      <div role="radiogroup" aria-label={t.product.category} className="flex flex-wrap gap-1.5">
        {PRODUCT_CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="radio"
            aria-checked={value.category === c.id}
            onClick={() => onChange({ ...value, category: c.id })}
            className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${value.category === c.id ? "bg-brand text-white" : "bg-zinc-100 text-zinc-600 hover:text-brand"}`}
          >
            {c.emoji} {t.productCategory[c.id]}
          </button>
        ))}
      </div>
    </div>
  );
}

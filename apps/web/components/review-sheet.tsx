"use client";

import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { accentStyle, categoryMeta, PRODUCT_CATEGORIES, type ProductCategory, productMeta } from "@/lib/categories";
import type { Product, Review } from "@/lib/types";
import { MaskIcon, StarIcon } from "./icons";

interface Props {
  /** Газарт review. */
  place?: { id: string; name: string; category: string };
  /** Бүртгэлтэй бараанд review. */
  product?: { id: string; name: string; category: string };
  /** Шинэ (эсвэл нэрээр олох) бараанд review: нэр, брэнд, ангиллыг хэрэглэгч бичнэ. */
  newProduct?: { category?: ProductCategory | null };
  onClose?: () => void;
  onDone?: () => void;
  /**
   * Хуудсан дээр шууд (цонхгүй) харуулна: эхлээд зөвхөн од, од сонгосны дараа бусад талбар нээгдэнэ
   * (эзэмшигч 2026-12-21: "Review үлдээх" товч дарж байж бичих нь UX-ийн хувьд муу).
   */
  inline?: boolean;
  /** Нэвтрээгүй хэрэглэгч од дарахад (inline). */
  onNeedLogin?: () => void;
  /** Хэрэглэгчийн өмнө бичсэн review (inline): шинээр бичүүлэхгүй, засах боломж өгнө (эзэмшигч 2026-12-21). */
  existing?: Review | null;
}

/** Review үлдээх доод цонх: од, сэтгэгдэл, нэргүй сонголт, хадгалах зөвшөөрөл. Газар эсвэл бараа. */
export function ReviewSheet({ place, product, newProduct, onClose, onDone, inline, onNeedLogin, existing }: Props) {
  const { token } = useAuth();
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pName, setPName] = useState("");
  const [pBrand, setPBrand] = useState("");
  const [pCat, setPCat] = useState<ProductCategory>(newProduct?.category ?? "other");
  const [matches, setMatches] = useState<Product[]>([]);
  const [thanks, setThanks] = useState<null | "new" | "edit">(null);
  const [editing, setEditing] = useState(false);
  const reset = () => {
    setRating(0);
    setBody("");
    setAnonymous(false);
    setConsent(false);
    setError(null);
    setEditing(false);
  };
  const startEdit = () => {
    if (!existing) return;
    setRating(existing.rating);
    setBody(existing.body);
    setAnonymous(existing.anonymous);
    // Хадгалах зөвшөөрлийг анх бичихдээ өгсөн; засахад дахин тэмдэглэнэ (API consent_log-д бичнэ).
    setConsent(true);
    setThanks(null);
    setEditing(true);
  };
  const close = () => (inline ? reset() : onClose?.());
  const rate = (i: number) => {
    if (inline && !token) return onNeedLogin?.();
    setThanks(null);
    setRating(i);
  };
  // Inline: од сонгоогүй үед зөвхөн одны мөр харагдана.
  const open = !inline || rating > 0;
  const isProduct = Boolean(product || newProduct);
  const meta = place ? categoryMeta(place.category) : productMeta(product?.category ?? pCat);
  const title = place?.name ?? product?.name ?? (pName.trim() || "Бараа");

  // Бичиж байхад ижил нэртэй бараа байгаа эсэхийг харуулна (давхардлаас сэргийлнэ).
  useEffect(() => {
    if (!newProduct || pName.trim().length < 2) return setMatches([]);
    const t = setTimeout(() => {
      api<{ items: Product[] }>(`/products?q=${encodeURIComponent(pName.trim())}`)
        .then((r) => setMatches(r.items.slice(0, 4)))
        .catch(() => setMatches([]));
    }, 250);
    return () => clearTimeout(t);
  }, [newProduct, pName]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      let target: Record<string, string>;
      if (place) target = { placeId: place.id };
      else if (product) target = { productId: product.id };
      else {
        const p = await api<{ id: string }>("/products", {
          method: "POST",
          token,
          body: JSON.stringify({ name: pName.trim(), brand: pBrand.trim() || undefined, category: pCat }),
        });
        target = { productId: p.id };
      }
      await api("/reviews", {
        method: "POST",
        token,
        body: JSON.stringify({ ...target, rating, body, anonymous, consent }),
      });
      onDone?.();
      if (inline) {
        const was = existing ? "edit" : "new";
        reset();
        setThanks(was);
      } else onClose?.();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  // Өмнө review бичсэн бол хоосон од биш, өөрийн review-г засах товчтой харуулна.
  if (inline && existing && !editing) {
    return (
      <div data-testid="my-review" className="card p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold">
            {thanks === "edit"
              ? "Review тань шинэчлэгдлээ"
              : thanks === "new"
                ? "Баярлалаа! Review тань нийтлэгдлээ"
                : "Таны review"}
          </p>
          <button
            type="button"
            data-testid="review-edit"
            onClick={startEdit}
            className="rounded-full border border-zinc-200 px-3.5 py-1.5 text-sm font-semibold text-zinc-700 transition hover:border-brand hover:text-brand"
          >
            ✏️ Засах
          </button>
        </div>
        <div className="mt-2 flex gap-0.5 text-amber-400" aria-label={`${existing.rating} од`}>
          {[1, 2, 3, 4, 5].map((i) => (
            <StarIcon
              key={i}
              filled={i <= existing.rating}
              width={18}
              height={18}
              className={i <= existing.rating ? "" : "text-zinc-400"}
            />
          ))}
        </div>
        {existing.body && <p className="mt-2 whitespace-pre-line text-sm text-zinc-600">{existing.body}</p>}
        <p className="mt-2 text-xs text-zinc-500">
          {existing.anonymous ? "Нэргүйгээр нийтэлсэн" : "Нэртэйгээ нийтэлсэн"}
        </p>
      </div>
    );
  }
  const form = (
    <form
      role={inline ? "form" : "dialog"}
      aria-label={inline ? "Review бичих" : "Review үлдээх"}
      data-testid={inline ? "review-inline" : undefined}
      onSubmit={submit}
      onClick={(e) => e.stopPropagation()}
      className={
        inline
          ? "card p-5"
          : "animate-fade-up max-h-[92dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-t-2xl bg-white p-6 shadow-2xl sm:rounded-2xl"
      }
    >
      {inline ? (
        <p className="text-center text-sm font-semibold">
          {editing
            ? "Review-гээ засах"
            : place
              ? "Та энд очиж байсан уу? Од дарж үнэлээрэй"
              : "Хэрэглэж үзсэн үү? Од дарж үнэлээрэй"}
        </p>
      ) : (
        <>
          <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-zinc-200 sm:hidden" />
          <div className="flex items-center gap-3">
            <span
              className={`grid size-12 place-items-center rounded-2xl bg-gradient-to-br text-2xl cat-tint ${meta.tint}`}
              style={accentStyle(meta)}
            >
              {meta.emoji}
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-brand">Review үлдээх</p>
              <h2 className="text-lg font-semibold leading-tight">{title}</h2>
            </div>
          </div>
        </>
      )}

      {newProduct && (
        <div className="mt-4 space-y-3">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-zinc-700">Барааны нэр</span>
            <input
              value={pName}
              onChange={(e) => setPName(e.target.value)}
              maxLength={120}
              required
              placeholder="Жишээ: Nivea Soft крем"
              className="w-full rounded-2xl border border-zinc-200 bg-zinc-50/60 px-4 py-3 outline-none focus:border-brand-light focus:bg-white focus:ring-4 focus:ring-teal-500/15"
            />
          </label>
          {matches.length > 0 && (
            <div className="flex flex-wrap gap-1.5" data-testid="product-matches">
              <span className="w-full text-xs text-zinc-500">Өмнө нэмэгдсэн:</span>
              {matches.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setPName(m.name);
                    setPBrand(m.brand ?? "");
                    setPCat(m.category);
                  }}
                  className="rounded-full bg-zinc-100 px-3 py-1.5 text-xs font-bold text-zinc-700 hover:bg-teal-50 hover:text-brand"
                >
                  {productMeta(m.category).emoji} {m.brand ? `${m.brand} · ` : ""}
                  {m.name}
                </button>
              ))}
            </div>
          )}
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold text-zinc-700">Брэнд (заавал биш)</span>
            <input
              value={pBrand}
              onChange={(e) => setPBrand(e.target.value)}
              maxLength={60}
              placeholder="Жишээ: Nivea"
              className="w-full rounded-2xl border border-zinc-200 bg-zinc-50/60 px-4 py-3 outline-none focus:border-brand-light focus:bg-white focus:ring-4 focus:ring-teal-500/15"
            />
          </label>
          <div role="radiogroup" aria-label="Ангилал" className="flex flex-wrap gap-1.5">
            {PRODUCT_CATEGORIES.map((c) => (
              <button
                key={c.id}
                type="button"
                role="radio"
                aria-checked={pCat === c.id}
                onClick={() => setPCat(c.id)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${pCat === c.id ? "bg-brand text-white" : "bg-zinc-100 text-zinc-600 hover:text-brand"}`}
              >
                {c.emoji} {c.label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className={`${inline ? "mt-3" : "mt-5"} flex justify-center gap-1.5`} role="radiogroup" aria-label="Үнэлгээ">
        {[1, 2, 3, 4, 5].map((i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={rating === i}
            aria-label={`${i} од`}
            onClick={() => rate(i)}
            className={`grid size-12 place-items-center rounded-2xl border transition ${i <= rating ? "scale-105 border-amber-200 bg-amber-50 text-amber-400" : "border-zinc-200 bg-white text-zinc-400 hover:border-amber-200 hover:text-amber-400"}`}
          >
            <StarIcon filled={i <= rating} width={28} height={28} />
          </button>
        ))}
      </div>

      {open && (
        <div className={inline ? "animate-fade-up" : undefined}>
          <label className="mt-5 block">
            <span className="mb-1.5 block text-sm font-semibold text-zinc-700">Сэтгэгдэл (заавал биш)</span>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder={
                isProduct
                  ? "Чанар, үнэ, хэнд тохирох вэ? Жишээ нь хуурай арьсанд сайн."
                  : "Үйлчилгээ, үнэ, дараалал ямар байсан бэ?"
              }
              className="w-full resize-none rounded-2xl border border-zinc-200 bg-zinc-50/60 px-4 py-3 outline-none focus:border-brand-light focus:bg-white focus:ring-4 focus:ring-teal-500/15"
            />
          </label>

          <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-zinc-50 px-4 py-3">
            <span className="flex items-center gap-2 text-sm font-semibold">
              <MaskIcon className="text-zinc-500" /> Нэргүйгээр нийтлэх
            </span>
            <input
              type="checkbox"
              checked={anonymous}
              onChange={(e) => {
                setAnonymous(e.target.checked);
                // Засахдаа нэр харагдах эсэхийг өөрчилбөл зөвшөөрлийг дахин өөрөө тэмдэглэнэ.
                if (editing) setConsent(false);
              }}
              className="peer sr-only"
            />
            <span className="relative h-6 w-11 rounded-full bg-zinc-300 transition peer-checked:bg-brand after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
          </label>

          <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <p>
              Таны review манай санд <b>хадгалагдаж</b>, бусад хэрэглэгчдэд харагдана.{" "}
              {anonymous
                ? 'Нэр тань харагдахгүй, "Нэргүй хэрэглэгч" гэж гарна.'
                : "Таны нэр review-тэй хамт харагдана."}
            </p>
            <label className="mt-2 flex cursor-pointer items-center gap-2 font-semibold">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="size-4 accent-teal-700"
              />
              Ойлголоо, зөвшөөрч байна
            </label>
          </div>

          {error && (
            <p role="alert" className="mt-3 rounded-2xl bg-red-50 px-4 py-2 text-sm text-red-700">
              {error}
            </p>
          )}

          <div className="mt-5 flex gap-2">
            <button
              type="button"
              onClick={close}
              className="rounded-2xl px-5 py-3.5 font-bold text-zinc-600 hover:bg-zinc-100"
            >
              Болих
            </button>
            <button
              type="submit"
              disabled={busy || !rating || !consent || (Boolean(newProduct) && pName.trim().length < 2)}
              className="flex-1 rounded-xl bg-ink px-4 py-3 font-semibold text-white transition hover:bg-brand disabled:opacity-40"
            >
              {busy ? "Хадгалж байна…" : editing ? "Хадгалах" : "Нийтлэх"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
  if (inline) return form;
  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      {form}
    </div>
  );
}

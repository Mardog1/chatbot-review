"use client";

import { useState } from "react";
import { api, errorText } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { categoryMeta } from "@/lib/categories";
import { MaskIcon, StarIcon } from "./icons";

interface Props {
  place: { id: string; name: string; category: string };
  onClose: () => void;
  onDone?: () => void;
}

/** Review үлдээх доод цонх: од, сэтгэгдэл, нэргүй сонголт, хадгалах зөвшөөрөл. */
export function ReviewSheet({ place, onClose, onDone }: Props) {
  const { token } = useAuth();
  const [rating, setRating] = useState(0);
  const [body, setBody] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const meta = categoryMeta(place.category);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api("/reviews", { method: "POST", token, body: JSON.stringify({ placeId: place.id, rating, body, anonymous, consent }) });
      onDone?.();
      onClose();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-ink/40 backdrop-blur-sm sm:items-center" onClick={onClose}>
      <form
        role="dialog"
        aria-label="Review үлдээх"
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="animate-fade-up w-full max-w-md rounded-t-[2rem] bg-white p-6 shadow-2xl sm:rounded-[2rem]"
      >
        <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-zinc-200 sm:hidden" />
        <div className="flex items-center gap-3">
          <span className={`grid size-12 place-items-center rounded-2xl bg-gradient-to-br text-2xl ${meta.tint}`}>{meta.emoji}</span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-brand">Review үлдээх</p>
            <h2 className="text-lg font-extrabold leading-tight">{place.name}</h2>
          </div>
        </div>

        <div className="mt-5 flex justify-center gap-1.5" role="radiogroup" aria-label="Үнэлгээ">
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={rating === i}
              aria-label={`${i} од`}
              onClick={() => setRating(i)}
              className={`grid size-12 place-items-center rounded-2xl transition ${i <= rating ? "bg-amber-50 text-amber-400 scale-105" : "bg-zinc-50 text-zinc-300 hover:text-amber-300"}`}
            >
              <StarIcon filled={i <= rating} width={28} height={28} />
            </button>
          ))}
        </div>

        <label className="mt-5 block">
          <span className="mb-1.5 block text-sm font-semibold text-zinc-700">Сэтгэгдэл (заавал биш)</span>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={1000}
            rows={3}
            placeholder="Үйлчилгээ, үнэ, дараалал ямар байсан бэ?"
            className="w-full resize-none rounded-2xl border border-zinc-200 bg-zinc-50/60 px-4 py-3 outline-none focus:border-brand-light focus:bg-white focus:ring-4 focus:ring-teal-500/15"
          />
        </label>

        <label className="mt-3 flex cursor-pointer items-center justify-between gap-3 rounded-2xl bg-zinc-50 px-4 py-3">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <MaskIcon className="text-zinc-500" /> Нэргүйгээр нийтлэх
          </span>
          <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} className="peer sr-only" />
          <span className="relative h-6 w-11 rounded-full bg-zinc-300 transition peer-checked:bg-brand after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition peer-checked:after:translate-x-5" />
        </label>

        <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <p>
            Таны review манай санд <b>хадгалагдаж</b>, бусад хэрэглэгчдэд харагдана.{" "}
            {anonymous ? "Нэр тань харагдахгүй, \"Нэргүй хэрэглэгч\" гэж гарна." : "Таны нэр review-тэй хамт харагдана."}
          </p>
          <label className="mt-2 flex cursor-pointer items-center gap-2 font-semibold">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="size-4 accent-teal-700" />
            Ойлголоо, зөвшөөрч байна
          </label>
        </div>

        {error && (
          <p role="alert" className="mt-3 rounded-2xl bg-red-50 px-4 py-2 text-sm text-red-700">
            {error}
          </p>
        )}

        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onClose} className="rounded-2xl px-5 py-3.5 font-bold text-zinc-600 hover:bg-zinc-100">
            Болих
          </button>
          <button
            type="submit"
            disabled={busy || !rating || !consent}
            className="flex-1 rounded-2xl bg-brand-gradient px-4 py-3.5 font-bold text-white shadow-lg shadow-teal-700/25 transition hover:brightness-110 disabled:opacity-40 disabled:shadow-none"
          >
            {busy ? "Нийтэлж байна…" : "Нийтлэх"}
          </button>
        </div>
      </form>
    </div>
  );
}

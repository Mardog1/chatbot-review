"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, errorText } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { type Post, type PostFilter, type PostPlace, useConsented } from "@/lib/community";
import { PlacePicker } from "./place-picker";
import { PublishOptions } from "./publish-options";

const MODES: { id: PostFilter; emoji: string; label: string }[] = [
  { id: "praise", emoji: "👍", label: "Магтах" },
  { id: "critique", emoji: "👎", label: "Шүүмжлэх" },
  { id: "talk", emoji: "💬", label: "Асуух, ярих" },
];

/** Пост бичих: гурван товчны аль нэгийг дармагц нээгдэнэ. `place`: газрын хуудаснаас ирсэн бол сонгосон байна. */
export function Composer({ place: preset, onPosted }: { place: PostPlace | null; onPosted: (p: Post) => void }) {
  const { me, token } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [mode, setMode] = useState<PostFilter | null>(null);
  const [place, setPlace] = useState<PostPlace | null>(preset);
  useEffect(() => setPlace(preset), [preset]);
  const [good, setGood] = useState("");
  const [bad, setBad] = useState("");
  const [body, setBody] = useState("");
  const [both, setBoth] = useState(false);
  const [anonymous, setAnonymous] = useState(false);
  const [consent, setConsent] = useState(false);
  const [consented, setConsented] = useConsented(token);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Нөгөө талд нь аль хэдийн бичсэн бол горим солиход ч харагдсаар байна (бичсэн зүйл чимээгүй алга болохгүй).
  const showGood = mode === "praise" || (mode === "critique" && (both || good !== ""));
  const showBad = mode === "critique" || (mode === "praise" && (both || bad !== ""));
  const content = {
    good: showGood ? good.trim() : "",
    bad: showBad ? bad.trim() : "",
    body: mode === "talk" ? body.trim() : "",
  };
  const ready =
    Boolean(content.good || content.bad || content.body) &&
    (mode === "talk" || place !== null) &&
    (consented !== false || consent);

  const open = (next: PostFilter) => {
    if (!me) {
      const back = preset ? `${pathname}?place=${preset.id}` : pathname;
      return router.push(`/login?next=${encodeURIComponent(back)}`);
    }
    setMode(next);
  };
  const reset = () => {
    setMode(null);
    setPlace(preset);
    setGood("");
    setBad("");
    setBody("");
    setBoth(false);
    setAnonymous(false);
    setConsent(false);
    setError(null);
  };

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const post = await api<Post>("/posts", {
        method: "POST",
        token,
        body: JSON.stringify({ ...content, placeId: place?.id ?? null, anonymous, consent }),
      });
      setConsented(true);
      reset();
      onPosted(post);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} aria-label="Пост бичих" data-testid="composer" className="card p-4">
      {!mode && <p className="mb-3 text-sm font-semibold">Саяхан очсон газар тань ямар байсан бэ?</p>}
      <fieldset className="grid grid-cols-3 gap-2" aria-label="Юу бичих вэ">
        {MODES.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-pressed={mode === m.id}
            onClick={() => open(m.id)}
            className={`rounded-xl border px-1 py-2 text-[13px] font-bold leading-tight transition ${
              mode === m.id
                ? "border-brand bg-teal-50 text-brand"
                : "border-zinc-200 bg-white text-zinc-700 hover:border-brand/40"
            }`}
          >
            <span className="block text-lg">{m.emoji}</span>
            {m.label}
          </button>
        ))}
      </fieldset>
      {mode && (
        <div className="animate-fade-up mt-4 space-y-3">
          <div>
            <p className="mb-1.5 text-sm font-semibold">
              {mode === "talk" ? "Аль газрын тухай вэ? (заавал биш)" : "Аль газар вэ?"}
            </p>
            <PlacePicker value={place} onChange={setPlace} />
          </div>
          {showGood && (
            <TextBox
              label="👍 Юу нь болж байсан бэ?"
              placeholder="Жишээ нь: хоол нь амттай, зөөгч нь эелдэг"
              value={good}
              onChange={setGood}
            />
          )}
          {showBad && (
            <TextBox
              label="👎 Юу нь болохгүй байсан бэ?"
              placeholder="Жишээ нь: 40 минут хүлээсэн, зогсоол байхгүй"
              value={bad}
              onChange={setBad}
            />
          )}
          {mode === "talk" && (
            <TextBox
              label="💬 Асуулт, санаа"
              placeholder="Жишээ нь: хүүхэдтэй очиход хаана тохиромжтой вэ?"
              value={body}
              onChange={setBody}
            />
          )}
          {mode !== "talk" && !(showGood && showBad) && (
            <button type="button" onClick={() => setBoth(true)} className="py-1 text-sm font-bold text-brand">
              {mode === "praise" ? "+ Болохгүй байсан зүйлийг бас бичих" : "+ Болж байсан зүйлийг бас бичих"}
            </button>
          )}
          <PublishOptions
            anonymous={anonymous}
            onAnonymous={setAnonymous}
            askConsent={consented === false}
            consent={consent}
            onConsent={setConsent}
          />
          {error && (
            <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <div className="flex gap-2">
            <button
              type="button"
              onClick={reset}
              className="rounded-xl px-5 py-3 font-bold text-zinc-600 hover:bg-zinc-100"
            >
              Болих
            </button>
            <button
              type="submit"
              disabled={busy || !ready}
              className="flex-1 rounded-xl bg-ink px-4 py-3 font-semibold text-white transition hover:bg-brand disabled:opacity-40"
            >
              {busy ? "Нийтэлж байна…" : "Нийтлэх"}
            </button>
          </div>
        </div>
      )}
    </form>
  );
}

function TextBox({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold">{label}</span>
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        maxLength={2000}
        rows={3}
        placeholder={placeholder}
        className="w-full resize-y rounded-xl border border-zinc-200 bg-zinc-50/60 px-3.5 py-2.5 outline-none focus:border-brand-light focus:ring-4 focus:ring-teal-500/15"
      />
    </label>
  );
}

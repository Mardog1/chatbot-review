"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { PlaceCard } from "@/components/place-card";
import { ReviewItem } from "@/components/review-item";
import { Shell } from "@/components/shell";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { type Interests, PLACE_TOPICS, PRODUCT_TOPICS, type Topic } from "@/lib/interests";
import type { Place, Review } from "@/lib/types";

type Tab = "reviews" | "saved" | "interests";

export default function MePage() {
  const { me, token, loading, logout } = useAuth();
  const router = useRouter();
  const leaving = useRef(false);
  // Миний үлдээсэн review-ууд, хадгалсан газрууд (эзэмшигчийн хүсэлт 2026-12-20). Зөвхөн өөрт харагдана.
  const [tab, setTab] = useState<Tab>("reviews");
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [saved, setSaved] = useState<Place[] | null>(null);
  // Сонирхол (decision 0017): хэрэглэгч өөрөө сонгоно; анзаарсан дохиог энд харуулахгүй.
  const [interests, setInterests] = useState<Interests | null>(null);
  useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t === "saved" || t === "reviews" || t === "interests") setTab(t);
  }, []);
  useEffect(() => {
    if (!me || !token) return;
    api<{ items: Review[] }>("/me/reviews", { token })
      .then((r) => setReviews(r.items))
      .catch(() => setReviews([]));
    api<{ items: Place[] }>("/me/saved-places", { token })
      .then((r) => setSaved(r.items))
      .catch(() => setSaved([]));
    api<Interests>("/me/interests", { token })
      .then(setInterests)
      .catch(() => setInterests({ chosen: [], suggested: [], personalize: true }));
  }, [me, token]);
  const toggleTopic = async (id: string) => {
    if (!interests || !token) return;
    const next = interests.chosen.includes(id) ? interests.chosen.filter((x) => x !== id) : [...interests.chosen, id];
    setInterests({ ...interests, chosen: next });
    // Хариуг дахин тавихгүй: дараалсан товшилтын хариу эрэмбэ алдагдаж сүүлийн сонголтыг дарж болно.
    await api("/me/interests", { method: "PUT", token, body: JSON.stringify({ topics: next }) }).catch(() => null);
  };
  const setPersonalize = async (on: boolean) => {
    if (!interests || !token) return;
    setInterests({ ...interests, personalize: on, suggested: on ? interests.suggested : [] });
    await api("/me/personalize", { method: "PUT", token, body: JSON.stringify({ on }) }).catch(() => null);
  };
  const pick = (t: Tab) => {
    setTab(t);
    window.history.replaceState(null, "", `/me?tab=${t}`);
  };

  useEffect(() => {
    // Гарах үед нэвтрэх хуудас руу биш, нүүр рүү буцна.
    if (!loading && !me && !leaving.current) router.replace("/login?next=/me");
  }, [loading, me, router]);

  return (
    <Shell>
      {me && (
        <div className="mt-6 space-y-4">
          <div className="card flex items-center gap-4 p-5">
            <span className="grid size-16 place-items-center rounded-full bg-brand-gradient text-2xl font-semibold text-white">
              {me.displayName.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Профайл</p>
              <h1 className="text-xl font-semibold">{me.displayName}</h1>
            </div>
          </div>
          <div className="flex gap-1 rounded-2xl bg-white/70 p-1 shadow-sm" role="tablist">
            {(
              [
                ["reviews", `Review${reviews ? ` (${reviews.length})` : ""}`],
                ["saved", `Хадгалсан${saved ? ` (${saved.length})` : ""}`],
                ["interests", "Сонирхол"],
              ] as [Tab, string][]
            ).map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => pick(id)}
                className={`flex-1 rounded-xl py-2.5 text-sm font-bold transition ${tab === id ? "bg-ink text-white shadow" : "text-zinc-500 hover:text-ink"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {tab === "reviews" && (
            <div data-testid="my-reviews" className="space-y-3">
              {reviews === null && <p className="text-center text-sm text-zinc-400">Ачаалж байна…</p>}
              {reviews?.length === 0 && (
                <p className="card p-6 text-center text-sm text-zinc-500">
                  Та одоохондоо review үлдээгээгүй байна. Chat-аас газар, бараа олоод review үлдээгээрэй.
                </p>
              )}
              {reviews?.map((r) => (
                <ReviewItem key={r.id} review={r} />
              ))}
            </div>
          )}
          {tab === "saved" && (
            <div data-testid="saved-places" className="space-y-2">
              {saved === null && <p className="text-center text-sm text-zinc-400">Ачаалж байна…</p>}
              {saved?.length === 0 && (
                <p className="card p-6 text-center text-sm text-zinc-500">
                  Хадгалсан газар алга. Газрын хуудсанд "🔖 Хадгалах" товчийг дарна уу.
                </p>
              )}
              {saved?.map((p) => (
                <PlaceCard key={p.id} place={p} from="saved" />
              ))}
            </div>
          )}
          {tab === "interests" && (
            <div data-testid="interests" className="space-y-3">
              {interests === null && <p className="text-center text-sm text-zinc-400">Ачаалж байна…</p>}
              {interests && (
                <>
                  <div className="card space-y-4 p-5">
                    <div>
                      <p className="font-semibold">Юунд дуртай вэ?</p>
                      <p className="mt-1 text-sm text-zinc-500">
                        Сонгосон зүйлс тань chat-ын эхэнд харагдаж, нэг товшилтоор хайна.
                      </p>
                    </div>
                    <TopicGrid title="Газар" topics={PLACE_TOPICS} chosen={interests.chosen} onToggle={toggleTopic} />
                    <TopicGrid title="Бараа" topics={PRODUCT_TOPICS} chosen={interests.chosen} onToggle={toggleTopic} />
                  </div>
                  <label className="card flex cursor-pointer items-start gap-3 p-5">
                    <input
                      type="checkbox"
                      data-testid="personalize-toggle"
                      checked={interests.personalize}
                      onChange={(e) => setPersonalize(e.target.checked)}
                      className="mt-1 size-4 accent-[var(--color-brand,#0f766e)]"
                    />
                    <span className="text-sm">
                      <span className="font-semibold">Хувийн санал</span>
                      <span className="mt-1 block text-zinc-500">
                        Chat-д асуусан, хадгалсан, review бичсэн газар, барааны <b>төрлөөс</b> таны сонирхлыг анзаарч
                        санал болгоно. Chat-ын текст хадгалагдахгүй. Унтраавал анзаарсан мэдээлэл устна.
                      </span>
                    </span>
                  </label>
                </>
              )}
            </div>
          )}
          <div className="card space-y-2 p-5 text-sm text-zinc-600">
            <p className="font-bold text-ink">Нууцлал</p>
            <p>Chat-ын мессеж серверт хадгалагдахгүй. Зөвхөн таны зөвшөөрч нийтэлсэн review хадгалагдана.</p>
          </div>
          <button
            onClick={async () => {
              leaving.current = true;
              await logout();
              router.replace("/");
            }}
            className="w-full rounded-2xl border border-red-100 bg-white py-3.5 font-bold text-red-600 transition hover:bg-red-50"
          >
            Гарах
          </button>
        </div>
      )}
    </Shell>
  );
}

function TopicGrid({
  title,
  topics,
  chosen,
  onToggle,
}: {
  title: string;
  topics: Topic[];
  chosen: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-zinc-500">{title}</p>
      <div className="flex flex-wrap gap-2">
        {topics.map((t) => {
          const on = chosen.includes(t.id);
          return (
            <button
              key={t.id}
              type="button"
              data-testid="topic"
              aria-pressed={on}
              onClick={() => onToggle(t.id)}
              className={`rounded-full border px-3.5 py-2 text-sm font-medium transition ${on ? "border-ink bg-ink text-white" : "border-zinc-200 text-zinc-600 hover:border-zinc-400"}`}
            >
              <span aria-hidden="true">{t.emoji}</span> {t.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

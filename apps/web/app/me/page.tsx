"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { LanguageSelect } from "@/components/language-select";
import { PlaceCard } from "@/components/place-card";
import { ReviewItem } from "@/components/review-item";
import { Shell } from "@/components/shell";
import { Tabs } from "@/components/tabs";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { type Interests, PLACE_TOPICS, PRODUCT_TOPICS, type Topic, topicName } from "@/lib/interests";
import type { Place, Review } from "@/lib/types";

type Tab = "reviews" | "saved" | "interests";

export default function MePage() {
  const { me, token, loading, logout } = useAuth();
  const t = useT();
  const router = useRouter();
  const leaving = useRef(false);
  // Миний үлдээсэн review-ууд, хадгалсан газрууд (эзэмшигчийн хүсэлт 2026-12-20). Зөвхөн өөрт харагдана.
  const [tab, setTab] = useState<Tab>("reviews");
  const [reviews, setReviews] = useState<Review[] | null>(null);
  const [saved, setSaved] = useState<Place[] | null>(null);
  // Сонирхол (decision 0017): хэрэглэгч өөрөө сонгоно; анзаарсан дохиог энд харуулахгүй.
  const [interests, setInterests] = useState<Interests | null>(null);
  useEffect(() => {
    const from = new URLSearchParams(window.location.search).get("tab");
    if (from === "saved" || from === "reviews" || from === "interests") setTab(from);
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
  const pick = (next: Tab) => {
    setTab(next);
    window.history.replaceState(null, "", `/me?tab=${next}`);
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
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">{t.nav.profile}</p>
              <h1 className="text-xl font-semibold">{me.displayName}</h1>
            </div>
          </div>
          <Tabs
            items={[
              ["reviews", `${t.me.reviewsTab}${reviews ? ` (${reviews.length})` : ""}`],
              ["saved", `${t.me.savedTab}${saved ? ` (${saved.length})` : ""}`],
              ["interests", t.me.interestsTab],
            ]}
            value={tab}
            onChange={pick}
          />
          {tab === "reviews" && (
            <div data-testid="my-reviews" className="space-y-3">
              {reviews === null && <p className="text-center text-sm text-zinc-400">{t.common.loading}</p>}
              {reviews?.length === 0 && <p className="card p-6 text-center text-sm text-zinc-500">{t.me.noReviews}</p>}
              {reviews?.map((r) => (
                <ReviewItem key={r.id} review={r} />
              ))}
            </div>
          )}
          {tab === "saved" && (
            <div data-testid="saved-places" className="space-y-2">
              {saved === null && <p className="text-center text-sm text-zinc-400">{t.common.loading}</p>}
              {saved?.length === 0 && <p className="card p-6 text-center text-sm text-zinc-500">{t.me.noSaved}</p>}
              {saved?.map((p) => (
                <PlaceCard key={p.id} place={p} from="saved" />
              ))}
            </div>
          )}
          {tab === "interests" && (
            <div data-testid="interests" className="space-y-3">
              {interests === null && <p className="text-center text-sm text-zinc-400">{t.common.loading}</p>}
              {interests && (
                <>
                  <div className="card space-y-4 p-5">
                    <div>
                      <p className="font-semibold">{t.me.likes}</p>
                      <p className="mt-1 text-sm text-zinc-500">{t.me.likesHint}</p>
                    </div>
                    <TopicGrid
                      title={t.me.places}
                      topics={PLACE_TOPICS}
                      chosen={interests.chosen}
                      onToggle={toggleTopic}
                    />
                    <TopicGrid
                      title={t.me.products}
                      topics={PRODUCT_TOPICS}
                      chosen={interests.chosen}
                      onToggle={toggleTopic}
                    />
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
                      <span className="font-semibold">{t.me.personalize}</span>
                      <span className="mt-1 block text-zinc-500">
                        {t.me.personalizeHint[0]}
                        <b>{t.me.personalizeHint[1]}</b>
                        {t.me.personalizeHint[2]}
                      </span>
                    </span>
                  </label>
                </>
              )}
            </div>
          )}
          <div className="card flex items-center justify-between gap-4 p-5">
            <p className="font-bold text-ink">{t.common.language}</p>
            <div className="w-40">
              <LanguageSelect testId="language-select-profile" />
            </div>
          </div>
          <div className="card space-y-2 p-5 text-sm text-zinc-600">
            <p className="font-bold text-ink">{t.me.privacy}</p>
            <p>{t.me.privacyText}</p>
          </div>
          <button
            type="button"
            onClick={async () => {
              leaving.current = true;
              await logout();
              router.replace("/");
            }}
            className="w-full rounded-2xl border border-red-100 bg-white py-3.5 font-bold text-red-600 transition hover:bg-red-50"
          >
            {t.me.logout}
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
  const t = useT();
  return (
    <div>
      <p className="mb-2 text-xs font-semibold text-zinc-500">{title}</p>
      <div className="flex flex-wrap gap-2">
        {topics.map((topic) => {
          const on = chosen.includes(topic.id);
          return (
            <button
              key={topic.id}
              type="button"
              data-testid="topic"
              aria-pressed={on}
              onClick={() => onToggle(topic.id)}
              className={`rounded-full border px-3.5 py-2 text-sm font-medium transition ${on ? "border-ink bg-ink text-white" : "border-zinc-200 text-zinc-600 hover:border-zinc-400"}`}
            >
              <span aria-hidden="true">{topic.emoji}</span> {topicName(topic, t)}
            </button>
          );
        })}
      </div>
    </div>
  );
}

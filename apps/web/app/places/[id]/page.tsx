"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { BackIcon, PinIcon } from "@/components/icons";
import { MapLinks } from "@/components/map-links";
import { PlaceMap } from "@/components/place-map";
import { PlaceReport, PlaceStatusBanner } from "@/components/place-status";
import { ReviewItem } from "@/components/review-item";
import { ReviewSheet } from "@/components/review-sheet";
import { Shell } from "@/components/shell";
import { RatingBadge } from "@/components/stars";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { accentStyle, categoryMeta } from "@/lib/categories";
import { useT } from "@/lib/i18n";
import { shortUrl, sourceCredit } from "@/lib/sources";
import type { Place, Review } from "@/lib/types";

export default function PlacePage() {
  const { id } = useParams<{ id: string }>();
  const { me, token, loading } = useAuth();
  const router = useRouter();
  const t = useT();
  const [data, setData] = useState<{
    place: Place;
    reviews: Review[];
    myReview?: Review | null;
    myReport?: "closed" | "open" | null;
  } | null>(null);
  const [missing, setMissing] = useState(false);
  // Chat-аас ирсэн бол chat руу, профайлаас (хадгалсан, миний review) бол профайл руу буцна.
  const [from, setFrom] = useState<string | null>(null);
  useEffect(() => {
    setFrom(new URLSearchParams(window.location.search).get("from"));
  }, []);
  const fromChat = from === "chat";
  const [saving, setSaving] = useState(false);
  const toggleSave = async () => {
    if (!data) return;
    if (!me) return router.push(`/login?next=/places/${id}`);
    const on = !data.place.saved;
    setSaving(true);
    try {
      await api(`/places/${id}/save`, { method: on ? "PUT" : "DELETE", token });
      setData((d) => (d ? { ...d, place: { ...d.place, saved: on } } : d));
    } catch {
    } finally {
      setSaving(false);
    }
  };

  const [reporting, setReporting] = useState(false);
  const report = async (kind: "closed" | "open") => {
    if (!me) return router.push(`/login?next=/places/${id}`);
    setReporting(true);
    try {
      const r = await api<{ status: Place["status"]; myReport: "closed" | "open" }>(`/places/${id}/report`, {
        method: "POST",
        token,
        body: JSON.stringify({ kind }),
      });
      setData((d) => (d ? { ...d, myReport: r.myReport, place: { ...d.place, status: r.status } } : d));
    } catch {
    } finally {
      setReporting(false);
    }
  };

  const load = useCallback(() => {
    api<{ place: Place; reviews: Review[]; myReview?: Review | null; myReport?: "closed" | "open" | null }>(
      `/places/${id}`,
      { token },
    )
      .then(setData)
      .catch(() => setMissing(true));
  }, [id, token]);

  useEffect(() => {
    if (!loading) load();
  }, [loading, load]);

  const meta = data ? categoryMeta(data.place.category) : null;
  return (
    <Shell>
      <Link
        href={
          fromChat
            ? "/chat"
            : from === "community"
              ? "/community"
              : from === "saved"
                ? "/me?tab=saved"
                : from === "me"
                  ? "/me"
                  : "/"
        }
        data-testid="back-link"
        className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-zinc-500 hover:text-brand"
      >
        <BackIcon width={16} height={16} />{" "}
        {fromChat
          ? t.nav.backToChat
          : from === "me" || from === "saved"
            ? t.nav.profile
            : from === "community"
              ? t.nav.community
              : t.nav.home}
      </Link>
      {missing && <p className="card mt-4 p-6 text-center text-zinc-500">{t.place.notFound}</p>}
      {data && meta && (
        <>
          <section className={`card mt-3 overflow-hidden`}>
            <div className={`cat-tint bg-gradient-to-br p-6 ${meta.tint}`} style={accentStyle(meta)}>
              <span className="text-5xl">{meta.emoji}</span>
              <h1 className="mt-3 text-2xl font-semibold text-ink">{data.place.name}</h1>
              <p className="text-sm font-semibold opacity-80">{t.category[data.place.category]}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 p-5 text-sm text-zinc-600">
              <RatingBadge rating={data.place.rating} />
              {data.place.address && (
                <span className="inline-flex items-center gap-1">
                  <PinIcon width={14} height={14} /> {data.place.address}
                </span>
              )}
              {data.place.phone && (
                <a
                  data-testid="place-phone"
                  href={`tel:${data.place.phone.replace(/\s/g, "")}`}
                  className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                >
                  📞 {data.place.phone}
                </a>
              )}
              {data.place.website && (
                <a
                  data-testid="place-website"
                  href={data.place.website}
                  target="_blank"
                  rel="noreferrer nofollow"
                  className="inline-flex max-w-full items-center gap-1 truncate font-semibold text-brand hover:underline"
                >
                  🔗 {shortUrl(data.place.website)}
                </a>
              )}
              {data.place.facebook && (
                <a
                  data-testid="place-facebook"
                  href={data.place.facebook}
                  target="_blank"
                  rel="noreferrer nofollow"
                  className="inline-flex items-center gap-1 font-semibold text-brand hover:underline"
                >
                  Facebook
                </a>
              )}
            </div>
            <PlaceStatusBanner status={data.place.status} />
            <div className="space-y-3 px-5 pb-4">
              <MapLinks lat={data.place.lat} lng={data.place.lng} />
              <PlaceMap places={[data.place]} height={220} zoom={16} />
            </div>
            <div className="flex gap-2 px-5 pb-5">
              <button
                type="button"
                data-testid="save-place"
                onClick={toggleSave}
                disabled={saving}
                aria-pressed={!!data.place.saved}
                className={`flex-1 rounded-2xl border px-4 py-3 text-sm font-bold transition disabled:opacity-50 ${data.place.saved ? "border-brand bg-teal-50 text-brand" : "border-zinc-200 bg-white text-zinc-700 hover:text-brand"}`}
              >
                {data.place.saved ? t.place.saved : t.place.save}
              </button>
              <Link
                href={`/community?place=${id}`}
                data-testid="discuss-place"
                className="flex-1 rounded-2xl border border-zinc-200 bg-white px-4 py-3 text-center text-sm font-bold text-zinc-700 transition hover:text-brand"
              >
                {t.place.discuss}
              </Link>
            </div>
            <PlaceReport myReport={data.myReport ?? null} busy={reporting} onReport={report} />
          </section>
          <h2 className="mt-6 text-lg font-semibold">{t.place.reviews(data.reviews.length)}</h2>
          <div className="mt-3 space-y-3">
            <ReviewSheet
              inline
              existing={data.myReview ?? null}
              place={data.place}
              onDone={load}
              onNeedLogin={() => router.push(`/login?next=/places/${id}${fromChat ? "%3Ffrom%3Dchat" : ""}`)}
            />
            {data.reviews.length === 0 && <p className="p-2 text-center text-sm text-zinc-500">{t.place.noReviews}</p>}
            {/* Өөрийн review дээд талд "Таны review" хэсэгт байгаа тул жагсаалтад давхар харуулахгүй. */}
            {data.reviews
              .filter((r) => !r.mine)
              .map((r) => (
                <ReviewItem key={r.id} review={r} showPlace={false} />
              ))}
          </div>
          <p data-testid="place-sources" className="mt-6 text-center text-xs text-zinc-500">
            {(data.place.sources ?? []).filter((s) => sourceCredit(s, t)).length > 0
              ? (data.place.sources ?? [])
                  .filter((s) => sourceCredit(s, t))
                  .map((s, i) => (
                    <span key={s}>
                      {i > 0 && " · "}
                      <a href={sourceCredit(s, t)!.href} target="_blank" rel="noreferrer" className="underline">
                        {sourceCredit(s, t)!.label}
                      </a>
                    </span>
                  ))
              : data.place.attribution}
          </p>
        </>
      )}
    </Shell>
  );
}

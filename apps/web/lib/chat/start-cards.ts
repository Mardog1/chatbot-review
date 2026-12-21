"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { type Interests, type Topic, topicLabel, topicMeta } from "@/lib/interests";

export const VISIBLE_CARDS = 6;

export interface StartCard {
  key: string;
  /** chosen: хэрэглэгч өөрөө сонгосон; suggested: анзаарч санал болгосон; starter: ерөнхий жишээ. */
  kind: "chosen" | "suggested" | "starter";
  icon: string;
  title: string;
  desc: string;
  q: string;
}

/** Ерөнхий жишээ картууд: дарахад шууд асуулт илгээнэ. */
const STARTERS = [
  {
    topic: "food",
    icon: "🍜",
    title: "Ойрхон хоол",
    desc: "Үнэлгээ сайтай хоолны газар",
    q: "Үнэлгээ сайтай хоолны газар",
  },
  { topic: "cafe", icon: "☕", title: "Кофе шоп", desc: "Ойролцоох кофе шопууд", q: "Ойрхон кофе шоп" },
  { topic: "fuel", icon: "⛽", title: "Шатахуун", desc: "Хамгийн ойр шатахуун түгээх газар", q: "Ойрхон шатахуун" },
  {
    topic: "pharmacy",
    icon: "💊",
    title: "24 цагийн эмийн сан",
    desc: "Шөнө ч ажилладаг эмийн сан",
    q: "24 цагийн эмийн сан",
  },
  {
    topic: "product:cosmetics",
    icon: "🧴",
    title: "Барааны review",
    desc: "Гоо сайхны бараа, бусдын санал",
    q: "Гоо сайхны бараа санал болго",
  },
  { topic: "gym", icon: "🏋️", title: "Фитнесс", desc: "Ойрхон фитнесс заал", q: "Ойрхон фитнесс заал" },
];

const topicsOf = (ids: string[] | undefined): Topic[] => (ids ?? []).flatMap((id) => topicMeta(id) ?? []);

/**
 * Chat-ын эхний картууд (decision 0017): сонгосон сонирхол эхэнд, дараа нь анзаарсан санал, үлдсэн зайг
 * ерөнхий жишээгээр нөхнө. Яагаад санал болгосон шалтгаан, оноог харуулахгүй.
 */
export function useStartCards(token: string | null, enabled: boolean): StartCard[] {
  const [interests, setInterests] = useState<Interests | null>(null);
  useEffect(() => {
    if (!token || !enabled) return;
    api<Interests>("/me/interests", { token })
      .then(setInterests)
      .catch(() => setInterests(null));
  }, [token, enabled]);

  const toCard = (kind: StartCard["kind"]) => (t: Topic) => ({
    key: t.id,
    kind,
    icon: t.emoji,
    title: topicLabel(t),
    desc: t.q,
    q: t.q,
  });
  const personal = [
    ...topicsOf(interests?.chosen).map(toCard("chosen")),
    ...topicsOf(interests?.suggested).map(toCard("suggested")),
  ];
  const covered = new Set(personal.map((c) => c.key));
  const starters = STARTERS.filter((s) => !covered.has(s.topic)).map(
    ({ topic, ...card }): StartCard => ({ key: topic, kind: "starter", ...card }),
  );
  return [...personal, ...starters.slice(0, Math.max(0, VISIBLE_CARDS - personal.length))];
}

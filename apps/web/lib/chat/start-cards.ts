"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { type Interests, type Topic, topicLabel, topicMeta, topicQuestion } from "@/lib/interests";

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

/** Ерөнхий жишээ картууд: дарахад шууд асуулт илгээнэ. Текст нь `t.starters`-д. */
const STARTERS = [
  { topic: "food", text: "food", icon: "🍜" },
  { topic: "cafe", text: "cafe", icon: "☕" },
  { topic: "fuel", text: "fuel", icon: "⛽" },
  { topic: "pharmacy", text: "pharmacy", icon: "💊" },
  { topic: "product:cosmetics", text: "cosmetics", icon: "🧴" },
  { topic: "gym", text: "gym", icon: "🏋️" },
] as const;

const topicsOf = (ids: string[] | undefined): Topic[] => (ids ?? []).flatMap((id) => topicMeta(id) ?? []);

/**
 * Chat-ын эхний картууд (decision 0017): сонгосон сонирхол эхэнд, дараа нь анзаарсан санал, үлдсэн зайг
 * ерөнхий жишээгээр нөхнө. Яагаад санал болгосон шалтгаан, оноог харуулахгүй.
 */
export function useStartCards(token: string | null, enabled: boolean): StartCard[] {
  const t = useT();
  const [interests, setInterests] = useState<Interests | null>(null);
  useEffect(() => {
    if (!token || !enabled) return;
    api<Interests>("/me/interests", { token })
      .then(setInterests)
      .catch(() => setInterests(null));
  }, [token, enabled]);

  const toCard = (kind: StartCard["kind"]) => (topic: Topic) => ({
    key: topic.id,
    kind,
    icon: topic.emoji,
    title: topicLabel(topic, t),
    desc: topicQuestion(topic, t),
    q: topicQuestion(topic, t),
  });
  const personal = [
    ...topicsOf(interests?.chosen).map(toCard("chosen")),
    ...topicsOf(interests?.suggested).map(toCard("suggested")),
  ];
  const covered = new Set<string>(personal.map((c) => c.key));
  const starters = STARTERS.filter((s) => !covered.has(s.topic)).map(
    ({ topic, text, icon }): StartCard => ({ key: topic, kind: "starter", icon, ...t.starters[text] }),
  );
  return [...personal, ...starters.slice(0, Math.max(0, VISIBLE_CARDS - personal.length))];
}

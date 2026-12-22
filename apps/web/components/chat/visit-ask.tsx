"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { useT } from "@/lib/i18n";
import { dueVisit, forgetVisit, type Visit } from "@/lib/visit-ask";

/** "X-д очсон уу? Нээлттэй байсан уу?" карт (decision 0028). Хариу нь газрын мэдэгдэл болно. */
export function VisitAsk({ token, onDone }: { token: string | null; onDone: (msg: string) => void }) {
  const t = useT();
  const [visit, setVisit] = useState<Visit | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => setVisit(dueVisit()), []);
  if (!visit) return null;

  const answer = async (kind: "open" | "closed" | "skip") => {
    setBusy(true);
    try {
      if (kind !== "skip")
        await api(`/places/${visit.id}/report`, { method: "POST", token, body: JSON.stringify({ kind }) });
      if (kind !== "skip") onDone(t.visitAsk.thanks);
    } catch {
      // Сүлжээ тасарсан бол дараа дахин асууна.
      setBusy(false);
      return;
    }
    forgetVisit(visit.id);
    setVisit(dueVisit());
    setBusy(false);
  };
  const btn = (kind: "open" | "closed" | "skip", label: string, primary = false) => (
    <button
      type="button"
      data-testid={`visit-${kind}`}
      disabled={busy}
      onClick={() => void answer(kind)}
      className={`rounded-full px-3 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
        primary ? "bg-ink text-white" : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-50"
      }`}
    >
      {label}
    </button>
  );
  return (
    <section data-testid="visit-ask" className="app-card mt-3 rounded-2xl p-3 text-sm">
      <p className="font-semibold">{t.visitAsk.question(visit.name)}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {btn("open", t.visitAsk.open, true)}
        {btn("closed", t.visitAsk.closed)}
        {btn("skip", t.visitAsk.skip)}
      </div>
    </section>
  );
}

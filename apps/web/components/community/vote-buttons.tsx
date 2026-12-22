"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowUpIcon } from "@/components/icons";
import { api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { Vote } from "@/lib/community";
import { useT } from "@/lib/i18n";

/** Reddit шиг дээш/доош санал. Дахин дарвал буцаана. */
export function VoteButtons({
  path,
  score: initialScore,
  myVote: initialVote,
}: {
  /** "/posts/:id" эсвэл "/comments/:id". */
  path: string;
  score: number;
  myVote: Vote;
}) {
  const { me, token, loading } = useAuth();
  const router = useRouter();
  const t = useT();
  const pathname = usePathname();
  const [state, setState] = useState({ score: initialScore, myVote: initialVote });
  const [busy, setBusy] = useState(false);

  async function vote(direction: 1 | -1) {
    if (!me) return router.push(`/login?next=${encodeURIComponent(pathname)}`);
    if (busy) return;
    const before = state;
    const value: Vote = before.myVote === direction ? 0 : direction;
    setState({ score: before.score + value - before.myVote, myVote: value });
    setBusy(true);
    try {
      setState(
        await api<{ score: number; myVote: Vote }>(`${path}/vote`, {
          method: "POST",
          token,
          body: JSON.stringify({ value }),
        }),
      );
    } catch {
      setState(before);
    } finally {
      setBusy(false);
    }
  }

  const button = (direction: 1 | -1, label: string, activeCls: string) => {
    const active = state.myVote === direction;
    return (
      <button
        type="button"
        aria-label={label}
        aria-pressed={active}
        disabled={loading}
        onClick={() => vote(direction)}
        className={`grid size-9 place-items-center rounded-full transition ${active ? activeCls : "text-zinc-500 hover:bg-zinc-100 hover:text-ink"}`}
      >
        <ArrowUpIcon width={17} height={17} className={direction === -1 ? "rotate-180" : undefined} />
      </button>
    );
  };
  return (
    <span className="inline-flex items-center rounded-full bg-zinc-50">
      {button(1, t.community.voteUp, "bg-brand text-white")}
      <span data-testid="score" className="min-w-5 text-center text-xs font-extrabold tabular-nums">
        {state.score}
      </span>
      {button(-1, t.community.voteDown, "bg-rose-600 text-white")}
    </span>
  );
}

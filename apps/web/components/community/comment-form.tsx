"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { api, errorText } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import type { PostComment } from "@/lib/community";
import { useT } from "@/lib/i18n";
import { PublishOptions } from "./publish-options";

/** Сэтгэгдэл эсвэл хариулт (`parentId`) бичих. Сонголтууд бичиж эхлэхэд гарна. */
export function CommentForm({
  postId,
  parentId,
  consented,
  onPosted,
  onCancel,
}: {
  postId: string;
  parentId?: string;
  consented: boolean | null;
  onPosted: (c: PostComment) => void;
  onCancel?: () => void;
}) {
  const { me, token, loading } = useAuth();
  const router = useRouter();
  const t = useT();
  const pathname = usePathname();
  const [body, setBody] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && !me) {
    return (
      <button
        type="button"
        onClick={() => router.push(`/login?next=${encodeURIComponent(pathname)}`)}
        className="card w-full p-4 text-left text-sm font-semibold text-brand"
      >
        {t.community.loginToComment}
      </button>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const comment = await api<PostComment>(`/posts/${postId}/comments`, {
        method: "POST",
        token,
        body: JSON.stringify({ parentId: parentId ?? null, body, anonymous, consent }),
      });
      setBody("");
      setConsent(false);
      onPosted(comment);
    } catch (err) {
      setError(errorText(err, t));
    } finally {
      setBusy(false);
    }
  }

  const label = parentId ? t.community.writeReply : t.community.writeComment;
  const writing = body.trim() !== "";
  return (
    <form onSubmit={submit} aria-label={label} className={parentId ? "mt-2 space-y-2" : "card space-y-2 p-4"}>
      <textarea
        aria-label={label}
        placeholder={parentId ? t.community.replyHint : t.community.commentHint}
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={1000}
        rows={2}
        className="w-full resize-y rounded-xl border border-zinc-200 bg-zinc-50/60 px-3.5 py-2.5 outline-none focus:border-brand-light focus:ring-4 focus:ring-teal-500/15"
      />
      {writing && (
        <PublishOptions
          anonymous={anonymous}
          onAnonymous={setAnonymous}
          askConsent={consented === false}
          consent={consent}
          onConsent={setConsent}
        />
      )}
      {error && (
        <p role="alert" className="rounded-xl bg-red-50 px-3.5 py-2 text-sm text-red-700">
          {error}
        </p>
      )}
      {(writing || onCancel) && (
        <div className="flex justify-end gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="rounded-xl px-4 py-2 text-sm font-bold text-zinc-600 hover:bg-zinc-100"
            >
              {t.common.cancel}
            </button>
          )}
          <button
            type="submit"
            disabled={busy || !writing || (consented === false && !consent)}
            className="rounded-xl bg-ink px-5 py-2 text-sm font-semibold text-white transition hover:bg-brand disabled:opacity-40"
          >
            {busy ? t.community.sending : t.community.send}
          </button>
        </div>
      )}
    </form>
  );
}

"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { CommentForm } from "@/components/community/comment-form";
import { CommentItem } from "@/components/community/comment-item";
import { PostCard } from "@/components/community/post-card";
import { BackIcon } from "@/components/icons";
import { Shell } from "@/components/shell";
import { ApiError, api } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { type Post, type PostComment, toTree, useConsented } from "@/lib/community";
import { useT } from "@/lib/i18n";

/** Нэг пост ба түүний сэтгэгдлүүд. Нэвтрэхгүйгээр уншина. */
export default function PostPage() {
  const { id } = useParams<{ id: string }>();
  const { token, loading } = useAuth();
  const router = useRouter();
  const t = useT();
  const [data, setData] = useState<{ post: Post; comments: PostComment[] } | null>(null);
  const [problem, setProblem] = useState<"missing" | "failed" | null>(null);
  const [consented, setConsented] = useConsented(token);

  const load = useCallback(() => {
    setProblem(null);
    api<{ post: Post; comments: PostComment[] }>(`/posts/${id}`, { token })
      .then(setData)
      .catch((err) =>
        setProblem(err instanceof ApiError && (err.status === 404 || err.status === 400) ? "missing" : "failed"),
      );
  }, [id, token]);
  useEffect(() => {
    if (!loading) load();
  }, [loading, load]);

  const added = (c: PostComment) => {
    setConsented(true);
    setData((d) => d && { ...d, comments: [...d.comments, c] });
  };
  const live = data?.comments.filter((c) => !c.deleted).length ?? 0;
  return (
    <Shell>
      <Link
        href="/community"
        data-testid="back-link"
        className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-zinc-500 hover:text-brand"
      >
        <BackIcon width={16} height={16} /> {t.nav.community}
      </Link>
      {problem === "missing" && <p className="card mt-4 p-6 text-center text-zinc-500">{t.community.postNotFound}</p>}
      {problem === "failed" && !data && (
        <div className="card mt-4 p-6 text-center text-zinc-500">
          <p>{t.community.loadFailed}</p>
          <button type="button" onClick={load} className="mt-2 font-bold text-brand">
            {t.community.retry}
          </button>
        </div>
      )}
      {data && problem !== "missing" && (
        <div className="mt-3 space-y-3">
          <PostCard key={data.post.id} post={data.post} full onDeleted={() => router.replace("/community")} />
          <h2 className="pt-3 text-lg font-semibold">{t.community.comments(live)}</h2>
          <CommentForm postId={id} consented={consented} onPosted={added} />
          {live === 0 && <p className="p-2 text-center text-sm text-zinc-500">{t.community.noComments}</p>}
          <ul className="space-y-3">
            {toTree(data.comments).map((c) => (
              <CommentItem key={c.id} comment={c} postId={id} consented={consented} onPosted={added} onDeleted={load} />
            ))}
          </ul>
        </div>
      )}
    </Shell>
  );
}

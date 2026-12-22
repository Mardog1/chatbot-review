"use client";

import Link from "next/link";
import { ChatIcon } from "@/components/icons";
import { categoryMeta } from "@/lib/categories";
import type { Post } from "@/lib/community";
import { useT } from "@/lib/i18n";
import { Byline } from "./byline";
import { DeleteButton } from "./delete-button";
import { VoteButtons } from "./vote-buttons";

/** Нэг пост. `full`: постын хуудсанд текстийг бүтнээр, жагсаалтад товчилж харуулна. */
export function PostCard({ post, full, onDeleted }: { post: Post; full?: boolean; onDeleted: () => void }) {
  const t = useT();
  const href = `/community/${post.id}`;
  const text = (
    <div className="space-y-2.5">
      {post.body && <PostText full={full}>{post.body}</PostText>}
      {post.good && (
        <Point kind="good" full={full}>
          {post.good}
        </Point>
      )}
      {post.bad && (
        <Point kind="bad" full={full}>
          {post.bad}
        </Point>
      )}
    </div>
  );
  return (
    <article data-testid="post" className="card animate-fade-up p-4">
      {post.place && (
        <Link
          href={`/places/${post.place.id}?from=community`}
          data-testid="post-place"
          className="mb-3 inline-flex max-w-full items-center gap-1.5 rounded-full bg-zinc-50 px-3 py-1.5 text-sm font-bold hover:bg-teal-50 hover:text-brand"
        >
          <span>{categoryMeta(post.place.category).emoji}</span>
          <span className="truncate">{post.place.name}</span>
        </Link>
      )}
      <Byline author={post.author} anonymous={post.anonymous} createdAt={post.createdAt} />
      <div className="mt-3">
        {full ? (
          text
        ) : (
          <Link href={href} className="block">
            {text}
          </Link>
        )}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <VoteButtons path={`/posts/${post.id}`} score={post.score} myVote={post.myVote} />
        {!full && (
          <Link
            href={href}
            data-testid="post-comments"
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-zinc-50 px-3.5 text-xs font-bold text-zinc-600 transition hover:bg-teal-50 hover:text-brand"
          >
            <ChatIcon width={15} height={15} />
            {post.commentCount > 0 ? t.community.commentCount(post.commentCount) : t.community.writeComment}
          </Link>
        )}
        {post.mine && <DeleteButton path={`/posts/${post.id}`} onDeleted={onDeleted} />}
      </div>
    </article>
  );
}

function PostText({ full, children }: { full?: boolean; children: string }) {
  return (
    <p
      className={`whitespace-pre-line break-words text-[15px] leading-relaxed text-zinc-700 ${full ? "" : "line-clamp-5"}`}
    >
      {children}
    </p>
  );
}

const POINTS = {
  good: { box: "bg-teal-50", title: "text-brand" },
  bad: { box: "bg-rose-50", title: "text-rose-800" },
};

function Point({ kind, full, children }: { kind: keyof typeof POINTS; full?: boolean; children: string }) {
  const t = useT();
  const p = POINTS[kind];
  return (
    <div data-testid={`post-${kind}`} className={`rounded-xl px-3.5 py-2.5 ${p.box}`}>
      <p className={`mb-0.5 text-xs font-bold ${p.title}`}>{t.community[kind]}</p>
      <PostText full={full}>{children}</PostText>
    </div>
  );
}

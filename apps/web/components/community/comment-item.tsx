"use client";

import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "@/lib/auth";
import type { CommentNode, PostComment } from "@/lib/community";
import { useT } from "@/lib/i18n";
import { Byline } from "./byline";
import { CommentForm } from "./comment-form";
import { DeleteButton } from "./delete-button";
import { VoteButtons } from "./vote-buttons";

/** Үүнээс гүн хариулт цааш дотогшлохгүй (утсанд текст хэт нарийсахаас сэргийлнэ). */
const MAX_INDENT = 4;

export function CommentItem({
  comment,
  postId,
  depth = 0,
  consented,
  onPosted,
  onDeleted,
}: {
  comment: CommentNode;
  postId: string;
  depth?: number;
  consented: boolean | null;
  onPosted: (c: PostComment) => void;
  onDeleted: () => void;
}) {
  const { me, loading } = useAuth();
  const router = useRouter();
  const t = useT();
  const pathname = usePathname();
  const [replying, setReplying] = useState(false);
  return (
    <li data-testid="comment" className={depth === 0 ? "card p-4" : "pt-3"}>
      {comment.deleted ? (
        <p className="text-sm italic text-zinc-500">{t.community.deletedComment}</p>
      ) : (
        <>
          <Byline
            author={comment.author}
            anonymous={comment.anonymous}
            createdAt={comment.createdAt}
            tag={comment.byPostAuthor && t.community.postAuthor}
          />
          <p
            data-testid="comment-body"
            className="mt-1.5 whitespace-pre-line break-words text-[15px] leading-relaxed text-zinc-700"
          >
            {comment.body}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            <VoteButtons path={`/comments/${comment.id}`} score={comment.score} myVote={comment.myVote} />
            <button
              type="button"
              disabled={loading}
              onClick={() => (me ? setReplying((v) => !v) : router.push(`/login?next=${encodeURIComponent(pathname)}`))}
              className="rounded-full px-3 py-2 text-xs font-bold text-zinc-600 transition hover:bg-zinc-100"
            >
              {t.community.reply}
            </button>
            {comment.mine && <DeleteButton path={`/comments/${comment.id}`} onDeleted={onDeleted} />}
          </div>
          {replying && (
            <CommentForm
              postId={postId}
              parentId={comment.id}
              consented={consented}
              onCancel={() => setReplying(false)}
              onPosted={(c) => {
                setReplying(false);
                onPosted(c);
              }}
            />
          )}
        </>
      )}
      {comment.replies.length > 0 && (
        <ul className={depth < MAX_INDENT ? "mt-1 border-l-2 border-zinc-200 pl-3" : "mt-1"}>
          {comment.replies.map((r) => (
            <CommentItem
              key={r.id}
              comment={r}
              postId={postId}
              depth={depth + 1}
              consented={consented}
              onPosted={onPosted}
              onDeleted={onDeleted}
            />
          ))}
        </ul>
      )}
    </li>
  );
}

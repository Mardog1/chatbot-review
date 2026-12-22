import { useEffect, useState } from "react";
import { api } from "./api";
import type { Category } from "./categories";

export type Vote = -1 | 0 | 1;
export type PostSort = "hot" | "new";
export type PostFilter = "praise" | "critique" | "talk";

export interface PostPlace {
  id: string;
  name: string;
  category: Category;
  address?: string | null;
}
export interface Post {
  id: string;
  place: PostPlace | null;
  /** Юу нь болж байсан. */
  good: string;
  /** Юу нь болохгүй байсан. */
  bad: string;
  /** Асуулт, чөлөөт яриа. */
  body: string;
  author: string;
  anonymous: boolean;
  score: number;
  myVote: Vote;
  commentCount: number;
  mine: boolean;
  createdAt: string;
}
export interface PostComment {
  id: string;
  parentId: string | null;
  body: string;
  author: string;
  anonymous: boolean;
  byPostAuthor: boolean;
  score: number;
  myVote: Vote;
  mine: boolean;
  deleted: boolean;
  createdAt: string;
}
export interface CommentNode extends PostComment {
  replies: CommentNode[];
}

/** Хавтгай жагсаалтыг мод болгоно. Нэг түвшинд онооны дарааллаар, тэнцвэл түрүүлж бичсэн нь дээр. */
export function toTree(comments: PostComment[]): CommentNode[] {
  const nodes = new Map(comments.map((c) => [c.id, { ...c, replies: [] as CommentNode[] }]));
  const roots: CommentNode[] = [];
  for (const node of nodes.values()) {
    const parent = node.parentId ? nodes.get(node.parentId) : undefined;
    (parent ? parent.replies : roots).push(node);
  }
  const order = (list: CommentNode[]) => {
    list.sort((a, b) => b.score - a.score || a.createdAt.localeCompare(b.createdAt));
    for (const n of list) order(n.replies);
  };
  order(roots);
  return roots;
}

/** Нийтлэх зөвшөөрлийг анх удаа л асууна. null = хараахан мэдэгдээгүй (асуухгүй, API шалгана). */
export function useConsented(token: string | null): [boolean | null, (v: boolean) => void] {
  const [consented, setConsented] = useState<boolean | null>(null);
  useEffect(() => {
    if (!token) return setConsented(null);
    let stale = false;
    api<{ consented: boolean }>("/me/community", { token })
      .then((r) => !stale && setConsented(r.consented))
      .catch(() => !stale && setConsented(false));
    return () => {
      stale = true;
    };
  }, [token]);
  return [consented, setConsented];
}

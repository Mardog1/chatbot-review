"use client";

import Link from "next/link";
import { useState } from "react";
import { Logo } from "@/app/ui";
import { timeAgo } from "@/lib/categories";
import type { ArchivedChat } from "@/lib/chat-archive";
import { ThemeToggle } from "@/lib/theme";
import { ChatIcon, CommunityIcon, UserIcon } from "./icons";

type ListProps<M> = { list: ArchivedChat<M>[]; onOpen: (id: string) => void; onDelete: (id: string) => void };

/** Хадгалсан chat-уудын жагсаалт (утасны хажуугийн цонх ба компьютерийн зүүн цэсэнд адилхан). */
function HistoryList<M>({ list, onOpen, onDelete }: ListProps<M>) {
  const [confirm, setConfirm] = useState<string | null>(null);
  if (!list.length) return <p className="px-3 py-2 text-sm text-zinc-500">Хадгалсан chat алга.</p>;
  return (
    <ul className="space-y-1" data-testid="chat-history-list">
      {list.map((c) => (
        <li key={c.id} data-testid="chat-history-item" className="group flex items-center gap-1 rounded-xl pr-1 transition hover:bg-zinc-100">
          <button type="button" onClick={() => onOpen(c.id)} className="min-w-0 flex-1 px-3 py-2 text-left">
            <span className="block truncate text-sm font-semibold">{c.title}</span>
            <span className="text-[11px] text-zinc-500">{timeAgo(new Date(c.savedAt).toISOString())}</span>
          </button>
          {confirm === c.id ? (
            <button
              type="button"
              data-testid="chat-history-delete-confirm"
              onClick={() => {
                onDelete(c.id);
                setConfirm(null);
              }}
              className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-bold text-red-600"
            >
              Устгах
            </button>
          ) : (
            <button
              type="button"
              data-testid="chat-history-delete"
              onClick={() => setConfirm(c.id)}
              className="rounded-full px-2 py-1 text-zinc-500 hover:text-red-600"
              aria-label={`${c.title} устгах`}
            >
              ✕
            </button>
          )}
        </li>
      ))}
    </ul>
  );
}

const RETENTION = "Chat зөвхөн энэ төхөөрөмжид хадгалагдаж, сүүлийн мессежээс 24 цагийн дараа устна. Зөвхөн таны зөвшөөрсөн review хадгалагдана.";

/** Утас, жижиг дэлгэц: "Өмнөх chat" хажуугаас гарч ирнэ. */
export function ChatHistoryDrawer<M>({ open, onClose, ...rest }: ListProps<M> & { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] xl:hidden" role="dialog" aria-modal="true" aria-label="Өмнөх chat">
      <button type="button" aria-label="Хаах" onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
      <aside data-testid="chat-history-drawer" className="absolute bottom-0 left-0 top-0 flex w-[82%] max-w-xs flex-col bg-white p-4 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-extrabold">🕘 Өмнөх chat</h2>
          <button type="button" onClick={onClose} className="grid size-10 place-items-center rounded-full text-lg text-zinc-500 hover:text-brand" aria-label="Хаах">
            ×
          </button>
        </div>
        <div className="mt-2 flex-1 overflow-y-auto">
          <HistoryList {...rest} />
        </div>
        <p className="mt-3 rounded-xl bg-zinc-100 p-3 text-xs leading-relaxed text-zinc-600">{RETENTION}</p>
      </aside>
    </div>
  );
}

/** Компьютер (xl+): дизайны дагуу зүүн цэс — лого, "+ Шинэ chat", үндсэн цэс, сүүлийн chat-ууд, хадгалалтын тайлбар. */
export function ChatSidebar<M>({ onNew, canNew, ...rest }: ListProps<M> & { onNew: () => void; canNew: boolean }) {
  const nav = [
    { href: "/chat", label: "Chat", Icon: ChatIcon, active: true },
    { href: "/", label: "Community", Icon: CommunityIcon, active: false },
    { href: "/me", label: "Профайл", Icon: UserIcon, active: false },
  ];
  return (
    <div data-testid="chat-sidebar" className="flex h-full flex-col gap-5 px-4 py-5">
      <div className="flex items-center justify-between">
        <Logo />
        <ThemeToggle />
      </div>
      <button
        type="button"
        data-testid="new-chat-side"
        onClick={onNew}
        disabled={!canNew}
        className="h-11 rounded-xl bg-ink text-sm font-bold text-white transition hover:bg-brand disabled:opacity-40"
      >
        + Шинэ chat
      </button>
      <nav className="flex flex-col gap-1" aria-label="Үндсэн цэс">
        {nav.map(({ href, label, Icon, active }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm transition ${active ? "bg-teal-50 font-bold text-teal-800" : "text-zinc-600 hover:bg-zinc-100"}`}
          >
            <Icon width={18} height={18} />
            {label}
          </Link>
        ))}
      </nav>
      <div className="flex min-h-0 flex-1 flex-col gap-1">
        <h2 className="px-3 text-xs font-bold uppercase tracking-wide text-zinc-500">Сүүлийн chat-ууд</h2>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <HistoryList {...rest} />
        </div>
      </div>
      <p className="rounded-xl bg-zinc-100 p-3 text-xs leading-relaxed text-zinc-600">{RETENTION}</p>
    </div>
  );
}

"use client";

import Link from "next/link";
import { useState } from "react";
import { Logo } from "@/app/ui";
import { useAuth } from "@/lib/auth";
import { timeAgo } from "@/lib/categories";
import type { ArchivedChat } from "@/lib/chat-archive";
import { ThemeToggle } from "@/lib/theme";
import { ChatIcon, CommunityIcon, UserIcon } from "./icons";

type ListProps<M> = { list: ArchivedChat<M>[]; onOpen: (id: string) => void; onDelete: (id: string) => void };

/** Хадгалсан chat-уудын жагсаалт (утасны хажуугийн цонх ба компьютерийн зүүн цэсэнд адилхан). */
function HistoryList<M>({ list, onOpen, onDelete }: ListProps<M>) {
  const [confirm, setConfirm] = useState<string | null>(null);
  if (!list.length) return <p className="px-2.5 py-1.5 text-[13px] text-zinc-500">Хадгалсан chat алга.</p>;
  return (
    <ul className="space-y-1" data-testid="chat-history-list">
      {list.map((c) => (
        <li
          key={c.id}
          data-testid="chat-history-item"
          className="group flex items-center gap-1 rounded-lg pr-1 transition hover:bg-zinc-100"
        >
          <button type="button" onClick={() => onOpen(c.id)} className="min-w-0 flex-1 px-2.5 py-1.5 text-left">
            <span className="block truncate text-[13px]">{c.title}</span>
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

const RETENTION =
  "Chat зөвхөн энэ төхөөрөмжид хадгалагдаж, сүүлийн мессежээс 24 цагийн дараа устна. Зөвхөн таны зөвшөөрсөн review хадгалагдана.";

type SidebarProps<M> = ListProps<M> & { onNew: () => void; canNew: boolean };

/** Утас (md-ээс бага): ☰ товчоор зүүн цэс бүтнээрээ хажуугаас гарч ирнэ (лого, цэс, хадгалсан chat-ууд). */
export function ChatHistoryDrawer<M>({
  open,
  onClose,
  ...rest
}: SidebarProps<M> & { open: boolean; onClose: () => void }) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] md:hidden" role="dialog" aria-modal="true" aria-label="Цэс ба өмнөх chat">
      <button
        type="button"
        aria-label="Хаах"
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm"
      />
      <aside
        data-testid="chat-history-drawer"
        className="app-side animate-fade-up absolute bottom-2 left-2 top-2 w-[82%] max-w-[280px] overflow-hidden rounded-2xl shadow-2xl"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-2 top-3 z-10 grid size-9 place-items-center rounded-full text-lg text-zinc-500 hover:text-brand"
          aria-label="Хаах"
        >
          ×
        </button>
        <SidebarBody
          {...rest}
          onNew={() => {
            onClose();
            rest.onNew();
          }}
          drawer
        />
      </aside>
    </div>
  );
}

/** Tablet, компьютер (md+): жишээ зургийн дагуу зүүн цэс. */
export function ChatSidebar<M>(props: SidebarProps<M>) {
  return <SidebarBody {...props} testId="chat-sidebar" />;
}

function SidebarBody<M>({
  onNew,
  canNew,
  testId,
  drawer,
  ...rest
}: SidebarProps<M> & { testId?: string; drawer?: boolean }) {
  const { me } = useAuth();
  const nav = [
    { href: "/chat", label: "Chat", Icon: ChatIcon, active: true },
    { href: "/", label: "Community", Icon: CommunityIcon, active: false },
    { href: "/me", label: "Профайл", Icon: UserIcon, active: false },
  ];
  return (
    <div data-testid={testId} className="flex h-full flex-col gap-4 p-3">
      <div className="flex items-center justify-between px-2 pt-1">
        <Logo />
        {!drawer && <ThemeToggle />}
      </div>
      <button
        type="button"
        data-testid={drawer ? "new-chat-drawer" : "new-chat-side"}
        onClick={onNew}
        disabled={!canNew}
        className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-ink text-sm font-semibold text-white transition hover:bg-brand disabled:opacity-40"
      >
        <span className="text-base leading-none">+</span> Шинэ chat
      </button>
      <nav className="flex flex-col gap-0.5" aria-label="Үндсэн цэс">
        {nav.map(({ href, label, Icon, active }) => (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition ${active ? "bg-zinc-100 font-semibold text-ink" : "text-zinc-600 hover:bg-zinc-100"}`}
          >
            <Icon width={17} height={17} />
            {label}
          </Link>
        ))}
      </nav>
      <div className="flex min-h-0 flex-1 flex-col gap-1">
        <h2 className="px-2.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-500">Сүүлийн chat-ууд</h2>
        <div className="min-h-0 flex-1 overflow-y-auto">
          <HistoryList {...rest} />
        </div>
      </div>
      <p className="px-2.5 text-[11px] leading-relaxed text-zinc-500">{RETENTION}</p>
      {drawer && (
        <div className="flex items-center justify-between px-2.5">
          <span className="text-[13px] text-zinc-600">Харанхуй горим</span>
          <ThemeToggle />
        </div>
      )}
      {me && (
        <Link
          href="/me"
          className="flex items-center gap-2.5 rounded-xl border border-zinc-200 p-2 transition hover:border-brand/40"
        >
          <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-gradient text-sm font-bold text-white">
            {me.displayName.slice(0, 1).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-[13px] font-semibold">{me.displayName}</span>
            <span className="block truncate text-[11px] text-zinc-500">Профайл, review-ууд</span>
          </span>
          <span className="text-zinc-500">›</span>
        </Link>
      )}
    </div>
  );
}

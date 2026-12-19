"use client";

import { useState } from "react";
import { timeAgo } from "@/lib/categories";
import type { ArchivedChat } from "@/lib/chat-archive";

/** Өмнөх chat-уудын жагсаалт: том дэлгэцэнд зүүн талд байнга, утсанд товчоор нээгддэг хажуугийн цонх. */
export function ChatHistory<M>({
  list,
  open,
  onClose,
  onOpen,
  onDelete,
}: {
  list: ArchivedChat<M>[];
  open: boolean;
  onClose: () => void;
  onOpen: (id: string) => void;
  onDelete: (id: string) => void;
}) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const body = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-sm font-extrabold">🕘 Өмнөх chat</h2>
        <button type="button" onClick={onClose} className="rounded-full px-2 text-lg text-zinc-400 hover:text-brand lg:hidden" aria-label="Хаах">
          ×
        </button>
      </div>
      <p className="mt-1 px-1 text-[11px] text-zinc-400">Зөвхөн энэ төхөөрөмжид, 24 цаг хадгална.</p>
      {list.length === 0 ? (
        <p className="mt-6 px-1 text-sm text-zinc-400">Хадгалсан chat алга.</p>
      ) : (
        <ul className="mt-3 flex-1 space-y-1.5 overflow-y-auto" data-testid="chat-history-list">
          {list.map((c) => (
            <li key={c.id} data-testid="chat-history-item" className="group flex items-center gap-1 rounded-2xl bg-white/70 pr-1 shadow-sm">
              <button type="button" onClick={() => onOpen(c.id)} className="min-w-0 flex-1 px-3 py-2 text-left">
                <span className="block truncate text-sm font-bold">{c.title}</span>
                <span className="text-[11px] text-zinc-400">{timeAgo(new Date(c.savedAt).toISOString())}</span>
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
                  className="rounded-full px-2 py-1 text-zinc-400 hover:text-red-600"
                  aria-label={`${c.title} устгах`}
                >
                  ✕
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
  return (
    <>
      {/* Том дэлгэц: зүүн талд байнга */}
      <aside data-testid="chat-history" className="glass fixed bottom-28 left-4 top-24 z-20 hidden w-64 rounded-3xl border border-white/70 p-3 shadow-xl shadow-teal-900/10 xl:block">
        {body}
      </aside>
      {/* Утас, жижиг дэлгэц: хажуугаас гарч ирнэ */}
      {open && (
        <div className="fixed inset-0 z-[70] xl:hidden" role="dialog" aria-modal="true" aria-label="Өмнөх chat">
          <button type="button" aria-label="Хаах" onClick={onClose} className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <aside data-testid="chat-history-drawer" className="glass absolute bottom-0 left-0 top-0 w-[82%] max-w-xs p-4 shadow-2xl">
            {body}
          </aside>
        </div>
      )}
    </>
  );
}

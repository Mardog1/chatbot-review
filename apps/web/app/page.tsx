"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAuth } from "@/lib/auth";

const categories = ["Хоол", "Кофе", "Шатахуун", "Гоо сайхан", "Кино", "Дэлгүүр"];

export default function Home() {
  const { me, loading, logout } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !me) router.replace("/login");
  }, [loading, me, router]);

  if (loading || !me) return <main className="grid min-h-dvh place-items-center text-zinc-400">Ачаалж байна…</main>;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-6">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span className="grid size-9 place-items-center rounded-xl bg-brand text-lg font-bold text-white">О</span>
          <span className="text-lg font-semibold">Ойрхон</span>
        </div>
        <button
          onClick={async () => {
            await logout();
            router.replace("/login");
          }}
          className="rounded-lg px-3 py-1.5 text-sm text-zinc-600 hover:bg-zinc-100"
        >
          Гарах
        </button>
      </header>

      <h1 className="mt-8 text-2xl font-semibold" data-testid="greeting">
        Сайн уу, {me.displayName}!
      </h1>
      <p className="mt-1 text-zinc-500">Юу хайж байна вэ?</p>

      <div className="mt-6 flex flex-wrap gap-2">
        {categories.map((c) => (
          <span key={c} className="rounded-full border border-zinc-200 bg-white px-4 py-2 text-sm">
            {c}
          </span>
        ))}
      </div>

      <div className="mt-auto rounded-2xl border border-dashed border-zinc-300 bg-white p-4 text-sm text-zinc-500">
        Chat удахгүй нэмэгдэнэ. Энэ бол эхний шат: бүртгэл, нэвтрэлт.
      </div>
    </main>
  );
}

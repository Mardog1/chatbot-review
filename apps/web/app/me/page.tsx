"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { Shell } from "@/components/shell";
import { useAuth } from "@/lib/auth";

export default function MePage() {
  const { me, loading, logout } = useAuth();
  const router = useRouter();
  const leaving = useRef(false);

  useEffect(() => {
    // Гарах үед нэвтрэх хуудас руу биш, нүүр рүү буцна.
    if (!loading && !me && !leaving.current) router.replace("/login?next=/me");
  }, [loading, me, router]);

  return (
    <Shell>
      {me && (
        <div className="mt-6 space-y-4">
          <div className="card flex items-center gap-4 p-5">
            <span className="grid size-16 place-items-center rounded-3xl bg-brand-gradient text-2xl font-extrabold text-white">
              {me.displayName.slice(0, 1).toUpperCase()}
            </span>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-zinc-400">Профайл</p>
              <h1 className="text-xl font-extrabold">{me.displayName}</h1>
            </div>
          </div>
          <div className="card space-y-2 p-5 text-sm text-zinc-600">
            <p className="font-bold text-ink">Нууцлал</p>
            <p>Chat-ын мессеж серверт хадгалагдахгүй. Зөвхөн таны зөвшөөрч нийтэлсэн review хадгалагдана.</p>
          </div>
          <button
            onClick={async () => {
              leaving.current = true;
              await logout();
              router.replace("/");
            }}
            className="w-full rounded-2xl border border-red-100 bg-white py-3.5 font-bold text-red-600 transition hover:bg-red-50"
          >
            Гарах
          </button>
        </div>
      )}
    </Shell>
  );
}

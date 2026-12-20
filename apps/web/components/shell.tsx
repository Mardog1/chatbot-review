"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { Logo } from "@/app/ui";
import { ThemeToggle } from "@/lib/theme";
import { ChatIcon, CommunityIcon, UserIcon } from "./icons";

const NAV = [
  { href: "/", label: "Community", Icon: CommunityIcon },
  { href: "/chat", label: "Chat", Icon: ChatIcon },
  { href: "/me", label: "Профайл", Icon: UserIcon },
];

/**
 * Нийтлэг хүрээ: дээд толгой + доод навигаци (утсанд эрхий хуруугаар хүрэхэд амар).
 * `sidebar` өгвөл (chat) жишээ зургийн дагуу "app" хүрээ: саарал хуудас, tablet/компьютерт (md+) зүүн талд
 * бөөрөнхий цэс, баруун талд үндсэн самбар. Утсанд цэс ☰ товчоор гарна (хуудас өөрөө зурна);
 * дээд толгой ба доод навигаци энэ үед харагдахгүй (цэс дотор байгаа).
 */
export function Shell({ children, header = true, sidebar }: { children: React.ReactNode; header?: boolean; sidebar?: React.ReactNode }) {
  const path = usePathname();
  const { me, loading } = useAuth();
  if (sidebar) {
    return (
      <div className="app-bg min-h-dvh md:pl-[264px]">
        <aside className="app-side fixed bottom-3 left-3 top-3 z-30 hidden w-[240px] overflow-hidden rounded-2xl md:block">{sidebar}</aside>
        <div className="px-3 md:pl-0">{children}</div>
      </div>
    );
  }
  return (
    <div className="bg-mesh min-h-dvh">
      {header && (
        <header className="glass sticky top-0 z-20 border-b border-white/60">
          <div className="mx-auto flex max-w-2xl items-center justify-between px-4 py-3">
            <Logo />
            <div className="flex items-center gap-2">
            <ThemeToggle />
            {!loading && !me && (
              <Link href="/login" className="rounded-full bg-ink px-4 py-2 text-sm font-bold text-white transition hover:bg-brand">
                Нэвтрэх
              </Link>
            )}
            {me && (
              <Link href="/me" className="grid size-10 place-items-center rounded-full bg-brand-gradient font-bold text-white" aria-label="Профайл">
                {me.displayName.slice(0, 1).toUpperCase()}
              </Link>
            )}
            </div>
          </div>
        </header>
      )}
      <div className="mx-auto max-w-2xl px-4 pb-28">{children}</div>
      <nav className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(env(safe-area-inset-bottom),0.75rem)]">
        <div className="glass mx-auto flex max-w-sm items-center justify-around rounded-3xl border border-white/70 p-1.5 shadow-xl shadow-teal-900/10">
          {NAV.map(({ href, label, Icon }) => {
            const active = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-1 flex-col items-center gap-0.5 rounded-2xl py-2 text-[11px] font-bold transition ${
                  active ? "bg-brand-gradient text-white shadow-md shadow-teal-700/30" : "text-zinc-500 hover:text-brand"
                }`}
              >
                <Icon width={20} height={20} />
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

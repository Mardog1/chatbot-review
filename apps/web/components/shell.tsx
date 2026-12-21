"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo } from "@/app/ui";
import { useAuth } from "@/lib/auth";
import { ThemeToggle } from "@/lib/theme";
import { ChatIcon, CommunityIcon, UserIcon } from "./icons";

const NAV = [
  { href: "/", label: "Community", Icon: CommunityIcon },
  { href: "/chat", label: "Chat", Icon: ChatIcon },
  { href: "/me", label: "Профайл", Icon: UserIcon },
];

/**
 * Нийтлэг хүрээ.
 * `sidebar` өгвөл (chat) жишээ зургийн дагуу "app" хүрээ: саарал хуудас, tablet/компьютерт (md+) зүүн талд
 * бөөрөнхий цэс, баруун талд үндсэн самбар. Утсанд цэс ☰ товчоор гарна (хуудас өөрөө зурна);
 * дээд толгой ба доод навигаци энэ үед харагдахгүй (цэс дотор байгаа).
 */
export function Shell({
  children,
  sidebar,
}: {
  children: React.ReactNode;
  header?: boolean;
  sidebar?: React.ReactNode;
}) {
  const path = usePathname();
  const { me, loading } = useAuth();
  if (sidebar) {
    return (
      <div className="app-bg min-h-dvh md:pl-[264px]">
        <aside className="app-side fixed bottom-3 left-3 top-3 z-30 hidden w-[240px] overflow-hidden rounded-2xl md:block">
          {sidebar}
        </aside>
        <div className="px-3 md:pl-0">{children}</div>
      </div>
    );
  }
  // Бусад хуудас (Community, газар, профайл, бараа): chat-тай ижил "app" хүрээ (decision 0016).
  // md+: зүүн цэс + бөөрөнхий самбар. Утсанд: дээд мөр (лого, горим, профайл) + доод навигаци.
  return (
    <div className="app-bg min-h-dvh md:pl-[264px]">
      <header className="app-bg sticky top-0 z-20 md:hidden">
        <div className="flex items-center justify-between px-4 py-2.5">
          <Logo />
          <div className="flex items-center gap-2">
            <ThemeToggle />
            {!loading && !me && (
              <Link
                href="/login"
                className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white transition hover:bg-brand"
              >
                Нэвтрэх
              </Link>
            )}
            {me && (
              <Link
                href="/me"
                className="grid size-10 place-items-center rounded-full bg-brand-gradient font-bold text-white"
                aria-label="Профайл"
              >
                {me.displayName.slice(0, 1).toUpperCase()}
              </Link>
            )}
          </div>
        </div>
      </header>
      <div className="px-3 pb-28 md:py-3 md:pl-0 md:pr-3">
        <main className="app-panel min-h-[calc(100dvh-4rem)] rounded-2xl px-4 pb-6 pt-1 md:min-h-[calc(100dvh-1.5rem)] md:px-8">
          <div className="mx-auto max-w-2xl">{children}</div>
        </main>
      </div>
      <aside className="app-side fixed bottom-3 left-3 top-3 z-30 hidden w-[240px] overflow-hidden rounded-2xl md:block">
        <AppSidebar path={path} />
      </aside>
      <nav className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] md:hidden">
        <div className="app-card mx-auto flex max-w-sm items-center justify-around p-1.5 shadow-xl shadow-teal-900/10">
          {NAV.map(({ href, label, Icon }) => {
            const active = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex flex-1 flex-col items-center gap-0.5 rounded-xl py-2 text-[11px] font-semibold transition ${
                  active ? "bg-ink text-white" : "text-zinc-500 hover:text-brand"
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

/** md+ зүүн цэс (chat-аас бусад хуудас): лого, Chat-аар асуух, цэс, профайл карт эсвэл нэвтрэх. */
function AppSidebar({ path }: { path: string }) {
  const { me, loading } = useAuth();
  return (
    <div data-testid="app-sidebar" className="flex h-full flex-col gap-4 p-3">
      <div className="flex items-center justify-between px-2 pt-1">
        <Logo />
        <ThemeToggle />
      </div>
      <Link
        href="/chat"
        className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-ink text-sm font-semibold text-white transition hover:bg-brand"
      >
        <ChatIcon width={16} height={16} /> Chat-аар асуух
      </Link>
      <nav className="flex flex-col gap-0.5" aria-label="Үндсэн цэс">
        {NAV.map(({ href, label, Icon }) => {
          const active = href === "/" ? path === "/" : path.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition ${active ? "bg-zinc-100 font-semibold text-ink" : "text-zinc-600 hover:bg-zinc-100"}`}
            >
              <Icon width={17} height={17} />
              {label}
            </Link>
          );
        })}
      </nav>
      <div className="flex-1" />
      {!loading && !me && (
        <div className="grid gap-2">
          <Link
            href="/login"
            className="rounded-xl border border-zinc-200 py-2 text-center text-sm font-semibold transition hover:border-brand/40"
          >
            Нэвтрэх
          </Link>
          <Link
            href="/register"
            className="rounded-xl bg-[#5eead4] py-2 text-center text-sm font-semibold text-[#053b35] transition hover:brightness-105"
          >
            Бүртгүүлэх
          </Link>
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

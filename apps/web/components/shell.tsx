"use client";

import Link from "next/link";
import { Logo } from "@/app/ui";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { ThemeToggle } from "@/lib/theme";
import { ChatIcon } from "./icons";
import { LanguageSelect } from "./language-select";
import { BottomNav, ProfileCard, SideNav } from "./nav";

/**
 * Нийтлэг хүрээ.
 * `sidebar` өгвөл (chat) жишээ зургийн дагуу "app" хүрээ: саарал хуудас, tablet/компьютерт (md+) зүүн талд
 * бөөрөнхий цэс, баруун талд үндсэн самбар. Утсанд цэс ☰ товчоор гарна (хуудас өөрөө зурна);
 * дээд толгой ба доод навигаци энэ үед харагдахгүй (цэс дотор байгаа).
 */
export function Shell({ children, sidebar }: { children: React.ReactNode; sidebar?: React.ReactNode }) {
  const { me, loading } = useAuth();
  const t = useT();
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
  // Бусад хуудас (Home, Community, газар, профайл, бараа): chat-тай ижил "app" хүрээ (decision 0016).
  // md+: зүүн цэс + бөөрөнхий самбар. Утсанд: дээд мөр (лого, горим, профайл) + доод навигаци.
  return (
    <div className="app-bg min-h-dvh md:pl-[264px]">
      <header className="app-bg sticky top-0 z-20 md:hidden">
        <div className="flex items-center justify-between px-4 py-2.5">
          <Logo />
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Нэвтрэх товчтой үед жижиг утсанд зайгүй тул хэлний код нуугдаж, зөвхөн дэлхийн дүрс үлдэнэ. */}
            <LanguageSelect compact iconOnlySmall={!me} />
            <ThemeToggle />
            {!loading && !me && (
              <Link
                href="/login"
                className="whitespace-nowrap rounded-full bg-ink px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-brand"
              >
                {t.nav.login}
              </Link>
            )}
            {me && (
              <Link
                href="/me"
                className="grid size-10 place-items-center rounded-full bg-brand-gradient font-bold text-white"
                aria-label={t.nav.profile}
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
        <AppSidebar />
      </aside>
      <BottomNav />
    </div>
  );
}

/** md+ зүүн цэс (chat-аас бусад хуудас): лого, Chat-аар асуух, цэс, профайл карт эсвэл нэвтрэх. */
function AppSidebar() {
  const { me, loading } = useAuth();
  const t = useT();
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
        <ChatIcon width={16} height={16} /> {t.nav.askChat}
      </Link>
      <SideNav />
      <div className="flex-1" />
      {!loading && !me && (
        <div className="grid gap-2">
          <Link
            href="/login"
            className="rounded-xl border border-zinc-200 py-2 text-center text-sm font-semibold transition hover:border-brand/40"
          >
            {t.nav.login}
          </Link>
          <Link
            href="/register"
            className="rounded-xl bg-[#5eead4] py-2 text-center text-sm font-semibold text-[#053b35] transition hover:brightness-105"
          >
            {t.nav.register}
          </Link>
        </div>
      )}
      <LanguageSelect />
      <ProfileCard />
    </div>
  );
}

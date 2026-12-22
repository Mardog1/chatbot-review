"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { useT } from "@/lib/i18n";
import { ChatIcon, CommunityIcon, HomeIcon, UserIcon } from "./icons";

// `label`: `t.nav`-ын түлхүүр.
// Үндсэн цэс, профайл карт: бүх хуудасны хүрээ (shell.tsx) ба chat-ын зүүн цэс (chat-history.tsx) хоёул эндээс авна.

const HOME = { href: "/", label: "home", Icon: HomeIcon } as const;
const COMMUNITY = { href: "/community", label: "community", Icon: CommunityIcon } as const;
const CHAT = { href: "/chat", label: "chat", Icon: ChatIcon } as const;
const PROFILE = { href: "/me", label: "profile", Icon: UserIcon } as const;

const isActive = (href: string, path: string) => (href === "/" ? path === "/" : path.startsWith(href));

/** Зүүн цэсний холбоосууд. `chatFirst`: chat хуудсанд Chat хамгийн дээр. */
export function SideNav({ chatFirst }: { chatFirst?: boolean }) {
  const path = usePathname();
  const t = useT();
  const items = chatFirst ? [CHAT, HOME, COMMUNITY, PROFILE] : [HOME, CHAT, COMMUNITY, PROFILE];
  return (
    <nav className="flex flex-col gap-0.5" aria-label={t.nav.main}>
      {items.map(({ href, label, Icon }) => {
        const active = isActive(href, path);
        return (
          <Link
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition ${active ? "bg-zinc-100 font-semibold text-ink" : "text-zinc-600 hover:bg-zinc-100"}`}
          >
            <Icon width={17} height={17} />
            {t.nav[label]}
          </Link>
        );
      })}
    </nav>
  );
}

/** Утасны доод навигаци. */
export function BottomNav() {
  const path = usePathname();
  const t = useT();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(env(safe-area-inset-bottom),0.75rem)] md:hidden">
      <div className="app-card mx-auto flex max-w-sm items-center justify-around p-1.5 shadow-xl shadow-teal-900/10">
        {[HOME, CHAT, COMMUNITY, PROFILE].map(({ href, label, Icon }) => {
          const active = isActive(href, path);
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
              {t.nav[label]}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

/** Зүүн цэсний доод талын профайл карт (нэвтэрсэн үед). */
export function ProfileCard() {
  const { me } = useAuth();
  const t = useT();
  if (!me) return null;
  return (
    <Link
      href="/me"
      className="flex items-center gap-2.5 rounded-xl border border-zinc-200 p-2 transition hover:border-brand/40"
    >
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-brand-gradient text-sm font-bold text-white">
        {me.displayName.slice(0, 1).toUpperCase()}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-semibold">{me.displayName}</span>
        <span className="block truncate text-[11px] text-zinc-500">{t.nav.profileSub}</span>
      </span>
      <span className="text-zinc-500">›</span>
    </Link>
  );
}

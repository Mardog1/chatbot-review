"use client";

import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n";

// Харанхуй горим: хэрэглэгч сонгосон бол localStorage "theme" (light|dark), эс бөгөөс системийн тохиргоо.
// <html class="dark">-ийг layout.tsx-ийн THEME_SCRIPT хуудас зурагдахаас өмнө тавина (цагаан анивчихгүй).

export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem("theme");var d=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;if(d)document.documentElement.classList.add("dark")}catch(e){}})();`;

export function ThemeToggle() {
  const t = useT();
  const [dark, setDark] = useState<boolean | null>(null);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  if (dark === null) return <span className="size-10" />;
  return (
    <button
      type="button"
      data-testid="theme-toggle"
      aria-label={dark ? t.common.lightMode : t.common.darkMode}
      aria-pressed={dark}
      onClick={() => {
        const next = !dark;
        document.documentElement.classList.toggle("dark", next);
        try {
          localStorage.setItem("theme", next ? "dark" : "light");
        } catch {}
        setDark(next);
      }}
      className="grid size-10 place-items-center rounded-full bg-white/80 text-lg shadow-sm transition hover:scale-105"
    >
      {dark ? "☀️" : "🌙"}
    </button>
  );
}

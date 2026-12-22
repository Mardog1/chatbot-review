"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { DICTIONARIES } from "./dictionaries";
import { LANG_COOKIE, LANG_META, type Lang } from "./langs";
import type { Messages } from "./mn";

export type { Lang, Messages };

const ONE_YEAR_S = 365 * 24 * 60 * 60;
const Ctx = createContext<{ lang: Lang; t: Messages; setLang: (lang: Lang) => void } | null>(null);

/** Интерфэйсийн хэл. `initial`-ийг сервер cookie/browser-ийн хэлээс тогтооно (layout.tsx): буруу хэл анивчихгүй. */
export function LangProvider({ initial, children }: { initial: Lang; children: React.ReactNode }) {
  const [lang, setState] = useState(initial);
  const router = useRouter();
  const setLang = useCallback(
    (next: Lang) => {
      // biome-ignore lint/suspicious/noDocumentCookie: Cookie Store API-г Safari, Firefox-ийн хуучин хувилбар дэмждэггүй
      document.cookie = `${LANG_COOKIE}=${next}; Path=/; Max-Age=${ONE_YEAR_S}; SameSite=Lax`;
      document.documentElement.lang = next;
      setState(next);
      router.refresh(); // <title> серверээс шинэ хэлээр ирнэ
    },
    [router],
  );
  const value = useMemo(() => ({ lang, t: DICTIONARIES[lang], setLang }), [lang, setLang]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useLang() {
  const v = useContext(Ctx);
  if (!v) throw new Error("LangProvider алга");
  return { ...v, locale: LANG_META[v.lang].locale };
}

/** Одоогийн хэлний текстүүд. */
export const useT = (): Messages => useLang().t;

import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
// Фонтыг npm-ээс self-host хийнэ: build үед Google Fonts руу хандахгүй, хэрэглэгчийн IP гуравдагч этгээдэд очихгүй.
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./globals.css";
import { ErrorReporter } from "@/components/error-reporter";
import { AuthProvider } from "@/lib/auth";
import { LangProvider } from "@/lib/i18n";
import { DICTIONARIES } from "@/lib/i18n/dictionaries";
import { initialLang, LANG_COOKIE } from "@/lib/i18n/langs";
import { LocationProvider } from "@/lib/location";
import { THEME_SCRIPT } from "@/lib/theme";

/** Хэрэглэгчийн хэл: cookie, эс бөгөөс browser-ийн хэл (decision 0023). */
async function requestLang() {
  const [cookieStore, headerStore] = await Promise.all([cookies(), headers()]);
  return initialLang(cookieStore.get(LANG_COOKIE)?.value, headerStore.get("accept-language"));
}

export async function generateMetadata(): Promise<Metadata> {
  const { title, description } = DICTIONARIES[await requestLang()].meta;
  return { title, description };
}

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0f766e" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const lang = await requestLang();
  return (
    <html lang={lang} suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: өөрсдийн тогтмол скрипт; хуудас зурагдахаас өмнө горимыг тавина (гэрэлтэж анивчихгүй) */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <ErrorReporter />
        <LangProvider initial={lang}>
          <AuthProvider>
            <LocationProvider>{children}</LocationProvider>
          </AuthProvider>
        </LangProvider>
      </body>
    </html>
  );
}

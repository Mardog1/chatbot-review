import type { Metadata, Viewport } from "next";
// Фонтыг npm-ээс self-host хийнэ: build үед Google Fonts руу хандахгүй, хэрэглэгчийн IP гуравдагч этгээдэд очихгүй.
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./globals.css";
import { ErrorReporter } from "@/components/error-reporter";
import { AuthProvider } from "@/lib/auth";
import { LocationProvider } from "@/lib/location";
import { THEME_SCRIPT } from "@/lib/theme";

export const metadata: Metadata = {
  title: "Ойрхон: газар, review, chat",
  description: "Ойрхон газар, бараа, бодит review-г chat-аар",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0f766e" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mn" suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: өөрсдийн тогтмол скрипт; хуудас зурагдахаас өмнө горимыг тавина (гэрэлтэж анивчихгүй) */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <ErrorReporter />
        <AuthProvider>
          <LocationProvider>{children}</LocationProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

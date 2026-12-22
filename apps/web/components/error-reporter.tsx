"use client";

import { useEffect } from "react";

/** Нэг хуудас нээлтэд илгээх дээд тоо: давтагдсан алдаа серверийг дүүргэхгүй. */
const MAX_REPORTS = 5;

/** Browser дээр баригдаагүй алдааг сервер рүү мэдэгдэнэ. Хэрэглэгчийн id, бичсэн текст, байршил явуулахгүй. */
export function ErrorReporter() {
  useEffect(() => {
    let sent = 0;
    const report = (value: unknown) => {
      // Error биш утга (хүсэлтийн тасралт г.м.) шалтгаан олоход тусалдаггүй.
      if (!(value instanceof Error) || value.name === "AbortError" || sent >= MAX_REPORTS) return;
      sent++;
      const body = JSON.stringify({
        type: value.name.slice(0, 80),
        message: value.message.slice(0, 300),
        page: location.pathname.slice(0, 200),
        stack: value.stack?.slice(0, 2000),
      });
      fetch("/api/client-errors", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body,
        keepalive: true,
      }).catch(() => {});
    };
    const onError = (e: ErrorEvent) => report(e.error);
    const onRejection = (e: PromiseRejectionEvent) => report(e.reason);
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);
  return null;
}

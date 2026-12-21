"use client";

import type { PlaceStatus } from "@/lib/types";

/** Газар ажиллаж байгаа эсэх (decision 0021): анхааруулга ба "Хаагдсан уу?" мэдэгдэл. */
const LABEL: Record<PlaceStatus, string | null> = {
  open: null,
  unverified: "Мэдээлэл баталгаажаагүй. Очихоосоо өмнө утсаар лавлаарай.",
  likely_closed: "Хэрэглэгчид эсвэл эх сурвалж хаагдсан байж магадгүй гэж мэдэгдсэн.",
  closed: "Энэ газар хаагдсан гэж бүртгэгдсэн.",
};

export function PlaceStatusBanner({ status }: { status?: PlaceStatus }) {
  const text = status ? LABEL[status] : null;
  if (!text) return null;
  const strong = status === "closed" || status === "likely_closed";
  return (
    <p
      data-testid="place-status"
      data-status={status}
      className={`mx-5 mb-4 rounded-xl px-4 py-3 text-sm font-semibold ${strong ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}
    >
      {strong ? "⛔ " : "⚠️ "}
      {text}
    </p>
  );
}

export function PlaceReport({
  myReport,
  busy,
  onReport,
}: {
  myReport: "closed" | "open" | null;
  busy: boolean;
  onReport: (kind: "closed" | "open") => void;
}) {
  const btn = (kind: "closed" | "open", label: string) => (
    <button
      type="button"
      data-testid={`report-${kind}`}
      aria-pressed={myReport === kind}
      disabled={busy}
      onClick={() => onReport(kind)}
      className={`rounded-xl border px-3 py-2 text-xs font-bold transition disabled:opacity-50 ${myReport === kind ? "border-brand bg-teal-50 text-brand" : "border-zinc-200 bg-white text-zinc-600 hover:text-brand"}`}
    >
      {label}
    </button>
  );
  return (
    <div className="flex flex-wrap items-center gap-2 px-5 pb-5 text-xs text-zinc-500">
      <span>Энэ газар одоо ажиллаж байна уу?</span>
      {btn("open", "Ажиллаж байна")}
      {btn("closed", "Хаагдсан")}
      {myReport && <span data-testid="report-thanks">Баярлалаа, бүртгэлээ.</span>}
    </div>
  );
}

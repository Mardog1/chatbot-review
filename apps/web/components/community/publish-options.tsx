"use client";

import { useT } from "@/lib/i18n";

/** Нэргүй сонголт ба (анх удаа) нийтлэх зөвшөөрөл: пост, сэтгэгдэл хоёуланд ижил. */
export function PublishOptions({
  anonymous,
  onAnonymous,
  askConsent,
  consent,
  onConsent,
}: {
  anonymous: boolean;
  onAnonymous: (v: boolean) => void;
  askConsent: boolean;
  consent: boolean;
  onConsent: (v: boolean) => void;
}) {
  const t = useT();
  return (
    <div className="space-y-2">
      <Check checked={anonymous} onChange={onAnonymous}>
        {t.community.anonymous}
      </Check>
      {askConsent && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-amber-900">
          <p className="mb-1.5 text-sm">
            {t.community.stored[0]}
            <b>{t.community.stored[1]}</b>
            {t.community.stored[2]}
            <b>{t.community.stored[3]}</b>
            {t.community.stored[4]}
          </p>
          <Check checked={consent} onChange={onConsent}>
            {t.review.consent}
          </Check>
        </div>
      )}
    </div>
  );
}

function Check({
  checked,
  onChange,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="flex w-fit cursor-pointer items-center gap-2 py-1 text-sm font-semibold">
      <input
        type="checkbox"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="size-4 accent-teal-700"
      />
      {children}
    </label>
  );
}

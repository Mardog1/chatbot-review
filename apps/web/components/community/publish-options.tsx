"use client";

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
  return (
    <div className="space-y-2">
      <Check checked={anonymous} onChange={onAnonymous}>
        Нэргүйгээр бичих
      </Check>
      {askConsent && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-amber-900">
          <p className="mb-1.5 text-sm">
            Community-д бичсэн зүйл тань манай санд <b>хадгалагдаж</b>, нэвтрээгүй хүнд ч <b>харагдана</b>. Хүссэн үедээ
            устгаж болно.
          </p>
          <Check checked={consent} onChange={onConsent}>
            Ойлголоо, зөвшөөрч байна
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

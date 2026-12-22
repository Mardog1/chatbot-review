import { useLang } from "@/lib/i18n";
import { isLang, LANG_META, LANGS } from "@/lib/i18n/langs";
import { GlobeIcon } from "./icons";

/**
 * Хэл сонгогч. Хэлүүд өөрсдийнхөө нэрээр бичигдэнэ: буруу хэл дээр орсон хүн ч өөрийнхөө хэлийг олно.
 * Native <select>: утасны өөрийнх нь сонголтын цонх нээгдэж, гарнаас ажиллана.
 * `compact`: утасны толгойд зөвхөн код ("MN").
 */
export function LanguageSelect({
  compact,
  iconOnlySmall,
  testId = "language-select",
}: {
  compact?: boolean;
  /** 400px-ээс нарийн дэлгэцэд зөвхөн дүрс. */
  iconOnlySmall?: boolean;
  testId?: string;
}) {
  const { lang, t, setLang } = useLang();
  return (
    <label
      className={
        compact
          ? "relative flex h-10 cursor-pointer items-center gap-1 rounded-full bg-white/80 px-2.5 text-xs font-bold shadow-sm focus-within:ring-2 focus-within:ring-brand"
          : "relative flex h-10 cursor-pointer items-center gap-2 rounded-xl border border-zinc-200 px-2.5 text-[13px] transition focus-within:ring-2 focus-within:ring-brand hover:border-brand/40"
      }
    >
      <GlobeIcon width={17} height={17} className="shrink-0 text-zinc-500" />
      <span aria-hidden="true" className={compact ? (iconOnlySmall ? "max-[399px]:hidden" : "") : "flex-1 truncate"}>
        {compact ? LANG_META[lang].code : LANG_META[lang].native}
      </span>
      {!compact && (
        <span aria-hidden="true" className="text-zinc-500">
          ▾
        </span>
      )}
      <select
        data-testid={testId}
        aria-label={lang === "en" ? t.common.language : `${t.common.language} / Language`}
        value={lang}
        onChange={(e) => {
          if (isLang(e.target.value)) setLang(e.target.value);
        }}
        className="absolute inset-0 size-full cursor-pointer appearance-none text-base opacity-0"
      >
        {LANGS.map((id) => (
          <option key={id} value={id} lang={id} style={{ color: "#0b1f1d", background: "#ffffff" }}>
            {LANG_META[id].native}
          </option>
        ))}
      </select>
    </label>
  );
}

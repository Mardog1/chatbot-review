import { useEffect, useState } from "react";
import { SendIcon } from "@/components/icons";
import { OPEN_PICKER } from "@/components/location-chip";
import { useT } from "@/lib/i18n";
import { useLocation } from "@/lib/location";
import { chipCall, chipText, placeholder } from "@/lib/suggest";

const ROTATE_MS = 6000;

/** Жишээг солих тоолуур: 6 секунд тутам нэмэгдэнэ ("хөдөлгөөн багасгах" тохиргоотой эсвэл `paused` үед зогсоно). */
export function useRotation(paused: boolean): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (paused || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    const timer = setInterval(() => setTick((n) => n + 1), ROTATE_MS);
    return () => clearInterval(timer);
  }, [paused]);
  return tick;
}

const TOOL_BUTTON = "rounded-lg px-2 py-1 text-xs text-zinc-500 transition hover:bg-zinc-100 hover:text-brand";

/** Бичих талбар, түүний дээрх саналууд. */
export function Composer(props: {
  input: string;
  chips: string[];
  tick: number;
  busy: boolean;
  onInput: (v: string) => void;
  onFocusChange: (focused: boolean) => void;
  onSend: (text: string) => void;
}) {
  const { input, chips, tick, busy, onInput, onFocusChange, onSend } = props;
  const { locate } = useLocation();
  const t = useT();
  const pickChip = (chip: string) => {
    const phone = chipCall(chip);
    if (phone) window.location.href = `tel:${phone}`;
    else onSend(chipText(chip));
  };
  return (
    <>
      {chips.length > 0 && !busy && (
        <div data-testid="chat-suggestions" className="no-scrollbar app-panel mb-2 flex gap-2 overflow-x-auto py-1">
          {chips.map((c) => (
            <button
              key={c}
              type="button"
              data-testid="suggestion"
              onClick={() => pickChip(c)}
              className="app-card shrink-0 rounded-full px-3 py-1.5 text-xs font-medium text-zinc-700 transition hover:text-brand"
            >
              {c}
            </button>
          ))}
        </div>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSend(input);
        }}
        className="app-card flex flex-col gap-1 p-2 shadow-[0_8px_28px_-16px_rgba(11,31,29,0.25)]"
      >
        <input
          value={input}
          onChange={(e) => onInput(e.target.value)}
          maxLength={500}
          placeholder={placeholder(tick, t)}
          onFocus={() => onFocusChange(true)}
          onBlur={() => onFocusChange(false)}
          aria-label={t.chat.message}
          data-testid="chat-input"
          className="min-w-0 bg-transparent px-2 py-2 text-[15px] outline-none placeholder:text-zinc-400"
        />
        <div className="flex items-center gap-1 px-1">
          <button type="button" onClick={() => locate()} className={TOOL_BUTTON} title={t.chat.locationTitle}>
            {t.chat.location}
          </button>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(OPEN_PICKER))}
            className={TOOL_BUTTON}
            title={t.chat.mapTitle}
          >
            {t.chat.map}
          </button>
          <span className="flex-1" />
          <button
            type="submit"
            disabled={busy || !input.trim()}
            aria-label={t.chat.send}
            className="grid size-9 place-items-center rounded-xl bg-ink text-white transition hover:bg-brand disabled:opacity-30"
          >
            <SendIcon width={18} height={18} />
          </button>
        </div>
      </form>
    </>
  );
}

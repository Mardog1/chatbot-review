/** Хуудасны дээд tab-ууд (Home, Community, Профайл). */
export function Tabs<T extends string>({
  items,
  value,
  onChange,
}: {
  items: [T, string][];
  value: T;
  onChange: (id: T) => void;
}) {
  return (
    <div className="flex gap-1 rounded-2xl bg-white/70 p-1 shadow-sm" role="tablist">
      {items.map(([id, label]) => (
        <button
          key={id}
          type="button"
          role="tab"
          aria-selected={value === id}
          onClick={() => onChange(id)}
          className={`flex-1 rounded-xl py-2.5 text-sm font-bold transition ${value === id ? "bg-ink text-white shadow" : "text-zinc-500 hover:text-ink"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

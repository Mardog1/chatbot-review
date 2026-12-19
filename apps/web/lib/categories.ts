export type Category = "food" | "cafe" | "fuel" | "beauty" | "cinema" | "shop" | "pharmacy";

export const CATEGORIES: { id: Category; label: string; emoji: string; tint: string }[] = [
  { id: "food", label: "Хоол", emoji: "🍜", tint: "from-orange-100 to-amber-50 text-orange-900" },
  { id: "cafe", label: "Кофе", emoji: "☕", tint: "from-amber-100 to-yellow-50 text-amber-900" },
  { id: "fuel", label: "Шатахуун", emoji: "⛽", tint: "from-sky-100 to-cyan-50 text-sky-900" },
  { id: "beauty", label: "Гоо сайхан", emoji: "💄", tint: "from-pink-100 to-rose-50 text-pink-900" },
  { id: "cinema", label: "Кино", emoji: "🎬", tint: "from-violet-100 to-purple-50 text-violet-900" },
  { id: "shop", label: "Дэлгүүр", emoji: "🛒", tint: "from-emerald-100 to-teal-50 text-emerald-900" },
  { id: "pharmacy", label: "Эмийн сан", emoji: "💊", tint: "from-lime-100 to-green-50 text-lime-900" },
];

export const categoryMeta = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0]!;

export function formatDistance(m: number | null | undefined): string | null {
  if (m == null) return null;
  return m < 1000 ? `${Math.round(m / 10) * 10} м` : `${(m / 1000).toFixed(1)} км`;
}

export function timeAgo(iso: string): string {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "дөнгөж сая";
  if (s < 3600) return `${Math.floor(s / 60)} мин өмнө`;
  if (s < 86400) return `${Math.floor(s / 3600)} цагийн өмнө`;
  return `${Math.floor(s / 86400)} өдрийн өмнө`;
}

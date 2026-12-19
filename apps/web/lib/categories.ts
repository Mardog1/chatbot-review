export type Category = "food" | "cafe" | "fuel" | "beauty" | "cinema" | "shop" | "pharmacy" | "gym" | "bar" | "health" | "auto" | "bank" | "service" | "game" | "karaoke";

export const CATEGORIES: { id: Category; label: string; emoji: string; tint: string }[] = [
  { id: "food", label: "Хоол", emoji: "🍜", tint: "from-orange-100 to-amber-50 text-orange-900" },
  { id: "cafe", label: "Кофе", emoji: "☕", tint: "from-amber-100 to-yellow-50 text-amber-900" },
  { id: "fuel", label: "Шатахуун", emoji: "⛽", tint: "from-sky-100 to-cyan-50 text-sky-900" },
  { id: "beauty", label: "Гоо сайхан", emoji: "💄", tint: "from-pink-100 to-rose-50 text-pink-900" },
  { id: "cinema", label: "Кино", emoji: "🎬", tint: "from-violet-100 to-purple-50 text-violet-900" },
  { id: "shop", label: "Дэлгүүр", emoji: "🛒", tint: "from-emerald-100 to-teal-50 text-emerald-900" },
  { id: "pharmacy", label: "Эмийн сан", emoji: "💊", tint: "from-lime-100 to-green-50 text-lime-900" },
  { id: "gym", label: "Фитнесс", emoji: "🏋️", tint: "from-red-100 to-orange-50 text-red-900" },
  { id: "bar", label: "Баар", emoji: "🍺", tint: "from-yellow-100 to-amber-50 text-yellow-900" },
  { id: "health", label: "Эмнэлэг", emoji: "🏥", tint: "from-rose-100 to-red-50 text-rose-900" },
  { id: "auto", label: "Авто", emoji: "🚗", tint: "from-slate-200 to-zinc-50 text-slate-900" },
  { id: "bank", label: "Банк", emoji: "🏦", tint: "from-blue-100 to-indigo-50 text-blue-900" },
  { id: "service", label: "Үйлчилгээ", emoji: "🧺", tint: "from-teal-100 to-cyan-50 text-teal-900" },
  { id: "game", label: "PC тоглоом", emoji: "🎮", tint: "from-fuchsia-100 to-pink-50 text-fuchsia-900" },
  { id: "karaoke", label: "Караоке", emoji: "🎤", tint: "from-purple-100 to-fuchsia-50 text-purple-900" },
];

/** Нүүр хуудсанд шууд харагдах гол ангиллууд; бусад нь "Бусад" дотор. */
export const PRIMARY_CATEGORIES: Category[] = ["food", "cafe", "fuel", "shop", "pharmacy", "beauty", "cinema"];

export const categoryMeta = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0]!;

export type ProductCategory = "cosmetics" | "skincare" | "haircare" | "perfume" | "household" | "electronics" | "food" | "other";

export const PRODUCT_CATEGORIES: { id: ProductCategory; label: string; emoji: string; tint: string }[] = [
  { id: "skincare", label: "Арьс арчилгаа", emoji: "🧴", tint: "from-rose-100 to-pink-50 text-rose-900" },
  { id: "cosmetics", label: "Гоо сайхан", emoji: "💄", tint: "from-pink-100 to-fuchsia-50 text-pink-900" },
  { id: "haircare", label: "Үс арчилгаа", emoji: "💇", tint: "from-amber-100 to-orange-50 text-amber-900" },
  { id: "perfume", label: "Үнэртэн", emoji: "🌸", tint: "from-violet-100 to-purple-50 text-violet-900" },
  { id: "household", label: "Гэр ахуй", emoji: "🧼", tint: "from-sky-100 to-cyan-50 text-sky-900" },
  { id: "electronics", label: "Электрон", emoji: "📱", tint: "from-slate-100 to-zinc-50 text-slate-900" },
  { id: "food", label: "Хүнс", emoji: "🥛", tint: "from-lime-100 to-green-50 text-lime-900" },
  { id: "other", label: "Бусад", emoji: "📦", tint: "from-zinc-100 to-stone-50 text-zinc-900" },
];

export const productMeta = (id: string) => PRODUCT_CATEGORIES.find((c) => c.id === id) ?? PRODUCT_CATEGORIES[PRODUCT_CATEGORIES.length - 1]!;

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

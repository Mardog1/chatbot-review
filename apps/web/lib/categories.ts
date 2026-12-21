export type Category =
  | "food"
  | "cafe"
  | "fuel"
  | "beauty"
  | "cinema"
  | "shop"
  | "pharmacy"
  | "gym"
  | "bar"
  | "health"
  | "auto"
  | "bank"
  | "service"
  | "game"
  | "karaoke"
  | "leisure";

export const CATEGORIES: { id: Category; label: string; emoji: string; tint: string; accent: string }[] = [
  { id: "food", label: "Хоол", emoji: "🍜", tint: "from-orange-100 to-amber-50 text-orange-900", accent: "#f97316" },
  { id: "cafe", label: "Кофе", emoji: "☕", tint: "from-amber-100 to-yellow-50 text-amber-900", accent: "#d97706" },
  { id: "fuel", label: "Шатахуун", emoji: "⛽", tint: "from-sky-100 to-cyan-50 text-sky-900", accent: "#0ea5e9" },
  { id: "beauty", label: "Гоо сайхан", emoji: "💄", tint: "from-pink-100 to-rose-50 text-pink-900", accent: "#ec4899" },
  { id: "cinema", label: "Кино", emoji: "🎬", tint: "from-violet-100 to-purple-50 text-violet-900", accent: "#8b5cf6" },
  {
    id: "shop",
    label: "Дэлгүүр",
    emoji: "🛒",
    tint: "from-emerald-100 to-teal-50 text-emerald-900",
    accent: "#10b981",
  },
  {
    id: "pharmacy",
    label: "Эмийн сан",
    emoji: "💊",
    tint: "from-lime-100 to-green-50 text-lime-900",
    accent: "#84cc16",
  },
  { id: "gym", label: "Фитнесс", emoji: "🏋️", tint: "from-red-100 to-orange-50 text-red-900", accent: "#ef4444" },
  { id: "bar", label: "Баар", emoji: "🍺", tint: "from-yellow-100 to-amber-50 text-yellow-900", accent: "#eab308" },
  { id: "health", label: "Эмнэлэг", emoji: "🏥", tint: "from-rose-100 to-red-50 text-rose-900", accent: "#f43f5e" },
  { id: "auto", label: "Авто", emoji: "🚗", tint: "from-slate-200 to-gray-50 text-slate-900", accent: "#64748b" },
  { id: "bank", label: "Банк", emoji: "🏦", tint: "from-blue-100 to-indigo-50 text-blue-900", accent: "#3b82f6" },
  { id: "service", label: "Үйлчилгээ", emoji: "🧺", tint: "from-teal-100 to-cyan-50 text-teal-900", accent: "#14b8a6" },
  {
    id: "game",
    label: "PC тоглоом",
    emoji: "🎮",
    tint: "from-fuchsia-100 to-pink-50 text-fuchsia-900",
    accent: "#d946ef",
  },
  {
    id: "karaoke",
    label: "Караоке",
    emoji: "🎤",
    tint: "from-purple-100 to-fuchsia-50 text-purple-900",
    accent: "#a855f7",
  },
  {
    id: "leisure",
    label: "Зугаа цэнгэл",
    emoji: "🎳",
    tint: "from-indigo-100 to-sky-50 text-indigo-900",
    accent: "#6366f1",
  },
];

/** Нүүр хуудсанд шууд харагдах гол ангиллууд; бусад нь "Бусад" дотор. */
// "Зугаа цэнгэл" эзэмшигчийн хүсэлтээр (2026-12-20) гол ангилалд; "Дэлгүүр" "Бусад" руу.
export const PRIMARY_CATEGORIES: Category[] = ["food", "cafe", "fuel", "leisure", "pharmacy", "beauty", "cinema"];

/** Ангиллын өнгийг CSS хувьсагчаар дамжуулна: харанхуй горимд `.cat-tint` нь
 *  пастел градиентын оронд бараан дэвсгэр + энэ өнгөөр хүрээ/туяа хэрэглэнэ. */
export const accentStyle = (m: { accent: string }) => ({ "--accent": m.accent }) as React.CSSProperties;

/** Нүүр хуудсанд харагдах tile-ууд. Хураасан үед "Бусад"-аас сонгосон ангилал
 *  гол ангиллын сүүлчийн байрыг эзэлнэ, ингэснээр мөр дутуу (ганц tile) үлдэхгүй. */
export function visibleTiles(showAll: boolean, active: string | null) {
  if (showAll) return CATEGORIES;
  const primary = CATEGORIES.filter((c) => PRIMARY_CATEGORIES.includes(c.id));
  const extra =
    active && !PRIMARY_CATEGORIES.includes(active as Category) ? CATEGORIES.find((c) => c.id === active) : undefined;
  return extra ? [...primary.slice(0, -1), extra] : primary;
}

export const categoryMeta = (id: string) => CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0]!;

export type ProductCategory =
  "cosmetics" | "skincare" | "haircare" | "perfume" | "household" | "electronics" | "food" | "other";

export const PRODUCT_CATEGORIES: { id: ProductCategory; label: string; emoji: string; tint: string; accent: string }[] =
  [
    {
      id: "skincare",
      label: "Арьс арчилгаа",
      emoji: "🧴",
      tint: "from-rose-100 to-pink-50 text-rose-900",
      accent: "#f43f5e",
    },
    {
      id: "cosmetics",
      label: "Гоо сайхан",
      emoji: "💄",
      tint: "from-pink-100 to-fuchsia-50 text-pink-900",
      accent: "#ec4899",
    },
    {
      id: "haircare",
      label: "Үс арчилгаа",
      emoji: "💇",
      tint: "from-amber-100 to-orange-50 text-amber-900",
      accent: "#f59e0b",
    },
    {
      id: "perfume",
      label: "Үнэртэн",
      emoji: "🌸",
      tint: "from-violet-100 to-purple-50 text-violet-900",
      accent: "#8b5cf6",
    },
    {
      id: "household",
      label: "Гэр ахуй",
      emoji: "🧼",
      tint: "from-sky-100 to-cyan-50 text-sky-900",
      accent: "#0ea5e9",
    },
    {
      id: "electronics",
      label: "Электрон",
      emoji: "📱",
      tint: "from-slate-100 to-gray-50 text-slate-900",
      accent: "#64748b",
    },
    { id: "food", label: "Хүнс", emoji: "🥛", tint: "from-lime-100 to-green-50 text-lime-900", accent: "#84cc16" },
    { id: "other", label: "Бусад", emoji: "📦", tint: "from-stone-100 to-gray-50 text-stone-900", accent: "#78716c" },
  ];

export const productMeta = (id: string) =>
  PRODUCT_CATEGORIES.find((c) => c.id === id) ?? PRODUCT_CATEGORIES[PRODUCT_CATEGORIES.length - 1]!;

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

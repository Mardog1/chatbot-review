import { skeleton, words } from "./normalize.js";

export const CATEGORIES = [
  "food",
  "cafe",
  "fuel",
  "beauty",
  "cinema",
  "shop",
  "pharmacy",
  "gym",
  "bar",
  "health",
  "auto",
  "bank",
  "service",
  "game",
  "karaoke",
  "leisure",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABEL: Record<Category, string> = {
  food: "хоолны газар",
  cafe: "кофе шоп",
  fuel: "шатахуун түгээх станц",
  beauty: "гоо сайхны газар",
  cinema: "кино театр",
  shop: "дэлгүүр",
  pharmacy: "эмийн сан",
  gym: "фитнесс, спорт заал",
  bar: "баар, паб",
  health: "эмнэлэг",
  auto: "авто үйлчилгээ",
  bank: "банк, ATM",
  service: "үйлчилгээний газар",
  game: "PC тоглоомын газар",
  karaoke: "караоке",
  leisure: "зугаа цэнгэлийн газар",
};

// Үгийн эхлэлээр таних түлхүүр үгс (skeleton хэлбэр).
const CATEGORY_WORDS: Record<Category, string[]> = {
  food: [
    "hool",
    "zoog",
    "restor",
    "restar",
    "resturan",
    "food",
    "ideh",
    "idmeer",
    "guanz",
    "pizza",
    "pitsa",
    "burger",
    "lunch",
    "budaa",
    "huushuur",
    "buuz",
    "lanch",
    "oroi hool",
  ],
  cafe: ["kofe", "kofi", "coffee", "cafe", "kafe", "latte", "americano", "tsai uuh"],
  fuel: ["shatah", "benzin", "dizel", "fuel", "petrol", "shts", "kolonk", "ai92", "ai95", "tulsh"],
  beauty: [
    "goo",
    "kosmet",
    "cosmet",
    "beauty",
    "salon",
    "makeup",
    "nuur budal",
    "krem",
    "manikur",
    "us zasal",
    "us zasah",
    "uschin",
    "barber",
    "massaj",
    "massage",
    "saun",
    "spa",
  ],
  cinema: ["kino", "cinema", "movie", "film"],
  shop: [
    "delguur",
    "supermarket",
    "market",
    "zah",
    "hudaldaa",
    "mart",
    "shop",
    "komputer",
    "kompyuter",
    "computer",
    "notebook",
    "noutbuk",
    "gar utas",
    "utasni",
    "utas zasvar",
  ],
  pharmacy: ["emiin", "aptek", "pharmacy", "apteek"],
  // "jim" нь "жимс"-тэй давхцах тул оруулаагүй.
  gym: [
    "gym",
    "fitnes",
    "fitness",
    "bieiin tamir",
    "bie tamir",
    "dasgal",
    "sport",
    "trenaj",
    "krossfit",
    "crossfit",
    "ioga",
    "yoga",
    "joga",
    "zumba",
    "boks",
    "barild",
    "baruil",
    "djim",
    "pilates",
    "pilatis",
    "bassein",
    "usan san",
    "mosun gulguur",
  ],
  bar: [
    "baar",
    "pivo",
    "beer",
    "shar ais",
    "shar airag",
    "lounge",
    "launj",
    "nightclub",
    "shoni klub",
    "klub",
    "club",
    "paab",
  ],
  health: [
    "emneleg",
    "emnelg",
    "klinik",
    "clinic",
    "hospital",
    "shudni",
    "shud",
    "dentist",
    "emch",
    "uzlege",
    "shinjilgee",
  ],
  auto: ["avto", "auto", "mashin", "car wash", "dugui", "selbeg", "shinomont", "motor"],
  bank: ["bank", "valyut", "valiut", "valut", "belen mongo", "mongo solih", "hansh"],
  service: [
    "himi tsever",
    "himi",
    "oyodol",
    "oedol",
    "gutal zasvar",
    "tulhuur",
    "shuudan",
    "post",
    "optik",
    "nud shil",
    "mal emneleg",
    "veterinar",
    "foto",
    "hevle",
    "huvila",
    "huvil",
    "copy",
    "ugaalgiin gazar",
    "laundry",
    "zasvar",
    "hims",
    "tseverleg",
  ],
  karaoke: ["karaoke", "karaok", "karaoka"],
  game: ["game", "geim", "gaming", "togloom", "pc tog", "internet kafe", "internet cafe"],
  // Зугаа цэнгэл (эзэмшигч 2026-12-20): тоглоомын төв, батут, hiking, боулинг, биллиард, теннис г.м.
  leisure: [
    "zugaa",
    "tsengel",
    "bowling",
    "boling",
    "bouling",
    "biliard",
    "billiard",
    "bilyard",
    "bilyiard",
    "escape",
    "eskeip",
    "kvest",
    "quest",
    "arkad",
    "batut",
    "trampol",
    "tenis",
    "tennis",
    "hiking",
    "haiking",
    "hayking",
    "yavgan aylal",
    "uul avir",
    "uulin aylal",
    "avirah",
    "avirlt",
    "climbing",
    "kliming",
    "paintball",
    "peintbol",
    "kart",
    "lazer tag",
    "laser tag",
    "golf",
    "attraktsion",
    "atraktsion",
    "usan park",
    "water park",
    "amusement",
  ],
};

/** Богино тул бүтэн үгээр л танина ("bar" нь "baraa"-тай давхцахгүйн тулд). */
const EXACT_WORDS: Record<string, Category> = {
  em: "pharmacy",
  bar: "bar",
  pab: "bar",
  pub: "bar",
  atm: "bank",
  gym: "gym",
  gim: "gym",
  jim: "gym",
  gs: "shop",
  cu: "shop",
  gs25: "shop",
  pc: "game",
  pk: "game",
};

/** Бүх ангиллын түлхүүр үгс нэг жагсаалтаар (байршлын нэрээс ялгахад). */
export const CATEGORY_WORDS_FLAT: string[] = Object.values(CATEGORY_WORDS).flat();

const GREETING = [
  "sain uu",
  "sain bain",
  "sn uu",
  "snuu",
  "sainuu",
  "hi",
  "hello",
  "helo",
  "hey",
  "mend",
  "privet",
  "yo",
];
const THANKS = ["bayarlalaa", "bayarla", "bayrla", "baylalaa", "thanks", "thank", "thx", "merci", "mersi", "gaihaltai"];
const HELP = ["tuslamj", "tusl", "help", "yu chadah", "yu hiij chadah", "chi hen", "chi yu ve"];
export const RATING_WORDS = [
  "revi",
  "unelgee",
  "sain",
  "ondor",
  "best",
  "shildeg",
  "goy",
  "top",
  "rating",
  "unelgeetei",
];
const NEAR = ["oir", "oirhon", "oirolts", "haana", "near", "nearby", "end", "zam", "havid", "havi"];

const startsAny = (w: string, list: string[]) => list.some((k) => w.startsWith(k));
const containsPhrase = (s: string, list: string[]) => list.some((p) => p.includes(" ") && s.includes(p));

/** Ангилал доторх дэд төрөл: OSM tag (kind) эсвэл нэрийн хэсгээр эхэнд гаргана. */
export interface Subtype {
  category: Category;
  kinds: string[];
  /** Нэрэнд агуулагдвал тохирно (kind-гүй, хэрэглэгч/тестийн газарт). Жижиг үсгээр. */
  names: string[];
}
const SUBTYPES: (Subtype & { keys: string[] })[] = [
  { category: "health", keys: ["shud", "dentist", "dental"], kinds: ["dentist"], names: ["шүд", "dent"] },
  {
    category: "service",
    keys: ["mal emneleg", "veterinar", "maliin emch", "mal emch"],
    kinds: ["veterinary"],
    names: ["мал эмнэлэг", "vet", "малын"],
  },
  { category: "service", keys: ["gutal", "shoe"], kinds: ["shoe_repair", "shoemaker"], names: ["гутал", "shoe"] },
  { category: "service", keys: ["tulhuur", "tulhuurin"], kinds: ["key_cutter"], names: ["түлхүүр"] },
  {
    category: "service",
    keys: ["foto", "photo", "zurag avah", "hevle", "huvil", "copy"],
    kinds: ["photo", "photographer", "copyshop"],
    names: ["фото", "photo", "хэвлэл", "copy"],
  },
  { category: "auto", keys: ["ugaalga", "car wash", "ugaah"], kinds: ["car_wash"], names: ["угаалга", "wash"] },
  {
    category: "auto",
    keys: ["dugui", "shinomont", "tyre", "tire"],
    kinds: ["tyres"],
    names: ["дугуй", "шиномонтаж", "tyre", "tire"],
  },
  {
    category: "auto",
    keys: ["zasvar", "selbeg", "motor", "service"],
    kinds: ["car_repair", "car_parts"],
    names: ["засвар", "сэлбэг", "service"],
  },
  {
    category: "shop",
    keys: [
      "supplement",
      "suplement",
      "sapliment",
      "protein",
      "proteen",
      "nutrition",
      "sport hool",
      "sportiin hool",
      "nemelt tejeel",
      "bcaa",
      "kreatin",
      "creatine",
      "gainer",
    ],
    kinds: ["nutrition_supplements"],
    names: ["supplement", "nutrition", "protein", "протеин", "спорт хоол", "нэмэлт тэжээл", "sport food"],
  },
  { category: "shop", keys: ["gs", "gs25"], kinds: [], names: ["gs25", "gs 25"] },
  { category: "shop", keys: ["cu"], kinds: [], names: ["cu "] },
  { category: "shop", keys: ["circle"], kinds: [], names: ["circle k"] },
  {
    category: "shop",
    keys: ["hunsni", "huns", "supermarket", "market", "mart"],
    kinds: ["supermarket", "convenience"],
    names: ["хүнс", "маркет", "market", "mart"],
  },
  {
    category: "shop",
    keys: ["komputer", "kompyuter", "computer", "notebook", "noutbuk", "laptop"],
    kinds: ["computer", "electronics"],
    names: ["компьютер", "computer", "notebook", "электрон"],
  },
  {
    category: "shop",
    keys: ["utas", "gar utas", "elektron", "electronic"],
    kinds: ["mobile_phone", "electronics"],
    names: ["утас", "электрон", "unitel", "mobicom", "skytel", "mobi"],
  },
  {
    category: "beauty",
    keys: ["uschin", "us zasal", "us zasah", "barber"],
    kinds: ["hairdresser"],
    names: ["үсчин", "hair", "barber"],
  },
  {
    category: "beauty",
    keys: ["massaj", "massage", "saun", "spa"],
    kinds: ["massage", "sauna"],
    names: ["массаж", "саун", "spa", "massage"],
  },
  { category: "bank", keys: ["atm", "belen mongo", "belen"], kinds: ["atm"], names: ["atm", "атм"] },
  {
    category: "bank",
    keys: ["valyut", "valiut", "valut", "mongo solih", "hansh"],
    kinds: ["bureau_de_change"],
    names: ["валют", "exchange", "солилцоо"],
  },
  {
    category: "service",
    keys: ["himi", "hims", "tseverleg", "ugaalgiin", "laundry"],
    kinds: ["laundry", "dry_cleaning"],
    names: ["хими", "угаалгын", "laundry", "цэвэрлэгээ"],
  },
  {
    category: "game",
    keys: ["pc", "pk", "game", "geim", "gaming", "internet"],
    kinds: ["internet_cafe"],
    names: ["pc", "game", "гейм", "тоглоом", "интернет"],
  },
  {
    category: "leisure",
    keys: ["bowling", "boling", "bouling"],
    kinds: ["bowling_alley"],
    names: ["bowling", "боулинг"],
  },
  {
    category: "leisure",
    keys: ["biliard", "billiard", "bilyard", "bilyiard"],
    kinds: ["billiards"],
    names: ["билльярд", "биллиард", "бильярд", "billiard"],
  },
  {
    category: "leisure",
    keys: ["batut", "trampol"],
    kinds: ["trampoline_park", "trampoline"],
    names: ["батут", "trampol"],
  },
  { category: "leisure", keys: ["tenis", "tennis"], kinds: ["tennis"], names: ["теннис", "tennis"] },
  {
    category: "leisure",
    keys: ["escape", "eskeip", "kvest", "quest"],
    kinds: ["escape_game"],
    names: ["escape", "quest", "квест"],
  },
  {
    category: "leisure",
    keys: ["avirah", "avirlt", "climbing", "kliming"],
    kinds: ["climbing"],
    names: ["climb", "авиралт"],
  },
  {
    category: "leisure",
    keys: ["hiking", "haiking", "hayking", "yavgan aylal", "uul avir", "uulin aylal"],
    kinds: ["hiking", "peak", "viewpoint"],
    names: ["hiking", "уул", "хад", "толгой"],
  },
  { category: "leisure", keys: ["kart"], kinds: ["karting"], names: ["kart", "картинг"] },
  { category: "leisure", keys: ["golf"], kinds: ["golf_course", "miniature_golf"], names: ["golf", "гольф"] },
  {
    category: "leisure",
    keys: ["togloomiin tuv", "huuhdiin togloom", "arkad", "attraktsion", "atraktsion", "amusement"],
    kinds: ["amusement_arcade", "playground", "amusement_park", "theme_park"],
    names: ["тоглоомын төв", "playground", "playland", "kidz", "game cent", "парк", "park"],
  },
  { category: "service", keys: ["oyodol", "oedol", "tailor"], kinds: ["tailor"], names: ["оёдол", "tailor"] },
  { category: "service", keys: ["shuudan", "post"], kinds: ["post_office"], names: ["шуудан", "post"] },
  { category: "service", keys: ["optik", "nud shil"], kinds: ["optician"], names: ["оптик", "нүдний шил"] },
  { category: "gym", keys: ["bassein", "usan san"], kinds: ["swimming_pool"], names: ["бассейн", "усан сан", "pool"] },
  { category: "bar", keys: ["nightclub", "shoni klub", "klub", "club"], kinds: ["nightclub"], names: ["club", "клуб"] },
];

const matches = (s: string, ws: string[], keys: string[]) =>
  keys.some((k) =>
    k.includes(" ") ? s.includes(k) : k.length <= 3 ? ws.includes(k) : ws.some((w) => w.startsWith(k)),
  );

export function detectSubtype(text: string, category: Category): Subtype | null {
  const s = skeleton(text);
  const ws = s.split(" ");
  const st = SUBTYPES.find((x) => x.category === category && matches(s, ws, x.keys));
  return st ? { category: st.category, kinds: st.kinds, names: st.names } : null;
}

/** Ерөнхий ангиллын үгээс өмнө шалгах хэллэг ("мал эмнэлэг" нь эмнэлэг биш, "гутал засвар" нь авто биш). */
const PRIORITY_PHRASES: [string, Category][] = [
  ["mal emneleg", "service"],
  ["mal emch", "service"],
  ["maliin emch", "service"],
  ["veterinar", "service"],
  ["gutal zasvar", "service"],
  ["gutal", "service"],
  ["tulhuur", "service"],
  // "тоглоомын төв" нь PC тоглоом биш, зугаа цэнгэл (хүүхдийн тоглоомын төв, аркад).
  ["togloomiin tuv", "leisure"],
  ["huuhdiin togloom", "leisure"],
  ["zugaa tsengel", "leisure"],
  // "gym-ийн нэмэлт supplement" нь фитнесс заал биш, спорт хоолны дэлгүүр.
  ...(
    [
      "supplement",
      "suplement",
      "sapliment",
      "protein",
      "proteen",
      "nutrition",
      "sport hool",
      "sportiin hool",
      "nemelt tejeel",
      "bcaa",
      "kreatin",
      "creatine",
      "gainer",
    ] as string[]
  ).map((k): [string, Category] => [k, "shop"]),
];

export function detectCategory(text: string): Category | null {
  const s = skeleton(text);
  const ws = s.split(" ");
  for (const [k, c] of PRIORITY_PHRASES)
    if (k.includes(" ") ? s.includes(k) : ws.some((w) => w.startsWith(k))) return c;
  for (const [cat, keys] of Object.entries(CATEGORY_WORDS) as [Category, string[]][]) {
    if (containsPhrase(s, keys) || ws.some((w) => keys.some((k) => !k.includes(" ") && w.startsWith(k)))) return cat;
  }
  // "эм", "бар", "ATM" гэх мэт богино үгийг бүтэн үгээр л танина.
  for (const w of ws) if (EXACT_WORDS[w]) return EXACT_WORDS[w];
  return null;
}

/** Текстэд хэдэн өөр ангиллын үг байгааг тоолно ("gym-ийн supplement зардаг газар" = 2).
 *  Олон утгатай асуултыг бэлэн дүрмээр биш Claude-ээр шийдүүлэхэд хэрэглэнэ. */
export function categoryHits(text: string): Set<Category> {
  let s = skeleton(text);
  const hits = new Set<Category>();
  // Тэргүүлэх хэллэгийг ("тоглоомын төв") тоолсны дараа текстээс хасна: доторх "тоглоом" нь PC тоглоом гэж
  // хоёр дахь ангилал болж, асуулт Claude руу очиж байсан (PC шалгалт 2026-12-20).
  for (const [k, c] of PRIORITY_PHRASES) {
    if (k.includes(" ") ? s.includes(k) : s.split(" ").some((w) => w.startsWith(k))) {
      hits.add(c);
      if (k.includes(" ")) s = s.replace(k, " ");
    }
  }
  const ws = s.split(" ").filter(Boolean);
  for (const [cat, keys] of Object.entries(CATEGORY_WORDS) as [Category, string[]][])
    if (containsPhrase(s, keys) || ws.some((w) => keys.some((k) => !k.includes(" ") && w.startsWith(k)))) hits.add(cat);
  for (const w of ws) if (EXACT_WORDS[w]) hits.add(EXACT_WORDS[w]);
  return hits;
}

/** Өмнөх ярианд заасан зүйлийн тухай асуулт ("тэр кино юуны тухай вэ", "тэнд ..."): дүрмээр биш, Claude-ээр. */
const CONTEXT_REF = ["ter", "tuunii", "tuund", "tend", "tendees", "ene ni", "ter ni", "tuhai"];
export function refersToContext(text: string): boolean {
  const s = skeleton(text);
  const ws = s.split(" ");
  return CONTEXT_REF.some((k) =>
    k.includes(" ") ? s.includes(k) : ws.includes(k) || (k.length > 4 && ws.some((w) => w.startsWith(k))),
  );
}

/** "24 цагийн", "шөнө ажилладаг", "24/7". */
export function wants24h(text: string): boolean {
  const s = skeleton(text);
  return (
    /(^| )24( ?n)? ?(tsag|7|h)/.test(s) ||
    /(^| )(shoni|shono|shonii)/.test(s) ||
    s.includes("odor shono") ||
    s.includes("24 7")
  );
}

export function wantsRating(text: string): boolean {
  return words(text).some((w) => startsAny(w, RATING_WORDS));
}

export function mentionsNear(text: string): boolean {
  return words(text).some((w) => startsAny(w, NEAR));
}

export type SmallTalk = "greeting" | "thanks" | "help";

/** Богино, түгээмэл мессежийг LLM-гүйгээр таних. */
export function detectSmallTalk(text: string): SmallTalk | null {
  const s = skeleton(text);
  const ws = s.split(" ").filter(Boolean);
  if (!ws.length || ws.length > 5) return null;
  if (detectCategory(text)) return null;
  const match = (list: string[]) =>
    list.some((p) => (p.includes(" ") ? s.includes(p) : ws.some((w) => w === p || (p.length >= 5 && w.startsWith(p)))));
  if (match(THANKS)) return "thanks";
  if (match(HELP)) return "help";
  if (match(GREETING)) return "greeting";
  return null;
}

const KEYBOARD_RUNS = [
  "asdf",
  "sdfg",
  "dfgh",
  "fghj",
  "ghjk",
  "hjkl",
  "qwer",
  "wert",
  "erty",
  "rtyu",
  "tyui",
  "zxcv",
  "xcvb",
  "cvbn",
  "йцук",
  "цуке",
  "фыва",
  "ывап",
  "вапр",
  "ячсм",
  "чсми",
];

/** Утгагүй текст: эгшиггүй, нэг тэмдэгт олон давтсан, гарын товчлуурын дараалал, зөвхөн тэмдэгт/тоо. */
export function isGibberish(text: string): boolean {
  const raw = text.toLowerCase().replace(/\s+/g, "");
  if (!raw) return true;
  if (/(.)\1{5,}/u.test(raw)) return true;
  if (KEYBOARD_RUNS.some((k) => raw.includes(k))) return true;
  const s = skeleton(text).replace(/\s/g, "");
  const letters = s.replace(/[0-9]/g, "");
  if (!letters.length) return !/\p{Extended_Pictographic}/u.test(text); // зөвхөн emoji бол утгагүй гэж үзэхгүй
  if (letters.length >= 4) {
    const vowels = (letters.match(/[aeiou]/g) ?? []).length;
    if (vowels / letters.length < 0.15) return true;
  }
  return false;
}

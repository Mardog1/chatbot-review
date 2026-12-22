import { type APIRequestContext, expect } from "@playwright/test";

export const MAILPIT = process.env.MAILPIT_URL ?? "http://localhost:8026";

export function uniqueEmail(tag: string): string {
  return `${tag}-${Date.now()}-${Math.floor(Math.random() * 1e6)}@e2e.test`;
}

/** Mailpit-ээс тухайн хаяг руу ирсэн хамгийн сүүлийн OTP кодыг авна. */
export async function readOtp(request: APIRequestContext, email: string): Promise<string> {
  let code: string | undefined;
  await expect
    .poll(
      async () => {
        const res = await request.get(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`);
        const data = (await res.json()) as { messages: { Subject: string }[] };
        code = data.messages[0]?.Subject.match(/(\d{6})/)?.[1];
        return code;
      },
      { timeout: 10_000 },
    )
    .toBeTruthy();
  return code!;
}

export const CSRF = { "x-requested-with": "chatbot" };

/** Улаанбаатар доторх санамсаргүй цэг: тест бүр өөрийн "байршил"-тай тул өмнөх тестийн өгөгдөлтэй холилдохгүй. */
export function randomUbPoint(): { latitude: number; longitude: number } {
  return { latitude: 47.86 + Math.random() * 0.12, longitude: 106.8 + Math.random() * 0.25 };
}

/**
 * randomUbPoint-ийн хүрээнээс 6+ км зайтай (УБ-ийн хилийн дотор) цэг: ATM гэх мэт бусад тестийн хайлтад
 * саад болох газрыг энд үүсгэнэ (INCIDENTS 2026-12-22: data-cleaning-ийн ATM нь gym тестийн "ATM хаана байна"-г эвдсэн).
 */
export function isolatedUbPoint(): { latitude: number; longitude: number } {
  return { latitude: 47.76 + Math.random() * 0.035, longitude: 107.1 + Math.random() * 0.18 };
}

/**
 * Байршлын нэр (area) үүсгэх тестэд: файл доторх дуудлага бүр өөр ~2.8×3 км нүд авна.
 * Area-ийн "хамгийн ойр" хайлт 2 км-т ажилладаг тул санамсаргүй цэг давхцаж өөр тестийн нэр гарч ирж болдог байсан.
 */
let areaCell = Math.floor(Math.random() * 40);
export function areaPoint(): { latitude: number; longitude: number } {
  const c = areaCell++ % 40;
  const row = Math.floor(c / 8),
    col = c % 8;
  return {
    latitude: 47.845 + row * 0.028 + Math.random() * 0.002,
    longitude: 106.75 + col * 0.044 + Math.random() * 0.002,
  };
}

/** Тест газар үүсгэнэ (API нь E2E_SEED=true үед л энэ endpoint-тэй). */
export async function seedPlace(
  request: APIRequestContext,
  p: { name: string; category: string; latitude: number; longitude: number },
): Promise<string> {
  const res = await request.post("/api/dev/places", {
    data: {
      sourceId: `${p.name}-${Date.now()}`,
      name: p.name,
      category: p.category,
      lat: p.latitude,
      lng: p.longitude,
    },
  });
  expect(res.status(), "E2E_SEED=true тохируулсан эсэхийг шалгана уу").toBe(201);
  return ((await res.json()) as { id: string }).id;
}

/**
 * API-аар бүртгүүлж, баталгаажуулна. `request` нь page.request бол refresh cookie
 * хөтөчийн context-д орж, хуудас нээхэд хэрэглэгч нэвтэрсэн байна.
 */
export async function signUp(
  request: APIRequestContext,
  displayName = "Тестер",
): Promise<{ email: string; token: string }> {
  const email = uniqueEmail("user");
  expect(
    (await request.post("/api/auth/register", { data: { email, password: "supersecret1", displayName } })).status(),
  ).toBe(201);
  const code = await readOtp(request, email);
  const res = await request.post("/api/auth/verify", { data: { email, code } });
  expect(res.status()).toBe(200);
  return { email, token: ((await res.json()) as { accessToken: string }).accessToken };
}

const SYL: [string, string][] = [
  ["ба", "ba"],
  ["ло", "lo"],
  ["ри", "ri"],
  ["ма", "ma"],
  ["ту", "tu"],
  ["нэ", "ne"],
  ["со", "so"],
  ["да", "da"],
  ["ги", "gi"],
  ["зу", "zu"],
];

/** Тест бүрт давтагдашгүй газрын нэр (кирилл ба латин хэлбэр). Жишээ: "Балориту" / "balori tu". */
export function uniqueAreaWord(): { cyr: string; lat: string } {
  // Эхний үе тогтмол "Зу": санамсаргүй эхлэл ангиллын түлхүүр үгтэй ("gim..." → фитнесс) давхцахгүй.
  const picks: [string, string][] = [
    ["зу", "zu"],
    ...Array.from({ length: 6 }, () => SYL[Math.floor(Math.random() * SYL.length)]!),
  ];
  const cyr = picks.map((p) => p[0]).join("");
  return { cyr: cyr[0]!.toUpperCase() + cyr.slice(1), lat: picks.map((p) => p[1]).join("") };
}

/** Байршлын нэр үүсгэнэ (хороолол, зах, буудал). API нь E2E_SEED=true үед л энэ endpoint-тэй. */
export async function seedArea(
  request: APIRequestContext,
  a: { name: string; kind: string; latitude: number; longitude: number; label?: string },
): Promise<void> {
  const res = await request.post("/api/dev/areas", {
    data: {
      sourceId: `${a.name}-${Date.now()}-${Math.random()}`,
      name: a.name,
      kind: a.kind,
      lat: a.latitude,
      lng: a.longitude,
      label: a.label,
    },
  });
  expect(res.status(), "E2E_SEED=true тохируулсан эсэхийг шалгана уу").toBe(201);
}

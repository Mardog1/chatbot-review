// localStorage/sessionStorage-ийн нэг хандалт. Хаалттай (private горим), дүүрсэн, эсвэл эвдэрсэн утгатай үед
// апп унахгүй: уншихад null, бичихэд чимээгүй алгасна (эдгээр нь зөвхөн тав тухын өгөгдөл).

type Store = "local" | "session";
const storeOf = (store: Store) => (store === "local" ? localStorage : sessionStorage);

export function readJson<T>(key: string, store: Store = "local"): T | null {
  try {
    return JSON.parse(storeOf(store).getItem(key) ?? "null") as T | null;
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown, store: Store = "local"): void {
  try {
    storeOf(store).setItem(key, JSON.stringify(value));
  } catch {}
}

export function removeKey(key: string, store: Store = "local"): void {
  try {
    storeOf(store).removeItem(key);
  } catch {}
}

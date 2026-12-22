// Хугацааны тохиргоо нэг дор (хэрэглэгчийн шийдвэр 2026-12-19: хэрэглэгч байнга хөдөлдөг).
/** Chat-ын түүх сүүлийн мессежээс хойш ийм хугацааны дараа устана (зөвхөн browser-т хадгалагдана). */
export const CHAT_TTL_MS = 24 * 60 * 60 * 1000;
/** GPS байршил ийм хугацаанаас хуучин бол асуулт илгээхийн өмнө / tab руу буцахад шинэчилнэ. */
export const GPS_FRESH_MS = 5 * 60 * 1000;
/** Бичсэн эсвэл зураг дээр сонгосон байршлыг ийм хугацааны дараа дахин лавлана. */
export const RECONFIRM_MS = 2 * 60 * 60 * 1000;
/** Ийм зайнаас их хөдөлсөн бол байршил өөрчлөгдсөн гэж үзнэ. */
export const MOVED_M = 1000;

export interface Point {
  lat: number;
  lng: number;
}

export function distanceM(a: Point, b: Point): number {
  const r = (d: number) => (d * Math.PI) / 180;
  const h =
    Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2;
  return 6371000 * 2 * Math.asin(Math.sqrt(h));
}

/** Chat-аас газар нээсний дараа ийм хугацаа өнгөрвөл "Нээлттэй байсан уу?" гэж асууна (decision 0028, 3-р давхарга). */
export const VISIT_ASK_AFTER_MS = 2 * 60 * 60 * 1000;
/** Үүнээс хуучин бол асуухгүй (хэрэглэгч санахгүй). */
export const VISIT_ASK_MAX_MS = 7 * 24 * 60 * 60 * 1000;

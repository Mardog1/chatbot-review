/** Улаанбаатар, Сүхбаатарын талбай: байршил мэдэгдэхгүй үеийн хайлтын төв. */
export const UB_CENTER = { lat: 47.9186, lng: 106.9177 };

export interface Point {
  lat: number;
  lng: number;
}

/** Газрын өгөгдөл одоогоор зөвхөн энэ хүрээнд (Улаанбаатар) байгаа. */
export const isInUb = (p: Point) => p.lat >= 47.5 && p.lat <= 48.3 && p.lng >= 106.4 && p.lng <= 107.6;

const EARTH_RADIUS_M = 6_371_000;

/** Хоёр цэгийн зай (метр, haversine). */
export function distanceM(a: Point, b: Point): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const h =
    Math.sin(rad(b.lat - a.lat) / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lng - a.lng) / 2) ** 2;
  return EARTH_RADIUS_M * 2 * Math.asin(Math.sqrt(h));
}

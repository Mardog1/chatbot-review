import { mapsDirectionsUrl, mapsSearchUrl } from "@/lib/config";

/** Google Maps апп/сайт руу шууд нээх холбоос (түлхүүр шаардлагагүй). */
export function MapLinks({ lat, lng }: { lat: number; lng: number }) {
  return (
    <div className="flex flex-wrap gap-2">
      <a
        href={mapsSearchUrl(lat, lng)}
        target="_blank"
        rel="noreferrer"
        className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-ink shadow-sm ring-1 ring-zinc-200 transition hover:text-brand"
      >
        Google Maps-д нээх
      </a>
      <a
        href={mapsDirectionsUrl(lat, lng)}
        target="_blank"
        rel="noreferrer"
        className="rounded-xl bg-brand-gradient px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-110"
      >
        Чиглэл авах
      </a>
    </div>
  );
}

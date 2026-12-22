import { mapsDirectionsUrl, mapsSearchUrl } from "@/lib/config";
import { useT } from "@/lib/i18n";

/** Google Maps апп/сайт руу шууд нээх холбоос (түлхүүр шаардлагагүй). */
export function MapLinks({ lat, lng }: { lat: number; lng: number }) {
  const t = useT();
  return (
    <div className="flex flex-wrap gap-2">
      <a
        href={mapsSearchUrl(lat, lng)}
        target="_blank"
        rel="noreferrer"
        className="rounded-xl bg-white px-3 py-2 text-xs font-bold text-ink shadow-sm ring-1 ring-zinc-200 transition hover:text-brand"
      >
        {t.place.openInMaps}
      </a>
      <a
        href={mapsDirectionsUrl(lat, lng)}
        target="_blank"
        rel="noreferrer"
        className="rounded-xl bg-brand-gradient px-3 py-2 text-xs font-bold text-white shadow-sm transition hover:brightness-110"
      >
        {t.place.directions}
      </a>
    </div>
  );
}

import type { ChatMessages } from "../../i18n/chat/index.js";
import {
  CRISIS_NUMBER,
  EMERGENCY_NUMBER,
  type EmergencyKind,
  ER_HOSPITAL_NAMES,
  FIRE_NUMBER,
  NOT_ER_PLACE,
} from "../../lexicon/emergency.js";
import type { ChatEvent, Location, SearchPlaces, Suggestion } from "./types.js";

const MAX_HOSPITALS = 3;

/** Яаралтай тусламж: Claude, бусад дүрмээс өмнө хариулна (эзэмшигч 2026-12-21). Төрлөөр нь өөр хариу. */
export async function answerEmergency(
  kind: EmergencyKind,
  location: Location,
  search: SearchPlaces,
  msg: ChatMessages["emergency"],
  emit: (e: ChatEvent) => void,
): Promise<void> {
  emit({ t: "meta", source: "rules", reason: kind === "medical" ? "emergency" : `emergency_${kind}` });

  if (kind === "crisis") {
    // Амиа хорлох бодол: газрын жагсаалт биш, тайван дэмжих хариу ба мэргэжлийн утас.
    emit({ t: "text", v: msg.crisis(CRISIS_NUMBER, EMERGENCY_NUMBER) });
    emit({ t: "emergency", number: CRISIS_NUMBER });
    emit({ t: "emergency", number: EMERGENCY_NUMBER });
    return;
  }

  if (kind === "fire") {
    emit({ t: "text", v: msg.fire(FIRE_NUMBER, EMERGENCY_NUMBER) });
    emit({ t: "emergency", number: FIRE_NUMBER });
    emit({ t: "emergency", number: EMERGENCY_NUMBER });
    return;
  }

  emit({ t: "text", v: msg.medical(EMERGENCY_NUMBER) });
  emit({ t: "emergency", number: EMERGENCY_NUMBER });

  const { items, label } = await nearestHospitals(location, search, msg);
  if (!items.length) return;
  emit({ t: "text", v: label });
  emit({ t: "places", items });
}

/**
 * Эхлээд яаралтай тасагтай томоохон эмнэлэг (нэрээр), олдохгүй бол шүд, гоо сайхан, нүд г.м.-ийг хассан эмнэлэг.
 * Яаралтай тасагтай эсэхийг хэн ч баталгаажуулаагүй тул гарчиг нь "яаралтай тусламжтай" гэж хэлэхгүй.
 */
async function nearestHospitals(location: Location, search: SearchPlaces, msg: ChatMessages["emergency"]) {
  const usable = (list: Suggestion[]) => list.filter((p) => !NOT_ER_PLACE.test(p.name)).slice(0, MAX_HOSPITALS);
  const base = { location, category: "health", sort: "distance" } as const;

  const major = usable(await search({ ...base, subtype: { kinds: [], names: ER_HOSPITAL_NAMES }, limit: 15 }));
  if (major.length) {
    return {
      items: major,
      label: msg.majorHospitals(EMERGENCY_NUMBER),
    };
  }
  const any = usable(
    await search({ ...base, subtype: { kinds: ["hospital"], names: ["эмнэлэг", "hospital"] }, limit: 20 }),
  );
  return {
    items: any,
    label: msg.hospitals(EMERGENCY_NUMBER),
  };
}

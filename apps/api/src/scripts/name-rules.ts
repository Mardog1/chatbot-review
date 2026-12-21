// Эх сурвалжийн ангилал буруу үед нэрээр нь засах дүрэм (OSM, Overture import хоёулаа ашиглана).

/** Нэрээр нь тодорхой: караоке нь OSM-д bar/nightclub, Overture-д music_venue/bar гэж бүртгэгдсэн байдаг. */
export const isKaraokeName = (name: string) => /karaoke|карао?кэ|караоке/i.test(name);

/** Буруу ангилалтай ч нэр нь илт гоо сайхны газар: "Шүүдэр үсчин маникюр". */
/**
 * Зугаа цэнгэлийн газар (боулинг, биллиард, батут, теннис, квест/escape, авиралт, картинг, тоглоомын төв, усан парк).
 * Overture-д sport_or_fitness_facility, sport_league, park, arts_and_entertainment гэж бүртгэгдсэн байдаг.
 */
export const LEISURE_NAME =
  /billiard|biliard|билл?ь?и?ярд|бильярд|pool billiard|bowling|боулинг|trampol|батут|tennis|теннис|escape|quest|квест|climbing|авиралт|paintball|пэйнтбол|karting|картинг|go.?kart|laser ?tag|лазер таг|playground|playland|kidz|тоглоомын төв|game cent|усан парк|water ?park|golf|гольф|аттракцион|amusement|циркийн|circus/i;
/** Зугаа цэнгэлийн дэд төрөл нэрээс (chat-д "боулинг" гэвэл эхэнд гаргахад). OSM-ийн tag-тай ижил утга. */
export function leisureKind(name: string): string | null {
  const rules: [RegExp, string][] = [
    [/billiard|biliard|билл?ь?и?ярд|бильярд/i, "billiards"],
    [/bowling|боулинг/i, "bowling_alley"],
    [/trampol|батут/i, "trampoline_park"],
    [/tennis|теннис/i, "tennis"],
    [/escape|quest|квест/i, "escape_game"],
    [/climbing|авиралт/i, "climbing"],
    [/karting|картинг|go.?kart/i, "karting"],
    [/golf|гольф/i, "golf_course"],
    [/paintball|пэйнтбол/i, "paintball"],
    [/playground|playland|kidz|тоглоомын төв|game cent/i, "amusement_arcade"],
  ];
  return rules.find(([re]) => re.test(name))?.[1] ?? null;
}

/** PC, esport тоглоомын газар (зугаа цэнгэл биш). */
export const PC_GAME_NAME = /\bpc\b|esport|e-sport|gaming|internet|интернет|computer game|pc game/i;

export const BEAUTY_NAME = /үсчин|маникюр|педикюр|салон|гоо сайхны салон|hair|nail|salon|barber/i;

// Эх сурвалжийн ангилал буруу үед нэрээр нь засах дүрэм (OSM, Overture import хоёулаа ашиглана).

/** Нэрээр нь тодорхой: караоке нь OSM-д bar/nightclub, Overture-д music_venue/bar гэж бүртгэгдсэн байдаг. */
export const isKaraokeName = (name: string) => /karaoke|карао?кэ|караоке/i.test(name);

/** Буруу ангилалтай ч нэр нь илт гоо сайхны газар: "Шүүдэр үсчин маникюр". */
export const BEAUTY_NAME = /үсчин|маникюр|педикюр|салон|гоо сайхны салон|hair|nail|salon|barber/i;

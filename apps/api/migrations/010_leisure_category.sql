-- "Зугаа цэнгэл" (leisure) ангилал (эзэмшигчийн хүсэлт 2026-12-20): боулинг, биллиард, escape, тоглоомын төвийг
-- "PC тоглоом" (game)-оос салгана. PC/интернет кафе game хэвээр. Дахин import хийхэд шинэ дүрмээр нөхөгдөнө.
UPDATE places.places SET category = 'leisure'
WHERE category = 'game' AND kind IN ('bowling_alley', 'escape_game', 'amusement_arcade', 'billiards', 'arcade', 'trampoline_park');

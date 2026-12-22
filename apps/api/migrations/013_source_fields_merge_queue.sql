-- Өгөгдөл цэвэрлэх pipeline, 1-р шат (эзэмшигч 2026-12-21, decision 0018).
-- 1) place_sources: эх сурвалж бүрийн цэвэрлэсэн талбар + анхны (raw) бичлэг + лиценз. places.places-ийн талбар бүрийг
--    эдгээрээс эх сурвалжийн давуу эрэмбээр сонгоно (service.recompute). Анхны бичлэг үлдэх тул дахин татахгүйгээр
--    дүрмийг өөрчлөөд дахин тооцож болно.
ALTER TABLE places.place_sources ADD COLUMN IF NOT EXISTS license text;
ALTER TABLE places.place_sources ADD COLUMN IF NOT EXISTS address text;
ALTER TABLE places.place_sources ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE places.place_sources ADD COLUMN IF NOT EXISTS website text;
ALTER TABLE places.place_sources ADD COLUMN IF NOT EXISTS facebook text;
ALTER TABLE places.place_sources ADD COLUMN IF NOT EXISTS opening_hours text;
ALTER TABLE places.place_sources ADD COLUMN IF NOT EXISTS raw jsonb;

ALTER TABLE places.places ADD COLUMN IF NOT EXISTS facebook text;

-- Одоо байгаа газрын үндсэн эх сурвалжийн мөрөнд places-ийн талбарыг хуулна (эс тэгвэл recompute нь
-- OSM-ийн утсыг Overture-ийнхоор солих эрсдэлтэй).
UPDATE places.place_sources s
SET address = p.address, phone = p.phone, website = p.website, opening_hours = p.opening_hours,
    license = CASE WHEN s.source = 'osm' THEN 'ODbL-1.0' WHEN s.source = 'overture' THEN 'CDLA-Permissive-2.0' ELSE s.license END
FROM places.places p
WHERE p.id = s.place_id AND p.source = s.source AND p.source_id = s.source_id AND s.raw IS NULL AND s.address IS NULL
  AND s.phone IS NULL AND s.website IS NULL AND s.opening_hours IS NULL;
UPDATE places.place_sources SET license = 'CDLA-Permissive-2.0' WHERE source = 'overture' AND license IS NULL;
UPDATE places.place_sources SET license = 'ODbL-1.0' WHERE source = 'osm' AND license IS NULL;

-- 2) Давхардал байж магадгүй, гэхдээ автоматаар нэгтгэхэд эргэлзээтэй хосууд: эзэмшигч шалгаад батална/татгалзана
--    (scripts/review-merges.ts). place_id нь тусдаа газар болж орсон бичлэг, target_id нь нийлж магадгүй газар.
CREATE TABLE IF NOT EXISTS places.merge_candidates (
  place_id   uuid NOT NULL REFERENCES places.places(id) ON DELETE CASCADE,
  target_id  uuid NOT NULL REFERENCES places.places(id) ON DELETE CASCADE,
  score      int NOT NULL,
  reasons    text NOT NULL,
  status     text NOT NULL DEFAULT 'pending',   -- pending | merged | rejected
  created_at timestamptz NOT NULL DEFAULT now(),
  decided_at timestamptz,
  PRIMARY KEY (place_id, target_id)
);
CREATE INDEX IF NOT EXISTS merge_candidates_pending_idx ON places.merge_candidates (status, score DESC);

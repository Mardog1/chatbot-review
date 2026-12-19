-- Өөрийн газрын сан (decision 0013): нэг газрыг хэд хэдэн нээлттэй эх сурвалж (OSM, Overture) бүртгэсэн байж болно.
-- places.places нь нэгтгэсэн нэг мөр, place_sources нь эх сурвалж бүрийн бичлэг (provenance) ба аль газарт холбогдсон нь.
CREATE TABLE IF NOT EXISTS places.place_sources (
  source      text NOT NULL,              -- 'osm' | 'overture' | 'test' | ...
  source_id   text NOT NULL,              -- OSM: node/123, Overture: GERS id
  place_id    uuid NOT NULL REFERENCES places.places(id) ON DELETE CASCADE,
  name        text NOT NULL,
  lat         double precision NOT NULL,
  lng         double precision NOT NULL,
  confidence  real,                       -- Overture confidence (0..1), OSM-д NULL
  raw_category text,                      -- эх сурвалжийн ангилал (OSM tag, Overture basic_category)
  seen_at     timestamptz NOT NULL DEFAULT now(),  -- сүүлийн import-д харагдсан цаг
  PRIMARY KEY (source, source_id)
);
CREATE INDEX IF NOT EXISTS place_sources_place_idx ON places.place_sources (place_id);

-- Overture-оос ирэх холбоо барих мэдээлэл (OSM-д ч phone/website tag байдаг).
ALTER TABLE places.places ADD COLUMN IF NOT EXISTS phone text;
ALTER TABLE places.places ADD COLUMN IF NOT EXISTS website text;

-- Одоо байгаа газар бүр өөрөө өөрийнхөө эх сурвалж.
INSERT INTO places.place_sources (source, source_id, place_id, name, lat, lng, raw_category)
SELECT source, source_id, id, name, lat, lng, kind FROM places.places
ON CONFLICT (source, source_id) DO NOTHING;

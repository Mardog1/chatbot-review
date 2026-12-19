-- Хэрэглэгч chat-д "1-р хороололд байна" гэж бичихэд байршлыг тодорхойлох нэрс (хороолол, зах, буудал, том газар).
-- places модулийн schema-д байна; chat модуль зөвхөн interface-ээр хандана.
CREATE TABLE places.areas (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source      text NOT NULL,             -- 'osm' | 'test'
  source_id   text NOT NULL,
  name        text NOT NULL,
  kind        text NOT NULL,             -- suburb | neighbourhood | bus_stop | marketplace | mall | landmark ...
  lat         double precision NOT NULL,
  lng         double precision NOT NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source, source_id)
);
CREATE INDEX areas_name_idx ON places.areas (lower(name));

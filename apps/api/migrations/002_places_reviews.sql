-- 2-р шат: газрууд (places) ба review (reviews). Модуль бүр өөрийн schema-тай.
CREATE SCHEMA IF NOT EXISTS places;
CREATE SCHEMA IF NOT EXISTS reviews;

CREATE TABLE places.places (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  source      text NOT NULL,             -- 'osm' | 'test'
  source_id   text NOT NULL,             -- жишээ: node/123456
  name        text NOT NULL,
  category    text NOT NULL,             -- food | cafe | fuel | beauty | cinema | shop | pharmacy
  lat         double precision NOT NULL,
  lng         double precision NOT NULL,
  address     text,
  attribution text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (source, source_id)
);
CREATE INDEX places_category_idx ON places.places (category);
CREATE INDEX places_lat_lng_idx ON places.places (lat, lng);
CREATE INDEX places_name_idx ON places.places (lower(name));

CREATE TABLE reviews.reviews (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  place_id    uuid NOT NULL,             -- places.places.id (schema хооронд FK тавихгүй)
  account_id  uuid NOT NULL,
  rating      smallint NOT NULL CHECK (rating BETWEEN 1 AND 5),
  body        text NOT NULL DEFAULT '' CHECK (char_length(body) <= 1000),
  anonymous   boolean NOT NULL DEFAULT false,
  author_name text,                      -- нэртэй үед нэрийн хуулбар, нэргүй үед NULL
  score       integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (place_id, account_id)
);
CREATE INDEX reviews_created_idx ON reviews.reviews (created_at DESC, id DESC);
CREATE INDEX reviews_place_idx ON reviews.reviews (place_id);

CREATE TABLE reviews.votes (
  review_id  uuid NOT NULL REFERENCES reviews.reviews(id) ON DELETE CASCADE,
  account_id uuid NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (review_id, account_id)
);

-- Хүний хувийн мэдээлэл хамгаалах тухай хууль 8.9: зөвшөөрлийн бүртгэл.
CREATE TABLE reviews.consent_log (
  id          bigserial PRIMARY KEY,
  account_id  uuid NOT NULL,
  purpose     text NOT NULL,             -- 'review_storage'
  version     text NOT NULL,
  granted_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX consent_account_idx ON reviews.consent_log (account_id);

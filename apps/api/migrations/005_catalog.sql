-- Бараа бүтээгдэхүүн (decision 0012). Хэрэглэгч review үлдээхдээ нэмнэ; name_key-ээр давхардлыг сэргийлнэ.
CREATE SCHEMA IF NOT EXISTS catalog;

CREATE TABLE catalog.products (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name        text NOT NULL CHECK (char_length(name) BETWEEN 2 AND 120),
  name_key    text NOT NULL UNIQUE,          -- skeleton (кирилл/латин нэг), зайгүй: "Nivea Soft" = "нивеа софт"
  brand       text CHECK (brand IS NULL OR char_length(brand) <= 60),
  category    text NOT NULL,                 -- cosmetics | skincare | haircare | perfume | household | electronics | food | other
  created_by  uuid,                          -- auth account (schema хооронд FK тавихгүй)
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX products_category_idx ON catalog.products (category);
CREATE INDEX products_name_idx ON catalog.products (lower(name));

-- Review нь газар эсвэл бараанд. place_id багана нь target-ийн id (газар эсвэл бараа), target_type нь төрөл.
ALTER TABLE reviews.reviews ADD COLUMN target_type text NOT NULL DEFAULT 'place' CHECK (target_type IN ('place', 'product'));
CREATE INDEX reviews_target_type_idx ON reviews.reviews (target_type, created_at DESC);

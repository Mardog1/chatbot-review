-- Хэрэглэгчийн хадгалсан газар (эзэмшигчийн хүсэлт 2026-12-20). Зөвхөн эзэндээ харагдана.
CREATE TABLE IF NOT EXISTS places.saved (
  account_id uuid NOT NULL,
  place_id uuid NOT NULL REFERENCES places.places(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, place_id)
);
CREATE INDEX IF NOT EXISTS saved_account_created_idx ON places.saved (account_id, created_at DESC);

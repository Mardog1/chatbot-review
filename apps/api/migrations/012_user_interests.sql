-- Хэрэглэгчийн сонирхол (эзэмшигчийн хүсэлт 2026-12-21, decision 0017).
-- 1) interests: хэрэглэгч өөрөө сонгосон ангилал, профайл дээр харагдана.
-- 2) interest_signals: chat-ын асуулт, хадгалсан газар, review-ээс анзаарсан ангиллын жин. Хэрэглэгчид харуулахгүй,
--    зөвхөн санал болгоход ашиглана. Chat-ын текст хадгалахгүй, зөвхөн ангиллын нэр + жин (decision 0007 хэвээр).
ALTER TABLE users.profiles ADD COLUMN IF NOT EXISTS personalize boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS users.interests (
  account_id uuid NOT NULL,
  topic text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, topic)
);

CREATE TABLE IF NOT EXISTS users.interest_signals (
  account_id uuid NOT NULL,
  topic text NOT NULL,
  score real NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (account_id, topic)
);

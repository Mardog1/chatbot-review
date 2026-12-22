-- Хаагдсан газрыг нуух, баталгаагүйг доош эрэмбэлэх (decision 0021).
-- status: open | unverified (доош эрэмбэлнэ) | likely_closed, closed (хайлт, жагсаалтаас нууна; газрын хуудас нээгдэнэ).
-- Газрыг устгахгүй: дүрэм буруу байвал status-ийг дахин тооцоход буцаж харагдана.
ALTER TABLE places.places
  ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'open'
    CHECK (status IN ('open', 'unverified', 'likely_closed', 'closed')),
  ADD COLUMN IF NOT EXISTS status_reason text,
  ADD COLUMN IF NOT EXISTS status_at timestamptz;
CREATE INDEX IF NOT EXISTS places_status_idx ON places.places (status);

-- Хэрэглэгчийн мэдэгдэл: "хаагдсан" эсвэл "ажиллаж байна". Нэг хүн нэг газарт нэг санал (сүүлийнх нь хүчинтэй).
CREATE TABLE IF NOT EXISTS places.place_reports (
  place_id uuid NOT NULL REFERENCES places.places(id) ON DELETE CASCADE,
  account_id uuid NOT NULL,
  kind text NOT NULL CHECK (kind IN ('closed', 'open')),
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (place_id, account_id)
);

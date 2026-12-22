-- Газар ажиллаж байгааг батлах шинэ дохио (decision 0028): сүүлийн 6 сарын review, хэрэглэгчийн "ажиллаж байна"
-- мэдэгдэл, компанийн албан ёсны салбарын жагсаалт, утастай хоёр эх сурвалж. Chat баталгаатай газрыг эхэнд гаргана.
ALTER TABLE places.places
  ADD COLUMN IF NOT EXISTS verified_at timestamptz,
  ADD COLUMN IF NOT EXISTS verified_reason text;

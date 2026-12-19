-- "fun" (PC, караоке) ангиллыг 2 болгож салгав: нэг ангилалд нэг төрөл (эзэмшигчийн хүсэлт 2026-12-19).
UPDATE places.places SET category = CASE WHEN kind = 'karaoke_box' THEN 'karaoke' ELSE 'game' END WHERE category = 'fun';

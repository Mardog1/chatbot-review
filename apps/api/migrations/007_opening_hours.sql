-- OSM opening_hours (жишээ "24/7", "Mo-Su 09:00-22:00"). Chat-д 24 цагийн газар хайхад ашиглана.
ALTER TABLE places.places ADD COLUMN IF NOT EXISTS opening_hours text;

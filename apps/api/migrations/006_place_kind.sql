-- Газрын дэд төрөл (OSM tag-ийн утга: dentist, car_wash, hairdresser, atm ...).
-- Нэг ангилал доторх ялгааг ("шүдний эмнэлэг" ба ердийн эмнэлэг) chat-д ашиглана. import-osm дахин ажиллуулахад бөглөгдөнө.
ALTER TABLE places.places ADD COLUMN IF NOT EXISTS kind text;

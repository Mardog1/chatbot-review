# 0008 — Газрын зургийг Google Maps-аар харуулах (эхний ээлж)

- Огноо: 2026-12-19
- Төлөв: Батлагдсан (эзэмшигч "эхний ээлжинд Google Maps" гэж сонгосон)
- Хэн: Claude Code

## Нөхцөл байдал

Эзэмшигч газрын зурагтай холбох ажлыг Google Maps-аар эхлүүлэхийг хүссэн (2026-12-19). Газрын өгөгдөл
маань OpenStreetMap-аас (5332 газар, ODbL). Legal судалгаагаар Google Maps-ийг scrape хийхийг хориглосон;
Places API-ийн агуулгыг (place_id-аас бусдыг) байнга хадгалж болохгүй.

## Шийдвэр

1. Зөвхөн **харуулах** давхаргад Google Maps JavaScript API ашиглана (`@vis.gl/react-google-maps`,
   AdvancedMarker). Газрын өгөгдөл өөрийн PostgreSQL-д (OSM) хэвээр; Google-ээс өгөгдөл татаж хадгалахгүй.
2. Key: `GOOGLE_MAPS_API_KEY` (api container-ийн env, `.env`-д). Browser key тул `GET /api/config/public`-ээр
   browser-т өгнө; Cloud Console-д HTTP referrer (жишээ `http://localhost:8080/*`) ба зөвхөн Maps JavaScript API-аар
   хязгаарлана. `GOOGLE_MAPS_MAP_ID` анхдагч `DEMO_MAP_ID` (production-д өөрийн Map ID).
3. Key-гүй үед апп ажилласаар: зургийн оронд мэдэгдэл, "Google Maps-д нээх", "Чиглэл авах" холбоос
   (Maps URLs, key шаардлагагүй).
4. Хаана: газрын хуудас, chat-ын санал ("Зураг дээр харах"), community-ийн "Газрууд" (Жагсаалт / Зураг).
   Зургийн доор "© OpenStreetMap contributors (ODbL)" харуулна.

## Авч үзсэн хувилбарууд

- MapLibre + OSM tiles (legal судалгааны санал): үнэгүй, гэхдээ эзэмшигч эхний ээлжинд Google Maps сонгосон.
  `PlaceMap` компонент нэг газар төвлөрсөн тул дараа нь солиход хялбар.
- Google Places API-аар газар/үнэлгээ татах: нөхцөлөөр хадгалах хязгаартай, төлбөртэй; одоогоор хэрэггүй.

## Үр дагавар

- Google billing account заавал; Dynamic Maps сард 10,000 ачаалал үнэгүй, хэтэрвэл төлбөртэй. Budget alert тавина.
- CI-д key байхгүй тул E2E нь холбоос ба key-гүй горимыг шалгана; key байвал зураг харагдахыг шалгана.

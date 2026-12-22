# 0009 — Апп доторх газрын зургийг нээлттэй (MapLibre + OpenFreeMap) болгох

- Огноо: 2026-12-19
- Төлөв: Батлагдсан. 0008-ийн "харуулах давхарга"-ыг хэсэгчлэн солино (Google Maps сонголтоор үлдэнэ).
- Хэн: Claude Code

## Нөхцөл байдал

Google Maps JavaScript API-г эзэмшигчийн key-ээр туршихад `BillingNotEnabledMapError` гарсан: Google
интерактив зурагт billing (карт) заавал. Эзэмшигч "оронд нь Google Maps-ийг нээлттэй байдлаар ашиглаж
болох уу" гэж асуусан (2026-12-19). Google-ийн key-гүй, төлбөргүй албан ёсны интерактив зураг байхгүй;
Maps Embed API үнэгүй ч key шаардана, нэг байршил харуулдаг, өөрийн олон тэмдэглэгээ тавьж болохгүй.

## Шийдвэр

1. Апп доторх зураг анхдагчаар **MapLibre GL + OpenFreeMap** (`tiles.openfreemap.org/styles/liberty`):
   key, бүртгэл, төлбөргүй; өгөгдөл нь OpenStreetMap, манай газрын өгөгдөлтэй ижил эх сурвалж.
2. Google Maps-ийг key-гүй **холбоосоор** ашиглана: "Google Maps-д нээх", "Чиглэл авах" (Maps URLs) хэвээр.
3. `MAP_PROVIDER=osm|google` (анхдагч osm). `google` + `GOOGLE_MAPS_API_KEY` (billing-тэй) байвал Google
   зураг руу буцна; `.env`-д key байгаа ч provider osm бол ашиглахгүй.
4. MapLibre worker-ийг build үед `public/maplibre/`-д хуулж, `setWorkerUrl`-ээр заана.

## Авч үзсэн хувилбарууд

- `tile.openstreetmap.org` raster tile: usage policy нь апп-ын хэрэглээнд хязгаартай.
- Google Maps Embed iframe: олон газар, өөрийн marker харуулах боломжгүй.
- Leaflet: raster tile, MapLibre-ээс хуучин; vector style илүү гоё, хурдан.

## Үр дагавар

- Төлбөр, карт шаардлагагүй. OpenFreeMap нь гуравдагч этгээдийн үнэгүй үйлчилгээ; production-д ачаалал
  ихсэвэл OpenFreeMap-ийг өөрөө host хийх эсвэл өөр provider руу `OPEN_STYLE`-ийг солино.
- Attribution: style-ийн OpenFreeMap / OpenMapTiles / OpenStreetMap нэрс зураг дээр харагдана.

# chatbot-review

Монголчуудад зориулсан Reddit шиг community платформ. Ажиллаж байгаа газруудын (ресторан, дэлгүүр,
үйлчилгээ) бодит мэдээлэл, review-г маш амар, хурдан олж авна. Category бүр subreddit шиг салбар,
review бүр upvote, сэтгэгдэлтэй пост. Хэрэглэгч нэвтэрч ороод chatbot-той ярилцах замаар review-гээ
хамгийн хялбараар үлдээнэ. Газруудыг review хийсэн ба хийгдээгүйгээр нь харуулна.

**Эхний дүрэм: хэрэглэгчид маш амар байх.** Зорилго нь өдөр тутмын хэрэглээ болох.

Жишээ: "Бензин хаанаас авах вэ?" гэхэд ойрхон шатахуун түгээх газар, одоо очер их байгаа эсэхийг хэлнэ.
"Энэ нүүрний тос ямар вэ?" гэхэд тухайн бүтээгдэхүүний review-г хэлнэ.
"Надад ойр, өндөр review-тэй хоолны газар өг" гэхэд chatbot хэрэглэгчийн байршлаас ойрхон,
онооны дундаж өндөр газруудыг санал болгоно.

> **Төлөв:** төлөвлөлтийн шат. Хөгжүүлэлт хараахан эхлээгүй, код байхгүй.

## AI болон хөгжүүлэгчид: эхлээд үүнийг унш

Repo-д ажиллаж эхлэхээсээ өмнө [`AGENTS.md`](AGENTS.md)-г уншина. Өөрчлөлт бүрийн дараа
доорх бүртгэлийг шинэчлэх нь заавал:

| Бүртгэл                                          | Юу бичих                        |
| ------------------------------------------------ | ------------------------------- |
| [`docs/log/CHANGELOG.md`](docs/log/CHANGELOG.md) | Update, засвар, deploy          |
| [`docs/log/ROLLBACKS.md`](docs/log/ROLLBACKS.md) | Буцаасан өөрчлөлт ба шалтгаан   |
| [`docs/log/INCIDENTS.md`](docs/log/INCIDENTS.md) | Алдаа, үндсэн шалтгаан, засвар  |
| [`docs/decisions/`](docs/decisions/)             | Архитектур, технологийн шийдвэр |

## Үндсэн урсгал

1. Хэрэглэгч login хийнэ.
2. Chat бичнэ, bot хариулж газар санал болгоно.
3. Bot санал болгосон газрын талаар review асууна.
4. Хариултыг review болгон хадгалахаас өмнө хэрэглэгчид анхааруулж зөвшөөрөл авна.
5. Review хадгалагдаж, бусад хэрэглэгчдэд харагдана.

## Чанарын шаардлага

| Шаардлага       | Зорилт                                                                                    |
| --------------- | ----------------------------------------------------------------------------------------- |
| Зэрэг хэрэглэгч | 300 хүртэл, нэг дор                                                                       |
| Bot-ын хурд     | Эхний үг 1 сек дотор (streaming), бүтэн хариулт 3–5 сек                                   |
| API             | p95 < 300 мс                                                                              |
| Төхөөрөмж       | Эхлээд web, утаснаас хялбар (mobile-first, PWA)                                           |
| Нууцлал         | Login, chat-ыг шифрлэлттэй, мессежийг log-д бичихгүй, chat 7 хоногийн дараа устна         |
| FE              | Dynamic, micro front-end (Next.js Multi-Zones), Tailwind + shadcn/ui, dark mode           |
| Бүртгэл         | Email эсвэл утас OTP-оор заавал баталгаажуулна                                            |
| Review-ийн нэр  | Нэрээ харуулах эсвэл нууцлах (anonymous) сонголт review бүрт                              |
| Хурд            | Pagination, CDN, Redis cache, Lighthouse + k6 budget CI-д (утсаар < 2 сек)                |
| Хамгаалалт      | WAF, rate limit, Turnstile, security header, CI-д dependency/secret/image scan, OWASP ZAP |
| Chat хамгаалалт | Хараалын үг блоклох, утгагүй мессежид LLM-гүй хариулах (token хэмнэлт), rate limit        |

## Архитектур (санал, v0.1)

Дэлгэрэнгүй: [`docs/decisions/0001-architecture-v0.1.md`](docs/decisions/0001-architecture-v0.1.md)

```
Web client ──HTTPS / WebSocket──> API Gateway
                                     │
     ┌──────────┬──────────┬─────────┼──────────┬──────────────┐
     ▼          ▼          ▼         ▼          ▼              ▼
   Auth       User       Chat     Review      Place        Ingestion
 (JWT,      (profile,  (WebSocket, (review,  (газар,       (Google Places
 refresh)   consent)    chatbot)   moderation) category)    API г.м.)
     │          │          │         │          │              │
     └──────────┴──── PostgreSQL (service бүрт тусдаа schema) ─┘
                         Redis (chat pub/sub)
                         NATS JetStream (event bus)
```

| Service     | Үүрэг                                                                                               |
| ----------- | --------------------------------------------------------------------------------------------------- |
| API Gateway | Нэг орох цэг, routing, JWT шалгах, rate limit                                                       |
| Auth        | Бүртгэл, нэвтрэлт, access/refresh token                                                             |
| User        | Профайл, хувийн мэдээллийн зөвшөөрөл (consent)                                                      |
| Chat        | Real time chat, chatbot (LLM): ойролцоох газар санал болгох, review асуух                           |
| Review      | Газар ба бүтээгдэхүүний review, upvote, сэтгэгдэл, feed, moderation                                 |
| Place       | Газар, category, байршлаар хайх (PostGIS), шууд мэдээлэл (очер, хаалттай), review хийсэн/хийгдээгүй |
| Catalog     | Бүтээгдэхүүн, брэнд (гоо сайхны бараа г.м.)                                                         |
| Battle      | Хоёрын аль нь тэмцээн, Elo оноо (нэг товшилтоор өгөгдөл цуглуулах)                                  |
| Ingestion   | Нээлттэй эх сурвалжаас газрын мэдээлэл татах                                                        |

## Шийдвэрлэгдсэн зүйлс

TypeScript, Claude API (Haiku 5.5 санал), OpenStreetMap + Google, анхны хот Улаанбаатар, эхлээд
зөвхөн web. 2 хүний баг тул эхний шатанд 3 deployable (`api`, `chat`, `ingestion`).
Дэлгэрэнгүй: [`docs/decisions/0002-team-and-stack-decisions.md`](docs/decisions/0002-team-and-stack-decisions.md)

## Төлөвлөсөн технологи

Хатуу уяагүй, солих боломжтойгоор сонгоно. Эцсийн сонголт `docs/decisions/`-д бичигдэнэ.

- DB: PostgreSQL (+ PostGIS)
- Real time: WebSocket + Redis pub/sub
- Event bus: NATS JetStream (дараа нь Kafka руу солих боломжтой)
- Container: Docker, local дээр docker compose
- Test: хөгжүүлэлт бүрт E2E test (Playwright), CI-д заавал ногоон
- CI/CD: GitHub Actions

## Хууль эрх зүй

Review цуглуулахаас өмнө хэрэглэгчээс зөвшөөрөл авч хадгална (Монгол Улсын Хүний хувийн мэдээлэл
хамгаалах тухай хууль). Гадны эх сурвалжаас өгөгдөл зөвхөн тэдний үйлчилгээний нөхцөлийн дагуу
албан ёсны API-аар авна.

## Эхлүүлэх (local)

Шаардлага: Docker Desktop (асаалттай), git. Windows, macOS, Linux дээр адилхан.

```bash
git clone -b claude/project-thread-huwo5p https://github.com/Mardog1/chatbot-review.git
cd chatbot-review
docker compose up --build -d --wait
```

| Хаяг                  | Юу вэ                                                |
| --------------------- | ---------------------------------------------------- |
| http://localhost:8080 | Апп: Home, Community (нэвтрэхгүйгээр), chat, бүртгэл |
| http://localhost:8025 | Mailpit: local дээр илгээсэн OTP захидлууд энд ирнэ  |

Зогсоох: `docker compose down` (өгөгдлийг устгах бол `docker compose down -v`).

### Газрын мэдээлэл татах (OpenStreetMap)

```bash
docker compose exec api node dist/scripts/import-osm.js
# OSM-оос хасагдсан / шүүлтэд орохгүй болсон газрыг жагсаах: docker compose exec -e CLEANUP=preview api node dist/scripts/import-osm.js
# (устгах нь CLEANUP=apply, эзэмшигчийн зөвшөөрлөөр; review-тэй, хадгалсан, Overture-той нэгтгэсэн газрыг устгахгүй)
```

Улаанбаатарын хоол, кофе, шатахуун, гоо сайхан (үсчин, массаж, саун), кино, дэлгүүр, эмийн сан, фитнесс/спорт заал,
баар, эмнэлэг, авто үйлчилгээ, банк/ATM, бусад үйлчилгээг (хими цэвэрлэгээ, оёдол, шуудан, оптик г.м.) Overpass API-аас татаж
`places.places`-д хадгална (дахин ажиллуулахад шинэчилнэ). Лиценз ODbL: апп-д OSM-ийн нэрийг харуулна.
Мөн хороолол, автобусны буудал, зах, том төвийн нэрсийг `places.areas`-д татна: chat-д "1-р хороололд
байна", "har horind bn" гэж бичихэд байршлыг эндээс олно (`docs/decisions/0010`). Шинэ нэрс api-д 10 минутын
дотор (эсвэл `docker compose restart api` хийхэд) идэвхжинэ.

Дараа нь түгээмэл нэрсийг (3,4-р хороолол, Сансар, Цирк г.м., `apps/api/src/data/ub-landmarks.ts`) нэмнэ:

```bash
docker compose exec api node dist/scripts/import-landmarks.js
docker compose restart api
```

Overpass 502/504 өгвөл script өөрөө давтана; зөвхөн нэгийг нь татах бол `-e ONLY=areas` эсвэл `-e ONLY=places`.

### Газрын санг нэмэх (Overture Maps Places)

OSM import-ийн **дараа** ажиллуулна. Overture-ийн нээлттэй өгөгдлөөс (CDLA-Permissive-2.0) УБ-ын газруудыг татаж,
OSM-д байгаа газартай таарвал (нэр төстэй, 150 м дотор) нэгтгэж утас, вэб, хаягийг нөхнө, таарахгүйг шинээр нэмнэ
(`docs/decisions/0013`). Сар бүр шинэ release гардаг; дахин ажиллуулахад давхардахгүй.

```bash
docker compose exec api node dist/scripts/import-overture.js
# зөвхөн тоог харах: docker compose exec -e DRY_RUN=1 api node dist/scripts/import-overture.js
# нэг ангиллын газруудыг жагсаах: docker compose exec -e DRY_RUN=1 -e DRY_RUN_CATEGORY=leisure api node dist/scripts/import-overture.js
# Overture-ийн ангилал бүрийн тоо: docker compose exec -e LIST=1 api node dist/scripts/import-overture.js
```

Тохиргоо: `OVERTURE_RELEASE` (анхдагч хамгийн сүүлийнх), `OVERTURE_MIN_CONFIDENCE` (анхдагч 0.5).

Дүрэм өөрчлөгдсөний дараа өмнө тусдаа орсон давхардал, шүүлтэд орохгүй болсон газрыг цэвэрлэхэд:
`-e CLEANUP=preview` (юу өөрчлөгдөхийг тоолж буцаана), дараа нь нөөц авч `-e CLEANUP=apply` (review-тэй газрыг устгахгүй).

### Сүлжээний салбар ба өгөгдөл цэвэрлэх (decision 0018)

Банк, эмийн сан, үүрэн холбооны компаниудын өөрийн сайтаас авсан салбарууд (`apps/api/data/brand-branches.csv`)
OSM, Overture-ийн ДАРАА оруулна. Утас, цаг, хаягийг стандартчилж, УБ-ээс гадуурх, овоорсон цэгийг хасаж, брэндийн нэрээр
(жишээ "ХХБ" = "Худалдаа хөгжлийн банк" = "TDB") 100 м дотор нэгтгэнэ. Талбар бүрийг эх сурвалжийн эрэмбээр сонгоно
(брэндийн сайт > OSM > Overture). Эргэлзээтэй давхардал "шалгах дараалал"-д орно.

```bash
docker compose exec -e DRY_RUN=1 api node dist/scripts/import-branches.js   # тоо, жишээ л харах
docker compose exec api node dist/scripts/import-branches.js
docker compose exec api node dist/scripts/review-merges.js                  # шалгах дараалал (оноогоор)
docker compose exec -e MERGE="<place_id>:<target_id>" api node dist/scripts/review-merges.js   # нэгтгэх
docker compose exec -e REJECT="<place_id>:<target_id>" api node dist/scripts/review-merges.js  # татгалзах
```

### Foursquare OS Places (decision 0029)

OSM, Overture, сүлжээний салбарын ДАРАА. Өгөгдөл repo-д бэлэн (`apps/api/data/foursquare-ub.csv`), token хэрэггүй.
**Анхдагч нь туршилт: санд юу ч бичихгүй.** Зөвхөн Foursquare-д байгаа шинэ газар "Шалгаагүй" болж доор эрэмбэлэгдэнэ.

```bash
docker compose exec -T api node dist/scripts/import-foursquare.js                   # туршилт: нэгтгэх, шинэ, хаагдсаны тоо
docker compose exec -T -e LIST=1 api node dist/scripts/import-foursquare.js         # туршилт, шинэ газар бүрийг жагсаана
docker compose exec -T -e IMPORT=apply api node dist/scripts/import-foursquare.js   # бичнэ: эхлээд нөөц авч, эзэмшигчийн зөвшөөрлөөр
```

CSV-г шинэ release-ээр шинэчлэх (хөгжүүлэгч, Hugging Face token-той):
`HF_TOKEN=... pnpm --filter api exec tsx src/scripts/fetch-foursquare.ts`, дараа нь CSV-г commit хийнэ.

### Хаагдсан газар (decision 0021)

Газрыг устгахгүй, `status` тавина: `likely_closed`/`closed` нь хайлт, chat-аас нуугдана, `unverified` доош орно.
Хэрэглэгч газрын хуудсанд "Хаагдсан" гэж мэдэгдэнэ (2 хүн → нуугдана). Import-ийн дараа:

```bash
docker compose exec api node dist/scripts/check-status.js                 # дохио бүрийн тоо, жишээ (хадгалахгүй)
docker compose exec -e STATUS=apply api node dist/scripts/check-status.js # хадгална
```

### Газрын зураг

Анхдагчаар нээлттэй зураг (MapLibre + OpenFreeMap, OpenStreetMap өгөгдөл) ашиглана: key, төлбөр хэрэггүй.
"Google Maps-д нээх", "Чиглэл авах" холбоос үргэлж ажиллана.

Google-ийн интерактив зураг хэрэгтэй бол (billing заавал) `.env`-д `MAP_PROVIDER=google` болон доорх key:

1. https://console.cloud.google.com дээр project үүсгэж, billing холбоно (budget alert тавиарай).
2. "Maps JavaScript API"-г идэвхжүүлнэ.
3. Credentials → API key. Хязгаарлалт: Websites `http://localhost:8080/*`, API restrictions зөвхөн Maps JavaScript API.
4. `.env`-д `GOOGLE_MAPS_API_KEY=...` бичээд `docker compose up -d --wait`.

Key-гүй үед зургийн оронд "Google Maps-д нээх", "Чиглэл авах" холбоос гарна.

### Chat-д Claude холбох (заавал биш)

Repo root-д `.env` файл үүсгээд (`.env.example`-ийг хуул) `ANTHROPIC_API_KEY=...` бичээд
`docker compose up -d` хийнэ. `.env`-г хэзээ ч commit хийхгүй. Түлхүүргүй үед chat нь Gate
(мэндчилгээ, хараал, утгагүй текст) ба дүрмээр (ойрхон газрын асуулт) token зарцуулахгүй хариулна.

### Log, monitoring, тохиргоо

```bash
docker compose --profile monitoring up -d                                  # Grafana: http://localhost:3001 (admin / admin)
docker compose exec api node dist/scripts/config.js                        # тохиргоо харах, restart-гүй солих
```

Дэлгэрэнгүй: [`docs/monitoring.md`](docs/monitoring.md), [`docs/configuration.md`](docs/configuration.md),
log-ийн стандарт [`docs/logging.md`](docs/logging.md), HTTP API-ийн стандарт [`docs/http-api.md`](docs/http-api.md).

### E2E test

Node 22 ба pnpm хэрэгтэй (`corepack enable`).

```bash
docker compose -f docker-compose.yml -f docker-compose.e2e.yml up --build -d --wait   # тусдаа project chatbot-e2e: http://localhost:8081, Mailpit :8026
pnpm install
pnpm --filter e2e exec playwright install chromium
pnpm e2e
```

Код шалгах (docker шаардахгүй):

```
pnpm format      # Biome: форматлаж, автоматаар засна
pnpm lint        # зөвхөн шалгана (CI-д ажиллана)
pnpm typecheck
pnpm test        # unit тест
```

Redis унасан үеийн шалгалт (E2E-ийн дараа, 8081 stack дээр): `bash e2e/redis-down.sh`.

E2E нь тусдаа docker project (`chatbot-e2e`, өөрийн container, volume, бааз) дээр 8081 порт дээр ажиллана.
Үндсэн апп (http://localhost:8080) зэрэг ажилласаар, "E2E ..." нэртэй тестийн газар тэнд хэзээ ч харагдахгүй.
Claude API дуудахгүй. Зогсоох: `docker compose -f docker-compose.yml -f docker-compose.e2e.yml down`.

## Бүтэц

```
apps/api     Fastify + TypeScript: auth, users, places, reviews, chat модуль; lexicon (хараал, intent)
apps/web     Next.js: home, community, chat, газрын хуудас, профайл, бүртгэл; Tailwind
e2e          Playwright E2E test (утасны дэлгэцээр)
docker-compose.yml   Traefik gateway, PostgreSQL, Redis, Mailpit
```

2-р шат: нэвтрэхгүйгээр үзэх community (шинэ review, ангиллаар газрууд, upvote), chat
(Gate → дүрэм → Claude, газрын санал карт, review үлдээх: од, сэтгэгдэл, нэргүй сонголт,
хадгалах зөвшөөрөл + consent log), OSM import, шинэ дизайн. Chat-ын мессеж серверт хадгалагдахгүй.

1-р шат: email бүртгэл → 6 оронтой OTP → нэвтрэлт, RS256 JWT access token (15 мин),
httpOnly refresh cookie (30 хоног, rotation + дахин ашиглалт илрүүлэх), `/users/me`, rate limit,
security header. Утасны (SMS) OTP нь SMS үйлчилгээ сонгосны дараа нэмэгдэнэ.

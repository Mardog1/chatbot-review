# 0001 — Microservice архитектур v0.1

- Огноо: 2026-12-19
- Төлөв: Санал (эзэмшигч батлаагүй). Эзэмшигчийн шийдвэрүүд: `0002-team-and-stack-decisions.md`
- Хэн: Claude Code (margad orhon-ий хүсэлтээр)
- Дэлгэрэнгүй баримт: [Review chatbot платформын microservice архитектур (v0.1)](https://claude.ai/artifact/BBXgkcEGHBA13yaVf6bmtG)

## Нөхцөл байдал

Монголчуудад зориулсан Reddit шиг community платформ: газруудын мэдээлэл, review-г амар, хурдан
авах. Review-г chat-аар хялбар цуглуулна. Нэвтрэлт, token, real time chat заавал.
Ирээдүйд томрох тул технологийг хатуу уяхгүй, deploy ба update хялбар байх ёстой.

## Шийдвэр

- Service-үүд: API Gateway, Auth, User, Chat (WebSocket), Review, Place/Category, Ingestion.
  Notification дараагийн шатанд. Review service нь upvote, сэтгэгдэл, feed-ийг хариуцаж, ачаалал
  өсвөл Community/Feed service болж сална. Feed-ийг Redis-д cache хийнэ.
- PostgreSQL: нэг cluster, service бүрт тусдаа schema + DB role. Place-д PostGIS.
- Auth: RS256 JWT access token (15 мин) + httpOnly cookie доторх refresh token (30 хоног, rotation).
  Service бүр JWKS-ээр өөрөө шалгана.
- Chatbot: Chat service доторх Assistant модуль. LLM (adapter-аар солих боломжтой) хэрэглэгчийн
  хүсэлтээс category, зай, онооны шүүлтүүр гаргаж Place service-ийн байршлын хайлтыг tool болгон
  дуудна. LLM зөвхөн буцсан газруудаас санал болгоно. Байршлыг хадгалахгүй.
- Real time: Chat service + Redis pub/sub, хэвтээ тэлэлттэй.
- Service хооронд: event (NATS JetStream, outbox pattern), шаардлагатай үед дотоод REST.
  Bus-ийг interface-ээр дамжуулж Kafka руу солих боломжтой.
- Ingestion: Google Places API (албан ёсны, нөхцөлийн дагуу), Facebook group-ийг автоматаар
  татахгүй (Groups API 2024 онд хаагдсан), гараар/түншээр оруулах.
- Хувийн мэдээлэл: Монгол Улсын Хүний хувийн мэдээлэл хамгаалах тухай хуулийн дагуу review
  цуглуулахаас өмнө consent авч хадгална.
- Чанар: зэрэг 300 хэрэглэгч, bot-ын эхний үг 1 сек дотор (LLM streaming), API p95 < 300 мс,
  mobile-first web (PWA). Chat мессежийг column-level шифрлэлтээр хадгалж, log-д бичихгүй, 7 хоногийн
  дараа устгана (`0002`-ийг үз). Review хадгалахаас өмнө хэрэглэгчид анхааруулж зөвшөөрөл авна.
- FE: Next.js + Tailwind + shadcn/ui, dark mode, MapLibre GL.
- Бүх service Docker container, docker compose-оор local, CI-д E2E test (Playwright) заавал.

## Авч үзсэн хувилбарууд

- Monolith: эхлэхэд хурдан ч эзэмшигч microservice-ийг шаардсан.
- Service бүрт тусдаа DB instance: эхний үед зардал, ажиллуулалт өндөр. Schema-аар тусгаарлаад
  дараа нь салгана.
- Kafka: эхний ачаалалд хэт хүнд.

## Үр дагавар

Эхний шатанд 7 service-ийг нэг жижиг баг ажиллуулна. Ачаалал өсөхөд schema-г тусдаа instance
руу, NATS-ыг Kafka руу кодын логик өөрчлөхгүй шилжүүлнэ.

# chatbot-review

Харилцагчаас chat-аар дамжуулан газрын (ресторан, дэлгүүр, үйлчилгээ) review цуглуулах платформ.
Хэрэглэгч нэвтэрч ороод chatbot-той ярилцаж review үлдээнэ. Газруудыг category-гоор, review хийсэн
ба хийгдээгүйгээр нь харуулна.

> **Төлөв:** төлөвлөлтийн шат. Хөгжүүлэлт хараахан эхлээгүй, код байхгүй.

## AI болон хөгжүүлэгчид: эхлээд үүнийг унш

Repo-д ажиллаж эхлэхээсээ өмнө [`AGENTS.md`](AGENTS.md)-г уншина. Өөрчлөлт бүрийн дараа
доорх бүртгэлийг шинэчлэх нь заавал:

| Бүртгэл | Юу бичих |
| --- | --- |
| [`docs/log/CHANGELOG.md`](docs/log/CHANGELOG.md) | Update, засвар, deploy |
| [`docs/log/ROLLBACKS.md`](docs/log/ROLLBACKS.md) | Буцаасан өөрчлөлт ба шалтгаан |
| [`docs/log/INCIDENTS.md`](docs/log/INCIDENTS.md) | Алдаа, үндсэн шалтгаан, засвар |
| [`docs/decisions/`](docs/decisions/) | Архитектур, технологийн шийдвэр |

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

| Service | Үүрэг |
| --- | --- |
| API Gateway | Нэг орох цэг, routing, JWT шалгах, rate limit |
| Auth | Бүртгэл, нэвтрэлт, access/refresh token |
| User | Профайл, хувийн мэдээллийн зөвшөөрөл (consent) |
| Chat | Real time chat, review асуух chatbot урсгал |
| Review | Review хадгалах, шалгах, онооны дундаж |
| Place | Газар, category, хайлт, review хийсэн/хийгдээгүй төлөв |
| Ingestion | Нээлттэй эх сурвалжаас газрын мэдээлэл татах |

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

## Эхлүүлэх

Код бичигдсэний дараа local дээр ажиллуулах заавар энд нэмэгдэнэ.

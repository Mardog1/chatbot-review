# HTTP API-ийн стандарт

Бүх route-д адил үйлчилнэ. Хэрэгжүүлсэн газар: `apps/api/src/http-standard.ts`, `errors.ts`. Тест: `e2e/tests/http-standard.spec.ts`.

## Алдаа

Бие нь үргэлж `{ "error": "<код>" }`. `validation` үед нэмэлтээр `fields`. Клиент текстээр биш, кодоор шийднэ.

| Status | Код                                                     | Хэзээ                                                             |
| ------ | ------------------------------------------------------- | ----------------------------------------------------------------- |
| 400    | `validation`, `invalid_json`, `profanity`, модулийн код | Оролт буруу. NUL тэмдэгт (`\u0000`) мөн адил                      |
| 401    | `unauthorized`, `invalid_credentials` г.м.              | Нэвтрээгүй. `WWW-Authenticate: Bearer` дагалдана                  |
| 403    | `csrf`, `email_not_verified`                            | Танигдсан ч зөвшөөрөлгүй                                          |
| 404    | `not_found`, `place_not_found` г.м.                     | Байхгүй, эсвэл өөр хүнийх (байгаа эсэхийг хэлэхгүй)               |
| 405    | `method_not_allowed`                                    | Зам бий, method буруу. `Allow` дагалдана                          |
| 409    | `email_taken`, `password_required` г.м.                 | Одоогийн төлөвтэй зөрчилдсөн                                      |
| 413    | `payload_too_large`                                     | Бие 32 KB-аас том (`/chat` 96 KB)                                 |
| 415    | `unsupported_media_type`                                | `application/json` биш                                            |
| 429    | `rate_limited`, `chat_rate_limited` г.м.                | Хязгаар хэтэрсэн. Хугацаа мэдэгдэж байвал `Retry-After` (секунд)  |
| 500    | `internal`                                              | Манай алдаа. Дэлгэрэнгүй нь зөвхөн log-д, `x-request-id`-аар олно |

## Амжилт

- Шинээр үүсгэвэл 201, байсныг шинэчилбэл 200, буцаах зүйлгүй бол 204.
- `cache-control`: тавиагүй бол автоматаар `no-store`. Зөвхөн хүн бүрд ижил хариуд route өөрөө `public, max-age=...` тавина.
  Нэвтэрсэн хүнээс хамаарах талбартай (`saved`, `mine`) хариуг хэзээ ч `public` болгохгүй.

## Шинэ route нэмэхэд

- Оролтыг zod-оор шалгана, эрхийг `app.requireAuth`, эзэмшлийг SQL-ийн нөхцөлд (`AND account_id = $2`) шалгана.
- Бичдэг route-д `preHandler: [app.requireAuth, opts.limitWrites]`.
- Transaction дотор зөвхөн `tx`-ээр query хийнэ (INCIDENTS 2026-12-22).

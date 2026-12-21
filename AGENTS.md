# AGENTS.md — AI болон хөгжүүлэгчид зориулсан заавар

Энэ файлыг ямар ч AI хэрэгсэл (Claude Code, Cursor, Copilot, Codex, Gemini гэх мэт) болон хүн
repo-д ажиллаж эхлэхээсээ өмнө уншина. Бусад AI-ийн тохиргооны файлууд (`CLAUDE.md`,
`.github/copilot-instructions.md`, `.cursorrules`) зөвхөн энэ файл руу заана.

## Төсөл

Монголчуудад зориулсан Reddit шиг платформ: газруудын мэдээлэл, review-г амар, хурдан авах.
Chatbot газар санал болгож, review-г chat-аар цуглуулна. Microservice backend
(auth, user, chat real time, review, place/category, ingestion), PostgreSQL, web frontend.
Архитектурын төлөвлөгөө: `docs/decisions/0001-architecture-v0.1.md`.

**Төлөв (2026-12-19):** 1-р шат (бүртгэл, OTP, нэвтрэлт, token), 2-р шат (community, chat, review, upvote, OSM import, шинэ дизайн), газрын зураг (анхдагч нээлттэй MapLibre + OpenFreeMap `docs/decisions/0009`, Google Maps сонголтоор `0008`) хийгдсэн. Chat одоогоор api доторх модуль, HTTP NDJSON урсгал (`docs/decisions/0007`). Байршлыг chat-аар асууж, бичсэн газрын нэрээр тогтооно (`0010`, `0011`). Бараа бүтээгдэхүүний каталог, review, chat-д санал (`0012`). Газрын сан OSM + Overture Places нэгтгэл (`0013`). Chat-ын цэвэрхэн хүрээ (`0014`). "Зугаа цэнгэл" ангилал, хадгалсан газар, миний review (`0015`). Бүх хуудсанд ижил "app" хүрээ (`0016`). Хэрэглэгчийн сонирхол (`0017`). Яаралтай тусламжийн таних, AI давхар шалгалт (`0019`). Кодын стандарт Biome (`0020`). Ажиллуулах, тест хийх заавар `README.md`-д.

## Код бичих дүрэм

- Commit хийхээс өмнө `pnpm format`, `pnpm lint`, `pnpm typecheck`, `pnpm test`. CI-д мөн адил. Стандарт: `docs/decisions/0020`.
- Файл нэг үүрэгтэй: route/хуудас угсарна, логик нь тусдаа модуль/hook. Хуулж тавихын өмнө `geo.ts`, `errors.ts`, `db.ts` (`withTransaction`), web-ийн `lib/storage.ts`, `components/{nav,tabs,overlay}.tsx`-ийг хар.
- Яаралтай тусламжийн дүрэм, skeleton, ангилал api ба web-д хуулбартай: хоёуланг нь хамт өөрчилнө (`apps/api/test/shared-rules.test.ts` шалгана).
- Модуль бүр (`apps/api/src/modules/<нэр>`) өөрийн PostgreSQL schema-тай. Өөр модулийн хүснэгтэд шууд хандахгүй, interface эсвэл event ашиглана.
- Шинэ migration: `apps/api/migrations/NNN_<нэр>.sql`, өмнөхийг засахгүй.
- Нууц үг, token, OTP, chat-ын агуулгыг log-д бичихгүй.
- Шинэ боломж бүрт `e2e/tests`-д E2E test нэмнэ.
- Хараалын үг, intent-ийн түлхүүр үгийг `apps/api/src/lexicon/`-д skeleton (латин) хэлбэрээр нэмнэ.
- `E2E_SEED=true`-г production-д хэзээ ч асаахгүй.
- E2E нь тусдаа docker project `chatbot-e2e` (http://localhost:8081) дээр ажиллана; үндсэн stack (8080)-ийг хэзээ ч E2E тохиргоогоор солихгүй.

## Заавал дагах дүрэм: бүртгэл хөтлөх

Өөрчлөлт бүрийн дараа доорх бүртгэлүүдийг **нэг commit дотор** шинэчилнэ. Дараагийн AI эсвэл
хүн өмнөх контекстгүйгээр юу болсныг эндээс ойлгох ёстой.

| Юу болсон                                        | Хаана бичих                                                  |
| ------------------------------------------------ | ------------------------------------------------------------ |
| Шинэ боломж, засвар, тохиргооны өөрчлөлт, deploy | `docs/log/CHANGELOG.md`                                      |
| Rollback (код, migration, deploy буцаасан)       | `docs/log/ROLLBACKS.md` + `CHANGELOG.md`-д нэг мөр           |
| Алдаа, эвдрэл, тест унасан шалтгаан ба засвар    | `docs/log/INCIDENTS.md`                                      |
| Архитектур, технологийн шийдвэр                  | `docs/decisions/NNNN-<нэр>.md` (`0000-template.md`-ийг хуул) |

Бичихдээ:

- Хамгийн шинэ бичлэг дээр байна. Огноо `YYYY-MM-DD`, Улаанбаатарын цагаар.
- Хэн хийсэн: хүний нэр эсвэл AI хэрэгслийн нэр (жишээ: `Claude Code`, `Cursor`).
- Холбогдох commit hash, PR, branch-ийг заавал дурд.
- "Яагаад" гэдгийг бич. "Юу" нь diff-ээс харагддаг, шалтгаан нь харагддаггүй.
- Хуучин бичлэгийг устгахгүй, засахгүй. Буруу байсан бол шинэ бичлэгээр залруул.

## Ажил эхлэхээс өмнө

1. Энэ файлыг уншина.
2. `docs/log/CHANGELOG.md`, `docs/log/INCIDENTS.md`-ийн сүүлийн 10 бичлэгийг уншина.
3. Хамаарах `docs/decisions/` файлыг уншина. Батлагдсан шийдвэрийг өөрчлөх бол шинэ decision бичнэ.

## Бусад дүрэм

- Хөгжүүлэлт бүрт E2E test нэмэх ба CI-д ногоон байх ёстой.
- Нууц түлхүүр, `.env` файлыг commit хийхгүй.
- `main` руу шууд push хийхгүй, PR-аар орно.

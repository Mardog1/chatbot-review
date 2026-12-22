# 0006 — Хурд, cache, хамгаалалтын давхарга

- Огноо: 2026-12-19
- Төлөв: Санал (эзэмшигчийн шаардлагаар)
- Хэн: Claude Code (margad orhon-ий шаардлагаар)

## Нөхцөл байдал

Эзэмшигч: хэт их өгөгдөл харуулж удаашруулахаас зайлсхийх, cache болон хурд нэмэх, хамгаалалтыг сайжруулах.

## Шийдвэр

**Хурд ба cache**

- Жагсаалт бүр cursor pagination (20), infinite scroll; bot 3–5 санал; API зөвхөн хэрэгтэй талбар.
- CDN (CloudFront эсвэл Cloudflare): JS/CSS, WebP/AVIF зураг, map tile.
- HTTP: нийтийн хуудас `stale-while-revalidate` + ETag; хувийн өгөгдөл `private, no-store`.
- Redis: газрын хайлт (байршлыг ~200 м торд бөөрөнхийлж), дундаж оноо, Elo, feed, live status.
  Event-ээр (`review.created` г.м.) cache шинэчилнэ.
- Bot: Gate-ийн LLM-гүй хариулт, intent + байршлын торын хариултын богино cache, Claude prompt caching.
- DB: GiST/GIN index, урьдчилан тооцсон тоо/дундаж, удаан query (>100 мс) лог, хэрэгтэй үед read replica.
- FE: zone бүрийн code splitting, газрын зураг lazy load, virtual scroll, streaming SSR, Brotli.
- Зорилт: утсаар анхны ачаалалт < 2 сек, zone бүрийн JS < 200 KB. CI-д Lighthouse + k6 budget, хэтэрвэл PR болино.

**Хамгаалалт**

- CDN + WAF (DDoS, bot), сервер/DB private subnet.
- Gateway: IP + хэрэглэгчээр rate limit, бүртгэл/OTP/login-д Cloudflare Turnstile, хүсэлтийн хэмжээний хязгаар.
- Security header (CSP, HSTS г.м.), httpOnly cookie, CSRF.
- Оролт бүр zod-оор шалгах, parameterized SQL, объект бүрт эрх шалгалт.
- Хувийн өгөгдлийг нийтийн cache-д хадгалахгүй.
- Модуль бүр хамгийн бага эрхтэй DB role, шифрлэлт (at rest + TLS).
- CI: Dependabot, `npm audit`, Trivy, gitleaks, staging дээр OWASP ZAP. Алдаа олдвол PR болино.
- Хяналт: нэвтрэлтийн амжилтгүй оролдлого, rate limit хэтрэлтэд alert.

## Үр дагавар

Cache шинэчлэлтийн логик (event → invalidation) нэмэгдэнэ, буруу бол хуучин өгөгдөл харагдах эрсдэлтэй:
E2E test-ээр шалгана. Эзэмшигчийн DevOps/QA туршлагад тохирох CI хамгаалалтын хэрэгслүүд олон.

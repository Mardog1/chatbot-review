# Log-ийн стандарт

Бүх service (одоо `api`, `web`; дараа нь `chat`, `ingestion` г.м.) энэ стандартаар бичнэ. Шийдвэр: `docs/decisions/0024`.
Log-ийг хаанаас харах: `docs/monitoring.md`.

## Хэлбэр

stdout руу, мөр бүр нэг JSON. Файлд бичихгүй, өөрөө Loki руу илгээхгүй: Alloy бүх container-аас цуглуулна.

| Талбар       | Заавал | Утга                                                                               |
| ------------ | ------ | ---------------------------------------------------------------------------------- |
| `time`       | тийм   | ISO 8601, UTC                                                                      |
| `level`      | тийм   | `fatal` `error` `warn` `info` `debug` `trace`                                      |
| `service`    | тийм   | compose дахь service-ийн нэр                                                       |
| `env`        | тийм   | `local`, `e2e`, `production` (`APP_ENV`)                                           |
| `version`    | тийм   | ажиллаж буй хувилбар (`APP_VERSION`, ихэвчлэн commit hash)                         |
| `event`      | тийм   | юу болсон: `хэсэг.үйлдэл`, жижиг үсгээр, тогтмол (`chat.answered`)                 |
| `msg`        | тийм   | хүнд зориулсан богино, **тогтмол** текст; утгыг талбарт тавина                     |
| `request_id` | хүсэлт | хариуны `x-request-id` header-тэй ижил; нэг хүсэлтийн бүх мөрийг холбоно           |
| `err`        | алдаа  | `type`, `message`, `code`, `status`, `table`, `constraint`, `stack`; өөр юу ч үгүй |

Бусад талбар `snake_case`, хэмжих нэгжээ нэрэндээ агуулна (`duration_ms`).

## Түвшин

- `fatal`: процесс унасан. `error`: хүсэлт биелээгүй, засах хэрэгтэй. `warn`: ажилласан ч анхаарах (хязгаар хэтэрсэн, туслах үйлдэл бүтэлгүй).
- `info`: хэвийн үйл явц. `debug`: зөвхөн алдаа хайхад; түр асаах: `config.js set LOG_LEVEL debug` (`docs/configuration.md`).

## Хэзээ ч бичихгүй

Chat-ын текст, хайлтын үг, байршил, email, утас, нэр, IP, user-agent, хэрэглэгчийн id, нууц үг, OTP, token, cookie, API түлхүүр.
Decision 0007-гоор chat серверт хадгалагддаггүй гэж хэрэглэгчид амласан; log ч бас хадгалалт.

- URL биш route-ийн загварыг бичнэ (`/places/:id`): query-д байршил, хайлт байдаг.
- `observability/scrub.ts` нь санамсаргүй орсон email, token, координат, утсыг далдална. Энэ бол сүүлчийн хамгаалалт, найдах зүйл биш.
- `e2e/tests/observability.spec.ts` жинхэнэ log-ийг уншиж шалгадаг.

## Кодод

```ts
app.log.warn({ event: "interests.save_failed", err, kind }, "interest signal not saved");
```

- Хүсэлт бүрийн `http.request.completed` мөр, metric автоматаар бичигдэнэ (`observability/http.ts`): route дотор давхардуулахгүй.
- `console.log`-ийг зөвхөн гараар ажиллуулдаг `scripts/`-д ашиглана.

## Шинэ service нэмэхэд

1. Node бол `apps/api/src/observability/`-ийг ашиглана (хоёр дахь backend service гарахад `packages/` руу зөөнө). Өөр хэл бол дээрх хүснэгтийг дагана.
2. Дотоод дуудлагад `x-request-id` header-ийг дамжуулна.
3. `/metrics`-ийг тусдаа порт дээр гаргаж, compose-д `monitoring.metrics.port=<порт>` label тавина.
4. Monitoring-д өөр тохиргоо хэрэггүй: log, metric өөрөө цуглана.

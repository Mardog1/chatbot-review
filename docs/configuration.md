# Тохиргоо

Утгын дараалал: **бааз (ажиллаж байхад) → env / `.env` → кодын анхдагч**. Шийдвэр: `docs/decisions/0024`.

## Restart-гүй өөрчлөх

```bash
docker compose exec api node dist/scripts/config.js                        # жагсаалт, одоогийн утга
docker compose exec api node dist/scripts/config.js set CHAT_PER_MIN 30
docker compose exec api node dist/scripts/config.js reset CHAT_PER_MIN     # .env-ийн утга руу буцаах
docker compose exec api node dist/scripts/config.js history                # хэн, хэзээ, юуг
```

10 секундын дотор үйлчилнэ (`SETTINGS_REFRESH_SEC`). Буруу утгыг команд хүлээж авахгүй. Өөрчлөлт бүр `config.changed` log болно.
Хэн өөрчилснийг тэмдэглэх: `docker compose exec -e CONFIG_BY=margad api ...`.

| Нэр                         | Анхдагч            | Юу                                                                            |
| --------------------------- | ------------------ | ----------------------------------------------------------------------------- |
| `LOG_LEVEL`                 | `info`             | Log-ийн түвшин                                                                |
| `RATE_LIMIT_GLOBAL_PER_MIN` | `120`              | Нэг IP-ээс минутад ирэх хүсэлт                                                |
| `RATE_LIMIT_AUTH_PER_MIN`   | `10`               | Нэг IP-ээс минутад нэвтрэх, бүртгүүлэх оролдлого                              |
| `LOGIN_PER_ACCOUNT_15MIN`   | `30`               | Нэг email-ээр 15 минутад нэвтрэх оролдлого (бүх IP-ээс нийлээд)               |
| `WRITES_PER_10MIN`          | `120`              | Нэг хэрэглэгч 10 минутад бараа, review, санал, мэдэгдэл бичих тоо             |
| `CHAT_PER_MIN`              | `20`               | Нэг хэрэглэгчийн минутад бичих мессеж                                         |
| `CHAT_LLM_PER_DAY`          | `100`              | Нэг хэрэглэгчид өдөрт Claude-ээр хариулах тоо                                 |
| `CHAT_LLM_ENABLED`          | `true`             | `false`: Claude-ийн хариултыг унтраана. Яаралтай тусламжийн AI шалгалт хэвээр |
| `CLAUDE_MODEL`              | `claude-haiku-5-5` | Claude-ийн model. **Төлбөрт нөлөөлнө**                                        |
| `MAP_PROVIDER`              | `osm`              | `osm` эсвэл `google`. Browser 5 минут хадгалдаг                               |

## Restart шаардах

Холболтын хаяг, түлхүүр, порт: `DATABASE_URL`, `REDIS_URL`, `SMTP_*`, `MAIL_FROM`, `ANTHROPIC_API_KEY`, `JWT_PRIVATE_KEY`,
`OTP_PEPPER`, `COOKIE_SECURE`, `WEB_PORT`, `APP_ENV`, `APP_VERSION`. `.env`-д бичээд `docker compose up -d` (дахин build хэрэггүй).
**Нууц утгыг баазад хийдэггүй**: команд ч зөвшөөрөхгүй.

## Production-д гаргахад

`APP_ENV=production` тавина. `APP_ENV` нь `local`, `dev`, `e2e`-ээс өөр үед доорх утга аюултай бол API асахгүй, аль нь болохыг log-д хэлнэ:
`OTP_PEPPER` (жишээ утга биш, санамсаргүй), `JWT_PRIVATE_KEY` (заавал), `COOKIE_SECURE=true`, `E2E_SEED=false`.
Баазын `chatbot:chatbot` нууц үг, `GRAFANA_ADMIN_PASSWORD`-ийг гараар солино (автоматаар шалгахгүй).

## Шинэ тохиргоо нэмэх

`apps/api/src/settings/definitions.ts`-д нэр, төрөл, хязгаар, тайлбар; `config.ts`-д анхдагч утга; `docker-compose.yml`-д env.
Кодод `settings.current.НЭР`-ийг **хэрэглэх мөчид нь** уншина, хувьсагчид хадгалж авахгүй.

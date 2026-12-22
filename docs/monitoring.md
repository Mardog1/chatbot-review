# Log харах, monitoring

Бүгд нээлттэй эх, өөрийн компьютер дээр ажиллана; өгөгдөл гадагш явахгүй.

```
api, web, gateway, postgres, redis ──> Alloy ──> Loki (log, 14 хоног)          ──> Grafana ──> alert email
                                            └──> Prometheus (metric, 15 хоног, ≤1 GB) ──┘
```

## Асаах

```bash
docker compose --profile monitoring up -d
```

http://localhost:3001, нэвтрэх нэр `admin`, нууц үг `.env`-ийн `GRAFANA_ADMIN_PASSWORD` (анхдагч `admin`).
Үргэлж хамт асаах бол `.env`-д `COMPOSE_PROFILES=monitoring`. Унтраах:
`docker compose --profile monitoring stop grafana loki prometheus alloy` (апп үргэлжлүүлэн ажиллана).

Анх татахад image-үүд ойролцоогоор 3.5 GB диск эзэлнэ. Санах ой ойролцоогоор 700 MB.

## Юу байгаа

- **Ерөнхий байдал**: service-үүд ажиллаж байгаа эсэх, хүсэлт, алдаа, хурд, chat-ын эх сурвалж, Claude-ийн token, санах ой, диск.
- **Log хайх**: service, түвшин, `request_id`, текстээр. Хэрэглэгч алдаа мэдээлбэл browser-ийн Network хэсгээс хариуны `x-request-id`-г авч хайна.
- Explore → Loki дээр чөлөөт хайлт: `{service="api"} | json | status >= 500`, `{service="api"} | json | event="chat.answered" | duration_ms > 3000`

## Alert

`infra/monitoring/grafana/provisioning/alerting/rules.yml`: service унасан, бааз/Redis унасан, 5xx олширсон, API удааширсан,
Claude API алдаа, диск дүүрч байгаа. Email `ALERT_EMAIL` руу явна. Local дээр бодит email явахгүй: Mailpit (http://localhost:8025)-д ирнэ.
Бодит email авахын тулд `.env`-д `SMTP_HOST`, `SMTP_PORT`, `ALERT_FROM`, `ALERT_EMAIL`-ийг тохируулна.

Monitoring апптай нэг компьютер дээр ажилладаг тул компьютер өөрөө унтарвал alert ирэхгүй. Production-д гаднаас шалгагч нэмэх хэрэгтэй.

## Сервер дээр

Grafana зөвхөн `127.0.0.1`-д нээгдэнэ. SSH tunnel-ээр: `ssh -L 3001:localhost:3001 <сервер>`. `GRAFANA_ADMIN_PASSWORD`-ийг заавал солино.

## Тэмдэглэл

- Alloy (Traefik шиг) Docker socket-ийг уншдаг: container-уудыг олох, log авахад хэрэгтэй.
- Mailpit-ийн log-ийг email хаягтай тул цуглуулахгүй. Monitoring-ийн өөрийн log: `docker compose logs alloy`.
- "Диск" нь Windows дээр Docker-ийн виртуал дискийг хэмждэг, `C:`-г биш.

#!/usr/bin/env bash
# Redis унасан, гацсан, сэргэсэн үед апп хурдан хариулсаар, оролдлогын хязгаар ажилласаар байгааг шалгана.
# E2E stack (http://localhost:8081) дээр, Playwright-ийн ДАРАА ажиллуулна: бусад тестийн үед Redis-ийг унтрааж болохгүй.
set -euo pipefail
API=http://localhost:8081/api
MAX_SEC=2
cd "$(dirname "$0")/.."
redis() { docker compose -f docker-compose.yml -f docker-compose.e2e.yml "$1" redis >/dev/null 2>&1; }
trap 'redis unpause || true; redis start' EXIT

expect_fast() {
  local out
  for path in config/public readyz places?limit=1; do
    out=$(curl -s -o /dev/null -m "$MAX_SEC" -w '%{http_code} %{time_total}' "$API/$path") || true
    echo "$1: /$path $out"
    [[ $out == 200* ]] || { echo "FAIL: $1 үед /$path 200 хариулсангүй"; exit 1; }
  done
}
ready() { curl -s -m "$MAX_SEC" "$API/readyz"; }

expect_fast "redis ажиллаж байна"

redis stop
expect_fast "redis унтарсан"
[[ $(ready) == *degraded* ]] || { echo "FAIL: /readyz degraded биш: $(ready)"; exit 1; }

# E2E-д нэвтрэлт минутад 200 (docker-compose.e2e.yml). Хоосон биетэй хүсэлт ч тоологдоно.
codes=$(seq 230 | xargs -P 10 -I{} curl -s -o /dev/null -m 5 -w '%{http_code}\n' -X POST "$API/auth/login" \
  -H 'content-type: application/json' -d '{}' | sort | uniq -c)
echo "redis унтарсан үед 230 нэвтрэх оролдлого:" $codes
grep -q ' 429' <<<"$codes" || { echo "FAIL: Redis-гүй үед оролдлогын хязгаар ажиллахгүй байна"; exit 1; }

redis start
for _ in $(seq 20); do [[ $(ready) == *'"ready"'* ]] && break; sleep 1; done
[[ $(ready) == *'"ready"'* ]] || { echo "FAIL: Redis сэргэсний дараа дахин холбогдсонгүй"; exit 1; }

redis pause
expect_fast "redis гацсан"
redis unpause
echo OK

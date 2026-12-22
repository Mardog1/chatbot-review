import { execFileSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { randomUbPoint, signUp } from "./helpers";

// Log-ийн стандарт (docs/logging.md), динамик тохиргоо (docs/configuration.md), monitoring (docs/monitoring.md).

const docker = (...args: string[]) => execFileSync("docker", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
const apiLogs = () => docker("logs", "--since", "10m", "chatbot-e2e-api-1").split("\n").filter(Boolean);
const config = (...args: string[]) =>
  docker("exec", "-e", "CONFIG_BY=e2e", "chatbot-e2e-api-1", "node", "dist/scripts/config.js", ...args);

test("log: стандарт JSON, request_id-аар олдоно, хувийн мэдээлэлгүй", async ({ request }) => {
  const { email, token } = await signUp(request);
  const point = randomUbPoint();
  const secret = `нууцүг${Date.now()}`;
  const nearby = await request.get(
    `/api/places?lat=${point.latitude}&lng=${point.longitude}&q=${encodeURIComponent(secret)}`,
  );
  expect(nearby.ok()).toBe(true);
  const chat = await request.post("/api/chat", {
    headers: { authorization: `Bearer ${token}` },
    data: { messages: [{ role: "user", content: `ойрхон кофе шоп ${secret}` }] },
  });
  const chatId = chat.headers()["x-request-id"];
  expect(chatId).toBeTruthy();

  await expect.poll(() => apiLogs().filter((l) => l.includes(chatId!)).length).toBeGreaterThanOrEqual(2);
  const raw = apiLogs();
  const lines = raw.map((l) => JSON.parse(l) as Record<string, unknown>);
  for (const line of lines)
    for (const field of ["time", "level", "service", "env", "version", "event", "msg"])
      expect(line, JSON.stringify(line)).toHaveProperty(field);

  const ofChat = lines.filter((l) => l.request_id === chatId);
  expect(ofChat.map((l) => l.event)).toEqual(expect.arrayContaining(["chat.answered", "http.request.completed"]));
  expect(ofChat.find((l) => l.event === "http.request.completed")).toMatchObject({ route: "/chat", status: 200 });

  const all = raw.join("\n");
  for (const personal of [email, secret, encodeURIComponent(secret), String(point.latitude), token])
    expect(all.includes(personal), `log-д орсон: ${personal}`).toBe(false);
});

test("browser-ийн алдаа серверийн log-д ирнэ", async ({ page }) => {
  await page.goto("/login");
  const sent = page.waitForResponse("**/api/client-errors");
  const marker = `E2E алдаа ${Date.now()}`;
  await page.evaluate((m) => {
    setTimeout(() => {
      throw new TypeError(m);
    });
  }, marker);
  const res = await sent;
  expect(res.status()).toBe(204);
  const line = apiLogs().find((l) => l.includes(marker));
  expect(JSON.parse(line!)).toMatchObject({ event: "client.error", error_type: "TypeError", page: "/login" });
});

test("тохиргоог restart-гүй өөрчилж, буцаана", async ({ request }) => {
  const limit = async () => (await request.get("/api/config/public")).headers()["x-ratelimit-limit"];
  const before = await limit();
  const next = before === "2345" ? "2346" : "2345";
  try {
    config("set", "RATE_LIMIT_GLOBAL_PER_MIN", next);
    await expect.poll(limit).toBe(next);
    expect(config("history")).toContain(`→ ${next}  [e2e]`);
  } finally {
    config("reset", "RATE_LIMIT_GLOBAL_PER_MIN");
  }
  await expect.poll(limit).toBe("2000");
  expect(() => config("set", "CHAT_PER_MIN", "abc")).toThrow();
  expect(() => config("set", "ANTHROPIC_API_KEY", "x")).toThrow();
});

test("metric гадагш нээгдээгүй", async ({ request }) => {
  const res = await request.get("/api/metrics");
  expect(res.status()).toBe(404);
});

test.describe("monitoring stack", () => {
  const grafana = process.env.GRAFANA_URL;
  test.skip(!grafana, "GRAFANA_URL тохируулаагүй (--profile monitoring асаагаагүй)");
  const auth = {
    authorization: `Basic ${Buffer.from(`admin:${process.env.GRAFANA_ADMIN_PASSWORD ?? "admin"}`).toString("base64")}`,
  };

  test("log, metric Grafana-д ирж, dashboard ба alert бэлэн", async ({ request }) => {
    test.setTimeout(120_000);
    const get = async (path: string) => {
      const res = await request.get(`${grafana}${path}`, { headers: auth });
      expect(res.status(), path).toBe(200);
      return res.json();
    };
    const id = (await request.get("/api/config/public")).headers()["x-request-id"]!;
    const logQuery = encodeURIComponent(`{service="api"} | json | request_id="${id}"`);
    await expect
      .poll(
        async () =>
          (await get(`/api/datasources/proxy/uid/loki/loki/api/v1/query_range?query=${logQuery}`)).data.result.length,
        { timeout: 60_000 },
      )
      .toBeGreaterThan(0);

    for (const query of [
      "http_request_duration_seconds_count",
      "chat_answers_total",
      "traefik_service_requests_total",
      'probe_success{service="web"} == 1',
      'probe_success{service="api"} == 1',
      "pg_up == 1",
      "redis_up == 1",
      'node_filesystem_avail_bytes{mountpoint="/etc/hosts"}',
      // Төслийн хавтасны диск: Windows дээр Docker-ийнх биш, бодит C:/F: диск.
      'node_filesystem_avail_bytes{mountpoint="/etc/alloy/config.alloy"}',
    ]) {
      const path = `/api/datasources/proxy/uid/prometheus/api/v1/query?query=${encodeURIComponent(query)}`;
      await expect
        .poll(async () => (await get(path)).data.result.length, { timeout: 60_000, message: query })
        .toBeGreaterThan(0);
    }
    await get("/api/dashboards/uid/overview");
    await get("/api/dashboards/uid/logs");
    const rules = (await get("/api/v1/provisioning/alert-rules")) as { uid: string }[];
    expect(rules.map((r) => r.uid)).toEqual(expect.arrayContaining(["service-down", "api-5xx", "llm-errors"]));
  });
});

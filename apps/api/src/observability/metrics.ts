import { createServer, type Server } from "node:http";
import { Counter, collectDefaultMetrics, Gauge, Histogram, Registry } from "prom-client";
import type { Db } from "../db.js";

/** Claude-ийн нэг дуудлагын үр дүн (агуулгагүй). */
export interface LlmCall {
  purpose: "chat" | "triage";
  /** cancelled: хэрэглэгч хариу дуусахаас өмнө гарсан. */
  outcome: "ok" | "refusal" | "error" | "cancelled";
  seconds: number;
  usage?: {
    input_tokens: number;
    output_tokens: number;
    cache_read_input_tokens?: number | null;
    cache_creation_input_tokens?: number | null;
  };
}

/** Prometheus metric-үүд. Label-д хэрэглэгч, хайлтын үг, id хэзээ ч орохгүй (хувийн мэдээлэл, цувааны тоо). */
export function createMetrics(service: string, db: Pick<Db, "totalCount" | "idleCount" | "waitingCount">) {
  const registry = new Registry();
  registry.setDefaultLabels({ service });
  collectDefaultMetrics({ register: registry });
  const registers = [registry];

  const http = new Histogram({
    name: "http_request_duration_seconds",
    help: "HTTP хүсэлтийн хугацаа",
    labelNames: ["method", "route", "status"] as const,
    buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.3, 0.5, 1, 2.5, 5, 10],
    registers,
  });
  const chatFirstText = new Histogram({
    name: "chat_first_text_seconds",
    help: "Chat-ын эхний үг хүртэлх хугацаа",
    labelNames: ["source"] as const,
    buckets: [0.05, 0.1, 0.25, 0.5, 1, 2, 3, 5, 10, 30],
    registers,
  });
  const chatAnswers = new Counter({
    name: "chat_answers_total",
    help: "Chat-ын хариулт, эх сурвалжаар",
    labelNames: ["source", "outcome"] as const,
    registers,
  });
  const llmDuration = new Histogram({
    name: "llm_request_duration_seconds",
    help: "Claude API дуудлагын хугацаа",
    labelNames: ["purpose", "outcome"] as const,
    buckets: [0.25, 0.5, 1, 2, 3, 5, 10, 20, 30],
    registers,
  });
  const llmTokens = new Counter({
    name: "llm_tokens_total",
    help: "Claude API-ийн token",
    labelNames: ["purpose", "type"] as const,
    registers,
  });
  const clientErrors = new Counter({ name: "client_errors_total", help: "Browser дээр гарсан алдаа", registers });
  new Gauge({
    name: "db_pool_connections",
    help: "PostgreSQL холболтын pool",
    labelNames: ["state"] as const,
    registers,
    collect() {
      this.set({ state: "total" }, db.totalCount);
      this.set({ state: "idle" }, db.idleCount);
      this.set({ state: "waiting" }, db.waitingCount);
    },
  });

  return {
    registry,
    http,
    chatFirstText,
    chatAnswers,
    clientErrors,
    llmCall({ purpose, outcome, seconds, usage }: LlmCall) {
      llmDuration.observe({ purpose, outcome }, seconds);
      if (!usage) return;
      llmTokens.inc({ purpose, type: "input" }, usage.input_tokens);
      llmTokens.inc({ purpose, type: "output" }, usage.output_tokens);
      llmTokens.inc({ purpose, type: "cache_read" }, usage.cache_read_input_tokens ?? 0);
      llmTokens.inc({ purpose, type: "cache_write" }, usage.cache_creation_input_tokens ?? 0);
    },
  };
}

export type Metrics = ReturnType<typeof createMetrics>;

/** Metric-ийг тусдаа порт дээр өгнө: gateway энэ портыг гадагш гаргадаггүй. */
export function serveMetrics(registry: Registry, port: number): Promise<Server> {
  const server = createServer(async (req, res) => {
    if (req.url !== "/metrics") return void res.writeHead(404).end();
    try {
      const body = await registry.metrics();
      res.writeHead(200, { "content-type": registry.contentType }).end(body);
    } catch {
      res.writeHead(500).end();
    }
  });
  return new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, "0.0.0.0", () => resolve(server));
  });
}

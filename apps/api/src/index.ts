import { pino } from "pino";
import { buildApp } from "./app.js";
import { loadConfig } from "./config.js";
import { loggerOptions } from "./observability/logger.js";

// App асахаас өмнөх болон процессыг унагах алдаа ч бас стандарт log-оор гарна.
const env = { service: "api", env: process.env.APP_ENV || "local", version: process.env.APP_VERSION || "dev" };
const log = pino(loggerOptions(env, "info"));
const die = (event: string) => (err: unknown) => {
  log.fatal({ event, err }, "process stopped");
  process.exit(1);
};
process.on("uncaughtException", die("process.uncaught_exception"));
process.on("unhandledRejection", die("process.unhandled_rejection"));

process.on("warning", (w) => log.warn({ event: "process.warning", err: w }, "node warning"));

try {
  const config = loadConfig();
  const app = await buildApp(config);
  await app.listen({ host: "0.0.0.0", port: config.PORT });
  app.log.info({ event: "service.started", port: config.PORT }, "service started");
  for (const sig of ["SIGINT", "SIGTERM"] as const) {
    process.on(sig, () => {
      app.log.info({ event: "service.stopping", signal: sig }, "service stopping");
      app.close().then(() => process.exit(0));
    });
  }
} catch (err) {
  die("service.start_failed")(err);
}

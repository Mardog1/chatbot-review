import type { Instrumentation } from "next";

/** Web service-ийн серверийн алдааг стандарт JSON мөрөөр бичнэ (docs/logging.md). Query, header бичихгүй. */
export const onRequestError: Instrumentation.onRequestError = (err, request, context) => {
  const { name, stack, digest } = err as Error & { digest?: string };
  console.error(
    JSON.stringify({
      level: "error",
      time: new Date().toISOString(),
      service: "web",
      env: process.env.APP_ENV || "local",
      version: process.env.APP_VERSION || "dev",
      event: "http.request.failed",
      msg: "unhandled error",
      method: request.method,
      route: context.routePath,
      // message-д хэрэглэгчийн утга орж болзошгүй тул төрөл ба stack-ийн мөрүүд хангалттай.
      err: {
        type: name,
        digest,
        stack: stack
          ?.split("\n")
          .filter((l) => /^\s+at /.test(l))
          .slice(0, 15)
          .join("\n"),
      },
    }),
  );
};

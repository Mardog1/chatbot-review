import type { FastifyInstance } from "fastify";
import { z } from "zod";

const Body = z.object({
  type: z.string().max(80),
  message: z.string().max(300),
  /** Хуудасны зам, query-гүй. */
  page: z.string().max(200),
  stack: z.string().max(2000).optional(),
});

/** id-г загвар болгоно: "/places/3f2a.../" → "/places/:id". */
const pageTemplate = (path: string) => path.split(/[?#]/)[0]!.replace(/\/[^/]*\d[^/]*/g, "/:id");

/** Browser дээр гарсан алдааг (web-ийн components/error-reporter.tsx) сервер талын log-той нэг газар цуглуулна. */
export async function clientErrorRoutes(app: FastifyInstance, opts: { onError: () => void }) {
  app.post(
    "/client-errors",
    { bodyLimit: 8 * 1024, config: { rateLimit: { max: 10, timeWindow: "1 minute" } } },
    async (req, reply) => {
      const { type, message, page, stack } = Body.parse(req.body);
      opts.onError();
      req.log.warn(
        { event: "client.error", error_type: type, error_message: message, page: pageTemplate(page), stack },
        "browser error",
      );
      return reply.code(204).send();
    },
  );
}

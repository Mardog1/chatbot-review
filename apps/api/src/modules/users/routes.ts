import type { FastifyInstance } from "fastify";
import type { UsersService } from "./service.js";

export async function usersRoutes(app: FastifyInstance, opts: { users: UsersService }) {
  app.get("/users/me", { preHandler: app.requireAuth }, async (req, reply) => {
    const me = await opts.users.getMe(req.accountId!);
    if (!me) return reply.code(404).send({ error: "not_found" });
    return me;
  });
}

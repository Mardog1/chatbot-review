import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { InterestsService } from "./interests.js";
import { TOPIC_RE } from "./interests.js";
import type { UsersService } from "./service.js";

const InterestsBody = z.object({ topics: z.array(z.string().regex(TOPIC_RE)).max(12) });
const PersonalizeBody = z.object({ on: z.boolean() });

export async function usersRoutes(app: FastifyInstance, opts: { users: UsersService; interests: InterestsService }) {
  app.get("/users/me", { preHandler: app.requireAuth }, async (req, reply) => {
    const me = await opts.users.getMe(req.accountId!);
    if (!me) return reply.code(404).send({ error: "not_found" });
    return me;
  });

  // Сонирхол: chosen = хэрэглэгч өөрөө сонгосон (харагдана), suggested = анзаарсан дохионоос гаргасан санал
  // (зөвхөн сэдвийн нэр, оноо/шалтгааныг гаргахгүй).
  app.get("/me/interests", { preHandler: app.requireAuth }, async (req) => {
    const id = req.accountId!;
    const [chosen, suggested, personalize] = await Promise.all([
      opts.interests.chosen(id),
      opts.interests.suggested(id),
      opts.interests.personalize(id),
    ]);
    return { chosen, suggested, personalize };
  });
  app.put("/me/interests", { preHandler: app.requireAuth }, async (req) => {
    const { topics } = InterestsBody.parse(req.body);
    return { chosen: await opts.interests.setChosen(req.accountId!, topics) };
  });
  app.put("/me/personalize", { preHandler: app.requireAuth }, async (req) => {
    const { on } = PersonalizeBody.parse(req.body);
    await opts.interests.setPersonalize(req.accountId!, on);
    return { personalize: on };
  });
}

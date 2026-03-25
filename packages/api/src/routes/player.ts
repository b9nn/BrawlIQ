import type { FastifyPluginAsync } from "fastify";

export const playerRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get<{ Params: { tag: string } }>("/:tag/stats", async (request) => {
    return {
      message: "Player stats endpoint — coming in M8",
      playerTag: request.params.tag,
    };
  });

  fastify.get<{ Params: { tag: string } }>(
    "/:tag/matches",
    async (request) => {
      return {
        message: "Player matches endpoint — coming in M8",
        playerTag: request.params.tag,
      };
    }
  );
};

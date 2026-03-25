import Fastify from "fastify";
import cors from "@fastify/cors";
import { PrismaClient } from "@prisma/client";
import { config } from "./config.js";
import { healthRoutes } from "./routes/health.js";
import { metaRoutes } from "./routes/meta.js";
import { playerRoutes } from "./routes/player.js";

const app = Fastify({ logger: true });
const prisma = new PrismaClient();

// Make Prisma available to route handlers
app.decorate("prisma", prisma);

declare module "fastify" {
  interface FastifyInstance {
    prisma: PrismaClient;
  }
}

async function start() {
  await app.register(cors, { origin: true });
  await app.register(healthRoutes);
  await app.register(metaRoutes, { prefix: "/api/v1/meta" });
  await app.register(playerRoutes, { prefix: "/api/v1/player" });

  try {
    await app.listen({ port: config.port, host: config.host });
    console.log(`BrawlIQ API running on http://${config.host}:${config.port}`);
  } catch (err) {
    app.log.error(err);
    process.exit(1);
  }
}

const shutdown = async () => {
  console.log("Shutting down...");
  await prisma.$disconnect();
  await app.close();
  process.exit(0);
};

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

start();

import type { FastifyPluginAsync } from "fastify";

interface BrawlerMetaStats {
  winRate: number;
  pickRate: number;
  matches: number;
  avgTrophies: number | null;
  synergies: Record<string, number>;
  counters: Record<string, number>;
}

type Tier = "S" | "A" | "B" | "C" | "D" | "F";
type Trend = "rising" | "stable" | "falling";

function assignTier(winRate: number): Tier {
  if (winRate >= 0.55) return "S";
  if (winRate >= 0.52) return "A";
  if (winRate >= 0.49) return "B";
  if (winRate >= 0.46) return "C";
  if (winRate >= 0.43) return "D";
  return "F";
}

function computeTrend(current: number, previous: number | undefined): Trend {
  if (previous === undefined) return "stable";
  const delta = current - previous;
  if (delta > 0.01) return "rising";
  if (delta < -0.01) return "falling";
  return "stable";
}

export const metaRoutes: FastifyPluginAsync = async (fastify) => {
  // GET /dashboard — Full meta dashboard with tier list, alerts, rotation
  fastify.get<{
    Querystring: { mode?: string; rankTier?: string; timeWindow?: string };
  }>("/dashboard", async (request, reply) => {
    const prisma = fastify.prisma;
    const modeFilter = request.query.mode || null;
    const rankTierFilter = request.query.rankTier || null;
    const timeWindowFilter = request.query.timeWindow || "24h";

    // Get latest snapshot matching filters
    const snapshot = await prisma.metaSnapshot.findFirst({
      where: {
        timeWindow: timeWindowFilter,
        mode: modeFilter,
        mapName: null,
        rankTier: rankTierFilter,
      },
      orderBy: { snapshotTime: "desc" },
    });

    if (!snapshot) {
      return reply.status(404).send({ error: "No meta snapshot available yet" });
    }

    // Get previous snapshot for trend computation
    const previousSnapshot = await prisma.metaSnapshot.findFirst({
      where: {
        timeWindow: timeWindowFilter,
        mode: modeFilter,
        mapName: null,
        rankTier: rankTierFilter,
        snapshotTime: { lt: snapshot.snapshotTime },
      },
      orderBy: { snapshotTime: "desc" },
    });

    const brawlerStats = snapshot.brawlerStats as unknown as Record<string, BrawlerMetaStats>;
    const prevStats = previousSnapshot
      ? (previousSnapshot.brawlerStats as unknown as Record<string, BrawlerMetaStats>)
      : undefined;

    // Build tier list
    const tierList: Array<{
      brawlerId: number;
      brawlerName: string;
      tier: Tier;
      winRate: number;
      pickRate: number;
      trend: Trend;
    }> = Object.entries(brawlerStats)
      .filter(([_, stats]) => stats.matches >= 50)
      .map(([brawlerId, stats]) => ({
        brawlerId: parseInt(brawlerId),
        brawlerName: `Brawler ${brawlerId}`,
        tier: assignTier(stats.winRate),
        winRate: stats.winRate,
        pickRate: stats.pickRate,
        trend: computeTrend(stats.winRate, prevStats?.[brawlerId]?.winRate),
      }))
      .sort((a, b) => b.winRate - a.winRate);

    // Enrich with brawler names
    const brawlerIds = tierList.map((t) => t.brawlerId);
    if (brawlerIds.length > 0) {
      const brawlers = await prisma.brawler.findMany({
        where: { brawlerId: { in: brawlerIds } },
        select: { brawlerId: true, name: true },
      });
      const nameMap = new Map(brawlers.map((b: { brawlerId: number; name: string }) => [b.brawlerId, b.name] as const));
      for (const entry of tierList) {
        entry.brawlerName = nameMap.get(entry.brawlerId) ?? `Brawler ${entry.brawlerId}`;
      }
    }

    // Get top alerts
    const topAlerts = await prisma.metaAlert.findMany({
      where: { isRead: false },
      orderBy: { createdAt: "desc" },
      take: 5,
    });

    // Get current rotation
    const now = new Date();
    const rotationEntries = await prisma.eventRotation.findMany({
      where: { endTime: { gt: now } },
      include: { map: true },
      orderBy: { startTime: "asc" },
    });

    const currentRotation = rotationEntries.map((entry) => {
      // Find best brawlers for this mode from snapshot data
      const bestBrawlers = Object.entries(brawlerStats)
        .filter(([_, stats]: [string, BrawlerMetaStats]) => stats.matches >= 20)
        .sort(([, a]: [string, BrawlerMetaStats], [, b]: [string, BrawlerMetaStats]) => b.winRate - a.winRate)
        .slice(0, 5)
        .map(([id, stats]: [string, BrawlerMetaStats]) => ({
          brawlerId: parseInt(id),
          brawlerName: `Brawler ${id}`,
          winRate: stats.winRate,
        }));

      return {
        slotName: entry.slotName ?? "",
        mode: entry.mode,
        mapId: entry.map.mapId,
        mapName: entry.map.name,
        mapImageUrl: entry.map.imageUrl,
        startTime: entry.startTime.toISOString(),
        endTime: entry.endTime.toISOString(),
        isRanked: entry.isRanked,
        bestBrawlers,
      };
    });

    return {
      lastUpdated: snapshot.snapshotTime.toISOString(),
      tierList,
      topAlerts: topAlerts.map((a: { alertId: number; createdAt: Date; alertType: string; brawlerId: number | null; mode: string | null; description: string; magnitude: number | null; isRead: boolean }) => ({
        alertId: a.alertId,
        createdAt: a.createdAt.toISOString(),
        alertType: a.alertType,
        brawlerId: a.brawlerId,
        mode: a.mode,
        description: a.description,
        magnitude: a.magnitude,
        isRead: a.isRead,
      })),
      currentRotation,
    };
  });

  // GET /brawler/:id — Detailed brawler meta stats
  fastify.get<{ Params: { id: string } }>("/brawler/:id", async (request, reply) => {
    const prisma = fastify.prisma;
    const brawlerId = request.params.id;

    // Get brawler info
    const brawler = await prisma.brawler.findUnique({
      where: { brawlerId: parseInt(brawlerId) },
    });

    // Get latest global 24h snapshot
    const snapshot = await prisma.metaSnapshot.findFirst({
      where: { timeWindow: "24h", mode: null, mapName: null, rankTier: null },
      orderBy: { snapshotTime: "desc" },
    });

    if (!snapshot) {
      return reply.status(404).send({ error: "No meta snapshot available" });
    }

    const brawlerStats = snapshot.brawlerStats as unknown as Record<string, BrawlerMetaStats>;
    const stats = brawlerStats[brawlerId];

    if (!stats) {
      return reply.status(404).send({ error: "Brawler not found in meta data" });
    }

    // Get per-mode snapshots
    const modeSnapshots = await prisma.metaSnapshot.findMany({
      where: {
        timeWindow: "24h",
        mode: { not: null },
        mapName: null,
        rankTier: null,
        snapshotTime: snapshot.snapshotTime,
      },
    });

    const modeBreakdown: Record<string, BrawlerMetaStats> = {};
    for (const ms of modeSnapshots) {
      const modeStats = ms.brawlerStats as unknown as Record<string, BrawlerMetaStats>;
      const bStats = modeStats[brawlerId];
      if (bStats && ms.mode) {
        modeBreakdown[ms.mode] = bStats;
      }
    }

    // Get previous snapshot for trend
    const previousSnapshot = await prisma.metaSnapshot.findFirst({
      where: {
        timeWindow: "24h",
        mode: null,
        mapName: null,
        snapshotTime: { lt: snapshot.snapshotTime },
      },
      orderBy: { snapshotTime: "desc" },
    });

    const prevStats = previousSnapshot
      ? (previousSnapshot.brawlerStats as unknown as Record<string, BrawlerMetaStats>)
      : undefined;

    return {
      brawlerId: parseInt(brawlerId),
      brawlerName: brawler?.name ?? `Brawler ${brawlerId}`,
      imageUrl: brawler?.imageUrl,
      tier: assignTier(stats.winRate),
      trend: computeTrend(stats.winRate, prevStats?.[brawlerId]?.winRate),
      overall: stats,
      modeBreakdown,
      lastUpdated: snapshot.snapshotTime.toISOString(),
    };
  });

  // GET /map/:id — Map meta stats with top brawlers
  fastify.get<{ Params: { id: string } }>("/map/:id", async (request, reply) => {
    const prisma = fastify.prisma;
    const mapId = parseInt(request.params.id);

    const map = await prisma.map.findUnique({ where: { mapId } });
    if (!map) {
      return reply.status(404).send({ error: "Map not found" });
    }

    // Get latest per-mode snapshot for this map's mode
    const snapshot = await prisma.metaSnapshot.findFirst({
      where: { timeWindow: "24h", mode: map.mode, mapName: null, rankTier: null },
      orderBy: { snapshotTime: "desc" },
    });

    if (!snapshot) {
      return reply.status(404).send({ error: "No meta data for this map's mode" });
    }

    const brawlerStats = snapshot.brawlerStats as unknown as Record<string, BrawlerMetaStats>;

    // Rank brawlers by win rate
    const topBrawlers: Array<{
      brawlerId: number;
      brawlerName: string;
      winRate: number;
      pickRate: number;
      matches: number;
    }> = Object.entries(brawlerStats)
      .filter(([_, stats]) => stats.matches >= 20)
      .sort(([, a], [, b]) => b.winRate - a.winRate)
      .map(([id, stats]) => ({
        brawlerId: parseInt(id),
        brawlerName: `Brawler ${id}`,
        winRate: stats.winRate,
        pickRate: stats.pickRate,
        matches: stats.matches,
      }));

    // Enrich with names
    const ids = topBrawlers.map((b) => b.brawlerId);
    if (ids.length > 0) {
      const brawlers = await prisma.brawler.findMany({
        where: { brawlerId: { in: ids } },
        select: { brawlerId: true, name: true },
      });
      const nameMap = new Map(brawlers.map((b: { brawlerId: number; name: string }) => [b.brawlerId, b.name] as const));
      for (const entry of topBrawlers) {
        entry.brawlerName = nameMap.get(entry.brawlerId) ?? `Brawler ${entry.brawlerId}`;
      }
    }

    return {
      mapId: map.mapId,
      mapName: map.name,
      mode: map.mode,
      imageUrl: map.imageUrl,
      environment: map.environment,
      topBrawlers,
      lastUpdated: snapshot.snapshotTime.toISOString(),
    };
  });

  // GET /alerts — Paginated meta alerts
  fastify.get<{
    Querystring: { limit?: string; offset?: string; unreadOnly?: string };
  }>("/alerts", async (request) => {
    const prisma = fastify.prisma;
    const limit = Math.min(parseInt(request.query.limit ?? "20"), 100);
    const offset = parseInt(request.query.offset ?? "0");
    const unreadOnly = request.query.unreadOnly === "true";

    const where = unreadOnly ? { isRead: false } : {};

    const [alerts, total] = await Promise.all([
      prisma.metaAlert.findMany({
        where,
        orderBy: { createdAt: "desc" },
        take: limit,
        skip: offset,
      }),
      prisma.metaAlert.count({ where }),
    ]);

    return {
      alerts: alerts.map((a: { alertId: number; createdAt: Date; alertType: string; brawlerId: number | null; mode: string | null; description: string; magnitude: number | null; isRead: boolean }) => ({
        alertId: a.alertId,
        createdAt: a.createdAt.toISOString(),
        alertType: a.alertType,
        brawlerId: a.brawlerId,
        mode: a.mode,
        description: a.description,
        magnitude: a.magnitude,
        isRead: a.isRead,
      })),
      total,
      limit,
      offset,
    };
  });
};

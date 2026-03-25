import "dotenv/config";

function requireEnv(name: string, fallback?: string): string {
  const value = process.env[name] ?? fallback;
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

export const config = {
  port: parseInt(process.env.API_PORT ?? "3001", 10),
  host: process.env.API_HOST ?? "0.0.0.0",
  databaseUrl: requireEnv("DATABASE_URL", "postgresql://localhost:5432/brawliq"),
  redisUrl: requireEnv("REDIS_URL", "redis://localhost:6379"),
  mlServiceUrl: requireEnv("ML_SERVICE_URL", "http://localhost:8000"),
  brawlStarsApiKey: process.env.BRAWL_STARS_API_KEY ?? "",
  jwtSecret: process.env.NEXTAUTH_SECRET ?? "dev-secret-change-me",
};

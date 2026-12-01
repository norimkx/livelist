import { defineConfig } from "prisma/config";

// Prisma 7 no longer loads .env on its own. Node's built-in loader keeps the
// CLI working locally without a dotenv dependency; in Docker/Railway the
// variables come from the real environment and there is no .env file.
try {
  process.loadEnvFile();
} catch {}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    // Not env("DATABASE_URL"): that throws when unset, and `prisma generate`
    // runs at Docker build time without a database URL.
    url: process.env.DATABASE_URL,
  },
});

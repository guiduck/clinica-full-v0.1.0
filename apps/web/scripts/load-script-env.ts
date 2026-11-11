import { loadEnvConfig } from "@next/env";
// Import this before Prisma: Prisma otherwise loads .env before Next's .env.local.
loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");

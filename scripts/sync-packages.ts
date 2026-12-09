import fs from "node:fs";
import path from "node:path";
import { prisma } from "../src/lib/prisma";
import { syncTrustedGetaways } from "../src/lib/sync-trustedgetaways";

const envCandidates =
  process.env.NODE_ENV === "production"
    ? [".env.production", ".env"]
    : [".env", ".env.production"];

for (const file of envCandidates) {
  const fullPath = path.resolve(process.cwd(), file);
  if (fs.existsSync(fullPath)) {
    try {
      process.loadEnvFile(fullPath);
    } catch {
      // Ignore if environment variables are already set
    }
  }
}

async function main() {
  console.log("Starting Available Packages + Image sync to PostgreSQL...");
  const result = await syncTrustedGetaways();
  console.log("Sync completed:", JSON.stringify(result, null, 2));
}

main()
  .catch((error) => {
    console.error("Package sync failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

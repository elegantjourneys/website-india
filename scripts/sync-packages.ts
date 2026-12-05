import { prisma } from "../src/lib/prisma";
import { syncTrustedGetaways } from "../src/lib/sync-trustedgetaways";

try {
  process.loadEnvFile(".env");
} catch {
  // .env optional if environment variables are already set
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

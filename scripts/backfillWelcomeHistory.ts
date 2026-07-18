import { client, getPrisma } from "../utils/index.js";
import { syncWelcomeHistory } from "../features/welcome/tracking/historySync.js";

async function main() {
  const result = await syncWelcomeHistory(client);
  console.log(
    `Welcome history synced: ${result.scanned} messages scanned, ${result.updated} threads updated`,
  );
}

main()
  .catch((error) => {
    console.error("Welcome history backfill failed", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await getPrisma().$disconnect();
  });

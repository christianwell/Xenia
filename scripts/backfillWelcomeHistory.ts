import { client, getPrisma } from "../utils/index.js";
import { syncWelcomeHistory } from "../features/welcome/tracking/historySync.js";

async function main() {
  const result = await syncWelcomeHistory(client);
  console.log(
    `Welcome history backfill complete: ${result.scanned} messages scanned, ${result.updated} threads backfilled`,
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

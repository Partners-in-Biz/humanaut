import "dotenv/config";
import { prisma } from "@/lib/db";
import { processQueuedJobs } from "@/lib/run-engine";

export { executeRun, processQueuedJobs } from "@/lib/run-engine";

async function main() {
  const n = await processQueuedJobs();
  console.log(`Processed ${n} job(s).`);
}

if (process.argv[1]?.includes("run-suite")) {
  main()
    .catch((err) => {
      console.error(err);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

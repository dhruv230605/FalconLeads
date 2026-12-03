import { getServerEnv } from "@/lib/env";
import { claimNextRunnableRun, recoverStaleRuns } from "@/lib/db/repository";
import { executeRun } from "@/lib/pipeline/runner";

const WORKER_ID = `worker_${process.pid}`;
let shuttingDown = false;

async function pollLoop() {
  const env = getServerEnv();
  const recovered = recoverStaleRuns(5, env.sqlitePath);
  if (recovered > 0) {
    console.log(`[worker] Recovered ${recovered} stale run(s) on startup.`);
  }
  console.log(
    `[worker] Ready (${WORKER_ID}). SQLite: ${env.sqlitePath} | Live OpenAI key: ${env.openaiApiKey ? "configured" : "missing (replay mode ready)"}`
  );

  while (!shuttingDown) {
    try {
      const nextRun = claimNextRunnableRun(WORKER_ID, env.sqlitePath);
      if (nextRun) {
        console.log(
          `[worker] Claimed run ${nextRun.id} (${nextRun.companyInput}, mode=${nextRun.executionMode}, resumeFrom=${nextRun.resumeFromStage ?? "start"})`
        );
        await executeRun(nextRun.id, { dbPath: env.sqlitePath });
        console.log(`[worker] Finished processing cycle for run ${nextRun.id}`);
        continue;
      }
    } catch (err) {
      console.error("[worker] Unexpected poll loop error:", err);
    }

    await new Promise((resolve) => setTimeout(resolve, 400));
  }
}

process.on("SIGINT", () => {
  shuttingDown = true;
  console.log("[worker] Shutting down (SIGINT)...");
  process.exit(0);
});

process.on("SIGTERM", () => {
  shuttingDown = true;
  console.log("[worker] Shutting down (SIGTERM)...");
  process.exit(0);
});

pollLoop().catch((err) => {
  console.error("[worker] Fatal error:", err);
  process.exit(1);
});

import { app } from "./app";
import { config } from "./config";
import { createPrismaFollowUpJob } from "./repositories/prismaAnalyticsRepository";
import { disconnectPrismaClient } from "./repositories/prismaClient";

const server = app.listen(config.port, () => {
  console.log(`Deal backend listening on port ${config.port}`);
});

const runFollowUpJob = createPrismaFollowUpJob();
let followUpJob: Promise<unknown> | null = null;
let stopping = false;
const runFollowUp = () => {
  if (stopping || followUpJob) return;
  followUpJob = runFollowUpJob()
    .catch((error: unknown) => {
      console.error(
        "Deal follow-up job failed",
        error instanceof Error ? error.name : "UnknownError",
      );
    })
    .finally(() => {
      followUpJob = null;
    });
};

runFollowUp();
const followUpTimer = setInterval(runFollowUp, 60 * 60 * 1000);

let shutdownPromise: Promise<void> | null = null;
function shutdown(signal: string): Promise<void> {
  if (shutdownPromise) return shutdownPromise;
  stopping = true;
  clearInterval(followUpTimer);
  console.log(`Deal backend shutting down (${signal})`);
  shutdownPromise = new Promise<void>((resolve) => {
    server.close((error) => {
      if (error) {
        console.error(
          "Deal HTTP server shutdown failed",
          error instanceof Error ? error.name : "UnknownError",
        );
        process.exitCode = 1;
      }
      resolve();
    });
  }).then(async () => {
    if (followUpJob) await followUpJob;
    try {
      await disconnectPrismaClient();
    } catch (error) {
      console.error(
        "Deal database shutdown failed",
        error instanceof Error ? error.name : "UnknownError",
      );
      process.exitCode = 1;
    }
  });
  return shutdownPromise;
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

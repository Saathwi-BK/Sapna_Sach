import { app } from "./app";
import { config } from "./config";
import { createPrismaFollowUpJob } from "./repositories/prismaAnalyticsRepository";

app.listen(config.port, () => {
  console.log(`Deal backend listening on port ${config.port}`);
});

const runFollowUpJob = createPrismaFollowUpJob();
let followUpJobRunning = false;
const runFollowUp = () => {
  if (followUpJobRunning) return;
  followUpJobRunning = true;
  void runFollowUpJob()
    .catch((error: unknown) => {
      console.error(
        "Deal follow-up job failed",
        error instanceof Error ? error.name : "UnknownError",
      );
    })
    .finally(() => {
      followUpJobRunning = false;
    });
};

runFollowUp();
setInterval(runFollowUp, 60 * 60 * 1000);

import cron from 'node-cron';
import { expireGroupBuys, runLaunchAlerts } from './launchAlerts.js';

export function startJobs(): void {
  cron.schedule('*/15 * * * *', () => {
    runLaunchAlerts().catch((e) => console.error('launch alerts failed', e));
  });
  cron.schedule('*/30 * * * *', () => {
    expireGroupBuys().catch((e) => console.error('expire group buys failed', e));
  });
}

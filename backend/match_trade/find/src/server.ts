import { buildApp, BASE } from './app.js';
import { assertConfig, config } from './config.js';
import { startJobs } from './jobs/index.js';

assertConfig();
const app = buildApp();
app.listen(config.port, () => {
  console.log(`Half A (find) listening on :${config.port}${BASE}${config.stubMode ? ' [STUB MODE]' : ''}`);
});
if (config.runJobs && !config.stubMode) startJobs();

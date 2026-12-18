import type { Db } from '../../shared/src/db.ts';
import { createAi, AiLimitError, type AiBudget } from '../ai/functions.ts';
import { geminiLlm, sampleLlm, type Llm } from '../ai/gemini.ts';
import type { Config } from './config.ts';
import { noPush, type Push, type Sms, type Storage } from './providers.ts';
import type { Deps } from './lib.ts';

// Counts paid (non-sample) model calls in build_ai_logs over the last 24 hours.
export function dailyAiBudget(db: Db, perUser: number, total: number): AiBudget {
  return async userId => {
    if (!perUser && !total) return;
    const [r] = await db.query<{ mine: number; all: number }>(`select count(*) filter (where user_id=$1)::int as mine, count(*)::int as "all"
      from build_ai_logs where not sample and created_at > now() - interval '24 hours'`, [userId]);
    if (total && r.all >= total) throw new AiLimitError('The AI helper has reached today\'s limit. Please try again tomorrow.');
    if (perUser && userId && r.mine >= perUser) throw new AiLimitError('You have used today\'s AI help. Please try again tomorrow.');
  };
}

export function makeDeps(config: Config, db: Db, sms: Sms, storage: Storage, llm?: Llm, doFetch: typeof fetch = fetch, push: Push = noPush): Deps {
  const model = llm ?? (config.geminiKey ? geminiLlm(config.geminiKey, config.geminiModel, config.ttsModel, fetch, config.geminiFallbacks) : sampleLlm);
  const ai = createAi(model, e => db.query('insert into build_ai_logs (user_id,action,model,sample,ok) values ($1,$2,$3,$4,$5)', [e.userId, e.action, e.model, e.sample, e.ok])
    .catch(err => console.error('AI log failed:', err.message)), dailyAiBudget(db, config.aiDailyPerUser, config.aiDailyTotal));
  return { config, db, ai, sms, storage, fetch: doFetch, push };
}

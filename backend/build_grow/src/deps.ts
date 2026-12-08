import type { Db } from '../../shared/src/db.ts';
import { createAi } from '../ai/functions.ts';
import { geminiLlm, sampleLlm, type Llm } from '../ai/gemini.ts';
import type { Config } from './config.ts';
import type { Sms, Storage } from './providers.ts';
import type { Deps } from './lib.ts';

export function makeDeps(config: Config, db: Db, sms: Sms, storage: Storage, llm?: Llm, doFetch: typeof fetch = fetch): Deps {
  const model = llm ?? (config.geminiKey ? geminiLlm(config.geminiKey, config.geminiModel, config.ttsModel) : sampleLlm);
  const ai = createAi(model, e => db.query('insert into build_ai_logs (user_id,action,model,sample,ok) values ($1,$2,$3,$4,$5)', [e.userId, e.action, e.model, e.sample, e.ok])
    .catch(err => console.error('AI log failed:', err.message)));
  return { config, db, ai, sms, storage, fetch: doFetch };
}

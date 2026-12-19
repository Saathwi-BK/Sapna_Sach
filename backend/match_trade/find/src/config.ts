const bool = (v: string | undefined): boolean => v === 'true' || v === '1';

export const config = {
  port: Number(process.env.PORT ?? 4100),
  databaseUrl: process.env.DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/sapna_sach',
  jwtSecret: process.env.JWT_SECRET ?? '',
  stubMode: bool(process.env.STUB_MODE),
  runJobs: bool(process.env.RUN_JOBS),
  anthropicApiKey: process.env.ANTHROPIC_API_KEY ?? '',
  llmModel: process.env.LLM_MODEL ?? 'claude-sonnet-5-5',
  /** Hard cap so the app shows a few good matches, not a catalogue (feature 68). */
  maxMatches: 5,
  defaultMatches: 3,
};

export function assertConfig(): void {
  if (!config.stubMode && config.jwtSecret.length < 8) {
    throw new Error('JWT_SECRET must be set (same secret Part 1/2 use to sign the login token).');
  }
}

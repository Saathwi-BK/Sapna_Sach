import { defineConfig } from 'vitest/config';

// Part 2's tests only. Part 3 (backend/match_trade/*) has its own packages and runs its own tests.
export default defineConfig({
  test: {
    include: ['build_grow/**/*.test.ts', 'shared/**/*.test.ts'],
    exclude: ['**/node_modules/**', 'match_trade/**'],
  },
});

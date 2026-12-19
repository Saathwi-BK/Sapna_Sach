import { defineConfig } from "vitest/config";

// Tests use the fake "<id>:<role>" login. The app itself defaults to real tokens.
export default defineConfig({
  test: {
    env: { AUTH_MODE: "stub" },
  },
});

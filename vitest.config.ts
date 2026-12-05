import { defineConfig } from 'vitest/config';
import { cloudflareTest } from '@cloudflare/vitest-plugin';
export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: { bindings: { RATE_LIMIT_SECRET: 'test-only-secret' } },
    }),
  ],
  test: { include: ['tests/*.test.ts'], setupFiles: ['./tests/setup.ts'], fileParallelism: false },
});

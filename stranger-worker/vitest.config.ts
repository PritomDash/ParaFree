// Durable Object tests run inside workerd (Miniflare) — nothing leaves the machine.
import { defineConfig } from 'vitest/config';
import { cloudflareTest } from '@cloudflare/vitest-pool-workers';

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './wrangler.jsonc' },
      miniflare: {
        bindings: { HMAC_SECRET: 'test-hmac-secret', ADMIN_TOKEN: 'test-admin-token', DAILY_REQUEST_LIMIT: '100000', VAPID_PUBLIC_KEY: '', TURNSTILE_ENABLED: '0', E2E_REQUIRED: '1' },   // (human.test.ts turns it on itself)
      },
    }),
  ],
  test: { testTimeout: 20000, hookTimeout: 20000 },
});

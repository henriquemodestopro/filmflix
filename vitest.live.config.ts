import { defineConfig } from 'vitest/config';
import path from 'node:path';

/** Testes ao vivo (rede real, cota real). Uso: npm run test:live */
export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname),
      'server-only': path.resolve(import.meta.dirname, 'tests/helpers/server-only.ts'),
    },
  },
  test: { environment: 'node', include: ['tests/live/**/*.live.test.ts'], testTimeout: 900_000 },
});

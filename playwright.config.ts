import { defineConfig, devices } from '@playwright/test';

/** E2E contra o build de produção em modo demonstração (sem credenciais externas). */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  retries: 0,
  workers: 2,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:3200', trace: 'retain-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] }, testIgnore: /mobile.spec.ts/ },
    { name: 'mobile', use: { ...devices['Pixel 7'] }, testMatch: /mobile\.spec\.ts/ },
  ],
  webServer: {
    command: 'npx next start -p 3200',
    url: 'http://localhost:3200/br',
    timeout: 120_000,
    reuseExistingServer: false,
  },
});

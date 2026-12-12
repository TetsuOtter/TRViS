import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './pages',
  reporter: process.env.CI ? 'github' : 'list',
  use: { ...devices['Desktop Chrome'], viewport: { width: 393, height: 852 }, baseURL: 'http://127.0.0.1:4173', locale: 'ja-JP' },
  webServer: {
    command: 'VITE_BASE_PATH=/TRViS/ npm run preview -w @trvis/web -- --host 127.0.0.1 --port 4173',
    url: 'http://127.0.0.1:4173/TRViS/',
    reuseExistingServer: !process.env.CI,
    timeout: 30_000,
  },
});

import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { execFileSync } from 'node:child_process';
const appVersion = process.env.TRVIS_APP_VERSION ?? execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
export default defineConfig({
  plugins: [react(), { name: 'trvis-build-version', generateBundle() {
    this.emitFile({ type: 'asset', fileName: 'build-version.json', source: JSON.stringify({ appVersion }) });
  } }], base: process.env.VITE_BASE_PATH ?? './',
  define: { 'import.meta.env.VITE_APP_VERSION': JSON.stringify(appVersion) },
  build: { sourcemap: 'hidden' },
});

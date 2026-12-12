import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const source = fs.readFileSync(path.join(workspace, 'apps/web/src/firebase/firebase-config.ts'), 'utf8');
const field = name => source.match(new RegExp(`${name}:\\s*["']([^"']+)`))?.[1];
const maps = path.join(workspace, 'apps/web/.crashlytics-sourcemaps');
const { appVersion } = JSON.parse(fs.readFileSync(path.join(maps, 'build-version.json'), 'utf8'));
const result = spawnSync('npx', ['--yes', 'firebase-tools@15.39.0', 'crashlytics:sourcemap:upload', maps,
  '--app', field('appId'), '--project', field('projectId'), '--app-version', appVersion, '--non-interactive'], { stdio: 'inherit' });
process.exit(result.status ?? 1);

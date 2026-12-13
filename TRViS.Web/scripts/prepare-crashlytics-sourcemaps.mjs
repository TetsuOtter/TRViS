import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = fileURLToPath(new URL('../apps/web/', import.meta.url));
const dist = path.join(app, 'dist');
const output = path.join(app, '.crashlytics-sourcemaps');
fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
let count = 0;
function moveMaps(directory, relative = '') {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const filename = path.join(directory, entry.name);
    const relativeFile = path.join(relative, entry.name);
    if (entry.isDirectory()) moveMaps(filename, relativeFile);
    else if (filename.endsWith('.js.map') || filename.endsWith('.mjs.map')) {
      const target = path.join(output, relativeFile);
      fs.mkdirSync(path.dirname(target), { recursive: true });
      fs.renameSync(filename, target);
      count++;
    }
  }
}
moveMaps(dist);
fs.copyFileSync(path.join(dist, 'build-version.json'), path.join(output, 'build-version.json'));
console.log(`Prepared ${count} private Crashlytics source maps (excluded from deployment and offline cache)`);

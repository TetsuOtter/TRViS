import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('..');
const resultRoot = path.resolve('test-results');
const reports = fs.readdirSync(resultRoot)
  .map(name => path.join(resultRoot, name, 'matrix-results.json'))
  .filter(file => fs.existsSync(file));
if (reports.length !== 1) throw new Error('Run npm run test:web-visual immediately before updating the baselines.');

const report = JSON.parse(fs.readFileSync(reports[0], 'utf8'));
if (report.baseline !== 'web' || report.entries.length !== 160 || report.entries.some(entry => entry.status === 'unimplemented')) {
  throw new Error('The latest Web visual run did not capture all 160 states.');
}
const destination = path.resolve('parity/web-baselines');
for (const entry of report.entries) {
  const source = path.resolve(root, entry.webImage);
  if (!fs.existsSync(source)) throw new Error(`Missing Web capture: ${entry.id}`);
  const target = path.join(destination, `${entry.id}.png`);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(source, target);
}
console.log(`Updated ${report.entries.length} Web baselines in ${destination}`);

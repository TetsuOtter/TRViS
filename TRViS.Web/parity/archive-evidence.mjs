import fs from 'node:fs';
import path from 'node:path';

const resultRoot = path.resolve('test-results');
const resultDir = fs.readdirSync(resultRoot).map(name => path.join(resultRoot, name)).find(candidate => fs.existsSync(path.join(candidate, 'matrix-results.json')));
if (!resultDir) throw new Error('Run npm run test:parity before archiving evidence.');
const destination = path.resolve('parity/evidence');
fs.mkdirSync(destination, { recursive: true });
fs.rmSync(path.join(destination, 'matrix'), { recursive: true, force: true });
fs.cpSync(path.join(resultDir, 'matrix'), path.join(destination, 'matrix'), { recursive: true });
const report = JSON.parse(fs.readFileSync(path.join(resultDir, 'matrix-results.json'), 'utf8'));
for (const entry of report.entries) {
  for (const key of ['iosImage', 'webImage', 'diffImage']) {
    if (entry[key]) entry[key] = `TRViS.Web/parity/evidence/matrix/${path.basename(entry[key])}`;
  }
}
fs.writeFileSync(path.join(destination, 'matrix-results.json'), JSON.stringify(report, null, 2) + '\n');
console.log(`Archived ${report.entries.length} results in ${destination}`);

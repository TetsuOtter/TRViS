import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const workspace = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(workspace, 'apps/web/public/licenses');
const sources = path.join(workspace, 'license-sources');
const productionTree = JSON.parse(execFileSync('npm', ['ls', '--omit=dev', '--all', '--json'], { cwd: workspace, encoding: 'utf8' }));
const packages = new Map();

function installedDirectory(from, name, version) {
  for (let directory = from; ; directory = path.dirname(directory)) {
    const candidate = path.join(directory, 'node_modules', name);
    const metadata = path.join(candidate, 'package.json');
    if (fs.existsSync(metadata) && JSON.parse(fs.readFileSync(metadata, 'utf8')).version === version) return candidate;
    if (path.dirname(directory) === directory) break;
  }
  throw new Error(`Could not locate production dependency ${name}@${version}`);
}

function visit(node, from) {
  for (const [name, dependency] of Object.entries(node.dependencies ?? {})) {
    // npm includes empty nodes for optional packages for other platforms.
    if (!dependency.version) continue;
    // PDF.js uses this optional native canvas only in Node; Vite ships the browser renderer.
    if (path.basename(from) === 'pdfjs-dist' && name === '@napi-rs/canvas') continue;
    if (name.startsWith('@trvis/')) { visit(dependency, from); continue; }
    const directory = installedDirectory(from, name, dependency.version);
    packages.set(`${name}@${dependency.version}`, { name, directory });
    visit(dependency, directory);
  }
}
visit(productionTree, workspace);

fs.rmSync(output, { recursive: true, force: true });
fs.mkdirSync(output, { recursive: true });
const entries = [];
const versionCounts = new Map();
for (const { name } of packages.values()) versionCounts.set(name, (versionCounts.get(name) ?? 0) + 1);
for (const { name, directory } of [...packages.values()].sort((a, b) => a.name.localeCompare(b.name))) {
  const metadata = JSON.parse(fs.readFileSync(path.join(directory, 'package.json'), 'utf8'));
  // Match case-insensitively: some packages (e.g. ansi-regex) ship a lowercase
  // `license`, which fs.existsSync('LICENSE') only finds on case-insensitive
  // filesystems such as macOS, not on the Linux CI runner.
  const filesByLowerName = new Map(fs.readdirSync(directory).map(file => [file.toLowerCase(), file]));
  let licenseFile = ['license', 'license.md', 'license.txt', 'license-mit.txt', 'copying', 'copying.md']
    .map(file => filesByLowerName.get(file)).filter(Boolean)
    .map(file => path.join(directory, file))[0];
  // Firebase's npm packages carry Apache notices in their JS source rather than
  // a standalone LICENSE. Include the full Apache text distributed with the app.
  if (!licenseFile && (name === 'firebase' || name.startsWith('@firebase/')) && metadata.license === 'Apache-2.0') {
    licenseFile = path.join(sources, 'Apache-2.0');
  }
  if (!licenseFile) throw new Error(`Missing license text for ${name}@${metadata.version}`);
  const textFile = `${name.replaceAll('/', '__')}@${metadata.version}.txt`;
  fs.copyFileSync(licenseFile, path.join(output, textFile));
  entries.push({ id: versionCounts.get(name) > 1 ? `${name}@${metadata.version}` : name,
    resolvedVersion: metadata.version, license: metadata.license ?? 'See license text',
    author: typeof metadata.author === 'string' ? metadata.author : metadata.author?.name ?? name,
    projectUrl: metadata.homepage ?? metadata.repository?.url ?? metadata.repository ?? '', textFile });
}

for (const font of [
  { id: 'Material Icons', resolvedVersion: '4.0.0', license: 'Apache-2.0', author: 'Google', projectUrl: 'https://github.com/google/material-design-icons', source: 'Apache-2.0' },
  { id: 'Noto Sans JP', resolvedVersion: '2.004', license: 'OFL-1.1', author: 'Google / Adobe', projectUrl: 'https://fonts.google.com/noto/specimen/Noto+Sans+JP', source: 'OFL-1.1' },
]) {
  const textFile = `${font.id.replaceAll(' ', '-')}.txt`;
  fs.copyFileSync(path.join(sources, font.source), path.join(output, textFile));
  const { source: _source, ...entry } = font;
  entries.push({ ...entry, textFile });
}
fs.writeFileSync(path.join(output, 'index.json'), JSON.stringify(entries, null, 2) + '\n');
console.log(`Generated ${entries.length} production licenses`);

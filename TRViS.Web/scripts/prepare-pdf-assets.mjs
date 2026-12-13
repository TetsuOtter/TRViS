import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const source = fileURLToPath(new URL('../node_modules/pdfjs-dist/', import.meta.url));
const destination = fileURLToPath(new URL('../apps/web/public/pdfjs/', import.meta.url));
for (const directory of ['cmaps', 'standard_fonts', 'wasm']) {
  fs.cpSync(`${source}/${directory}`, `${destination}/${directory}`, { recursive: true });
}

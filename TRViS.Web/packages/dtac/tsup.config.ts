import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.tsx'],
  format: ['esm'],
  dts: true,
  clean: true,
  // Inline the icon SVG markup so consumers (Vite) do not turn the files into asset URLs.
  loader: { '.svg': 'text' },
  noExternal: ['@material-design-icons/svg'],
});

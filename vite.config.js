// Builds the board into one self-contained page: scripts, styles and fonts inlined, nothing fetched at run time.
// The page goes to dist/index.html and is copied to the repository root, where GitHub Pages serves it.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import solid from '@solidjs/vite-plugin';
import { viteSingleFile } from 'vite-plugin-singlefile';

const at = p => fileURLToPath(new URL(p, import.meta.url));

const copyToRoot = {
  name: 'copy-to-root',
  apply: 'build',
  closeBundle() { fs.copyFileSync(at('./dist/index.html'), at('./index.html')); }
};

export default defineConfig({
  root: 'src/app',
  base: './',
  plugins: [solid(), viteSingleFile(), copyToRoot],
  build: {
    outDir: '../../dist',
    emptyOutDir: true,
    target: ['es2020', 'safari14'],
    modulePreload: { polyfill: false },          // the polyfill calls fetch()
    cssMinify: false,                             // keeps the theme media queries readable (the build tests match them)
    assetsInlineLimit: 1024 * 1024
  }
});

// Builds the board into one self-contained page: scripts, styles and fonts inlined, nothing fetched at run time.
// The page goes to dist/index.html; GitHub Actions builds it and publishes dist/ to Pages (.github/workflows/pages.yml).
import { defineConfig } from 'vite';
import solid from '@solidjs/vite-plugin';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  root: 'src/app',
  base: './',
  plugins: [solid(), viteSingleFile()],
  build: {
    outDir: '../../dist',
    emptyOutDir: true,
    target: ['es2020', 'safari14'],
    modulePreload: { polyfill: false },          // the polyfill calls fetch()
    cssMinify: false,                             // keeps the theme media queries readable (the build tests match them)
    assetsInlineLimit: 1024 * 1024
  }
});

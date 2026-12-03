// Builds the Solid board into one self-contained page: scripts, styles and fonts inlined, nothing fetched at run time.
import { defineConfig } from 'vite';
import solid from '@solidjs/vite-plugin';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  root: 'src/app',
  base: './',
  plugins: [solid(), viteSingleFile()],
  build: {
    outDir: '../../dist/solid',
    emptyOutDir: true,
    target: ['es2020', 'safari14'],
    modulePreload: { polyfill: false },          // the polyfill calls fetch()
    cssMinify: false,                             // keeps the theme media queries readable (the build tests match them)
    assetsInlineLimit: 1024 * 1024
  }
});

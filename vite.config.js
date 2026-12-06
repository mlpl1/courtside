// Builds the board into one self-contained page: scripts, styles and fonts inlined, nothing fetched at run time.
// The page goes to dist/index.html, next to the files copied as they are from src/app/public/: the service worker
// (sw.js, its own file, as browsers require), the web app manifest and the icons (made by scripts/icons.mjs).
// GitHub Actions builds it and publishes dist/ to Pages (.github/workflows/pages.yml).
import { defineConfig } from 'vite';
import solid from '@solidjs/vite-plugin';
import tailwindcss from '@tailwindcss/vite';
import Icons from 'unplugin-icons/vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
  root: 'src/app',
  base: './',
  plugins: [solid(), tailwindcss(), Icons({ compiler: 'solid', scale: 0 }), viteSingleFile()], // icons: ~icons/<set>/<name>, inline SVG made at build time; their size comes from CSS
  build: {
    outDir: '../../dist',
    emptyOutDir: true,
    target: ['es2020', 'safari15.4'], // iOS 15.4 and later: Tailwind's utilities live in cascade layers, which Safari reads from 15.4
    modulePreload: { polyfill: false }, // the polyfill calls fetch()
    cssMinify: false, // keeps the theme media queries readable (the build tests match them)
    assetsInlineLimit: 1024 * 1024
  }
});

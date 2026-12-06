import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const root = fileURLToPath(new URL('..', import.meta.url));
const BUILDS = [
  {
    name: 'board',
    out: path.join(root, 'dist', 'index.html'),
    run: () => execFileSync(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--logLevel', 'error'], { cwd: root })
  }
];
const scriptOf = html => (/<script\b[^>]*>([\s\S]*)<\/script>/.exec(html) || [])[1] || '';

for (const b of BUILDS) {
  test(`${b.name}: the build writes one self-contained HTML document`, () => {
    fs.rmSync(b.out, { force: true }); // a stale file from an earlier build must not pass
    b.run();
    const html = fs.readFileSync(b.out, 'utf8');
    assert.ok(/^<!DOCTYPE html>/i.test(html));
    assert.match(html, /<title>[^<]+<\/title>/);
    assert.equal((html.match(/<script/g) || []).length, 1, 'one inline script');
    assert.ok(!/<script[^>]+src=/.test(html), 'no external script');
    // the only links are the manifest and the icons, files next to the page (see the next test); no stylesheet
    const links = html.match(/<link\b[^>]*>/g) || [];
    assert.deepEqual(links.map(l => (/rel="([^"]+)"/.exec(l) || [])[1]).sort(), ['apple-touch-icon', 'icon', 'manifest']);
    assert.ok(
      links.every(l => /href="\.\/[\w.-]+"/.test(l)),
      'links point next to the page: ' + links.join(' ')
    );
    // nothing is fetched at run time: the only URLs allowed are the font and Tailwind licence notes and SVG namespaces
    const urls = (html.match(/https?:\/\/[^\s"'<>)]+/g) || []).filter(
      u => !/^http:\/\/www\.w3\.org\//.test(u) && !/openfontlicense\.org|scripts\.sil\.org|^https:\/\/tailwindcss\.com$/.test(u)
    );
    assert.deepEqual(urls, []);
    assert.ok(!/\bfetch\(|XMLHttpRequest|WebSocket|@import/.test(html), 'no network calls');
    assert.match(html, /@font-face/);
    assert.match(html, /url\(data:font\/woff2;base64,/);
    assert.ok(html.length < 600 * 1024, 'under 600 KB: ' + html.length);
  });

  test(`${b.name}: the inlined script is valid JavaScript`, () => {
    const js = scriptOf(fs.readFileSync(b.out, 'utf8'));
    assert.ok(js.length > 20000);
    const tmp = path.join(os.tmpdir(), `courtside-${b.name}-${process.pid}.mjs`);
    fs.writeFileSync(tmp, js);
    try {
      assert.doesNotThrow(() => execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' }));
    } finally {
      fs.rmSync(tmp, { force: true });
    }
  });

  test(`${b.name}: the service worker, the manifest and the icons are written next to the page`, () => {
    const dir = path.dirname(b.out),
      html = fs.readFileSync(b.out, 'utf8');
    for (const [, href] of html.matchAll(/<link\b[^>]*href="\.\/([^"]+)"/g)) assert.ok(fs.existsSync(path.join(dir, href)), href);
    const man = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.webmanifest'), 'utf8'));
    assert.equal(man.start_url, './');
    assert.equal(man.scope, './');
    assert.equal(man.display, 'standalone');
    // dark bars and splash: a browser that reads only the manifest must not paint white bars over the dark board (#33)
    const dark = c => /^#[0-9a-f]{6}$/i.test(c) && [1, 3, 5].every(i => parseInt(c.slice(i, i + 2), 16) < 0x30);
    assert.ok(dark(man.theme_color) && dark(man.background_color), `${man.theme_color} ${man.background_color}`);
    assert.equal((html.match(/<meta name="theme-color"/g) || []).length, 1, 'one theme-color tag, set from the page (themeColor.ts)');
    // a PNG's width and height are the two 32-bit numbers at bytes 16 and 20 (the IHDR chunk)
    const pngSize = f => {
      const d = fs.readFileSync(path.join(dir, f));
      return d.readUInt32BE(16) + 'x' + d.readUInt32BE(20);
    };
    for (const i of man.icons) {
      assert.ok(fs.existsSync(path.join(dir, i.src)), i.src);
      if (i.type === 'image/png') assert.equal(pngSize(i.src), i.sizes, i.src);
    }
    for (const [size, purpose] of [
      ['192x192', 'any'],
      ['512x512', 'any'],
      ['512x512', 'maskable']
    ])
      assert.ok(
        man.icons.some(i => i.sizes === size && i.purpose === purpose),
        `${size} ${purpose} icon`
      );
    assert.equal(pngSize('apple-touch-icon.png'), '180x180');
    // every file the worker caches on install exists, or installing fails and nothing works offline
    const sw = fs.readFileSync(path.join(dir, 'sw.js'), 'utf8');
    assert.doesNotThrow(() => execFileSync(process.execPath, ['--check', path.join(dir, 'sw.js')], { stdio: 'pipe' }));
    const files = [...((/const FILES = \[([^\]]+)\]/.exec(sw) || [])[1] || '').matchAll(/'([^']+)'/g)].map(m => m[1]);
    assert.ok(files.length >= 5, 'files to cache: ' + files);
    for (const f of files) assert.ok(fs.existsSync(path.join(dir, f)), f);
  });

  test(`${b.name}: viewport-fit=cover comes with safe-area padding, and both themes are defined`, () => {
    const html = fs.readFileSync(b.out, 'utf8');
    assert.match(html, /viewport-fit=cover/);
    assert.match(html, /env\(safe-area-inset-bottom/);
    assert.match(html, /@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)/);
    assert.match(html, /:root\[data-theme="dark"\]/);
  });
}

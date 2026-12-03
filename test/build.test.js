import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import os from 'node:os';

const root = fileURLToPath(new URL('..', import.meta.url));
const BUILDS = [
  { name: 'board', out: path.join(root, 'dist', 'index.html'), run: () => execFileSync(process.execPath, [path.join(root, 'node_modules', 'vite', 'bin', 'vite.js'), 'build', '--logLevel', 'error'], { cwd: root }) }
];
const scriptOf = html => (/<script\b[^>]*>([\s\S]*)<\/script>/.exec(html) || [])[1] || '';

for (const b of BUILDS) {
  test(`${b.name}: the build writes one self-contained HTML document`, () => {
    fs.rmSync(b.out, { force: true });                       // a stale file from an earlier build must not pass
    b.run();
    const html = fs.readFileSync(b.out, 'utf8');
    assert.ok(/^<!DOCTYPE html>/i.test(html));
    assert.match(html, /<title>[^<]+<\/title>/);
    assert.equal((html.match(/<script/g) || []).length, 1, 'one inline script');
    assert.ok(!/<script[^>]+src=/.test(html) && !/<link[^>]+href=/.test(html), 'no external script or stylesheet');
    // nothing is fetched at run time: the only URLs allowed are the font licence note and SVG namespaces
    const urls = (html.match(/https?:\/\/[^\s"'<>)]+/g) || []).filter(u => !/^http:\/\/www\.w3\.org\//.test(u) && !/openfontlicense\.org|scripts\.sil\.org/.test(u));
    assert.deepEqual(urls, []);
    assert.ok(!/\bfetch\(|XMLHttpRequest|WebSocket|@import/.test(html), 'no network calls');
    assert.match(html, /@font-face/);
    assert.match(html, /url\(data:font\/woff2;base64,/);
    assert.ok(html.length < 600 * 1024, 'under 600 KB: ' + html.length);
  });

  test(`${b.name}: the build also writes the root index.html that GitHub Pages serves`, () => {
    assert.equal(fs.readFileSync(path.join(root, 'index.html'), 'utf8'), fs.readFileSync(b.out, 'utf8'));
  });

  test(`${b.name}: the inlined script is valid JavaScript`, () => {
    const js = scriptOf(fs.readFileSync(b.out, 'utf8'));
    assert.ok(js.length > 20000);
    const tmp = path.join(os.tmpdir(), `courtside-${b.name}-${process.pid}.mjs`);
    fs.writeFileSync(tmp, js);
    try { assert.doesNotThrow(() => execFileSync(process.execPath, ['--check', tmp], { stdio: 'pipe' })); } finally { fs.rmSync(tmp, { force: true }); }
  });

  test(`${b.name}: viewport-fit=cover comes with safe-area padding, and both themes are defined`, () => {
    const html = fs.readFileSync(b.out, 'utf8');
    assert.match(html, /viewport-fit=cover/);
    assert.match(html, /env\(safe-area-inset-bottom/);
    assert.match(html, /@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)/);
    assert.match(html, /:root\[data-theme="dark"\]/);
  });
}

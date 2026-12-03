import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const out = path.join(root, 'dist', 'index.html');

test('the build writes one self-contained HTML document', () => {
  execFileSync('node', [path.join(root, 'build-legacy.cjs')], { cwd: root });
  const html = fs.readFileSync(out, 'utf8');
  assert.ok(html.startsWith('<!DOCTYPE html>'));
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

test('the inlined script is valid JavaScript', () => {
  const html = fs.readFileSync(out, 'utf8');
  const js = html.slice(html.indexOf('<script>') + 8, html.lastIndexOf('</script>'));
  assert.ok(js.length > 20000);
  assert.doesNotThrow(() => new Function(js));
});

test('viewport-fit=cover comes with safe-area padding, and both themes are defined', () => {
  const html = fs.readFileSync(out, 'utf8');
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /env\(safe-area-inset-bottom/);
  assert.match(html, /@media \(prefers-color-scheme: dark\)\s*\{\s*:root:not\(\[data-theme="light"\]\)/);
  assert.match(html, /:root\[data-theme="dark"\]/);
});

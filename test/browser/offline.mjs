// Browser checks: offline and installable: the service worker, the manifest and the icons.
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import { chromium } from 'playwright';
import { root, pageFile, check, sleep, browser, state, saved } from './lib.mjs';

// Service workers need http(s), so this section serves the folder that holds PAGE (dist/ by default) at /courtside/,
// as GitHub Pages does, with Pages' Cache-Control header. To check a broken build, copy the whole folder, not only
// the page. The server can hand out a changed page (a new deploy) or hold the page back (Wi-Fi that carries nothing).

export default async function () {
  const dir = path.dirname(path.resolve(root, pageFile));
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml' };
  const srv = { hits: [], page: null, hold: 0 };
  const server = http.createServer((req, res) => {
    srv.hits.push(req.url);
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (!p.startsWith('/courtside/')) return res.writeHead(404).end();
    p = p.slice('/courtside'.length);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(dir, path.normalize(p));
    if (!file.startsWith(dir + path.sep) || !fs.existsSync(file)) return res.writeHead(404).end();
    const body = p === '/index.html' && srv.page ? srv.page : fs.readFileSync(file);
    const send = () =>
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream', 'cache-control': 'max-age=600' }).end(body);
    if (p === '/index.html' && srv.hold) setTimeout(send, srv.hold);
    else send();
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const site = `http://127.0.0.1:${server.address().port}/courtside/`;
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 740 }, isMobile: true, hasTouch: true });
    const page = await ctx.newPage();
    const errors = [];
    page.on('pageerror', e => errors.push('pageerror: ' + e.message));
    page.on('console', m => {
      if (m.type() === 'error') errors.push('console: ' + m.text());
    });
    const ready = async (timeout = 4000) => {
      await page.waitForSelector('#court g.puck', { timeout });
      await page.evaluate(() => document.fonts.ready);
      await sleep(300);
    };
    // reload and wait for the board; false (and a note in errors) when the page does not come, so the checks after it still run
    const reload = async (timeout = 4000) => {
      try {
        await page.reload({ timeout });
        await ready(timeout);
        return true;
      } catch (e) {
        errors.push('reload: ' + String(e?.message || e).split('\n')[0]);
        return false;
      }
    };

    await page.goto(site);
    await ready();
    // ready never settles when nothing registers: give up after 3 s
    await page.evaluate(() => Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 3000))]));
    check(
      'offline: after the first visit the service worker serves the page',
      (await reload()) && errors.length === 0 && (await page.evaluate(() => !!navigator.serviceWorker.controller)),
      { errors }
    );

    // Chrome's own install test. The headless shell the rest of the suite runs in answers "no errors" even with no
    // manifest, and a fresh context is off the record ("in-incognito"), so this asks full Chromium with a profile.
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'courtside-install-'));
    let installErrors;
    try {
      const full = await chromium.launchPersistentContext(profile, {
        channel: process.env.CHROME_PATH ? undefined : 'chromium',
        executablePath: process.env.CHROME_PATH || undefined,
        args: ['--no-sandbox']
      });
      try {
        const p = full.pages()[0] || (await full.newPage());
        await p.goto(site);
        await p.waitForSelector('#court g.puck', { timeout: 4000 });
        await p.evaluate(() => Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 3000))]));
        installErrors = (await (await full.newCDPSession(p)).send('Page.getInstallabilityErrors')).installabilityErrors.map(e => e.errorId);
      } finally {
        await full.close();
      }
    } catch (e) {
      installErrors = [String(e?.message || e).split('\n')[0]];
    } finally {
      fs.rmSync(profile, { recursive: true, force: true });
    }
    check('offline: Chrome finds nothing that keeps the board from being installed', installErrors.length === 0, installErrors);

    const man = await page
      .evaluate(async () => {
        const href = document.querySelector('link[rel="manifest"]')?.getAttribute('href');
        const m = await (await fetch(href)).json();
        const sizes = [];
        for (const i of m.icons || []) {
          const img = new Image();
          img.src = new URL(i.src, new URL(href, location.href)).href;
          await img.decode().catch(() => {});
          sizes.push({ ...i, w: img.naturalWidth, h: img.naturalHeight });
        }
        return { href, ...m, icons: sizes };
      })
      .catch(e => ({ icons: [], error: String(e?.message || e).split('\n')[0] }));
    const png = (size, purpose) => man.icons.some(i => i.type === 'image/png' && i.sizes === size && i.purpose === purpose && i.w + 'x' + i.h === size);
    check(
      'offline: the manifest names the app, opens standalone at ./ and has 192, 512 and maskable 512 px PNG icons',
      man.href === './manifest.webmanifest' &&
        man.short_name === 'Courtside' &&
        man.start_url === './' &&
        man.scope === './' &&
        man.display === 'standalone' &&
        png('192x192', 'any') &&
        png('512x512', 'any') &&
        png('512x512', 'maskable'),
      man
    );

    await page.tap('#btnUs'); // a point, saved, to see that nothing the worker does touches saved data
    await sleep(500);
    const before = await saved(page);
    await ctx.setOffline(true);
    srv.hits = [];
    errors.length = 0;
    const shown = await reload();
    const off = shown ? await state(page) : {},
      after = shown ? await saved(page) : null;
    if (shown) await page.tap('#btnThem');
    await sleep(300);
    check(
      'offline: with the network off, a reload shows the working board without asking the server',
      // the browser's own update check for sw.js can slip past Playwright's offline switch; it is not the page
      shown && errors.length === 0 && srv.hits.filter(h => !h.endsWith('/sw.js')).length === 0 && (await state(page)).them === '1',
      { errors, hits: srv.hits }
    );
    check(
      'offline: saved data is the same after the worker is installed and the board is reloaded offline',
      before !== null && off.us === '1' && JSON.stringify(after) === JSON.stringify(before),
      { us: off.us, same: JSON.stringify(after) === JSON.stringify(before) }
    );

    // a new deploy: the next load with the network on shows it, and offline then shows the new one too
    await ctx.setOffline(false);
    const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
    srv.page = html.replace(/<title>[^<]*<\/title>/, '<title>Courtside next deploy</title>');
    await reload();
    const online = await page.title();
    await ctx.setOffline(true);
    const later = (await reload()) && (await page.title());
    check(
      'offline: a new deploy shows on the next load with the network on, and offline after that',
      online === 'Courtside next deploy' && later === 'Courtside next deploy',
      { online, offline: later }
    );

    // Wi-Fi that connects but carries nothing: the cached page after a short wait, not a blank screen
    await ctx.setOffline(false);
    srv.hold = 20000;
    errors.length = 0;
    const t0 = Date.now();
    const came = await reload(15000);
    const waited = Date.now() - t0;
    // the worker waits 3 s; 8 s leaves room for a slow runner and still fails a worker that waits for the server (15 s)
    check('offline: when the server does not answer, the cached page shows within a few seconds', came && waited < 8000 && errors.length === 0, {
      waited,
      errors
    });
    srv.hold = 0;

    // a file opened in a tab (here the icon) must not take the board's place in the cache
    await page.goto(site + 'icon.svg');
    await ctx.setOffline(true);
    errors.length = 0;
    let board = false;
    try {
      await page.goto(site);
      await ready();
      board = true;
    } catch (e) {
      errors.push(String(e?.message || e).split('\n')[0]);
    }
    check('offline: opening the icon in a tab does not replace the board kept for offline use', board && errors.length === 0, { errors });
  } finally {
    server.closeAllConnections();
    server.close();
  }
}

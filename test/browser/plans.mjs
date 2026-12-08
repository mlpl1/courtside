// Browser checks: game plans in the Team sheet, and the open plan's name on the board.
import path from 'node:path';
import fs from 'node:fs';
import { format } from '../../src/app/i18n/catalogs.ts';
import { root, shots, check, sleep, open, puck, state, saved, near, dragPuckTo } from './lib.mjs';

const T = (k, p) => format('en', k, p);
const IDS = ['S', 'OH1', 'MB1', 'OPP', 'OH2', 'MB2', 'L'];
const listOf = items => new Intl.ListFormat('en-GB', { style: 'long', type: 'conjunction' }).format(items);
const SPOT = [2.6, 7.0]; // where the saved board has its zone-5 defender against their zone 4

// a board saved before game plans: the defence spot sits with the team spots, the lanes at the top level
const legacy = JSON.parse(fs.readFileSync(path.join(root, 'test/fixtures/legacy-store.json'), 'utf8'));
legacy.pat['defR.BL'] = SPOT;
legacy.view = { scenario: 'start', side: 'R', setTo: 'OH', passer: null };

// what the board says about plans; every read is safe when the controls are missing
const plansOn = page =>
  page.evaluate(() => {
    const pick = document.getElementById('planPick'),
      label = document.getElementById('planName'),
      them = [...document.querySelectorAll('#court text.c-label')].find(e => e.id !== 'planName'),
      box = e => {
        const r = e?.getBoundingClientRect();
        return r ? { l: r.left, r: r.right, t: r.top, b: r.bottom, w: r.width, h: r.height } : null;
      };
    const remove = document.querySelector('[data-act="removePlan"]');
    return {
      label: label?.textContent ?? null,
      full: label?.dataset.name ?? null,
      labelBox: box(label),
      themBox: box(them),
      court: box(document.getElementById('court')),
      options: pick ? [...pick.options].map(o => o.textContent) : null,
      value: pick?.value ?? null,
      remove: remove ? { text: remove.textContent, disabled: remove.disabled } : null,
      changed: document.getElementById('planChanged')?.textContent ?? null
    };
  });
const shownIn = (b, court) => !!b && !!court && b.w > 0 && b.h > 0 && b.l >= court.l && b.r <= court.r && b.t >= court.t && b.b <= court.b;
const apart = (a, b) => !!a && !!b && (a.r <= b.l || b.r <= a.l || a.b <= b.t || b.b <= a.t);

export default async function () {
  const { page, errors } = await open({ w: 360, h: 640, dpr: 3, mobile: true, store: legacy });
  const team = async () => {
    await page.tap('#tab-team');
    await sleep(350);
  };
  const close = async () => {
    await page.tap('.sheet.open [data-act="close"]');
    await sleep(350);
  };
  const act = async name => {
    await page.tap(`[data-act="${name}"]`, { timeout: 1000 }).catch(() => {});
    await sleep(900);
  };
  const openPlan = st => st.plans.find(p => p.id === st.plan);
  const rally = async () => {
    await page.tap('#tab-rally');
    await sleep(350);
  };
  const pressed = () => page.evaluate(() => [...document.querySelectorAll('[data-act="lane"][aria-pressed="true"]')].map(b => b.dataset.v));

  /* ----- a board saved before plans ----- */
  await page.tap('#scen button[data-scen="attack"]');
  await sleep(900);
  await page.tap('#btnNext');
  await sleep(1200);
  const s = await state(page);
  const atBlock = s.title === T('rally.stage.block') && /zone 4/.test(s.text);
  const L = (await puck(page, 'L')).p;
  let board = await plansOn(page);
  let st = await saved(page);
  const call = st.calls.find(c => c.id === openPlan(st).use.R); // the moved spot became a team call the plan uses
  await team();
  let sheet = await plansOn(page);
  check(
    'plans: a board saved before plans opens as one plan, "My plan", with its moved defence spot in a call the plan uses',
    atBlock &&
      board.label === T('team.plans.unnamed') &&
      shownIn(board.labelBox, board.court) &&
      sheet.options?.length === 1 &&
      sheet.options[0] === T('team.plans.unnamed') &&
      near(L, SPOT, 0.25) &&
      st.calls.length === 2 &&
      !!call &&
      near(call.def['defR.BL'], SPOT, 0.01),
    { title: s.title, L, board, options: sheet.options, calls: st.calls, use: openPlan(st).use }
  );

  /* ----- a new plan is a copy; changing a lane in it leaves the first plan alone ----- */
  await act('addPlan');
  const copyName = T('team.plans.unnamed') + ' 2';
  sheet = await plansOn(page);
  st = await saved(page);
  const added = sheet.options?.length === 2 && sheet.options[1] === copyName && sheet.value === st.plan && sheet.label === copyName;
  await close();
  const copied = near((await puck(page, 'L')).p, SPOT, 0.25); // the copy uses the same call
  await rally();
  const before = await pressed();
  await page.tap('[data-act="lane"][data-v="OH:L"]', { timeout: 1000 }).catch(() => {});
  await sleep(600);
  const changed = await pressed();
  st = await saved(page);
  const laneMoved = before.includes('OH:C') && changed.includes('OH:L') && openPlan(st).lanes['0t']?.OH === 'L';
  await close();
  await page.screenshot({ path: path.join(shots, 'plans-phone.png') });
  await team();
  await page.selectOption('#planPick', { index: 0 }, { timeout: 1000 }).catch(() => {});
  await sleep(1200);
  board = await plansOn(page);
  await close();
  await rally();
  const firstLanes = await pressed();
  await close();
  await team();
  st = await saved(page);
  check(
    'plans: a new plan starts as a copy; a lane changed in it stays put in the first plan',
    added &&
      copied &&
      laneMoved &&
      firstLanes.includes('OH:C') &&
      openPlan(st).lanes['0t']?.OH === 'C' &&
      board.label === T('team.plans.unnamed') &&
      board.value === st.plan &&
      (await state(page)).title === T('rally.stage.block'),
    { added, copied, before, changed, firstLanes, board }
  );

  /* ----- rename, on the board; the share link ----- */
  const WIDE = 'W'.repeat(24); // the longest, widest name a plan can have
  await page.fill('#planNameInput', WIDE, { timeout: 1000 }).catch(() => {});
  await sleep(400);
  const renamed = await plansOn(page);
  await close();
  const onBoard = await plansOn(page);
  const shortened = onBoard.label?.endsWith('…') && WIDE.startsWith(onBoard.label.slice(0, -1)); // too wide for a phone: cut short
  const renameOk =
    renamed.full === WIDE &&
    renamed.options?.[0] === WIDE &&
    !!renamed.changed?.startsWith(T('team.plans.changed', { date: '' }).trim()) &&
    (onBoard.label === WIDE || shortened) &&
    shownIn(onBoard.labelBox, onBoard.court) &&
    apart(onBoard.labelBox, onBoard.themBox);
  await team();

  const code = await page.evaluate(() => document.getElementById('shareCode')?.value ?? '');
  // loaded on a phone (at laptop width the banner sits under the score bar), then looked at on a laptop
  const lap = await open({ w: 390, h: 740, mobile: true }, code);
  await lap.page.tap('#bannerLoad', { timeout: 1000 }).catch(() => {});
  await sleep(900);
  await lap.page.setViewportSize({ width: 1280, height: 800 });
  await sleep(600);
  const lapBoard = await plansOn(lap.page);
  await lap.page.click('#tab-team', { timeout: 1000 }).catch(() => {});
  await sleep(350);
  const lapSheet = await plansOn(lap.page);
  await lap.page.screenshot({ path: path.join(shots, 'plans-laptop.png') });
  check(
    'plans: the share link carries every plan into a fresh browser',
    !!code &&
      lapSheet.options?.length === 2 &&
      lapSheet.options[0] === WIDE &&
      lapSheet.options[1] === copyName &&
      lapBoard.label === WIDE &&
      shownIn(lapBoard.labelBox, lapBoard.court) &&
      lap.errors.length === 0,
    { code: code.slice(0, 12), board: lapBoard, options: lapSheet.options, errors: lap.errors }
  );

  /* ----- delete: two taps, never the last plan ----- */
  await act('removePlan');
  const armed = await plansOn(page);
  await act('removePlan');
  const gone = await plansOn(page);
  st = await saved(page);
  check(
    'plans: renaming shows on the board; delete needs a second tap and is off for the last plan',
    renameOk &&
      armed.options?.length === 2 &&
      armed.remove?.text === T('app.confirm') &&
      gone.options?.length === 1 &&
      gone.options[0] === copyName &&
      gone.label === copyName &&
      gone.value === st.plan &&
      gone.remove?.disabled === true &&
      errors.length === 0,
    { renamed, onBoard: { label: onBoard.label, box: onBoard.labelBox, them: onBoard.themBox }, armed: armed.remove, gone, errors }
  );

  /* ----- an armed delete belongs to the plan it was armed on ----- */
  const fresh = await open({ w: 360, h: 640, dpr: 3, mobile: true, store: legacy });
  const tapIn = async name => {
    await fresh.page.tap(`[data-act="${name}"]`, { timeout: 1000 }).catch(() => {});
    await sleep(500);
  };
  await fresh.page.tap('#tab-team');
  await sleep(350);
  await tapIn('addPlan');
  await tapIn('removePlan'); // armed on the second plan
  const armedOn = await plansOn(fresh.page);
  await fresh.page.selectOption('#planPick', { index: 0 }, { timeout: 1000 }).catch(() => {});
  await sleep(500);
  await tapIn('removePlan'); // a first tap on the other plan
  const other = await plansOn(fresh.page);
  check(
    'plans: a delete armed on one plan does not delete another plan picked before the second tap',
    armedOn.remove?.text === T('app.confirm') && other.options?.length === 2 && other.remove?.text === T('app.confirm') && fresh.errors.length === 0,
    { armedOn: armedOn.remove, other, errors: fresh.errors }
  );

  /* ----- the sentence under the court is read from where the pucks stand ----- */
  const def = await open({ w: 360, h: 640, dpr: 3, mobile: true });
  // the whole text is in the Rally sheet; on a phone the sheet covers the court, so it closes again before a drag
  const fullText = async () => {
    await def.page.tap('#tab-rally');
    await sleep(350);
    const text = await def.page.evaluate(() => document.getElementById('rallyText')?.textContent ?? '');
    await def.page.tap('.sheet.open [data-act="close"]', { timeout: 1000 }).catch(() => {});
    await sleep(350);
    return text;
  };
  // the player standing on a court point at the block stage (their attack from zone 4)
  const at = async spot => {
    for (const id of IDS) {
      const pk = await puck(def.page, id);
      if (pk.shown && near(pk.p, spot, 0.05)) return { ...pk, id };
    }
    return null;
  };
  await def.page.tap('#scen button[data-scen="attack"]');
  await sleep(900);
  await def.page.tap('#btnNext');
  await sleep(1200);
  const fl = await at([3.4, 2.9]),
    fm = await at([7.25, 0.45]),
    fr = await at([8.3, 0.45]);
  const tipBefore = await fullText();
  const FL_TIP = fl ? T('rally.explain.def.tip', { who: fl.label, n: 1 }) : '?';
  if (fl) await dragPuckTo(def.page, fl.id, [3.0, 0.5]);
  await sleep(400);
  const landed = fl ? (await puck(def.page, fl.id)).p : null;
  const after = await fullText();
  const THREE = fl && fm && fr ? T('rally.explain.def.block', { who: listOf([fl.label, fm.label, fr.label]), n: 3 }) : '?';
  check(
    'defence: the sentence under the court follows a dragged defender',
    (await state(def.page)).title === T('rally.stage.block') &&
      tipBefore.includes(FL_TIP) &&
      near(landed, [3.0, 0.5], 0.25) &&
      after.includes(THREE) &&
      !after.includes(FL_TIP) &&
      def.errors.length === 0,
    { fl: fl?.label, landed, tipBefore, after, errors: def.errors }
  );
}

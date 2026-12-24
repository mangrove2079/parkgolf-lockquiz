#!/usr/bin/env node
/* 파크퀴즈 v4.1 — headless Chrome 390×844 모바일 스크린샷 + JS 오류 점검
   산출물: screenshots/v41-01-home.png …
   실행: /workspace/.tools/nodejs/nodejs/bin/node tests/screenshot.cjs
   SCREENSHOT_OUT 환경변수로 출력 폴더 지정 가능 */
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const OUT = process.env.SCREENSHOT_OUT || path.join(ROOT, 'screenshots');
const HTML = process.env.LOCKQUIZ_HTML || path.resolve(ROOT, '..', '..', 'downloads', 'parkgolf-lockquiz.html');
const CHROME = '/workspace/.tools/shot/chrome-headless-shell-linux64/chrome-headless-shell';
const LIB = '/workspace/.tools/shot/sysroot/usr/lib/x86_64-linux-gnu:/workspace/.tools/shot/sysroot/lib/x86_64-linux-gnu';
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  const puppeteer = (await import('file:///workspace/.tools/shot/node_modules/puppeteer-core/lib/puppeteer/puppeteer-core.js')).default;
  fs.mkdirSync(OUT, { recursive: true });
  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'shell',
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--font-render-hinting=none', '--allow-file-access-from-files'],
    env: { ...process.env, LD_LIBRARY_PATH: LIB },
  });
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + (e && e.message || e)));
  page.on('console', m => { if (m.type() === 'error') errors.push('console.error: ' + m.text()); });
  await page.goto('file://' + HTML, { waitUntil: 'load', timeout: 30000 });
  await page.evaluate(() => { try { localStorage.clear(); } catch (e) {} });
  await page.reload({ waitUntil: 'load' });
  await sleep(500);

  const shot = async (name) => {
    await sleep(250);
    await page.evaluate(() => { const t = document.getElementById('toast'); if (t) t.classList.add('hidden'); });
    const file = path.join(OUT, name);
    await page.screenshot({ path: file });
    console.log('shot', name);
    return file;
  };
  const click = async (sel) => { await page.click(sel); await sleep(150); };

  // 1) 홈(잠금 퀴즈) — 전체 분야 2,057문항 표시
  await shot('v41-01-home.png');

  // 2) 파크골프 탭 — 4지선다 필터 활성 + 핵심 빈출 토글
  await click('.tabBtn[data-tab="review"]');
  await sleep(300);
  await click('#typeChips [data-type="mc"]');
  await sleep(250);
  await page.evaluate(() => {
    const c = document.querySelector('#typeChips [data-type="mc"]');
    if (c) c.scrollIntoView({ inline: 'center', block: 'nearest' });
  });
  await sleep(200);
  await shot('v41-02-park-mc-filter.png');
  // 첫 카드 펼치기 → 핵심 배지 + 정답·해설 + ref 조항
  await click('#bankList .bCard button[data-act="expand"]');
  await sleep(250);
  await page.evaluate(() => { const el = document.querySelector('#bankList .bCard'); if (el) el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -12); });
  await sleep(200);
  await shot('v41-03-park-mc-detail.png');
  // 핵심 빈출만 풀기 (파크골프 66문항)
  await page.evaluate(() => window.scrollTo(0, 0));
  await click('#parkCoreChips [data-core="core"]');
  await sleep(250);
  await page.evaluate(() => { const el = document.querySelector('#parkCoreChips'); if (el) el.scrollIntoView({ block: 'center' }); });
  await sleep(200);
  await shot('v41-04-park-core.png');
  await click('#parkCoreChips [data-core="all"]');
  await click('#typeChips [data-type="all"]');

  // 3) 생체 필기 9과목 × 100 + 🔥 핵심 빈출 토글
  await click('.tabBtn[data-tab="written"]');
  await sleep(300);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot('v41-05-written-subjects.png');
  await click('#wrCoreChips [data-core="core"]');
  await sleep(250);
  await page.evaluate(() => { const el = document.querySelector('#writtenList .bCard'); if (el) el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); });
  await sleep(200);
  await shot('v41-06-written-core.png');
  await click('#wrCoreChips [data-core="all"]');
  await page.evaluate(() => window.scrollTo(0, 0));

  // 4) 필기 4지선다 풀기 — 오답(빨강) + 정답(초록) + 해설 + 핵심 배지
  await click('#btnWrittenQuiz');
  await sleep(300);
  const w1 = await page.evaluate(() => {
    const it = window.PGLQ._internals.BY_ID['w-ped-01'];
    return { ans: it.ans, q: it.q };
  });
  await click('#practiceCard .js-mc-btn[data-idx="' + ((w1.ans + 1) % 4) + '"]');
  await sleep(350);
  await page.evaluate(() => { const m = document.querySelector('#modalPractice .modal'); if (m) m.scrollTop = 0; });
  await shot('v41-07-written-mc-feedback.png');
  await click('#btnPracticeClose');

  // 5) 분야 선택 시트 (2057문항 표기)
  await click('.tabBtn[data-tab="lock"]');
  await click('#btnTrackSheet');
  await sleep(200);
  await shot('v41-08-track-sheet.png');
  await click('#sheetClose');

  console.log('JS_ERRORS=' + JSON.stringify(errors));
  fs.writeFileSync(path.join(OUT, 'v41-browser-errors.json'), JSON.stringify({ errors, checkedAt: new Date().toISOString() }, null, 2));
  await browser.close();
  if (errors.length) process.exit(1);
})().catch(e => { console.error('SCREENSHOT ERROR', e); process.exit(2); });

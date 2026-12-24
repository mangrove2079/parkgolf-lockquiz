#!/usr/bin/env node
/* 파크퀴즈 v4 — headless Chrome 390×844 모바일 스크린샷 + JS 오류 점검
   산출물: screenshots/v4-01-home.png … v4-09-written-light.png
   실행: /workspace/.tools/nodejs/nodejs/bin/node tests/screenshot.cjs */
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..');
const OUT = path.join(ROOT, 'screenshots');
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

  // 1) 홈(잠금 퀴즈) — 오늘의 첫 OX 문제
  await shot('v4-01-home.png');

  // 2) 분야 선택 시트 (정직한 탭 8개)
  await click('#btnTrackSheet');
  await sleep(200);
  await shot('v4-02-track-sheet.png');
  await click('#sheetClose');

  // 3) 파크골프 문제은행 — 파크구술 전용 필터
  await click('.tabBtn[data-tab="review"]');
  await sleep(300);
  await shot('v4-03-park-bank.png');
  await page.evaluate(() => { const c = document.querySelector('#trackChips [data-track="oral"]'); if (c) c.scrollIntoView({ inline: 'center', block: 'nearest' }); });
  await click('#trackChips [data-track="oral"]');
  await sleep(250);
  await shot('v4-04-park-oral.png');
  // 기초 규칙 탭 + 첫 카드 해설 펼치기
  await page.evaluate(() => { const c = document.querySelector('#trackChips [data-track="basic"]'); if (c) c.scrollIntoView({ inline: 'center', block: 'nearest' }); });
  await click('#trackChips [data-track="basic"]');
  await click('#bankList .bCard button[data-act="expand"]');
  await sleep(200);
  await shot('v4-05-park-basic.png');

  // 4) 생체 필기 9과목 — 과목 선택 화면
  await click('.tabBtn[data-tab="written"]');
  await sleep(300);
  await shot('v4-06-written-subjects.png');
  // 스포츠교육학 필터 → 4지선다 카드 목록
  await click('#subjectChips [data-subject="스포츠교육학"]');
  await sleep(200);
  await shot('v4-07-written-ped.png');

  // 5) 4지선다 풀기 — 오답(빨강) + 정답(초록) + 해설 화면
  await click('#subjectChips [data-subject="all"]');
  await click('#btnWrittenQuiz');
  await sleep(300);
  const w1 = await page.evaluate(() => {
    const it = window.PGLQ._internals.BY_ID['w-ped-01'];
    return { ans: it.ans, q: it.q };
  });
  await click('#practiceCard .js-mc-btn[data-idx="' + ((w1.ans + 1) % 4) + '"]');
  await sleep(350);
  await page.evaluate(() => { const m = document.querySelector('#modalPractice .modal'); if (m) m.scrollTop = 0; });
  await shot('v4-08-written-mc-feedback.png');
  await page.evaluate(() => { const fb = document.querySelector('#practiceCard .js-feedback'); if (fb) fb.scrollIntoView({ block: 'nearest' }); });
  await shot('v4-09-written-mc-explanation.png');
  // 다음 문제 → 정답 초록 화면
  await click('#btnPracticeNext');
  await sleep(250);
  const w2 = await page.evaluate(() => {
    const it = window.PGLQ._internals.BY_ID['w-ped-02'];
    return { ans: it.ans };
  });
  await click('#practiceCard .js-mc-btn[data-idx="' + w2.ans + '"]');
  await sleep(300);
  await page.evaluate(() => { const m = document.querySelector('#modalPractice .modal'); if (m) m.scrollTop = 0; });
  await shot('v4-10-written-mc-correct.png');
  await click('#btnPracticeClose');

  // 6) 공식 기출 다운로드 화면
  await click('.tabBtn[data-tab="official"]');
  await sleep(300);
  await shot('v4-11-official.png');
  await page.evaluate(() => window.scrollTo(0, 420));
  await sleep(200);
  await shot('v4-12-official-association.png');

  // 7) 라이트 테마 필기 화면
  await click('.tabBtn[data-tab="settings"]');
  await click('#btnThemeLight');
  await click('.tabBtn[data-tab="written"]');
  await sleep(300);
  await shot('v4-13-written-light.png');

  console.log('JS_ERRORS=' + JSON.stringify(errors));
  fs.writeFileSync(path.join(OUT, 'browser-errors.json'), JSON.stringify({ errors, checkedAt: new Date().toISOString() }, null, 2));
  await browser.close();
  if (errors.length) process.exit(1);
})().catch(e => { console.error('SCREENSHOT ERROR', e); process.exit(2); });

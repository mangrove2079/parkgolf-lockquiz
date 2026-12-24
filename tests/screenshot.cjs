#!/usr/bin/env node
/* 파크골프 자격증 잠금퀴즈 — headless Chrome 390×844 모바일 스크린샷 + JS 오류 점검 */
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
  const click = async (sel) => { await page.click(sel); await sleep(120); };

  // 1) 다크 잠금화면 (초기)
  await shot('01-lock-dark.png');

  // 2) OX 오답 해설 (일부러 틀려서 해설·정답 표시)
  const first = await page.evaluate(() => {
    const st = window.PGLQ.getState(); const k = Object.keys(st.daily)[0]; const d = st.daily[k];
    const it = window.PGLQ._internals.BY_ID[d.ids[d.pos]]; return { id: it.id, a: it.a, q: it.q };
  });
  await click(first.a ? '#qCard .js-ox-x' : '#qCard .js-ox-o');
  await sleep(350);
  await page.evaluate(() => window.scrollTo(0, 160));
  await shot('02-ox-feedback.png');
  await page.evaluate(() => window.scrollTo(0, 0));

  // 3) 잠금 해제 → 다음 문제 풀기 → 구술·면접 문제로 이동해 모범답안 화면
  await click('#unlockBar');
  // 단답 문제: 정답 입력 → 자가 채점
  const shortAns = await page.evaluate(() => {
    const st = window.PGLQ.getState(); const k = Object.keys(st.daily)[0]; const d = st.daily[k];
    const it = window.PGLQ._internals.BY_ID[d.ids[d.pos]]; return { id: it.id, accept: it.accept[0], q: it.q, type: it.type };
  });
  if (shortAns.type === 'short') {
    await page.type('#qCard .js-short-input', shortAns.accept);
    await click('#qCard .js-short-check');
    await sleep(200);
    await shot('03-short-check.png');
    await click('#qCard .js-grade-good');
    await click('#unlockBar');
  }
  // 3번째 OX 정답
  await page.evaluate(() => {
    const st = window.PGLQ.getState(); const k = Object.keys(st.daily)[0]; const d = st.daily[k];
    const it = window.PGLQ._internals.BY_ID[d.ids[d.pos]];
    document.querySelector(it.a ? '#qCard .js-ox-o' : '#qCard .js-ox-x').click();
  });
  await sleep(250);
  await click('#unlockBar');
  // 4번째: 구술·면접
  const curType = await page.evaluate(() => document.querySelector('#qCard .js-type-badge').textContent);
  console.log('4th question type:', curType);
  if (curType.indexOf('구술') >= 0) {
    await click('#qCard .js-oral-timer');
    await sleep(1200);
    await shot('04-oral-timer.png');
    await click('#qCard .js-show-oral');
    await sleep(350);
    await page.evaluate(() => window.scrollTo(0, 260));
    await shot('05-oral-model-answer.png');
    await page.evaluate(() => window.scrollTo(0, 0));
    await click('#qCard .js-grade-again');
    await click('#unlockBar');
  }

  // 4) 라이트(에메랄드·크림) 잠금화면
  await click('.tabBtn[data-tab="settings"]');
  await click('#btnThemeLight');
  await shot('06-settings-light.png');
  await click('.tabBtn[data-tab="lock"]');
  await sleep(300);
  await shot('07-lock-light.png');

  // 5) 야간 다크 설정 화면 (알림 시간 켜고)
  await click('.tabBtn[data-tab="settings"]');
  await click('#btnThemeDark');
  await click('#timeToggle1');
  await click('#timeToggle2');
  await sleep(200);
  await shot('08-settings-dark.png');

  // 6) 분야 선택 시트 (국가자격 트랙 포함)
  await click('.tabBtn[data-tab="lock"]');
  await click('#btnTrackSheet');
  await sleep(200);
  await shot('09-track-sheet.png');
  await click('#sheetClose');

  // 7) 복습·문제은행 (전체 목록 + 통계)
  await click('.tabBtn[data-tab="review"]');
  await sleep(300);
  await shot('10-review-bank-dark.png');

  // 8) 분야 필터: 유소년스포츠지도사 + 자체 연습 배지 카드
  await page.evaluate(() => { document.querySelector('#trackChips [data-track="youth"]').scrollIntoView({ inline: 'center', block: 'nearest' }); });
  await click('#trackChips [data-track="youth"]');
  await click('#bankList .bCard button[data-act="expand"]');
  await sleep(250);
  await shot('11-review-youth-track.png');

  // 9) 구술·면접 필터 (생활스포츠지도사 2급)
  await click('#trackChips [data-track="life"]');
  await click('#typeChips [data-type="oral"]');
  await sleep(250);
  await shot('12-review-life-oral.png');
  await click('#bankList .bCard button[data-act="solve"]');
  await sleep(250);
  await click('#practiceCard .js-show-oral');
  await sleep(250);
  await shot('13-practice-oral-interview.png');
  await click('#btnPracticeClose');

  // 10) 라이트 문제은행
  await click('#typeChips [data-type="all"]');
  await click('#trackChips [data-track="all"]');
  await page.evaluate(() => { document.querySelector('#trackChips [data-track="all"]').scrollIntoView({ inline: 'start' }); });
  await click('.tabBtn[data-tab="settings"]');
  await click('#btnThemeLight');
  await click('.tabBtn[data-tab="review"]');
  await sleep(300);
  await shot('14-review-bank-light.png');

  // 11) 60초 OX 타임어택
  await click('#btnThemeDark').catch(() => {});
  await click('.tabBtn[data-tab="settings"]');
  await click('#btnThemeDark');
  await click('.tabBtn[data-tab="review"]');
  await click('#btnTimeAttack');
  await sleep(200);
  await shot('15-timeattack-start.png');
  await click('#btnTAStart');
  await sleep(500);
  await page.evaluate(() => {
    const ta = window.PGLQ.getTA(); if (!ta.cur) return;
    document.querySelector(ta.cur.a ? '#taO' : '#taX').click();
  });
  await sleep(150);
  await shot('16-timeattack-game.png');
  await click('#btnTAEnd');
  await sleep(250);
  await shot('17-timeattack-result.png');
  await click('#btnTAFinish');

  console.log('JS_ERRORS=' + JSON.stringify(errors));
  fs.writeFileSync(path.join(OUT, 'browser-errors.json'), JSON.stringify({ errors, checkedAt: new Date().toISOString() }, null, 2));
  await browser.close();
  if (errors.length) process.exit(1);
})().catch(e => { console.error('SCREENSHOT ERROR', e); process.exit(2); });

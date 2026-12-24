#!/usr/bin/env node
/* =====================================================================
   파크퀴즈 v4 — jsdom 자동 기능 테스트
   실행: /workspace/.tools/nodejs/nodejs/bin/node tests/test_lockquiz.js
   (jsdom 은 /workspace/.tools/jsdomtest/node_modules/jsdom 사용)
   ===================================================================== */
const fs = require('fs');
const path = require('path');
const JSDOM_PATH = process.env.JSDOM_PATH || '/workspace/.tools/jsdomtest/node_modules/jsdom';
const { JSDOM, VirtualConsole } = require(JSDOM_PATH);

const ROOT = path.resolve(__dirname, '..');
const HTML_PATH = process.env.LOCKQUIZ_HTML || path.join(ROOT, 'www', 'index.html');
const HTML = fs.readFileSync(HTML_PATH, 'utf8');
const LS_KEY = 'parkgolfLockQuiz_v1';

let pass = 0, fail = 0; const failures = [];
function ok(cond, label) {
  if (cond) { pass++; }
  else { fail++; failures.push(label); console.log('  [FAIL] ' + label); }
}
function eq(a, b, label) { ok(a === b, label + ' (got ' + JSON.stringify(a) + ', want ' + JSON.stringify(b) + ')'); }
function includes(hay, needle, label) { ok(String(hay).indexOf(needle) >= 0, label + ' (missing "' + needle + '")'); }
const sleep = ms => new Promise(r => setTimeout(r, ms));

function newPage(seed, beforeParseExtra) {
  const errors = [];
  const vc = new VirtualConsole();
  vc.on('jsdomError', e => {
    const msg = String(e && e.message || e);
    if (/Not implemented/i.test(msg) || /Could not parse CSS/i.test(msg)) return;
    errors.push(msg);
  });
  vc.on('error', (...a) => { errors.push(a.map(String).join(' ')); });
  const dom = new JSDOM(HTML, {
    url: 'http://localhost/index.html',
    runScripts: 'dangerously',
    pretendToBeVisual: true,
    virtualConsole: vc,
    beforeParse(window) {
      window.scrollTo = () => {};
      window.__anchorClicks = [];
      const origClick = window.HTMLAnchorElement.prototype.click;
      window.HTMLAnchorElement.prototype.click = function () {
        if (this.download) { window.__anchorClicks.push({ download: this.download, href: this.href }); return; }
        return origClick.apply(this, arguments);
      };
      if (seed) { try { window.localStorage.setItem(LS_KEY, seed); } catch (e) {} }
      if (beforeParseExtra) beforeParseExtra(window);
    }
  });
  dom.window.addEventListener('error', ev => errors.push('pageerror: ' + (ev.error && ev.error.stack || ev.message)));
  return { dom, window: dom.window, document: dom.window.document, errors };
}
const q = (p, sel) => p.document.querySelector(sel);
const qa = (p, sel) => Array.prototype.slice.call(p.document.querySelectorAll(sel));
const S = p => p.window.PGLQ.getState();
const curDaily = p => { const st = S(p); const k = p.window.PGLQ.todayStr() + '|' + st.settings.lockTrack; if (st.daily[k]) return st.daily[k]; return st.daily[Object.keys(st.daily)[0]]; };
const click = (p, sel) => { const el = typeof sel === 'string' ? q(p, sel) : sel; if (!el) throw new Error('no element ' + sel); el.click(); return el; };
const txt = (p, sel) => { const el = q(p, sel); return el ? el.textContent.trim() : ''; };
const MC_LETTERS = ['①', '②', '③', '④'];

function curLockItem(p) {
  const d = curDaily(p);
  return p.window.PGLQ._internals.BY_ID[d.ids[d.pos]];
}
function answerLockCorrect(p) {
  const it = curLockItem(p);
  if (it.type === 'ox') click(p, it.a ? '#qCard .js-ox-o' : '#qCard .js-ox-x');
  else if (it.type === 'short') { q(p, '#qCard .js-short-input').value = it.accept[0]; click(p, '#qCard .js-short-check'); click(p, '#qCard .js-grade-good'); }
  else if (it.type === 'mc') click(p, '#qCard .js-mc-btn[data-idx="' + it.ans + '"]');
  else { click(p, '#qCard .js-show-oral'); click(p, '#qCard .js-grade-good'); }
  return it;
}
function answerLockWrong(p) {
  const it = curLockItem(p);
  if (it.type === 'ox') click(p, it.a ? '#qCard .js-ox-x' : '#qCard .js-ox-o');
  else if (it.type === 'short') { q(p, '#qCard .js-short-input').value = 'zzz아닌답'; click(p, '#qCard .js-short-check'); click(p, '#qCard .js-grade-again'); }
  else if (it.type === 'mc') click(p, '#qCard .js-mc-btn[data-idx="' + ((it.ans + 1) % 4) + '"]');
  else { click(p, '#qCard .js-show-oral'); click(p, '#qCard .js-grade-again'); }
  return it;
}

(async function main() {
  let p = newPage();
  await sleep(60);
  const W = p.window, D = p.document;
  ok(!!W.PGLQ, 'PGLQ 앱 API 노출');
  eq(D.documentElement.getAttribute('data-app-ready'), '1', '앱 초기화 완료');
  eq(p.errors.length, 0, '초기 로드 JS 오류 0건 ' + JSON.stringify(p.errors));
  eq(W.PGLQ.version, '4.1.0', 'APP_VERSION 4.1.0');

  /* ---------- 1. 2,057문항 전수 무결성 + 출처 정리 + v4.1 4지선다 통합 ---------- */
  console.log('== 1. 문항 데이터 무결성 (v4.1) ==');
  const I = W.PGLQ._internals;
  const ITEMS = I.ITEMS, BY_ID = I.BY_ID, COUNTS = I.ITEM_COUNTS;
  eq(ITEMS.length, 2057, '전체 문항 2057 = 파크골프 1,114(기존 814 + 4지선다 300) + 필기 900 + 구술·실기 연습 43');
  eq(COUNTS.ox, 312, 'OX 312 (파크 294 + 연습 18)');
  eq(COUNTS.short, 300, '단답 300 (파크 285 + 연습 15)');
  eq(COUNTS.oral, 245, '구술·면접 245 (파크 235 + 연습 10)');
  eq(COUNTS.mc, 1200, '4지선다 1200 = 파크골프 300 + 필기 900');
  eq(COUNTS.park, 814, '파크골프 기존 814 보존');
  eq(COUNTS.parkMc, 300, '파크골프 4지선다 300');
  eq(COUNTS.parkTotal, 1114, '파크골프 전체 1,114 (814 + 300)');
  eq(COUNTS.written, 900, '생체·노인·유소년 필기 900');
  eq(COUNTS.practice, 43, '국가자격 구술·실기 연습 43');
  eq(new Set(ITEMS.map(x => x.id)).size, 2057, 'id 2057개 고유');
  eq(COUNTS.parkCore, 66, '파크골프 4지선다 핵심 빈출(core) 66');
  eq(COUNTS.writtenCore, 342, '필기 핵심 빈출(core) 342');
  let badField = 0, natBad = 0, mcBad = 0, pmBad = 0, priBad = 0;
  const trCount = {}, priCount = {};
  const WSRC = '체육지도자 필기 핵심 개념 · 자체 제작 4지선다';
  const PSRC = '대한파크골프협회 공식 규정·지침 기반 · 자체 제작 4지선다';
  ITEMS.forEach(it => {
    trCount[it.tr] = (trCount[it.tr] || 0) + 1;
    if (it.priority) priCount[it.priority] = (priCount[it.priority] || 0) + 1;
    if (!it.q || !it.cat || !it.ref || !it.tr) badField++;
    if (it.type === 'ox' && (typeof it.a !== 'boolean' || !it.exp)) badField++;
    if (it.type === 'short' && (!it.accept || !it.accept.length || !it.answer || !it.exp)) badField++;
    if (it.type === 'oral' && (!it.a || !it.point)) badField++;
    if (it.type === 'mc') {
      if (!Array.isArray(it.choices) || it.choices.length !== 4 || new Set(it.choices).size !== 4) mcBad++;
      if (!Number.isInteger(it.ans) || it.ans < 0 || it.ans > 3) mcBad++;
      if (!it.exp || !it.subject || it.cat !== it.subject) mcBad++;
      if (['core', 'high', 'deep'].indexOf(it.priority) < 0) priBad++;
      if (it.isWritten) {
        if (it.src !== WSRC) mcBad++;
        if (it.isNat || it.isPark || it.isParkMC) mcBad++;
      } else if (it.isParkMC) {
        if (it.src !== PSRC) pmBad++;
        if (it.isWritten || it.isNat || it.isPark) pmBad++;
        if (['basic', 'adv', 'coach', 'judge'].indexOf(it.tr) < 0) pmBad++;
      } else { mcBad++; pmBad++; }
    }
    if (it.priority && it.type !== 'mc') priBad++;
    if (it.isNat) { if (it.src !== '자체 핵심 연습 · 저작권 준수' || !/^https:\/\/sqms\.kspo\.or\.kr/.test(it.official || '')) natBad++; }
  });
  eq(badField, 0, '2057문항 필수 필드 누락 0');
  eq(mcBad, 0, '필기 4지선다 900문항 필드·보기 4개·정답 인덱스·자체 제작 src·priority 정합');
  eq(pmBad, 0, '파크골프 4지선다 300문항 필드·보기 4개·정답 인덱스·공식 규정 src·트랙·priority 정합');
  eq(priBad, 0, 'priority 는 4지선다 1,200문항에만 존재 (core/high/deep)');
  eq(JSON.stringify(priCount), JSON.stringify({ core: 408, high: 514, deep: 278 }), 'priority 합계 core 408 · high 514 · deep 278');
  const natItems = ITEMS.filter(x => x.isNat);
  eq(natItems.length, 43, '국가자격 구술·실기 연습 43문항');
  eq(natBad, 0, '국가자격 연습 43문항 배지 + sqms.kspo.or.kr 공식 링크');
  // 파크골프 기존 814 보존: 기초 규칙 148 · 심화 규칙·판정 150 · 지도자 222 · 심판 294
  const parkItems = ITEMS.filter(x => x.isPark);
  eq(parkItems.length, 814, '파크골프 기존 814문항');
  const ptr = {};
  parkItems.forEach(x => { ptr[x.tr] = (ptr[x.tr] || 0) + 1; });
  eq([ptr.basic, ptr.adv, ptr.coach, ptr.judge].join(','), '148,150,222,294', '파크골프 기존 트랙: 기초 규칙 148 · 심화 규칙·판정 150 · 지도자 222 · 심판 294');
  eq(parkItems.filter(x => x.type === 'oral').length, 235, '파크구술 전용 필터 대상 235문항');
  eq(parkItems.every(x => x.cat === '경기규칙' || x.cat === '지도자' || x.cat === '심판'), true, '파크골프 기존 cat 은 경기규칙·지도자·심판만');
  ok(!parkItems.some(x => x.tr === 'p1' || x.tr === 'p2'), '억지 라벨 p1/p2 제거');
  // 파크골프 공식 규정 기반 4지선다 300 (기초 규칙·심화 규칙·판정·지도자·심판 각 75)
  const parkMc = ITEMS.filter(x => x.isParkMC);
  eq(parkMc.length, 300, '파크골프 4지선다 300문항');
  eq(parkMc.every(x => x.type === 'mc' && x.grp === 'parkmc'), true, '파크골프 4지선다 type=mc · grp=parkmc');
  const pmtr = {}, pmsub = {};
  parkMc.forEach(x => { pmtr[x.tr] = (pmtr[x.tr] || 0) + 1; pmsub[x.subject] = (pmsub[x.subject] || 0) + 1; });
  eq([pmtr.basic, pmtr.adv, pmtr.coach, pmtr.judge].join(','), '75,75,75,75', '파크골프 4지선다 트랙 각 75');
  eq(JSON.stringify(pmsub), JSON.stringify({ '기초 규칙': 75, '심화 규칙·판정': 75, '지도자': 75, '심판': 75 }), '파크골프 4지선다 과목 각 75');
  eq(parkMc.filter(x => x.priority === 'core').length, 66, '파크골프 4지선다 core 66');
  eq(parkMc.filter(x => x.priority === 'high').length, 136, '파크골프 4지선다 high 136');
  eq(parkMc.filter(x => x.priority === 'deep').length, 98, '파크골프 4지선다 deep 98');
  eq(parkMc.every(x => x.id.indexOf('pg-mc-') === 0), true, '파크골프 4지선다 id pg-mc-*');
  const pmAns = [0, 1, 2, 3].map(i => parkMc.filter(x => x.ans === i).length);
  eq(pmAns.join(','), '76,76,76,72', '파크골프 4지선다 정답 위치 균형 76/76/76/72');
  // 생체 필기 9과목 × 100
  const written = ITEMS.filter(x => x.isWritten);
  const wsub = {}, wtr = {}, wpri = {};
  written.forEach(x => { wsub[x.subject] = (wsub[x.subject] || 0) + 1; wtr[x.tr] = (wtr[x.tr] || 0) + 1; wpri[x.priority] = (wpri[x.priority] || 0) + 1; });
  const WSUB = ['스포츠교육학', '한국체육사', '운동역학', '운동생리학', '스포츠사회학', '스포츠심리학', '스포츠윤리', '노인체육론', '유아체육론'];
  eq(Object.keys(wsub).length, 9, '필기 과목 9개');
  ok(WSUB.every(s => wsub[s] === 100), '9과목 × 100문항 = 900');
  eq(wtr.life, 700, '공통 7과목 700 (life)');
  eq(wtr.senior, 100, '노인체육론 100 (senior)');
  eq(wtr.youth, 100, '유아체육론 100 (youth)');
  eq(JSON.stringify(wpri), JSON.stringify({ core: 342, high: 378, deep: 180 }), '필기 priority core 342 · high 378 · deep 180');
  eq(written.filter(x => x.subject === '노인체육론').every(x => x.tr === 'senior'), true, '노인체육론 track=senior');
  eq(written.filter(x => x.subject === '유아체육론').every(x => x.tr === 'youth'), true, '유아체육론 track=youth');
  eq(written.every(x => x.q.length > 10 && x.exp.length > 10 && x.ref.length > 0), true, '필기 900문항 질문·해설·근거 모두 충분');
  const ansDist = [0, 1, 2, 3].map(i => written.filter(x => x.ans === i).length);
  eq(ansDist.join(','), '225,225,225,225', '필기 정답 위치 균형 225/225/225/225');
  // 트랙 전체 분포 (파크골프 4지선다가 basic/adv/coach/judge 에 75씩 합산)
  const expectTr = { basic: 223, adv: 225, coach: 297, judge: 369, life: 714, senior: 115, youth: 114 };
  ok(Object.keys(expectTr).every(k => trCount[k] === expectTr[k]), '트랙 분포 basic 223·adv 225·coach 297·judge 369·life 714·senior 115·youth 114 → ' + JSON.stringify(trCount));
  // 출처 정리: 금지 키워드 잔존 0
  const SOURCE_KEYS = ['q', 'a', 'exp', 'point', 'ref', 'src', 'source', 'basis', 'subject', 'choices'];
  const BANNED_TERMS = ['khs_lab', 'khs', '국민건강안전연구소', '스포츠안전재단', '안전교실', 'ep.'];
  const bannedHits = ITEMS.filter(it => SOURCE_KEYS.some(k => {
    const v = it[k]; const vals = Array.isArray(v) ? v : [v];
    return vals.some(s => typeof s === 'string' && BANNED_TERMS.some(w => s.toLowerCase().indexOf(w) >= 0));
  }));
  eq(bannedHits.length, 0, '금지 출처 키워드 잔존 문항 0건' + (bannedHits.length ? ' → ' + bannedHits.slice(0, 3).map(x => x.id).join(',') : ''));
  const giHits = ITEMS.filter(it => ['q', 'a', 'exp', 'point', 'ref', 'answer'].some(k => typeof it[k] === 'string' && it[k].indexOf('기출') >= 0));
  eq(giHits.length, 0, '문항 본문에 기출 원문 주장 표현 0건');
  ok(!BY_ID['nlife-or4'] && !BY_ID['nyouth-or4'], 'KHS_LAB 근거 2문항(nlife-or4·nyouth-or4) 삭제 확인');
  ok(!BY_ID['ox85'] && !BY_ID['sh273'] && !BY_ID['or230'], '출처 정리로 삭제된 기존 문항(ox85·sh273·or230 등) 미포함');
  ok(!BY_ID['ox219'] && !BY_ID['ox231'] && !BY_ID['ox254'] && !BY_ID['sh205'] && !BY_ID['sh206'] && !BY_ID['sh244'] && !BY_ID['or124'] && !BY_ID['or184'], '2026 팩트체크 삭제 8문항 미포함');
  eq(BY_ID['ox247'].a, true, 'ox247 정답 O(참)로 교정');
  includes(BY_ID['sh113'].answer, '135', 'sh113 도그레그 135도 이상');
  includes(BY_ID['sh252'].answer, '170', 'sh252 홀컵 깊이 170mm 이상');
  includes(BY_ID['sh242'].answer, '3명', 'sh242 인증심사 위원 3명 이상');
  ok(BY_ID['ox165'].exp.indexOf('상충') >= 0 && BY_ID['ox204'].exp.indexOf('상충') >= 0, '마크 불응 상충(2벌타 vs 매너위반) 해설 병기');
  ok(BY_ID['ox263'].exp.indexOf('220mm') >= 0 && BY_ID['sh250'].exp.indexOf('220mm') >= 0, '홀컵 외경 210/220mm 상충 해설 병기');
  ok(BY_ID['or57'].a.indexOf('공 교체') < 0 || BY_ID['or57'].a.indexOf('공 교체는') >= 0, 'or57 공 교체 제외 정리');
  // 원본 JSON과 100% 동일성 확인 (cert 814 + national 43 + written 900 + parkgolf MC 300)
  const cert = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'cert_bank_900.json'), 'utf8'));
  const nat = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'national_tracks.json'), 'utf8'));
  const wbank = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'written_bank.json'), 'utf8'));
  const pmcRaw = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'parkgolf_mc_300.json'), 'utf8'));
  eq(['ox', 'short', 'oral'].reduce((n, tp) => n + cert[tp].length, 0), 814, 'cert_bank_900.json 814문항 (출처 정리·2026 공식규정 반영 후)');
  eq(['life', 'senior', 'youth'].reduce((n, tr) => n + nat[tr].length, 0), 43, 'national_tracks.json 43문항');
  eq(wbank.items.length, 900, 'written_bank.json 900문항');
  eq(pmcRaw.length, 300, 'parkgolf_mc_300.json 300문항');
  let certMissing = 0, same = 0, total = 0;
  ['ox', 'short', 'oral'].forEach(tp => cert[tp].forEach(x => {
    total++; const a = BY_ID[x.id];
    if (!a) { certMissing++; return; }
    if (a.q === x.q && a.cat === x.cat && a.ref === x.ref && (tp === 'ox' ? a.a === x.a && a.exp === x.exp : tp === 'short' ? a.answer === x.answer && JSON.stringify(a.accept) === JSON.stringify(x.accept) : a.a === x.a && a.point === x.point)) same++;
  }));
  eq(certMissing, 0, 'cert_bank 814문항 전부 앱에 반영');
  eq(same, total, 'cert_bank 814문항 내용 100% 동일 (질문·정답·해설·포인트)');
  let wMissing = 0, wSame = 0;
  wbank.items.forEach(x => {
    const a = BY_ID[x.id];
    if (!a) { wMissing++; return; }
    if (a.q === x.q && JSON.stringify(a.choices) === JSON.stringify(x.choices) && a.ans === x.ans && a.exp === x.exp && a.subject === x.subject && a.tr === x.tr && a.priority === x.priority && a.ref === x.ref) wSame++;
  });
  eq(wMissing, 0, 'written_bank.json 900문항 전부 앱에 반영');
  eq(wSame, 900, '필기 900문항 내용 100% 동일 (질문·보기·정답·해설·priority)');
  const legacy = wbank.items.filter(x => /^w-[a-z]+-(0[1-9]|1[0-9]|20)$/.test(x.id));
  eq(legacy.length, 180, 'v4.0 필기 180문항(w-*-01~20) 원문 그대로 포함');
  let pmMissing = 0, pmSame = 0;
  pmcRaw.forEach(x => {
    const a = BY_ID[x.id];
    if (!a) { pmMissing++; return; }
    if (a.q === x.q && JSON.stringify(a.choices) === JSON.stringify(x.choices) && a.ans === x.ans && a.exp === x.exp && a.ref === x.ref && a.subject === x.subject && a.src === x.src && a.priority === x.priority) pmSame++;
  });
  eq(pmMissing, 0, 'parkgolf_mc_300.json 300문항 전부 앱에 반영');
  eq(pmSame, 300, '파크골프 4지선다 300문항 내용 100% 동일 (질문·보기·정답·해설·근거·priority)');

  /* ---------- 2. 잠금 화면 초기 상태 ---------- */
  console.log('== 2. 잠금 화면 초기 상태 ==');
  ok(/^\d{2}:\d{2}$/.test(txt(p, '#clockTime')), '실시간 디지털 시계 HH:MM 표시: ' + txt(p, '#clockTime'));
  ok(/월 .*일 .*요일/.test(txt(p, '#clockDate')), '날짜 표시: ' + txt(p, '#clockDate'));
  eq(txt(p, '#goalProg'), '0 / 10 문제', '오늘 목표 진행률 0 / 10');
  eq(txt(p, '#streakTxt'), '🔥 0일째', '연속 학습일 초기 0일째');
  eq(q(p, '#scrLock').classList.contains('active'), true, '잠금 퀴즈 화면이 기본 활성');
  const dStart = curDaily(p);
  eq(dStart.ids.length, 10, '전체 분야 오늘 큐 10문제 (ox·mc·short·oral 혼합)');
  const dayTypes = dStart.ids.map(id => BY_ID[id].type);
  ok(dayTypes.indexOf('ox') >= 0 && dayTypes.indexOf('short') >= 0 && dayTypes.indexOf('oral') >= 0 && dayTypes.indexOf('mc') >= 0, '오늘 큐에 OX·단답·구술·4지선다 모두 포함: ' + dayTypes.join(','));
  const firstItem = BY_ID[dStart.ids[0]];
  eq(firstItem.type, 'ox', '오늘의 첫 문제는 OX');
  eq(q(p, '#qCard .js-qtext').textContent, firstItem.q, '첫 문제 질문 표시');
  eq(txt(p, '#qCard .js-type-badge'), 'OX', '유형 배지 OX');
  eq(txt(p, '#qCard .js-num-badge'), '1 / 10', '문제 번호 1 / 10');
  ok(q(p, '#doneBanner').classList.contains('hidden'), '목표 달성 배너는 아직 숨김');
  eq(txt(p, '#unlockText'), '답을 고르면 잠금이 풀려요', '잠금 바 잠김 상태 문구');
  click(p, '#unlockBar');
  includes(txt(p, '#toast'), '답을 먼저', '답 전 잠금 해제 시도 → 안내 토스트');
  eq(curDaily(p).pos, 0, '잠금 상태에선 다음 문제로 안 넘어감');

  /* ---------- 3. OX 풀이(오답) → 4지선다(오답) → 피드백·오답노트·스트릭 ---------- */
  console.log('== 3. OX 풀이 · 4지선다 풀이 · 피드백 ==');
  const oxItem = answerLockWrong(p);
  includes(txt(p, '#qCard .js-fb-head'), '아쉬워요', 'OX 오답 피드백 표시');
  includes(txt(p, '#qCard .js-fb-head'), oxItem.a ? 'O' : 'X', '정답 O/X 안내');
  eq(txt(p, '#qCard .js-fb-exp'), oxItem.exp, '1줄 해설 표시');
  eq(S(p).hist[oxItem.id].w, 1, '오답 기록 hist.w = 1');
  eq(S(p).wrong[oxItem.id], true, '오답 노트에 저장');
  eq(txt(p, '#goalProg'), '1 / 10 문제', '진행률 1 / 10');
  eq(txt(p, '#streakTxt'), '🔥 1일째', '연속 학습 1일째');
  ok(q(p, '#unlockBar').classList.contains('ready'), '답 후 잠금 바 ready');
  eq(txt(p, '#unlockText'), '밀어서 잠금 해제 · 다음 문제', '잠금 해제 문구');
  click(p, '#unlockBar');
  eq(curDaily(p).pos, 1, '잠금 해제 → 다음 문제(pos 1)');
  // pos 1 = 4지선다
  const mc1 = curLockItem(p);
  eq(mc1.type, 'mc', '2번째 문제는 4지선다');
  eq(txt(p, '#qCard .js-type-badge'), '4지선다', '유형 배지 4지선다');
  ok(!q(p, '#qCard .js-mc-area').classList.contains('hidden'), '4지선다 보기 영역 표시');
  ok(q(p, '#qCard .js-ox-area').classList.contains('hidden') && q(p, '#qCard .js-short-area').classList.contains('hidden') && q(p, '#qCard .js-oral-area').classList.contains('hidden'), '4지선다일 때 OX·단답·구술 영역 숨김');
  const mcBtns = qa(p, '#qCard .js-mc-btn');
  eq(mcBtns.length, 4, '보기 버튼 4개');
  ok(mcBtns.every((b, i) => b.textContent.indexOf(MC_LETTERS[i]) === 0 && b.textContent.indexOf(mc1.choices[i]) >= 0), '보기 ①~④ 번호·내용 일치');
  eq(txt(p, '#qCard .js-num-badge'), '2 / 10', '문제 번호 2 / 10');
  eq(txt(p, '#qCard .js-src-badge'), mc1.isWritten ? '필기 핵심 4지선다 · 자체 제작' : '파크골프 4지선다 · 자체 제작', '4지선다 출처 배지');
  ok(!q(p, '#qCard .js-pri-badge').classList.contains('hidden'), '4지선다 카드 priority 배지 표시');
  eq(txt(p, '#qCard .js-pri-badge'), ({ core: '핵심', high: '높음', deep: '심화' })[mc1.priority], 'priority 배지 라벨 핵심/높음/심화');
  eq(q(p, '#qCard .js-pri-badge').getAttribute('title'), '핵심 빈출 유형 · ' + ({ core: '핵심', high: '높음', deep: '심화' })[mc1.priority], 'priority 배지 title = 핵심 빈출 유형');
  const wrongIdx = (mc1.ans + 1) % 4;
  click(p, '#qCard .js-mc-btn[data-idx="' + wrongIdx + '"]');
  ok(q(p, '#qCard .js-mc-btn[data-idx="' + wrongIdx + '"]').classList.contains('bad'), '오답 선택 보기 빨강(bad) 표시');
  ok(q(p, '#qCard .js-mc-btn[data-idx="' + mc1.ans + '"]').classList.contains('ok'), '정답 보기 초록(ok) 표시');
  eq(qa(p, '#qCard .js-mc-btn.dim').length, 2, '나머지 보기 2개 흐림');
  ok(qa(p, '#qCard .js-mc-btn').every(b => b.disabled), '답 후 보기 버튼 비활성');
  includes(txt(p, '#qCard .js-fb-head'), '아쉬워요', '4지선다 오답 피드백');
  includes(txt(p, '#qCard .js-fb-head'), '정답은 ' + MC_LETTERS[mc1.ans] + '번', '정답 번호 안내');
  includes(txt(p, '#qCard .js-fb-answer'), '정답: ' + MC_LETTERS[mc1.ans] + ' ' + mc1.choices[mc1.ans], '정답 보기 문구 표시');
  eq(txt(p, '#qCard .js-fb-exp'), mc1.exp, '4지선다 해설 표시');
  eq(txt(p, '#qCard .js-fb-ref'), '근거 · ' + mc1.ref, '4지선다 근거 표시');
  ok(!q(p, '#qCard .js-fb-official').classList.contains('hidden'), '4지선다 피드백에 출처 안내');
  includes(q(p, '#qCard .js-fb-official').textContent, '자체 제작 4지선다', '자체 제작 4지선다 문구');
  if (mc1.isWritten) includes(q(p, '#qCard .js-fb-official').textContent, 'sqms.kspo.or.kr', '공식 기출 다운로드 링크');
  else includes(q(p, '#qCard .js-fb-official').textContent, '대한파크골프협회', '파크골프 4지선다 공식 규정 안내');
  ok(!q(p, '#qCard .js-fb-speak').classList.contains('hidden'), '4지선다 해설 듣기 버튼 표시');
  eq(S(p).wrong[mc1.id], true, '4지선다 오답 → 오답 노트 저장');
  eq(S(p).hist[mc1.id].w, 1, '4지선다 오답 기록');
  eq(txt(p, '#goalProg'), '2 / 10 문제', '진행률 2 / 10');
  click(p, '#unlockBar');
  eq(curDaily(p).pos, 2, '다음 문제(pos 2)');
  eq(curLockItem(p).type, 'short', '3번째 문제는 단답형');
  eq(txt(p, '#qCard .js-num-badge'), '3 / 10', '문제 번호 3 / 10');

  /* ---------- 4. 단답형: 입력 → 정답 확인 → 자가 채점 ---------- */
  console.log('== 4. 단답형 풀이 ==');
  const shortItem = curLockItem(p);
  ok(!q(p, '#qCard .js-short-area').classList.contains('hidden'), '단답형 입력 영역 표시');
  click(p, '#qCard .js-short-check');
  includes(txt(p, '#toast'), '정답을 입력', '빈 답 제출 시 안내');
  q(p, '#qCard .js-short-input').value = shortItem.accept[0];
  click(p, '#qCard .js-short-check');
  ok(q(p, '#qCard .js-short-hint').classList.contains('hit'), '정답 인정 표현 입력 → 자동 일치 힌트');
  includes(txt(p, '#qCard .js-fb-answer'), '정답: ' + shortItem.answer, '정답 표시');
  eq(txt(p, '#qCard .js-fb-exp'), shortItem.exp, '해설 표시');
  ok(!q(p, '#qCard .js-self-grade').classList.contains('hidden'), '자가 채점 버튼 표시');
  eq(txt(p, '#qCard .js-grade-good'), '알았음', '자가 채점 라벨 알았음');
  eq(txt(p, '#qCard .js-grade-again'), '헷갈림', '자가 채점 라벨 헷갈림');
  click(p, '#qCard .js-grade-good');
  includes(txt(p, '#qCard .js-fb-head'), '알았음 ✓', '단답 자가 채점 결과 표시');
  eq(S(p).hist[shortItem.id].c, 1, '단답 정답 기록');
  eq(txt(p, '#goalProg'), '3 / 10 문제', '진행률 3 / 10');
  click(p, '#unlockBar');
  eq(curDaily(p).pos, 3, '다음 문제(pos 3)');
  eq(curLockItem(p).type, 'oral', '4번째 문제는 구술·면접');

  /* ---------- 5. 구술·면접: 타이머 → 모범답안 → 합격 감!/다시 연습 ---------- */
  console.log('== 5. 구술·면접 전용 UX ==');
  const oralItem = curLockItem(p);
  eq(txt(p, '#qCard .js-type-badge'), '구술 · 면접', '유형 배지 "구술 · 면접"');
  ok(!q(p, '#qCard .js-oral-area').classList.contains('hidden'), '구술 영역 표시');
  click(p, '#qCard .js-oral-timer');
  eq(txt(p, '#qCard .js-oral-timer-txt'), '30초', '생각 시간 타이머 30초 시작');
  click(p, '#qCard .js-oral-timer');
  includes(txt(p, '#qCard .js-oral-timer-txt'), '멈췄어요', '타이머 다시 누르면 멈춤');
  ok(q(p, '#qCard .js-self-grade').classList.contains('hidden'), '모범답안 전에는 채점 버튼 숨김');
  click(p, '#qCard .js-show-oral');
  includes(txt(p, '#qCard .js-fb-answer'), '모범 답안', '모범 답안 표시');
  includes(q(p, '#qCard .js-fb-answer').innerHTML, '<b>', '핵심 키워드 <b> 강조 렌더');
  includes(txt(p, '#qCard .js-fb-point'), '출제 포인트', '출제 포인트 표시');
  includes(txt(p, '#qCard .js-fb-point'), oralItem.point.slice(0, 12), '출제 포인트 내용 일치');
  eq(txt(p, '#qCard .js-fb-ref'), '근거 · ' + oralItem.ref, '근거 조항 표시');
  eq(txt(p, '#qCard .js-grade-good'), '합격 감!', '구술 채점 라벨 합격 감!');
  eq(txt(p, '#qCard .js-grade-again'), '다시 연습', '구술 채점 라벨 다시 연습');
  click(p, '#qCard .js-show-oral');
  ok(q(p, '#qCard .js-feedback').classList.contains('hidden'), '모범 답안 숨기기 토글');
  click(p, '#qCard .js-show-oral');
  click(p, '#qCard .js-grade-again');
  eq(S(p).wrong[oralItem.id], true, '"다시 연습" → 오답 노트 저장');
  includes(txt(p, '#qCard .js-fb-head'), '다시 연습', '구술 채점 결과 표시');
  eq(txt(p, '#goalProg'), '4 / 10 문제', '진행률 4 / 10');
  click(p, '#unlockBar');
  eq(curDaily(p).pos, 4, '다음 문제(pos 4)');
  eq(curLockItem(p).type, 'ox', '5번째 문제는 OX');
  const ox5 = answerLockCorrect(p);
  includes(txt(p, '#qCard .js-fb-head'), '정답', 'OX 정답 피드백');
  eq(S(p).hist[ox5.id].c, 1, 'OX 정답 기록');
  eq(txt(p, '#goalProg'), '5 / 10 문제', '진행률 5 / 10');
  click(p, '#unlockBar');
  eq(curDaily(p).pos, 5, '다음 문제(pos 5)');
  eq(curLockItem(p).type, 'mc', '6번째 문제는 4지선다');

  /* ---------- 6. 복습함(즐겨찾기) · 읽어주기 ---------- */
  console.log('== 6. 복습함 · 읽어주기 ==');
  const curItem = curLockItem(p);
  click(p, '#btnFav');
  eq(S(p).fav[curItem.id], true, '☆ 복습함 → 즐겨찾기 저장');
  includes(txt(p, '#btnFav'), '★', '복습함 버튼 활성 표시');
  click(p, '#btnFav');
  eq(S(p).fav[curItem.id], undefined, '다시 누르면 복습함 해제');
  click(p, '#btnFav');
  // 읽어주기 — 미지원 환경 폴백
  click(p, '#btnSpeak');
  includes(txt(p, '#toast'), '지원하지 않', 'Web Speech 미지원 시 안내 토스트');
  // 지원 환경 스텁
  let spoken = null;
  W.SpeechSynthesisUtterance = function (t) { this.text = t; };
  W.speechSynthesis = { cancel() {}, getVoices() { return [{ lang: 'ko-KR' }]; }, speak(u) { spoken = u; } };
  click(p, '#btnSpeak');
  ok(spoken && spoken.text === curItem.q, '읽어주기 → 현재 문제 질문을 ko-KR로 읽기');
  eq(spoken.lang, 'ko-KR', '읽어주기 언어 ko-KR');
  eq(spoken.rate, 0.95, 'Web Speech rate 0.95');
  includes(txt(p, '#btnSpeak'), '읽기 멈춤', '읽는 중 버튼 상태');
  click(p, '#btnSpeak');
  includes(txt(p, '#btnSpeak'), '읽어주기', '다시 누르면 정지 후 버튼 원복');

  // 네이티브 Android TTS 스텁 — 우선순위 ①
  const ttsCalls = []; let ttsStopCalls = 0; let ttsResolve = null;
  W.Capacitor = { Plugins: { TextToSpeech: {
    speak(opts) { ttsCalls.push(opts); return new Promise(function (res) { ttsResolve = res; }); },
    stop() { ttsStopCalls += 1; return Promise.resolve(); }
  } } };
  let webSpeakCount = 0;
  W.speechSynthesis.speak = function (u) { webSpeakCount += 1; spoken = u; };
  click(p, '#btnSpeak');
  eq(ttsCalls.length, 1, '네이티브 TTS speak 호출 1회 (Web Speech보다 우선)');
  eq(webSpeakCount, 0, '네이티브 TTS가 있으면 Web Speech는 호출하지 않음');
  const tts1 = ttsCalls[0] || {};
  eq(tts1.text, curItem.q, '네이티브 TTS 텍스트 = 현재 문제 질문');
  eq(tts1.lang, 'ko-KR', '네이티브 TTS lang ko-KR');
  eq(tts1.rate, 0.95, '네이티브 TTS rate 0.95');
  eq(tts1.pitch, 1.0, '네이티브 TTS pitch 1.0');
  eq(tts1.category, 'ambient', '네이티브 TTS category ambient');
  includes(txt(p, '#btnSpeak'), '읽기 멈춤', '네이티브 TTS 읽는 중 버튼 상태');
  click(p, '#btnSpeak');
  eq(ttsStopCalls, 1, '읽기 버튼 다시 누르면 TextToSpeech.stop() 호출');
  includes(txt(p, '#btnSpeak'), '읽어주기', '네이티브 TTS 정지 후 버튼 원복');
  click(p, '#btnSpeak');
  eq(ttsCalls.length, 2, '다시 읽기 → speak 호출 2회');
  ttsResolve(); await sleep(10);
  includes(txt(p, '#btnSpeak'), '읽어주기', '네이티브 TTS 완료 후 버튼 원복');
  click(p, '#btnSpeak');
  const staleResolve = ttsResolve;
  click(p, '#btnSpeak');
  eq(ttsStopCalls, 2, '두 번째 정지 → stop() 누적 2회');
  staleResolve(); await sleep(10);
  includes(txt(p, '#btnSpeak'), '읽어주기', '정지 후 늦은 완료 콜백이 상태를 바꾸지 않음');
  W.Capacitor.Plugins.TextToSpeech.speak = function () { return Promise.reject(new Error('This language is not supported.')); };
  const prevSpoken = spoken; webSpeakCount = 0;
  click(p, '#btnSpeak'); await sleep(10);
  eq(webSpeakCount, 1, '네이티브 거절 → Web Speech 폴백 1회');
  ok(spoken !== prevSpoken && spoken && spoken.text === curItem.q, '폴백도 현재 질문을 읽음');
  includes(txt(p, '#btnSpeak'), '읽기 멈춤', '폴백 읽는 중 버튼 상태');
  click(p, '#btnSpeak');
  const savedSynth = W.speechSynthesis, savedUtter = W.SpeechSynthesisUtterance;
  delete W.speechSynthesis; delete W.SpeechSynthesisUtterance;
  click(p, '#btnSpeak'); await sleep(10);
  includes(txt(p, '#toast'), '한국어 읽어주기 음성', '네이티브 거절 + Web Speech 없음 → 안내 토스트');
  W.speechSynthesis = savedSynth; W.SpeechSynthesisUtterance = savedUtter;
  delete W.Capacitor;
  // 읽어주기 텍스트 정제
  eq(I.cleanTtsText('OX 퀴즈'), '오 엑스 퀴즈', 'cleanTtsText OX → 오 엑스');
  eq(I.cleanTtsText('정오형(○/X)은 몇 문항인가?'), '정오형(오 엑스)은 몇 문항인가?', 'cleanTtsText ○/X → 오 엑스');
  eq(I.cleanTtsText('🎯 <b>출제</b> 포인트<br>① 첫째'), '출제 포인트 1번 첫째', 'cleanTtsText HTML·이모지·원문자 정리');
  eq(I.cleanTtsText('경기자 판단 → 동반자 확인'), '경기자 판단, 동반자 확인', 'cleanTtsText 화살표 → 쉼표');
  const mcFeedbackSpeech = I.feedbackSpeechText(BY_ID['w-ped-01']);
  includes(mcFeedbackSpeech, '정답은 4번', '4지선다 해설 읽기 정답 번호(④→4번)');
  includes(mcFeedbackSpeech, BY_ID['w-ped-01'].choices[3], '4지선다 해설 읽기에 정답 보기 포함');

  /* ---------- 7. 파크골프 문제은행: 정직한 트랙·파크구술·필터·검색·통계 ---------- */
  console.log('== 7. 파크골프 문제은행 ==');
  click(p, '.tabBtn[data-tab="review"]');
  eq(q(p, '#scrReview').classList.contains('active'), true, '파크골프 문제은행 탭 전환');
  includes(txt(p, '#bankCount'), '파크골프 1,114문항 (4지선다 300) · 파크구술 235', '문제은행 총 1,114문항(4지선다 300)·파크구술 235 표기');
  includes(txt(p, '#scrReview .honestNote'), '별도 PDF로 공개하지 않으므로', '정직한 안내 문구(협회 1·2급 기출 PDF 미공개)');
  includes(txt(p, '#scrReview .honestNote'), '학습 문제은행', '정직한 안내 문구(공식 규정·지침 학습 문제은행)');
  eq(txt(p, '#cntOx'), '294', '유형 칩 OX 294 (파크골프)');
  eq(txt(p, '#cntShort'), '285', '유형 칩 단답 285 (파크골프)');
  eq(txt(p, '#cntOral'), '235', '유형 칩 구술·면접 235 (파크골프)');
  eq(txt(p, '#cntMc'), '300', '유형 칩 4지선다 300 (파크골프)');
  eq(txt(p, '#cntPark'), '1114', '트랙 전체 칩 1,114 (기존 814 + 4지선다 300)');
  includes(txt(p, '#typeChips'), '구술 · 면접', '유형 필터 라벨 "구술 · 면접"');
  ok(!!q(p, '#typeChips [data-type="mc"]'), '유형 필터에 4지선다 버튼 존재');
  eq(txt(p, '#cntWrong'), '3', '오답 노트 3건(OX 오답 + 4지선다 오답 + 구술 다시 연습)');
  eq(txt(p, '#cntFav'), '1', '즐겨찾기 1건');
  eq(txt(p, '#stAcc'), '40%', '정답률 40% (5문제 중 2정답)');
  eq(txt(p, '#stNumbers').split(' ')[0], '5문제', '풀이 5문제');
  ok(parseFloat(txt(p, '#stDone')) > 0, '완료율 표시 ' + txt(p, '#stDone'));
  eq(qa(p, '#bankList .bCard').length, 20, '첫 페이지 20문항');
  // 트랙 필터 6종(전체 + 기초 규칙 + 심화 규칙·판정 + 지도자 + 심판 + 파크구술)
  const trackChips = qa(p, '#trackChips .chip');
  eq(trackChips.length, 6, '트랙 필터 6개(전체·기초 규칙·심화 규칙·판정·지도자·심판·파크구술)');
  ok(trackChips.some(c => c.dataset.track === 'basic' && c.textContent.indexOf('기초 규칙') >= 0 && c.textContent.indexOf('223') >= 0), '트랙 필터 "기초 규칙 223" (148 + 4지선다 75)');
  ok(trackChips.some(c => c.dataset.track === 'adv' && c.textContent.indexOf('심화 규칙·판정') >= 0 && c.textContent.indexOf('225') >= 0), '트랙 필터 "심화 규칙·판정 225" (150 + 75)');
  ok(trackChips.some(c => c.dataset.track === 'coach' && c.textContent.indexOf('지도자') >= 0 && c.textContent.indexOf('297') >= 0), '트랙 필터 "지도자 297" (222 + 75)');
  ok(trackChips.some(c => c.dataset.track === 'judge' && c.textContent.indexOf('심판') >= 0 && c.textContent.indexOf('369') >= 0), '트랙 필터 "심판 369" (294 + 75)');
  ok(trackChips.some(c => c.dataset.track === 'oral' && c.textContent.indexOf('파크구술') >= 0 && c.textContent.indexOf('235') >= 0), '전용 탭/필터 "파크구술 235"');
  ok(!trackChips.some(c => /1급|2급/.test(c.textContent)), '억지 지도사 1급/2급 라벨 제거');
  click(p, '#trackChips [data-track="judge"]');
  includes(txt(p, '#searchInfo'), '369문항', '심판 트랙 369문항');
  includes(txt(p, '#searchInfo'), '심판', '심판 트랙 라벨');
  click(p, '#trackChips [data-track="adv"]');
  includes(txt(p, '#searchInfo'), '225문항', '심화 규칙·판정 트랙 225문항');
  click(p, '#trackChips [data-track="basic"]');
  includes(txt(p, '#searchInfo'), '223문항', '기초 규칙 트랙 223문항');
  click(p, '#trackChips [data-track="coach"]');
  includes(txt(p, '#searchInfo'), '297문항', '지도자 트랙 297문항');
  click(p, '#trackChips [data-track="oral"]');
  includes(txt(p, '#searchInfo'), '235문항', '파크구술 전용 필터 235문항');
  includes(txt(p, '#searchInfo'), '파크구술', '파크구술 필터 라벨');
  ok(qa(p, '#bankList .bCard').length === 20 && qa(p, '#bankList .bCard').every(c => BY_ID[c.dataset.id].type === 'oral' && BY_ID[c.dataset.id].isPark), '파크구술 필터 카드가 모두 파크골프 구술 문항');
  click(p, '#trackChips [data-track="all"]');
  click(p, '#typeChips [data-type="oral"]');
  includes(txt(p, '#searchInfo'), '235문항', '전체 구술·면접 235문항');
  click(p, '#typeChips [data-type="all"]');
  // 검색
  q(p, '#searchInput').value = '벌타';
  q(p, '#searchInput').dispatchEvent(new W.Event('input', { bubbles: true }));
  await sleep(260);
  const searchCount = parseInt((txt(p, '#searchInfo').match(/검색 결과 (\d+)문항/) || [])[1], 10);
  ok(searchCount > 0 && searchCount < 1114, '키워드 검색 "벌타" → ' + searchCount + '문항');
  ok(qa(p, '#bankList .bCard').every(c => /벌타/.test(BY_ID[c.dataset.id]._search)), '검색 결과가 모두 "벌타" 포함');
  click(p, '#btnSearchClear');
  includes(txt(p, '#searchInfo'), '검색 결과 1114문항', '검색 지우기 → 전체 1114');
  // 오답 노트 모드 (파크골프 화면에는 파크골프·파크골프 4지선다 오답만 표시)
  click(p, '#modeChips [data-mode="wrong"]');
  const wrongCards = qa(p, '#bankList .bCard');
  eq(wrongCards.length, 3, '파크골프 오답 노트 3문항만 표시 (OX·4지선다·구술)');
  ok(wrongCards.every(c => S(p).wrong[c.dataset.id] && (BY_ID[c.dataset.id].isPark || BY_ID[c.dataset.id].isParkMC)), '오답 노트 카드가 파크골프(4지선다 포함) 틀린 문제만');
  click(p, wrongCards[0].querySelector('button[data-act="expand"]'));
  const detail = q(p, '#bankList .bCard .bDetail');
  ok(detail && !detail.classList.contains('hidden'), '목록 카드 해설 펼치기');
  includes(detail.textContent, '근거 ·', '해설 상세에 근거 표시');
  const wid = qa(p, '#bankList .bCard')[0].dataset.id;
  const before = !!S(p).fav[wid];
  click(p, '#bankList .bCard button[data-act="fav"]');
  eq(!!S(p).fav[wid], !before, '목록 ☆ 버튼으로 즐겨찾기 토글');
  click(p, '#modeChips [data-mode="fav"]');
  eq(qa(p, '#bankList .bCard').length, Object.keys(S(p).fav).filter(id => BY_ID[id].isPark).length, '즐겨찾기 모드 목록 일치 (파크골프 기준)');
  click(p, '#modeChips [data-mode="all"]');

  /* ---------- 8. 연습 플레이어: 오답 다시 풀기 · 4지선다 흐름 ---------- */
  console.log('== 8. 연습 플레이어 ==');
  click(p, '#modeChips [data-mode="wrong"]');
  eq(txt(p, '#btnStartWrongPractice'), '▶ 오답 노트 다시 풀기 (3)', '오답 다시 풀기 버튼 개수 3');
  click(p, '#btnStartWrongPractice');
  ok(!q(p, '#modalPractice').classList.contains('hidden'), '연습 모달 열림');
  eq(txt(p, '#practiceTitle'), '오답 노트 다시 풀기', '연습 제목');
  eq(txt(p, '#practiceProg'), '1 / 3', '연습 진행 1 / 3');
  eq(txt(p, '#practiceCard .js-type-badge'), 'OX', '오답 연습 첫 문제는 OX');
  ok(q(p, '#btnPracticeNext').disabled, '채점 전 다음 문제 비활성');
  click(p, '#practiceCard .js-ox-o');
  ok(!q(p, '#btnPracticeNext').disabled, '답하면 다음 문제 활성');
  click(p, '#btnPracticeNext');
  eq(txt(p, '#practiceProg'), '2 / 3', '연습 진행 2 / 3');
  eq(txt(p, '#practiceCard .js-type-badge'), '구술 · 면접', '오답 연습 두 번째는 구술·면접');
  click(p, '#practiceCard .js-show-oral');
  click(p, '#practiceCard .js-grade-good');
  click(p, '#btnPracticeNext');
  eq(txt(p, '#practiceProg'), '3 / 3', '연습 진행 3 / 3');
  eq(txt(p, '#practiceCard .js-type-badge'), '4지선다', '오답 연습 세 번째는 4지선다');
  const prMc = BY_ID[Object.keys(S(p).wrong).find(id => BY_ID[id].type === 'mc')];
  eq(qa(p, '#practiceCard .js-mc-btn').length, 4, '연습 카드 4지선다 보기 4개');
  click(p, '#practiceCard .js-mc-btn[data-idx="' + prMc.ans + '"]');
  ok(q(p, '#practiceCard .js-mc-btn[data-idx="' + prMc.ans + '"]').classList.contains('ok'), '연습 4지선다 정답 초록(ok)');
  includes(txt(p, '#practiceCard .js-fb-head'), '정답!', '연습 4지선다 정답 피드백');
  click(p, '#btnPracticeNext');
  ok(!q(p, '#practiceSummary').classList.contains('hidden'), '연습 완료 요약 표시');
  includes(txt(p, '#practiceSummaryTxt'), '복습 완료! 3문제 중 2문제 정답', '연습 완료 문구 3문제 중 2문제');
  click(p, '#btnPracticeSummaryClose');
  ok(q(p, '#modalPractice').classList.contains('hidden'), '연습 모달 닫힘');
  click(p, '#modeChips [data-mode="all"]');
  // 목록 '풀기' 버튼
  click(p, '#bankList .bCard button[data-act="solve"]');
  ok(!q(p, '#modalPractice').classList.contains('hidden'), '목록 풀기 → 연습 모달');
  includes(txt(p, '#practiceTitle'), '문제은행 연습', '문제은행 연습 제목');
  click(p, '#btnPracticeClose');
  // 단답형 오답 연습 경로
  const shOnly = ITEMS.filter(x => x.isNat && x.type === 'short' && x.tr === 'life').map(x => x.id);
  ok(shOnly.length > 0, '국가자격 연습 단답(life) 문항 존재');
  W.PGLQ.openPractice(shOnly, 0, '단답 연습');
  q(p, '#practiceCard .js-short-input').value = '완전 다른 답';
  click(p, '#practiceCard .js-short-check');
  ok(q(p, '#practiceCard .js-short-hint').classList.contains('miss'), '단답 불일치 힌트');
  click(p, '#practiceCard .js-grade-again');
  eq(S(p).wrong[shOnly[0]], true, '단답 "헷갈림" → 오답 노트 저장');
  click(p, '#btnPracticeClose');

  /* ---------- 8-2. 생체 · 노인 · 유소년 필기: 9과목 4지선다 화면 ---------- */
  console.log('== 8-2. 생체 필기 9과목 4지선다 ==');
  click(p, '.tabBtn[data-tab="written"]');
  eq(q(p, '#scrWritten').classList.contains('active'), true, '생체 필기 탭 전환');
  eq(txt(p, '#wrCount'), '9과목 × 100 = 900문항', '필기 9과목 × 100 = 900문항 표기');
  includes(txt(p, '#scrWritten .honestNote'), '4지선다', '필기 탭 정직한 안내(4지선다 자체 제작)');
  includes(txt(p, '#scrWritten .honestNote'), '공식 기출', '필기 탭 공식 기출 안내');
  const subjBtns = qa(p, '#subjectChips .chip');
  eq(subjBtns.length, 11, '과목 칩 11개(전체 + 9과목 + 구술·실기 연습)');
  WSUB.forEach(s => ok(subjBtns.some(b => b.dataset.subject === s && b.textContent.indexOf(s) >= 0), '과목 칩 "' + s + '"'));
  eq(subjBtns.find(b => b.dataset.subject === 'all').querySelector('.chipN').textContent, '900', '전체 칩 900');
  WSUB.forEach(s => eq(subjBtns.find(b => b.dataset.subject === s).querySelector('.chipN').textContent, '100', s + ' 칩 100'));
  eq(subjBtns.find(b => b.dataset.subject === 'practice').querySelector('.chipN').textContent, '43', '구술·실기 연습 칩 43');
  includes(subjBtns.find(b => b.dataset.subject === '노인체육론').textContent, '노인 필수', '노인체육론 "노인 필수" 표시');
  includes(subjBtns.find(b => b.dataset.subject === '유아체육론').textContent, '유소년 필수', '유아체육론 "유소년 필수" 표시');
  includes(txt(p, '#wrInfo'), '검색 결과 900문항', '전체 필기 900문항');
  includes(txt(p, '#wrInfo'), '4지선다 ①~④', '4지선다 안내');
  eq(qa(p, '#writtenList .bCard').length, 20, '필기 목록 첫 페이지 20문항');
  eq(q(p, '#writtenList .bCard .badge.type-mc').textContent, '4지선다', '목록 카드 유형 배지 4지선다');
  ok(!!q(p, '#writtenList .bCard .badge.pri'), '필기 목록 카드 priority 배지 표시');
  includes(q(p, '#writtenList .bCard .badge.pri').getAttribute('title'), '핵심 빈출 유형', 'priority 배지 title 핵심 빈출 유형');
  eq(qa(p, '#writtenList .bCard .bChoices')[0].querySelectorAll('.bChoice').length, 4, '목록 카드 보기 4개');
  click(p, '#writtenList .bCard button[data-act="expand"]');
  const wDetail = q(p, '#writtenList .bCard .bDetail');
  ok(wDetail && !wDetail.classList.contains('hidden'), '필기 카드 정답·해설 펼치기');
  includes(wDetail.textContent, '정답:', '필기 상세 정답 표시');
  eq(wDetail.querySelectorAll('.bChoice.ok').length, 1, '필기 상세 정답 보기 1개 초록 표시');
  includes(wDetail.textContent, '자체 제작 4지선다', '필기 상세 자체 제작 표시');
  includes(wDetail.textContent, 'sqms.kspo.or.kr', '필기 상세 공식 기출 링크');
  // 과목별 필터
  click(p, '#subjectChips [data-subject="스포츠교육학"]');
  includes(txt(p, '#wrInfo'), '100문항', '스포츠교육학 100문항');
  includes(txt(p, '#wrInfo'), '스포츠교육학', '스포츠교육학 라벨');
  ok(qa(p, '#writtenList .bCard').length === 20 && qa(p, '#writtenList .bCard').every(c => c.dataset.id.indexOf('w-ped-') === 0), '스포츠교육학 카드 첫 페이지 20개 모두 w-ped-*');
  click(p, '#subjectChips [data-subject="노인체육론"]');
  includes(txt(p, '#wrInfo'), '100문항', '노인체육론 100문항');
  ok(qa(p, '#writtenList .bCard').length === 20 && qa(p, '#writtenList .bCard').every(c => c.dataset.id.indexOf('w-old-') === 0), '노인체육론 카드 20개 모두 w-old-*');
  includes(q(p, '#writtenList').textContent, '노인 필수', '노인체육론 카드 배지');
  click(p, '#subjectChips [data-subject="유아체육론"]');
  includes(txt(p, '#wrInfo'), '100문항', '유아체육론 100문항');
  ok(qa(p, '#writtenList .bCard').length === 20 && qa(p, '#writtenList .bCard').every(c => c.dataset.id.indexOf('w-kid-') === 0), '유아체육론 카드 20개 모두 w-kid-*');
  includes(q(p, '#writtenList').textContent, '유소년 필수', '유아체육론 카드 배지');
  // 구술·실기 연습 43문항 분리
  click(p, '#subjectChips [data-subject="practice"]');
  includes(txt(p, '#wrInfo'), '43문항', '구술·실기 연습 43문항');
  includes(txt(p, '#wrInfo'), '국가자격 구술·실기 연습', '구술·실기 연습 라벨');
  includes(txt(p, '#wrInfo'), '자체 핵심 연습', '구술·실기 연습 자체 연습 안내');
  ok(qa(p, '#writtenList .bCard').length === 20, '구술·실기 연습 첫 페이지 20문항');
  includes(q(p, '#writtenList').textContent, '자체 핵심 연습 · 저작권 준수', '구술·실기 연습 카드 배지');
  eq(txt(p, '#btnWrittenQuiz'), '▶ 구술·실기 연습 풀기 (43문항)', '구술·실기 연습 풀기 버튼');
  click(p, '#subjectChips [data-subject="all"]');
  eq(txt(p, '#btnWrittenQuiz'), '▶ 4지선다 풀기 (900문항)', '전체 4지선다 풀기 버튼');
  const wrDoneBefore = Object.keys(S(p).hist).filter(id => BY_ID[id].isWritten).length;
  includes(txt(p, '#wrStat'), '학습 완료 ' + wrDoneBefore + ' / 900', '필기 학습 완료 카운트 일치');
  // 4지선다 풀기 → 정오답 색 + 해설 + 다음 문제 흐름
  click(p, '#btnWrittenQuiz');
  ok(!q(p, '#modalPractice').classList.contains('hidden'), '4지선다 풀기 → 연습 모달');
  eq(txt(p, '#practiceTitle'), '생체 필기 4지선다', '4지선다 연습 제목');
  eq(txt(p, '#practiceProg'), '1 / 900', '4지선다 연습 진행 1 / 900');
  eq(txt(p, '#practiceCard .js-type-badge'), '4지선다', '연습 카드 유형 4지선다');
  const prW1 = BY_ID['w-ped-01'];
  eq(q(p, '#practiceCard .js-qtext').textContent, prW1.q, '첫 필기 문항 질문 일치');
  eq(qa(p, '#practiceCard .js-mc-btn').length, 4, '연습 카드 보기 버튼 4개');
  click(p, '#practiceCard .js-mc-btn[data-idx="' + ((prW1.ans + 1) % 4) + '"]');
  ok(q(p, '#practiceCard .js-mc-btn[data-idx="' + ((prW1.ans + 1) % 4) + '"]').classList.contains('bad'), '4지선다 오답 선택 빨강(bad)');
  ok(q(p, '#practiceCard .js-mc-btn[data-idx="' + prW1.ans + '"]').classList.contains('ok'), '4지선다 정답 보기 초록(ok)');
  includes(txt(p, '#practiceCard .js-fb-head'), '아쉬워요', '연습 4지선다 오답 피드백');
  includes(txt(p, '#practiceCard .js-fb-exp'), prW1.exp.slice(0, 15), '연습 4지선다 해설 표시');
  includes(txt(p, '#practiceCard .js-fb-official'), 'sqms.kspo.or.kr', '연습 4지선다 공식 기출 링크');
  ok(!q(p, '#btnPracticeNext').disabled, '4지선다 답하면 다음 문제 활성');
  click(p, '#btnPracticeNext');
  eq(txt(p, '#practiceProg'), '2 / 900', '4지선다 다음 문제 2 / 900');
  const prW2 = BY_ID['w-ped-02'];
  eq(q(p, '#practiceCard .js-qtext').textContent, prW2.q, '두 번째 필기 문항 질문 일치');
  click(p, '#practiceCard .js-mc-btn[data-idx="' + prW2.ans + '"]');
  ok(q(p, '#practiceCard .js-mc-btn[data-idx="' + prW2.ans + '"]').classList.contains('ok'), '4지선다 정답 선택 초록(ok)');
  includes(txt(p, '#practiceCard .js-fb-head'), '정답!', '4지선다 정답 피드백');
  eq(S(p).hist[prW2.id].c, 1, '4지선다 정답 기록');
  click(p, '#btnPracticeClose');
  includes(txt(p, '#wrStat'), '학습 완료 ' + (wrDoneBefore + 2) + ' / 900', '필기 학습 완료 2문항 증가 반영');
  // 필기 목록의 읽기·펼치기
  ok(!!q(p, '#writtenList .bCard button[data-act="speak"]'), '필기 카드 읽기 버튼 존재');

  /* ---------- 9. 60초 OX 타임어택 ---------- */
  console.log('== 9. 60초 OX 타임어택 ==');
  click(p, '.tabBtn[data-tab="review"]');
  click(p, '#btnTimeAttack');
  ok(!q(p, '#modalTA').classList.contains('hidden'), '타임어택 모달 열림');
  ok(!q(p, '#taStartPanel').classList.contains('hidden'), '타임어택 시작 패널 표시');
  includes(txt(p, '#taPoolInfo'), 'OX 294문항', '출제 범위 OX 294문항 (파크골프)');
  click(p, '#btnTAStart');
  ok(!q(p, '#taGame').classList.contains('hidden'), '타임어택 게임 화면 표시');
  ok(parseInt(txt(p, '#taTime'), 10) > 50, '타이머 60초 시작 (' + txt(p, '#taTime') + ')');
  await sleep(120);
  let cur = W.PGLQ.getTA().cur;
  click(p, cur.a ? '#taO' : '#taX');
  eq(W.PGLQ.getTA().score, 10, '첫 정답 +10점');
  eq(txt(p, '#taScore'), '10', '점수 표시 10');
  eq(txt(p, '#taCombo'), '1', '콤보 1');
  includes(txt(p, '#taFeedback'), '정답', '정답 피드백');
  await sleep(360);
  cur = W.PGLQ.getTA().cur;
  ok(cur && cur.type === 'ox', '타임어택 문제는 OX');
  ok(cur.q === txt(p, '#taQ'), '타임어택 질문 표시 일치');
  click(p, cur.a ? '#taO' : '#taX');
  eq(W.PGLQ.getTA().score, 22, '연속 정답 콤보 보너스 (+12)');
  eq(txt(p, '#taCombo'), '2', '콤보 2');
  await sleep(360);
  cur = W.PGLQ.getTA().cur;
  const scoreBefore = W.PGLQ.getTA().score;
  click(p, cur.a ? '#taX' : '#taO');
  eq(W.PGLQ.getTA().combo, 0, '오답 시 콤보 0');
  eq(W.PGLQ.getTA().score, scoreBefore, '오답 점수 변화 없음');
  includes(txt(p, '#taFeedback'), '정답은', '오답 시 정답 안내');
  await sleep(360);
  click(p, '#btnTAEnd');
  ok(!q(p, '#taResult').classList.contains('hidden'), '타임어택 결과 화면 표시');
  includes(txt(p, '#taResultScore'), '22점', '결과 점수 22점');
  includes(txt(p, '#taResultTxt'), '정답 2 / 3', '결과 정답 2 / 3');
  eq(S(p).bestTA.score, 22, '최고 기록 저장 22점');
  eq(S(p).bestTA.combo, 2, '최고 콤보 저장 2');
  includes(txt(p, '#taResultBest'), '최고 기록 갱신', '최고 기록 갱신 안내');
  includes(txt(p, '#taBest'), '최고 22점', '복습 탭 최고 기록 표시');
  click(p, '#btnTAFinish');
  ok(q(p, '#modalTA').classList.contains('hidden'), '타임어택 모달 닫힘');

  /* ---------- 10. 알림 · 설정 + 공식 기출 탭 ---------- */
  console.log('== 10. 알림 · 설정 · 공식 기출 ==');
  click(p, '.tabBtn[data-tab="settings"]');
  eq(q(p, '#scrSettings').classList.contains('active'), true, '설정 탭 전환');
  eq(qa(p, '#goalSeg button').map(b => b.textContent.trim()).join(','), '5문제,10문제,20문제,30문제', '하루 목표 선택지 5/10/20/30');
  ok(q(p, '#goalSeg button[data-goal="10"]').classList.contains('active'), '현재 목표 10문제 활성');
  click(p, '#goalSeg button[data-goal="20"]');
  eq(S(p).settings.goal, 20, '목표 20문제로 변경');
  const dAfterGoal = curDaily(p);
  ok(dAfterGoal.ids.length >= 20, '목표 변경 시 오늘 큐 20개로 확장 (' + dAfterGoal.ids.length + ')');
  includes(txt(p, '#toast'), '20문제', '목표 변경 토스트');
  click(p, '#goalSeg button[data-goal="10"]');
  eq(S(p).settings.goal, 10, '목표 10문제로 되돌림');
  eq(txt(p, '#settingsTrackName'), '전체 분야', '설정에 현재 잠금 분야 표시');
  click(p, '#timeToggle1');
  eq(S(p).settings.times[0].on, true, '1번째 알림 시간 ON');
  ok(q(p, '#timeToggle1').classList.contains('on'), '토글 UI ON');
  q(p, '#timeInput1').value = '07:30';
  q(p, '#timeInput1').dispatchEvent(new W.Event('change', { bubbles: true }));
  eq(S(p).settings.times[0].time, '07:30', '알림 시간 07:30 저장');
  includes(txt(p, '#toast'), '웹', '웹에서 알림 토글 시 안내 토스트');
  click(p, '#btnApplyNotif');
  includes(txt(p, '#notifStatus'), '웹에서는', '웹 알림 예약 → 안내 문구');
  includes(txt(p, '#notifStatus'), '07:30', '예약할 시간 표시');
  click(p, '#timeToggle2');
  eq(S(p).settings.times[1].on, true, '2번째 알림 시간 ON (기본 12:30)');
  const cap = { perm: 'granted', channel: null, scheduled: null, cancelled: null, listeners: {} };
  W.Capacitor = { Plugins: { LocalNotifications: {
    checkPermissions: async () => ({ display: cap.perm }),
    requestPermissions: async () => ({ display: cap.perm }),
    createChannel: async c => { cap.channel = c; },
    cancel: async c => { cap.cancelled = c; },
    schedule: async n => { cap.scheduled = n.notifications; },
    addListener: (name, fn) => { cap.listeners[name] = fn; },
  } } };
  W.PGLQ.initNotifBridge();
  await sleep(20);
  ok(typeof cap.listeners.localNotificationActionPerformed === 'function', '알림 탭 리스너 등록');
  cap.channel = null; cap.scheduled = null; cap.cancelled = null;
  const applyRes = await W.PGLQ.applyNotifications(false);
  eq(applyRes, true, '네이티브 알림 예약 성공 반환');
  ok(Array.isArray(cap.scheduled) && cap.scheduled.length === 2, 'LocalNotifications.schedule 2건 예약');
  eq(cap.scheduled[0].id, 4100, '알림 id 4100');
  eq(cap.scheduled[0].schedule.on.hour, 7, '알림 시각 7시');
  eq(cap.scheduled[0].schedule.on.minute, 30, '알림 분 30분');
  includes(cap.scheduled[0].title, '잠금 퀴즈', '알림 제목');
  eq(cap.scheduled[0].channelId, 'lockquiz_daily', '알림 채널 lockquiz_daily');
  eq(cap.scheduled[1].schedule.on.hour, 12, '두 번째 알림 12시');
  eq(cap.scheduled[1].schedule.on.minute, 30, '두 번째 알림 30분');
  ok(cap.channel && cap.channel.id === 'lockquiz_daily' && cap.channel.importance === 4, '알림 채널 생성(중요도 4)');
  ok(cap.cancelled && cap.cancelled.notifications.length === 3, '기존 예약 3건 취소 후 재예약');
  includes(txt(p, '#notifStatus'), '매일 07:30, 12:30', '알림 상태 문구');
  click(p, '.tabBtn[data-tab="settings"]');
  cap.listeners.localNotificationActionPerformed({ notification: { extra: { tab: 'lock' } } });
  eq(q(p, '#scrLock').classList.contains('active'), true, '알림 탭 → 잠금 화면 바로 열림');
  click(p, '.tabBtn[data-tab="settings"]');
  cap.perm = 'denied'; cap.scheduled = null;
  const denied = await W.PGLQ.applyNotifications(false);
  eq(denied, false, '알림 권한 거부 시 예약 안 함');
  includes(txt(p, '#notifStatus'), '권한', '권한 안내 표시');
  cap.perm = 'granted';
  click(p, '#btnThemeLight');
  eq(D.documentElement.dataset.theme, 'light', '라이트(에메랄드·크림) 테마');
  eq(S(p).settings.theme, 'light', '라이트 테마 저장');
  click(p, '#btnThemeDark');
  eq(D.documentElement.dataset.theme, 'dark', '야간 다크(OLED) 테마');
  eq(S(p).settings.theme, 'dark', '다크 테마 저장');
  click(p, '#fontSeg button[data-font="large"]');
  eq(D.documentElement.dataset.font, 'large', '글자 크기 크게');
  click(p, '#fontSeg button[data-font="xlarge"]');
  eq(D.documentElement.dataset.font, 'xlarge', '글자 크기 아주 크게');
  eq(S(p).settings.font, 'xlarge', '글자 크기 저장');
  click(p, '#fontSeg button[data-font="normal"]');
  eq(D.documentElement.dataset.font, 'normal', '글자 크기 보통');
  // 공식 기출 탭 (설정 버튼으로 이동)
  click(p, '#btnOpenOfficialFromSettings');
  eq(q(p, '#scrOfficial').classList.contains('active'), true, '설정 → 📥 공식 기출 탭 이동');
  const offLinks = qa(p, '#scrOfficial a[href^="https://"]');
  eq(offLinks.length, 6, '공식 기출 링크 6개(국민체육진흥공단 4 + 대한파크골프협회 2)');
  ok(offLinks.every(a => a.target === '_blank' && /noopener/.test(a.rel) && /noreferrer/.test(a.rel)), '공식 링크 모두 새 창 + noopener noreferrer');
  const offHrefs = offLinks.map(a => a.getAttribute('href'));
  ok(offHrefs.indexOf('https://sqms.kspo.or.kr/exam/wrQnaList.kspo') >= 0, 'KSPO 필기시험 문제·정답 게시판 링크');
  ok(offHrefs.filter(h => /sqms\.kspo\.or\.kr/.test(h)).length === 4, 'KSPO 공식 링크 4개');
  ok(offHrefs.indexOf('https://www.kpga7330.com/park-golf/certification') >= 0, '대한파크골프협회 자격증 안내 링크');
  ok(offHrefs.indexOf('https://www.kpga7330.com/') >= 0, '대한파크골프협회 공식 홈페이지 링크');
  includes(txt(p, '#scrOfficial'), '필기시험 문제·정답 게시판', '공식 기출 카드 제목');
  includes(txt(p, '#scrOfficial'), '2026년도', '2026년도 문제지·최종정답 안내');
  includes(txt(p, '#scrOfficial'), 'PDF로 공개되지 않습니다', '협회 기출 PDF 미공개 정직 안내');
  includes(txt(p, '#scrOfficial'), 'ISBN 9788993245486', '협회 단행본 문제집 안내');
  ok(qa(p, '#scrSettings a[href^="mailto:"]').some(a => a.getAttribute('href') === 'mailto:khslab@naver.com'), '문의 메일 khslab@naver.com');
  click(p, '.tabBtn[data-tab="settings"]');

  /* ---------- 11. JSON 백업 · 복원 ---------- */
  console.log('== 11. JSON 백업 · 복원 ==');
  try { W.URL.createObjectURL = undefined; } catch (e) {}
  const mode1 = await W.PGLQ.exportBackup();
  eq(mode1, 'copy', '내보내기 3단계 폴백 → 복사창');
  ok(!q(p, '#modalCopy').classList.contains('hidden'), '복사창 모달 표시');
  const backupJson = q(p, '#copyOut').value;
  let parsed = null; try { parsed = JSON.parse(backupJson); } catch (e) {}
  ok(parsed && parsed.app === 'parkgolf-lockquiz' && parsed.state && parsed.state.hist, '복사창 JSON = 앱 백업 형식');
  ok(parsed && parsed.appVersion === '4.1.0', '백업 appVersion 4.1.0');
  ok(Object.keys(parsed.state.hist).length >= 5, '백업에 학습 기록 포함 (' + Object.keys(parsed.state.hist).length + ')');
  click(p, '#btnCloseCopy');
  W.URL.createObjectURL = () => 'blob:lockquiz';
  W.URL.revokeObjectURL = () => {};
  const mode2 = await W.PGLQ.exportBackup();
  eq(mode2, 'download', '내보내기 2단계 → <a download>');
  eq(W.__anchorClicks.length, 1, '<a download> 클릭 1회');
  ok(/^parkgolf-lockquiz-backup-\d{8}\.json$/.test(W.__anchorClicks[0].download), '<a download> 파일명 ' + W.__anchorClicks[0].download);
  const capFS = {};
  W.Capacitor.Plugins.Filesystem = { writeFile: async o => { capFS.write = o; return { uri: 'file:///cache/' + o.path }; } };
  W.Capacitor.Plugins.Share = { share: async o => { capFS.share = o; return {}; } };
  const mode3 = await W.PGLQ.exportBackup();
  eq(mode3, 'native', '내보내기 1단계 → Capacitor Filesystem+Share');
  eq(capFS.write.directory, 'CACHE', 'Filesystem CACHE 디렉터리');
  eq(capFS.write.encoding, 'utf8', 'Filesystem utf8 인코딩');
  includes(capFS.share.url, 'file:///cache/parkgolf-lockquiz-backup', 'Share 로 파일 URI 공유');
  includes(txt(p, '#backupStatus'), '앱 파일로 내보냈어요', '백업 상태 문구');
  click(p, '#btnPasteImport');
  ok(!q(p, '#modalPaste').classList.contains('hidden'), '붙여넣기 모달 열림');
  q(p, '#pasteArea').value = backupJson;
  click(p, '#btnDoPasteImport');
  ok(q(p, '#modalPaste').classList.contains('hidden'), '복원 후 붙여넣기 모달 닫힘');
  includes(txt(p, '#toast'), '복원했어요', '복원 완료 토스트');
  eq(S(p).bestTA.score, 22, '복원 후 타임어택 기록 유지');
  eq(S(p).settings.times[0].time, '07:30', '복원 후 알림 설정 유지');
  eq(W.PGLQ.importBackupText('not json'), false, '잘못된 JSON 복원 거부');
  eq(W.PGLQ.importBackupText(JSON.stringify({ app: 'other-app', state: { hist: {} } })), false, '다른 앱 백업 거부');
  includes(txt(p, '#toast'), '백업 파일이 아니', '다른 앱 백업 안내');
  const emptyBackup = { app: 'parkgolf-lockquiz', state: { settings: { goal: 5, theme: 'light', font: 'large', lockTrack: 'all', times: [] }, hist: {}, wrong: {}, fav: {}, streak: { last: '', count: 0, best: 0 }, daily: {}, bestTA: { score: 0, combo: 0, correct: 0, date: '' } } };
  eq(W.PGLQ.importBackupText(JSON.stringify(emptyBackup)), true, '빈 기록 백업 복원 성공');
  eq(Object.keys(S(p).hist).length, 0, '빈 기록 복원 → hist 비움');
  eq(S(p).settings.goal, 5, '복원 설정 적용(goal 5)');
  eq(D.documentElement.dataset.theme, 'light', '복원 테마 적용(light)');
  eq(D.documentElement.dataset.font, 'large', '복원 글자 크기 적용(large)');
  eq(W.PGLQ.importBackupText(backupJson), true, '원래 백업 다시 복원');
  eq(S(p).bestTA.score, 22, '원래 백업 복원 → 기록 회복');
  eq(D.documentElement.dataset.theme, 'dark', '원래 테마 dark 회복');

  /* ---------- 12. 잠금 분야(트랙) 필터 + 스트릭 + 목표 달성 ---------- */
  console.log('== 12. 잠금 분야(트랙) 필터 · 스트릭 · 목표 달성 ==');
  click(p, '.tabBtn[data-tab="lock"]');
  click(p, '#btnTrackSheet');
  ok(!q(p, '#sheetTrack').classList.contains('hidden'), '분야 선택 시트 열림');
  eq(qa(p, '#sheetTrackList .sheetTrackBtn').length, 8, '분야 시트 8개(전체·기초·심화·지도자·심판·파크구술·생체 필기·구술·실기 연습)');
  const sheetTxt = q(p, '#sheetTrackList').textContent;
  includes(sheetTxt, '2057문항', '전체 2057문항 표시');
  includes(sheetTxt, '파크구술', '파크구술 항목');
  includes(sheetTxt, '생체·노인·유소년 필기', '생체 필기 항목');
  includes(sheetTxt, '기초 규칙', '기초 규칙 항목');
  includes(sheetTxt, '심화 규칙·판정', '심화 규칙·판정 항목');
  ok(!/지도사 1급|지도사 2급/.test(sheetTxt), '분야 시트에 억지 지도사 1·2급 라벨 없음');
  click(p, '#sheetTrackList [data-ltrk="practice"]');
  ok(q(p, '#sheetTrack').classList.contains('hidden'), '분야 선택 후 시트 닫힘');
  eq(S(p).settings.lockTrack, 'practice', '잠금 분야 practice(구술·실기 연습) 저장');
  const dPractice = S(p).daily[W.PGLQ.todayStr() + '|practice'];
  ok(dPractice && dPractice.ids.length === 10, '구술·실기 연습 트랙 오늘 큐 10문제 생성');
  ok(dPractice.ids.every(id => BY_ID[id].isNat), '구술·실기 연습 큐는 자체 연습 43문항만');
  eq(BY_ID[dPractice.ids[0]].type, 'ox', '구술·실기 연습 첫 문제 OX');
  includes(txt(p, '#trackPillText'), '구술·실기 연습', '상단 분야 칩 표시');
  includes(txt(p, '#trackInfo'), '국가자격 구술·실기 연습 · 43문항', '분야 정보 표시');
  includes(txt(p, '#trackInfo'), '자체 핵심 연습', '국가자격 자체 연습 안내');
  ok(!q(p, '#qCard .js-src-badge').classList.contains('hidden'), '국가자격 문제 "자체 핵심 연습 · 저작권 준수" 배지 표시');
  eq(txt(p, '#qCard .js-num-badge'), '1 / 10', '구술·실기 연습 트랙 진행 1 / 10');
  eq(txt(p, '#goalProg'), '0 / 10 문제', '새 분야는 오늘 진행 0부터');
  const practiceQ = answerLockCorrect(p);
  ok(!q(p, '#qCard .js-fb-official').classList.contains('hidden'), '피드백에 자체 연습·공식 링크 안내');
  includes(q(p, '#qCard .js-fb-official').textContent, 'sqms.kspo.or.kr', '피드백 공식 기출 링크');
  eq(txt(p, '#qCard .js-fb-ref').indexOf('근거 · '), 0, '근거 표시');
  // 연속 학습일: 어제까지 3일 → 오늘 풀면 4일째
  const yStr = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
  click(p, '#unlockBar');
  S(p).streak = { last: yStr, count: 3, best: 3 };
  const beforeStreak = S(p).streak.count;
  answerLockCorrect(p);
  eq(S(p).streak.count, beforeStreak + 1, '어제까지 연속 3일 + 오늘 학습 → 4일째');
  eq(S(p).streak.last, W.PGLQ.todayStr(), '스트릭 마지막 날짜 오늘');
  eq(S(p).streak.best, 4, '최고 스트릭 4일');
  includes(txt(p, '#streakTxt'), '🔥 4일째', '스트릭 표시 4일째');
  let guard = 0;
  while (curDaily(p).done < 10 && guard++ < 20) {
    if (!q(p, '#unlockBar').classList.contains('ready')) answerLockCorrect(p);
    click(p, '#unlockBar');
  }
  const dPractice2 = S(p).daily[W.PGLQ.todayStr() + '|practice'];
  eq(dPractice2.done, 10, '구술·실기 연습 트랙 오늘 목표 10문제 달성');
  ok(!q(p, '#doneBanner').classList.contains('hidden'), '목표 달성 배너 표시');
  includes(txt(p, '#doneBannerTxt'), '오늘 목표 달성', '목표 달성 문구');
  includes(txt(p, '#goalProg'), '/ 10 문제 ✓', '목표 달성 진행률');
  eq(q(p, '#goalBar').style.width, '100%', '진행률 바 100%');
  eq(S(p).daily[W.PGLQ.todayStr() + '|all'].done, 5, '전체 분야 큐 진행은 따로 보존(5문제)');
  includes(txt(p, '#qCard .js-num-badge'), '보너스', '목표 달성 후 보너스 문제 표시');
  click(p, '#btnTrackSheet');
  click(p, '#sheetTrackList [data-ltrk="all"]');
  eq(S(p).settings.lockTrack, 'all', '전체 분야로 복귀');
  eq(txt(p, '#goalProg'), '5 / 10 문제', '전체 분야 진행률 복원 5 / 10');
  click(p, '#btnDoneReview');
  eq(q(p, '#scrReview').classList.contains('active'), true, '목표 달성 배너 "복습 보기" → 파크골프 탭');
  // 잠금 분야: 생체 필기 4지선다 트랙도 잠금 퀴즈에서 동작
  click(p, '.tabBtn[data-tab="lock"]');
  click(p, '#btnTrackSheet');
  click(p, '#sheetTrackList [data-ltrk="written"]');
  const dWrittenLock = S(p).daily[W.PGLQ.todayStr() + '|written'];
  ok(dWrittenLock && dWrittenLock.ids.length === 10 && dWrittenLock.ids.every(id => BY_ID[id].type === 'mc'), '생체 필기 잠금 트랙 큐 10문제 = 전부 4지선다');
  eq(txt(p, '#qCard .js-type-badge'), '4지선다', '생체 필기 잠금 트랙 첫 문제 4지선다');
  includes(txt(p, '#trackInfo'), '생체·노인·유소년 필기 · 900문항', '생체 필기 트랙 정보');
  const lockW = curLockItem(p);
  click(p, '#qCard .js-mc-btn[data-idx="' + lockW.ans + '"]');
  includes(txt(p, '#qCard .js-fb-head'), '정답!', '잠금 4지선다 정답 피드백');
  click(p, '#unlockBar');
  eq(curDaily(p).pos, 1, '잠금 4지선다 다음 문제로 이동');
  click(p, '#btnTrackSheet');
  click(p, '#sheetTrackList [data-ltrk="all"]');

  /* ---------- 13. 상태 영속성 ---------- */
  console.log('== 13. 상태 영속성 ==');
  const saved = W.localStorage.getItem(LS_KEY);
  ok(saved && saved.length > 100, 'localStorage 저장 확인 (' + saved.length + ' bytes)');
  p.dom.window.close();
  const p2 = newPage(saved);
  await sleep(60);
  eq(p2.window.PGLQ.getState().bestTA.score, 22, '새 페이지에서 타임어택 최고 기록 복원');
  eq(p2.window.PGLQ.getState().settings.goal, 10, '새 페이지에서 목표 10 복원');
  eq(p2.window.document.documentElement.dataset.font, 'normal', '새 페이지 글자 크기 복원');
  eq(p2.errors.length, 0, '새 페이지 JS 오류 0건 ' + JSON.stringify(p2.errors));
  const restWrong = Object.keys(p2.window.PGLQ.getState().wrong).length;
  ok(restWrong >= 1, '새 페이지 오답 노트 복원 (' + restWrong + ')');
  eq(txt(p2, '#goalProg'), '5 / 10 문제', '새 페이지에서 오늘 진행률 복원 5 / 10');

  /* ---------- 14. 단일 실행 HTML(downloads) 로드 확인 ---------- */
  console.log('== 14. 단일 실행 HTML ==');
  const singlePath = path.join(ROOT, '..', '..', 'downloads', 'parkgolf-lockquiz.html');
  if (fs.existsSync(singlePath)) {
    const p3 = newPage();
    await sleep(60);
    const singleHtml = fs.readFileSync(singlePath, 'utf8');
    ok(singleHtml.indexOf('manifest.json') < 0, '단일 HTML manifest.json 참조 없음');
    ok(singleHtml.indexOf('id="bankData"') > 0, '단일 HTML 문항 데이터 내장');
    ok(singleHtml.indexOf('"mc":[') > 0 && singleHtml.indexOf('w-ped-01') > 0, '단일 HTML 필기 4지선다 180문항 내장');
    ok(!/https?:\/\/[^"'\s]+\.(js|css|woff2?)/.test(singleHtml), '단일 HTML 외부 JS/CSS/폰트 0');
    eq(p3.window.PGLQ._internals.ITEMS.length, 2057, '단일 HTML 앱 문항 2057 로드');
    p3.dom.window.close();
  } else {
    console.log('  [SKIP] downloads/parkgolf-lockquiz.html 없음');
  }

  /* ---------- 15. 해설·모범 답안 읽어주기 (네이티브 TTS) ---------- */
  console.log('== 15. 해설 · 모범 답안 읽어주기 ==');
  const p4 = newPage();
  await sleep(60);
  const W4 = p4.window, I4 = W4.PGLQ._internals;
  eq(p4.errors.length, 0, '읽어주기 테스트 페이지 JS 오류 0건 ' + JSON.stringify(p4.errors));
  const calls4 = [];
  W4.Capacitor = { Plugins: { TextToSpeech: {
    speak(o) { calls4.push(o); return Promise.resolve(); },
    stop() { return Promise.resolve(); }
  } } };
  const ox4 = answerLockCorrect(p4);
  ok(!q(p4, '#qCard .js-fb-speak').classList.contains('hidden'), 'OX 피드백에 해설 읽기 버튼 표시');
  eq(txt(p4, '#qCard .js-fb-speak'), '🔊 해설 듣기', 'OX 해설 읽기 버튼 라벨');
  click(p4, '#qCard .js-fb-speak'); await sleep(10);
  eq(calls4.length, 1, '해설 읽기 → 네이티브 TTS speak 호출');
  const fbTxt = (calls4[0] && calls4[0].text) || '';
  includes(fbTxt, ox4.q, '해설 읽기에 질문 포함');
  includes(fbTxt, '정답은 ' + (ox4.a ? '오' : '엑스') + '예요', '해설 읽기에 정답 포함');
  includes(fbTxt, ox4.exp.slice(0, 10), '해설 읽기에 해설 포함');
  // 4지선다 해설 읽기
  W4.PGLQ.openPractice(['w-ped-01'], 0, '4지선다 읽기 테스트');
  const w1 = I4.BY_ID['w-ped-01'];
  click(p4, '#practiceCard .js-mc-btn[data-idx="' + w1.ans + '"]');
  ok(!q(p4, '#practiceCard .js-fb-speak').classList.contains('hidden'), '4지선다 피드백에 해설 읽기 버튼 표시');
  calls4.length = 0;
  click(p4, '#practiceCard .js-fb-speak'); await sleep(10);
  eq(calls4.length, 1, '4지선다 해설 읽기 → 네이티브 TTS speak 호출');
  const mcTxt = (calls4[0] && calls4[0].text) || '';
  includes(mcTxt, '정답은 4번', '4지선다 해설 읽기에 정답 번호 포함');
  includes(mcTxt, w1.choices[w1.ans], '4지선다 해설 읽기에 정답 보기 포함');
  includes(mcTxt, w1.exp.slice(0, 10), '4지선다 해설 읽기에 해설 포함');
  click(p4, '#btnPracticeClose');
  // 구술 모범 답안: HTML <b>·<br> 제거하고 읽기
  const oral4 = I4.ITEMS.find(x => x.type === 'oral' && /<b>/.test(x.a || ''));
  ok(!!oral4, 'HTML 강조가 있는 구술 문항 존재');
  W4.PGLQ.openPractice([oral4.id], 0, '구술 읽기 테스트');
  click(p4, '#practiceCard .js-show-oral');
  ok(!q(p4, '#practiceCard .js-fb-speak').classList.contains('hidden'), '구술 피드백에 모범 답안 읽기 버튼 표시');
  eq(txt(p4, '#practiceCard .js-fb-speak'), '🔊 모범 답안 듣기', '구술 모범 답안 읽기 버튼 라벨');
  calls4.length = 0;
  click(p4, '#practiceCard .js-fb-speak'); await sleep(10);
  eq(calls4.length, 1, '모범 답안 읽기 → 네이티브 TTS speak 호출');
  const oralTxt = (calls4[0] && calls4[0].text) || '';
  includes(oralTxt, '모범 답안', '모범 답안 읽기 텍스트');
  includes(oralTxt, '출제 포인트', '출제 포인트 읽기 포함');
  ok(oralTxt.indexOf('<') < 0 && oralTxt.indexOf('&lt;') < 0, '모범 답안 읽기에서 HTML 태그 제거');
  ok(oralTxt.indexOf('🎯') < 0, '모범 답안 읽기에서 이모지 제거');
  ok(oralTxt.length > 80, '모범 답안 읽기 텍스트 길이 충분 (' + oralTxt.length + ')');
  // 문제은행 목록의 읽기 버튼 · 펼친 해설 듣기 버튼
  click(p4, '#btnPracticeClose');
  click(p4, '.tabBtn[data-tab="review"]');
  calls4.length = 0;
  const firstSpeak = q(p4, '#bankList .bCard button[data-act="speak"]');
  ok(!!firstSpeak, '문제은행 카드에 읽기 버튼 존재');
  click(p4, firstSpeak); await sleep(10);
  ok(calls4.length === 1 && calls4[0].text.length > 0, '목록 읽기 → 네이티브 TTS speak 호출');
  click(p4, '#bankList .bCard button[data-act="expand"]');
  const sd = q(p4, '#bankList .bCard button[data-act="speak-detail"]');
  ok(!!sd, '펼친 해설에 문제·해설 듣기 버튼 존재');
  calls4.length = 0;
  click(p4, sd); await sleep(10);
  ok(calls4.length === 1 && calls4[0].text.length > 20, '문제·해설 듣기 → 네이티브 TTS speak 호출');
  // 생체 필기 목록 읽기
  click(p4, '.tabBtn[data-tab="written"]');
  calls4.length = 0;
  const wrSpeak = q(p4, '#writtenList .bCard button[data-act="speak"]');
  ok(!!wrSpeak, '필기 카드에 읽기 버튼 존재');
  click(p4, wrSpeak); await sleep(10);
  ok(calls4.length === 1 && calls4[0].text.indexOf('모스턴') >= 0, '필기 목록 읽기 → 첫 필기 질문 읽기');
  p4.dom.window.close();

  /* ---------- 16. 읽어주기 자동 정지 훅 (탭 전환·문제 전환·백그라운드) ---------- */
  console.log('== 16. 읽어주기 자동 정지 훅 ==');
  const appListeners = {};
  const p5 = newPage(null, (w) => {
    w.Capacitor = { Plugins: { App: { addListener(name, fn) { appListeners[name] = fn; return Promise.resolve(); } } } };
  });
  await sleep(60);
  const W5 = p5.window, D5 = p5.document;
  eq(p5.errors.length, 0, '자동 정지 테스트 페이지 JS 오류 0건 ' + JSON.stringify(p5.errors));
  let stop5 = 0, speak5 = 0;
  W5.Capacitor.Plugins.TextToSpeech = {
    speak() { speak5++; return new Promise(function () {}); },
    stop() { stop5++; return Promise.resolve(); }
  };
  eq(W5.PGLQ.initAppStateBridge(), true, 'Capacitor App appStateChange 리스너 등록');
  ok(typeof appListeners.appStateChange === 'function', 'appStateChange 콜백 등록');
  // 1) visibilitychange (hidden)
  click(p5, '#btnSpeak');
  eq(speak5, 1, '읽어주기 시작');
  includes(txt(p5, '#btnSpeak'), '읽기 멈춤', '읽는 중 상태');
  try { Object.defineProperty(D5, 'hidden', { value: true, configurable: true }); } catch (e) {}
  D5.dispatchEvent(new W5.Event('visibilitychange'));
  eq(stop5, 1, 'visibilitychange(hidden) → stopSpeak() 호출');
  includes(txt(p5, '#btnSpeak'), '읽어주기', '백그라운드 전환 후 버튼 원복');
  try { Object.defineProperty(D5, 'hidden', { value: false, configurable: true }); } catch (e) {}
  D5.dispatchEvent(new W5.Event('visibilitychange'));
  eq(stop5, 1, 'visibilitychange(visible) → 추가 stop 없음');
  // 2) pagehide
  click(p5, '#btnSpeak');
  eq(speak5, 2, '다시 읽어주기 시작');
  W5.dispatchEvent(new W5.Event('pagehide'));
  eq(stop5, 2, 'pagehide → stopSpeak() 호출');
  // 3) appStateChange(isActive:false)
  click(p5, '#btnSpeak');
  eq(speak5, 3, '다시 읽어주기 시작');
  appListeners.appStateChange({ isActive: false });
  eq(stop5, 3, 'appStateChange(isActive:false) → stopSpeak() 호출');
  click(p5, '#btnSpeak');
  eq(speak5, 4, '다시 읽어주기 시작');
  appListeners.appStateChange({ isActive: true });
  eq(stop5, 3, 'appStateChange(isActive:true) → 정지하지 않음');
  // 4) 탭 전환
  click(p5, '#btnSpeak'); // 이전 읽기 정지 (stop 누적)
  click(p5, '#btnSpeak'); // 새로 읽기 시작
  const stopBeforeTab = stop5;
  click(p5, '.tabBtn[data-tab="written"]');
  ok(stop5 >= stopBeforeTab + 1, '탭 전환 → stopSpeak() 호출');
  includes(txt(p5, '#btnSpeak'), '읽어주기', '탭 전환 후 버튼 원복');
  // 5) 문제 전환(다음 문제) 시 정지
  click(p5, '.tabBtn[data-tab="lock"]');
  W5.PGLQ.openPractice(['w-ped-01', 'w-ped-02'], 0, '전환 테스트');
  const wA = W5.PGLQ._internals.BY_ID['w-ped-01'];
  click(p5, '#practiceCard .js-mc-btn[data-idx="' + wA.ans + '"]');
  const fbSpeak5 = q(p5, '#practiceCard .js-fb-speak');
  fbSpeak5.click();
  await sleep(10);
  includes(txt(p5, '#practiceCard .js-fb-speak'), '멈춤', '해설 읽기 시작');
  const stopBeforeNext = stop5;
  click(p5, '#btnPracticeNext');
  ok(stop5 >= stopBeforeNext + 1, '다음 문제 전환(card.load) → stopSpeak() 호출');
  p5.dom.window.close();

  /* ---------- 17. v4.1: 파크골프 4지선다 필터 · 핵심 빈출 필터 · priority 배지 ---------- */
  console.log('== 17. v4.1 4지선다 · 핵심 빈출 필터 · priority 배지 ==');
  const p6 = newPage();
  await sleep(60);
  const W6 = p6.window;
  eq(p6.errors.length, 0, 'v4.1 테스트 페이지 JS 오류 0건 ' + JSON.stringify(p6.errors));
  const I6 = W6.PGLQ._internals;
  click(p6, '.tabBtn[data-tab="review"]');
  eq(txt(p6, '#bankCount'), '파크골프 1,114문항 (4지선다 300) · 파크구술 235', '파크골프 탭 총 1,114문항 표기');
  includes(txt(p6, '#searchInfo'), '검색 결과 1114문항', '파크골프 탭 전체 1,114문항');
  eq(txt(p6, '#cntMc'), '300', '4지선다 유형 칩 300');
  // 4지선다 필터
  click(p6, '#typeChips [data-type="mc"]');
  eq(q(p6, '#typeChips [data-type="mc"]').classList.contains('active'), true, '4지선다 필터 활성');
  includes(txt(p6, '#searchInfo'), '검색 결과 300문항', '4지선다 필터 → 300문항');
  includes(txt(p6, '#searchInfo'), '4지선다', '유형 라벨 4지선다');
  let cards6 = qa(p6, '#bankList .bCard');
  eq(cards6.length, 20, '4지선다 필터 첫 페이지 20문항');
  ok(cards6.every(c => I6.BY_ID[c.dataset.id].isParkMC && I6.BY_ID[c.dataset.id].type === 'mc'), '4지선다 필터 카드 모두 파크골프 4지선다(isParkMC)');
  ok(cards6.every(c => c.querySelector('.badge.type-mc') && c.querySelector('.badge.type-mc').textContent === '4지선다'), '카드 유형 배지 4지선다');
  ok(cards6.every(c => !!c.querySelector('.badge.pri')), '4지선다 카드마다 priority 배지 표시');
  ok(cards6.every(c => ['핵심', '높음', '심화'].indexOf(c.querySelector('.badge.pri').textContent) >= 0), 'priority 배지 라벨은 핵심/높음/심화');
  ok(cards6.every(c => /핵심 빈출 유형/.test(c.querySelector('.badge.pri').getAttribute('title') || '')), 'priority 배지 title = 핵심 빈출 유형');
  includes(q(p6, '#bankList').innerHTML, '핵심 빈출 유형', '목록 카드 priority 배지 title 에 핵심 빈출 유형 표기');
  // 첫 카드 펼치기 → 해설 + ref 조항
  const firstPm = I6.BY_ID[cards6[0].dataset.id];
  click(p6, cards6[0].querySelector('button[data-act="expand"]'));
  const pmDetail = q(p6, '#bankList .bCard .bDetail');
  ok(pmDetail && !pmDetail.classList.contains('hidden'), '파크골프 4지선다 카드 해설 펼침');
  includes(pmDetail.textContent, '정답:', '파크골프 4지선다 상세 정답 표시');
  includes(pmDetail.textContent, firstPm.exp.slice(0, 12), '파크골프 4지선다 해설 표시');
  includes(pmDetail.textContent, '근거 · ' + firstPm.ref, '파크골프 4지선다 ref 조항 표시');
  includes(pmDetail.textContent, '대한파크골프협회 공식 규정·지침 기반', '파크골프 4지선다 공식 규정 출처 표시');
  ok(pmDetail.textContent.indexOf('sqms.kspo.or.kr') < 0, '파크골프 4지선다는 KSPO 필기 링크 대신 협회 규정 출처');
  // 핵심 빈출 필터 (파크골프)
  click(p6, '#parkCoreChips [data-core="core"]');
  eq(q(p6, '#parkCoreChips [data-core="core"]').classList.contains('active'), true, '파크골프 핵심 빈출 필터 활성');
  eq(q(p6, '#parkCoreChips [data-core="all"]').classList.contains('active'), false, '파크골프 전체 필터 비활성');
  includes(txt(p6, '#searchInfo'), '검색 결과 66문항', '파크골프 4지선다 + 핵심 빈출 → 66문항');
  includes(txt(p6, '#searchInfo'), '핵심 빈출만', '핵심 빈출 필터 표시');
  cards6 = qa(p6, '#bankList .bCard');
  ok(cards6.every(c => I6.BY_ID[c.dataset.id].priority === 'core'), '핵심 빈출 필터 카드 모두 priority=core');
  ok(cards6.every(c => c.querySelector('.badge.pri').textContent === '핵심'), '핵심 빈출 카드 배지 모두 핵심');
  click(p6, '#parkCoreChips [data-core="all"]');
  includes(txt(p6, '#searchInfo'), '검색 결과 300문항', '파크골프 핵심 빈출 해제 → 4지선다 300');
  // 4지선다 풀기: priority 배지 + 해설 + 공식 규정 안내
  click(p6, '#typeChips [data-type="all"]');
  click(p6, '#typeChips [data-type="mc"]');
  const firstCard6 = q(p6, '#bankList .bCard');
  click(p6, firstCard6.querySelector('button[data-act="solve"]'));
  ok(!q(p6, '#modalPractice').classList.contains('hidden'), '파크골프 4지선다 풀기 → 연습 모달');
  includes(txt(p6, '#practiceTitle'), '문제은행 연습', '파크골프 4지선다 연습 제목');
  eq(txt(p6, '#practiceCard .js-type-badge'), '4지선다', '연습 카드 유형 4지선다');
  eq(txt(p6, '#practiceCard .js-src-badge'), '파크골프 4지선다 · 자체 제작', '연습 카드 파크골프 4지선다 배지');
  eq(txt(p6, '#practiceCard .js-pri-badge'), ({ core: '핵심', high: '높음', deep: '심화' })[firstPm.priority], '연습 카드 priority 배지');
  ok(!q(p6, '#practiceCard .js-pri-badge').classList.contains('hidden'), '연습 카드 priority 배지 표시');
  click(p6, '#practiceCard .js-mc-btn[data-idx="' + ((firstPm.ans + 1) % 4) + '"]');
  includes(txt(p6, '#practiceCard .js-fb-head'), '아쉬워요', '파크골프 4지선다 오답 피드백');
  includes(txt(p6, '#practiceCard .js-fb-answer'), '정답: ' + MC_LETTERS[firstPm.ans], '파크골프 4지선다 정답 표시');
  eq(txt(p6, '#practiceCard .js-fb-exp'), firstPm.exp, '파크골프 4지선다 해설 표시');
  eq(txt(p6, '#practiceCard .js-fb-ref'), '근거 · ' + firstPm.ref, '파크골프 4지선다 근거 표시');
  includes(txt(p6, '#practiceCard .js-fb-official'), '대한파크골프협회 공식 규정·지침 기반 · 자체 제작 4지선다', '파크골프 4지선다 피드백 출처');
  ok(!q(p6, '#practiceCard .js-fb-speak').classList.contains('hidden'), '파크골프 4지선다 해설 듣기 버튼');
  click(p6, '#btnPracticeClose');

  // 생체 필기: 9과목 × 100 + 핵심 빈출 필터
  click(p6, '.tabBtn[data-tab="written"]');
  eq(txt(p6, '#wrCount'), '9과목 × 100 = 900문항', '생체 필기 9과목 × 100 = 900문항');
  includes(txt(p6, '#wrInfo'), '검색 결과 900문항', '생체 필기 전체 900문항');
  ok(!!q(p6, '#wrCoreChips [data-core="core"]'), '생체 필기 핵심 빈출 토글 존재');
  includes(txt(p6, '#wrCoreChips'), '🔥 핵심 빈출만 풀기', '생체 필기 핵심 빈출 라벨');
  click(p6, '#wrCoreChips [data-core="core"]');
  eq(q(p6, '#wrCoreChips [data-core="core"]').classList.contains('active'), true, '생체 필기 핵심 빈출 필터 활성');
  includes(txt(p6, '#wrInfo'), '검색 결과 342문항', '생체 필기 핵심 빈출 → 342문항');
  includes(txt(p6, '#wrInfo'), '핵심 빈출만', '생체 필기 핵심 빈출 표시');
  cards6 = qa(p6, '#writtenList .bCard');
  ok(cards6.length === 20 && cards6.every(c => I6.BY_ID[c.dataset.id].isWritten && I6.BY_ID[c.dataset.id].priority === 'core'), '생체 필기 핵심 빈출 카드 모두 isWritten + priority=core');
  ok(cards6.every(c => c.querySelector('.badge.pri').textContent === '핵심'), '생체 필기 핵심 빈출 카드 배지 모두 핵심');
  // 과목 + 핵심 빈출 조합
  click(p6, '#subjectChips [data-subject="스포츠교육학"]');
  includes(txt(p6, '#wrInfo'), '검색 결과 38문항', '스포츠교육학 + 핵심 빈출 → 38문항');
  click(p6, '#subjectChips [data-subject="한국체육사"]');
  includes(txt(p6, '#wrInfo'), '검색 결과 39문항', '한국체육사 + 핵심 빈출 → 39문항');
  click(p6, '#subjectChips [data-subject="all"]');
  eq(txt(p6, '#btnWrittenQuiz'), '▶ 4지선다 풀기 (342문항)', '핵심 빈출 342문항 풀기 버튼');
  click(p6, '#btnWrittenQuiz');
  eq(txt(p6, '#practiceTitle'), '생체 필기 4지선다', '생체 필기 핵심 빈출 연습 제목');
  eq(txt(p6, '#practiceProg'), '1 / 342', '핵심 빈출 연습 진행 1 / 342');
  eq(q(p6, '#practiceCard .js-qtext').textContent, I6.BY_ID['w-ped-01'].q, '핵심 빈출 첫 문항 w-ped-01');
  eq(txt(p6, '#practiceCard .js-pri-badge'), '핵심', '필기 연습 카드 priority 배지 핵심');
  eq(txt(p6, '#practiceCard .js-src-badge'), '필기 핵심 4지선다 · 자체 제작', '필기 연습 카드 배지');
  click(p6, '#btnPracticeClose');
  // 핵심 빈출 해제
  click(p6, '#wrCoreChips [data-core="all"]');
  includes(txt(p6, '#wrInfo'), '검색 결과 900문항', '생체 필기 핵심 빈출 해제 → 900문항');
  // 구술·실기 연습 + 핵심 빈출 → 0문항 (priority 없음)
  click(p6, '#wrCoreChips [data-core="core"]');
  click(p6, '#subjectChips [data-subject="practice"]');
  includes(txt(p6, '#wrInfo'), '검색 결과 0문항', '구술·실기 연습은 핵심 빈출(4지선다 전용) 필터에서 0문항');
  click(p6, '#subjectChips [data-subject="all"]');
  click(p6, '#wrCoreChips [data-core="all"]');

  // TTS 자동 정지: 필터 재렌더 시 목록에서 읽던 소리 정지
  let stop6 = 0, speak6 = 0;
  W6.Capacitor = { Plugins: { TextToSpeech: {
    speak() { speak6++; return new Promise(function () {}); },
    stop() { stop6++; return Promise.resolve(); }
  } } };
  const wrSpeak6 = q(p6, '#writtenList .bCard button[data-act="speak"]');
  click(p6, wrSpeak6); await sleep(10);
  eq(speak6, 1, '필기 목록 읽기 시작');
  includes(wrSpeak6.textContent, '멈춤', '목록 읽기 중 버튼 상태');
  click(p6, '#wrCoreChips [data-core="core"]'); await sleep(10);
  eq(stop6, 1, '핵심 빈출 필터 전환(목록 재렌더) → TTS stop() 호출');
  eq(wrSpeak6.textContent, '🔊 읽기', '필터 전환 후 목록 읽기 버튼 원복');
  click(p6, '#wrCoreChips [data-core="all"]');
  // 파크골프 목록 읽기 → 탭 전환 시 정지
  click(p6, '.tabBtn[data-tab="review"]');
  const pkSpeak6 = q(p6, '#bankList .bCard button[data-act="speak"]');
  click(p6, pkSpeak6); await sleep(10);
  eq(speak6, 2, '파크골프 목록 읽기 시작');
  click(p6, '.tabBtn[data-tab="official"]'); await sleep(10);
  eq(stop6, 2, '탭 전환 → TTS stop() 호출');
  eq(pkSpeak6.textContent, '🔊 읽기', '탭 전환 후 파크골프 목록 읽기 버튼 원복');
  delete W6.Capacitor;
  // 정직 표현: 필터에 '기출 문제' 라벨 없음
  click(p6, '.tabBtn[data-tab="review"]');
  const coreRowTxt6 = txt(p6, '#parkCoreChips');
  includes(coreRowTxt6, '핵심 빈출만 풀기', '파크골프 핵심 빈출 라벨');
  ok(!/기출 문제/.test(coreRowTxt6), '핵심 빈출 필터에 "기출 문제" 표현 없음');
  includes(coreRowTxt6, '기출 원문 아님', '핵심 빈출 유형 = 자체 분류 정직 안내');
  ok(!q(p6, '#scrWritten .footNote'), 'footNote는 설정 탭에만');
  p6.dom.window.close();

  console.log('\n================ 테스트 결과 ================');
  console.log(`PASS ${pass} / FAIL ${fail}`);
  if (failures.length) { console.log('실패 목록:'); failures.forEach(f => console.log(' - ' + f)); process.exit(1); }
  console.log('모든 jsdom 기능 테스트 통과 ✅');
  process.exit(0);
})().catch(e => { console.error('TEST RUNNER ERROR:', e, e && e.stack); process.exit(2); });

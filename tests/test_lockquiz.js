#!/usr/bin/env node
/* =====================================================================
   파크골프 자격증 잠금퀴즈 — jsdom 자동 기능 테스트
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

function newPage(seed) {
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

function answerLockCorrect(p) {
  const st = S(p); const d = curDaily(p);
  const it = p.window.PGLQ._internals.BY_ID[d.ids[d.pos]];
  if (it.type === 'ox') click(p, it.a ? '#qCard .js-ox-o' : '#qCard .js-ox-x');
  else if (it.type === 'short') { q(p, '#qCard .js-short-input').value = it.accept[0]; click(p, '#qCard .js-short-check'); click(p, '#qCard .js-grade-good'); }
  else { click(p, '#qCard .js-show-oral'); click(p, '#qCard .js-grade-good'); }
  return it;
}
function answerLockWrong(p) {
  const st = S(p); const d = curDaily(p);
  const it = p.window.PGLQ._internals.BY_ID[d.ids[d.pos]];
  if (it.type === 'ox') click(p, it.a ? '#qCard .js-ox-x' : '#qCard .js-ox-o');
  else if (it.type === 'short') { q(p, '#qCard .js-short-input').value = 'zzz아닌답'; click(p, '#qCard .js-short-check'); click(p, '#qCard .js-grade-again'); }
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

  /* ---------- 1. 857문항 전수 무결성 + 출처 정리 + 2026 공식규정 ---------- */
  console.log('== 1. 문항 데이터 무결성 ==');
  const I = W.PGLQ._internals;
  const ITEMS = I.ITEMS, BY_ID = I.BY_ID, COUNTS = I.ITEM_COUNTS;
  eq(ITEMS.length, 857, '전체 문항 857');
  eq(COUNTS.ox, 312, 'OX 312 (294+18)');
  eq(COUNTS.short, 300, '단답 300 (285+15)');
  eq(COUNTS.oral, 245, '구술·면접 245 (235+10)');
  eq(new Set(ITEMS.map(x => x.id)).size, 857, 'id 857개 고유');
  let badField = 0, natBad = 0;
  const trCount = {};
  ITEMS.forEach(it => {
    trCount[it.tr] = (trCount[it.tr] || 0) + 1;
    if (!it.q || !it.cat || !it.ref || !it.tr) badField++;
    if (it.type === 'ox' && (typeof it.a !== 'boolean' || !it.exp)) badField++;
    if (it.type === 'short' && (!it.accept || !it.accept.length || !it.answer || !it.exp)) badField++;
    if (it.type === 'oral' && (!it.a || !it.point)) badField++;
    if (it.isNat) { if (it.src !== '자체 핵심 연습 · 저작권 준수' || !/^https:\/\/sqms\.kspo\.or\.kr/.test(it.official || '')) natBad++; }
  });
  eq(badField, 0, '857문항 필수 필드 누락 0');
  const natItems = ITEMS.filter(x => x.isNat);
  eq(natItems.length, 43, '국가자격 자체 연습 43문항');
  eq(natBad, 0, '국가자격 43문항 배지 + sqms.kspo.or.kr 공식 링크');
  eq(['p2', 'p1', 'judge', 'life', 'senior', 'youth'].map(k => trCount[k]).join(','), '370,150,294,14,15,14', '트랙 분포 p2 370·p1 150·judge 294·life 14·senior 15·youth 14');
  // 출처 정리: 금지 키워드(KHS_LAB·KHS·국민건강안전연구소·스포츠안전재단·안전교실·EP.) 잔존 0
  const SOURCE_KEYS = ['q', 'a', 'exp', 'point', 'ref', 'src', 'source', 'basis'];
  const BANNED_TERMS = ['khs_lab', 'khs', '국민건강안전연구소', '스포츠안전재단', '안전교실', 'ep.'];
  const bannedHits = ITEMS.filter(it => SOURCE_KEYS.some(k => typeof it[k] === 'string' && BANNED_TERMS.some(w => it[k].toLowerCase().indexOf(w) >= 0)));
  eq(bannedHits.length, 0, '금지 출처 키워드 잔존 문항 0건' + (bannedHits.length ? ' → ' + bannedHits.slice(0, 3).map(x => x.id).join(',') : ''));
  ok(!BY_ID['nlife-or4'] && !BY_ID['nyouth-or4'], 'KHS_LAB 근거 2문항(nlife-or4·nyouth-or4) 삭제 확인');
  ok(!BY_ID['ox85'] && !BY_ID['sh273'] && !BY_ID['or230'], '출처 정리로 삭제된 기존 문항(ox85·sh273·or230 등) 미포함');
  ok(!BY_ID['ox219'] && !BY_ID['ox231'] && !BY_ID['ox254'] && !BY_ID['sh205'] && !BY_ID['sh206'] && !BY_ID['sh244'] && !BY_ID['or124'] && !BY_ID['or184'], '2026 팩트체크 삭제 8문항(ox219·ox231·ox254·sh205·sh206·sh244·or124·or184) 미포함');
  eq(BY_ID['ox247'].a, true, 'ox247 정답 O(참)로 교정');
  includes(BY_ID['sh113'].answer, '135', 'sh113 도그레그 135도 이상');
  includes(BY_ID['sh252'].answer, '170', 'sh252 홀컵 깊이 170mm 이상');
  includes(BY_ID['sh242'].answer, '3명', 'sh242 인증심사 위원 3명 이상');
  ok(BY_ID['ox165'].exp.indexOf('상충') >= 0 && BY_ID['ox204'].exp.indexOf('상충') >= 0, '마크 불응 상충(2벌타 vs 매너위반) 해설 병기');
  ok(BY_ID['ox263'].exp.indexOf('220mm') >= 0 && BY_ID['sh250'].exp.indexOf('220mm') >= 0, '홀컵 외경 210/220mm 상충 해설 병기');
  ok(BY_ID['or57'].a.indexOf('공 교체') < 0 || BY_ID['or57'].a.indexOf('공 교체는') >= 0, 'or57 공 교체 제외 정리');
  // 원본 JSON과 100% 동일성 확인 (cert_bank_900.json 814 + national_tracks.json 43)
  const cert = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'cert_bank_900.json'), 'utf8'));
  const nat = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'national_tracks.json'), 'utf8'));
  eq(['ox', 'short', 'oral'].reduce((n, tp) => n + cert[tp].length, 0), 814, 'cert_bank_900.json 814문항 (출처 정리·2026 공식규정 반영 후)');
  eq(['life', 'senior', 'youth'].reduce((n, tr) => n + nat[tr].length, 0), 43, 'national_tracks.json 43문항');
  let certMissing = 0, same = 0, total = 0;
  ['ox', 'short', 'oral'].forEach(tp => cert[tp].forEach(x => {
    total++; const a = BY_ID[x.id];
    if (!a) { certMissing++; return; }
    if (a.q === x.q && a.cat === x.cat && a.ref === x.ref && (tp === 'ox' ? a.a === x.a && a.exp === x.exp : tp === 'short' ? a.answer === x.answer && JSON.stringify(a.accept) === JSON.stringify(x.accept) : a.a === x.a && a.point === x.point)) same++;
  }));
  eq(certMissing, 0, 'cert_bank 814문항 전부 앱에 반영');
  eq(same, total, 'cert_bank 814문항 내용 100% 동일 (질문·정답·해설·포인트)');

  /* ---------- 2. 잠금 화면 초기 상태 ---------- */
  console.log('== 2. 잠금 화면 초기 상태 ==');
  ok(/^\d{2}:\d{2}$/.test(txt(p, '#clockTime')), '실시간 디지털 시계 HH:MM 표시: ' + txt(p, '#clockTime'));
  ok(/월 .*일 .*요일/.test(txt(p, '#clockDate')), '날짜 표시: ' + txt(p, '#clockDate'));
  eq(txt(p, '#goalProg'), '0 / 10 문제', '오늘 목표 진행률 0 / 10');
  eq(txt(p, '#streakTxt'), '🔥 0일째', '연속 학습일 초기 0일째');
  eq(q(p, '#scrLock').classList.contains('active'), true, '잠금 퀴즈 화면이 기본 활성');
  const firstItem = BY_ID[curDaily(p).ids[0]];
  eq(firstItem.type, 'ox', '오늘의 첫 문제는 OX');
  eq(q(p, '#qCard .js-qtext').textContent, firstItem.q, '첫 문제 질문 표시');
  eq(txt(p, '#qCard .js-type-badge'), 'OX', '유형 배지 OX');
  eq(txt(p, '#qCard .js-num-badge'), '1 / 10', '문제 번호 1 / 10');
  ok(!q(p, '#doneBanner').classList.contains('hidden') === false, '목표 달성 배너는 아직 숨김');
  eq(txt(p, '#unlockText'), '답을 고르면 잠금이 풀려요', '잠금 바 잠김 상태 문구');
  // 답 전에 잠금 해제 시도 → 막힘 + 토스트
  click(p, '#unlockBar');
  includes(txt(p, '#toast'), '답을 먼저', '답 전 잠금 해제 시도 → 안내 토스트');
  eq(curDaily(p).pos, 0, '잠금 상태에선 다음 문제로 안 넘어감');

  /* ---------- 3. OX 풀이(오답) → 피드백·오답노트·스트릭·잠금 해제 ---------- */
  console.log('== 3. OX 풀이 · 피드백 · 스트릭 ==');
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
  ok(!q(p, '#doneBanner').classList.contains('hidden') === false, '목표 전 배너 숨김');
  click(p, '#unlockBar');
  eq(curDaily(p).pos, 1, '잠금 해제 → 다음 문제(pos 1)');
  const d0 = curDaily(p);
  eq(BY_ID[d0.ids[1]].type, 'short', '2번째 문제는 단답형');
  eq(txt(p, '#qCard .js-num-badge'), '2 / 10', '문제 번호 2 / 10');

  /* ---------- 4. 단답형: 입력 → 정답 확인 → 자가 채점 ---------- */
  console.log('== 4. 단답형 풀이 ==');
  const shortItem = BY_ID[d0.ids[1]];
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
  eq(txt(p, '#goalProg'), '2 / 10 문제', '진행률 2 / 10');
  click(p, '#unlockBar');
  const d1 = curDaily(p);
  eq(BY_ID[d1.ids[2]].type, 'ox', '3번째 문제는 OX');
  // 3번째 OX 정답으로 풀기
  const ox3 = answerLockCorrect(p);
  includes(txt(p, '#qCard .js-fb-head'), '정답', 'OX 정답 피드백');
  eq(S(p).hist[ox3.id].c, 1, 'OX 정답 기록');
  click(p, '#unlockBar');
  const d2 = curDaily(p);
  eq(BY_ID[d2.ids[3]].type, 'oral', '4번째 문제는 구술·면접');

  /* ---------- 5. 구술·면접: 타이머 → 모범답안 → 합격 감!/다시 연습 ---------- */
  console.log('== 5. 구술·면접 전용 UX ==');
  const oralItem = BY_ID[d2.ids[3]];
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
  // 모범답안 숨기기 토글
  click(p, '#qCard .js-show-oral');
  ok(q(p, '#qCard .js-feedback').classList.contains('hidden'), '모범 답안 숨기기 토글');
  click(p, '#qCard .js-show-oral');
  click(p, '#qCard .js-grade-again');
  eq(S(p).wrong[oralItem.id], true, '"다시 연습" → 오답 노트 저장');
  includes(txt(p, '#qCard .js-fb-head'), '다시 연습', '구술 채점 결과 표시');
  eq(txt(p, '#goalProg'), '4 / 10 문제', '진행률 4 / 10');
  click(p, '#unlockBar');

  /* ---------- 6. 복습함(즐겨찾기) · 읽어주기 ---------- */
  console.log('== 6. 복습함 · 읽어주기 ==');
  const curItem = BY_ID[curDaily(p).ids[4]];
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

  // 네이티브 Android TTS(@capacitor-community/text-to-speech) 스텁 — 우선순위 ①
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
  // 완료(resolve) 시 버튼 상태 원복
  click(p, '#btnSpeak');
  eq(ttsCalls.length, 2, '다시 읽기 → speak 호출 2회');
  ttsResolve(); await sleep(10);
  includes(txt(p, '#btnSpeak'), '읽어주기', '네이티브 TTS 완료 후 버튼 원복');
  // 정지한 뒤 늦게 끝나는 이전 요청은 무시
  click(p, '#btnSpeak');
  const staleResolve = ttsResolve;
  click(p, '#btnSpeak');
  eq(ttsStopCalls, 2, '두 번째 정지 → stop() 누적 2회');
  staleResolve(); await sleep(10);
  includes(txt(p, '#btnSpeak'), '읽어주기', '정지 후 늦은 완료 콜백이 상태를 바꾸지 않음');
  // 네이티브 거절(언어 미지원) → Web Speech 폴백
  W.Capacitor.Plugins.TextToSpeech.speak = function () { return Promise.reject(new Error('This language is not supported.')); };
  const prevSpoken = spoken; webSpeakCount = 0;
  click(p, '#btnSpeak'); await sleep(10);
  eq(webSpeakCount, 1, '네이티브 거절 → Web Speech 폴백 1회');
  ok(spoken !== prevSpoken && spoken && spoken.text === curItem.q, '폴백도 현재 질문을 읽음');
  includes(txt(p, '#btnSpeak'), '읽기 멈춤', '폴백 읽는 중 버튼 상태');
  click(p, '#btnSpeak');
  // 네이티브 거절 + Web Speech 없음 → 한국어 음성 설치 안내 토스트
  const savedSynth = W.speechSynthesis, savedUtter = W.SpeechSynthesisUtterance;
  delete W.speechSynthesis; delete W.SpeechSynthesisUtterance;
  click(p, '#btnSpeak'); await sleep(10);
  includes(txt(p, '#toast'), '한국어 읽어주기 음성', '네이티브 거절 + Web Speech 없음 → 안내 토스트');
  W.speechSynthesis = savedSynth; W.SpeechSynthesisUtterance = savedUtter;
  delete W.Capacitor;
  // 읽어주기 텍스트 정제: OX→오 엑스 · ○/X · HTML/이모지 제거
  eq(I.cleanTtsText('OX 퀴즈'), '오 엑스 퀴즈', 'cleanTtsText OX → 오 엑스');
  eq(I.cleanTtsText('정오형(○/X)은 몇 문항인가?'), '정오형(오 엑스)은 몇 문항인가?', 'cleanTtsText ○/X → 오 엑스');
  eq(I.cleanTtsText('🎯 <b>출제</b> 포인트<br>① 첫째'), '출제 포인트 1번 첫째', 'cleanTtsText HTML·이모지·원문자 정리');
  eq(I.cleanTtsText('경기자 판단 → 동반자 확인'), '경기자 판단, 동반자 확인', 'cleanTtsText 화살표 → 쉼표');

  /* ---------- 7. 복습·문제은행: 필터·검색·통계·오답노트·즐겨찾기 ---------- */
  console.log('== 7. 복습 · 문제은행 ==');
  click(p, '.tabBtn[data-tab="review"]');
  eq(q(p, '#scrReview').classList.contains('active'), true, '복습 탭 전환');
  includes(txt(p, '#bankCount'), '총 857문항 · 파크골프 814 + 국가자격 연습 43', '문제은행 총 857문항 표기');
  eq(txt(p, '#cntOx'), '312', '유형 칩 OX 312');
  eq(txt(p, '#cntShort'), '300', '유형 칩 단답 300');
  eq(txt(p, '#cntOral'), '245', '유형 칩 구술·면접 245');
  includes(txt(p, '#typeChips'), '구술 · 면접', '유형 필터 라벨 "구술 · 면접"');
  eq(txt(p, '#cntWrong'), '2', '오답 노트 2건(OX 오답 + 구술 다시 연습)');
  eq(txt(p, '#cntFav'), '1', '즐겨찾기 1건');
  eq(txt(p, '#stAcc'), '50%', '정답률 50% (5문제 중 3? 아니면 계산 확인)');
  eq(txt(p, '#stNumbers').split(' ')[0], '4문제', '풀이 4문제');
  ok(parseFloat(txt(p, '#stDone')) > 0, '완료율 표시 ' + txt(p, '#stDone'));
  eq(qa(p, '#bankList .bCard').length, 20, '첫 페이지 20문항');
  // 트랙 필터 6종 + 전체
  const trackChips = qa(p, '#trackChips .chip');
  eq(trackChips.length, 7, '분야 필터 7개(전체 + 6트랙)');
  ['파크골프 지도사 2급', '파크골프 지도사 1급', '파크골프 심판', '생활스포츠지도사 2급', '노인스포츠지도사', '유소년스포츠지도사'].forEach(name => {
    ok(trackChips.some(c => c.textContent.trim() === name), '분야 필터 "' + name + '"');
  });
  click(p, '#trackChips [data-track="judge"]');
  includes(txt(p, '#searchInfo'), '294문항', '심판 트랙 294문항');
  includes(txt(p, '#searchInfo'), '파크골프 심판', '심판 트랙 라벨');
  click(p, '#trackChips [data-track="p1"]');
  includes(txt(p, '#searchInfo'), '150문항', '지도사 1급 트랙 150문항');
  click(p, '#trackChips [data-track="p2"]');
  includes(txt(p, '#searchInfo'), '370문항', '지도사 2급 트랙 370문항');
  click(p, '#trackChips [data-track="life"]');
  includes(txt(p, '#searchInfo'), '14문항', '생활스포츠지도사 2급 트랙 14문항');
  includes(txt(p, '#searchInfo'), '자체 연습', '국가자격 트랙 자체 연습 안내');
  includes(q(p, '#bankList').innerHTML, '자체 핵심 연습 · 저작권 준수', '목록 카드에 자체 연습 배지');
  click(p, '#typeChips [data-type="oral"]');
  includes(txt(p, '#searchInfo'), '3문항', '생활 트랙 구술·면접 3문항');
  eq(qa(p, '#bankList .bCard').length, 3, '생활 트랙 구술 카드 3개');
  click(p, '#trackChips [data-track="all"]');
  click(p, '#typeChips [data-type="oral"]');
  includes(txt(p, '#searchInfo'), '245문항', '전체 구술·면접 245문항');
  click(p, '#typeChips [data-type="all"]');
  // 검색
  q(p, '#searchInput').value = '벌타';
  q(p, '#searchInput').dispatchEvent(new W.Event('input', { bubbles: true }));
  await sleep(260);
  const searchCount = parseInt((txt(p, '#searchInfo').match(/검색 결과 (\d+)문항/) || [])[1], 10);
  ok(searchCount > 0 && searchCount < 857, '키워드 검색 "벌타" → ' + searchCount + '문항');
  ok(qa(p, '#bankList .bCard').every(c => /벌타/.test(BY_ID[c.dataset.id]._search)), '검색 결과가 모두 "벌타" 포함');
  click(p, '#btnSearchClear');
  includes(txt(p, '#searchInfo'), '검색 결과 857문항', '검색 지우기 → 전체 857');
  // 오답 노트 모드
  click(p, '#modeChips [data-mode="wrong"]');
  const wrongCards = qa(p, '#bankList .bCard');
  eq(wrongCards.length, 2, '오답 노트 2문항만 표시');
  ok(wrongCards.every(c => S(p).wrong[c.dataset.id]), '오답 노트 카드가 틀린 문제만');
  // 해설 펼치기
  click(p, wrongCards[0].querySelector('button[data-act="expand"]'));
  const detail = q(p, '#bankList .bCard .bDetail');
  ok(detail && !detail.classList.contains('hidden'), '목록 카드 해설 펼치기');
  includes(detail.textContent, '근거 ·', '해설 상세에 근거 표시');
  // 목록에서 즐겨찾기 토글
  const wid = qa(p, '#bankList .bCard')[0].dataset.id;
  const before = !!S(p).fav[wid];
  click(p, '#bankList .bCard button[data-act="fav"]');
  eq(!!S(p).fav[wid], !before, '목록 ☆ 버튼으로 즐겨찾기 토글');
  click(p, '#modeChips [data-mode="fav"]');
  eq(qa(p, '#bankList .bCard').length, Object.keys(S(p).fav).length, '즐겨찾기 모드 목록 일치');
  click(p, '#modeChips [data-mode="all"]');

  /* ---------- 8. 연습 플레이어: 오답 다시 풀기 · 풀기 버튼 ---------- */
  console.log('== 8. 연습 플레이어 ==');
  click(p, '#modeChips [data-mode="wrong"]');
  eq(txt(p, '#btnStartWrongPractice'), '▶ 오답 노트 다시 풀기 (2)', '오답 다시 풀기 버튼 개수');
  click(p, '#btnStartWrongPractice');
  ok(!q(p, '#modalPractice').classList.contains('hidden'), '연습 모달 열림');
  eq(txt(p, '#practiceTitle'), '오답 노트 다시 풀기', '연습 제목');
  eq(txt(p, '#practiceProg'), '1 / 2', '연습 진행 1 / 2');
  eq(txt(p, '#practiceCard .js-type-badge'), 'OX', '오답 연습 첫 문제는 OX');
  ok(q(p, '#btnPracticeNext').disabled, '채점 전 다음 문제 비활성');
  click(p, '#practiceCard .js-ox-o');
  ok(!q(p, '#btnPracticeNext').disabled, '답하면 다음 문제 활성');
  click(p, '#btnPracticeNext');
  eq(txt(p, '#practiceProg'), '2 / 2', '연습 진행 2 / 2');
  eq(txt(p, '#practiceCard .js-type-badge'), '구술 · 면접', '오답 연습 두 번째는 구술·면접');
  click(p, '#practiceCard .js-show-oral');
  click(p, '#practiceCard .js-grade-good');
  click(p, '#btnPracticeNext');
  ok(!q(p, '#practiceSummary').classList.contains('hidden'), '연습 완료 요약 표시');
  includes(txt(p, '#practiceSummaryTxt'), '복습 완료!', '연습 완료 문구');
  click(p, '#btnPracticeSummaryClose');
  ok(q(p, '#modalPractice').classList.contains('hidden'), '연습 모달 닫힘');
  click(p, '#modeChips [data-mode="all"]');
  // 목록 '풀기' 버튼
  click(p, '#bankList .bCard button[data-act="solve"]');
  ok(!q(p, '#modalPractice').classList.contains('hidden'), '목록 풀기 → 연습 모달');
  includes(txt(p, '#practiceTitle'), '문제은행 연습', '문제은행 연습 제목');
  click(p, '#btnPracticeClose');
  // 단답형 오답 연습 경로 (입력 불일치 → 헷갈림)
  const shOnly = ITEMS.filter(x => x.type === 'short' && x.tr === 'life').map(x => x.id);
  W.PGLQ.openPractice(shOnly, 0, '단답 연습');
  q(p, '#practiceCard .js-short-input').value = '완전 다른 답';
  click(p, '#practiceCard .js-short-check');
  ok(q(p, '#practiceCard .js-short-hint').classList.contains('miss'), '단답 불일치 힌트');
  click(p, '#practiceCard .js-grade-again');
  eq(S(p).wrong[shOnly[0]], true, '단답 "헷갈림" → 오답 노트 저장');
  click(p, '#btnPracticeClose');

  /* ---------- 9. 60초 OX 타임어택 ---------- */
  console.log('== 9. 60초 OX 타임어택 ==');
  click(p, '#btnTimeAttack');
  ok(!q(p, '#modalTA').classList.contains('hidden'), '타임어택 모달 열림');
  ok(!q(p, '#taStartPanel').classList.contains('hidden'), '타임어택 시작 패널 표시');
  includes(txt(p, '#taPoolInfo'), 'OX 312문항', '출제 범위 OX 312문항');
  click(p, '#btnTAStart');
  ok(!q(p, '#taGame').classList.contains('hidden'), '타임어택 게임 화면 표시');
  ok(parseInt(txt(p, '#taTime'), 10) > 50, '타이머 60초 시작 (' + txt(p, '#taTime') + ')');
  await sleep(120);
  // 정답 1
  let cur = W.PGLQ.getTA().cur;
  click(p, cur.a ? '#taO' : '#taX');
  eq(W.PGLQ.getTA().score, 10, '첫 정답 +10점');
  eq(txt(p, '#taScore'), '10', '점수 표시 10');
  eq(txt(p, '#taCombo'), '1', '콤보 1');
  includes(txt(p, '#taFeedback'), '정답', '정답 피드백');
  await sleep(360);
  // 정답 2 → 콤보 보너스 +2
  cur = W.PGLQ.getTA().cur;
  ok(cur && cur.type === 'ox', '타임어택 문제는 OX');
  ok(cur.q === txt(p, '#taQ'), '타임어택 질문 표시 일치');
  click(p, cur.a ? '#taO' : '#taX');
  eq(W.PGLQ.getTA().score, 22, '연속 정답 콤보 보너스 (+12)');
  eq(txt(p, '#taCombo'), '2', '콤보 2');
  await sleep(360);
  // 오답 → 콤보 0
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

  /* ---------- 10. 알림 · 설정: 목표·알림시간·테마·글씨 ---------- */
  console.log('== 10. 알림 · 설정 ==');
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
  // 알림 시간 웹 폴백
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
  // 알림 2번째 켜기 (12:30)
  click(p, '#timeToggle2');
  eq(S(p).settings.times[1].on, true, '2번째 알림 시간 ON (기본 12:30)');
  // 네이티브 플러그인 스텁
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
  // 탭하면 잠금 화면으로
  click(p, '.tabBtn[data-tab="settings"]');
  cap.listeners.localNotificationActionPerformed({ notification: { extra: { tab: 'lock' } } });
  eq(q(p, '#scrLock').classList.contains('active'), true, '알림 탭 → 잠금 화면 바로 열림');
  click(p, '.tabBtn[data-tab="settings"]');
  // 권한 거부
  cap.perm = 'denied'; cap.scheduled = null;
  const denied = await W.PGLQ.applyNotifications(false);
  eq(denied, false, '알림 권한 거부 시 예약 안 함');
  includes(txt(p, '#notifStatus'), '권한', '권한 안내 표시');
  cap.perm = 'granted';
  // 테마
  click(p, '#btnThemeLight');
  eq(D.documentElement.dataset.theme, 'light', '라이트(에메랄드·크림) 테마');
  eq(S(p).settings.theme, 'light', '라이트 테마 저장');
  click(p, '#btnThemeDark');
  eq(D.documentElement.dataset.theme, 'dark', '야간 다크(OLED) 테마');
  eq(S(p).settings.theme, 'dark', '다크 테마 저장');
  // 글자 크기 3단계
  click(p, '#fontSeg button[data-font="large"]');
  eq(D.documentElement.dataset.font, 'large', '글자 크기 크게');
  click(p, '#fontSeg button[data-font="xlarge"]');
  eq(D.documentElement.dataset.font, 'xlarge', '글자 크기 아주 크게');
  eq(S(p).settings.font, 'xlarge', '글자 크기 저장');
  click(p, '#fontSeg button[data-font="normal"]');
  eq(D.documentElement.dataset.font, 'normal', '글자 크기 보통');
  // 공식 기출 링크 카드
  const links = qa(p, '#scrSettings a[href^="https://"]');
  ok(links.length >= 3 && links.every(a => /sqms\.kspo\.or\.kr/.test(a.href) && a.target === '_blank' && /noopener/.test(a.rel)), '국가자격 공식 링크 카드 3개(sqms.kspo.or.kr, 새 창, noopener)');
  ok(qa(p, '#scrSettings a[href^="mailto:"]').some(a => a.getAttribute('href') === 'mailto:khslab@naver.com'), '문의 메일 khslab@naver.com');
  includes(txt(p, '#scrSettings'), '자체 핵심 연습', '공식 링크 카드에 자체 연습·저작권 준수 안내');

  /* ---------- 11. JSON 백업 · 복원 (3단 내보내기 + 2경로 가져오기) ---------- */
  console.log('== 11. JSON 백업 · 복원 ==');
  // 3단계: 복사창 폴백 (jsdom: Blob URL 미지원)
  try { W.URL.createObjectURL = undefined; } catch (e) {}
  const mode1 = await W.PGLQ.exportBackup();
  eq(mode1, 'copy', '내보내기 3단계 폴백 → 복사창');
  ok(!q(p, '#modalCopy').classList.contains('hidden'), '복사창 모달 표시');
  const backupJson = q(p, '#copyOut').value;
  let parsed = null; try { parsed = JSON.parse(backupJson); } catch (e) {}
  ok(parsed && parsed.app === 'parkgolf-lockquiz' && parsed.state && parsed.state.hist, '복사창 JSON = 앱 백업 형식');
  ok(Object.keys(parsed.state.hist).length >= 5, '백업에 학습 기록 포함 (' + Object.keys(parsed.state.hist).length + ')');
  click(p, '#btnCloseCopy');
  // 2단계: <a download>
  W.URL.createObjectURL = () => 'blob:lockquiz';
  W.URL.revokeObjectURL = () => {};
  const mode2 = await W.PGLQ.exportBackup();
  eq(mode2, 'download', '내보내기 2단계 → <a download>');
  eq(W.__anchorClicks.length, 1, '<a download> 클릭 1회');
  ok(/^parkgolf-lockquiz-backup-\d{8}\.json$/.test(W.__anchorClicks[0].download), '<a download> 파일명 ' + W.__anchorClicks[0].download);
  // 1단계: Filesystem + Share
  const capFS = {};
  W.Capacitor.Plugins.Filesystem = { writeFile: async o => { capFS.write = o; return { uri: 'file:///cache/' + o.path }; } };
  W.Capacitor.Plugins.Share = { share: async o => { capFS.share = o; return {}; } };
  const mode3 = await W.PGLQ.exportBackup();
  eq(mode3, 'native', '내보내기 1단계 → Capacitor Filesystem+Share');
  eq(capFS.write.directory, 'CACHE', 'Filesystem CACHE 디렉터리');
  eq(capFS.write.encoding, 'utf8', 'Filesystem utf8 인코딩');
  includes(capFS.share.url, 'file:///cache/parkgolf-lockquiz-backup', 'Share 로 파일 URI 공유');
  includes(txt(p, '#backupStatus'), '앱 파일로 내보냈어요', '백업 상태 문구');
  // 복원: 붙여넣기 모달
  click(p, '#btnPasteImport');
  ok(!q(p, '#modalPaste').classList.contains('hidden'), '붙여넣기 모달 열림');
  q(p, '#pasteArea').value = backupJson;
  click(p, '#btnDoPasteImport');
  ok(q(p, '#modalPaste').classList.contains('hidden'), '복원 후 붙여넣기 모달 닫힘');
  includes(txt(p, '#toast'), '복원했어요', '복원 완료 토스트');
  eq(S(p).bestTA.score, 22, '복원 후 타임어택 기록 유지');
  eq(S(p).settings.times[0].time, '07:30', '복원 후 알림 설정 유지');
  // 잘못된 입력 거부
  eq(W.PGLQ.importBackupText('not json'), false, '잘못된 JSON 복원 거부');
  eq(W.PGLQ.importBackupText(JSON.stringify({ app: 'other-app', state: { hist: {} } })), false, '다른 앱 백업 거부');
  includes(txt(p, '#toast'), '백업 파일이 아니', '다른 앱 백업 안내');
  // 복원으로 초기화 후 기록 사라짐 확인 → 다시 백업 복원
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
  eq(qa(p, '#sheetTrackList .sheetTrackBtn').length, 7, '분야 시트 7개(전체+6트랙)');
  includes(q(p, '#sheetTrackList').textContent, '370문항', '지도사 2급 370문항 표시');
  includes(q(p, '#sheetTrackList').textContent, '파크골프 지도사 1급', '지도사 1급 항목');
  includes(q(p, '#sheetTrackList').textContent, '노인스포츠지도사', '노인스포츠지도사 항목');
  click(p, '#sheetTrackList [data-ltrk="life"]');
  ok(q(p, '#sheetTrack').classList.contains('hidden'), '분야 선택 후 시트 닫힘');
  eq(S(p).settings.lockTrack, 'life', '잠금 분야 life 저장');
  const dLife = S(p).daily[W.PGLQ.todayStr() + '|life'];
  ok(dLife && dLife.ids.length === 10, '생활 트랙 오늘 큐 10문제 생성');
  ok(dLife.ids.every(id => BY_ID[id].tr === 'life'), '생활 트랙 큐는 생활 문항만');
  eq(BY_ID[dLife.ids[0]].type, 'ox', '생활 트랙 첫 문제 OX');
  includes(txt(p, '#trackPillText'), '생활스포츠지도사 2급', '상단 분야 칩 표시');
  includes(txt(p, '#trackInfo'), '생활스포츠지도사 2급 · 14문항', '분야 정보 표시');
  includes(txt(p, '#trackInfo'), '자체 핵심 연습', '국가자격 자체 연습 안내');
  ok(!q(p, '#qCard .js-src-badge').classList.contains('hidden'), '국가자격 문제 "자체 핵심 연습 · 저작권 준수" 배지 표시');
  eq(txt(p, '#qCard .js-num-badge'), '1 / 10', '생활 트랙 진행 1 / 10');
  eq(txt(p, '#goalProg'), '0 / 10 문제', '새 분야는 오늘 진행 0부터');
  eq(txt(p, '#qCard .js-fb-official').length, 0, '피드백 숨김 상태');
  // 생활 트랙 문제 풀기 → 공식 링크 배지
  const lifeQ = answerLockCorrect(p);
  ok(!q(p, '#qCard .js-fb-official').classList.contains('hidden'), '피드백에 자체 연습·공식 링크 안내');
  includes(q(p, '#qCard .js-fb-official').textContent, 'sqms.kspo.or.kr', '피드백 공식 기출 링크');
  eq(txt(p, '#qCard .js-fb-ref').indexOf('근거 · '), 0, '근거 표시');
  // 연속 학습일: 어제까지 3일 → 오늘 풀면 4일째
  const yStr = (() => { const d = new Date(); d.setDate(d.getDate() - 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); })();
  S(p).streak = { last: yStr, count: 3, best: 3 }; curDaily(p).counted = {};
  // 새 문제로 넘어가 정답 기록
  click(p, '#unlockBar');
  S(p).streak = { last: yStr, count: 3, best: 3 }; // 방금 답한 오늘 기록을 '어제'로 되돌려 시뮬레이션
  const beforeStreak = S(p).streak.count;
  const li = answerLockCorrect(p);
  eq(S(p).streak.count, beforeStreak + 1, '어제까지 연속 3일 + 오늘 학습 → 4일째');
  eq(S(p).streak.last, W.PGLQ.todayStr(), '스트릭 마지막 날짜 오늘');
  eq(S(p).streak.best, 4, '최고 스트릭 4일');
  includes(txt(p, '#streakTxt'), '🔥 4일째', '스트릭 표시 4일째');
  // 목표(10) 달성까지: 생활 트랙은 14문항 풀에서 반복되므로 10문제 채우기
  let guard = 0;
  while (curDaily(p).done < 10 && guard++ < 20) {
    if (!q(p, '#unlockBar').classList.contains('ready')) answerLockCorrect(p);
    click(p, '#unlockBar');
  }
  const dLife2 = S(p).daily[W.PGLQ.todayStr() + '|life'];
  eq(dLife2.done, 10, '생활 트랙 오늘 목표 10문제 달성');
  ok(!q(p, '#doneBanner').classList.contains('hidden'), '목표 달성 배너 표시');
  includes(txt(p, '#doneBannerTxt'), '오늘 목표 달성', '목표 달성 문구');
  includes(txt(p, '#goalProg'), '/ 10 문제 ✓', '목표 달성 진행률');
  eq(q(p, '#goalBar').style.width, '100%', '진행률 바 100%');
  eq(S(p).daily[W.PGLQ.todayStr() + '|all'].done, 4, '전체 분야 큐 진행은 따로 보존(4문제)');
  // 보너스 문제: 목표 달성 후에도 다음 문제 계속
  includes(txt(p, '#qCard .js-num-badge'), '보너스', '목표 달성 후 보너스 문제 표시');
  // 시트에서 전체로 복귀
  click(p, '#btnTrackSheet');
  click(p, '#sheetTrackList [data-ltrk="all"]');
  eq(S(p).settings.lockTrack, 'all', '전체 분야로 복귀');
  eq(txt(p, '#goalProg'), '4 / 10 문제', '전체 분야 진행률 복원 4 / 10');
  click(p, '#btnDoneReview');
  eq(q(p, '#scrReview').classList.contains('active'), true, '목표 달성 배너 "복습 보기" → 복습 탭');

  /* ---------- 13. 상태 영속성 (새 페이지에서 localStorage 복원) ---------- */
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
  eq(txt(p2, '#goalProg'), '4 / 10 문제', '새 페이지에서 오늘 진행률 복원 4 / 10');

  /* ---------- 14. 단일 실행 HTML(downloads) 로드 확인 ---------- */
  console.log('== 14. 단일 실행 HTML ==');
  const singlePath = path.join(ROOT, '..', '..', 'downloads', 'parkgolf-lockquiz.html');
  if (fs.existsSync(singlePath)) {
    const p3 = newPage();
    const singleHtml = fs.readFileSync(singlePath, 'utf8');
    ok(singleHtml.indexOf('manifest.json') < 0, '단일 HTML manifest.json 참조 없음');
    ok(singleHtml.indexOf('id="bankData"') > 0, '단일 HTML 문항 데이터 내장');
    ok(!/https?:\/\/[^"'\s]+\.(js|css|woff2?)/.test(singleHtml), '단일 HTML 외부 JS/CSS/폰트 0');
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
  // 잠금 카드: OX 답하면 해설 읽기 버튼 표시
  const ox4 = answerLockCorrect(p4);
  ok(!q(p4, '#qCard .js-fb-speak').classList.contains('hidden'), 'OX 피드백에 해설 읽기 버튼 표시');
  eq(txt(p4, '#qCard .js-fb-speak'), '🔊 해설 듣기', 'OX 해설 읽기 버튼 라벨');
  click(p4, '#qCard .js-fb-speak'); await sleep(10);
  eq(calls4.length, 1, '해설 읽기 → 네이티브 TTS speak 호출');
  const fbTxt = (calls4[0] && calls4[0].text) || '';
  includes(fbTxt, ox4.q, '해설 읽기에 질문 포함');
  includes(fbTxt, '정답은 ' + (ox4.a ? '오' : '엑스') + '예요', '해설 읽기에 정답 포함');
  includes(fbTxt, ox4.exp.slice(0, 10), '해설 읽기에 해설 포함');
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
  p4.dom.window.close();

  console.log('\n================ 테스트 결과 ================');
  console.log(`PASS ${pass} / FAIL ${fail}`);
  if (failures.length) { console.log('실패 목록:'); failures.forEach(f => console.log(' - ' + f)); process.exit(1); }
  console.log('모든 jsdom 기능 테스트 통과 ✅');
  process.exit(0);
})().catch(e => { console.error('TEST RUNNER ERROR:', e); process.exit(2); });

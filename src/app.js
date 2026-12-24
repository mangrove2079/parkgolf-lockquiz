/* =====================================================================
   파크퀴즈 — 앱 로직 (Capacitor 6 오프라인 웹앱) v4.1.0
   KHS_LAB · com.khslab.parkgolflockquiz
   파크골프 1,114 = 기존 OX·단답·구술 814(기초 규칙·심화 규칙·판정·지도자·심판·파크구술)
                    + 공식 규정 기반 4지선다 300
   + 생체·노인·유소년 필기 9과목 4지선다 900 (핵심 빈출 유형 core/high/deep)
   + 국가자격 구술·실기 연습 43 = 2,057문항
   ===================================================================== */
(function () {
  'use strict';

  var LS_KEY = 'parkgolfLockQuiz_v1';
  var APP_VERSION = '4.1.0';
  var OFFICIAL_URL = 'https://sqms.kspo.or.kr/exam/wrQnaList.kspo';
  var TYPE_LABEL = { ox: 'OX', short: '단답', oral: '구술 · 면접', mc: '4지선다' };
  var PRIORITY_LABEL = { core: '핵심', high: '높음', deep: '심화' };
  var PARK_MC_SRC = '대한파크골프협회 공식 규정·지침 기반 · 자체 제작 4지선다';
  var TYPE_ORDER = ['ox', 'short', 'oral', 'mc'];
  var TYPE_WEIGHT = { ox: 4, short: 3, oral: 2, mc: 4 };
  var MC_LETTERS = ['①', '②', '③', '④'];
  var WRITTEN_SUBJECTS = ['스포츠교육학', '한국체육사', '운동역학', '운동생리학', '스포츠사회학', '스포츠심리학', '스포츠윤리', '노인체육론', '유아체육론'];
  var WR_TRACK_LABEL = { life: '공통 7과목', senior: '노인 필수', youth: '유소년 필수' };
  var PRACTICE_SRC = '자체 핵심 연습 · 저작권 준수';
  var WRITTEN_SRC = '체육지도자 필기 핵심 개념 · 자체 제작 4지선다';
  var TRACKS = [
    { id: 'all', name: '전체 분야', short: '전체', sub: '파크골프 1,114 + 필기 900 + 구술·실기 연습 43' },
    { id: 'basic', name: '기초 규칙', short: '기초 규칙', sub: '기초 규칙 223문항 (OX·단답·구술 148 + 4지선다 75)' },
    { id: 'adv', name: '심화 규칙·판정', short: '심화 규칙', sub: '심화 규칙·판정 225문항 (150 + 4지선다 75)' },
    { id: 'coach', name: '지도자', short: '지도자', sub: '지도자 297문항 (222 + 4지선다 75)' },
    { id: 'judge', name: '심판', short: '심판', sub: '심판 369문항 (294 + 4지선다 75)' },
    { id: 'oral', name: '파크구술', short: '파크구술', sub: '파크골프 구술·면접 235문항' },
    { id: 'written', name: '생체·노인·유소년 필기', short: '생체 필기', sub: '9과목 × 100 4지선다 900문항' },
    { id: 'practice', name: '국가자격 구술·실기 연습', short: '구술·실기 연습', sub: '자체 핵심 연습 43문항' }
  ];
  var GOALS = [5, 10, 20, 30];
  var DEFAULT_TIMES = ['08:00', '12:30', '20:30'];
  var NOTIF_BASE_ID = 4100;

  /* ------------------------------------------------------------ 유틸 */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function fmtHtml(h) {
    return esc(h).replace(/&lt;br\s*\/?&gt;/gi, '<br>').replace(/&lt;b&gt;/gi, '<b>').replace(/&lt;\/b&gt;/gi, '</b>');
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateStr(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function todayStr() { return dateStr(new Date()); }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function pct(a, b) { if (!b) return 0; return Math.max(0, Math.min(100, Math.round((a / b) * 100))); }
  function trackById(id) {
    for (var i = 0; i < TRACKS.length; i++) if (TRACKS[i].id === id) return TRACKS[i];
    return TRACKS[0];
  }
  var NATIONAL_TRACK_LABEL = { life: '생활 2급', senior: '노인', youth: '유소년' };
  function shortTrackName(id) {
    if (NATIONAL_TRACK_LABEL[id]) return NATIONAL_TRACK_LABEL[id];
    var t = trackById(id);
    return t.id === 'all' ? '전체' : t.short;
  }
  function hashStr(s) {
    var h = 2166136261;
    for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function seededShuffle(arr, seed) {
    var r = mulberry32(seed), a = arr.slice(), i, j, tmp;
    for (i = a.length - 1; i > 0; i--) { j = Math.floor(r() * (i + 1)); tmp = a[i]; a[i] = a[j]; a[j] = tmp; }
    return a;
  }
  function normAns(s) {
    return String(s == null ? '' : s).toLowerCase().replace(/\s+/g, '').replace(/[.,()"'·~]/g, '');
  }
  function capPlugin(name) {
    try {
      var P = window.Capacitor && window.Capacitor.Plugins;
      return P && P[name] ? P[name] : null;
    } catch (e) { return null; }
  }

  /* ------------------------------------------------------------ 문제 데이터 */
  var RAW = JSON.parse($('bankData').textContent);
  var ITEMS = [];
  var BY_ID = {};
  ['ox', 'short', 'oral', 'mc'].forEach(function (tp) {
    (RAW[tp] || []).forEach(function (x) {
      var it = {};
      for (var k in x) if (Object.prototype.hasOwnProperty.call(x, k)) it[k] = x[k];
      it.type = tp;
      it.tr = x.tr || 'basic';
      it.grp = x.grp || (tp === 'mc' ? 'written' : (x.src ? 'practice' : 'park'));
      it.isWritten = it.grp === 'written';
      it.isParkMC = it.grp === 'parkmc';
      it.isPark = it.grp === 'park';
      it.isNat = (it.grp === 'practice');
      it._search = searchTextOf(it);
      ITEMS.push(it);
      BY_ID[it.id] = it;
    });
  });
  var ITEM_COUNTS = {
    total: ITEMS.length,
    ox: ITEMS.filter(function (i) { return i.type === 'ox'; }).length,
    short: ITEMS.filter(function (i) { return i.type === 'short'; }).length,
    oral: ITEMS.filter(function (i) { return i.type === 'oral'; }).length,
    mc: ITEMS.filter(function (i) { return i.type === 'mc'; }).length,
    park: ITEMS.filter(function (i) { return i.isPark; }).length,
    parkMc: ITEMS.filter(function (i) { return i.isParkMC; }).length,
    parkTotal: ITEMS.filter(function (i) { return i.isPark || i.isParkMC; }).length,
    parkOx: ITEMS.filter(function (i) { return i.isPark && i.type === 'ox'; }).length,
    parkShort: ITEMS.filter(function (i) { return i.isPark && i.type === 'short'; }).length,
    parkOral: ITEMS.filter(function (i) { return i.isPark && i.type === 'oral'; }).length,
    written: ITEMS.filter(function (i) { return i.isWritten; }).length,
    practice: ITEMS.filter(function (i) { return i.isNat; }).length,
    parkCore: ITEMS.filter(function (i) { return i.isParkMC && i.priority === 'core'; }).length,
    writtenCore: ITEMS.filter(function (i) { return i.isWritten && i.priority === 'core'; }).length
  };
  function trackCount(id) { return getPool(id).length; }
  function searchTextOf(it) {
    var t = it.q + ' ' + (it.cat || '') + ' ' + (it.ref || '') + ' ' + it.id;
    if (it.type === 'ox') t += ' ' + (it.exp || '');
    else if (it.type === 'short') t += ' ' + (it.answer || '') + ' ' + ((it.accept || []).join(' ')) + ' ' + (it.exp || '');
    else if (it.type === 'mc') t += ' ' + (it.subject || '') + ' ' + (it.choices || []).join(' ') + ' ' + (it.exp || '') + (it.isParkMC ? ' 파크골프 4지선다 공식 규정' : ' 필기 4지선다 자체 제작');
    else t += ' ' + String(it.a || '').replace(/<[^>]+>/g, ' ') + ' ' + (it.point || '');
    if (it.isNat) t += ' 자체 핵심 연습 저작권 준수';
    return t.toLowerCase();
  }

  /* ------------------------------------------------------------ 상태 */
  function defaultState() {
    return {
      v: 1,
      settings: {
        goal: 10,
        theme: 'dark',
        font: 'normal',
        lockTrack: 'all',
        times: [
          { on: false, time: DEFAULT_TIMES[0] },
          { on: false, time: DEFAULT_TIMES[1] },
          { on: false, time: DEFAULT_TIMES[2] }
        ]
      },
      hist: {},      // id -> {c, w, last}
      wrong: {},     // id -> true (오답 노트)
      fav: {},       // id -> true (복습함/즐겨찾기)
      streak: { last: '', count: 0, best: 0 },
      daily: {},     // 'YYYY-MM-DD|track' -> {date, track, ids, pos, done, correct, counted}
      bestTA: { score: 0, combo: 0, correct: 0, date: '' },
      notifStatus: '',
      backupStatus: ''
    };
  }
  function sanitizeState(raw) {
    var base = defaultState();
    if (!raw || typeof raw !== 'object') return base;
    var st = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    if (GOALS.indexOf(Number(st.goal)) >= 0) base.settings.goal = Number(st.goal);
    if (st.theme === 'dark' || st.theme === 'light') base.settings.theme = st.theme;
    if (['normal', 'large', 'xlarge'].indexOf(st.font) >= 0) base.settings.font = st.font;
    if (typeof st.lockTrack === 'string' && trackById(st.lockTrack).id === st.lockTrack) base.settings.lockTrack = st.lockTrack;
    if (Array.isArray(st.times)) {
      base.settings.times = [0, 1, 2].map(function (i) {
        var t = st.times[i] || {};
        var tm = /^\d{2}:\d{2}$/.test(String(t.time || '')) ? t.time : DEFAULT_TIMES[i];
        return { on: !!t.on, time: tm };
      });
    }
    if (raw.hist && typeof raw.hist === 'object') {
      Object.keys(raw.hist).forEach(function (id) {
        if (!BY_ID[id]) return;
        var h = raw.hist[id] || {};
        base.hist[id] = { c: Math.max(0, Number(h.c) || 0), w: Math.max(0, Number(h.w) || 0), last: typeof h.last === 'string' ? h.last : '' };
      });
    }
    ['wrong', 'fav'].forEach(function (k) {
      if (raw[k] && typeof raw[k] === 'object') Object.keys(raw[k]).forEach(function (id) { if (BY_ID[id] && raw[k][id]) base[k][id] = true; });
    });
    if (raw.streak && typeof raw.streak === 'object') {
      base.streak = { last: typeof raw.streak.last === 'string' ? raw.streak.last : '', count: Math.max(0, Number(raw.streak.count) || 0), best: Math.max(0, Number(raw.streak.best) || 0) };
    }
    if (raw.bestTA && typeof raw.bestTA === 'object') {
      base.bestTA = { score: Math.max(0, Number(raw.bestTA.score) || 0), combo: Math.max(0, Number(raw.bestTA.combo) || 0), correct: Math.max(0, Number(raw.bestTA.correct) || 0), date: typeof raw.bestTA.date === 'string' ? raw.bestTA.date : '' };
    }
    if (typeof raw.notifStatus === 'string') base.notifStatus = raw.notifStatus;
    if (typeof raw.backupStatus === 'string') base.backupStatus = raw.backupStatus;
    if (raw.daily && typeof raw.daily === 'object') {
      Object.keys(raw.daily).forEach(function (k) {
        var d = raw.daily[k];
        if (!d || !Array.isArray(d.ids) || !d.ids.length) return;
        if (!d.ids.every(function (id) { return !!BY_ID[id]; })) return;
        base.daily[k] = {
          date: typeof d.date === 'string' ? d.date : k.split('|')[0],
          track: typeof d.track === 'string' ? d.track : 'all',
          ids: d.ids.slice(),
          pos: Math.min(Math.max(0, Number(d.pos) || 0), d.ids.length - 1),
          done: Math.max(0, Number(d.done) || 0),
          correct: Math.max(0, Number(d.correct) || 0),
          counted: (d.counted && typeof d.counted === 'object') ? d.counted : {}
        };
        // 알 수 없는 id 가 섞였으면 그 날짜의 큐는 버리고 새로 뽑게 함
      });
    }
    return base;
  }
  function loadState() {
    try {
      var raw = localStorage.getItem(LS_KEY);
      if (!raw) return defaultState();
      return sanitizeState(JSON.parse(raw));
    } catch (e) { return defaultState(); }
  }
  function saveState() {
    try { localStorage.setItem(LS_KEY, JSON.stringify(S)); } catch (e) { /* 저장 공간 부족·프라이빗 모드 */ }
  }
  var S = loadState();

  /* ------------------------------------------------------------ 토스트 */
  var toastTimer = 0;
  function toast(msg) {
    var el = $('toast');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add('hidden'); }, 2400);
  }

  /* ------------------------------------------------------------ 필터/풀 */
  function inParkTrack(it, trackId) {
    if (!it || !(it.isPark || it.isParkMC)) return false;
    if (!trackId || trackId === 'all') return true;
    if (trackId === 'oral') return it.isPark && it.type === 'oral';
    return it.tr === trackId;
  }
  function passes(it, f) {
    if (f.type && f.type !== 'all' && it.type !== f.type) return false;
    if (f.track && f.track !== 'all' && !inParkTrack(it, f.track)) return false;
    if (f.mode === 'wrong' && !S.wrong[it.id]) return false;
    if (f.mode === 'fav' && !S.fav[it.id]) return false;
    if (f.coreOnly && it.priority !== 'core') return false;
    if (f.kw && it._search.indexOf(f.kw) < 0) return false;
    return true;
  }
  function getPool(trackId) {
    if (!trackId || trackId === 'all') return ITEMS.slice();
    if (trackId === 'oral') return ITEMS.filter(function (it) { return it.isPark && it.type === 'oral'; });
    if (trackId === 'written') return ITEMS.filter(function (it) { return it.isWritten; });
    if (trackId === 'practice') return ITEMS.filter(function (it) { return it.isNat; });
    return ITEMS.filter(function (it) { return (it.isPark || it.isParkMC) && it.tr === trackId; });
  }
  function lockTrackExtra(tr) {
    if (tr.id === 'oral') return ' · 파크구술 전용';
    if (tr.id === 'written') return ' · 9과목 × 100 4지선다 · 자체 제작';
    if (tr.id === 'practice') return ' · 자체 핵심 연습 (공식 기출은 📥 공식 기출)';
    if (tr.id === 'all') return ' · 파크골프 1,114 + 필기 900 + 구술·실기 연습 43';
    return ' · 2026 공식규정 + 4지선다 75 반영';
  }

  /* ------------------------------------------------------------ 데일리 잠금 큐 */
  function ensureDaily() {
    var today = todayStr();
    Object.keys(S.daily).forEach(function (k) { if (k.indexOf(today + '|') !== 0) delete S.daily[k]; });
    var key = today + '|' + S.settings.lockTrack;
    var d = S.daily[key];
    if (!d) {
      d = buildDaily(today, S.settings.lockTrack, S.settings.goal);
      S.daily[key] = d;
      saveState();
    }
    return d;
  }
  function buildDaily(date, track, goal) {
    var pool = getPool(track);
    var seed = hashStr(date + '|' + track);
    var byType = { ox: [], short: [], oral: [], mc: [] };
    pool.forEach(function (it) { if (byType[it.type]) byType[it.type].push(it); });
    var types = TYPE_ORDER.filter(function (t) { return byType[t].length > 0; });
    if (!types.length || goal < 1) return { date: date, track: track, ids: [], pos: 0, done: 0, correct: 0, counted: {} };
    types.forEach(function (t) { byType[t] = seededShuffle(byType[t], (seed ^ hashStr(t)) >>> 0); });

    // 목표 배분: 이용 가능한 유형에만 가중치 비례(최소 1문제씩)
    var quotas = {}, raw = {};
    if (types.length === 1) {
      quotas[types[0]] = goal;
      raw[types[0]] = goal;
    } else {
      var wsum = types.reduce(function (s, x) { return s + TYPE_WEIGHT[x]; }, 0);
      var assigned = 0;
      types.forEach(function (x) {
        raw[x] = goal * TYPE_WEIGHT[x] / wsum;
        quotas[x] = Math.max(1, Math.floor(raw[x]));
        assigned += quotas[x];
      });
      var guard = 0;
      while (assigned < goal && guard++ < 100) {
        var best = null;
        types.forEach(function (x) { if (best === null || (raw[x] - quotas[x]) > (raw[best] - quotas[best])) best = x; });
        quotas[best] += 1; assigned += 1;
      }
      guard = 0;
      while (assigned > goal && guard++ < 100) {
        var worst = null;
        types.forEach(function (x) { if (quotas[x] > 1 && (worst === null || (quotas[x] - raw[x]) > (quotas[worst] - raw[worst]))) worst = x; });
        if (worst === null) break;
        quotas[worst] -= 1; assigned -= 1;
      }
    }

    // 유형 순서를 가중 라운드 로빈(smooth WRR)으로 고르게 섞는다
    var cur = {}, seq = [], k2;
    types.forEach(function (t) { cur[t] = 0; });
    for (k2 = 0; k2 < goal; k2++) {
      var pick = null;
      types.forEach(function (t) { cur[t] += quotas[t]; if (pick === null || cur[t] > cur[pick]) pick = t; });
      cur[pick] -= goal;
      seq.push(pick);
    }

    var Q = {};
    types.forEach(function (t) {
      Q[t] = [];
      for (var i = 0; i < quotas[t]; i++) Q[t].push(byType[t][i % byType[t].length]);
    });
    var ids = [], lastId = '';
    seq.forEach(function (t) {
      if (!Q[t] || !Q[t].length) {
        var alt = types.filter(function (x) { return Q[x] && Q[x].length; })[0];
        if (!alt) return;
        t = alt;
      }
      var cand = Q[t].shift();
      // 같은 문제가 바로 연속으로 나오지 않게 한 칸 미루기
      if (cand.id === lastId && Q[t].length) { Q[t].push(cand); cand = Q[t].shift(); }
      lastId = cand.id;
      ids.push(cand.id);
    });
    return { date: date, track: track, ids: ids, pos: 0, done: 0, correct: 0, counted: {} };
  }
  function extendDaily(d, n) {
    var pool = getPool(d.track);
    if (!pool.length) return;
    var last = d.ids.length ? d.ids[d.ids.length - 1] : '';
    var recent = {}; d.ids.slice(-8).forEach(function (id) { recent[id] = true; });
    var seed = hashStr(d.date + '|' + d.track + '|ext' + d.ids.length);
    var unseen = pool.filter(function (it) { return !recent[it.id]; });
    var arr = seededShuffle(unseen.length ? unseen : pool, seed);
    var needUnseen = arr.filter(function (it) { return d.ids.indexOf(it.id) < 0; });
    if (needUnseen.length >= n) arr = needUnseen;
    for (var i = 0; i < n; i++) {
      var pick = arr[i % arr.length];
      if (pick.id === last && arr.length > 1) pick = arr[(i + 1) % arr.length];
      d.ids.push(pick.id);
      last = pick.id;
    }
  }
  function resizeDailyForGoal(d, goal) {
    if (d.ids.length < goal) extendDaily(d, goal - d.ids.length);
  }

  /* ------------------------------------------------------------ 연속 학습일 */
  function streakNow() {
    var t = todayStr(), y = dateStr(addDays(new Date(), -1));
    if (S.streak.last === t || S.streak.last === y) return S.streak.count;
    return 0;
  }
  function updateStreakOnAnswer() {
    var t = todayStr(), y = dateStr(addDays(new Date(), -1));
    if (S.streak.last === t) return;
    if (S.streak.last === y) S.streak.count += 1;
    else S.streak.count = 1;
    S.streak.last = t;
    if (S.streak.count > (S.streak.best || 0)) S.streak.best = S.streak.count;
  }
  function recordResult(it, correct) {
    var h = S.hist[it.id] || { c: 0, w: 0, last: '' };
    if (correct) { h.c += 1; delete S.wrong[it.id]; }
    else { h.w += 1; S.wrong[it.id] = true; }
    h.last = todayStr();
    S.hist[it.id] = h;
    updateStreakOnAnswer();
    saveState();
  }

  /* ------------------------------------------------------------ 문제 카드 컴포넌트 (잠금·연습 공용) */
  function createCard(root) {
    function q(sel) { return root.querySelector(sel); }
    var els = {
      root: root,
      typeBadge: q('.js-type-badge'), catBadge: q('.js-cat-badge'), srcBadge: q('.js-src-badge'), priBadge: q('.js-pri-badge'), numBadge: q('.js-num-badge'), qText: q('.js-qtext'),
      oxArea: q('.js-ox-area'), oxO: q('.js-ox-o'), oxX: q('.js-ox-x'),
      shortArea: q('.js-short-area'), shortInput: q('.js-short-input'), shortCheck: q('.js-short-check'), shortHint: q('.js-short-hint'),
      mcArea: q('.js-mc-area'), mcChoices: q('.js-mc-choices'),
      oralArea: q('.js-oral-area'), oralTimer: q('.js-oral-timer'), oralTimerTxt: q('.js-oral-timer-txt'), showOral: q('.js-show-oral'), oralStep: q('.js-oral-step'),
      feedback: q('.js-feedback'), fbHead: q('.js-fb-head'), fbAnswer: q('.js-fb-answer'), fbExp: q('.js-fb-exp'), fbPoint: q('.js-fb-point'), fbRef: q('.js-fb-ref'), fbOfficial: q('.js-fb-official'), fbSpeak: q('.js-fb-speak'),
      selfGrade: q('.js-self-grade'), gradeGood: q('.js-grade-good'), gradeAgain: q('.js-grade-again')
    };
    var card = {
      els: els, item: null, opts: {}, answered: false, pendingGrade: null, oralShown: false,
      timerId: 0, timerLeft: 0, shortAuto: false, onAnswered: null
    };

    card.stopTimer = function () { if (card.timerId) { clearInterval(card.timerId); card.timerId = 0; } };

    if (els.fbSpeak) {
      els.fbSpeak.addEventListener('click', function () {
        if (card.item) toggleSpeak(feedbackSpeechText(card.item), els.fbSpeak);
      });
    }

    card.showFeedback = function (kind, head, opts) {
      var e = els, it = card.item;
      e.feedback.className = 'feedback js-feedback ' + kind;
      e.fbHead.textContent = head;
      e.fbAnswer.innerHTML = '';
      e.fbAnswer.classList.add('hidden');
      e.fbExp.textContent = '';
      e.fbPoint.textContent = '';
      e.fbPoint.classList.add('hidden');
      e.fbRef.textContent = '';
      e.fbOfficial.innerHTML = '';
      e.fbOfficial.classList.add('hidden');
      if (opts) {
        if (opts.answerHtml != null) { e.fbAnswer.innerHTML = opts.answerHtml; e.fbAnswer.classList.remove('hidden'); }
        if (opts.answerText != null) { e.fbAnswer.textContent = opts.answerText; e.fbAnswer.classList.remove('hidden'); }
        if (opts.exp) e.fbExp.textContent = opts.exp;
        if (opts.point) { e.fbPoint.textContent = '🎯 출제 포인트 · ' + opts.point; e.fbPoint.classList.remove('hidden'); }
        if (opts.ref) e.fbRef.textContent = '근거 · ' + opts.ref;
      }
      if (it && it.isWritten) {
        e.fbOfficial.innerHTML = '체육지도자 필기 핵심 개념 · 자체 제작 4지선다 · <a href="' + OFFICIAL_URL + '" target="_blank" rel="noopener noreferrer">공식 기출 다운로드 (sqms.kspo.or.kr)</a>';
        e.fbOfficial.classList.remove('hidden');
      } else if (it && it.isParkMC) {
        e.fbOfficial.textContent = '대한파크골프협회 공식 규정·지침 기반 · 자체 제작 4지선다';
        e.fbOfficial.classList.remove('hidden');
      } else if (it && it.isNat) {
        e.fbOfficial.innerHTML = '자체 핵심 연습 · 저작권 준수 · <a href="' + OFFICIAL_URL + '" target="_blank" rel="noopener noreferrer">공식 기출 확인 (sqms.kspo.or.kr)</a>';
        e.fbOfficial.classList.remove('hidden');
      }
      if (e.fbSpeak) {
        e.fbSpeak.classList.toggle('hidden', !it);
        if (it) {
          var idle = it.type === 'oral' ? '🔊 모범 답안 듣기' : '🔊 해설 듣기';
          e.fbSpeak.setAttribute('data-idle', idle);
          if (!(SPEAKING && SPEAK_OWNER === e.fbSpeak)) { e.fbSpeak.classList.remove('speaking'); e.fbSpeak.textContent = idle; }
        }
      }
      // 해설이 화면 아래에 가려지지 않게 부드럽게 올려 보여 줌
      try { if (typeof e.feedback.scrollIntoView === 'function') e.feedback.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } catch (err) {}
    };

    card.load = function (item, opts) {
      card.stopTimer();
      stopSpeak();
      if (els.fbSpeak) {
        els.fbSpeak.classList.add('hidden');
        els.fbSpeak.classList.remove('speaking');
        els.fbSpeak.setAttribute('data-idle', '🔊 해설 듣기');
        els.fbSpeak.textContent = '🔊 해설 듣기';
      }
      card.item = item;
      card.opts = opts || {};
      card.answered = false;
      card.pendingGrade = null;
      card.oralShown = false;
      card.shortAuto = false;
      var e = els, t = item.type;

      e.typeBadge.className = 'badge js-type-badge type-' + t;
      e.typeBadge.textContent = TYPE_LABEL[t] || t;
      e.catBadge.textContent = item.cat || '';
      var hasBadge = !!(item.isNat || item.isWritten || item.isParkMC);
      e.srcBadge.classList.toggle('hidden', !hasBadge);
      e.srcBadge.textContent = item.isWritten ? '필기 핵심 4지선다 · 자체 제작'
        : (item.isParkMC ? '파크골프 4지선다 · 자체 제작' : '자체 핵심 연습 · 저작권 준수');
      if (e.priBadge) {
        if (item.priority && PRIORITY_LABEL[item.priority]) {
          e.priBadge.className = 'badge pri pri-' + item.priority + ' js-pri-badge';
          e.priBadge.textContent = PRIORITY_LABEL[item.priority];
          e.priBadge.setAttribute('title', '핵심 빈출 유형 · ' + PRIORITY_LABEL[item.priority]);
        } else {
          e.priBadge.className = 'badge pri js-pri-badge hidden';
          e.priBadge.textContent = '';
          e.priBadge.removeAttribute('title');
        }
      }
      e.numBadge.textContent = card.opts.numText || '';
      e.qText.textContent = item.q;

      e.oxArea.classList.toggle('hidden', t !== 'ox');
      e.shortArea.classList.toggle('hidden', t !== 'short');
      e.mcArea.classList.toggle('hidden', t !== 'mc');
      e.oralArea.classList.toggle('hidden', t !== 'oral');
      if (e.mcChoices) {
        e.mcChoices.innerHTML = '';
        if (t === 'mc') {
          (item.choices || []).forEach(function (c, i) {
            var b = document.createElement('button');
            b.type = 'button';
            b.className = 'mcBtn js-mc-btn';
            b.setAttribute('data-idx', String(i));
            var num = document.createElement('span'); num.className = 'mcNum'; num.textContent = MC_LETTERS[i] || String(i + 1);
            var tx = document.createElement('span'); tx.className = 'mcText'; tx.textContent = c;
            b.appendChild(num); b.appendChild(tx);
            b.addEventListener('click', function () { card.answerMC(i); });
            e.mcChoices.appendChild(b);
          });
        }
      }

      [e.oxO, e.oxX].forEach(function (b) { b.classList.remove('ok', 'bad', 'dim'); b.disabled = false; });

      e.shortInput.value = '';
      e.shortInput.disabled = false;
      e.shortCheck.classList.remove('hidden');
      e.shortCheck.disabled = false;
      e.shortCheck.textContent = '정답 확인';
      e.shortHint.className = 'autoHint js-short-hint hidden';
      e.shortHint.textContent = '';

      e.oralTimer.classList.remove('hidden');
      e.oralTimer.disabled = false;
      e.oralTimer.textContent = '⏱ 생각 시간 30초';
      e.oralTimerTxt.textContent = '';
      if (e.oralStep) e.oralStep.classList.remove('hidden');
      e.showOral.classList.remove('hidden');
      e.showOral.disabled = false;
      e.showOral.textContent = '모범 답안 · 핵심 키워드 보기';

      e.feedback.className = 'feedback js-feedback hidden';
      e.fbHead.textContent = '';
      e.fbAnswer.innerHTML = '';
      e.fbAnswer.classList.add('hidden');
      e.fbExp.textContent = '';
      e.fbPoint.textContent = '';
      e.fbPoint.classList.add('hidden');
      e.fbRef.textContent = '';
      e.fbOfficial.innerHTML = '';
      e.fbOfficial.classList.add('hidden');

      e.selfGrade.classList.add('hidden');
      e.gradeGood.textContent = '알았음';
      e.gradeAgain.textContent = '헷갈림';
    };

    function finishAnswer(correct) {
      card.answered = true;
      e_selfGradeHide();
      if (typeof card.opts.onAnswered === 'function') card.opts.onAnswered(correct, card.item);
    }
    function e_selfGradeHide() { els.selfGrade.classList.add('hidden'); }

    card.answerOX = function (guess) {
      if (card.answered || card.pendingGrade) return;
      var it = card.item;
      if (!it || it.type !== 'ox') return;
      var correct = (guess === !!it.a);
      els.oxO.disabled = true; els.oxX.disabled = true;
      (guess ? els.oxO : els.oxX).classList.add(correct ? 'ok' : 'bad');
      (guess ? els.oxX : els.oxO).classList.add('dim');
      var head = correct ? ('⭕ 정답! 정답은 ' + (it.a ? 'O' : 'X') + '예요') : ('❌ 아쉬워요 · 정답은 ' + (it.a ? 'O' : 'X') + '예요');
      card.showFeedback(correct ? 'ok' : 'bad', head, { exp: it.exp, ref: it.ref });
      finishAnswer(correct);
    };

    card.answerMC = function (guess) {
      if (card.answered || card.pendingGrade) return;
      var it = card.item;
      if (!it || it.type !== 'mc') return;
      var correct = (guess === it.ans);
      var btns = els.mcChoices ? els.mcChoices.querySelectorAll('.mcBtn') : [];
      Array.prototype.forEach.call(btns, function (b, i) {
        b.disabled = true;
        b.classList.remove('ok', 'bad', 'dim');
        if (i === it.ans) b.classList.add('ok');
        else if (i === guess) b.classList.add('bad');
        else b.classList.add('dim');
      });
      var letter = MC_LETTERS[it.ans] || String(it.ans + 1);
      var head = correct ? ('⭕ 정답! 정답은 ' + letter + '번이에요') : ('❌ 아쉬워요 · 정답은 ' + letter + '번이에요');
      card.showFeedback(correct ? 'ok' : 'bad', head, {
        answerText: '정답: ' + letter + ' ' + it.choices[it.ans],
        exp: it.exp, ref: it.ref
      });
      finishAnswer(correct);
    };

    card.checkShort = function () {
      if (card.answered || card.pendingGrade) return;
      var it = card.item;
      if (!it || it.type !== 'short') return;
      var raw = els.shortInput.value.trim();
      if (!raw) { toast('정답을 입력해 주세요'); try { els.shortInput.focus(); } catch (e) {} return; }
      var matched = (it.accept || []).some(function (a) { return normAns(a) === normAns(raw); }) || normAns(it.answer) === normAns(raw);
      card.shortAuto = matched;
      card.pendingGrade = 'short';
      els.shortInput.disabled = true;
      els.shortCheck.disabled = true;
      els.shortCheck.classList.add('hidden');
      els.shortHint.className = 'autoHint js-short-hint ' + (matched ? 'hit' : 'miss');
      els.shortHint.textContent = matched
        ? '🎯 입력한 답이 정답과 일치해요! 해설을 확인하고 "알았음"을 눌러 주세요.'
        : '입력한 답이 정답과 달라요. 아래 정답을 확인하고 스스로 채점해 주세요.';
      card.showFeedback(matched ? 'ok' : 'info', matched ? '🎯 정답이에요!' : '정답을 확인해 보세요',
        { answerText: '정답: ' + it.answer, exp: it.exp, ref: it.ref });
      els.gradeGood.textContent = '알았음';
      els.gradeAgain.textContent = '헷갈림';
      els.selfGrade.classList.remove('hidden');
    };

    card.toggleOral = function () {
      if (card.answered) return;
      var it = card.item;
      if (!it || it.type !== 'oral') return;
      if (!card.oralShown) {
        card.oralShown = true;
        card.pendingGrade = 'oral';
        card.stopTimer();
        els.oralTimer.disabled = true;
        els.oralTimer.textContent = '⏱ 생각 시간 30초';
        els.oralTimerTxt.textContent = '';
        els.showOral.textContent = '모범 답안 숨기기';
        card.showFeedback('info', '💬 모범 답안과 비교해 보세요', {
          answerHtml: '<span class="fbLabel">모범 답안 · 핵심 키워드</span>' + fmtHtml(it.a),
          exp: '',
          point: it.point,
          ref: it.ref
        });
        els.gradeGood.textContent = '합격 감!';
        els.gradeAgain.textContent = '다시 연습';
        els.selfGrade.classList.remove('hidden');
      } else {
        card.oralShown = false;
        card.pendingGrade = null;
        els.showOral.textContent = '모범 답안 · 핵심 키워드 보기';
        els.feedback.className = 'feedback js-feedback hidden';
        els.selfGrade.classList.add('hidden');
      }
    };

    card.grade = function (good) {
      if (!card.pendingGrade || card.answered) return;
      var mode = card.pendingGrade;
      card.pendingGrade = null;
      card.stopTimer();
      els.oralTimer.disabled = true;
      var head;
      if (mode === 'short') {
        if (good) head = card.shortAuto ? '🎯 정답이에요! 알았음 ✓' : '알았음 ✓ — 정답을 확인했어요';
        else head = '헷갈림 · 오답 노트에 담았어요';
      } else {
        head = good ? '합격 감! ✓ — 면접 답변으로 좋아요' : '다시 연습 · 오답 노트에 담았어요';
      }
      els.feedback.classList.remove('info');
      els.feedback.classList.add(good ? 'ok' : 'bad');
      els.fbHead.textContent = head;
      finishAnswer(good);
    };

    card.startOralTimer = function () {
      if (card.timerId) {
        card.stopTimer();
        els.oralTimer.textContent = '⏱ 생각 시간 30초';
        els.oralTimerTxt.textContent = '타이머를 멈췄어요';
        return;
      }
      if (card.answered || card.oralShown) return;
      card.timerLeft = 30;
      els.oralTimer.textContent = '⏹ 타이머 멈추기';
      els.oralTimerTxt.textContent = '30초';
      els.oralTimerTxt.classList.remove('hidden');
      card.timerId = setInterval(function () {
        card.timerLeft -= 1;
        if (card.timerLeft <= 0) {
          card.stopTimer();
          els.oralTimer.textContent = '⏱ 생각 시간 30초';
          els.oralTimerTxt.textContent = '⏰ 시간 종료! 이제 답해 보세요';
          return;
        }
        els.oralTimerTxt.textContent = card.timerLeft + '초';
      }, 1000);
    };

    // 이벤트 바인딩
    els.oxO.addEventListener('click', function () { card.answerOX(true); });
    els.oxX.addEventListener('click', function () { card.answerOX(false); });
    els.shortCheck.addEventListener('click', card.checkShort);
    els.shortInput.addEventListener('keydown', function (ev) { if (ev.key === 'Enter') { ev.preventDefault(); card.checkShort(); } });
    els.showOral.addEventListener('click', card.toggleOral);
    els.oralTimer.addEventListener('click', card.startOralTimer);
    els.gradeGood.addEventListener('click', function () { card.grade(true); });
    els.gradeAgain.addEventListener('click', function () { card.grade(false); });

    return card;
  }

  var lockCard = null;
  var practiceCard = null;

  /* ------------------------------------------------------------ 화면 1: 잠금 퀴즈 */
  var LOCK = { item: null };

  function renderLock() {
    var d = ensureDaily();
    if (d.pos >= d.ids.length) d.pos = d.ids.length - 1;
    var it = BY_ID[d.ids[d.pos]];
    LOCK.item = it;
    var goal = S.settings.goal;
    var numText = d.pos < goal ? ((d.pos + 1) + ' / ' + goal) : ('+' + (d.pos + 1 - goal) + ' 보너스');
    lockCard.load(it, { numText: numText, onAnswered: handleLockAnswered });
    updateLockHeader();
    updateLockBar();
    updateLockFav();
    updateSpeakBtn();
  }

  function handleLockAnswered(correct, it) {
    var d = ensureDaily();
    if (!d.counted) d.counted = {};
    if (d.counted[d.pos]) { saveState(); return; }
    d.counted[d.pos] = true;
    d.done += 1;
    if (correct) d.correct += 1;
    recordResult(it, correct);
    updateLockHeader();
    updateLockBar();
    updateReviewStats();
    if (d.done === S.settings.goal) toast('🎉 오늘 목표 ' + S.settings.goal + '문제 달성!');
  }

  function updateLockHeader() {
    var d = ensureDaily();
    var goal = S.settings.goal;
    var goalDone = Math.min(d.done, goal);
    $('goalProg').textContent = (d.done >= goal ? (d.done + ' / ' + goal + ' 문제 ✓') : (d.done + ' / ' + goal + ' 문제'));
    $('goalBar').style.width = pct(goalDone, goal) + '%';

    var n = streakNow();
    var today = todayStr();
    $('streakTxt').textContent = '🔥 ' + n + '일째';
    var sub;
    if (n === 0) sub = '오늘 첫 문제로 시작!';
    else if (S.streak.last === today) sub = '최고 ' + (S.streak.best || n) + '일 · 오늘 학습 완료';
    else sub = '최고 ' + (S.streak.best || n) + '일 · 오늘 1문제 풀면 이어져요';
    $('streakSub').textContent = sub;

    var tr = trackById(S.settings.lockTrack);
    var pool = getPool(tr.id);
    $('trackPillText').textContent = '분야 · ' + (tr.id === 'all' ? '전체' : tr.short);
    $('trackInfo').textContent = tr.name + ' · ' + pool.length + '문항' + lockTrackExtra(tr);

    var banner = $('doneBanner');
    if (d.done >= goal) {
      var acc = pct(d.correct, d.done);
      $('doneBannerTxt').textContent = d.done === goal
        ? ('🎉 오늘 목표 달성! ' + d.done + '문제 · 정답률 ' + acc + '%')
        : ('🎉 목표 달성! ' + d.done + '문제 풀이 · 정답률 ' + acc + '% · 보너스 계속!');
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  function updateLockBar() {
    var bar = $('unlockBar'), knob = $('unlockKnob'), txt = $('unlockText'), hint = $('swipeHint');
    var ready = !!(lockCard && lockCard.answered);
    bar.classList.toggle('ready', ready);
    bar.classList.toggle('locked', !ready);
    knob.textContent = ready ? '→' : '🔒';
    txt.textContent = ready ? '밀어서 잠금 해제 · 다음 문제' : '답을 고르면 잠금이 풀려요';
    hint.textContent = ready ? '← 카드를 밀거나 잠금을 풀어 다음 문제로' : '답을 고른 뒤 카드를 왼쪽으로 밀거나 잠금을 풀어요';
    hint.classList.toggle('ready', ready);
  }
  function shakeUnlock() {
    var bar = $('unlockBar');
    bar.classList.remove('shake');
    void bar.offsetWidth;
    bar.classList.add('shake');
    setTimeout(function () { bar.classList.remove('shake'); }, 400);
  }
  function updateLockFav() {
    var b = $('btnFav');
    if (!b || !LOCK.item) return;
    var on = !!S.fav[LOCK.item.id];
    b.classList.toggle('active', on);
    b.textContent = on ? '★ 복습함' : '☆ 복습함';
  }

  function nextLock() {
    if (!lockCard.answered) {
      toast('답을 먼저 골라 주세요. 잠금이 아직 풀리지 않았어요.');
      shakeUnlock();
      return false;
    }
    var d = ensureDaily();
    d.pos += 1;
    if (d.pos >= d.ids.length) extendDaily(d, Math.max(5, Math.min(20, S.settings.goal)));
    saveState();
    renderLock();
    return true;
  }

  function attemptNextBySwipe() {
    if (!lockCard.answered) {
      toast('답을 먼저 골라 주세요. 잠금이 아직 풀리지 않았어요.');
      shakeUnlock();
      return;
    }
    var cardEl = $('qCard');
    cardEl.classList.add('swipe-out');
    setTimeout(function () {
      nextLock();
      cardEl.classList.remove('swipe-out');
      cardEl.classList.add('swipe-back');
      setTimeout(function () { cardEl.classList.remove('swipe-back'); }, 220);
    }, 150);
  }

  /* ------------------------------------------------------------ 읽어주기 (네이티브 Android TTS → Web Speech 폴백) */
  var SPEAKING = false;      // 지금 읽는 중인지 (버튼 상태)
  var SPEAK_OWNER = null;    // 읽기를 시작한 버튼
  var SPEAK_MODE = '';       // 'native' | 'web'
  var SPEAK_TOKEN = 0;       // 늦게 끝나는 이전 요청 무시용

  // 읽어주기용 텍스트 정리: HTML 제거 · 기호를 말로 · 이모지 제거
  function cleanTtsText(raw) {
    var s = String(raw == null ? '' : raw);
    s = s.replace(/<br\s*\/?>/gi, ' ');
    s = s.replace(/<\/(p|div|li|h[1-6])>/gi, ' ');
    s = s.replace(/<[^>]*>/g, '');
    s = s.replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&#39;/gi, "'");
    s = s.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}\u{20E3}\u{2B00}-\u{2BFF}]/gu, ' ');
    s = s.replace(/(^|[^A-Za-z])(?:O|○)\s*\/\s*X(?=[^A-Za-z]|$)/g, '$1오 엑스 ');
    s = s.replace(/(^|[^A-Za-z])OX(?=[^A-Za-z]|$)/g, '$1오 엑스 ');
    s = s.replace(/○/g, '오');
    s = s.replace(/(^|[^A-Za-z])O(?=[^A-Za-z]|$)/g, '$1오');
    s = s.replace(/(^|[^A-Za-z])X(?=[^A-Za-z]|$)/g, '$1엑스');
    s = s.replace(/[①②③④⑤⑥⑦⑧⑨⑩]/g, function (c) { return ' ' + ('①②③④⑤⑥⑦⑧⑨⑩'.indexOf(c) + 1) + '번 '; });
    s = s.replace(/→/g, ', ');
    s = s.replace(/·/g, ', ');
    s = s.replace(/×/g, ' 곱하기 ');
    s = s.replace(/±/g, ' 플러스마이너스 ');
    s = s.replace(/㎡/g, ' 제곱미터 ');
    s = s.replace(/°\s*C/g, ' 도씨 ');
    s = s.replace(/℃/g, ' 도씨 ');
    s = s.replace(/°/g, '도');
    s = s.replace(/∅/g, ' 지름 ');
    s = s.replace(/~/g, '에서 ');
    s = s.replace(/_{2,}/g, ' 빈칸 ');
    s = s.replace(/_/g, ' ');
    s = s.replace(/\s*,\s*(?=,)/g, '');
    s = s.replace(/\s+/g, ' ');
    s = s.replace(/\(\s+/g, '(');
    s = s.replace(/\s+([,.!?)\]])/g, '$1');
    s = s.replace(/^[, .\s]+/, '');
    return s.trim();
  }

  function speakBtnIdleLabel(btn) {
    if (btn === $('btnSpeak')) return '🔊 읽어주기';
    return btn.getAttribute('data-idle') || '🔊 읽기';
  }
  function paintSpeakBtn(btn, on) {
    if (!btn) return;
    btn.classList.toggle('speaking', !!on);
    if (btn === $('btnSpeak')) {
      btn.textContent = on ? '⏹ 읽기 멈춤' : '🔊 읽어주기';
    } else {
      btn.textContent = on ? '⏹ 멈춤' : speakBtnIdleLabel(btn);
    }
  }
  function updateSpeakBtn() {
    var b = $('btnSpeak');
    if (!b) return;
    var on = SPEAKING && SPEAK_OWNER === b;
    b.classList.toggle('speaking', on);
    b.textContent = on ? '⏹ 읽기 멈춤' : '🔊 읽어주기';
  }
  function finishSpeak(token) {
    if (token !== SPEAK_TOKEN) return;
    var owner = SPEAK_OWNER;
    SPEAKING = false; SPEAK_MODE = ''; SPEAK_OWNER = null;
    paintSpeakBtn(owner, false);
    updateSpeakBtn();
  }
  function stopSpeak() {
    SPEAK_TOKEN += 1;
    var owner = SPEAK_OWNER, mode = SPEAK_MODE;
    SPEAKING = false; SPEAK_MODE = ''; SPEAK_OWNER = null;
    paintSpeakBtn(owner, false);
    updateSpeakBtn();
    if (mode === 'native') {
      var T = capPlugin('TextToSpeech');
      if (T && typeof T.stop === 'function') {
        try { var p = T.stop(); if (p && typeof p.catch === 'function') p.catch(function () {}); } catch (e) {}
      }
    } else if (mode === 'web') {
      try { if (window.speechSynthesis && window.speechSynthesis.cancel) window.speechSynthesis.cancel(); } catch (e) {}
    }
  }
  function markSpeaking(btn, mode) {
    SPEAK_MODE = mode; SPEAK_OWNER = btn; SPEAKING = true;
    paintSpeakBtn(btn, true); updateSpeakBtn();
  }
  function speakText(raw, btn) {
    var text = cleanTtsText(raw);
    if (!text) { toast('읽어줄 내용이 없어요.'); return false; }
    stopSpeak();
    // ① Capacitor 안드로이드 네이티브 TTS (실기기)
    var T = capPlugin('TextToSpeech');
    if (T && typeof T.speak === 'function') return startNativeSpeak(T, text, btn);
    // ② 브라우저 Web Speech 폴백
    if (typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined') return startWebSpeak(text, btn);
    // ③ 둘 다 없을 때만 안내
    toast('이 기기에서는 읽어주기를 지원하지 않아요.');
    return false;
  }
  function toggleSpeak(raw, btn) {
    if (SPEAKING && SPEAK_OWNER === btn) { stopSpeak(); return; }
    speakText(raw, btn);
  }
  function startNativeSpeak(T, text, btn) {
    var token = ++SPEAK_TOKEN;
    markSpeaking(btn, 'native');
    var opts = { text: text, lang: 'ko-KR', rate: 0.95, pitch: 1.0, volume: 1.0, category: 'ambient' };
    var ret;
    try { ret = T.speak(opts); }
    catch (e) { nativeSpeakFailed(token, e, text, btn); return false; }
    if (ret && typeof ret.then === 'function') {
      ret.then(function () { finishSpeak(token); }, function (err) { nativeSpeakFailed(token, err, text, btn); });
    }
    return true;
  }
  var TTS_RETRIED = false;
  function nativeSpeakFailed(token, err, text, btn) {
    if (token !== SPEAK_TOKEN) return;
    SPEAKING = false; SPEAK_MODE = ''; SPEAK_OWNER = null;
    paintSpeakBtn(btn, false); updateSpeakBtn();
    var msg = String((err && (err.message || err)) || '');
    // 엔진 초기화 전(앱 실행 직후)이면 잠깐 뒤 한 번만 자동 재시도
    if (!TTS_RETRIED && /not yet initialized|not available/i.test(msg)) {
      TTS_RETRIED = true;
      setTimeout(function () {
        TTS_RETRIED = false;
        var T = capPlugin('TextToSpeech');
        if (T && typeof T.speak === 'function' && !SPEAKING) startNativeSpeak(T, text, btn);
      }, 600);
      return;
    }
    TTS_RETRIED = false;
    // 웹 브라우저라면 Web Speech로 한 번 더 시도
    if (typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined') {
      startWebSpeak(text, btn);
      return;
    }
    if (/language|not supported/i.test(msg)) toast('기기의 한국어 읽어주기 음성이 준비되지 않았어요. 설정 > 텍스트 음성 변환에서 한국어를 설치해 주세요.');
    else if (/not yet initialized|not available/i.test(msg)) toast('기기의 읽어주기 엔진을 준비하고 있어요. 잠시 후 다시 눌러 주세요.');
    else toast('읽어주기를 시작하지 못했어요.');
  }
  function startWebSpeak(text, btn) {
    var token = ++SPEAK_TOKEN;
    try {
      try { window.speechSynthesis.cancel(); } catch (e) {}
      var u = new window.SpeechSynthesisUtterance(text);
      u.lang = 'ko-KR'; u.rate = 0.95; u.pitch = 1.0;
      var voices = (window.speechSynthesis.getVoices && window.speechSynthesis.getVoices()) || [];
      for (var i = 0; i < voices.length; i++) { if (/^ko/i.test(voices[i].lang || '')) { u.voice = voices[i]; break; } }
      u.onend = function () { finishSpeak(token); };
      u.onerror = function () { finishSpeak(token); };
      markSpeaking(btn, 'web');
      window.speechSynthesis.speak(u);
      return true;
    } catch (e) {
      finishSpeak(token);
      toast('읽어주기를 시작하지 못했어요.');
      return false;
    }
  }
  function questionSpeechText(it) { return it ? cleanTtsText(it.q) : ''; }
  function feedbackSpeechText(it) {
    if (!it) return '';
    var parts = [it.q];
    if (it.type === 'ox') parts.push('정답은 ' + (it.a ? '오' : '엑스') + '예요.');
    else if (it.type === 'short') parts.push('정답은 ' + (it.answer || '') + '예요.');
    else if (it.type === 'mc') parts.push('정답은 ' + (MC_LETTERS[it.ans] || '') + ' ' + ((it.choices && it.choices[it.ans]) || '') + '예요.');
    else parts.push('모범 답안.');
    if (it.type === 'oral' && it.a) parts.push(it.a);
    if (it.exp) parts.push(it.exp);
    if (it.point) parts.push('출제 포인트. ' + it.point);
    if (it.ref) parts.push('근거. ' + it.ref);
    return cleanTtsText(parts.join(' '));
  }
  function speakItem(it) {
    if (!it) return false;
    return speakText(questionSpeechText(it), $('btnSpeak'));
  }

  function toggleFav(id) {
    if (!BY_ID[id]) return;
    if (S.fav[id]) { delete S.fav[id]; toast('복습함에서 뺐어요'); }
    else { S.fav[id] = true; toast('⭐ 복습함에 담았어요'); }
    saveState();
    updateLockFav();
    updatePracticeFav();
    updateReviewStats();
    if ($('scrReview').classList.contains('active')) renderBankList();
    if ($('scrReview').classList.contains('active')) renderReviewHeaderBits();
    if ($('scrWritten').classList.contains('active')) { renderWrittenHeader(); renderWrittenList(); }
  }

  /* ------------------------------------------------------------ 화면 2: 복습 · 문제은행 */
  var R = { type: 'all', track: 'all', mode: 'all', kw: '', coreOnly: false, limit: 20, expanded: {} };
  var CURRENT_LIST = [];

  function getFiltered() {
    var f = { type: R.type, track: R.track, mode: R.mode, kw: R.kw, coreOnly: R.coreOnly };
    return ITEMS.filter(function (it) { return (it.isPark || it.isParkMC) && passes(it, f); });
  }

  function priorityBadgeHtml(it) {
    if (!it || !it.priority || !PRIORITY_LABEL[it.priority]) return '';
    return '<span class="badge pri pri-' + it.priority + '" title="핵심 빈출 유형 · ' + PRIORITY_LABEL[it.priority] + '" aria-label="핵심 빈출 유형 ' + PRIORITY_LABEL[it.priority] + '">' + PRIORITY_LABEL[it.priority] + '</span>';
  }
  function syncCoreChips(rowId, coreOnly) {
    var row = $(rowId);
    if (!row) return;
    Array.prototype.forEach.call(row.querySelectorAll('button[data-core]'), function (b) {
      b.classList.toggle('active', (b.dataset.core === 'core') === !!coreOnly);
    });
  }

  function statusHtml(it) {
    var h = S.hist[it.id], s = '';
    if (S.wrong[it.id]) s += '<span class="stNo">✗ 오답</span> ';
    else if (h) s += '<span class="stOk">✓ 맞힘</span> ';
    else s += '<span>· 새 문제</span> ';
    if (S.fav[it.id]) s += '<span class="stFav">★</span>';
    return s.trim();
  }
  function choicesHtml(it, markAns) {
    var html = '';
    (it.choices || []).forEach(function (c, i) {
      html += '<div class="bChoice' + (markAns && i === it.ans ? ' ok' : '') + '"><b>' + (MC_LETTERS[i] || (i + 1)) + '</b>' + esc(c) + '</div>';
    });
    return html;
  }
  function answerDetailHtml(it) {
    var html = '';
    if (it.type === 'ox') {
      html += '<div class="bdAns">정답: ' + (it.a ? 'O (맞음)' : 'X (틀림)') + '</div>';
      html += '<div class="bdExp">' + esc(it.exp || '') + '</div>';
    } else if (it.type === 'short') {
      html += '<div class="bdAns">정답: ' + esc(it.answer || '') + '</div>';
      html += '<div class="bdExp">' + esc(it.exp || '') + '</div>';
    } else if (it.type === 'mc') {
      var letter = MC_LETTERS[it.ans] || String(it.ans + 1);
      html += '<div class="bdAns">정답: ' + letter + ' ' + esc((it.choices || [])[it.ans] || '') + '</div>';
      html += '<div class="bChoices">' + choicesHtml(it, true) + '</div>';
      html += '<div class="bdExp">' + esc(it.exp || '') + '</div>';
    } else {
      html += '<div class="bdAns"><span class="fbLabel">모범 답안 · 핵심 키워드</span>' + fmtHtml(it.a || '') + '</div>';
      html += '<div class="bdExp">🎯 출제 포인트 · ' + esc(it.point || '') + '</div>';
    }
    html += '<div class="bdRef">근거 · ' + esc(it.ref || '') + '</div>';
    if (it.isWritten) html += '<div class="bdRef">체육지도자 필기 핵심 개념 · 자체 제작 4지선다 · <a href="' + OFFICIAL_URL + '" target="_blank" rel="noopener noreferrer" style="color:var(--gold)">공식 기출 다운로드 (sqms.kspo.or.kr)</a></div>';
    if (it.isParkMC) html += '<div class="bdRef">대한파크골프협회 공식 규정·지침 기반 · 자체 제작 4지선다</div>';
    if (it.isNat) html += '<div class="bdRef">자체 핵심 연습 · 저작권 준수 · <a href="' + OFFICIAL_URL + '" target="_blank" rel="noopener noreferrer" style="color:var(--gold)">공식 기출 확인 (sqms.kspo.or.kr)</a></div>';
    html += '<div class="bdActions"><button class="miniBtn" type="button" data-act="speak-detail" data-id="' + it.id + '" data-idle="🔊 문제·해설 듣기">🔊 문제·해설 듣기</button></div>';
    return html;
  }

  function renderReviewHeaderBits() {
    // 개수 배지·통계·연습 버튼 갱신
    $('cntOx').textContent = ITEM_COUNTS.parkOx;
    $('cntShort').textContent = ITEM_COUNTS.parkShort;
    $('cntOral').textContent = ITEM_COUNTS.parkOral;
    if ($('cntMc')) $('cntMc').textContent = ITEM_COUNTS.parkMc;
    if ($('cntPark')) $('cntPark').textContent = ITEM_COUNTS.parkTotal;
    $('cntBasic').textContent = getPool('basic').length;
    $('cntAdv').textContent = getPool('adv').length;
    $('cntCoach').textContent = getPool('coach').length;
    $('cntJudge').textContent = getPool('judge').length;
    $('cntOralTrack').textContent = getPool('oral').length;
    $('cntWrong').textContent = Object.keys(S.wrong).length;
    $('cntFav').textContent = Object.keys(S.fav).length;

    var c = 0, w = 0;
    Object.keys(S.hist).forEach(function (id) { c += S.hist[id].c || 0; w += S.hist[id].w || 0; });
    var attempts = c + w;
    var acc = pct(c, attempts);
    var doneCount = Object.keys(S.hist).length;
    var doneRate = doneCount ? Math.max(0.1, Math.round((doneCount / ITEM_COUNTS.total) * 1000) / 10) : 0;
    $('stAcc').textContent = acc + '%';
    $('stAccBar').style.width = acc + '%';
    $('stDone').textContent = doneRate + '%';
    $('stDoneBar').style.width = Math.min(100, doneRate) + '%';
    $('stNumbers').textContent = attempts + '문제 풀이 · ' + doneCount + ' / ' + ITEM_COUNTS.total + ' 완료';

    var wn = Object.keys(S.wrong).length, fn = Object.keys(S.fav).length;
    $('btnStartWrongPractice').textContent = '▶ 오답 노트 다시 풀기 (' + wn + ')';
    $('btnStartFavPractice').textContent = '▶ 즐겨찾기 복습 (' + fn + ')';
    $('taBest').textContent = '최고 ' + (S.bestTA.score || 0) + '점';
    $('bankCount').textContent = '파크골프 1,114문항 (4지선다 300) · 파크구술 235';
    syncCoreChips('parkCoreChips', R.coreOnly);
  }

  function updateReviewStats() {
    if ($('stAcc')) renderReviewHeaderBits();
    if ($('wrStat')) renderWrittenHeader();
  }

  function syncChips() {
    Array.prototype.forEach.call($('typeChips').querySelectorAll('button'), function (b) { b.classList.toggle('active', b.dataset.type === R.type); });
    Array.prototype.forEach.call($('trackChips').querySelectorAll('button'), function (b) { b.classList.toggle('active', b.dataset.track === R.track); });
    Array.prototype.forEach.call($('modeChips').querySelectorAll('button'), function (b) { b.classList.toggle('active', b.dataset.mode === R.mode); });
    syncCoreChips('parkCoreChips', R.coreOnly);
  }

  function renderReview() {
    syncChips();
    renderReviewHeaderBits();
    renderBankList();
  }

  function renderBankList() {
    if (SPEAKING && SPEAK_OWNER && $('bankList') && $('bankList').contains(SPEAK_OWNER)) stopSpeak();
    CURRENT_LIST = getFiltered();
    var list = CURRENT_LIST.slice(0, R.limit);
    var html = '';
    list.forEach(function (it) {
      var open = !!R.expanded[it.id];
      var fav = !!S.fav[it.id];
      html += '<div class="bCard" data-id="' + it.id + '">';
      html += '<div class="bTop">';
      html += '<span class="badge type-' + it.type + '">' + TYPE_LABEL[it.type] + '</span>';
      html += '<span class="badge cat">' + esc(it.cat || '') + '</span>';
      var parkTrShort = shortTrackName(it.tr);
      if (parkTrShort !== it.cat) html += '<span class="badge cat">' + esc(parkTrShort) + '</span>';
      html += priorityBadgeHtml(it);
      html += '<span class="bStatus">' + statusHtml(it) + '</span>';
      html += '</div>';
      html += '<div class="bQ">' + esc(it.q) + '</div>';
      html += '<div class="bActions">';
      html += '<button class="miniBtn" type="button" data-act="expand" data-id="' + it.id + '">' + (open ? '해설 접기 ▴' : '정답 · 해설 보기 ▾') + '</button>';
      html += '<button class="miniBtn" type="button" data-act="speak" data-id="' + it.id + '" data-idle="🔊 읽기">🔊 읽기</button>';
      html += '<button class="miniBtn gold" type="button" data-act="solve" data-id="' + it.id + '">▶ 풀기</button>';
      html += '<button class="miniBtn' + (fav ? ' gold' : '') + '" type="button" data-act="fav" data-id="' + it.id + '">' + (fav ? '★ 복습함' : '☆ 복습함') + '</button>';
      html += '</div>';
      html += '<div class="bDetail' + (open ? '' : ' hidden') + '">' + (open ? answerDetailHtml(it) : '') + '</div>';
      html += '</div>';
    });
    $('bankList').innerHTML = html || '<div class="searchInfo" style="text-align:center;padding:22px 0">조건에 맞는 문제가 없어요. 필터나 검색어를 바꿔 보세요.</div>';

    var info = '검색 결과 ' + CURRENT_LIST.length + '문항 · 유형: ' + (R.type === 'all' ? '전체' : TYPE_LABEL[R.type]) + ' · 분야: ' + trackById(R.track).name;
    if (R.track === 'oral') info += ' (파크구술 전용) · 파크골프 814 중 구술·면접';
    if (R.mode === 'wrong') info += ' · 오답 노트만';
    if (R.mode === 'fav') info += ' · 즐겨찾기만';
    if (R.coreOnly) info += ' · 🔥 핵심 빈출만';
    if (R.kw) info += ' · 검색어 "' + R.kw + '"';
    $('searchInfo').textContent = info;

    var more = $('btnLoadMore');
    if (CURRENT_LIST.length > R.limit) {
      more.classList.remove('hidden');
      more.textContent = '더 보기 (' + Math.min(R.limit, CURRENT_LIST.length) + ' / ' + CURRENT_LIST.length + ')';
    } else {
      more.classList.add('hidden');
    }
  }

  /* ------------------------------------------------------------ 화면 3: 생체 · 노인 · 유소년 필기 (4지선다) */
  var WR = { subject: 'all', kw: '', coreOnly: false, limit: 20, expanded: {} };
  var CURRENT_WR = [];

  function writtenSubjectItems(subject) {
    if (subject === 'practice') return ITEMS.filter(function (it) { return it.isNat; });
    return ITEMS.filter(function (it) {
      if (!it.isWritten) return false;
      return subject === 'all' || it.subject === subject;
    });
  }
  function getWrittenFiltered() {
    var arr = writtenSubjectItems(WR.subject);
    if (WR.coreOnly) arr = arr.filter(function (it) { return it.priority === 'core'; });
    if (WR.kw) arr = arr.filter(function (it) { return it._search.indexOf(WR.kw) >= 0; });
    return arr;
  }
  function writtenSubjectLabel(subject) {
    if (subject === 'all') return '전체 9과목';
    if (subject === 'practice') return '국가자격 구술·실기 연습';
    return subject;
  }
  function renderWrittenHeader() {
    Array.prototype.forEach.call($('subjectChips').querySelectorAll('button'), function (b) {
      var ds = b.dataset.subject;
      var n = ds === 'all' ? ITEM_COUNTS.written : ds === 'practice' ? ITEM_COUNTS.practice : ITEMS.filter(function (it) { return it.isWritten && it.subject === ds; }).length;
      var sp = b.querySelector('.chipN');
      if (sp) sp.textContent = n;
      b.classList.toggle('active', ds === WR.subject);
    });
    $('wrCount').textContent = '9과목 × 100 = ' + ITEM_COUNTS.written + '문항';
    var done = 0, c = 0, w = 0;
    Object.keys(S.hist).forEach(function (id) {
      var it = BY_ID[id];
      if (!it || !it.isWritten) return;
      done += 1; c += S.hist[id].c || 0; w += S.hist[id].w || 0;
    });
    $('wrStat').textContent = '학습 완료 ' + done + ' / ' + ITEM_COUNTS.written + ' · 정답률 ' + pct(c, c + w) + '% · 4지선다 자체 제작';
    var btn = $('btnWrittenQuiz');
    if (btn) {
      var curN = getWrittenFiltered().length;
      btn.textContent = WR.subject === 'practice' ? ('▶ 구술·실기 연습 풀기 (' + curN + '문항)') : ('▶ 4지선다 풀기 (' + curN + '문항)');
    }
    syncCoreChips('wrCoreChips', WR.coreOnly);
  }
  function renderWritten() {
    renderWrittenHeader();
    renderWrittenList();
  }
  function renderWrittenList() {
    if (SPEAKING && SPEAK_OWNER && $('writtenList') && $('writtenList').contains(SPEAK_OWNER)) stopSpeak();
    CURRENT_WR = getWrittenFiltered();
    var list = CURRENT_WR.slice(0, WR.limit);
    var html = '';
    list.forEach(function (it) {
      var open = !!WR.expanded[it.id];
      var fav = !!S.fav[it.id];
      html += '<div class="bCard" data-id="' + it.id + '">';
      html += '<div class="bTop">';
      html += '<span class="badge type-' + it.type + '">' + TYPE_LABEL[it.type] + '</span>';
      html += '<span class="badge cat">' + esc(it.isWritten ? it.subject : (it.cat || '')) + '</span>';
      if (it.isWritten) html += '<span class="badge cat">' + esc(WR_TRACK_LABEL[it.tr] || '') + '</span>';
      if (it.isNat) {
        html += '<span class="badge cat">' + esc(shortTrackName(it.tr)) + '</span>';
        html += '<span class="badge src">자체 핵심 연습 · 저작권 준수</span>';
      }
      html += priorityBadgeHtml(it);
      html += '<span class="bStatus">' + statusHtml(it) + '</span>';
      html += '</div>';
      html += '<div class="bQ">' + esc(it.q) + '</div>';
      if (it.type === 'mc') html += '<div class="bChoices">' + choicesHtml(it, false) + '</div>';
      html += '<div class="bActions">';
      html += '<button class="miniBtn" type="button" data-act="expand" data-id="' + it.id + '">' + (open ? '해설 접기 ▴' : '정답 · 해설 보기 ▾') + '</button>';
      html += '<button class="miniBtn" type="button" data-act="speak" data-id="' + it.id + '" data-idle="🔊 읽기">🔊 읽기</button>';
      html += '<button class="miniBtn gold" type="button" data-act="solve" data-id="' + it.id + '">▶ 풀기</button>';
      html += '<button class="miniBtn' + (fav ? ' gold' : '') + '" type="button" data-act="fav" data-id="' + it.id + '">' + (fav ? '★ 복습함' : '☆ 복습함') + '</button>';
      html += '</div>';
      html += '<div class="bDetail' + (open ? '' : ' hidden') + '">' + (open ? answerDetailHtml(it) : '') + '</div>';
      html += '</div>';
    });
    $('writtenList').innerHTML = html || '<div class="searchInfo" style="text-align:center;padding:22px 0">조건에 맞는 문제가 없어요. 과목이나 검색어를 바꿔 보세요.</div>';
    var info = '검색 결과 ' + CURRENT_WR.length + '문항 · ' + writtenSubjectLabel(WR.subject);
    if (WR.subject === 'practice') info += ' · 자체 핵심 연습(저작권 준수) · OX·단답·구술';
    else info += ' · 4지선다 ①~④ · 실제 기출 수준 자체 제작';
    if (WR.coreOnly) info += ' · 🔥 핵심 빈출만';
    if (WR.kw) info += ' · 검색어 "' + WR.kw + '"';
    $('wrInfo').textContent = info;
    var more = $('btnWrLoadMore');
    if (CURRENT_WR.length > WR.limit) {
      more.classList.remove('hidden');
      more.textContent = '더 보기 (' + Math.min(WR.limit, CURRENT_WR.length) + ' / ' + CURRENT_WR.length + ')';
    } else {
      more.classList.add('hidden');
    }
  }
  function startWrittenQuiz() {
    var ids = getWrittenFiltered().map(function (it) { return it.id; });
    if (!ids.length) { toast('풀 문제가 없어요. 과목이나 검색어를 바꿔 보세요.'); return; }
    var title = WR.subject === 'practice' ? '국가자격 구술·실기 연습' : (WR.subject === 'all' ? '생체 필기 4지선다' : WR.subject + ' 4지선다');
    openPractice(ids, 0, title);
  }

  /* ------------------------------------------------------------ 연습 플레이어(모달) */
  var PR = { ids: [], pos: 0, right: 0, wrong: 0, title: '' };

  function updatePracticeFav() {
    var b = $('btnPracticeFav');
    if (!b || !practiceCard || !practiceCard.item) return;
    var on = !!S.fav[practiceCard.item.id];
    b.classList.toggle('gold', on);
    b.textContent = on ? '★ 복습함' : '☆ 복습함';
  }

  function openPractice(ids, startIdx, title) {
    if (!ids || !ids.length) { toast('연습할 문제가 없어요.'); return; }
    PR = { ids: ids.slice(), pos: Math.max(0, Math.min(ids.length - 1, startIdx || 0)), right: 0, wrong: 0, title: title || '복습 연습' };
    $('practiceTitle').textContent = PR.title;
    $('practiceSummary').classList.add('hidden');
    $('practiceBody').classList.remove('hidden');
    openOverlay('modalPractice');
    renderPractice();
  }

  function renderPractice() {
    var it = BY_ID[PR.ids[PR.pos]];
    if (!it) { finishPractice(); return; }
    $('practiceProg').textContent = (PR.pos + 1) + ' / ' + PR.ids.length;
    $('btnPracticeNext').disabled = true;
    $('btnPracticeNext').style.opacity = '.45';
    $('btnPracticeNext').textContent = (PR.pos + 1 >= PR.ids.length) ? '결과 보기 →' : '다음 문제 →';
    $('btnPracticeFav').disabled = false;
    $('btnPracticeFav').textContent = S.fav[it.id] ? '★ 복습함' : '☆ 복습함';
    $('btnPracticeFav').classList.toggle('gold', !!S.fav[it.id]);
    practiceCard.load(it, {
      numText: '연습',
      onAnswered: function (good, item) {
        if (good) PR.right += 1; else PR.wrong += 1;
        recordResult(item, good);
        updateReviewStats();
        if ($('btnPracticeNext')) { $('btnPracticeNext').disabled = false; $('btnPracticeNext').style.opacity = '1'; }
        if (S.wrong[item.id]) toast('오답 노트에 담았어요. 다시 보면 좋아요!');
      }
    });
  }

  function nextPractice() {
    if (!practiceCard.answered) {
      toast('답을 확인하고 채점을 마쳐 주세요.');
      return;
    }
    PR.pos += 1;
    if (PR.pos >= PR.ids.length) { finishPractice(); return; }
    renderPractice();
  }

  function finishPractice() {
    $('practiceBody').classList.add('hidden');
    $('practiceSummary').classList.remove('hidden');
    var total = PR.right + PR.wrong;
    $('practiceSummaryTxt').textContent = '복습 완료! ' + total + '문제 중 ' + PR.right + '문제 정답';
    $('practiceSummarySub').textContent = '정답률 ' + pct(PR.right, total || 1) + '% · 틀린 문제는 오답 노트에 저장했어요';
    updateReviewStats();
  }

  /* ------------------------------------------------------------ 60초 OX 타임어택 */
  var TA = { running: false, pool: [], cur: null, score: 0, combo: 0, maxCombo: 0, correct: 0, total: 0, endAt: 0, tickId: 0, nextTimer: 0, lockUntil: 0 };

  function taPool() {
    var arr = ITEMS.filter(function (it) { return it.isPark && it.type === 'ox' && passes(it, { type: 'ox', track: R.track, kw: R.kw }); });
    if (!arr.length) arr = ITEMS.filter(function (it) { return it.isPark && it.type === 'ox'; });
    return arr;
  }
  function clearTATimers() {
    if (TA.tickId) { clearInterval(TA.tickId); TA.tickId = 0; }
    if (TA.nextTimer) { clearTimeout(TA.nextTimer); TA.nextTimer = 0; }
  }
  function updateTABestTexts() {
    $('taBestIn').textContent = '최고 기록 ' + (S.bestTA.score || 0) + '점' + (S.bestTA.combo ? (' · 최고 콤보 ' + S.bestTA.combo) : '');
    $('taBest').textContent = '최고 ' + (S.bestTA.score || 0) + '점';
  }
  function openTimeAttack() {
    clearTATimers();
    TA.running = false;
    TA.pool = taPool();
    var scope = R.track === 'all' ? '전체 분야' : trackById(R.track).name;
    $('taPoolInfo').textContent = '출제 범위: OX ' + TA.pool.length + '문항 · ' + scope + (R.kw ? (' · 검색어 "' + R.kw + '"') : '');
    updateTABestTexts();
    $('taStartPanel').classList.remove('hidden');
    $('taGame').classList.add('hidden');
    $('taResult').classList.add('hidden');
    openOverlay('modalTA');
  }
  function startTA() {
    clearTATimers();
    TA.pool = taPool();
    TA.running = true;
    TA.score = 0; TA.combo = 0; TA.maxCombo = 0; TA.correct = 0; TA.total = 0;
    TA.endAt = Date.now() + 60000;
    TA.lockUntil = 0;
    TA.cur = null;
    $('taStartPanel').classList.add('hidden');
    $('taResult').classList.add('hidden');
    $('taGame').classList.remove('hidden');
    $('taScore').textContent = '0';
    $('taCombo').textContent = '0';
    $('taCorrect').textContent = '0';
    $('taTime').textContent = '60';
    $('taTime').classList.remove('low');
    $('taFeedback').textContent = '';
    taNextQuestion();
    TA.tickId = setInterval(taTick, 100);
  }
  function taTick() {
    if (!TA.running) return;
    var left = TA.endAt - Date.now();
    if (left <= 0) { $('taTime').textContent = '0'; finishTA(); return; }
    var sec = Math.ceil(left / 1000);
    $('taTime').textContent = String(sec);
    $('taTime').classList.toggle('low', sec <= 10);
  }
  function taNextQuestion() {
    if (!TA.running) return;
    if (!TA.pool.length) { finishTA(); return; }
    var it = TA.pool[Math.floor(Math.random() * TA.pool.length)], guard = 0;
    while (TA.cur && TA.pool.length > 1 && it.id === TA.cur.id && guard++ < 12) it = TA.pool[Math.floor(Math.random() * TA.pool.length)];
    TA.cur = it;
    $('taQ').textContent = it.q;
    $('taO').classList.remove('ok', 'bad');
    $('taX').classList.remove('ok', 'bad');
    $('taFeedback').textContent = '';
  }
  function taAnswer(guess) {
    if (!TA.running || !TA.cur) return;
    if (Date.now() < TA.lockUntil) return;
    var it = TA.cur;
    var correct = (guess === !!it.a);
    TA.total += 1;
    if (correct) {
      TA.correct += 1;
      TA.combo += 1;
      if (TA.combo > TA.maxCombo) TA.maxCombo = TA.combo;
      var bonus = Math.min(TA.combo - 1, 10) * 2;
      TA.score += 10 + bonus;
      $('taFeedback').textContent = '⭕ 정답 ' + (it.a ? 'O' : 'X') + '! +' + (10 + bonus) + '점' + (bonus ? (' (콤보 ' + TA.combo + ' 🔥)') : '');
      (guess ? $('taO') : $('taX')).classList.add('ok');
      (guess ? $('taX') : $('taO')).classList.add('bad');
    } else {
      TA.combo = 0;
      $('taFeedback').textContent = '❌ 정답은 ' + (it.a ? 'O' : 'X') + '!';
      (guess ? $('taO') : $('taX')).classList.add('bad');
    }
    $('taScore').textContent = String(TA.score);
    $('taCombo').textContent = String(TA.combo);
    $('taCorrect').textContent = String(TA.correct);
    TA.lockUntil = Date.now() + 300;
    TA.nextTimer = setTimeout(function () { TA.nextTimer = 0; taNextQuestion(); }, 300);
  }
  function finishTA() {
    if (!TA.running) return;
    TA.running = false;
    clearTATimers();
    var isBest = false;
    if (TA.score > (S.bestTA.score || 0)) {
      S.bestTA = { score: TA.score, combo: TA.maxCombo, correct: TA.correct, date: todayStr() };
      isBest = true;
    } else if (TA.score === (S.bestTA.score || 0) && TA.score > 0 && TA.maxCombo > (S.bestTA.combo || 0)) {
      S.bestTA.combo = TA.maxCombo;
    }
    saveState();
    $('taGame').classList.add('hidden');
    $('taResult').classList.remove('hidden');
    $('taResultScore').textContent = TA.score + '점';
    $('taResultTxt').textContent = '정답 ' + TA.correct + ' / ' + TA.total + '문제 · 최고 콤보 ' + TA.maxCombo + '🔥';
    $('taResultBest').textContent = isBest ? '🏆 최고 기록 갱신!' : ('최고 기록 ' + (S.bestTA.score || 0) + '점');
    updateTABestTexts();
  }

  /* ------------------------------------------------------------ 화면 3: 알림 · 설정 */
  function applyTheme() {
    document.documentElement.dataset.theme = S.settings.theme;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', S.settings.theme === 'dark' ? '#04090A' : '#0B3D2E');
  }
  function applyFont() {
    document.documentElement.dataset.font = S.settings.font;
  }
  function setNotifStatus(msg) {
    S.notifStatus = msg;
    saveState();
    if ($('notifStatus')) $('notifStatus').textContent = msg;
  }
  function setBackupStatus(msg) {
    S.backupStatus = msg;
    saveState();
    if ($('backupStatus')) $('backupStatus').textContent = msg;
  }

  function renderSettings() {
    $('settingsTrackName').textContent = trackById(S.settings.lockTrack).name;
    Array.prototype.forEach.call($('goalSeg').querySelectorAll('button'), function (b) { b.classList.toggle('active', Number(b.dataset.goal) === S.settings.goal); });
    for (var i = 0; i < 3; i++) {
      var tg = $('timeToggle' + (i + 1)), inp = $('timeInput' + (i + 1));
      var on = !!S.settings.times[i].on;
      tg.classList.toggle('on', on);
      tg.setAttribute('aria-checked', on ? 'true' : 'false');
      inp.value = S.settings.times[i].time;
    }
    $('btnThemeDark').classList.toggle('active', S.settings.theme === 'dark');
    $('btnThemeLight').classList.toggle('active', S.settings.theme === 'light');
    Array.prototype.forEach.call($('fontSeg').querySelectorAll('button'), function (b) { b.classList.toggle('active', b.dataset.font === S.settings.font); });
    $('notifStatus').textContent = S.notifStatus || '아직 예약된 알림이 없어요.';
    $('backupStatus').textContent = S.backupStatus || '아직 백업 기록이 없어요.';
    applyTheme();
    applyFont();
  }

  function setGoal(goal) {
    if (GOALS.indexOf(goal) < 0 || goal === S.settings.goal) return;
    S.settings.goal = goal;
    var d = ensureDaily();
    resizeDailyForGoal(d, goal);
    saveState();
    renderLock();
    renderSettings();
    toast('🎯 하루 목표를 ' + goal + '문제로 바꿨어요.');
  }

  function setLockTrack(id) {
    if (trackById(id).id !== id) return;
    if (S.settings.lockTrack === id) { closeOverlay('sheetTrack'); return; }
    S.settings.lockTrack = id;
    saveState();
    ensureDaily();
    closeOverlay('sheetTrack');
    renderLock();
    renderSettings();
    toast('🔒 잠금 퀴즈 분야를 "' + trackById(id).name + '"(으)로 바꿨어요.');
  }

  function applyNotifications(showToast) {
    var LN = capPlugin('LocalNotifications');
    var enabled = [];
    S.settings.times.forEach(function (t, i) { if (t.on && /^\d{2}:\d{2}$/.test(t.time)) enabled.push({ idx: i, time: t.time }); });
    if (!LN) {
      setNotifStatus(enabled.length
        ? ('웹에서는 앱 알림 예약이 지원되지 않아요. 설정은 저장됐고, 안드로이드 앱(APK)에서 매일 ' + enabled.map(function (t) { return t.time; }).join(', ') + '에 알림이 울려요.')
        : '알림 시간을 켠 뒤 "알림 예약 적용"을 눌러 주세요. (안드로이드 앱에서 실제 알림이 울려요)');
      if (showToast) toast('웹 미리보기예요. 알림 설정은 저장됐고, 앱(APK)에서 정해진 시간에 울려요.');
      return Promise.resolve(false);
    }
    return Promise.resolve().then(function () {
      return LN.checkPermissions ? LN.checkPermissions() : { display: 'granted' };
    }).then(function (perm) {
      if (perm && perm.display === 'granted') return perm;
      return LN.requestPermissions ? LN.requestPermissions() : perm;
    }).then(function (perm) {
      if (!perm || perm.display !== 'granted') {
        setNotifStatus('알림 권한이 꺼져 있어요. 휴대폰 설정 > 앱 > 파크골프 자격증 잠금퀴즈 > 알림에서 허용해 주세요.');
        return false;
      }
      var cancelIds = [0, 1, 2].map(function (i) { return { id: NOTIF_BASE_ID + i }; });
      return Promise.resolve(LN.cancel ? LN.cancel({ notifications: cancelIds }) : null).catch(function () { return null; }).then(function () {
        if (!enabled.length) { setNotifStatus('예약된 알림이 없어요. 시간을 켜면 매일 알려드려요.'); return true; }
        var create = (LN.createChannel ? LN.createChannel({
          id: 'lockquiz_daily', name: '잠금 퀴즈 알림', description: '매일 정해진 시간에 오늘의 1문제를 알려줘요',
          importance: 4, visibility: 1, lights: true, vibration: true
        }) : null);
        return Promise.resolve(create).catch(function () { return null; }).then(function () {
          var notifs = enabled.map(function (t) {
            var hm = t.time.split(':');
            return {
              id: NOTIF_BASE_ID + t.idx,
              title: '🔒 오늘의 파크골프 잠금 퀴즈',
              body: '탭해서 오늘의 1문제 잠금 해제! 오늘 목표 ' + S.settings.goal + '문제',
              schedule: { on: { hour: Number(hm[0]), minute: Number(hm[1]) }, allowWhileIdle: false },
              channelId: 'lockquiz_daily',
              extra: { tab: 'lock' }
            };
          });
          return LN.schedule({ notifications: notifs }).then(function () {
            setNotifStatus('매일 ' + enabled.map(function (t) { return t.time; }).join(', ') + '에 알림이 울려요. 탭하면 오늘의 1문제가 열려요.');
            if (showToast) toast('⏰ 알림 예약 완료! 매일 ' + enabled.map(function (t) { return t.time; }).join(', ') + '에 울려요.');
            return true;
          });
        });
      });
    }).catch(function (e) {
      setNotifStatus('알림 예약 중 문제가 생겼어요: ' + ((e && e.message) || e));
      return false;
    });
  }

  function initNotifBridge() {
    var LN = capPlugin('LocalNotifications');
    if (!LN) return;
    try {
      if (typeof LN.addListener === 'function') {
        LN.addListener('localNotificationActionPerformed', function () {
          try { switchTab('lock'); renderLock(); } catch (e) {}
          toast('🔒 오늘의 1문제, 잠금을 풀어 주세요!');
        });
      }
    } catch (e) {}
    var anyOn = S.settings.times.some(function (t) { return t.on; });
    if (anyOn) { try { applyNotifications(false); } catch (e) {} }
  }

  /* ------------------------------------------------------------ 백업 · 복원 */
  function backupFileName() {
    var d = new Date();
    return 'parkgolf-lockquiz-backup-' + d.getFullYear() + pad2(d.getMonth() + 1) + pad2(d.getDate()) + '.json';
  }
  function buildBackup() {
    return JSON.stringify({
      app: 'parkgolf-lockquiz',
      appVersion: APP_VERSION,
      schema: 1,
      exportedAt: new Date().toISOString(),
      state: S
    }, null, 2);
  }
  function openCopyDialog(text) {
    $('copyOut').value = text;
    openOverlay('modalCopy');
  }
  function exportBackup() {
    var json = buildBackup(), name = backupFileName();
    var FS = capPlugin('Filesystem'), SH = capPlugin('Share');
    // 1단계: 네이티브 Filesystem(CACHE) + Share
    if (FS && SH && typeof FS.writeFile === 'function' && typeof SH.share === 'function') {
      return Promise.resolve().then(function () {
        return FS.writeFile({ path: name, data: json, directory: 'CACHE', encoding: 'utf8' });
      }).then(function (res) {
        return SH.share({ title: '파크골프 자격증 잠금퀴즈 학습 기록', text: '내 학습 기록 JSON 백업', url: res && res.uri ? res.uri : undefined, dialogTitle: '학습 기록 내보내기' })
          .then(function () { return 'native'; });
      }).then(function (mode) {
        setBackupStatus('앱 파일로 내보냈어요: ' + name);
        toast('⬇ 학습 기록을 내보냈어요');
        return mode;
      }).catch(function () {
        return exportBackupWeb(json, name);
      });
    }
    return exportBackupWeb(json, name);
  }
  function exportBackupWeb(json, name) {
    // 2단계: 브라우저 <a download>
    try {
      if (typeof Blob === 'undefined' || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') throw new Error('no blob url');
      var blob = new Blob([json], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url; a.download = name; a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { try { a.remove(); } catch (e) {} try { URL.revokeObjectURL(url); } catch (e) {} }, 1500);
      setBackupStatus('파일로 내보냈어요: ' + name);
      toast('⬇ 학습 기록을 내보냈어요');
      return Promise.resolve('download');
    } catch (e) {
      // 3단계: 복사창
      openCopyDialog(json);
      setBackupStatus('복사창에 JSON을 준비했어요. 복사해서 보관해 주세요.');
      toast('복사창에 JSON을 준비했어요. 전체 복사를 눌러 주세요.');
      return Promise.resolve('copy');
    }
  }
  function normalizeImported(obj) {
    if (!obj || typeof obj !== 'object') return null;
    if (obj.app && obj.app !== 'parkgolf-lockquiz') return null;
    var st = (obj.state && typeof obj.state === 'object') ? obj.state : obj;
    if (!st.settings && !st.hist && !st.streak && !st.fav && !st.wrong) return null;
    return sanitizeState(st);
  }
  function importBackupText(text) {
    var obj;
    try { obj = JSON.parse(String(text || '')); } catch (e) { toast('❌ JSON을 읽을 수 없어요. 백업 내용을 확인해 주세요.'); return false; }
    var st = normalizeImported(obj);
    if (!st) { toast('❌ 파크골프 잠금퀴즈 백업 파일이 아니에요.'); return false; }
    S = st;
    saveState();
    applyTheme();
    applyFont();
    ensureDaily();
    renderLock();
    renderReview();
    renderWritten();
    renderSettings();
    closeOverlay('modalPaste');
    closeOverlay('modalCopy');
    setBackupStatus('학습 기록을 복원했어요 (' + todayStr() + ')');
    toast('✅ 학습 기록을 복원했어요!');
    return true;
  }
  function copyText(txt, ta) {
    function legacy() {
      try {
        if (!ta) return false;
        ta.focus(); ta.select();
        return !!document.execCommand('copy');
      } catch (e) { return false; }
    }
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
        return navigator.clipboard.writeText(txt).then(function () { return true; }).catch(function () { return legacy(); });
      }
    } catch (e) {}
    return Promise.resolve(legacy());
  }

  /* ------------------------------------------------------------ 탭 · 오버레이 */
  function switchTab(name) {
    var ids = { lock: 'scrLock', review: 'scrReview', written: 'scrWritten', official: 'scrOfficial', settings: 'scrSettings' };
    if (!ids[name]) return;
    stopSpeak();
    Array.prototype.forEach.call(document.querySelectorAll('.screen'), function (s) { s.classList.remove('active'); });
    $(ids[name]).classList.add('active');
    Array.prototype.forEach.call(document.querySelectorAll('.tabBtn'), function (b) { b.classList.toggle('active', b.dataset.tab === name); });
    try { window.scrollTo(0, 0); } catch (e) {}
    if (name === 'lock') renderLock();
    if (name === 'review') renderReview();
    if (name === 'written') renderWritten();
    if (name === 'settings') renderSettings();
  }
  function openOverlay(id) { var el = $(id); if (el) el.classList.remove('hidden'); }
  function closeOverlay(id) { stopSpeak(); var el = $(id); if (el) el.classList.add('hidden'); }

  function renderTrackSheet() {
    var html = '';
    TRACKS.forEach(function (t) {
      var n = getPool(t.id).length;
      var active = S.settings.lockTrack === t.id;
      html += '<button type="button" class="sheetTrackBtn' + (active ? ' active' : '') + '" data-ltrk="' + t.id + '">';
      html += '<span>' + esc(t.name) + '<small>' + esc(t.sub) + '</small></span>';
      html += '<span class="cnt">' + n + '문항' + (active ? ' ✓' : '') + '</span>';
      html += '</button>';
    });
    $('sheetTrackList').innerHTML = html;
  }

  /* ------------------------------------------------------------ 시계 */
  var lastClockDate = '';
  function tickClock() {
    var now = new Date();
    $('clockTime').textContent = pad2(now.getHours()) + ':' + pad2(now.getMinutes());
    var days = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];
    $('clockDate').textContent = (now.getMonth() + 1) + '월 ' + now.getDate() + '일 ' + days[now.getDay()] + ' · ' + trackById(S.settings.lockTrack).short + ' 잠금 퀴즈';
    var t = dateStr(now);
    if (lastClockDate && lastClockDate !== t) {
      ensureDaily();
      renderLock();
      updateReviewStats();
    }
    lastClockDate = t;
  }

  /* ------------------------------------------------------------ 이벤트 바인딩 */
  function bindTabs() {
    Array.prototype.forEach.call(document.querySelectorAll('.tabBtn'), function (b) {
      b.addEventListener('click', function () { switchTab(b.dataset.tab); });
    });
  }

  function bindLock() {
    $('btnTrackSheet').addEventListener('click', function () { renderTrackSheet(); openOverlay('sheetTrack'); });
    $('sheetClose').addEventListener('click', function () { closeOverlay('sheetTrack'); });
    $('sheetTrack').addEventListener('click', function (e) { if (e.target === $('sheetTrack')) closeOverlay('sheetTrack'); });
    $('sheetTrackList').addEventListener('click', function (e) {
      var btn = e.target && e.target.closest ? e.target.closest('[data-ltrk]') : null;
      if (btn) setLockTrack(btn.dataset.ltrk);
    });

    $('btnFav').addEventListener('click', function () { if (LOCK.item) toggleFav(LOCK.item.id); });
    $('btnSpeak').addEventListener('click', function () {
      if (SPEAKING && SPEAK_OWNER === $('btnSpeak')) { stopSpeak(); return; }
      if (LOCK.item) speakText(questionSpeechText(LOCK.item), $('btnSpeak'));
    });
    $('btnGoWrong').addEventListener('click', function () {
      R.mode = 'wrong'; R.type = 'all'; R.track = 'all'; R.kw = ''; R.coreOnly = false; R.limit = 20;
      $('searchInput').value = '';
      switchTab('review');
      if (!Object.keys(S.wrong).length) toast('아직 오답이 없어요. 틀린 문제가 생기면 여기에 모여요.');
    });
    $('btnDoneReview').addEventListener('click', function () { R.mode = 'all'; switchTab('review'); });

    // 잠금 해제 바: 탭 + 밀기(드래그)
    var bar = $('unlockBar'), knob = $('unlockKnob');
    var dragging = false, startX = 0, curDx = 0, maxDx = 0, dragMoved = false, dragJustUnlocked = false;
    bar.addEventListener('pointerdown', function (e) {
      if (!lockCard.answered) return;
      dragging = true; dragMoved = false; startX = e.clientX || 0;
      var w = 0; try { w = bar.getBoundingClientRect().width || 0; } catch (err) {}
      maxDx = Math.max(0, (w || 320) - 66);
      bar.classList.add('dragging');
    });
    window.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      curDx = Math.max(0, Math.min(maxDx, (e.clientX || 0) - startX));
      if (curDx > 8) dragMoved = true;
      knob.style.transform = 'translateX(' + curDx + 'px)';
    });
    window.addEventListener('pointerup', function () {
      if (!dragging) return;
      dragging = false;
      bar.classList.remove('dragging');
      knob.style.transform = '';
      var w = 0; try { w = bar.getBoundingClientRect().width || 0; } catch (err) {}
      var threshold = Math.max(60, (w || 320) * 0.45);
      if (curDx >= threshold) {
        dragJustUnlocked = true;
        curDx = 0;
        setTimeout(function () { dragJustUnlocked = false; }, 450);
        nextLock();
      }
      curDx = 0;
    });
    bar.addEventListener('click', function () {
      if (dragJustUnlocked) { dragJustUnlocked = false; return; }
      if (dragMoved) { dragMoved = false; return; }
      nextLock();
    });
    bar.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); nextLock(); } });
    $('swipeHint').addEventListener('click', function () {
      if (lockCard.answered) nextLock();
    });

    // 카드 스와이프 (왼쪽으로 밀면 다음 문제)
    var cardEl = $('qCard'), tsX = 0, tsY = 0, touching = false;
    cardEl.addEventListener('touchstart', function (e) {
      if (!e.touches || e.touches.length !== 1) return;
      tsX = e.touches[0].clientX; tsY = e.touches[0].clientY; touching = true;
    }, { passive: true });
    cardEl.addEventListener('touchend', function (e) {
      if (!touching) return;
      touching = false;
      var t = e.changedTouches && e.changedTouches[0];
      if (!t) return;
      var dx = t.clientX - tsX, dy = t.clientY - tsY;
      if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        if (dx < 0) attemptNextBySwipe();
        else toast('왼쪽으로 밀면 다음 문제로 넘어가요.');
      }
    }, { passive: true });
  }

  var searchTimer = 0;
  function bindReview() {
    $('searchInput').addEventListener('input', function () {
      var v = $('searchInput').value;
      if (searchTimer) clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        R.kw = String(v || '').trim().toLowerCase();
        R.limit = 20;
        renderReview();
      }, 160);
    });
    $('btnSearchClear').addEventListener('click', function () {
      $('searchInput').value = '';
      R.kw = ''; R.limit = 20;
      renderReview();
    });
    $('typeChips').addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-type]') : null;
      if (!b) return;
      R.type = b.dataset.type; R.limit = 20;
      renderReview();
    });
    $('trackChips').addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-track]') : null;
      if (!b) return;
      R.track = b.dataset.track; R.limit = 20;
      renderReview();
    });
    $('modeChips').addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-mode]') : null;
      if (!b) return;
      R.mode = b.dataset.mode; R.limit = 20;
      renderReview();
    });
    $('parkCoreChips').addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-core]') : null;
      if (!b) return;
      R.coreOnly = b.dataset.core === 'core'; R.limit = 20;
      renderReview();
    });
    $('btnLoadMore').addEventListener('click', function () { R.limit += 20; renderBankList(); });
    $('bankList').addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-act]') : null;
      if (!b) return;
      var id = b.dataset.id, act = b.dataset.act, it = BY_ID[id];
      if (!it) return;
      if (act === 'expand') {
        if (R.expanded[id]) delete R.expanded[id]; else R.expanded[id] = true;
        renderBankList();
      } else if (act === 'speak') {
        toggleSpeak(questionSpeechText(it), b);
      } else if (act === 'speak-detail') {
        toggleSpeak(feedbackSpeechText(it), b);
      } else if (act === 'fav') {
        toggleFav(id);
      } else if (act === 'solve') {
        var idx = 0;
        for (var i = 0; i < CURRENT_LIST.length; i++) { if (CURRENT_LIST[i].id === id) { idx = i; break; } }
        openPractice(CURRENT_LIST.map(function (x) { return x.id; }), idx, '문제은행 연습 · ' + trackById(R.track).short);
      }
    });
    $('btnStartWrongPractice').addEventListener('click', function () {
      var ids = ITEMS.filter(function (it) { return !!S.wrong[it.id]; }).map(function (it) { return it.id; });
      if (!ids.length) { toast('아직 오답이 없어요. 틀린 문제가 생기면 여기에 모여요.'); return; }
      openPractice(ids, 0, '오답 노트 다시 풀기');
    });
    $('btnStartFavPractice').addEventListener('click', function () {
      var ids = ITEMS.filter(function (it) { return !!S.fav[it.id]; }).map(function (it) { return it.id; });
      if (!ids.length) { toast('즐겨찾기(복습함)가 비어 있어요. 문제에서 ☆를 눌러 담아 보세요.'); return; }
      openPractice(ids, 0, '즐겨찾기 복습');
    });
    $('btnTimeAttack').addEventListener('click', openTimeAttack);
    $('btnGoWritten').addEventListener('click', function () { switchTab('written'); });
    $('btnGoOfficial').addEventListener('click', function () { switchTab('official'); });
  }

  var wrSearchTimer = 0;
  function bindWritten() {
    $('wrSearchInput').addEventListener('input', function () {
      var v = $('wrSearchInput').value;
      if (wrSearchTimer) clearTimeout(wrSearchTimer);
      wrSearchTimer = setTimeout(function () {
        WR.kw = String(v || '').trim().toLowerCase();
        WR.limit = 20;
        renderWritten();
      }, 160);
    });
    $('wrSearchClear').addEventListener('click', function () {
      $('wrSearchInput').value = '';
      WR.kw = ''; WR.limit = 20;
      renderWritten();
    });
    $('subjectChips').addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-subject]') : null;
      if (!b) return;
      WR.subject = b.dataset.subject; WR.limit = 20;
      renderWritten();
    });
    $('wrCoreChips').addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-core]') : null;
      if (!b) return;
      WR.coreOnly = b.dataset.core === 'core'; WR.limit = 20;
      renderWritten();
    });
    $('btnWrittenQuiz').addEventListener('click', startWrittenQuiz);
    $('btnWrLoadMore').addEventListener('click', function () { WR.limit += 20; renderWrittenList(); });
    $('btnGoOfficial').addEventListener('click', function () { switchTab('official'); });
    $('writtenList').addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-act]') : null;
      if (!b) return;
      var id = b.dataset.id, act = b.dataset.act, it = BY_ID[id];
      if (!it) return;
      if (act === 'expand') {
        if (WR.expanded[id]) delete WR.expanded[id]; else WR.expanded[id] = true;
        renderWrittenList();
      } else if (act === 'speak') {
        toggleSpeak(questionSpeechText(it), b);
      } else if (act === 'speak-detail') {
        toggleSpeak(feedbackSpeechText(it), b);
      } else if (act === 'fav') {
        toggleFav(id);
      } else if (act === 'solve') {
        var idx = 0;
        for (var i = 0; i < CURRENT_WR.length; i++) { if (CURRENT_WR[i].id === id) { idx = i; break; } }
        openPractice(CURRENT_WR.map(function (x) { return x.id; }), idx, writtenSubjectLabel(WR.subject) + ' 연습');
      }
    });
  }

  function bindPractice() {
    $('btnPracticeNext').addEventListener('click', nextPractice);
    $('btnPracticeClose').addEventListener('click', function () { closeOverlay('modalPractice'); renderReview(); renderWritten(); });
    $('btnPracticeSummaryClose').addEventListener('click', function () { closeOverlay('modalPractice'); renderReview(); renderWritten(); });
    $('btnPracticeFav').addEventListener('click', function () { if (practiceCard.item) toggleFav(practiceCard.item.id); });
    $('modalPractice').addEventListener('click', function (e) { if (e.target === $('modalPractice')) { closeOverlay('modalPractice'); renderReview(); renderWritten(); } });
  }

  function bindTA() {
    $('btnTAStart').addEventListener('click', startTA);
    $('taO').addEventListener('click', function () { taAnswer(true); });
    $('taX').addEventListener('click', function () { taAnswer(false); });
    $('btnTAEnd').addEventListener('click', function () { finishTA(); });
    $('btnTARetry').addEventListener('click', startTA);
    $('btnTAFinish').addEventListener('click', function () { closeOverlay('modalTA'); });
    $('btnTAClose').addEventListener('click', function () {
      if (TA.running) finishTA(); else closeOverlay('modalTA');
    });
    $('modalTA').addEventListener('click', function (e) { if (e.target === $('modalTA')) { if (TA.running) finishTA(); else closeOverlay('modalTA'); } });
  }

  function bindSettings() {
    $('goalSeg').addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-goal]') : null;
      if (b) setGoal(Number(b.dataset.goal));
    });
    for (var i = 0; i < 3; i++) {
      (function (idx) {
        $('timeToggle' + (idx + 1)).addEventListener('click', function () {
          S.settings.times[idx].on = !S.settings.times[idx].on;
          saveState();
          renderSettings();
          var LN = capPlugin('LocalNotifications');
          if (LN) applyNotifications(false);
          else if (S.settings.times[idx].on) applyNotifications(true);
        });
        $('timeInput' + (idx + 1)).addEventListener('change', function () {
          var v = $('timeInput' + (idx + 1)).value;
          if (/^\d{2}:\d{2}$/.test(v)) { S.settings.times[idx].time = v; saveState(); renderSettings(); }
        });
      })(i);
    }
    $('btnApplyNotif').addEventListener('click', function () { applyNotifications(true); });
    $('btnThemeDark').addEventListener('click', function () {
      S.settings.theme = 'dark'; saveState(); applyTheme(); renderSettings(); toast('🌙 야간 다크(OLED) 테마로 바꿨어요.');
    });
    $('btnThemeLight').addEventListener('click', function () {
      S.settings.theme = 'light'; saveState(); applyTheme(); renderSettings(); toast('🌿 에메랄드·크림 테마로 바꿨어요.');
    });
    $('fontSeg').addEventListener('click', function (e) {
      var b = e.target && e.target.closest ? e.target.closest('button[data-font]') : null;
      if (!b) return;
      S.settings.font = b.dataset.font; saveState(); applyFont(); renderSettings();
      toast('🔤 글자 크기를 "' + b.textContent + '"(으)로 바꿨어요.');
    });
    $('btnCopyEmail').addEventListener('click', function () {
      Promise.resolve(copyText('khslab@naver.com', null)).then(function (ok) { toast(ok ? '📋 khslab@naver.com 을 복사했어요' : '이메일: khslab@naver.com'); });
    });
    $('btnExport').addEventListener('click', function () { exportBackup(); });
    $('btnImport').addEventListener('click', function () { $('fileImport').value = ''; $('fileImport').click(); });
    $('fileImport').addEventListener('change', function () {
      var f = $('fileImport').files && $('fileImport').files[0];
      if (!f) return;
      try {
        var rd = new FileReader();
        rd.onload = function () { importBackupText(String(rd.result || '')); };
        rd.onerror = function () { toast('파일을 읽지 못했어요.'); };
        rd.readAsText(f);
      } catch (e) { toast('파일을 읽지 못했어요. "붙여넣기로 복원"을 이용해 주세요.'); }
    });
    $('btnPasteImport').addEventListener('click', function () { $('pasteArea').value = ''; openOverlay('modalPaste'); });    $('btnClosePaste').addEventListener('click', function () { closeOverlay('modalPaste'); });
    $('modalPaste').addEventListener('click', function (e) { if (e.target === $('modalPaste')) closeOverlay('modalPaste'); });
    $('btnDoPasteImport').addEventListener('click', function () { importBackupText($('pasteArea').value); });
    $('btnCloseCopy').addEventListener('click', function () { closeOverlay('modalCopy'); });
    $('modalCopy').addEventListener('click', function (e) { if (e.target === $('modalCopy')) closeOverlay('modalCopy'); });
    $('btnCopyOut').addEventListener('click', function () {
      var ta = $('copyOut');
      Promise.resolve(copyText(ta.value, ta)).then(function (ok) {
        if (ok) toast('📋 JSON 전체를 복사했어요');
        else { try { ta.focus(); ta.select(); } catch (e) {} toast('텍스트가 선택됐어요. 길게 눌러 복사해 주세요.'); }
      });
    });
    $('btnOpenOfficialFromSettings').addEventListener('click', function () { switchTab('official'); });
  }

  /* ------------------------------------------------------------ 백그라운드 · 화면 전환 시 읽어주기 자동 정지 */
  function initBackdropHooks() {
    try {
      document.addEventListener('visibilitychange', function () {
        if (document.hidden) stopSpeak();
      });
    } catch (e) {}
    try {
      window.addEventListener('pagehide', function () { stopSpeak(); });
    } catch (e) {}
    try {
      window.addEventListener('beforeunload', function () { stopSpeak(); });
    } catch (e) {}
  }
  function initAppStateBridge() {
    var AppPlugin = capPlugin('App');
    if (!AppPlugin || typeof AppPlugin.addListener !== 'function') return false;
    try {
      var ret = AppPlugin.addListener('appStateChange', function (state) {
        if (!state || !state.isActive) stopSpeak();
      });
      if (ret && typeof ret.catch === 'function') ret.catch(function () {});
      return true;
    } catch (e) { return false; }
  }

  /* ------------------------------------------------------------ 초기화 */
  function init() {
    lockCard = createCard($('qCard'));
    practiceCard = createCard($('practiceCard'));
    bindTabs();
    bindLock();
    bindReview();
    bindWritten();
    bindPractice();
    bindTA();
    bindSettings();
    initBackdropHooks();
    initAppStateBridge();
    applyTheme();
    applyFont();
    ensureDaily();
    tickClock();
    setInterval(tickClock, 1000);
    renderLock();
    renderReview();
    renderWritten();
    renderSettings();
    initNotifBridge();

    // PWA 오프라인 캐시: 일반 https 웹에서만 등록 (Capacitor WebView·file:// 제외)
    try {
      var isNative = !!(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
      if ('serviceWorker' in navigator && location.protocol !== 'file:' && !isNative) {
        window.addEventListener('load', function () {
          try { navigator.serviceWorker.register('./sw.js').catch(function () {}); } catch (e) {}
        });
      }
    } catch (e) {}

    window.PGLQ = {
      version: APP_VERSION,
      getState: function () { return S; },
      todayStr: todayStr,
      tracks: TRACKS,
      subjects: WRITTEN_SUBJECTS,
      getFiltered: getFiltered,
      getWrittenFiltered: getWrittenFiltered,
      getTA: function () { return { running: TA.running, cur: TA.cur, score: TA.score, combo: TA.combo, correct: TA.correct, maxCombo: TA.maxCombo }; },
      applyNotifications: applyNotifications,
      initNotifBridge: initNotifBridge,
      initAppStateBridge: initAppStateBridge,
      stopSpeak: stopSpeak,
      exportBackup: exportBackup,
      importBackupText: importBackupText,
      buildBackup: buildBackup,
      openPractice: openPractice,
      nextLock: nextLock,
      _internals: { ITEMS: ITEMS, BY_ID: BY_ID, ITEM_COUNTS: ITEM_COUNTS, normalizeImported: normalizeImported, cleanTtsText: cleanTtsText, feedbackSpeechText: feedbackSpeechText }
    };
    document.documentElement.setAttribute('data-app-ready', '1');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/*
 * 119근무수당 — 화면·상태(localStorage)·달력·모달·설정·내보내기
 * 계산 로직은 모두 calc.js(ShiftCalc)에 있습니다.
 */
(function () {
  'use strict';
  var C = window.ShiftCalc;
  var STORAGE_KEY = 'pay119.v1';
  var VIEW_KEY = 'pay119.view';
  var WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
  var PRESET_EVENT_COLORS = ['#2563eb', '#7c3aed', '#ea580c', '#16a34a', '#0d9488', '#dc2626', '#db2777', '#ca8a04', '#64748b', '#0f172a'];
  var COLOR_KEYS = [['day', '주간근무'], ['night', '야간근무'], ['duty', '당직근무'], ['leave', '복무·휴가'], ['standby', '대기·추가근무']];
  var TEAM_KEYS = [['t1', '센터 1팀'], ['t2', '센터 2팀'], ['t3', '센터 3팀']];

  /* v19 — 상단 근무 탭(4조·3조·내근) 순서. ⚙ 설정 → 근무 탭 순서에서 바꾸고 state.settings.modeOrder에 저장합니다. */
  var MODE_LABELS = { office: '4조', center: '3조', desk: '내근' };
  var DEFAULT_MODE_ORDER = ['office', 'center', 'desk'];
  /* 'office'·'center'·'desk'가 각각 정확히 1번씩 들어 있는 배열인지 확인. 누락·중복·잘못된 값이면 기본 순서로 보정합니다. */
  function normalizeModeOrder(arr) {
    if (!Array.isArray(arr) || arr.length !== DEFAULT_MODE_ORDER.length) return DEFAULT_MODE_ORDER.slice();
    for (var i = 0; i < DEFAULT_MODE_ORDER.length; i++) {
      if (typeof arr[i] !== 'string' || DEFAULT_MODE_ORDER.indexOf(arr[i]) < 0 || arr.indexOf(arr[i]) !== i) return DEFAULT_MODE_ORDER.slice();
    }
    return arr.slice();
  }
  function modeOrderJoined(order) {
    return normalizeModeOrder(order).map(function (m) { return MODE_LABELS[m]; }).join(' · ');
  }

  /* v18 — 화면 테마 4종(기본 charcoal 다크). 근무 색상·팀 색상은 테마와 독립적으로 관리합니다. */
  var THEMES = ['charcoal', 'forest', 'ivory', 'white'];
  var DEFAULT_THEME = 'charcoal';
  /* 구 테마 8종 id — 저장값에 남아 있으면 기본 테마(charcoal)로 안전하게 옮깁니다. */
  var LEGACY_THEME_IDS = ['clean', 'fire', 'pastel', 'coral', 'peach', 'mint', 'lavender', 'classic'];
  var THEME_INFO = {
    charcoal: { name: '미드나잇 차콜', mode: 'dark', bg: '#101318', teams: { t1: '#8299B5', t2: '#80A99A', t3: '#BAA18D' } },
    forest: { name: '딥 포레스트', mode: 'dark', bg: '#111916', teams: { t1: '#8299B5', t2: '#80A99A', t3: '#BAA18D' } },
    ivory: { name: '소프트 아이보리', mode: 'light', bg: '#F2EFE9', teams: { t1: '#58758E', t2: '#577D69', t3: '#94724D' } },
    white: { name: '클린 화이트', mode: 'light', bg: '#EFF2F6', teams: { t1: '#58758E', t2: '#577D69', t3: '#94724D' } }
  };
  /* 내 근무 유형별 기본 색상(배경)과 지정 글자색 — 화면 테마와 독립. */
  var DEFAULT_SHIFT_COLORS = { day: '#F6C76A', night: '#A9A0F5', duty: '#F08C87', leave: '#92CAA0', standby: '#80CAD2' };
  var DEFAULT_SHIFT_INKS = { day: '#342405', night: '#251951', duty: '#471A20', leave: '#193D25', standby: '#17404A' };
  /* v17까지 테마별 기본 근무 색상이었던 팔레트 — 이 값 그대로 저장된 사용자만 새 기본 색상으로 옮깁니다(직접 바꾼 색은 보존). */
  var LEGACY_THEME_PALETTES = [
    C.DEFAULT_COLORS,
    { day: '#3B82F6', night: '#334155', duty: '#FB8A3C', leave: '#22B573', standby: '#14B8A6' },
    { day: '#F59E0B', night: '#312E81', duty: '#F0525E', leave: '#10B981', standby: '#06B6D4' },
    { day: '#4A90E2', night: '#475569', duty: '#F5A64C', leave: '#22B573', standby: '#14B8A6' },
    { day: '#4A90E2', night: '#475569', duty: '#E86F9A', leave: '#2EB396', standby: '#17A9B5' },
    { day: '#4A90E2', night: '#475569', duty: '#EE8B5E', leave: '#2EB396', standby: '#17A9B5' },
    { day: '#3B9BE8', night: '#475569', duty: '#F5A64C', leave: '#2EB396', standby: '#1FA6B8' },
    { day: '#4A90E2', night: '#475569', duty: '#F29A6A', leave: '#2EB396', standby: '#17A9B5' },
    { day: '#2563EB', night: '#334155', duty: '#EA580C', leave: '#16A34A', standby: '#0D9488' }
  ];
  /* v17 이전 테마들의 기본 '야간' 색(연보라·인디고) — 이 중 하나면 새 기본 야간 색으로 옮깁니다. */
  var LEGACY_NIGHT_COLORS = ['#7c6ff6', '#8b6fe8', '#8a74e8', '#6366f1', '#7c3aed'];
  function isHex6(v) { return /^#[0-9a-fA-F]{6}$/.test(String(v || '')); }
  function paletteKey(c) { return ['day', 'night', 'duty', 'leave', 'standby'].map(function (k) { return String((c || {})[k] || '').toLowerCase(); }).join('|'); }
  function isLegacyDefaultPalette(c) {
    var k = paletteKey(c);
    for (var i = 0; i < LEGACY_THEME_PALETTES.length; i++) if (paletteKey(LEGACY_THEME_PALETTES[i]) === k) return true;
    return false;
  }
  /* 구 테마 id(clean·fire·pastel…) → 기본 테마 charcoal.
     저장된 색이 예전 테마의 기본 팔레트 그대로일 때만 새 기본 근무 색으로 옮기고, 직접 바꾼 색은 그대로 둡니다. */
  function migrateLegacyTheme(settings, prevTheme) {
    if (THEMES.indexOf(prevTheme) >= 0) return false;
    settings.theme = DEFAULT_THEME;
    if (settings.colors && isLegacyDefaultPalette(settings.colors)) {
      settings.colors = Object.assign({}, DEFAULT_SHIFT_COLORS);
    }
    return true;
  }
  function migrateLegacyNightColor(settings) {
    var n = settings.colors && settings.colors.night;
    if (n && LEGACY_NIGHT_COLORS.indexOf(String(n).toLowerCase()) >= 0) {
      settings.colors.night = DEFAULT_SHIFT_COLORS.night;
      return true;
    }
    return false;
  }
  function themeName(k) { return (THEME_INFO[k] || THEME_INFO[DEFAULT_THEME]).name; }
  function isTeamCustom(n) { return !!(state && state.settings && state.settings.teamColors && isHex6(state.settings.teamColors['t' + n])); }
  function effectiveTeamColor(n, themeKey) {
    var custom = state && state.settings && state.settings.teamColors && state.settings.teamColors['t' + n];
    if (isHex6(custom)) return custom;
    var info = THEME_INFO[themeKey] || THEME_INFO[DEFAULT_THEME];
    return info.teams['t' + n];
  }
  var SCOPE_LABELS = { '전일': '전일', '반일|오전': '반일(오전)', '반일|오후': '반일(오후)', '시간': '시간' };
  var DEFAULT_RANK = '소방교';

  /* ------------------------------------------------------------------ *
   * 상태
   * ------------------------------------------------------------------ */
  function defaultState() {
    return {
      settings: {
        mode: 'office',
        team: 1,
        teams: { office: 1, center: 1 },
        modeOrder: DEFAULT_MODE_ORDER.slice(),
        rank: DEFAULT_RANK,
        theme: DEFAULT_THEME,
        rateYear: 2027,
        rates: JSON.parse(JSON.stringify(C.DEFAULT_RATES)),
        colors: Object.assign({}, DEFAULT_SHIFT_COLORS),
        teamColors: {},
        annualGrant: 21,
        jointMinutes: 30,
        extraHolidays: {},
        centerSchedule: C.normalizeCenterSchedule(C.DEFAULT_CENTER_SCHEDULE),
        officeSchedule: C.normalizeOfficeSchedule(C.DEFAULT_OFFICE_SCHEDULE)
      },
      data: {},
      events: []
    };
  }

  function loadState() {
    var d = defaultState();
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return d;
      var s = JSON.parse(raw);
      if (!s || typeof s !== 'object') return d;
      var prevTheme = (s.settings && typeof s.settings === 'object') ? s.settings.theme : undefined;
      var rawModeOrder = (s.settings && typeof s.settings === 'object') ? s.settings.modeOrder : undefined;
      s.settings = Object.assign(d.settings, s.settings || {});
      // 저장된 계급이 목록에 없는 값이면 기본 계급으로 되돌립니다. 새 사용자(저장값 없음)만 기본 계급입니다.
      if (C.RANKS.indexOf(s.settings.rank) < 0) s.settings.rank = DEFAULT_RANK;
      // v19: 근무 탭 순서 — 없거나 누락·중복·잘못된 값이면 기본 순서 ['office', 'center', 'desk']로 보정합니다.
      s.settings.modeOrder = normalizeModeOrder(s.settings.modeOrder);
      var modeOrderFixed = JSON.stringify(rawModeOrder) !== JSON.stringify(s.settings.modeOrder);
      s.settings.teams = Object.assign({ office: 1, center: 1 }, s.settings.teams || {});
      s.settings.rates = s.settings.rates && typeof s.settings.rates === 'object' ? s.settings.rates : d.settings.rates;
      ['2026', '2027'].forEach(function (y) {
        if (!s.settings.rates[y]) s.settings.rates[y] = JSON.parse(JSON.stringify(C.DEFAULT_RATES[y]));
      });
      s.settings.colors = Object.assign({}, DEFAULT_SHIFT_COLORS, s.settings.colors || {});
      s.settings.teamColors = (s.settings.teamColors && typeof s.settings.teamColors === 'object') ? Object.assign({}, s.settings.teamColors) : {};
      TEAM_KEYS.forEach(function (kv) {
        if (s.settings.teamColors[kv[0]] != null && !isHex6(s.settings.teamColors[kv[0]])) delete s.settings.teamColors[kv[0]];
      });
      // v18: 구 테마 id → 기본 테마(charcoal), v17까지의 테마 기본 팔레트·예전 연보라 야간 색 → 새 기본 색.
      //      직접 바꾼 근무 색상·팀 색상과 기록·계급·팀·순환 기준은 그대로 둡니다.
      var migrated = migrateLegacyTheme(s.settings, prevTheme);
      if (migrateLegacyNightColor(s.settings)) migrated = true;
      if (modeOrderFixed) migrated = true;
      if (migrated) {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify(s)); } catch (e) {}
      }
      s.settings.extraHolidays = s.settings.extraHolidays && typeof s.settings.extraHolidays === 'object' ? s.settings.extraHolidays : {};
      // 예전에 저장된 설정에는 없던 항목 — 없거나 잘못된 값이면 기본 근무표 기준으로 채웁니다.
      s.settings.centerSchedule = C.normalizeCenterSchedule(s.settings.centerSchedule);
      s.settings.officeSchedule = C.normalizeOfficeSchedule(s.settings.officeSchedule);
      s.data = s.data && typeof s.data === 'object' ? s.data : {};
      s.events = Array.isArray(s.events) ? s.events : [];
      if (!s.settings.teams[s.settings.mode === 'center' ? 'center' : 'office']) {
        s.settings.teams[s.settings.mode === 'center' ? 'center' : 'office'] = 1;
      }
      return s;
    } catch (e) { return d; }
  }

  /* v20 — 설정 화면은 5개 그룹(① 내 정보 … ⑤ 데이터 관리)으로 나눕니다.
     v24 — 접이식 <details> 아코디언을 없애고, 설정 메인 메뉴에서 그룹을 골라
     그 그룹만 보여 주는 전용 상세 화면으로 들어갔다가 뒤로 가기로 돌아오는 구조입니다.
     settingsView: null이면 설정 메인, 값이 있으면 그 그룹의 상세 화면입니다. */
  var SETTINGS_GROUPS = [
    ['info', '①', '내 정보', '계급 · 소속 근무팀'],
    ['look', '②', '화면 꾸미기', '테마 · 색상 · 표시 방식'],
    ['work', '③', '근무 기준', '교대 유형 · 전환일 · 근무시간'],
    ['pay', '④', '수당·연가', '연도별 단가 · 연가 기준 · 공동근무'],
    ['data', '⑤', '데이터 관리', '백업 · 복원 · 내보내기 · 버전']
  ];
  /* 설정 상세 화면 키 별칭 — 'sched'는 'work'(③ 근무 기준)의 다른 이름입니다. */
  var SETTINGS_KEY_ALIAS = { info: 'info', look: 'look', work: 'work', sched: 'work', pay: 'pay', data: 'data' };
  var settingsView = null;
  /* v20 — 처음 사용하는 분(저장값 없음)에게만 보이는 안내 배너. 닫으면 이 키로 기억합니다. */
  var ONBOARD_KEY = 'pay119.onboard';
  var firstVisit = false;
  try { firstVisit = !localStorage.getItem(STORAGE_KEY); } catch (e) { }
  function onboardDismissed() { try { return localStorage.getItem(ONBOARD_KEY) === 'done'; } catch (e) { return true; } }

  var state = loadState();
  var view = { year: 2027, month: 1 };
  var modalCtx = { day: null, eventFromDay: null };
  var toastTimer = null;

  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); }
    catch (e) { toast('저장 공간을 쓸 수 없습니다(브라우저 저장공간 확인)'); }
  }
  function saveView() { try { localStorage.setItem(VIEW_KEY, JSON.stringify(view)); } catch (e) {} }

  /* ------------------------------------------------------------------ *
   * 유틸
   * ------------------------------------------------------------------ */
  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function uid() { return 'id' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4); }
  function won(n) { return comma(Math.round(+n || 0)) + '원'; }
  /* v20 — 천 단위 쉼표(Intl 지원이 없는 웹뷰에서도 항상 쉼표) */
  function comma(n) {
    var s = String(Math.round(+n || 0));
    var neg = s.charAt(0) === '-';
    if (neg) s = s.slice(1);
    s = s.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return (neg ? '-' : '') + s;
  }
  /* v20 — 근무시간은 원시 분 대신 시간·분으로 표시 (예: 11040 → '184시간', 90 → '1시간 30분'). 괄호 안에 분을 함께 보여 계산 근거를 유지합니다. */
  function fmtMin(m) { return C.minutesToText(m); }
  /* v20 — 근무시간은 시간·분으로 표시 (1시간 미만은 '30분', 그 이상은 '9시간 (540분)') */
  function fmtMinBoth(m) {
    m = Math.round(+m || 0);
    if (Math.abs(m) < 60) return comma(m) + '분';
    return C.minutesToText(m) + ' (' + comma(m) + '분)';
  }
  function dateMD(date) { return parseInt(date.slice(5, 7), 10) + '/' + parseInt(date.slice(8), 10); }
  function dateKoMD(date) { return parseInt(date.slice(5, 7), 10) + '월 ' + parseInt(date.slice(8), 10) + '일'; }
  /* v20 — 2027년 단가는 잠정(2026년과 동일 적용)이므로 화면에 '잠정 단가 적용'을 표시합니다. */
  var PROVISIONAL_RATE_YEAR = 2027;
  var PROV_LABEL = '잠정 단가 적용';
  function isProvisionalRateYear(y) { return +y === PROVISIONAL_RATE_YEAR; }
  function fmtDays(n) { return String(Math.round((+n || 0) * 100) / 100); }
  function todayStr() { var d = new Date(); return C.ymd(d.getFullYear(), d.getMonth() + 1, d.getDate()); }
  function toast(msg) {
    var t = $('toast'); if (!t) return;
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.classList.remove('show'); }, 2300);
  }
  function hexToRgb(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-fA-F]{6}$/.test(h)) return [37, 99, 235];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }

  // 공동근무(인수인계) 시간대 안내 문구 — 설정한 공동근무(분)에 따라 달라집니다. 0분이면 null
  function handoverTimes() {
    var jm = +state.settings.jointMinutes;
    if (!(jm > 0)) return null;
    var day = C.handoverWindow('주', jm), night = C.handoverWindow('야', jm);
    if (!day || !night) return null;
    return {
      dayStart: C.minToHHMM(day[0]), dayRange: C.minToHHMM(day[0]) + '~' + C.minToHHMM(day[1]),
      nightStart: C.minToHHMM(night[0]), nightRange: C.minToHHMM(night[0]) + '~' + C.minToHHMM(night[1])
    };
  }

  function isShiftMode() { return state.settings.mode !== 'desk'; }
  function activeTeam() {
    var s = state.settings;
    if (s.mode === 'center') return s.teams.center || 1;
    return s.teams.office || 1;
  }
  // 근무표 순환 기준(3조·4조) — 계산 함수에는 항상 이 묶음으로 넘깁니다.
  function schedOf() {
    var s = state.settings;
    return { centerSchedule: s.centerSchedule, officeSchedule: s.officeSchedule };
  }
  function getCtx() {
    var s = state.settings;
    return {
      mode: s.mode, team: activeTeam(), rank: s.rank,
      rates: s.rates, rateYear: s.rateYear,
      holidays: C.mergeHolidays(s.extraHolidays),
      data: state.data, jointMinutes: s.jointMinutes,
      centerSchedule: s.centerSchedule, officeSchedule: s.officeSchedule
    };
  }
  function monthResult() { return C.computeMonth(view.year, view.month, getCtx()); }
  function getShiftForDate(date) {
    var s = state.settings;
    if (s.mode === 'desk') return null;
    return C.getShift(date, s.mode, activeTeam(), schedOf());
  }
  function ensureDaily(date) {
    var d = state.data[date];
    if (!d) { d = state.data[date] = {}; }
    return d;
  }
  function cleanupDaily(date) {
    var d = state.data[date];
    if (!d) return;
    var empty = (!d.attendance || !d.attendance.length) && (!d.extra || !d.extra.length) &&
      (!d.jointOverride || d.jointOverride === 'auto') && !d.desk && !d.memo;
    if (empty) delete state.data[date];
  }
  /* 화면 테마 적용 — <html data-theme="charcoal|forest|ivory|white"> */
  function applyTheme() {
    var t = state.settings.theme;
    if (THEMES.indexOf(t) < 0) t = DEFAULT_THEME;
    try { document.documentElement.setAttribute('data-theme', t); } catch (e) { }
    try {
      var m = document.querySelector && document.querySelector('meta[name="theme-color"]');
      if (m) m.setAttribute('content', (THEME_INFO[t] || THEME_INFO[DEFAULT_THEME]).bg);
    } catch (e) { }
  }

  /* 배경색에 대한 WCAG 대비를 확보하는 글자색 — 지정된 기본 배경에는 지정 글자색,
     사용자가 바꾼 배경에는 대비가 더 높은 흑/백을 자동으로 고릅니다(항상 4.5:1 이상). */
  function _lin(v) { v = v / 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  function relLuminance(rgb) { return 0.2126 * _lin(rgb[0]) + 0.7152 * _lin(rgb[1]) + 0.0722 * _lin(rgb[2]); }
  function contrastOn(rgb, otherLum) { var a = relLuminance(rgb); var hi = Math.max(a, otherLum), lo = Math.min(a, otherLum); return (hi + 0.05) / (lo + 0.05); }
  function shiftBg(key) {
    var c = state.settings.colors || {};
    return isHex6(c[key]) ? c[key] : DEFAULT_SHIFT_COLORS[key];
  }
  function shiftInk(key, bg) {
    var hex = isHex6(bg) ? bg : DEFAULT_SHIFT_COLORS[key];
    if (hex.toLowerCase() === DEFAULT_SHIFT_COLORS[key].toLowerCase()) return DEFAULT_SHIFT_INKS[key];
    var rgb = hexToRgb(hex);
    return contrastOn(rgb, 0) >= contrastOn(rgb, 1) ? '#000000' : '#FFFFFF';
  }

  function applyColors() {
    var root = document.documentElement;
    COLOR_KEYS.forEach(function (kv) {
      var key = kv[0], hex = shiftBg(key), ink = shiftInk(key, hex);
      var rgb = hexToRgb(hex);
      root.style.setProperty('--c-' + key, hex);
      root.style.setProperty('--c-' + key + '-ink', ink);
      root.style.setProperty('--c-' + key + '-soft', 'rgba(' + rgb[0] + ', ' + rgb[1] + ', ' + rgb[2] + ', .15)');
    });
    [1, 2, 3].forEach(function (n) {
      var v = state.settings.teamColors && state.settings.teamColors['t' + n];
      if (isHex6(v)) root.style.setProperty('--cp-t' + n, v);
      else if (root.style.removeProperty) root.style.removeProperty('--cp-t' + n);
    });
  }

  /* ------------------------------------------------------------------ *
   * 모달
   * ------------------------------------------------------------------ */
  function modalEl() { return $('modal'); }
  /* 지금 모달이 설정 전용 화면인지 여부 — dialog 에 .settings-sheet 가 붙어 있을 때만 true */
  function isSettingsSheet() {
    var m = modalEl();
    return !!(m && m.classList && m.classList.contains('settings-sheet'));
  }
  function openModal(title) {
    $('modalTitle').textContent = title;
    var m = modalEl();
    /* 일반 모달을 열 때 설정 전용 클래스·스크롤 잠금이 남아 있으면 정리합니다. */
    if (isSettingsSheet()) deactivateSettingsSheet();
    var back = $('modalBack'); if (back) back.hidden = true;
    if (!m.open) { try { m.showModal(); } catch (e) { m.setAttribute('open', ''); } }
    $('modalBody').scrollTop = 0;
  }
  function closeModal() {
    var m = modalEl();
    /* 설정 화면을 닫을 때는 전용 클래스·스크롤 잠금을 바로 풀고 저장해 둔 달력 스크롤 위치로 돌아갑니다.
       (ESC·백드롭 클릭으로 dialog 가 직접 닫히는 경우는 아래 'close' 이벤트에서도 같은 정리를 합니다) */
    deactivateSettingsSheet();
    if (m.open) m.close();
  }

  /* ------------------------------------------------------------------ *
   * v24 — 설정 전용 화면: 달력 스크롤 잠금 · 헤더 전환 · 화면 이동
   * ------------------------------------------------------------------ */
  var pageScrollLock = { on: false, y: 0 };

  /* 설정 모달이 열려 있는 동안 뒤쪽 달력(document)이 스크롤되지 않게 잠급니다.
     iOS Safari 는 overflow:hidden 만으로는 뒤 페이지가 밀려 스크롤되므로 body 를 fixed 로 고정하고
     top 에 현재 scrollY 를 넣어 화면이 튀지 않게 합니다. */
  function lockPageScroll() {
    if (pageScrollLock.on) return;
    var de = document.documentElement, body = document.body;
    if (!de || !body) return;
    pageScrollLock.on = true;
    pageScrollLock.y = (+window.pageYOffset || +de.scrollTop || +body.scrollTop || 0);
    if (de.classList) de.classList.add('scroll-lock');
    if (body.classList) body.classList.add('scroll-lock');
    try {
      body.style.position = 'fixed';
      body.style.top = (-pageScrollLock.y) + 'px';
      body.style.left = '0';
      body.style.right = '0';
      body.style.width = '100%';
    } catch (e) { }
  }

  /* 잠금 해제 + 설정을 열기 전의 달력 스크롤 위치(scrollY) 복원 */
  function unlockPageScroll() {
    if (!pageScrollLock.on) return;
    pageScrollLock.on = false;
    var de = document.documentElement, body = document.body;
    var y = pageScrollLock.y || 0;
    pageScrollLock.y = 0;
    if (de && de.classList) de.classList.remove('scroll-lock');
    if (body && body.classList) body.classList.remove('scroll-lock');
    try {
      body.style.position = ''; body.style.top = ''; body.style.left = ''; body.style.right = ''; body.style.width = '';
    } catch (e) { }
    try { if (typeof window.scrollTo === 'function') window.scrollTo(0, y); } catch (e) { }
  }

  function activateSettingsSheet() {
    var m = modalEl();
    if (m && m.classList) m.classList.add('settings-sheet');
    var b = $('modalBody');
    if (b && b.classList) b.classList.add('settings-body');
    lockPageScroll();
  }

  /* 설정 전용 클래스와 스크롤 잠금을 모두 정리합니다. 여러 번 불려도 안전합니다. */
  function deactivateSettingsSheet() {
    var m = modalEl();
    if (m && m.classList) m.classList.remove('settings-sheet');
    var b = $('modalBody');
    if (b && b.classList) b.classList.remove('settings-body');
    var back = $('modalBack'); if (back) back.hidden = true;
    settingsView = null;
    unlockPageScroll();
  }

  function settingsGroupRow(key) {
    for (var i = 0; i < SETTINGS_GROUPS.length; i++) if (SETTINGS_GROUPS[i][0] === key) return SETTINGS_GROUPS[i];
    return null;
  }
  function normalizeSettingsKey(key) {
    if (!Object.prototype.hasOwnProperty.call(SETTINGS_KEY_ALIAS, key)) return null;
    return SETTINGS_KEY_ALIAS[key];
  }
  function settingsScrollTop() {
    var b = $('modalBody');
    if (b) { try { b.scrollTop = 0; } catch (e) { } }
  }

  /* ------------------------------------------------------------------ *
   * 인앱 확인 대화상자
   *   네이티브 확인창(confirm)은 Pickle 미니앱(웹뷰)에서 늘 취소(false)로 돌아오므로
   *   별도의 <dialog>를 최상위 레이어에 겹쳐 띄워 사용자 답을 Promise로 받습니다.
   *   사용: askYesNo('삭제할까요?', { okText: '삭제', danger: true }).then(function (ok) { if (!ok) return; ... });
   * ------------------------------------------------------------------ */
  /* v20 — closing 표시: settleAsk()가 직접 close()한 뒤 브라우저가 뒤늦게 보내는 'close' 이벤트가
     바로 이어서 열린 다음 대화상자(전체 초기화 2단계 확인 등)를 닫아 버리지 않게 합니다. */
  var askCtx = { resolve: null, closing: false };

  function confirmEl() { return $('confirmDialog'); }

  function askYesNo(message, opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      if (askCtx.resolve) { var prev = askCtx.resolve; askCtx.resolve = null; prev(false); }
      var d = confirmEl();
      if (!d) { resolve(false); return; }
      $('confirmMessage').textContent = String(message == null ? '' : message);
      var okBtn = $('confirmOk'), cancelBtn = $('confirmCancel');
      okBtn.textContent = opts.okText || '확인';
      okBtn.className = 'btn ' + (opts.danger ? 'danger' : 'primary');
      cancelBtn.textContent = opts.cancelText || '취소';
      askCtx.resolve = resolve;
      if (!d.open) { try { d.showModal(); } catch (e) { d.setAttribute('open', ''); } }
      try { (opts.danger ? cancelBtn : okBtn).focus(); } catch (e) {}
    });
  }

  function settleAsk(answer) {
    var resolve = askCtx.resolve;
    var d = confirmEl();
    if (resolve) askCtx.resolve = null;
    askCtx.closing = true;
    if (d && d.open) { try { d.close(); } catch (e) { d.open = false; } }
    if (resolve) resolve(!!answer);
    var unlock = function () { askCtx.closing = false; };
    try { setTimeout(unlock, 0); } catch (e) { unlock(); }
  }

  /* ------------------------------------------------------------------ *
   * 렌더: 헤더 영역 (탭·팀·월)
   * ------------------------------------------------------------------ */
  /* 상단 #modeTabs 안의 <button data-mode> 3개를 state.settings.modeOrder 순서로 실제 DOM 재배치합니다.
     (CSS order가 아니라 DOM 순서를 바꿔 키보드 탭 이동 순서도 화면과 같게 유지) */
  function applyModeOrder() {
    var nav = $('modeTabs');
    if (!nav) return;
    var order = normalizeModeOrder(state.settings.modeOrder);
    var tabs = nav.querySelectorAll('button');
    var byMode = {}, current = [];
    Array.prototype.forEach.call(tabs, function (b) {
      var m = b.getAttribute ? b.getAttribute('data-mode') : null;
      if (m && MODE_LABELS[m] && !byMode[m]) { byMode[m] = b; current.push(m); }
    });
    if (current.length !== order.length) return;
    var same = true;
    for (var i = 0; i < order.length; i++) if (current[i] !== order[i]) { same = false; break; }
    if (same) return;
    for (var j = 0; j < order.length; j++) {
      if (typeof nav.appendChild === 'function') nav.appendChild(byMode[order[j]]);
    }
  }
  function renderTabs() {
    applyModeOrder();
    var tabs = $('modeTabs').querySelectorAll('button');
    Array.prototype.forEach.call(tabs, function (b) {
      var on = b.getAttribute('data-mode') === state.settings.mode;
      b.setAttribute('aria-selected', on ? 'true' : 'false');
      b.classList.toggle('active', on);
    });
  }
  function renderTeamChips() {
    var wrap = $('teamChips'), mode = state.settings.mode;
    if (mode === 'desk') { wrap.innerHTML = ''; wrap.hidden = true; return; }
    wrap.hidden = false;
    var teams = mode === 'office' ? [1, 2, 3, 4] : [1, 2, 3];
    var cur = activeTeam();
    wrap.innerHTML = teams.map(function (t) {
      return '<button type="button" class="chip' + (t === cur ? ' active' : '') + '" onclick="App.setTeam(' + t + ')" aria-pressed="' + (t === cur) + '">' + t + '팀</button>';
    }).join('');
  }
  function renderMonthLabel() { $('monthLabel').textContent = view.year + '년 ' + view.month + '월'; }

  // 3조 순환 순서 안내 문구 (예: 2팀→3팀→1팀 순환)
  function centerOrderText() {
    return C.normalizeCenterSchedule(state.settings.centerSchedule).order
      .map(function (t) { return t + '팀'; }).join('→') + ' 순환';
  }
  function renderCounterpart() {
    var s = state.settings, mode = s.mode;
    var ym = view.year + '-' + pad2(view.month) + '-01';
    var os = C.normalizeOfficeSchedule(s.officeSchedule);
    var officeAnchor = os.anchorDate;
    var dbbb = os.pattern === 'dbbb';
    var txt;
    if (mode === 'office') {
      txt = ym < officeAnchor
        ? '4조 기준 · ' + officeAnchor + ' 전환 전이라 3조와 같은 당비비(' + centerOrderText() + ')로 표시합니다'
        : (dbbb
          ? '4조 기준 · 당비비비(24시간 근무 후 3일 휴무) · 달력의 작은 글씨는 3조 당직팀'
          : '4조 기준 · 주야비휴 · 달력의 작은 글씨는 3조 당직팀');
    } else if (mode === 'center') {
      txt = ym < officeAnchor
        ? '3조 기준 · 당비비 (' + centerOrderText() + ')'
        : '3조 기준 · 당비비 · 달력의 작은 글씨는 ' + (dbbb ? '4조 당직팀' : '4조 주간/야간 팀');
    } else {
      txt = '내근 · 평일은 주간(09:00~18:00) · 주말·공휴일은 휴무 · 날짜를 눌러 출근·퇴근을 기록하세요';
    }
    $('counterpart').textContent = txt;
  }

  /* ------------------------------------------------------------------ *
   * 렌더: 달력
   * ------------------------------------------------------------------ */
  // v21: 전일 복무(연가·병가·공가·특별휴가·교육·출장 등)로 근무 전체가 덮인 날인지 판정하고
  // 달력·상세 모달의 큰 배지에 쓸 복무명(중복 제거 후 '·' 연결)을 돌려줍니다. 전일 복무가 아니면 ''.
  function fullLeaveLabel(d) {
    if (!d || !d.specs || !d.specs.length) return '';
    if (!(d.shift === '주' || d.shift === '야' || d.shift === '당')) return '';
    var full = (d.baseMin > 0 && d.lostMin >= d.baseMin) || d.specs.some(function (s) { return s.scope === '전일'; });
    if (!full) return '';
    var types = [];
    d.specs.forEach(function (s) { if (types.indexOf(s.type) < 0) types.push(s.type); });
    return types.join('·');
  }

  function renderCalendar() {
    var res = monthResult();
    var mode = state.settings.mode;
    var dates = C.monthDates(view.year, view.month);
    var evs = C.expandEvents(state.events, dates[0], dates[dates.length - 1]);
    var evByDate = {};
    evs.forEach(function (o) { (evByDate[o.date] = evByDate[o.date] || []).push(o); });
    var today = todayStr();
    var html = '';
    var blanks = C.dow(dates[0]);
    for (var b = 0; b < blanks; b++) html += '<div class="cal-blank" aria-hidden="true"></div>';

    res.days.forEach(function (d) {
      var dow = C.dow(d.date);
      var cls = ['cal-cell'];
      if (dow === 0) cls.push('is-sun');
      if (dow === 6) cls.push('is-sat');
      if (d.holidayLabel) cls.push('is-hol');
      if (d.isWeekend) cls.push('is-weekend');
      if (d.isHoliday) cls.push('is-holiday');
      if (d.date === today) cls.push('is-today');
      var inner = '<span class="top"><span class="dnum">' + parseInt(d.date.slice(8), 10) + '</span>' +
        (d.holidayLabel ? '<span class="hol">' + esc(d.holidayLabel) + '</span>' : '') + '</span>';

      var leaveLabel = '';
      if (mode !== 'desk') {
        // 근무 배지 자리를 매일 똑같이 잡아서, 그 아래 상대 팀 표시(.cp)가
        // 비번·휴무일에도 위로 튀지 않고 한 주 내내 같은 높이에 일렬로 놓이게 합니다.
        // v21: 전일 복무일에는 근무 배지 대신 복무 배지(연가·병가 등)가 그 자리를 대신합니다.
        leaveLabel = fullLeaveLabel(d);
        if (leaveLabel) {
          inner += '<span class="badge shift-leave' + (leaveLabel.length >= 4 ? ' long' : '') + '">' + esc(leaveLabel) + '</span>';
        } else if (d.shift === '주' || d.shift === '야' || d.shift === '당') {
          inner += '<span class="badge shift-' + d.shift + '">' + C.SHIFT_LABELS[d.shift] + '</span>';
        } else {
          inner += '<span class="badge shift-empty" aria-hidden="true">&nbsp;</span>';
        }
        var cp = C.getCounterpart(d.date, mode, schedOf());
        if (cp.type === 'center') inner += '<span class="cp cp-t' + cp.centerTeam + '">센' + cp.centerTeam + '팀</span>';
        else if (cp.type === 'office') inner += '<span class="cp">' + esc(cp.text.replace('4조 ', '').replace(' / ', '·')) + '</span>';
        if (!leaveLabel) {
          var types = [];
          d.specs.forEach(function (s) { if (types.indexOf(s.type) < 0) types.push(s.type); });
          if (types.length) inner += '<span class="mini leave">' + esc(types.join('·')) + '</span>';
        }
        if (d.extraMin > 0) inner += '<span class="mini standby">+' + esc(C.minutesToText(d.extraMin)) + '</span>';
      } else {
        // 내근: 평일은 '주간' 배지, 주말·공휴일은 투명 스페이서로 배지 자리만 지킵니다.
        if (d.shift === '주') inner += '<span class="badge shift-주">주간</span>';
        else inner += '<span class="badge shift-empty" aria-hidden="true">&nbsp;</span>';
        if (d.desk) {
          inner += '<span class="mini desk">' + esc(d.desk.in) + '~' + esc(d.desk.out) + '</span>' +
            '<span class="mini standby">초과 ' + esc(C.minutesToText(d.desk.total)) + '</span>';
        }
      }

      var list = evByDate[d.date] || [];
      list.slice(0, 2).forEach(function (o) {
        inner += '<span class="ev"><i class="dot" style="background:' + (o.color ? esc(o.color) : 'var(--accent)') + '"></i><span class="t">' + esc(o.title) + '</span></span>';
      });
      if (list.length > 2) inner += '<span class="more">+' + (list.length - 2) + '개</span>';

      var ariaTxt;
      if (mode === 'desk') ariaTxt = d.label + (d.desk ? ' · 초과 ' + C.minutesToText(d.desk.total) : ' · 내근 기록 없음');
      else if (leaveLabel) ariaTxt = d.label + '(전일 ' + leaveLabel + ')'; // 예: 주간(전일 연가) — 원래 근무와 복무를 함께 읽힘
      else ariaTxt = d.label + (d.shift === '주' || d.shift === '야' || d.shift === '당' ? ' 근무' : '');
      html += '<button type="button" class="' + cls.join(' ') + '" data-date="' + d.date + '" onclick="App.openDay(\'' + d.date + '\')" aria-label="' +
        esc(d.date + ' ' + ariaTxt + ' 상세') + '">' + inner + '</button>';
    });
    $('calGrid').innerHTML = html;
  }

  function renderLegend() {
    var html;
    if (state.settings.mode === 'desk') {
      html = '<span class="lg"><span class="badge lg-badge c-day">주간</span></span>' +
        '<span class="lg"><span class="badge lg-badge c-standby">초과근무 기록</span></span>' +
        '<span class="lg lg-note">· 날짜를 눌러 출근·퇴근을 기록하세요</span>';
    } else {
      // 실제 달력 배지·미니 배지와 같은 CSS 변수(--c-*)를 쓰는 배지 모양이라 표시 색이 항상 일치합니다.
      var items = [['주간', 'c-day'], ['야간', 'c-night'], ['당직', 'c-duty'], ['복무·휴가', 'c-leave'], ['대기·추가', 'c-standby']];
      html = items.map(function (it) {
        return '<span class="lg"><span class="badge lg-badge ' + it[1] + '">' + it[0] + '</span></span>';
      }).join('');
      // 4조 달력의 작은 글씨(3조 당직 팀)는 팀별 글자색(--cp-t*)으로 구분됩니다.
      if (state.settings.mode === 'office') {
        html += '<span class="lg"><span class="cp-lg cp-t1">센1팀</span></span>' +
          '<span class="lg"><span class="cp-lg cp-t2">센2팀</span></span>' +
          '<span class="lg"><span class="cp-lg cp-t3">센3팀</span></span>';
      }
      html += '<span class="lg lg-note">· 비번·휴무는 달력 칸에 표시하지 않습니다</span>';
    }
    $('legend').innerHTML = html;
  }

  /* ------------------------------------------------------------------ *
   * 렌더: 월간 요약
   * ------------------------------------------------------------------ */
  function kvRow(label, value, cls) {
    return '<dt class="' + (cls || '') + '">' + label + '</dt><dd class="' + (cls || '') + '">' + value + '</dd>';
  }
  function kvSep() { return '<div class="sep"></div>'; }

  // v22 — 예상수당(월간 요약) 영역 상단의 월 이동 바: ‹ 2027년 1월 ›
  //   상단 달력의 월 선택과 늘 같은 view를 보고, 버튼을 누르면 changeMonth로 함께 이동합니다.
  function summaryMonthNavHtml() {
    return '<div class="sum-nav" role="group" aria-label="예상 수당 월 이동">' +
      '<button type="button" class="btn icon sum-nav-btn" data-sum-move="-1" aria-label="이전 달">‹</button>' +
      '<span class="sum-nav-label" id="sumMonthLabel">' + view.year + '년 ' + view.month + '월</span>' +
      '<button type="button" class="btn icon sum-nav-btn" data-sum-move="1" aria-label="다음 달">›</button>' +
      '</div>';
  }

  function renderSummary() {
    var res = monthResult();
    var s = state.settings;
    var el = $('summarySection');
    var html = summaryMonthNavHtml();
    if (res.mode === 'desk') {
      var d = res.desk;
      html += '<div class="sec-title"><h2>' + view.month + '월 예상 지급액</h2><small>' + res.rateYear + '년 · ' + esc(s.rank) + '</small></div>';
      html += '<div class="hero"><div class="label">내근 초과근무 예상 지급액</div><div class="amount">' + won(d.estimatedPay) + '</div><div class="sub">' + view.year + '년 ' + view.month + '월 · 참고용</div>' +
        (isProvisionalRateYear(res.rateYear) ? '<div class="hero-prov"><span class="prov-tag">' + PROV_LABEL + '</span><span class="hero-prov-note">' + res.rateYear + '년 단가는 잠정 적용 중입니다</span></div>' : '') + '</div>';
      // v23 — 시간 계산 표는 설명 아코디언과 같은 <details class="calc-help calc-time">로 감싸 기본 접힘으로 둡니다.
      html += '<details class="calc-help calc-time"><summary>시간 계산 보기</summary><div class="calc-help-body"><dl class="kv">' +
        kvRow('출근 기록', d.workDays + '일') +
        kvRow('월 초과근무 합계', C.minutesToText(d.totalOvertimeMin)) +
        kvRow('지급시간', d.paidHours + '시간', 'strong') +
        kvRow('시간당 단가 (시간외)', won(d.hourlyRate)) +
        '</dl></div></details>';
      html += '<details class="calc-help"><summary>계산 기준 · 안내 보기</summary><div class="calc-help-body">' +
        '<p class="disclaimer">지급시간 = 정액 10시간 + MIN(45시간, FLOOR(월 초과근무 분 ÷ 60))<br>초과근무 = MAX(0, MIN(퇴근, 09:00) − 출근) + MAX(0, 퇴근 − MAX(출근, 18:00)) − 공제분<br>실제 급여명세서와는 기관별 지침·반올림·절사 차이로 약간 다를 수 있습니다. 참고용으로만 사용하세요.</p>' +
        '</div></details>';
      el.innerHTML = html;
      return;
    }

    html += '<div class="sec-title"><h2>' + view.month + '월 예상 수당</h2><small>' + res.rateYear + '년 · ' + esc(s.rank) + ' · ' + esc(s.mode === 'office' ? '4조' : '3조') + '</small></div>';
    html += '<div class="hero"><div class="label">전체 수당 (초과 + 야간 + 휴일)</div><div class="amount">' + won(res.pay.total) + '</div><div class="sub">' + view.year + '년 ' + view.month + '월 · 10원 미만 절사 · 참고용</div>' +
      (isProvisionalRateYear(res.rateYear) ? '<div class="hero-prov"><span class="prov-tag">' + PROV_LABEL + '</span><span class="hero-prov-note">' + res.rateYear + '년 단가는 2026년과 동일하게 잠정 적용 중입니다</span></div>' : '') + '</div>';
    html += '<div class="pay-cards">' +
      '<div class="pay-card"><div class="label">초과근무수당</div><div class="value">' + won(res.pay.overtime) + '</div><div class="detail">' + res.overtimeHours + '시간 × ' + won(res.rate.overtime) + '</div></div>' +
      '<div class="pay-card"><div class="label">야간수당</div><div class="value">' + won(res.pay.night) + '</div><div class="detail">' + res.nightHours + '시간 × ' + won(res.rate.night) + '</div></div>' +
      '<div class="pay-card"><div class="label">휴일수당</div><div class="value">' + won(res.pay.holiday) + '</div><div class="detail">' + res.holidayWorkDays + '일 × ' + won(res.rate.holiday) + '</div></div>' +
      '</div>';

    // 기준 대비 부족 시간 — 초과근무가 0인 달에도 부족분을 부드럽게 안내(수당은 0원 유지)
    var deficitMin = res.overtimeMin < 0 ? -res.overtimeMin : 0;
    if (deficitMin > 0) {
      html += '<div class="ot-deficit" role="status">' +
        '<span class="ot-deficit-main">기준 대비 -' + esc(C.minutesToText(deficitMin)) + ' 부족</span>' +
        '<span class="ot-deficit-sub">초과수당 시작까지 ' + esc(C.minutesToText(deficitMin)) + ' 추가근무 필요</span>' +
        '</div>';
    }

    html += '<div class="subhead">근무일수 요약</div>' +
      '<div class="count-grid">' +
      '<div class="count-box"><div class="n">' + res.basicWorkDays + '일</div><div class="t">기본근무일수</div></div>' +
      '<div class="count-box day"><div class="n">' + res.dayShiftDays + '일</div><div class="t"><i class="cs" style="background:' + esc(shiftBg('day')) + '"></i>주간</div></div>' +
      '<div class="count-box night"><div class="n">' + res.nightShiftDays + '일</div><div class="t"><i class="cs" style="background:' + esc(shiftBg('night')) + '"></i>야간</div></div>' +
      '<div class="count-box duty"><div class="n">' + res.dutyShiftDays + '일</div><div class="t"><i class="cs" style="background:' + esc(shiftBg('duty')) + '"></i>당직</div></div>' +
      '<div class="count-box holiday"><div class="n">' + res.holidayWorkDays + '일</div><div class="t"><i class="cs" style="background:' + esc(shiftBg('duty')) + '"></i>휴일근무</div></div>' +
      '</div>';

    // v23 — 시간 계산 표를 설명 아코디언과 같은 <details class="calc-help calc-time">로 감싸 기본 접힘으로 둡니다.
    html += '<details class="calc-help calc-time"><summary>시간 계산 보기</summary><div class="calc-help-body"><dl class="kv">' +
      kvRow('기본근무시간 (기준)', fmtMin(res.basicWorkDays * 480) + ' (' + res.basicWorkDays + '일 × 480분)') +
      kvSep() +
      kvRow('교대근무 (주·야·당)', fmtMinBoth(res.baseWorkMin)) +
      kvRow('＋ 공동근무', '+' + fmtMinBoth(res.jointMin)) +
      kvRow('＋ 대기·추가근무', '+' + fmtMinBoth(res.extraMin)) +
      kvRow('− 복무·지각 차감', '−' + fmtMinBoth(res.lostMin), 'minus') +
      kvSep() +
      kvRow('총 실근무시간', fmtMinBoth(res.totalWorkedMin), 'strong') +
      kvRow('총 공제(기준)시간', fmtMinBoth(res.totalDeductMin), 'strong') +
      kvSep() +
      kvRow('초과근무 인정', res.overtimeMin < 0 ? ('0시간 (기준 대비 ' + fmtMin(deficitMin) + ' 부족)') : (res.overtimeHours + '시간 (' + comma(res.overtimeMin) + '분)'), 'total') +
      kvRow('야간 인정', res.nightHours + '시간 (' + res.nightDays + '일 × 8h)') +
      '</dl></div></details>';
    html += '<details class="calc-help"><summary>계산 기준 · 안내 보기</summary><div class="calc-help-body">' +
      '<p class="rate-line">기본근무시간 (기준) = 기본근무일수 ' + res.basicWorkDays + '일 × 480분(1일 8시간) · 총 공제(기준)시간 = (기본근무 ' + res.basicWorkDays + '일 + 휴일근무 ' + res.holidayWorkDays + '일 − 연가 등 ' + fmtDays(res.leaveDays) + '일) × 480분 − 지참·외출·조퇴 등 환산분 ' + res.partialCreditMin + '분</p>' +
      '<p class="rate-line">단가 · 시간외 ' + won(res.rate.overtime) + '/h · 야간 ' + won(res.rate.night) + '/h · 휴일 ' + won(res.rate.holiday) + '/일 (' + res.rateYear + '년 ' + esc(s.rank) + ')</p>' +
      '<p class="disclaimer">휴일근무: 휴일 09:00~18:00을 1분도 빠짐없이 근무해야 1일 인정(480분을 공제시간에 더해 초과근무와 이중 산정 방지). 1분이라도 빠지면 0일, 실제 근무분은 초과근무로 인정.<br>야간수당: 야간·당직 중 22:00~06:00을 1분도 빠짐없이 근무해야 8시간 인정.<br>실제 급여명세서와는 기관별 지침·소수점·절사 차이로 약간 다를 수 있습니다. 참고용으로만 사용하세요.</p>' +
      '</div></details>';
    el.innerHTML = html;
  }

  /* ------------------------------------------------------------------ *
   * 렌더: 연차 현황
   * ------------------------------------------------------------------ */
  function renderLeave() {
    var el = $('leaveSection');
    var s = state.settings;
    if (s.mode === 'desk') { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    var sum = C.annualLeaveSummary(view.year, {
      mode: s.mode, team: activeTeam(), data: state.data, annualGrant: s.annualGrant,
      centerSchedule: s.centerSchedule, officeSchedule: s.officeSchedule
    });
    var pct = sum.grant > 0 ? Math.min(100, Math.max(0, sum.used / sum.grant * 100)) : 0;
    el.innerHTML = '<div class="sec-title"><h2>' + view.year + '년 연차 현황</h2><small>연가만 집계 · 일·반일·시간 반영</small></div>' +
      '<div class="leave-grid">' +
      '<div class="leave-box"><div class="n">' + fmtDays(sum.grant) + '일</div><div class="t">부여</div></div>' +
      '<div class="leave-box"><div class="n">' + fmtDays(sum.used) + '일</div><div class="t">사용</div></div>' +
      '<div class="leave-box"><div class="n">' + fmtDays(sum.remaining) + '일</div><div class="t">잔여</div></div>' +
      '</div><div class="progress"><i style="width:' + pct + '%"></i></div>' +
      '<details class="calc-help"><summary>연가 차감 기준 보기</summary><div class="calc-help-body">' +
      '<p class="rate-line">부여일수는 ⚙ 설정에서 바꿀 수 있어요. 전일 연가는 주간·야간 1일(당직 2일), 반일은 0.5일(당직 1일), 시간 단위는 환산시간 ÷ 8시간으로 차감됩니다.</p>' +
      '</div></details>';
  }

  /* ------------------------------------------------------------------ *
   * 렌더: 이번 달 일정 목록
   * ------------------------------------------------------------------ */
  function eventWhen(o) {
    var wd = WEEKDAYS[C.dow(o.date)];
    var t = o.allDay ? '종일' : (o.start ? o.start + (o.end ? '~' + o.end : '') : '시간 미지정');
    return parseInt(o.date.slice(5, 7), 10) + '월 ' + parseInt(o.date.slice(8), 10) + '일 (' + wd + ') ' + t;
  }
  function renderEvents() {
    var el = $('eventsSection');
    var dates = C.monthDates(view.year, view.month);
    var list = C.expandEvents(state.events, dates[0], dates[dates.length - 1]);
    var html = '<div class="sec-title"><h2>이번 달 일정</h2><button type="button" class="btn sm primary" onclick="App.openEventForm(\'\',\'\')">＋ 일정 추가</button></div>';
    if (!list.length) {
      html += '<p class="empty">등록된 일정이 없습니다. 날짜를 눌러 그날 일정을 추가할 수도 있어요.</p>';
    } else {
      html += '<div class="evt-list">';
      list.forEach(function (o) {
        html += '<button type="button" class="evt-item" onclick="App.openEventForm(\'' + esc(o.id) + '\',\'' + o.date + '\')">' +
          '<i class="dot" style="background:' + (o.color ? esc(o.color) : 'var(--accent)') + '"></i>' +
          '<span class="body"><span class="title">' + esc(o.title) + '</span>' +
          '<span class="meta">' + esc(eventWhen(o)) + (o.repeat !== 'none' ? ' · ' + (o.repeat === 'weekly' ? '매주 반복' : '매월 반복') : '') + (o.memo ? ' · ' + esc(o.memo) : '') + '</span></span></button>';
      });
      html += '</div>';
    }
    el.innerHTML = html;
  }

  /* ------------------------------------------------------------------ *
   * 렌더 v20: 메인 핵심 정보(팀·계급·잠정 단가 · 3칸 카드 · 전환 안내 · 첫 사용 안내)
   * ------------------------------------------------------------------ */
  /* 지금 보고 있는 달의 예상 수당·연가·다음 근무를 월 선택 바로 아래 3칸 카드로 보여 줍니다. */
  function workingShiftOf(date) {
    var s = state.settings;
    if (s.mode === 'desk') {
      var holidays = C.mergeHolidays(s.extraHolidays);
      return (!C.isWeekend(date) && !C.isHoliday(date, holidays)) ? '주' : null;
    }
    var sh = C.getShift(date, s.mode, activeTeam(), schedOf());
    return (sh === '주' || sh === '야' || sh === '당') ? sh : null;
  }
  /* 오늘(실제 날짜)부터 가장 가까운 근무일 — 오늘이 근무일이면 '오늘 주간'처럼 표시 */
  function nextWorkInfo() {
    var today = todayStr();
    for (var i = 0; i < 400; i++) {
      var date = C.addDays(today, i);
      var sh = workingShiftOf(date);
      if (sh) {
        var lbl = C.SHIFT_LABELS[sh];
        return {
          date: date, shift: sh, label: lbl, isToday: i === 0,
          main: (i === 0 ? '오늘 ' : dateMD(date) + ' ') + lbl,
          sub: dateKoMD(date) + ' (' + WEEKDAYS[C.dow(date)] + ')'
        };
      }
    }
    return null;
  }
  function renderToolbarMeta() {
    var el = $('toolbarMeta'); if (!el) return;
    var s = state.settings, res = monthResult();
    var modeTxt = MODE_LABELS[s.mode] || '4조';
    var teamTxt = s.mode === 'desk' ? '내근' : activeTeam() + '팀';
    el.innerHTML = '<span class="tm-main" aria-label="현재 적용 중인 근무 형태와 계급">' + esc(modeTxt) + ' · ' + esc(teamTxt) + ' · ' + esc(s.rank) + '</span>' +
      (isProvisionalRateYear(res.rateYear) ? '<span class="prov-tag">' + PROV_LABEL + '</span>' : '');
  }
  function renderQuickStrip() {
    var el = $('quickStrip'); if (!el) return;
    var s = state.settings, res = monthResult();
    var prov = isProvisionalRateYear(res.rateYear);
    var isDesk = res.mode === 'desk';
    var payLbl = isDesk ? '이번 달 예정 지급액' : '이번 달 예상 수당';
    var payVal = won(isDesk ? (res.desk ? res.desk.estimatedPay : 0) : res.pay.total);
    var paySub = view.year + '년 ' + view.month + '월' + (prov ? ' · <b class="qs-prov">' + PROV_LABEL + '</b>' : '');
    var leaveVal, leaveSub;
    if (isDesk) { leaveVal = '—'; leaveSub = '내근 모드'; }
    else {
      var sum = C.annualLeaveSummary(view.year, {
        mode: s.mode, team: activeTeam(), data: state.data, annualGrant: s.annualGrant,
        centerSchedule: s.centerSchedule, officeSchedule: s.officeSchedule
      });
      leaveVal = fmtDays(sum.remaining) + '일';
      leaveSub = '사용 ' + fmtDays(sum.used) + '일';
    }
    var nw = nextWorkInfo();
    var nextVal = nw ? nw.main : '—';
    var nextSub = nw ? nw.sub : '근무 일정 없음';
    el.innerHTML =
      '<div class="qs-card qs-pay"><div class="qs-label">' + payLbl + '</div><div class="qs-value">' + payVal + '</div><div class="qs-sub">' + paySub + '</div></div>' +
      '<div class="qs-card qs-leave"><div class="qs-label">남은 연가</div><div class="qs-value">' + esc(leaveVal) + '</div><div class="qs-sub">' + esc(leaveSub) + '</div></div>' +
      '<div class="qs-card qs-next"><div class="qs-label">다음 근무</div><div class="qs-value">' + esc(nextVal) + '</div><div class="qs-sub">' + esc(nextSub) + '</div></div>';
  }
  /* 보고 있는 달에 교대근무 전환일이 있으면 전환 전후를 나란히 보여 줍니다. */
  function renderTransitionGuide() {
    var el = $('transitionGuide'); if (!el) return;
    var s = state.settings, mode = s.mode;
    var os = C.normalizeOfficeSchedule(s.officeSchedule);
    var anchor = os.anchorDate;
    var anchorYM = anchor.slice(0, 7);
    if (mode === 'desk' || (view.year + '-' + pad2(view.month)) !== anchorYM) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    var sched = schedOf(), team = activeTeam();
    var patLabel = C.OFFICE_PATTERN_LABELS[os.pattern] || '주야비휴';
    var prev = C.addDays(anchor, -1);
    var prevWD = WEEKDAYS[C.dow(prev)], ancWD = WEEKDAYS[C.dow(anchor)];
    var preMy = C.getShift(prev, 'center', team, sched);
    var beforeTxt = '~ ' + dateMD(prev) + '(' + prevWD + ') · 3조 당비비 (' + centerOrderText() + ') · ' +
      dateMD(prev) + ' ' + team + '팀 ' + (C.SHIFT_LABELS[preMy] || preMy) + (mode === 'office' && team === 4 ? ' (4팀은 전환 후 편성)' : '');
    var afterTxt, mineTxt, k, dd;
    if (mode === 'office') {
      var order = os.pattern === 'dbbb' ? ['당', '비'] : ['주', '야', '비', '휴'];
      var groups = order.map(function (sh) {
        var ts = [1, 2, 3, 4].filter(function (t) { return C.getShift(anchor, 'office', t, sched) === sh; });
        return ts.length ? C.SHIFT_LABELS[sh] + ' ' + ts.join('·') + '팀' : null;
      }).filter(Boolean);
      afterTxt = dateMD(anchor) + '(' + ancWD + ')~ · 4조 ' + patLabel + ' · ' + dateMD(anchor) + ' ' + groups.join(' · ');
      var seq = [dateMD(prev) + ' ' + (C.SHIFT_LABELS[preMy] || preMy) + ' (전환 전)'];
      for (k = 0; k < 4; k++) {
        dd = C.addDays(anchor, k);
        var sv = C.getShift(dd, 'office', team, sched);
        seq.push(dateMD(dd) + ' ' + (C.SHIFT_LABELS[sv] || sv));
      }
      mineTxt = '내 근무(' + team + '팀): ' + seq.join(' → ');
    } else {
      var postMy = C.getShift(anchor, 'center', team, sched);
      afterTxt = dateMD(anchor) + '(' + ancWD + ')~ · 3조는 그대로 당비비 (' + dateMD(anchor) + ' ' + team + '팀 ' + (C.SHIFT_LABELS[postMy] || postMy) + ') · 4조는 이날부터 ' + patLabel + ' 시작';
      var seq2 = [dateMD(prev) + ' ' + (C.SHIFT_LABELS[preMy] || preMy) + ' (전환 전)'];
      for (k = 0; k < 3; k++) {
        dd = C.addDays(anchor, k);
        var sv2 = C.getShift(dd, 'center', team, sched);
        seq2.push(dateMD(dd) + ' ' + (C.SHIFT_LABELS[sv2] || sv2));
      }
      mineTxt = '내 근무(3조 ' + team + '팀): ' + seq2.join(' → ');
    }
    el.innerHTML = '<div class="tg-title">교대근무 전환 안내 · ' + esc(anchor + ' (' + ancWD + ')') + '</div>' +
      '<div class="tg-row"><span class="tg-tag tg-before">전환 전</span><span class="tg-text">' + esc(beforeTxt) + '</span></div>' +
      '<div class="tg-row"><span class="tg-tag tg-after">전환 후</span><span class="tg-text">' + esc(afterTxt) + '</span></div>' +
      '<div class="tg-mine">' + esc(mineTxt) + '</div>';
  }
  /* 처음 사용하는 분께만 보이는 안내 배너 (설정 ① 내 정보에서 계급·근무팀 확인) */
  function renderOnboard() {
    var el = $('onboardBanner'); if (!el) return;
    if (!firstVisit || onboardDismissed()) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    var s = state.settings;
    var teamTxt = s.mode === 'desk' ? '내근' : activeTeam() + '팀';
    el.innerHTML = '<div class="onboard-card">' +
      '<div class="ob-text"><b>처음 사용하시나요?</b> ⚙ 설정 → <b>① 내 정보</b>에서 <b>계급</b>과 <b>소속 근무팀</b>을 먼저 확인해 보세요. 지금은 <b>' + esc(MODE_LABELS[s.mode] || '4조') + ' · ' + esc(teamTxt) + ' · ' + esc(s.rank) + '</b>으로 계산하고 있어요.</div>' +
      '<div class="ob-actions"><button type="button" class="btn sm primary" onclick="App.openSettingsGroup(\'info\')">내 정보 확인</button>' +
      '<button type="button" class="btn sm" onclick="App.dismissOnboard()">닫기</button></div></div>';
  }
  function dismissOnboard() { try { localStorage.setItem(ONBOARD_KEY, 'done'); } catch (e) { } renderOnboard(); }

  function render() {
    applyTheme();
    applyColors();
    renderTabs(); renderTeamChips(); renderMonthLabel(); renderCounterpart();
    renderToolbarMeta(); renderQuickStrip(); renderOnboard();
    renderCalendar(); renderLegend(); renderTransitionGuide(); renderSummary(); renderLeave(); renderEvents();
  }

  /* ------------------------------------------------------------------ *
   * 날짜 상세 모달
   * ------------------------------------------------------------------ */
  function dayTitle(date) {
    var d = C.computeDay(date, getCtx());
    var hol = d.holidayLabel;
    return parseInt(date.slice(5, 7), 10) + '월 ' + parseInt(date.slice(8), 10) + '일 (' + WEEKDAYS[C.dow(date)] + ')' + (hol ? ' · ' + hol : '');
  }

  function scopeText(e, sp) {
    if (!sp) return '';
    if (sp.scope === '전일') return '전일';
    if (sp.scope === '반일') return '반일(' + sp.half + ')';
    return (e.start || '') + '~' + (e.end || '');
  }

  function attendanceListHtml(date, d, daily) {
    var items = daily.attendance || [];
    var html = '<div class="sec"><div class="sec-top"><h3>복무사항</h3><button type="button" class="btn sm" onclick="App.showAttendanceForm(\'' + date + '\')">＋ 추가</button></div>';
    if (!items.length) {
      html += '<p class="hint">연가·특별휴가·교육·출장·지참·지각·외출·조퇴·반가 등을 기록하면 실근무시간과 공제에 자동 반영됩니다.</p>';
    } else {
      items.forEach(function (e) {
        var sp = C.attendanceSpec(e, d.shift);
        var meta = sp ? ('실제 ' + fmtMinBoth(sp.actualMin) + ' · 환산 ' + fmtMinBoth(sp.creditMin) +
          (sp.leaveDays ? ' · 공제 ' + fmtDays(sp.leaveDays) + '일' : '') +
          (sp.useDays ? ' · 연차 ' + fmtDays(sp.useDays) + '일' : '')) : '근무일에만 적용됩니다';
        if (e.reason) meta += ' · ' + e.reason;
        html += '<div class="item-row"><div class="main"><div class="t1"><span class="tag leave">' + esc(e.type) + '</span>' + esc(scopeText(e, sp)) + '</div>' +
          '<div class="t2">' + esc(meta) + '</div></div>' +
          '<div class="acts"><button type="button" class="btn sm" onclick="App.showAttendanceForm(\'' + date + '\',\'' + esc(e.id) + '\')">수정</button>' +
          '<button type="button" class="btn sm danger" onclick="App.deleteAttendance(\'' + date + '\',\'' + esc(e.id) + '\')">삭제</button></div></div>';
      });
    }
    return html + '</div>';
  }

  function jointSecHtml(date, d) {
    var daily = state.data[date] || {};
    var override = daily.jointOverride || 'auto';
    var autoTxt = d.jointAuto > 0 ? '+' + d.jointAuto + '분 인정' : '0분 (미인정)';
    var reason = d.jointReasons && d.jointReasons.length ? d.jointReasons.join(' / ') : '';
    var seg = ['auto', 'yes', 'no'].map(function (v) {
      var lbl = v === 'auto' ? '자동' : (v === 'yes' ? '인정' : '미인정');
      return '<button type="button" class="' + (override === v ? 'on' : '') + '" onclick="App.setJointOverride(\'' + date + '\',\'' + v + '\')">' + lbl + '</button>';
    }).join('');
    var ht = handoverTimes();
    var hint = ht
      ? '정시 출근(주간·당직 ' + ht.dayStart + ' / 야간 ' + ht.nightStart + ')일 때만 인정. 지참·지각·반가(오전)·휴가·교육·출장, 전날 야간·당직 연속근무, 조기출근이 인수인계 시간대(' + ht.dayRange + ' / ' + ht.nightRange + ')와 겹치면 자동 0분.'
      : '공동근무 설정이 0분이라 자동 인정하지 않습니다. 설정에서 공동근무(분)를 바꾸면 인수인계 시간대와 함께 달라집니다.';
    return '<div class="sec"><div class="sec-top"><h3>공동근무 (인수인계 ' + (+state.settings.jointMinutes || 0) + '분)</h3></div>' +
      '<p class="hint">자동 판정: <b>' + autoTxt + '</b>' + (reason ? ' — ' + esc(reason) : '') + '</p>' +
      '<div class="seg" role="group" aria-label="공동근무 인정 여부">' + seg + '</div>' +
      '<p class="hint">' + hint + '</p></div>';
  }

  function extraListHtml(date, d, daily) {
    var items = daily.extra || [];
    var off = !(d.shift === '주' || d.shift === '야' || d.shift === '당');
    var title = off ? '비번일 시간외근무' : '대기·추가근무';
    var html = '<div class="sec"><div class="sec-top"><h3>' + title + '</h3><button type="button" class="btn sm" onclick="App.showExtraForm(\'' + date + '\')">＋ 추가</button></div>';
    if (!items.length) {
      html += '<p class="hint">' + (off ? '비번·휴무일에 들어간 시간외근무를 기록합니다.' : '조기출근·대기근무 등 편성 외 근무를 시간대나 분으로 기록합니다.') + '</p>';
    } else {
      items.forEach(function (x) {
        var sp = C.extraSpec(x);
        var range = (x.start && x.end) ? (x.start + '~' + x.end) : '분 직접입력';
        html += '<div class="item-row"><div class="main"><div class="t1"><span class="tag standby">' + esc(title) + '</span>' + esc(range) + '</div>' +
          '<div class="t2">' + (sp ? sp.minutes + '분' : '0분') + (x.memo ? ' · ' + esc(x.memo) : '') + '</div></div>' +
          '<div class="acts"><button type="button" class="btn sm" onclick="App.showExtraForm(\'' + date + '\',\'' + esc(x.id) + '\')">수정</button>' +
          '<button type="button" class="btn sm danger" onclick="App.deleteExtra(\'' + date + '\',\'' + esc(x.id) + '\')">삭제</button></div></div>';
      });
    }
    return html + '</div>';
  }

  function eventsSecHtml(date) {
    var list = C.expandEvents(state.events, date, date);
    var shift = getShiftForDate(date);
    var html = '<div class="sec"><div class="sec-top"><h3>일정</h3><button type="button" class="btn sm" onclick="App.openEventForm(\'\',\'' + date + '\')">＋ 추가</button></div>';
    if (!list.length) html += '<p class="hint">그날의 일정이 없습니다.</p>';
    list.forEach(function (o) {
      var overlap = shift ? C.eventOverlapsShift(o, shift) : false;
      var time = o.allDay ? '종일' : (o.start ? o.start + (o.end ? '~' + o.end : '') : '');
      html += '<div class="item-row"><div class="main"><div class="t1"><i class="dot" style="display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:5px;background:' + (o.color ? esc(o.color) : 'var(--accent)') + '"></i>' + esc(o.title) +
        (overlap ? ' <span class="tag night">근무 겹침</span>' : '') +
        (o.repeat !== 'none' ? ' <span class="tag muted">' + (o.repeat === 'weekly' ? '매주' : '매월') + '</span>' : '') + '</div>' +
        '<div class="t2">' + esc(time) + (o.memo ? ' · ' + esc(o.memo) : '') + '</div></div>' +
        '<div class="acts"><button type="button" class="btn sm" onclick="App.openEventForm(\'' + esc(o.id) + '\',\'' + o.date + '\')">수정</button></div></div>';
    });
    return html + '</div>';
  }

  function dayCalcHtml(d) {
    var pills = '';
    if (d.shift === '주' || d.shift === '당') {
      pills += '<span class="pill ' + (d.holidayWork ? 'on' : 'off') + '">' + (d.isHoliday ? '휴일근무 ' + (d.holidayWork ? '인정 1일' : '미인정') : '휴일 아님') + '</span>';
    }
    if (d.shift === '야' || d.shift === '당') {
      pills += '<span class="pill ' + (d.nightHours ? 'night-on' : 'off') + '">야간 ' + (d.nightHours ? '인정 8시간' : '미인정') + '</span>';
    }
    return '<div class="sec"><h3>' + esc(dateKoMD(d.date)) + ' 근무 계산</h3><div class="calc-lines">' +
      '<div class="cl"><span>기본근무</span><span>' + fmtMinBoth(d.baseMin) + '</span></div>' +
      '<div class="cl"><span>− 복무·지각 차감</span><span>' + fmtMinBoth(d.lostMin) + '</span></div>' +
      '<div class="cl"><span>＋ 공동근무</span><span>' + fmtMinBoth(d.jointMin) + '</span></div>' +
      '<div class="cl"><span>＋ 대기·추가근무</span><span>' + fmtMinBoth(d.extraMin) + '</span></div>' +
      '<div class="cl total"><span>총 실근무</span><span>' + C.minutesToText(d.workedMin) + '</span></div></div>' +
      (pills ? '<div class="pills">' + pills + '</div>' : '') + '</div>';
  }

  function renderDayModal(date) {
    modalCtx.day = date;
    var ctx = getCtx();
    var d = C.computeDay(date, ctx);
    var daily = state.data[date] || {};
    var mode = state.settings.mode;
    var body = '<div class="day-head">';

    if (mode === 'desk') {
      if (d.shift === '주') {
        body += '<span class="badge big shift-주">주간</span><span class="time">09:00~18:00 · 기본 8시간</span><span class="cp-line">내근 근무자</span>';
      } else {
        body += '<span class="badge big shift-휴">' + esc(d.label) + '</span><span class="cp-line">내근 근무자</span>';
        if (d.holidayLabel) body += '<span class="cp-line">공휴일 · ' + esc(d.holidayLabel) + '</span>';
      }
    } else if (d.shift === '주' || d.shift === '야' || d.shift === '당') {
      var leaveLabel = fullLeaveLabel(d);
      if (leaveLabel) {
        // v21: 전일 복무일 — 큰 배지는 복무 배지, 옆에 원래 근무 정보를 보조 텍스트로
        body += '<span class="badge big shift-leave">' + esc(leaveLabel) + '</span><span class="time">원래 ' + esc(d.label) + ' · ' + C.shiftTimeText(d.shift) + ' · 기본 ' + (d.baseMin / 60) + '시간</span>';
      } else {
        body += '<span class="badge big shift-' + d.shift + '">' + d.label + '</span><span class="time">' + C.shiftTimeText(d.shift) + ' · 기본 ' + (d.baseMin / 60) + '시간</span>';
      }
      var cp = C.getCounterpart(date, mode, schedOf());
      if (cp.text) body += '<span class="cp-line' + (cp.type === 'center' ? ' cp-t' + cp.centerTeam : '') + '">' + esc(cp.text) + '</span>';
    } else {
      body += '<span class="badge big shift-' + d.shift + '">' + d.label + '</span>';
      var cp2 = C.getCounterpart(date, mode, schedOf());
      if (cp2.text) body += '<span class="cp-line' + (cp2.type === 'center' ? ' cp-t' + cp2.centerTeam : '') + '">' + esc(cp2.text) + '</span>';
    }
    if (d.holidayLabel && !(mode === 'desk')) body += '<span class="cp-line">공휴일 · ' + esc(d.holidayLabel) + '</span>';
    body += '</div>';

    if (mode === 'desk') {
      var dk = daily.desk || {};
      body += '<form class="stack" onsubmit="App.saveDesk(event,\'' + date + '\')">' +
        '<div class="row2"><div class="field"><label for="dkIn">출근</label><input id="dkIn" name="in" type="time" required value="' + esc(dk.in || '09:00') + '"></div>' +
        '<div class="field"><label for="dkOut">퇴근</label><input id="dkOut" name="out" type="time" required value="' + esc(dk.out || '18:00') + '"></div></div>' +
        '<div class="field"><label for="dkDeduct">초과근무 공제(분)</label><input id="dkDeduct" name="deductMin" type="number" min="0" max="1440" step="10" value="' + (dk.deductMin || 0) + '"></div>' +
        '<div class="field"><label for="dkMemo">메모</label><input id="dkMemo" name="memo" type="text" maxlength="80" value="' + esc(dk.memo || '') + '" placeholder="근무 내용 메모"></div>' +
        '<p class="hint">초과근무 = MAX(0, MIN(퇴근, 09:00) − 출근) + MAX(0, 퇴근 − MAX(출근, 18:00)) − 공제분</p>' +
        '<div class="row-actions"><button type="submit" class="btn primary">저장</button>' +
        (daily.desk ? '<button type="button" class="btn danger" onclick="App.deleteDesk(\'' + date + '\')">기록 삭제</button>' : '') + '</div></form>';
      if (d.desk) {
        body += '<div class="sec"><h3>계산 결과</h3><div class="calc-lines">' +
          '<div class="cl"><span>조기출근 (' + esc(d.desk.in) + ' → 09:00)</span><span>' + d.desk.early + '분</span></div>' +
          '<div class="cl"><span>잔업 (18:00 → ' + esc(d.desk.out) + ')</span><span>' + d.desk.late + '분</span></div>' +
          '<div class="cl"><span>공제</span><span>−' + d.desk.deductMin + '분</span></div>' +
          '<div class="cl total"><span>초과근무</span><span>' + C.minutesToText(d.desk.total) + '</span></div></div></div>';
      }
      body += eventsSecHtml(date);
      $('modalBody').innerHTML = body;
      return;
    }

    var working = (d.shift === '주' || d.shift === '야' || d.shift === '당');
    if (working) {
      body += attendanceListHtml(date, d, daily);
      body += jointSecHtml(date, d);
      body += extraListHtml(date, d, daily);
      body += eventsSecHtml(date);
      body += dayCalcHtml(d);
    } else {
      body += '<div class="sec"><p class="hint">근무일이 아닙니다' + (d.shift === '미' ? ' (' + esc(C.normalizeOfficeSchedule(state.settings.officeSchedule).anchorDate) + ' 전 4팀은 편성 전)' : '') + '. 비번일 시간외근무만 기록할 수 있어요.</p></div>';
      body += extraListHtml(date, d, daily);
      body += eventsSecHtml(date);
      if (d.extraMin > 0) body += '<div class="sec"><h3>' + esc(dateKoMD(d.date)) + ' 근무 계산</h3><div class="calc-lines"><div class="cl total"><span>비번일 시간외근무</span><span>' + C.minutesToText(d.extraMin) + '</span></div></div></div>';
    }
    body += '<form class="stack" onsubmit="App.saveMemo(event,\'' + date + '\')"><div class="field"><label for="dayMemo">메모</label>' +
      '<textarea id="dayMemo" name="memo" maxlength="300" placeholder="그날의 메모 (선택)">' + esc(daily.memo || '') + '</textarea></div>' +
      '<button type="submit" class="btn sm">메모 저장</button></form>';

    $('modalBody').innerHTML = body;
  }

  function showDayView(date) {
    renderDayModal(date);
    $('modalTitle').textContent = dayTitle(date);
    openModal($('modalTitle').textContent);
  }

  function openDay(date) {
    modalCtx.eventFromDay = null;
    showDayView(date);
    openModal(dayTitle(date));
  }

  /* ------------------------------------------------------------------ *
   * 복무 추가/수정 폼
   * ------------------------------------------------------------------ */
  function attendanceHint(type, scopeVal) {
    var parts = [];
    if (scopeVal === '전일') parts.push('전일: 당직 2일 / 주간·야간 1일 공제 · 환산시간은 당직 최대 960분, 주·야 최대 480분');
    else if (scopeVal.indexOf('반일') === 0) parts.push('반일: 당직 1일 / 주간·야간 0.5일 공제 · 환산 최대 480분');
    else parts.push('시간 단위: 입력한 시작~종료 시각 중 근무 구간만 차감(야간·당직의 09:00 이전 시각은 익일) · 환산 최대 480분');
    if (type === '지참' || type === '지각') parts.push('빠진 시간대를 입력하세요(예: 09:00~09:30). 공동근무는 인정되지 않아요.');
    if (type === '반가(오전)') parts.push('오전 절반(주간 09:00~13:30 / 야간 18:00~01:30 / 당직 09:00~21:00)을 차감하고 공동근무는 0분입니다.');
    if (type === '연가') parts.push('연차 사용일수에 자동 반영됩니다.');
    return parts.join(' · ');
  }

  function showAttendanceForm(date, id) {
    var shift = getShiftForDate(date);
    if (!shift || !C.SHIFT_MIN[shift]) { toast('근무일(주간·야간·당직)에만 복무를 기록할 수 있습니다'); return; }
    modalCtx.day = date;
    var daily = state.data[date] || {};
    var entry = null;
    (daily.attendance || []).forEach(function (e) { if (e.id === id) entry = e; });
    var type = entry ? entry.type : '연가';
    var scopeVal = '전일';
    if (entry) {
      if (entry.type === '반가(오전)') scopeVal = '반일|오전';
      else if (entry.type === '반가(오후)') scopeVal = '반일|오후';
      else if (entry.scope === '반일') scopeVal = '반일|' + (entry.half || '오전');
      else if (entry.scope === '시간') scopeVal = '시간';
    }
    var typeOpts = C.ATTENDANCE_TYPES.map(function (t) {
      return '<option' + (t === type ? ' selected' : '') + '>' + esc(t) + '</option>';
    }).join('');
    var scopeOpts = ['전일', '반일|오전', '반일|오후', '시간'].map(function (v) {
      return '<option value="' + v + '"' + (v === scopeVal ? ' selected' : '') + '>' + SCOPE_LABELS[v] + '</option>';
    }).join('');
    var shiftStart = (shift === '야') ? '18:00' : '09:00';
    var defStart = entry && entry.start ? entry.start : shiftStart;
    var defEnd = entry && entry.end ? entry.end : C.minToHHMM((C.toMin(shiftStart) + 60) % 1440);
    var body = '<form class="stack" onsubmit="App.saveAttendance(event,\'' + date + '\',' + (entry ? '\'' + esc(entry.id) + '\'' : 'null') + ')">' +
      '<div class="row2"><div class="field"><label for="attType">구분</label><select id="attType" onchange="App.syncAttendanceForm()">' + typeOpts + '</select></div>' +
      '<div class="field"><label for="attScope">근무 구분</label><select id="attScope" onchange="App.syncAttendanceForm()">' + scopeOpts + '</select></div></div>' +
      '<div class="row2" id="attTimeRow"><div class="field"><label for="attStart">시작 시각</label><input id="attStart" type="time" value="' + esc(defStart) + '" oninput="App.updateAttPreview()"></div>' +
      '<div class="field"><label for="attEnd">종료 시각</label><input id="attEnd" type="time" value="' + esc(defEnd) + '" oninput="App.updateAttPreview()"></div></div>' +
      '<div class="field"><label for="attReason">사유 메모</label><input id="attReason" type="text" maxlength="80" value="' + esc(entry ? entry.reason || '' : '') + '" placeholder="예: 병원 방문"></div>' +
      '<p class="hint" id="attHint"></p>' +
      '<div class="preview-box" id="attPreview" aria-live="polite"></div>' +
      '<div class="row-actions sticky-actions"><button type="submit" class="btn primary">저장</button><button type="button" class="btn" onclick="App.backToDay()">취소</button>' +
      (entry ? '<button type="button" class="btn danger" onclick="App.deleteAttendance(\'' + date + '\',\'' + esc(entry.id) + '\')">삭제</button>' : '') + '</div></form>';
    $('modalBody').innerHTML = body;
    $('modalTitle').textContent = (entry ? '복무 수정' : '복무 추가') + ' · ' + parseInt(date.slice(5, 7), 10) + '/' + parseInt(date.slice(8), 10);
    openModal($('modalTitle').textContent);
    syncAttendanceForm();
  }

  function syncAttendanceForm() {
    var typeSel = $('attType'), scopeSel = $('attScope');
    if (!typeSel || !scopeSel) return;
    var type = typeSel.value;
    var opts = Array.prototype.slice.call(scopeSel.options);
    opts.forEach(function (o) { o.disabled = false; });
    if (type === '반가(오전)') {
      opts.forEach(function (o) { o.disabled = o.value !== '반일|오전'; });
      scopeSel.value = '반일|오전';
    } else if (type === '반가(오후)') {
      opts.forEach(function (o) { o.disabled = o.value !== '반일|오후'; });
      scopeSel.value = '반일|오후';
    } else if (C.TIME_ONLY_TYPES.indexOf(type) >= 0) {
      opts.forEach(function (o) { o.disabled = o.value !== '시간'; });
      scopeSel.value = '시간';
    } else if (scopeSel.options[scopeSel.selectedIndex] && scopeSel.options[scopeSel.selectedIndex].disabled) {
      scopeSel.value = '전일';
    }
    var isTime = scopeSel.value === '시간';
    var st = $('attStart'), en = $('attEnd');
    if (st) st.disabled = !isTime;
    if (en) en.disabled = !isTime;
    /* v20 — 전일·반일 휴가는 시간 입력란이 필요 없으므로 숨기고, 시간 단위일 때만 보입니다. */
    if ($('attTimeRow')) $('attTimeRow').hidden = !isTime;
    if (isTime && st && !st.value) {
      var shift = getShiftForDate(modalCtx.day);
      var ss = shift === '야' ? '18:00' : '09:00';
      st.value = ss;
      if (en) en.value = C.minToHHMM((C.toMin(ss) + 60) % 1440);
    }
    if ($('attHint')) $('attHint').textContent = attendanceHint(type, scopeSel.value);
    updateAttPreview();
  }

  /* v20 — 복무 폼의 '저장하면' 미리보기: 실제/환산 시간·공제 일수·연차 사용일수 */
  function updateAttPreview() {
    var el = $('attPreview'); if (!el) return;
    var typeEl = $('attType'), scopeEl = $('attScope');
    if (!typeEl || !scopeEl) return;
    var shift = getShiftForDate(modalCtx.day);
    var parts = scopeEl.value.split('|');
    var scope = parts[0], half = parts[1] || '오전';
    var entry = {
      type: typeEl.value, scope: scope, half: scope === '반일' ? half : null,
      start: scope === '시간' && $('attStart') ? $('attStart').value : '',
      end: scope === '시간' && $('attEnd') ? $('attEnd').value : ''
    };
    var sp = C.attendanceSpec(entry, shift);
    if (!sp) {
      el.innerHTML = '<div class="pv-warn">근무 구간(' + esc(C.shiftTimeText(shift)) + ') 안에 들어오도록 시작·종료 시각을 확인하세요.</div>';
      return;
    }
    var lines = ['실제 <b>' + esc(fmtMinBoth(sp.actualMin)) + '</b> · 환산 <b>' + esc(fmtMinBoth(sp.creditMin)) + '</b>'];
    if (sp.leaveDays) lines.push('공제 ' + esc(fmtDays(sp.leaveDays)) + '일');
    if (sp.useDays) lines.push('연차 ' + esc(fmtDays(sp.useDays)) + '일 사용');
    el.innerHTML = '<div class="pv-title">저장하면</div>' + lines.map(function (ln) { return '<div class="pv-line">' + ln + '</div>'; }).join('');
  }

  function saveAttendance(evt, date, id) {
    evt.preventDefault();
    var type = $('attType').value;
    var scopeVal = $('attScope').value;
    var parts = scopeVal.split('|');
    var scope = parts[0];
    var half = parts[1] || '오전';
    var start = $('attStart').value, end = $('attEnd').value;
    var reason = $('attReason').value.trim();
    var shift = getShiftForDate(date);
    if (!shift || !C.SHIFT_MIN[shift]) { toast('근무일에만 기록할 수 있습니다'); return; }
    var entry = { id: id || uid(), type: type, scope: scope, half: scope === '반일' ? half : null, start: scope === '시간' ? start : '', end: scope === '시간' ? end : '', reason: reason };
    if (scope === '시간') {
      var sp = C.attendanceSpec(entry, shift);
      if (!sp) { toast('근무 구간(' + C.shiftTimeText(shift) + ') 안에 들어오도록 시작·종료 시각을 확인하세요'); return; }
    }
    var daily = ensureDaily(date);
    daily.attendance = daily.attendance || [];
    if (id) {
      var found = false;
      daily.attendance = daily.attendance.map(function (e) { if (e.id === id) { found = true; return entry; } return e; });
      if (!found) daily.attendance.push(entry);
    } else daily.attendance.push(entry);
    save();
    toast('복무사항을 저장했습니다');
    render();
    showDayView(date);
  }

  function deleteAttendance(date, id) {
    askYesNo('이 복무 기록을 삭제할까요?', { okText: '삭제', danger: true }).then(function (ok) {
      if (!ok) return;
      var daily = state.data[date]; if (!daily || !daily.attendance) return;
      daily.attendance = daily.attendance.filter(function (e) { return e.id !== id; });
      cleanupDaily(date); save(); render();
      if (modalEl().open && modalCtx.day === date) showDayView(date); else closeModal();
      toast('삭제했습니다');
    });
  }

  /* ------------------------------------------------------------------ *
   * 대기·추가근무 폼
   * ------------------------------------------------------------------ */
  function extraHandoverHint() {
    var ht = handoverTimes();
    if (!ht) return '공동근무 0분 설정이라 인수인계 겹침은 따지지 않음';
    return '인수인계 시간대(' + ht.dayRange + ' / ' + ht.nightRange + ')와 겹치면 공동근무는 0분';
  }

  function showExtraForm(date, id) {
    modalCtx.day = date;
    var daily = state.data[date] || {};
    var entry = null;
    (daily.extra || []).forEach(function (x) { if (x.id === id) entry = x; });
    var mode = entry ? (entry.mode === 'minutes' || (!entry.start || !entry.end) ? 'minutes' : 'time') : 'time';
    var body = '<form class="stack" onsubmit="App.saveExtra(event,\'' + date + '\',' + (entry ? '\'' + esc(entry.id) + '\'' : 'null') + ')">' +
      '<div class="field"><span class="lbl">입력 방식</span><div class="seg" role="group" aria-label="입력 방식">' +
      '<button type="button" id="exModeTime" class="' + (mode === 'time' ? 'on' : '') + '" onclick="App.setExtraMode(\'time\')">시간대(시작~종료)</button>' +
      '<button type="button" id="exModeMin" class="' + (mode === 'minutes' ? 'on' : '') + '" onclick="App.setExtraMode(\'minutes\')">분 직접 입력</button>' +
      '</div><input type="hidden" id="exMode" value="' + mode + '"></div>' +
      '<div class="field"><span class="lbl">빠른 입력</span><div class="preset-row preset-row3" role="group" aria-label="빠른 입력">' +
      '<button type="button" id="exQuick30" class="btn preset" onclick="App.applyExtraMinutes(30)">30분</button>' +
      '<button type="button" id="exQuick60" class="btn preset" onclick="App.applyExtraMinutes(60)">1시간</button>' +
      '<button type="button" id="exQuick120" class="btn preset" onclick="App.applyExtraMinutes(120)">2시간</button>' +
      '</div></div>' +
      '<div class="field"><span class="lbl">빠른 선택</span><div class="preset-row" role="group" aria-label="빠른 선택">' +
      '<button type="button" id="exPresetDay" class="btn preset" onclick="App.applyExtraPreset(\'day\')">주간 (9시간)</button>' +
      '<button type="button" id="exPresetNight" class="btn preset" onclick="App.applyExtraPreset(\'night\')">야간 (15시간)</button>' +
      '</div></div>' +
      '<div class="row2" id="exRange" ' + (mode === 'minutes' ? 'hidden' : '') + '>' +
      '<div class="field"><label for="exStart">시작 시각</label><input id="exStart" type="time" value="' + esc(entry && entry.start ? entry.start : '') + '" oninput="App.updateExtraPreview()"></div>' +
      '<div class="field"><label for="exEnd">종료 시각</label><input id="exEnd" type="time" value="' + esc(entry && entry.end ? entry.end : '') + '" oninput="App.updateExtraPreview()"></div></div>' +
      '<div class="field" id="exMinField" ' + (mode === 'time' ? 'hidden' : '') + '><label for="exMinutes">시간(분)</label><input id="exMinutes" type="number" min="0" max="1440" step="10" value="' + (entry && entry.minutes ? entry.minutes : '') + '" oninput="App.updateExtraPreview()"></div>' +
      '<div class="field"><label for="exMemo">메모</label><input id="exMemo" type="text" maxlength="80" value="' + esc(entry ? entry.memo || '' : '') + '" placeholder="예: 훈련, 조기출근, 재난망 대응"></div>' +
      '<p class="hint">조기출근은 시작~종료 시간을 입력하세요(예: 주간 07:00~09:00 → 2시간 추가, ' + extraHandoverHint() + '). 밤을 넘기는 시간대(예: 22:00~01:00)도 그대로 입력할 수 있습니다. 편성 근무 시간(주간 09:00~18:00 · 야간 18:00~09:00 · 당직 09:00~09:00)과 겹치는 시간대는 입력할 수 없습니다.</p>' +
      '<div class="preview-box" id="exPreview" aria-live="polite"></div>' +
      '<div class="row-actions sticky-actions"><button type="submit" class="btn primary">저장</button><button type="button" class="btn" onclick="App.backToDay()">취소</button>' +
      (entry ? '<button type="button" class="btn danger" onclick="App.deleteExtra(\'' + date + '\',\'' + esc(entry.id) + '\')">삭제</button>' : '') + '</div></form>';
    $('modalBody').innerHTML = body;
    $('modalTitle').textContent = (entry ? '추가근무 수정' : '추가근무 추가') + ' · ' + parseInt(date.slice(5, 7), 10) + '/' + parseInt(date.slice(8), 10);
    openModal($('modalTitle').textContent);
    updateExtraPreview();
  }

  function setExtraMode(mode) {
    $('exMode').value = mode;
    $('exModeTime').classList.toggle('on', mode === 'time');
    $('exModeMin').classList.toggle('on', mode === 'minutes');
    $('exRange').hidden = mode !== 'time';
    $('exMinField').hidden = mode !== 'minutes';
    updateExtraPreview();
  }

  /* v20 — 빠른 입력(30분·1시간·2시간): 분 직접 입력 모드로 바꾸고 분을 채운 뒤 미리보기를 갱신합니다. */
  function applyExtraMinutes(m) {
    m = parseInt(m, 10);
    if (!(m > 0)) return;
    setExtraMode('minutes');
    if ($('exMinutes')) $('exMinutes').value = String(m);
    updateExtraPreview();
    toast(fmtMin(m) + ' 빠른 입력을 채웠습니다. 저장을 누르면 기록됩니다.');
  }

  /* v20 — 추가근무 폼의 '저장하면' 미리보기: 추가 시간·겹침 주의 */
  function updateExtraPreview() {
    var el = $('exPreview'); if (!el) return;
    var modeEl = $('exMode'); if (!modeEl) return;
    var mode = modeEl.value;
    var shift = getShiftForDate(modalCtx.day);
    var working = (shift === '주' || shift === '야' || shift === '당');
    var label = working ? '대기·추가근무' : '비번일 시간외근무';
    var entry = null, warn = '';
    if (mode === 'time') {
      var st = $('exStart') ? $('exStart').value : '', en = $('exEnd') ? $('exEnd').value : '';
      if (!st || !en) { el.innerHTML = '<span class="pv-muted">시작·종료 시각을 입력하면 계산 결과가 표시됩니다.</span>'; return; }
      entry = { mode: 'time', start: st, end: en };
      var sp = C.extraSpec(entry);
      if (!sp || sp.minutes <= 0 || sp.minutes >= 1440) { el.innerHTML = '<span class="pv-warn">시간대를 확인하세요(같은 시각이거나 24시간 이상은 안 됩니다).</span>'; return; }
      if (working) {
        var win = C.SHIFT_WINDOW[shift];
        if (sp.a < win[1] && sp.b > win[0]) warn = '편성 근무 시간(' + C.shiftTimeText(shift) + ')과 겹칩니다.';
        else {
          var hw = C.handoverWindow(shift, state.settings.jointMinutes);
          if (hw && sp.a < hw[1] && sp.b > hw[0]) warn = '인수인계 시간대(' + C.minToHHMM(hw[0]) + '~' + C.minToHHMM(hw[1]) + ')와 겹처 공동근무는 0분이 됩니다.';
        }
      }
    } else {
      var mins = parseInt($('exMinutes') ? $('exMinutes').value : '', 10) || 0;
      if (!(mins > 0)) { el.innerHTML = '<span class="pv-muted">시간(분)을 입력하면 계산 결과가 표시됩니다.</span>'; return; }
      entry = { mode: 'minutes', minutes: Math.min(mins, 1440) };
    }
    var sp2 = C.extraSpec(entry);
    if (!sp2) { el.innerHTML = '<span class="pv-warn">시간을 확인하세요.</span>'; return; }
    el.innerHTML = '<div class="pv-title">저장하면</div>' +
      '<div class="pv-line">' + label + ' <b>+' + esc(fmtMinBoth(sp2.minutes)) + '</b></div>' +
      (warn ? '<div class="pv-warn">' + esc(warn) + '</div>' : '');
  }

  // 빠른 선택: 주간(09:00~18:00, 9시간) · 야간(18:00~09:00, 15시간)
  // 분 직접 입력 모드에서 눌러도 시간대 모드로 바꿔 시작·종료 시각과 계산이 그대로 맞도록 합니다.
  function applyExtraPreset(kind) {
    var st = $('exStart'), en = $('exEnd'), memoEl = $('exMemo');
    if (!st || !en) return;
    setExtraMode('time');
    var memo = memoEl ? memoEl.value.trim() : '';
    if (kind === 'day') {
      st.value = '09:00'; en.value = '18:00';
      if (memoEl && (!memo || memo === '야간 추가근무')) memoEl.value = '주간 추가근무';
      toast('주간 9시간(09:00~18:00)을 채웠습니다');
    } else if (kind === 'night') {
      st.value = '18:00'; en.value = '09:00';
      if (memoEl && (!memo || memo === '주간 추가근무')) memoEl.value = '야간 추가근무';
      toast('야간 15시간(18:00~09:00)을 채웠습니다');
    }
    updateExtraPreview();
  }

  function saveExtra(evt, date, id) {
    evt.preventDefault();
    var mode = $('exMode').value;
    var start = $('exStart').value, end = $('exEnd').value;
    var minutes = parseInt($('exMinutes').value, 10) || 0;
    var memo = $('exMemo').value.trim();
    var entry = { id: id || uid(), mode: mode, start: '', end: '', minutes: 0, memo: memo };
    if (mode === 'time') {
      if (!start || !end) { toast('시작·종료 시각을 모두 입력하세요'); return; }
      entry.start = start; entry.end = end;
      var sp = C.extraSpec(entry);
      if (!sp || sp.minutes <= 0 || sp.minutes >= 1440) { toast('시간대를 확인하세요(같은 시각이거나 24시간 이상은 안 됩니다)'); return; }
      var shift = getShiftForDate(date);
      if (shift && C.SHIFT_MIN[shift]) {
        var win = C.SHIFT_WINDOW[shift];
        if (sp.a < win[1] && sp.b > win[0]) { toast('편성 근무 시간(' + C.shiftTimeText(shift) + ')과 겹치지 않게 입력하세요'); return; }
      }
    } else {
      if (minutes <= 0) { toast('0분보다 큰 시간을 입력하세요'); return; }
      entry.minutes = Math.min(minutes, 1440);
    }
    var daily = ensureDaily(date);
    daily.extra = daily.extra || [];
    if (id) {
      var found = false;
      daily.extra = daily.extra.map(function (x) { if (x.id === id) { found = true; return entry; } return x; });
      if (!found) daily.extra.push(entry);
    } else daily.extra.push(entry);
    save();
    toast('추가근무를 저장했습니다');
    render();
    showDayView(date);
  }

  function deleteExtra(date, id) {
    askYesNo('이 추가근무 기록을 삭제할까요?', { okText: '삭제', danger: true }).then(function (ok) {
      if (!ok) return;
      var daily = state.data[date]; if (!daily || !daily.extra) return;
      daily.extra = daily.extra.filter(function (x) { return x.id !== id; });
      cleanupDaily(date); save(); render();
      if (modalEl().open && modalCtx.day === date) showDayView(date); else closeModal();
      toast('삭제했습니다');
    });
  }

  function setJointOverride(date, val) {
    var daily = ensureDaily(date);
    if (val === 'auto') delete daily.jointOverride; else daily.jointOverride = val;
    cleanupDaily(date); save(); render();
    showDayView(date);
  }

  function saveMemo(evt, date) {
    evt.preventDefault();
    var memo = $('dayMemo').value.trim();
    var daily = ensureDaily(date);
    if (memo) daily.memo = memo; else delete daily.memo;
    cleanupDaily(date); save();
    toast('메모를 저장했습니다');
    showDayView(date);
  }

  /* ------------------------------------------------------------------ *
   * 내근 모드
   * ------------------------------------------------------------------ */
  function saveDesk(evt, date) {
    evt.preventDefault();
    var inT = $('dkIn').value, outT = $('dkOut').value;
    var deduct = Math.max(0, parseInt($('dkDeduct').value, 10) || 0);
    var memo = $('dkMemo').value.trim();
    var o = C.deskOvertime({ in: inT, out: outT, deductMin: deduct });
    if (!o.valid) { toast('출근·퇴근 시각을 확인하세요 (퇴근이 출근보다 늦어야 합니다)'); return; }
    var daily = ensureDaily(date);
    daily.desk = { in: inT, out: outT, deductMin: deduct, memo: memo };
    save();
    toast('내근 기록을 저장했습니다');
    render();
    showDayView(date);
  }
  function deleteDesk(date) {
    askYesNo('이 날의 출퇴근 기록을 삭제할까요?', { okText: '삭제', danger: true }).then(function (ok) {
      if (!ok) return;
      var daily = state.data[date]; if (!daily) return;
      delete daily.desk;
      cleanupDaily(date); save(); render();
      showDayView(date);
      toast('삭제했습니다');
    });
  }

  /* ------------------------------------------------------------------ *
   * 일정 폼 (추가/수정/삭제) — 반복(매주·매월) 포함
   * ------------------------------------------------------------------ */
  var eventColorDraft = '';

  function openEventForm(id, occDate) {
    var ev = null;
    if (id) {
      state.events.forEach(function (x) { if (x.id === id) ev = x; });
    }
    modalCtx.eventFromDay = null;
    if (modalCtx.day && occDate === modalCtx.day && modalEl().open && modalCtx.day) modalCtx.eventFromDay = modalCtx.day;
    var date = ev ? ev.date : (occDate || (view.year + '-' + pad2(view.month) + '-01'));
    var color = ev ? (ev.color || PRESET_EVENT_COLORS[0]) : PRESET_EVENT_COLORS[0];
    eventColorDraft = color;
    var repeat = ev ? (ev.repeat || 'none') : 'none';
    var allDay = ev ? !!ev.allDay : false;

    var swatches = PRESET_EVENT_COLORS.map(function (c) {
      return '<button type="button" class="swatch' + (c === color ? ' on' : '') + '" style="background:' + c + '" data-color="' + c + '" onclick="App.pickEventColor(\'' + c + '\')" aria-label="색상 ' + c + '"></button>';
    }).join('');

    var body = '<form class="stack" onsubmit="App.saveEvent(event,' + (ev ? '\'' + esc(ev.id) + '\'' : 'null') + ')">' +
      (ev && ev.repeat !== 'none' ? '<p class="hint">반복 일정입니다(' + (ev.repeat === 'weekly' ? '매주' : '매월') + ', 시작 ' + ev.date + '). 수정하거나 삭제하면 반복 전체에 적용됩니다.</p>' : '') +
      '<div class="field"><label for="evTitle">제목</label><input id="evTitle" type="text" required maxlength="60" value="' + esc(ev ? ev.title : '') + '" placeholder="예: 교육, 병원, 모임"></div>' +
      '<div class="field"><label for="evDate">날짜</label><input id="evDate" type="date" required value="' + esc(date) + '"></div>' +
      '<label class="check"><input id="evAllDay" type="checkbox" ' + (allDay ? 'checked' : '') + ' onchange="App.syncEventForm()"> 종일 일정</label>' +
      '<div class="row2"><div class="field"><label for="evStart">시작 시각</label><input id="evStart" type="time" value="' + esc(ev && ev.start ? ev.start : '09:00') + '"></div>' +
      '<div class="field"><label for="evEnd">종료 시각</label><input id="evEnd" type="time" value="' + esc(ev && ev.end ? ev.end : '10:00') + '"></div></div>' +
      '<div class="field"><span class="lbl">색상</span><div class="swatches">' + swatches +
      '<input type="color" id="evColorCustom" value="' + esc(color) + '" oninput="App.pickEventColor(this.value)" aria-label="직접 색상 선택" style="width:38px;height:30px;border:1px solid var(--border);border-radius:8px;padding:2px;background:var(--surface)">' +
      '<input type="hidden" id="evColor" value="' + esc(color) + '"></div></div>' +
      '<div class="field"><label for="evMemo">메모</label><textarea id="evMemo" maxlength="300" placeholder="간단한 메모 (선택)">' + esc(ev ? ev.memo || '' : '') + '</textarea></div>' +
      '<div class="row2"><div class="field"><label for="evRepeat">반복</label><select id="evRepeat" onchange="App.syncEventForm()">' +
      '<option value="none"' + (repeat === 'none' ? ' selected' : '') + '>없음</option><option value="weekly"' + (repeat === 'weekly' ? ' selected' : '') + '>매주</option><option value="monthly"' + (repeat === 'monthly' ? ' selected' : '') + '>매월</option></select></div>' +
      '<div class="field" id="evUntilField"><label for="evUntil">반복 종료일 (선택)</label><input id="evUntil" type="date" value="' + esc(ev && ev.repeatUntil ? ev.repeatUntil : '') + '"></div></div>' +
      '<p class="hint">근무 시간과 겹치는 일정은 달력 상세에 “근무 겹침” 표시가 붙습니다.</p>' +
      '<div class="row-actions"><button type="submit" class="btn primary">저장</button><button type="button" class="btn" onclick="' + (modalCtx.eventFromDay ? 'App.backToDay()' : 'App.closeModal()') + '">취소</button>' +
      (ev ? '<button type="button" class="btn danger" onclick="App.deleteEvent(\'' + esc(ev.id) + '\')">삭제</button>' : '') + '</div></form>';

    $('modalBody').innerHTML = body;
    $('modalTitle').textContent = ev ? '일정 수정' : '일정 추가';
    openModal($('modalTitle').textContent);
    syncEventForm();
  }

  function pickEventColor(c) {
    eventColorDraft = c;
    $('evColor').value = c;
    $('evColorCustom').value = /^#[0-9a-fA-F]{6}$/.test(c) ? c : eventColorDraft;
    Array.prototype.forEach.call($('modalBody').querySelectorAll('.swatch'), function (el) {
      el.classList.toggle('on', el.getAttribute('data-color') === c);
    });
  }

  function syncEventForm() {
    if (!$('evAllDay')) return;
    var allDay = $('evAllDay').checked;
    $('evStart').disabled = allDay;
    $('evEnd').disabled = allDay;
    var rep = $('evRepeat').value;
    $('evUntilField').hidden = rep === 'none';
    if (rep !== 'none' && !$('evUntil').min) $('evUntil').min = $('evDate').value;
  }

  function saveEvent(evt, id) {
    evt.preventDefault();
    var title = $('evTitle').value.trim();
    var date = $('evDate').value;
    var allDay = $('evAllDay').checked;
    var start = allDay ? '' : $('evStart').value;
    var end = allDay ? '' : $('evEnd').value;
    var color = $('evColor').value || eventColorDraft;
    var memo = $('evMemo').value.trim();
    var repeat = $('evRepeat').value;
    var until = repeat === 'none' ? '' : $('evUntil').value;
    if (!title) { toast('제목을 입력하세요'); return; }
    if (!C.isValidDate(date)) { toast('날짜를 확인하세요'); return; }
    if (!allDay && start && end && start === end) { toast('시작·종료 시각이 같습니다'); return; }
    if (until && until < date) { toast('반복 종료일이 시작일보다 빠릅니다'); return; }
    var evObj = { id: id || uid(), date: date, title: title, allDay: allDay, start: start, end: end, memo: memo, color: color, repeat: repeat, repeatUntil: until };
    if (id) {
      var found = false;
      state.events = state.events.map(function (x) { if (x.id === id) { found = true; return evObj; } return x; });
      if (!found) state.events.push(evObj);
    } else state.events.push(evObj);
    save();
    toast(id ? '일정을 수정했습니다' : '일정을 추가했습니다');
    render();
    var backDate = modalCtx.eventFromDay;
    if (backDate) { modalCtx.eventFromDay = null; showDayView(backDate); } else closeModal();
  }

  function deleteEvent(id) {
    askYesNo('이 일정을 삭제할까요? 반복 일정이면 반복 전체가 삭제됩니다.', { okText: '삭제', danger: true }).then(function (ok) {
      if (!ok) return;
      state.events = state.events.filter(function (x) { return x.id !== id; });
      save(); render();
      toast('일정을 삭제했습니다');
      var backDate = modalCtx.eventFromDay;
      if (backDate) { modalCtx.eventFromDay = null; showDayView(backDate); } else closeModal();
    });
  }

  function backToDay() {
    if (modalCtx.day) showDayView(modalCtx.day);
  }

  /* ------------------------------------------------------------------ *
   * 설정 모달 (v24 — 접이식 그룹 제거 · 메인 메뉴 + 전용 상세 화면)
   * ------------------------------------------------------------------ */
  /* 설정 메인 메뉴 한 줄의 서브 텍스트 — 각 항목의 지금 상태를 짧게 요약합니다. */
  function settingsMenuSub(key) {
    var s = state.settings;
    if (key === 'info') {
      var where = s.mode === 'desk' ? '내근' : (MODE_LABELS[s.mode] || '4조') + ' ' + activeTeam() + '팀';
      return s.rank + ' · ' + where;
    }
    if (key === 'look') {
      return themeName(s.theme) + ' · 근무 색상 · 근무 탭 순서';
    }
    if (key === 'work') {
      var os = C.normalizeOfficeSchedule(s.officeSchedule);
      return '4조 ' + (C.OFFICE_PATTERN_LABELS[os.pattern] || '주야비휴') + ' · 전환일 ' + os.anchorDate;
    }
    if (key === 'pay') {
      var ry = C.rateYearFor(s.rates, s.rateYear);
      return ry + '년' + (isProvisionalRateYear(ry) ? '(잠정)' : '') + ' 단가 · 연가 ' + fmtDays(s.annualGrant) + '일 · 공동 ' + (+s.jointMinutes || 0) + '분';
    }
    if (key === 'data') {
      return '백업 · 복원 · 내보내기 · 버전 ' + APP_VERSION;
    }
    return '';
  }

  /* 설정 메인 화면 — ① 내 정보 … ⑤ 데이터 관리 5개 메뉴. 누르면 그 항목의 전용 상세 화면으로 이동합니다. */
  function settingsMenuHtml() {
    return '<div class="settings-menu" role="group" aria-label="설정 메뉴">' +
      SETTINGS_GROUPS.map(function (g) {
        return '<button type="button" class="settings-menu-item" data-group="' + g[0] + '" onclick="App.openSettingsGroup(\'' + g[0] + '\')">' +
          '<span class="sm-num" aria-hidden="true">' + g[1] + '</span>' +
          '<span class="sm-text"><span class="sm-title">' + esc(g[2]) + '</span>' +
          '<span class="sm-sub">' + esc(settingsMenuSub(g[0])) + '</span></span>' +
          '<span class="sm-chev" aria-hidden="true">›</span></button>';
      }).join('') + '</div>';
  }

  function renderSettings() {
    var s = state.settings;
    var years = Object.keys(s.rates).map(Number).filter(function (y) { return !isNaN(y); }).sort(function (a, b) { return a - b; });
    var ry = C.rateYearFor(s.rates, s.rateYear);
    var table = s.rates[ry] || {};
    var cs = C.normalizeCenterSchedule(s.centerSchedule);
    var os = C.normalizeOfficeSchedule(s.officeSchedule);
    /* 그룹별 상세 화면 HTML — 지금 열려 있는 그룹(settingsView) 하나만 화면에 내보냅니다. */
    var parts = {};

    /* ========== ① 내 정보: 계급 · 소속 근무팀 ========== */
    var myTeamTxt = s.mode === 'desk' ? '내근' : activeTeam() + '팀';
    var teamChoiceHtml;
    if (s.mode === 'desk') {
      teamChoiceHtml = '<p class="hint">내근 근무자는 근무팀 구분 없이 평일 주간(09:00~18:00)으로 계산합니다.</p>';
    } else {
      var teamsList = s.mode === 'office' ? [1, 2, 3, 4] : [1, 2, 3];
      var curTeam = activeTeam();
      teamChoiceHtml = '<div class="seg team-seg" id="setTeamSeg" role="group" aria-label="소속 근무팀 선택">' +
        teamsList.map(function (t) {
          return '<button type="button" class="' + (t === curTeam ? 'on' : '') + '" data-team="' + t + '" aria-pressed="' + (t === curTeam) + '" onclick="App.setTeamFromSettings(' + t + ')">' + t + '팀</button>';
        }).join('') + '</div>';
    }
    var infoHtml = '<div class="settings-block" id="myInfoBlock"><h3>계급 · 소속 근무팀</h3>' +
      '<p class="hint">계급과 소속 근무팀이 수당 계산에 바로 쓰입니다. 바꾸면 즉시 저장되고 달력·요약에 반영됩니다.</p>' +
      '<div class="my-info-now">지금 적용 중: <b>' + esc(MODE_LABELS[s.mode] || '4조') + ' · ' + esc(myTeamTxt) + ' · ' + esc(s.rank) + '</b></div>' +
      '<div class="field"><label for="setRank">계급</label><select id="setRank" onchange="App.setRank(this.value)">' +
      C.RANKS.map(function (r) { return '<option' + (r === s.rank ? ' selected' : '') + '>' + r + '</option>'; }).join('') +
      '</select></div>' +
      '<div class="field"><span class="lbl">소속 근무팀</span>' + teamChoiceHtml + '</div></div>';
    parts.info = infoHtml;

    /* ========== ② 화면 꾸미기: 테마 · 색상 · 근무 탭 순서 ========== */
    var lookHtml = '';
    // 화면 테마 4종 — 각 카드에 실제 달력 모양의 미니 미리보기
    lookHtml += '<div class="settings-block"><h3>화면 테마</h3>' +
      '<p class="hint">지금 테마: <b>' + esc(themeName(s.theme)) + '</b> · 카드마다 실제 달력에 적용되는 모습(날짜·주간/야간/당직 배지·센팀 글자·평일/주말 배경·테두리)을 그대로 보여줘요. 화면 테마를 바꿔도 직접 설정한 근무 색상과 팀 색상은 그대로 유지됩니다.</p>' +
      '<div class="theme-grid">' + THEMES.map(themeCardHtml).join('') + '</div></div>';

    // 근무 색상 — 화면 테마와 독립 · 실시간 미리보기 · 자동 저장
    lookHtml += '<div class="settings-block"><h3>근무 색상</h3>' +
      '<p class="hint">내 근무(주간·야간·당직·복무·대기) 배지의 배경색입니다. 바꾸면 달력과 범례에 바로 반영되고 자동 저장돼요. 글자색은 배경에 맞춰 대비가 확보되도록 자동으로 정해집니다.</p>' +
      '<div class="color-preview" id="shiftColorPreview">' +
      COLOR_KEYS.map(function (kv) { return '<span class="badge c-' + kv[0] + '">' + kv[1] + '</span>'; }).join('') +
      '</div>' +
      COLOR_KEYS.map(function (kv) {
        return '<div class="color-row"><label for="col_' + kv[0] + '">' + kv[1] + '</label>' +
          '<span class="color-val" id="colval_' + kv[0] + '">' + esc(shiftBg(kv[0])) + '</span>' +
          '<input type="color" id="col_' + kv[0] + '" value="' + esc(shiftBg(kv[0])) + '" oninput="App.setShiftColor(\'' + kv[0] + '\', this.value)"></div>';
      }).join('') +
      '<div class="btn-row"><button type="button" class="btn" onclick="App.resetColors()">근무 색상 기본값</button></div></div>';

    // 출동대원 근무팀 색상 — 글자색만 · 팀별 변경 · 실시간 미리보기 · 자동 저장
    lookHtml += '<div class="settings-block"><h3>출동대원 근무팀 색상</h3>' +
      '<p class="hint">달력 하단 작은 글씨(센터 당직팀)의 글자색입니다. 배경·테두리·그림자 없이 글자색만 바뀌고, 직접 바꾼 팀 색은 화면 테마를 바꿔도 유지돼요.</p>' +
      '<div class="team-preview" id="teamColorPreview">' +
      [1, 2, 3].map(function (n) { return '<span class="cp-lg cp-t' + n + '">센' + n + '팀</span>'; }).join('') +
      '</div>' +
      [1, 2, 3].map(function (n) {
        var v = effectiveTeamColor(n, s.theme);
        return '<div class="color-row"><label for="col_t' + n + '">센터 ' + n + '팀</label>' +
          '<span class="color-val" id="colval_t' + n + '">' + esc(v) + (isTeamCustom(n) ? ' (직접 설정)' : ' (기본)') + '</span>' +
          '<input type="color" id="col_t' + n + '" value="' + esc(v) + '" oninput="App.setTeamColor(' + n + ', this.value)"></div>';
      }).join('') +
      '<div class="btn-row"><button type="button" class="btn" onclick="App.resetTeamColors()">팀 색상 기본값</button>' +
      '<button type="button" class="btn" onclick="App.resetAllColors()">근무·팀 색상 모두 기본값</button></div></div>';

    // 근무 탭 순서 (v19) — 상단 4조 · 3조 · 내근 탭이 보이는 순서. 버튼(▲▼)으로 바꾸고 바로 저장합니다.
    var mo = normalizeModeOrder(s.modeOrder);
    lookHtml += '<div class="settings-block" id="modeOrderBlock">' +
      '<h3>근무 탭 순서</h3>' +
      '<p class="hint">상단의 <b>4조 · 3조 · 내근</b> 탭이 보이는 순서입니다. 자주 쓰는 근무 형태를 맨 앞으로 옮겨 두면 앱을 열자마자 편해요. 순서는 이 기기에 자동 저장됩니다.</p>' +
      '<div class="mode-order-preview" id="modeOrderPreview" aria-hidden="true">' +
      mo.map(function (m) { return '<span class="mo-tab' + (m === s.mode ? ' on' : '') + '">' + esc(MODE_LABELS[m]) + '</span>'; }).join('') +
      '</div>' +
      '<ol class="mode-order-list">' +
      mo.map(function (m, mi) {
        var upOff = mi === 0, downOff = mi === mo.length - 1;
        return '<li class="mo-row" data-mode="' + m + '">' +
          '<span class="mo-num">' + (mi + 1) + '</span>' +
          '<span class="mo-name">' + esc(MODE_LABELS[m]) + '</span>' +
          '<span class="mo-actions">' +
          '<button type="button" class="btn sm mo-btn" data-dir="up" onclick="App.moveModeOrder(\'' + m + '\', -1)" aria-label="' + esc(MODE_LABELS[m]) + ' 위로"' + (upOff ? ' disabled' : '') + '>▲</button>' +
          '<button type="button" class="btn sm mo-btn" data-dir="down" onclick="App.moveModeOrder(\'' + m + '\', 1)" aria-label="' + esc(MODE_LABELS[m]) + ' 아래로"' + (downOff ? ' disabled' : '') + '>▼</button>' +
          '</span></li>';
      }).join('') +
      '</ol>' +
      '<div class="btn-row"><button type="button" class="btn" onclick="App.resetModeOrder()">기본 순서 복원</button></div></div>';
    parts.look = lookHtml;

    /* ========== ③ 근무 기준: 교대 유형 · 전환일 · 근무시간 · 순환 기준 · 추가 공휴일 ========== */
    var pat = schedDraftPattern && C.OFFICE_PATTERN_LABELS[schedDraftPattern] ? schedDraftPattern : os.pattern;
    var patLabel = C.OFFICE_PATTERN_LABELS[pat];
    var workHtml = '<div class="settings-block" id="workBasisBlock"><h3>교대 유형 · 근무시간</h3>' +
      '<p class="hint">지금 보는 근무 형태를 바꾸면 상단 탭과 달력이 바로 바뀝니다.</p>' +
      '<div class="field"><label for="setMode">교대 유형</label><select id="setMode" onchange="App.setModeFromSettings(this.value)">' +
      ['office', 'center', 'desk'].map(function (m) {
        return '<option value="' + m + '"' + (m === s.mode ? ' selected' : '') + '>' + MODE_LABELS[m] + (m === 'office' ? ' (주야비휴·당비비비)' : (m === 'center' ? ' (당비비)' : ' (평일 주간)')) + '</option>';
      }).join('') +
      '</select></div>' +
      '<dl class="kv sched-kv">' +
      '<dt>주간</dt><dd>09:00~18:00 · 9시간</dd>' +
      '<dt>야간</dt><dd>18:00~익일 09:00 · 15시간</dd>' +
      '<dt>당직</dt><dd>09:00~익일 09:00 · 24시간</dd>' +
      '<dt>내근</dt><dd>평일 09:00~18:00 · 기본 8시간</dd>' +
      '<dt>4조 전환일</dt><dd>' + esc(os.anchorDate) + ' (' + esc(C.OFFICE_PATTERN_LABELS[os.pattern] || '주야비휴') + ')</dd>' +
      '</dl></div>';

    // 근무표 순환 기준 (3조 당비비 · 4조 주야비휴/당비비비)
    var teamOpts = function (selected) {
      return [1, 2, 3].map(function (t) {
        return '<option value="' + t + '"' + (t === selected ? ' selected' : '') + '>' + t + '팀</option>';
      }).join('');
    };
    // FOUR_PATTERNS[pat] = ['주','야','비','휴'] 또는 ['당','비','비','비'] — 인덱스가 곧 offsets 값입니다.
    var shiftLabels = pat === 'dbbb'
      ? ['1일차 · 당직', '2일차 · 비번1', '3일차 · 비번2', '4일차 · 비번3']
      : ['주간', '야간', '비번', '휴무'];
    var shiftOpts = function (selected) {
      return shiftLabels.map(function (lb, i) {
        return '<option value="' + i + '"' + (i === selected ? ' selected' : '') + '>' + lb + '</option>';
      }).join('');
    };
    var patternOpts = ['jybh', 'dbbb'].map(function (k) {
      var desc = k === 'dbbb' ? '당비비비 (당직 24시간 → 비번 → 비번 → 비번)' : '주야비휴 (주간 9시간 → 야간 15시간 → 비번 → 휴무)';
      return '<option value="' + k + '"' + (k === pat ? ' selected' : '') + '>' + desc + '</option>';
    }).join('');
    // 당비비비 기준일 예시 — 기준일부터 4일간 당직팀이 어떻게 돌아가는지 보여 줍니다.
    var officeExample = '';
    if (pat === 'dbbb') {
      var exDays = [];
      for (var ek = 0; ek < 4; ek++) {
        for (var et = 1; et <= 4; et++) {
          if ((ek + os.offsets[et - 1]) % 4 === 0) exDays.push(C.addDays(os.anchorDate, ek) + ' ' + et + '팀 당직');
        }
      }
      officeExample = '<p class="hint">예: ' + esc(exDays.join(' → ')) + ' → 4일마다 반복</p>';
    }
    workHtml += '<form class="settings-block" onsubmit="App.saveScheduleSettings(event)">' +
      '<h3>근무표 순환 기준</h3>' +
      '<p class="hint">근무표의 기준일과 순환 순서를 바꿀 수 있습니다. 기본값은 현행 근무표(3조 당비비 · 4조 주야비휴)입니다.</p>' +
      '<div class="sched-group"><div class="sched-title">3조 · 당비비</div>' +
      '<div class="field"><label for="setCenterAnchor">3조 기준일 (이 날 1일차 당직팀부터 3일 주기)</label><input id="setCenterAnchor" type="date" required value="' + esc(cs.anchorDate) + '"></div>' +
      '<div class="row3">' +
      '<div class="field"><label for="setCenterDay1">1일차</label><select id="setCenterDay1">' + teamOpts(cs.order[0]) + '</select></div>' +
      '<div class="field"><label for="setCenterDay2">2일차</label><select id="setCenterDay2">' + teamOpts(cs.order[1]) + '</select></div>' +
      '<div class="field"><label for="setCenterDay3">3일차</label><select id="setCenterDay3">' + teamOpts(cs.order[2]) + '</select></div>' +
      '</div>' +
      '<p class="hint">예: ' + esc(cs.anchorDate) + ' ' + cs.order[0] + '팀 → ' + esc(C.addDays(cs.anchorDate, 1)) + ' ' + cs.order[1] + '팀 → ' + esc(C.addDays(cs.anchorDate, 2)) + ' ' + cs.order[2] + '팀 → 3일마다 반복</p></div>' +
      '<div class="sched-group"><div class="sched-title">4조 · ' + esc(patLabel) + '</div>' +
      '<div class="field"><label for="setOfficePattern">4조 근무형태</label><select id="setOfficePattern" onchange="App.setOfficePattern(this.value)">' + patternOpts + '</select></div>' +
      '<div class="field"><label for="setOfficeAnchor">4조 기준일 (이 날부터 4조 ' + esc(patLabel) + ', 그 전은 3조 당비비)</label><input id="setOfficeAnchor" type="date" required value="' + esc(os.anchorDate) + '"></div>' +
      '<div class="row4">' +
      [1, 2, 3, 4].map(function (t) {
        return '<div class="field"><label for="setOfficeTeam' + t + '">' + t + '팀</label><select id="setOfficeTeam' + t + '">' + shiftOpts(os.offsets[t - 1]) + '</select></div>';
      }).join('') +
      '</div>' +
      (pat === 'dbbb'
        ? '<p class="hint">기준일 하루의 각 팀 당직일차입니다. 1일차 당직(09:00~익일 09:00, 24시간) → 2일차 비번1 → 3일차 비번2 → 4일차 비번3 순서로 4일마다 반복합니다(1일 근무 + 3일 휴무). 네 팀이 서로 다른 일차여야 저장됩니다.</p>' + officeExample
        : '<p class="hint">기준일 하루의 각 팀 근무입니다. 주간 → 야간 → 비번 → 휴무 순서로 4일마다 반복합니다. 네 팀이 서로 다른 근무여야 저장됩니다.</p>') +
      '</div>' +
      '<div class="btn-row"><button type="submit" class="btn primary">순환 기준 저장</button><button type="button" class="btn" onclick="App.resetSchedules()">기본값 복원</button></div>' +
      '</form>';

    // 추가 공휴일 (근무일 계산 기준)
    var extras = Object.keys(s.extraHolidays).sort();
    workHtml += '<form class="settings-block" onsubmit="App.addExtraHoliday(event)">' +
      '<h3>추가 공휴일</h3>' +
      '<div class="row2"><div class="field"><label for="hDate">날짜</label><input id="hDate" type="date" required></div>' +
      '<div class="field"><label for="hName">이름</label><input id="hName" type="text" maxlength="20" placeholder="예: 임시휴일"></div></div>' +
      '<div class="btn-row"><button type="submit" class="btn primary">추가</button></div>' +
      (extras.length
        ? '<div class="extras-list">' + extras.map(function (d) {
            return '<span class="chip">' + esc(d) + ' ' + esc(s.extraHolidays[d]) + ' <button type="button" class="btn sm danger" style="min-height:22px;padding:0 6px" onclick="App.removeExtraHoliday(\'' + d + '\')" aria-label="추가 공휴일 삭제">✕</button></span>';
          }).join('') + '</div>'
        : '<p class="hint">추가한 공휴일이 없습니다. 2026·2027년 법정 공휴일과 대체공휴일은 기본으로 들어 있어요.</p>') +
      '</form>';
    parts.work = workHtml;

    /* ========== ④ 수당·연가: 연도별 단가 · 연가 기준 · 공동근무 ========== */
    var payHtml = '<form class="settings-block" onsubmit="App.savePaySettings(event)">' +
      '<h3>계급 · 수당 단가표</h3>' +
      '<p class="hint">계급은 <b>① 내 정보</b>에서 바꾸고, 여기서는 연도별 단가를 편집합니다. 지금 계급: <b>' + esc(s.rank) + '</b></p>' +
      '<div class="field"><label for="setRateYear">적용 연도</label><select id="setRateYear" onchange="App.changeRateYearView(this.value)">' +
      years.map(function (y) { return '<option value="' + y + '"' + (y === ry ? ' selected' : '') + '>' + y + '년' + (y === 2027 ? ' (잠정)' : '') + '</option>'; }).join('') +
      '</select></div>' +
      '<table class="rate-table"><thead><tr><th>계급</th><th>시간외(원/h)</th><th>야간(원/h)</th><th>휴일(원/일)</th></tr></thead><tbody>' +
      C.RANKS.map(function (r) {
        var row = table[r] || { overtime: 0, night: 0, holiday: 0 };
        return '<tr class="' + (r === s.rank ? 'current' : '') + '" data-rank="' + r + '"><td>' + r + '</td>' +
          '<td><input type="number" min="0" step="1" data-rate="' + r + '" data-key="overtime" value="' + row.overtime + '" aria-label="' + r + ' 시간외 단가"></td>' +
          '<td><input type="number" min="0" step="1" data-rate="' + r + '" data-key="night" value="' + row.night + '" aria-label="' + r + ' 야간 단가"></td>' +
          '<td><input type="number" min="0" step="1" data-rate="' + r + '" data-key="holiday" value="' + row.holiday + '" aria-label="' + r + ' 휴일 단가"></td></tr>';
      }).join('') +
      '</tbody></table>' +
      '<p class="hint">' + ry + '년 단가표를 수정합니다. 기본값은 2026년 단가표(원본 엑셀 검증값)이며 2027년은 잠정 동일 적용입니다.</p>' +
      '<div class="btn-row"><button type="submit" class="btn primary">단가 저장</button><button type="button" class="btn" onclick="App.resetRates()">' + ry + '년 기본값으로</button></div>' +
      '<div class="row2"><div class="field"><label for="newRateYear">새 연도 단가표 추가</label><input id="newRateYear" type="number" min="2026" max="2100" step="1" placeholder="예: 2028"></div>' +
      '<div class="field"><span class="lbl">&nbsp;</span><button type="button" class="btn" onclick="App.addRateYear()">연도 추가</button></div></div>' +
      '</form>';

    payHtml += '<form class="settings-block" onsubmit="App.saveDisplaySettings(event)">' +
      '<h3>연차 · 공동근무</h3>' +
      '<div class="row2"><div class="field"><label for="setGrant">연간 연가 부여일수</label><input id="setGrant" type="number" min="0" max="80" step="0.5" value="' + s.annualGrant + '"></div>' +
      '<div class="field"><label for="setJoint">공동근무(분)</label><input id="setJoint" type="number" min="0" max="120" step="5" value="' + s.jointMinutes + '"></div></div>' +
      '<p class="hint">' + (handoverTimes()
        ? '인수인계 시간대: 주간·당직 ' + handoverTimes().dayRange + ' / 야간 ' + handoverTimes().nightRange + ' — 정시 출근 시 이 시간만큼 자동 인정, 조기출근이 이 시간대와 겹치면 0분.'
        : '공동근무 0분: 자동 인정하지 않습니다.') + '</p>' +
      '<div class="btn-row"><button type="submit" class="btn primary">저장</button></div></form>';
    parts.pay = payHtml;

    /* ========== ⑤ 데이터 관리: 백업 · 복원 · 내보내기 · 버전 · 설치 · 초기화 ========== */
    var dataHtml = '<div class="settings-block"><h3>내보내기 · 백업</h3>' +
      '<p class="hint">' + view.year + '년 ' + view.month + '월 기준 3개 양식(1. 근무상황 / 3. 비번일 시간외근무 / 5. 시스템 업로드). 성명·주민번호는 빈칸으로 내보내집니다.</p>' +
      '<div class="btn-row"><button type="button" class="btn primary" onclick="App.exportXlsx()">엑셀(.xlsx) 3시트</button>' +
      '<button type="button" class="btn" onclick="App.exportCsvAll()">CSV 3종</button>' +
      '<button type="button" class="btn" onclick="App.exportBackup()">백업 JSON 저장</button>' +
      '<button type="button" class="btn" onclick="App.pickImport()">백업 불러오기</button></div>' +
      '<p class="hint">기기를 바꾸거나 브라우저 캐시를 지우기 전에 백업 JSON을 꼭 저장해 두세요.</p></div>';

    dataHtml += '<div class="settings-block"><h3>앱 버전</h3>' +
      '<div class="version-row"><span class="version-line">버전 ' + esc(APP_VERSION) + ' · 자동 업데이트 지원</span>' +
      '<button type="button" class="btn sm" onclick="App.checkForUpdate()">최신 버전 확인</button></div>' +
      '<p class="hint">앱을 열어 둔 채로 새 버전을 내보내면, 다시 열 때 자동으로 최신 화면을 받아 옵니다. 그래도 예전 화면이 보이면 인터넷이 연결된 상태에서 <b>최신 버전 확인</b>을 눌러 주세요.</p></div>';

    dataHtml += '<div class="settings-block"><h3>홈 화면에 앱처럼 설치</h3><p class="hint">· 안드로이드 크롬: 주소창 오른쪽 메뉴(⋮) → <b>앱 설치</b> 또는 <b>홈 화면에 추가</b><br>· 아이폰 사파리: 공유(□↑) → <b>홈 화면에 추가</b><br>· 설치 후에는 인터넷 없이도 작동합니다.</p></div>';
    dataHtml += '<div class="settings-block"><h3>데이터 초기화</h3><p class="hint">모든 기록(일정·복무·추가근무·설정)이 이 브라우저에서 삭제됩니다. 되돌릴 수 없어요.</p>' +
      '<button type="button" class="btn danger" onclick="App.resetAll()">전체 초기화</button></div>';
    parts.data = dataHtml;

    var mBody = $('modalBody');
    var keepScroll = mBody ? (+mBody.scrollTop || 0) : 0;
    /* 주의: 전역 월 상태 view({year, month})와 이름이 겹치지 않도록 openKey 를 씁니다. */
    var openKey = (settingsView && parts[settingsView]) ? settingsView : null;
    settingsView = openKey;
    var html;
    if (!openKey) {
      html = settingsMenuHtml();
    } else {
      html = '<div class="settings-detail" data-group="' + openKey + '">' + parts[openKey] + '</div>';
    }
    if (mBody) {
      mBody.innerHTML = html;
      /* 설정값을 바꿔 다시 그릴 때는 지금 보고 있는 상세 메뉴와 스크롤 위치를 그대로 유지합니다. */
      if (keepScroll) { try { mBody.scrollTop = keepScroll; } catch (e) { } }
    }
    /* 헤더: 설정 메인은 제목 '설정'(뒤로 가기 숨김), 상세 화면은 메뉴 제목 + 뒤로 가기 버튼 */
    var titleEl = $('modalTitle');
    if (titleEl) titleEl.textContent = openKey ? settingsGroupRow(openKey)[2] : '설정';
    var backEl = $('modalBack');
    if (backEl) backEl.hidden = !openKey;
  }

  /* 설정 메인을 닫고 새로 열기(또는 상세에서 뒤로 가기·상세로 바로 진입) — 화면을 바꿨을 때만 맨 위로 올립니다. */
  function openSettings() {
    schedDraftPattern = null;
    settingsView = null;
    openModal('설정');
    activateSettingsSheet();
    renderSettings();
    settingsScrollTop();
  }

  /* 설정 메인의 메뉴 클릭 · 온보딩 안내(App.openSettingsGroup('info')) — 해당 메뉴의 전용 상세 화면으로 바로 엽니다.
     설정 모달이 닫혀 있으면 설정 화면을 먼저 연 뒤 그 상세 화면을 보여 줍니다. */
  function openSettingsGroup(key) {
    var k = normalizeSettingsKey(key);
    if (!k) return;
    schedDraftPattern = null;
    var m = modalEl();
    if (!m.open || !isSettingsSheet()) {
      openModal('설정');
      activateSettingsSheet();
    }
    settingsView = k;
    renderSettings();
    settingsScrollTop();
  }

  /* 상세 화면 헤더의 뒤로 가기 — 설정 메인으로 돌아가고 맨 위부터 보여 줍니다. */
  function settingsBack() {
    if (!isSettingsSheet()) return;
    schedDraftPattern = null;
    settingsView = null;
    renderSettings();
    settingsScrollTop();
  }

  /* 설정 → 화면 테마 카드 1개 — 실제 달력 모양의 미니 미리보기(날짜·배지 3종·센팀 글자·평일/주말 배경·테두리). */
  function themeCardHtml(k) {
    var info = THEME_INFO[k] || THEME_INFO[DEFAULT_THEME];
    var on = state.settings.theme === k;
    var tc = [1, 2, 3].map(function (n) { return '--cp-t' + n + ':' + effectiveTeamColor(n, k); }).join(';');
    var cells = [
      { d: '5', cls: ' tm-weekend tm-sun', b: 'day', label: '주간', cp: 1 },
      { d: '6', cls: ' tm-weekend tm-sat', b: '', label: '&nbsp;', cp: 2 },
      { d: '7', cls: '', b: 'night', label: '야간', cp: 3 },
      { d: '8', cls: '', b: 'duty', label: '당직', cp: 1 },
      { d: '9', cls: '', b: 'day', label: '주간', cp: 2 },
      { d: '10', cls: '', b: '', label: '&nbsp;', cp: 3 },
      { d: '11', cls: ' tm-weekend tm-sat', b: '', label: '&nbsp;', cp: 1 }
    ];
    var mini = cells.map(function (c) {
      var badge = c.b
        ? '<span class="tm-b tm-' + c.b + '">' + c.label + '</span>'
        : '<span class="tm-b tm-empty" aria-hidden="true">' + c.label + '</span>';
      return '<span class="tm-cell' + c.cls + '"><span class="tm-d">' + c.d + '</span>' + badge +
        '<span class="tm-cp tm-t' + c.cp + '">센' + c.cp + '팀</span></span>';
    }).join('');
    return '<button type="button" class="theme-card' + (on ? ' on' : '') + '" data-theme-key="' + k + '" aria-pressed="' + (on ? 'true' : 'false') + '" onclick="App.setTheme(\'' + k + '\')">' +
      '<span class="theme-head"><span class="theme-name">' + esc(info.name) + '</span>' +
      '<span class="theme-tag">' + (info.mode === 'dark' ? '다크' : '라이트') + (k === DEFAULT_THEME ? ' · 기본' : '') + '</span></span>' +
      '<span class="theme-mini" data-theme="' + k + '" aria-hidden="true" style="' + tc + '">' +
      '<span class="tm-row">' + mini + '</span></span>' +
      '<span class="theme-check" aria-hidden="true">' + (on ? '✓' : '') + '</span></button>';
  }

  // 테마 고르기 — 화면 테마만 바꿉니다. 사용자가 설정한 근무 색상·팀 색상은 초기화되지 않습니다.
  function setTheme(name) {
    if (THEMES.indexOf(name) < 0) return;
    state.settings.theme = name;
    save();
    applyTheme();
    applyColors();
    render();
    renderSettings();
    toast(themeName(name) + ' 테마로 바꿨습니다');
  }

  // 근무 색상 한 가지 바꾸기 — 실시간 미리보기(달력·범례) + 자동 저장
  function setShiftColor(key, hex) {
    if (!isHex6(hex)) return;
    var known = false;
    COLOR_KEYS.forEach(function (kv) { if (kv[0] === key) known = true; });
    if (!known) return;
    if (!state.settings.colors) state.settings.colors = Object.assign({}, DEFAULT_SHIFT_COLORS);
    state.settings.colors[key] = hex;
    save();
    applyColors();
    render();
    refreshColorVals();
  }

  // 출동대원 근무팀 글자색 한 가지 바꾸기 — 실시간 미리보기 + 자동 저장
  function setTeamColor(n, hex) {
    n = parseInt(n, 10);
    if (!(n >= 1 && n <= 3) || !isHex6(hex)) return;
    state.settings.teamColors = state.settings.teamColors || {};
    state.settings.teamColors['t' + n] = hex;
    save();
    applyColors();
    render();
    refreshColorVals();
    refreshThemeMiniTeams();
  }

  function refreshColorVals() {
    COLOR_KEYS.forEach(function (kv) {
      var el = $('colval_' + kv[0]);
      if (el) el.textContent = shiftBg(kv[0]);
    });
    [1, 2, 3].forEach(function (n) {
      var el = $('colval_t' + n);
      if (el) el.textContent = effectiveTeamColor(n, state.settings.theme) + (isTeamCustom(n) ? ' (직접 설정)' : ' (기본)');
    });
  }

  // 설정의 테마 미리보기 카드 4개 안의 팀 글자색 변수를 바꾼 팀 색(또는 그 테마 기본값)으로 맞춥니다.
  function refreshThemeMiniTeams() {
    try {
      var nodes = document.querySelectorAll ? document.querySelectorAll('.theme-mini') : [];
      Array.prototype.forEach.call(nodes, function (el) {
        var k = el.getAttribute('data-theme');
        if (!THEME_INFO[k] || !el.style || typeof el.style.setProperty !== 'function') return;
        [1, 2, 3].forEach(function (n) { el.style.setProperty('--cp-t' + n, effectiveTeamColor(n, k)); });
      });
    } catch (e) { }
  }

  function savePaySettings(evt) {
    evt.preventDefault();
    var s = state.settings;
    var ry = C.rateYearFor(s.rates, s.rateYear);
    /* 계급은 ① 내 정보 상세 화면에서만 바꿉니다(App.setRank). 단가표 화면에는 계급 선택칸이 없으므로
       지금 저장된 s.rank 를 그대로 두고 단가표만 저장합니다. */
    var selYear = parseInt($('setRateYear').value, 10);
    if (!isNaN(selYear)) s.rateYear = selYear;
    if (!s.rates[ry]) s.rates[ry] = {};
    Array.prototype.forEach.call($('modalBody').querySelectorAll('input[data-rate]'), function (inp) {
      var r = inp.getAttribute('data-rate'), k = inp.getAttribute('data-key');
      if (!s.rates[ry][r]) s.rates[ry][r] = { overtime: 0, night: 0, holiday: 0 };
      s.rates[ry][r][k] = Math.max(0, Math.round(+inp.value || 0));
    });
    save(); render(); renderSettings(); toast('단가표를 저장했습니다');
  }

  function changeRateYearView(year) {
    state.settings.rateYear = parseInt(year, 10);
    save(); render(); renderSettings();
  }

  // 계급을 고르는 즉시 저장·고정 — 따로 저장 버튼을 누르지 않아도 되고,
  // 적용 연도를 바꿔 설정 화면이 다시 그려져도 방금 고른 계급이 그대로 유지됩니다.
  function setRank(rank) {
    if (C.RANKS.indexOf(rank) < 0) return;
    state.settings.rank = rank;
    save();
    render();
    // 설정 모달의 단가표 강조 행만 그 자리에서 옮깁니다(아직 저장하지 않은 단가 입력값은 유지).
    var body = $('modalBody');
    if (body && body.querySelectorAll) {
      Array.prototype.forEach.call(body.querySelectorAll('.rate-table tbody tr'), function (tr) {
        tr.classList.toggle('current', tr.getAttribute('data-rank') === rank);
      });
    }
    toast('계급을 ' + rank + '로 고정했습니다');
  }

  function resetRates() {
    var s = state.settings;
    var ry = C.rateYearFor(s.rates, s.rateYear);
    var base = C.DEFAULT_RATES[ry] || C.DEFAULT_RATES['2027'];
    askYesNo(ry + '년 단가표를 기본값으로 되돌릴까요?', { okText: '되돌리기', danger: true }).then(function (ok) {
      if (!ok) return;
      s.rates[ry] = JSON.parse(JSON.stringify(base));
      save(); render(); renderSettings(); toast(ry + '년 단가표를 기본값으로 되돌렸습니다');
    });
  }

  function addRateYear() {
    var s = state.settings;
    var y = parseInt($('newRateYear').value, 10);
    if (isNaN(y) || y < 2020 || y > 2100) { toast('연도를 확인하세요(예: 2028)'); return; }
    if (s.rates[y]) { toast(y + '년 단가표가 이미 있습니다'); return; }
    var prev = C.rateYearFor(s.rates, y);
    s.rates[y] = JSON.parse(JSON.stringify(s.rates[prev] || C.DEFAULT_RATES['2027']));
    s.rateYear = y;
    save(); render(); renderSettings(); toast(y + '년 단가표를 ' + prev + '년 기준으로 추가했습니다');
  }

  function saveDisplaySettings(evt) {
    evt.preventDefault();
    var s = state.settings;
    s.annualGrant = Math.max(0, +$('setGrant').value || 0);
    s.jointMinutes = Math.max(0, Math.round(+$('setJoint').value || 0));
    save(); render(); renderSettings(); toast('설정을 저장했습니다');
  }

  // 기본 색상 복원 — 근무 색상만 / 팀 색상만 / 둘 다
  function resetColors() {
    state.settings.colors = Object.assign({}, DEFAULT_SHIFT_COLORS);
    save(); applyColors(); render(); renderSettings();
    toast('근무 색상을 기본 색으로 되돌렸습니다');
  }
  function resetTeamColors() {
    state.settings.teamColors = {};
    save(); applyColors(); render(); renderSettings();
    toast('출동대원 근무팀 색상을 기본 색으로 되돌렸습니다');
  }
  function resetAllColors() {
    state.settings.colors = Object.assign({}, DEFAULT_SHIFT_COLORS);
    state.settings.teamColors = {};
    save(); applyColors(); render(); renderSettings();
    toast('근무·팀 색상을 모두 기본 색으로 되돌렸습니다');
  }

  // ---- 근무표 순환 기준 저장 · 기본값 복원 ----
  // 설정 화면에서 4조 근무형태를 바꿔 고른 동안의 임시값(저장 버튼을 눌러야 저장됨).
  var schedDraftPattern = null;

  // 4조 근무형태 선택을 바꿈 — 설정 화면을 다시 그려 1~4팀 선택지를 당비비비(당직일차) 또는 주야비휴로 바꿈.
  function setOfficePattern(v) {
    if (!C.OFFICE_PATTERN_LABELS[v]) return;
    schedDraftPattern = v;
    renderSettings();
  }

  function validYmd(v) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v || ''))) return false;
    var p = String(v).split('-');
    var d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
    return d.getUTCFullYear() === +p[0] && d.getUTCMonth() + 1 === +p[1] && d.getUTCDate() === +p[2];
  }

  function saveScheduleSettings(evt) {
    evt.preventDefault();
    var s = state.settings;
    var cAnchor = $('setCenterAnchor').value;
    var oAnchor = $('setOfficeAnchor').value;
    var patEl = $('setOfficePattern');
    var pattern = C.normalizeOfficePattern(patEl ? patEl.value : '');
    if (!validYmd(cAnchor)) { toast('3조 기준일을 확인하세요'); return; }
    if (!validYmd(oAnchor)) { toast('4조 기준일(전환일)을 확인하세요'); return; }
    var order = [
      parseInt($('setCenterDay1').value, 10),
      parseInt($('setCenterDay2').value, 10),
      parseInt($('setCenterDay3').value, 10)
    ];
    if (!C.isValidCenterOrder(order)) { toast('3조 순환 순서가 겹칩니다 — 1일차·2일차·3일차에 1·2·3팀을 한 번씩 골라 주세요'); return; }
    var offsets = [1, 2, 3, 4].map(function (t) { return parseInt($('setOfficeTeam' + t).value, 10); });
    if (!C.isValidOfficeOffsets(offsets)) { toast('4조 각 팀 근무를 확인하세요'); return; }
    var seen = {};
    for (var k = 0; k < 4; k++) {
      if (seen[offsets[k]]) {
        toast(pattern === 'dbbb'
          ? '4조 기준일 당직일차가 겹칩니다 — 1일차(당직)·2·3·4일차(비번)를 한 팀씩 골라 주세요'
          : '4조 기준일 근무가 겹칩니다 — 주간·야간·비번·휴무를 한 팀씩 골라 주세요');
        return;
      }
      seen[offsets[k]] = true;
    }
    s.centerSchedule = { anchorDate: cAnchor, order: order };
    s.officeSchedule = { anchorDate: oAnchor, offsets: offsets, pattern: pattern };
    schedDraftPattern = null;
    save(); render(); renderSettings();
    toast('근무표 순환 기준을 저장했습니다');
  }

  function resetSchedules() {
    askYesNo('근무표 순환 기준(3조·4조)을 기본값(3조 당비비 · 4조 주야비휴)으로 되돌릴까요?', { okText: '되돌리기', danger: true }).then(function (ok) {
      if (!ok) return;
      var s = state.settings;
      schedDraftPattern = null;
      s.centerSchedule = C.normalizeCenterSchedule(C.DEFAULT_CENTER_SCHEDULE);
      s.officeSchedule = C.normalizeOfficeSchedule(C.DEFAULT_OFFICE_SCHEDULE);
      save(); render(); renderSettings();
      toast('근무표 순환 기준을 기본값으로 되돌렸습니다');
    });
  }

  // ---- 근무 탭 순서(4조·3조·내근) — 위/아래 이동 · 기본 순서 복원 (v19) ----
  function moveModeOrder(mode, dir) {
    dir = +dir;
    if (dir !== -1 && dir !== 1) return;
    var order = normalizeModeOrder(state.settings.modeOrder);
    var i = order.indexOf(mode), j = i + dir;
    if (i < 0 || j < 0 || j >= order.length) return;
    var t = order[i]; order[i] = order[j]; order[j] = t;
    state.settings.modeOrder = order;
    save(); render(); renderSettings();
    toast('근무 탭 순서: ' + modeOrderJoined(order));
  }
  function resetModeOrder() {
    state.settings.modeOrder = DEFAULT_MODE_ORDER.slice();
    save(); render(); renderSettings();
    toast('근무 탭 순서를 기본(' + modeOrderJoined(DEFAULT_MODE_ORDER) + ')으로 되돌렸습니다');
  }

  // ---- v20 — 내 정보(근무팀·교대 유형) · 첫 사용 안내 (v24: 설정 그룹은 메인 메뉴 → 전용 상세 화면) ----
  function setTeamFromSettings(t) {
    t = parseInt(t, 10);
    var s = state.settings;
    var max = s.mode === 'office' ? 4 : (s.mode === 'center' ? 3 : 0);
    if (!(t >= 1 && t <= max)) return;
    if (s.mode === 'center') s.teams.center = t; else s.teams.office = t;
    s.team = activeTeam();
    save(); render(); renderSettings();
    toast(activeTeam() + '팀으로 설정했습니다');
  }
  function setModeFromSettings(mode) {
    if (!MODE_LABELS[mode]) return;
    switchMode(mode);
    renderSettings();
    toast(MODE_LABELS[mode] + (mode === 'desk' ? ' 모드로 바꿨습니다' : ' 기준으로 바꿨습니다'));
  }

  function addExtraHoliday(evt) {
    evt.preventDefault();
    var date = $('hDate').value;
    var name = $('hName').value.trim() || '추가 휴일';
    if (!C.isValidDate(date)) { toast('날짜를 확인하세요'); return; }
    if (C.DEFAULT_HOLIDAYS[date]) { toast('이미 내장된 공휴일입니다'); return; }
    state.settings.extraHolidays[date] = name;
    save(); render(); renderSettings(); toast(date + ' 추가 공휴일을 등록했습니다');
  }
  function removeExtraHoliday(date) {
    delete state.settings.extraHolidays[date];
    save(); render(); renderSettings(); toast('추가 공휴일을 삭제했습니다');
  }

  /* ------------------------------------------------------------------ *
   * 내보내기 · 백업 · 초기화
   * ------------------------------------------------------------------ */
  function exportState() {
    var s = state.settings;
    var settings = Object.assign({}, s, { team: activeTeam() });
    return { settings: settings, data: state.data, events: state.events };
  }
  function download(filename, blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  }
  function downloadText(filename, text, mime) {
    download(filename, new Blob(['\ufeff' + text], { type: mime || 'text/csv;charset=utf-8' }));
  }
  function exportXlsx() {
    try {
      var sheets = C.buildExportSheets(exportState(), view.year, view.month);
      var bytes = C.buildXlsx(sheets);
      download(view.year + '년-' + pad2(view.month) + '월_119근무수당_3시트.xlsx',
        new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      toast('엑셀(.xlsx) 3시트를 내려받았습니다');
    } catch (e) { toast('엑셀 생성 중 오류: ' + e.message); }
  }
  function exportCsvAll() {
    try {
      var sheets = C.buildExportSheets(exportState(), view.year, view.month);
      sheets.forEach(function (sh) {
        downloadText(view.year + '년-' + pad2(view.month) + '월_' + sh.name + '.csv', C.toCSV(sh.rows));
      });
      toast('CSV 3종을 내려받았습니다');
    } catch (e) { toast('CSV 생성 중 오류: ' + e.message); }
  }
  function exportBackup() {
    var payload = { app: '119근무수당', version: 1, exportedAt: new Date().toISOString(), state: state };
    download('119근무수당_백업_' + todayStr() + '.json', new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' }));
    toast('백업 파일을 저장했습니다');
  }
  function pickImport() { $('importFile').value = ''; $('importFile').click(); }
  function handleImportFile(evt) {
    var file = evt.target.files && evt.target.files[0];
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      var incoming;
      try {
        var parsed = JSON.parse(String(reader.result));
        incoming = parsed && parsed.state ? parsed.state : parsed;
        if (!incoming || typeof incoming !== 'object' || !incoming.settings || !incoming.data) throw new Error('백업 파일 형식이 아닙니다');
      } catch (e) { toast('불러오기 실패: ' + e.message); return; }
      askYesNo('백업 파일의 내용으로 현재 기록을 바꿀까요? 현재 기록은 덮어써집니다.', { okText: '불러오기', danger: true }).then(function (ok) {
        if (!ok) return;
        try {
          try { localStorage.setItem(STORAGE_KEY, JSON.stringify(incoming)); } catch (e) {}
          state = loadState();
          render(); renderSettings();
          toast('백업을 불러왔습니다');
        } catch (e) { toast('불러오기 실패: ' + e.message); }
      });
    };
    reader.readAsText(file);
  }
  function resetAll() {
    askYesNo('모든 기록과 설정을 이 브라우저에서 삭제할까요? 되돌릴 수 없습니다.', { okText: '다음', danger: true }).then(function (ok) {
      if (!ok) return;
      return askYesNo('정말 삭제하시겠어요? 필요하면 먼저 백업 JSON을 저장하세요.', { okText: '삭제', danger: true }).then(function (ok2) {
        if (!ok2) return;
        try { localStorage.removeItem(STORAGE_KEY); localStorage.removeItem(VIEW_KEY); } catch (e) {}
        schedDraftPattern = null;
        state = defaultState();
        var now = new Date();
        view = { year: now.getFullYear(), month: now.getMonth() + 1 };
        save(); saveView(); render(); renderSettings();
        toast('초기화했습니다');
      });
    });
  }

  /* ------------------------------------------------------------------ *
   * 월 이동 · 월 선택
   * ------------------------------------------------------------------ */
  /* v22 — 월 전환 피드백: 달력·예상수당 요약이 진행 방향에서 살짝 밀려 들어옵니다(180ms).
     prefers-reduced-motion 설정에서는 CSS에서 애니메이션을 끕니다. */
  function playMonthMotion(dir) {
    var cls = dir > 0 ? 'month-anim-next' : 'month-anim-prev';
    ['calendarPanel', 'summarySection'].forEach(function (id) {
      var el = $(id);
      if (!el || !el.classList) return;
      try {
        el.classList.remove('month-anim-next');
        el.classList.remove('month-anim-prev');
        void el.offsetWidth; /* 같은 방향으로 연속 이동해도 애니메이션이 다시 시작되도록 */
        el.classList.add(cls);
      } catch (e) { }
    });
  }
  function changeMonth(delta) {
    var m = view.month + delta, y = view.year;
    while (m < 1) { m += 12; y--; }
    while (m > 12) { m -= 12; y++; }
    view = { year: y, month: m };
    saveView(); render();
    playMonthMotion(delta);
  }

  /* ------------------------------------------------------------------ *
   * v22 — 좌우 스와이프로 달 이동 (달력·예상수당 요약 영역)
   *   왼쪽으로 60px 이상 → 다음 달, 오른쪽으로 60px 이상 → 이전 달.
   *   세로 스크롤(dy가 dx×1.5 이상)과 60px 미만 드래그, 멀티터치,
   *   입력·버튼·<summary>·가로 스크롤 요소 위에서 시작한 터치는 무시합니다.
   *   달력 날짜 칸(.cal-cell 버튼)은 달력의 주 스와이프 표면이라 허용하되,
   *   스와이프로 월이 바뀐 직후 따라오는 클릭(날짜 상세 열림)은 한 번 막습니다.
   * ------------------------------------------------------------------ */
  var SWIPE_MIN_DX = 60;
  var SWIPE_DIR_RATIO = 1.5;
  var swipeCtx = null;
  var swipeClickGuard = false;

  function swipeTouch(e) {
    if (!e) return null;
    if (e.changedTouches && e.changedTouches.length) return e.changedTouches[0];
    if (e.touches && e.touches.length) return e.touches[0];
    return null;
  }
  function isHorizontalScroller(el) {
    try {
      if (!el || !(el.clientWidth > 0) || !(el.scrollWidth > el.clientWidth + 1)) return false;
      var ox = '';
      try { ox = (el.style && el.style.overflowX) || ''; } catch (e1) { }
      if (!ox && typeof window.getComputedStyle === 'function') {
        try { ox = window.getComputedStyle(el).overflowX || ''; } catch (e2) { }
      }
      return ox === 'auto' || ox === 'scroll';
    } catch (err) { return false; }
  }
  function swipeIgnoreTarget(t) {
    var el = t, depth = 0;
    while (el && el.nodeType !== 9 && depth < 16) {
      var tag = el.tagName ? String(el.tagName).toUpperCase() : '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || tag === 'A' || tag === 'SUMMARY') return true;
      if (tag === 'BUTTON') {
        var cls = typeof el.className === 'string' ? el.className : '';
        if (cls.indexOf('cal-cell') < 0) return true;
      }
      if (isHorizontalScroller(el)) return true;
      el = el.parentNode;
      depth++;
    }
    return false;
  }
  function suppressSwipeClick() {
    swipeClickGuard = true;
    try {
      var guard = function (ev) {
        if (!swipeClickGuard) return;
        swipeClickGuard = false;
        try { ev.preventDefault(); ev.stopPropagation(); } catch (e) { }
        try { document.removeEventListener('click', guard, true); } catch (e2) { }
      };
      document.addEventListener('click', guard, true);
      setTimeout(function () { swipeClickGuard = false; }, 350);
    } catch (e3) { }
  }
  function swipeStart(e) {
    swipeCtx = null;
    if (!e || !e.touches || e.touches.length !== 1) return; /* 멀티터치(핀치 줌 등) 무시 */
    if (swipeIgnoreTarget(e.target)) return;
    var t = e.touches[0];
    swipeCtx = { sx: t.clientX, sy: t.clientY, lx: t.clientX, ly: t.clientY, horiz: false };
  }
  function swipeMove(e) {
    if (!swipeCtx) return;
    if (!e || !e.touches || e.touches.length !== 1) { swipeCtx = null; return; }
    var t = e.touches[0];
    swipeCtx.lx = t.clientX; swipeCtx.ly = t.clientY;
    var dx = t.clientX - swipeCtx.sx, dy = t.clientY - swipeCtx.sy;
    if (!swipeCtx.horiz) {
      /* 세로 움직임이 더 크면 페이지 스크롤로 보고 스와이프를 취소합니다. */
      if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { swipeCtx = null; return; }
      if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * SWIPE_DIR_RATIO) swipeCtx.horiz = true;
    }
  }
  function swipeEnd(e) {
    if (!swipeCtx) return;
    var ctx = swipeCtx; swipeCtx = null;
    var t = swipeTouch(e);
    var ex = t ? t.clientX : ctx.lx, ey = t ? t.clientY : ctx.ly;
    var dx = ex - ctx.sx, dy = ey - ctx.sy;
    if (Math.abs(dx) < SWIPE_MIN_DX) return;                       /* 짧은 드래그·탭은 무시 */
    if (Math.abs(dx) <= Math.abs(dy) * SWIPE_DIR_RATIO) return;    /* 수직 스크롤에 가까우면 무시 */
    changeMonth(dx <= -SWIPE_MIN_DX ? 1 : -1);                     /* 왼쪽 드래그 → 다음 달, 오른쪽 → 이전 달 */
    suppressSwipeClick();
  }
  function swipeCancel() { swipeCtx = null; }
  function bindMonthSwipe(el) {
    if (!el || typeof el.addEventListener !== 'function') return;
    try {
      el.addEventListener('touchstart', swipeStart, { passive: true });
      el.addEventListener('touchmove', swipeMove, { passive: true });
      el.addEventListener('touchend', swipeEnd, { passive: true });
      el.addEventListener('touchcancel', swipeCancel, { passive: true });
    } catch (e) { }
  }
  function jumpMonth(y, m) {
    view = { year: y, month: m };
    saveView(); closeModal(); render();
  }
  function openMonthPicker() {
    var now = new Date();
    var maxY = Math.max(2027, view.year, now.getFullYear());
    var html = '';
    for (var y = 2026; y <= maxY; y++) {
      html += '<div class="month-picker"><div class="yr">' + y + '년' + (C.ymd(y, 12, 31) < C.normalizeOfficeSchedule(state.settings.officeSchedule).anchorDate ? ' (' + esc(C.normalizeOfficeSchedule(state.settings.officeSchedule).anchorDate) + ' 4조 전환 전)' : '') + '</div>';
      for (var m = 1; m <= 12; m++) {
        var on = (y === view.year && m === view.month);
        html += '<button type="button" class="' + (on ? 'on' : '') + '" onclick="App.jumpMonth(' + y + ',' + m + ')">' + m + '월</button>';
      }
      html += '</div>';
    }
    $('modalBody').innerHTML = html;
    openModal('월 선택');
  }
  function goToday() {
    var now = new Date();
    view = { year: now.getFullYear(), month: now.getMonth() + 1 };
    saveView(); render();
  }
  function setTeam(t) {
    var s = state.settings;
    if (s.mode === 'center') s.teams.center = t; else s.teams.office = t;
    s.team = activeTeam();
    save(); render();
  }
  function switchMode(mode) {
    var s = state.settings;
    if (s.mode === mode) return;
    if (s.mode === 'office' || s.mode === 'center') s.teams[s.mode] = activeTeam();
    s.mode = mode;
    if (mode === 'desk') s.team = 1; else s.team = activeTeam();
    save(); render();
  }

  /* ------------------------------------------------------------------ *
   * 공개 App 객체 (인라인 onclick 핸들러)
   * ------------------------------------------------------------------ */
  window.App = {
    openDay: openDay, backToDay: backToDay, closeModal: closeModal,
    setTeam: setTeam, jumpMonth: jumpMonth, moveMonth: changeMonth, openMonthPicker: openMonthPicker,
    showAttendanceForm: showAttendanceForm, syncAttendanceForm: syncAttendanceForm, updateAttPreview: updateAttPreview,
    saveAttendance: saveAttendance, deleteAttendance: deleteAttendance,
    showExtraForm: showExtraForm, setExtraMode: setExtraMode, applyExtraPreset: applyExtraPreset, applyExtraMinutes: applyExtraMinutes, updateExtraPreview: updateExtraPreview, saveExtra: saveExtra, deleteExtra: deleteExtra,
    setJointOverride: setJointOverride, saveMemo: saveMemo,
    saveDesk: saveDesk, deleteDesk: deleteDesk,
    openEventForm: openEventForm, pickEventColor: pickEventColor, syncEventForm: syncEventForm,
    saveEvent: saveEvent, deleteEvent: deleteEvent,
    savePaySettings: savePaySettings, setRank: setRank, changeRateYearView: changeRateYearView, resetRates: resetRates, addRateYear: addRateYear,
    saveDisplaySettings: saveDisplaySettings, resetColors: resetColors, setTheme: setTheme,
    setShiftColor: setShiftColor, setTeamColor: setTeamColor, resetTeamColors: resetTeamColors, resetAllColors: resetAllColors,
    saveScheduleSettings: saveScheduleSettings, resetSchedules: resetSchedules, setOfficePattern: setOfficePattern,
    moveModeOrder: moveModeOrder, resetModeOrder: resetModeOrder,
    settingsBack: settingsBack, openSettingsGroup: openSettingsGroup,
    setTeamFromSettings: setTeamFromSettings, setModeFromSettings: setModeFromSettings, dismissOnboard: dismissOnboard,
    addExtraHoliday: addExtraHoliday, removeExtraHoliday: removeExtraHoliday,
    exportXlsx: exportXlsx, exportCsvAll: exportCsvAll, exportBackup: exportBackup, pickImport: pickImport, resetAll: resetAll,
    checkForUpdate: checkForUpdate
  };

  /* ------------------------------------------------------------------ *
   * 초기화
   * ------------------------------------------------------------------ */
  function bind() {
    $('prevMonth').addEventListener('click', function () { changeMonth(-1); });
    $('nextMonth').addEventListener('click', function () { changeMonth(1); });
    /* v22 — 예상수당 요약 영역의 월 이동 버튼(‹ ›)과 달력·요약 좌우 스와이프 */
    $('summarySection').addEventListener('click', function (e) {
      var t = e && e.target;
      var b = (t && typeof t.closest === 'function') ? t.closest('[data-sum-move]') : null;
      if (!b) return;
      var d = parseInt(b.getAttribute('data-sum-move'), 10);
      if (d === -1 || d === 1) changeMonth(d);
    });
    bindMonthSwipe($('calendarPanel'));
    bindMonthSwipe($('summarySection'));
    $('monthLabel').addEventListener('click', openMonthPicker);
    $('todayBtn').addEventListener('click', goToday);
    $('btnSettings').addEventListener('click', openSettings);
    $('modalClose').addEventListener('click', closeModal);
    var backBtn = $('modalBack');
    if (backBtn) backBtn.addEventListener('click', settingsBack);
    $('modeTabs').addEventListener('click', function (e) {
      var b = e.target.closest('button[data-mode]');
      if (b) switchMode(b.getAttribute('data-mode'));
    });
    $('importFile').addEventListener('change', handleImportFile);
    modalEl().addEventListener('click', function (e) {
      if (e.target !== modalEl()) return;
      /* 설정 화면은 스마트폰에서 화면을 가득 채우므로, 시트 안쪽 여백(상태표시줄 안전영역 등)을 누른 것을
         백드롭 클릭으로 오해해 닫지 않도록 실제로 시트 바깥을 누른 경우에만 닫습니다. */
      if (isSettingsSheet() && typeof modalEl().getBoundingClientRect === 'function' && typeof e.clientX === 'number') {
        var r = modalEl().getBoundingClientRect();
        if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) return;
      }
      closeModal();
    });
    /* v20 — 모바일 키보드가 올라와 입력창·팝업이 가려지지 않도록 초점을 받은 입력칸을 시트 가운데로 부드럽게 스크롤합니다. */
    try {
      $('modalBody').addEventListener('focusin', function (e) {
        var t = e && e.target;
        if (!t || !t.tagName) return;
        var tag = String(t.tagName).toUpperCase();
        if (tag !== 'INPUT' && tag !== 'SELECT' && tag !== 'TEXTAREA') return;
        try {
          setTimeout(function () { if (t.scrollIntoView) t.scrollIntoView({ block: 'center', behavior: 'smooth' }); }, 280);
        } catch (err) { }
      });
    } catch (e) { }
    modalEl().addEventListener('close', function () {
      /* ESC·백드롭 클릭 등 어떤 경로로 닫혀도 설정 전용 클래스·스크롤 잠금을 정리하고 달력 스크롤을 복원합니다. */
      deactivateSettingsSheet();
      modalCtx.day = null; modalCtx.eventFromDay = null;
    });
    $('confirmOk').addEventListener('click', function () { settleAsk(true); });
    $('confirmCancel').addEventListener('click', function () { settleAsk(false); });
    var cdlg = confirmEl();
    if (cdlg) {
      cdlg.addEventListener('click', function (e) { if (e.target === cdlg) settleAsk(false); });
      cdlg.addEventListener('cancel', function (e) { e.preventDefault(); settleAsk(false); });
      cdlg.addEventListener('close', function () { if (askCtx.resolve && !askCtx.closing) settleAsk(false); });
    }
  }

  /* ------------------------------------------------------------------ *
   * 서비스 워커 등록 · 자동 업데이트
   *   아이폰 홈 화면 앱은 한동안 닫아 두면 예전 캐시 화면이 그대로 남기 쉽습니다.
   *   · 등록할 때 updateViaCache:'none' → sw.js 자체도 늘 서버에서 새로 확인
   *   · 앱으로 돌아올 때(visibilitychange)마다 reg.update()로 새 버전 확인
   *   · 새 워커가 화면을 넘겨받으면(controllerchange) 딱 한 번 새로고침
   *   · 설정 화면의 '최신 버전 확인' 버튼으로 캐시를 비우고 새로 받기
   * ------------------------------------------------------------------ */
  var APP_VERSION = 'v24';
  var CACHE_PREFIX = 'pay119-';
  var swReg = null;
  var swReloading = false;
  var swHadController = false;
  var swLastUpdateTry = 0;
  try { swHadController = !!(navigator.serviceWorker && navigator.serviceWorker.controller); } catch (e) { }

  function swSupported() {
    try {
      if (!('serviceWorker' in navigator) || !navigator.serviceWorker || typeof navigator.serviceWorker.register !== 'function') return false;
      var proto = (window.location && window.location.protocol) || '';
      return proto === 'http:' || proto === 'https:'; /* file:// · pickle: 등에서는 등록하지 않음 */
    } catch (e) { return false; }
  }

  // 새 워커 확인 — 5초 안에 이미 확인했으면 건너뜁니다(화면 전환마다 부르므로).
  function updateSW(force) {
    if (!swReg || typeof swReg.update !== 'function') return;
    var now = Date.now();
    if (!force && now - swLastUpdateTry < 5000) return;
    swLastUpdateTry = now;
    try {
      var p = swReg.update();
      if (p && typeof p.catch === 'function') p.catch(function () { });
    } catch (e) { /* ignore */ }
  }

  function registerSW() {
    if (!swSupported()) return;
    try {
      navigator.serviceWorker.addEventListener('controllerchange', function () {
        /* 처음 설치 때는 화면이 이미 최신이므로 깜빡이지 않게 넘어갑니다.
           이미 워커가 잡고 있던 상태에서 바뀐 것(=업데이트)만 한 번 새로고침합니다. */
        if (!swHadController) { swHadController = true; return; }
        if (swReloading) return;
        swReloading = true;
        try { window.location.reload(); } catch (e) { }
      });
    } catch (e) { /* ignore */ }

    try {
      window.addEventListener('load', function () {
        try {
          var p = navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' });
          if (p && typeof p.then === 'function') {
            p.then(function (reg) { swReg = reg; updateSW(true); })
              .catch(function () { /* file:// 실행 등: 조용히 넘어감 */ });
          } else if (p && typeof p.catch === 'function') {
            p.catch(function () { });
          }
        } catch (e) { /* 미니앱 웹뷰 등: 조용히 넘어감 */ }
      });
    } catch (e) { /* ignore */ }

    try {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') updateSW(false);
      });
      window.addEventListener('pageshow', function () { updateSW(false); });
      window.addEventListener('online', function () { updateSW(false); });
    } catch (e) { /* ignore */ }
  }

  /* 앱 캐시(pay119-*)를 모두 지웁니다. */
  function clearAppCaches() {
    try {
      if (!window.caches || typeof window.caches.keys !== 'function') return Promise.resolve(false);
      return window.caches.keys().then(function (keys) {
        var mine = keys.filter(function (k) { return String(k).indexOf(CACHE_PREFIX) === 0; });
        return Promise.all(mine.map(function (k) { return window.caches.delete(k); })).then(function () { return true; });
      }).catch(function () { return false; });
    } catch (e) { return Promise.resolve(false); }
  }

  /* '최신 버전 확인' — 캐시를 비우고 서비스 워커를 새로 확인한 뒤 화면을 새로 고칩니다. */
  function checkForUpdate() {
    var online = (typeof navigator.onLine === 'boolean') ? navigator.onLine : true;
    if (!online) { toast('오프라인 상태입니다. 인터넷에 연결한 뒤 다시 눌러 주세요'); return; }
    toast('최신 버전을 확인하는 중입니다…');
    var work = [clearAppCaches()];
    if (swReg && typeof swReg.update === 'function') {
      try {
        var up = swReg.update();
        if (up && typeof up.catch === 'function') up.catch(function () { });
        work.push(up);
      } catch (e) { /* ignore */ }
    }
    Promise.all(work).catch(function () { }).then(function () {
      // 새로 받은 워커가 대기 중이면 바로 넘겨받게 하고, 화면을 새로 고칩니다.
      try { if (swReg && swReg.waiting && typeof swReg.waiting.postMessage === 'function') swReg.waiting.postMessage({ type: 'SKIP_WAITING' }); } catch (e) { }
      swReloading = true;
      try { setTimeout(function () { try { window.location.reload(); } catch (e) { } }, 250); } catch (e) { }
    });
  }

  function init() {
    try {
      var saved = JSON.parse(localStorage.getItem(VIEW_KEY));
      if (saved && saved.year >= 2000 && saved.month >= 1 && saved.month <= 12) view = { year: saved.year, month: saved.month };
    } catch (e) { /* ignore */ }
    if (!view || !view.year) {
      var now = new Date();
      view = { year: now.getFullYear(), month: now.getMonth() + 1 };
    }
    state.settings.team = state.settings.mode === 'desk' ? 1 : activeTeam();
    bind();
    render();
    registerSW();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

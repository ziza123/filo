// Filo — non-commercial demo. All people, places and events are synthetic.
// Everything is stored only in this browser (localStorage). No network calls.
(function () {
  'use strict';

  var STORE_KEY = 'filo-state-v2';
  var HOUR = 3600 * 1000;
  var DAY = 24 * HOUR;
  var ME = 'rosa'; // the person using the "Persona" view

  // ---------- state ----------
  function seed() {
    var start = new Date();
    start.setHours(9, 0, 0, 0);
    var t = start.getTime();
    function at(daysFromNow, hour, minute) {
      var d = new Date(t + daysFromNow * DAY);
      d.setHours(hour, minute || 0, 0, 0);
      return d.getTime();
    }
    // Synthetic check-in history. Pattern: 14 days ago -> yesterday, '1' = tapped "Sto bene".
    function hist(pattern, hour) {
      var out = [];
      for (var i = 0; i < pattern.length; i++) if (pattern[i] === '1') out.push(at(i - pattern.length, hour, 0));
      return out;
    }
    return {
      lang: 'it',
      role: 'person',
      tab: 'today',
      simTime: t,
      people: [
        { id: 'rosa', name: 'Rosa', age: 82, g: 'f', lastCheckin: at(-1, 9, 0), history: hist('11011111110111', 9), calledAt: null, wantsCall: false },
        { id: 'giuseppe', name: 'Giuseppe', age: 88, g: 'm', lastCheckin: at(0, 8, 30), history: hist('11111111111111', 8).concat([at(0, 8, 30)]), calledAt: null, wantsCall: false },
        { id: 'lucia', name: 'Lucia', age: 79, g: 'f', lastCheckin: at(-2, 10, 0), history: hist('11011010010010', 10), calledAt: null, wantsCall: false }
      ],
      together: {},
      reminders: [
        { id: 'r1', text: { it: 'Visita dal medico di famiglia', en: 'Visit to the family doctor' }, when: at(3, 10, 30), kind: 'visit', done: false },
        { id: 'r2', text: { it: 'Screening mammografico (invito dell’azienda sanitaria)', en: 'Mammography screening (health authority invitation)' }, when: at(10, 9, 0), kind: 'screening', done: false },
        { id: 'r3', text: { it: 'Chiamare la nipote Giulia', en: 'Call granddaughter Giulia' }, when: at(1, 18, 0), kind: 'other', done: false }
      ],
      interests: {},
      log: [
        { t: at(0, 8, 30), key: 'logCheckin', who: 'giuseppe' }
      ]
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) { /* storage may be unavailable: fall back to seed */ }
    return seed();
  }

  var state = load();

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* ignore */ }
  }

  // ---------- helpers ----------
  function t(key, vars) {
    var s = (I18N[state.lang] && I18N[state.lang][key]) || I18N.it[key] || key;
    if (vars) Object.keys(vars).forEach(function (k) { s = s.split('{' + k + '}').join(vars[k]); });
    return s;
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function locale() { return state.lang === 'it' ? 'it-IT' : 'en-GB'; }
  function fmt(ms, withTime) {
    var o = { weekday: 'short', day: 'numeric', month: 'short' };
    if (withTime) { o.hour = '2-digit'; o.minute = '2-digit'; }
    return new Intl.DateTimeFormat(locale(), o).format(new Date(ms));
  }
  function startOfDay(ms) { var d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); }
  function dayKey(ms) { var d = new Date(ms); return d.getFullYear() + '-' + d.getMonth() + '-' + d.getDate(); }
  function sameDay(a, b) { return a != null && b != null && dayKey(a) === dayKey(b); }
  function person(id) { return state.people.filter(function (p) { return p.id === id; })[0]; }
  function reminderText(r) { return typeof r.text === 'string' ? r.text : (r.text[state.lang] || r.text.it); }
  function addLog(key, who, extra, by) {
    state.log.unshift({ t: state.simTime, key: key, who: who, what: extra || null, by: by || null });
    state.log = state.log.slice(0, 30);
  }

  // Status is a plain timer rule, never a health assessment.
  function status(p) {
    var now = state.simTime;
    if (sameDay(p.lastCheckin, now)) return 'ok';
    if (sameDay(p.calledAt, now)) return 'called';
    var silentDays = p.lastCheckin == null ? 99 : Math.round((startOfDay(now) - startOfDay(p.lastCheckin)) / DAY);
    if (silentDays >= 2) return 'silent';
    if (new Date(now).getHours() >= 12) return 'missed';
    return 'waiting';
  }

  // ---------- views ----------
  var LOGO = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#d9f0ec"/>' +
    '<path d="M6 24c5-10 9 6 14-4s9 6 14-4" fill="none" stroke="#0f766e" stroke-width="3" stroke-linecap="round"/>' +
    '<circle cx="6" cy="24" r="3" fill="#0f766e"/><circle cx="34" cy="16" r="3" fill="#0f766e"/></svg>';

  function header() {
    return '<header class="top">' +
      '<div class="brand">' + LOGO + '<div><b>Filo</b><span>' + t('tagline') + '</span></div></div>' +
      '<div class="controls">' +
        '<div class="seg" role="group" aria-label="Vista">' +
          btnSeg('role', 'person', t('rolePerson'), state.role === 'person') +
          btnSeg('role', 'circle', t('roleCircle'), state.role === 'circle') +
          btnSeg('role', 'volunteer', t('roleVolunteer'), state.role === 'volunteer') +
        '</div>' +
        '<div class="seg" role="group" aria-label="Lingua">' +
          btnSeg('lang', 'it', 'IT', state.lang === 'it') +
          btnSeg('lang', 'en', 'EN', state.lang === 'en') +
        '</div>' +
      '</div></header>' +
      '<p class="banner">' + t('banner') + '</p>';
  }
  function btnSeg(action, value, label, on) {
    return '<button data-action="' + action + '" data-value="' + value + '" aria-pressed="' + on + '">' + label + '</button>';
  }

  function tabs() {
    var list = state.role === 'person'
      ? [['today', 'tabToday'], ['reminders', 'tabReminders'], ['orient', 'tabOrient'], ['community', 'tabCommunity'], ['info', 'tabInfo']]
      : [['today', 'tabToday'], ['orient', 'tabOrient'], ['info', 'tabInfo']];
    if (!list.some(function (x) { return x[0] === state.tab; })) state.tab = 'today';
    return '<nav class="tabs">' + list.map(function (x) {
      return '<button data-action="tab" data-value="' + x[0] + '"' + (state.tab === x[0] ? ' aria-current="page"' : '') + '>' + t(x[1]) + '</button>';
    }).join('') + '</nav>';
  }

  function upcoming(limit) {
    return state.reminders
      .filter(function (r) { return !r.done && r.when >= state.simTime - HOUR; })
      .sort(function (a, b) { return a.when - b.when; })
      .slice(0, limit || 99);
  }
  function kindLabel(k) { return t(k === 'visit' ? 'kindVisit' : k === 'screening' ? 'kindScreening' : 'kindOther'); }

  function greetingKey() {
    var h = new Date(state.simTime).getHours();
    return h >= 18 || h < 5 ? 'helloEvening' : h >= 13 ? 'helloAfternoon' : 'hello';
  }

  function viewPersonToday() {
    var me = person(ME);
    var checked = sameDay(me.lastCheckin, state.simTime);
    var next = upcoming(2);
    return '<section class="stack">' +
      '<h2>' + t(greetingKey(), { name: me.name }) + '</h2>' +
      (checked
        ? '<div class="checked" role="status"><b>' + t('checkedTitle') + '</b>' + t('checkedText') + '</div>'
        : '<button class="checkin" data-action="checkin">' + t('checkin') + '<small>' + t('checkinHint') + '</small></button>') +
      '<button class="btn block" data-action="wantcall"' + (me.wantsCall ? ' disabled' : '') + '>' +
        (me.wantsCall ? t('wantCallSent') : t('wantCall')) + '</button>' +
      togetherForMe() +
      '<div class="card"><h3>' + t('nextReminders') + '</h3>' +
        (next.length ? '<ul class="list">' + next.map(function (r) {
          return '<li><div class="row"><span>' + esc(reminderText(r)) + '</span><span class="pill kind">' + kindLabel(r.kind) + '</span></div>' +
            '<div class="muted small">' + fmt(r.when, true) + '</div></li>';
        }).join('') + '</ul>' : '<p class="muted">' + t('noReminders') + '</p>') +
      '</div>' +
      '<button class="btn danger block" data-action="sos">' + t('sos') + ' · 112</button>' +
    '</section>';
  }

  function togetherForMe() {
    var ids = Object.keys(state.together);
    if (!ids.length) return '';
    return '<div class="card"><h3>' + t('togetherYouTitle') + '</h3>' + ids.map(function (id) {
      return '<p>' + t(id === 'a4' ? 'togetherCallYou' : 'togetherYou', { by: esc(state.together[id]), what: t(id + 't') }) + '</p>';
    }).join('') + '</div>';
  }

  function viewReminders() {
    var items = state.reminders.slice().sort(function (a, b) { return a.when - b.when; });
    var d = new Date(state.simTime + DAY);
    var pad = function (n) { return String(n).padStart(2, '0'); };
    var defWhen = d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + 'T10:00';
    return '<section class="stack">' +
      '<h2>' + t('remTitle') + '</h2>' +
      '<div class="card"><ul class="list">' + items.map(function (r) {
        return '<li><div class="row"><span class="' + (r.done ? 'done' : '') + '">' + esc(reminderText(r)) + '</span><span class="pill kind">' + kindLabel(r.kind) + '</span></div>' +
          '<div class="row"><span class="muted small">' + fmt(r.when, true) + '</span><span class="row">' +
          '<button class="btn sm" data-action="toggle" data-id="' + r.id + '">' + (r.done ? t('undo') : t('done')) + '</button>' +
          '<button class="btn sm ghost" data-action="remove" data-id="' + r.id + '">' + t('remove') + '</button></span></div></li>';
      }).join('') + '</ul></div>' +
      '<form class="card grid" data-form="reminder"><h3>' + t('remAdd') + '</h3>' +
        '<label>' + t('remWhat') + '<input name="text" required maxlength="80" placeholder="' + t('remPlaceholder') + '"></label>' +
        '<label>' + t('remWhen') + '<input name="when" type="datetime-local" required value="' + defWhen + '"></label>' +
        '<label>' + t('remKind') + '<select name="kind">' +
          '<option value="visit">' + t('kindVisit') + '</option>' +
          '<option value="screening">' + t('kindScreening') + '</option>' +
          '<option value="other">' + t('kindOther') + '</option></select></label>' +
        '<button class="btn primary" type="submit">' + t('add') + '</button>' +
      '</form>' +
      '<div class="card"><h3>' + t('screeningTitle') + '</h3><p>' + t('screeningText') + '</p></div>' +
    '</section>';
  }

  function viewOrient() {
    var items = [['o1t', 'o1d'], ['o2t', 'o2d'], ['o3t', 'o3d']];
    return '<section class="stack">' +
      '<h2>' + t('orientTitle') + '</h2><p class="muted">' + t('orientIntro') + '</p>' +
      items.map(function (x) { return '<div class="card"><h3>' + t(x[0]) + '</h3><p>' + t(x[1]) + '</p></div>'; }).join('') +
      '<div class="card person missed"><h3>' + t('o4t') + '</h3><p>' + t('o4d') + '</p>' +
        '<a class="btn danger block" href="tel:112">' + t('sosCall') + '</a></div>' +
    '</section>';
  }

  function viewCommunity() {
    var acts = [['a1', 'a1t', 'a1d'], ['a2', 'a2t', 'a2d'], ['a3', 'a3t', 'a3d'], ['a4', 'a4t', 'a4d']];
    return '<section class="stack">' +
      '<h2>' + t('comTitle') + '</h2><p class="muted">' + t('comIntro') + '</p>' +
      acts.map(function (a) {
        var on = !!state.interests[a[0]];
        var by = state.together[a[0]];
        return '<div class="card"><h3>' + t(a[1]) + '</h3><p>' + t(a[2]) + '</p>' +
          '<button class="btn sm" data-action="interest" data-id="' + a[0] + '"' + (on ? ' disabled' : '') + '>' +
          (on ? t('interestedOn') : t('interested')) + '</button>' +
          (by ? '<p class="pill called">' + t(a[0] === 'a4' ? 'togetherCallYou' : 'togetherYou', { by: esc(by), what: t(a[1]) }) + '</p>' : '') +
          '</div>';
      }).join('') +
      '<div class="card"><h3>' + t('tipTitle') + '</h3><p>' + t('tipText') + '</p><p class="muted small">EpiCentro ISS, PASSI 2022-2023</p></div>' +
    '</section>';
  }

  function viewCircle() {
    var order = { silent: 0, missed: 1, waiting: 2, called: 3, ok: 4 };
    var people = state.people.slice().sort(function (a, b) { return order[status(a)] - order[status(b)]; });
    return '<section class="stack">' +
      '<h2>' + t('circleTitle') + '</h2><p class="muted">' + t('circleIntro') + '</p>' +
      people.map(function (p) {
        var s = status(p);
        var pillCls = s === 'silent' ? 'missed' : s;
        var label = s === 'ok' ? t('stOk_' + p.g) : s === 'called' ? t('stCalled_' + p.g) : s === 'waiting' ? t('stWaiting') : t('stMissed');
        var needCall = s === 'missed' || s === 'silent' || p.wantsCall;
        return '<div class="card person' + (s === 'missed' || s === 'silent' ? ' missed' : '') + '">' +
          '<div class="row"><h3>' + esc(p.name) + ' <span class="muted small">· ' + p.age + ' ' + t('years') + '</span></h3>' +
          '<span class="pill ' + pillCls + '">' + label + '</span></div>' +
          '<p class="muted small">' + t('lastSeen', { when: p.lastCheckin ? fmt(p.lastCheckin, true) : t('never') }) + '</p>' +
          historyStrip(p) +
          (p.wantsCall ? '<p><b>' + t('logWantCall', { name: esc(p.name) }) + '</b></p>' : '') +
          (s === 'missed' ? '<p>' + t('missedHint') + '</p>' : '') +
          (s === 'silent' ? '<p>' + t('silentHint') + '</p>' : '') +
          (needCall ? '<button class="btn primary sm" data-action="called" data-id="' + p.id + '" data-by="Marta">' + t('iCalled') + '</button>' : '') +
        '</div>';
      }).join('') +
      togetherCard('Marta') +
      logCard() +
    '</section>';
  }

  // 14 squares, one per day: in touch or not. A record of contact, not a score.
  function historyStrip(p) {
    var cells = '', n = 0;
    for (var i = 13; i >= 0; i--) {
      var day = state.simTime - i * DAY;
      var on = (p.history || []).some(function (h) { return sameDay(h, day); });
      if (on) n++;
      cells += '<span class="day' + (on ? ' on' : '') + '" title="' + fmt(day) + '"></span>';
    }
    var label = t('historyLabel', { n: n });
    return '<div class="strip" role="img" aria-label="' + label + '">' + cells + '</div><p class="muted small">' + label + '</p>';
  }

  function logCard() {
    return '<div class="card"><h3>' + t('logTitle') + '</h3>' +
      (state.log.length ? '<ul class="list">' + state.log.slice(0, 8).map(function (e) {
        var p = person(e.who);
        return '<li><div>' + t(e.key, { name: esc(p ? p.name : '?'), what: esc(e.what ? t(e.what) : ''), by: esc(e.by || 'Marta') }) + '</div>' +
          '<div class="muted small">' + fmt(e.t, true) + '</div></li>';
      }).join('') + '</ul>' : '<p class="muted">' + t('logEmpty') + '</p>') +
    '</div>';
  }

  // Activities Rosa is interested in: someone from the circle offers to go with her.
  function togetherCard(by) {
    var me = person(ME);
    var ids = Object.keys(state.interests);
    var body = ids.length ? '<ul class="list">' + ids.map(function (id) {
      var taken = state.together[id];
      var call = id === 'a4';
      return '<li><div>' + t('logInterest', { name: esc(me.name), what: t(id + 't') }) + '</div>' +
        (taken
          ? '<p class="pill called">' + t(call ? 'togetherTakenCall' : 'togetherTaken', { by: esc(taken), name: esc(me.name) }) + '</p>'
          : '<button class="btn primary sm" data-action="together" data-id="' + id + '" data-by="' + by + '">' +
            t(call ? 'callFor' : 'goWith', { name: esc(me.name) }) + '</button>') +
      '</li>';
    }).join('') + '</ul>' : '<p class="muted">' + t('togetherEmpty') + '</p>';
    return '<div class="card"><h3>' + t('togetherTitle') + '</h3>' + body + '</div>';
  }

  function viewVolunteer() {
    var toCall = state.people.filter(function (p) {
      var s = status(p);
      return p.wantsCall || s === 'missed' || s === 'silent';
    });
    return '<section class="stack">' +
      '<h2>' + t('volHello') + '</h2><p class="muted">' + t('volIntro') + '</p>' +
      '<div class="card"><h3>' + t('volCallTitle') + '</h3>' +
        (toCall.length ? '<ul class="list">' + toCall.map(function (p) {
          return '<li><div class="row"><b>' + esc(p.name) + ' <span class="muted small">· ' + p.age + ' ' + t('years') + '</span></b>' +
            '<button class="btn primary sm" data-action="called" data-id="' + p.id + '" data-by="Luca">' + t('iCalled') + '</button></div>' +
            '<p class="muted small">' + t(p.wantsCall ? 'reasonWants' : 'reasonMissed') + '</p></li>';
        }).join('') + '</ul>' : '<p class="muted">' + t('volCallEmpty') + '</p>') +
      '</div>' +
      togetherCard('Luca') +
      logCard() +
    '</section>';
  }

  function viewInfo() {
    var stats = [['40%', 's1', 's1src'], ['14%', 's2', 's2src'], ['58,4%', 's3', 's3src']];
    return '<section class="stack">' +
      '<h2>' + t('infoTitle') + '</h2>' +
      '<div class="stats">' + stats.map(function (s) {
        var num = state.lang === 'en' ? s[0].replace(',', '.') : s[0];
        return '<div class="card stat"><b>' + num + '</b><p>' + t(s[1]) + '</p><p class="muted small">' + t(s[2]) + '</p></div>';
      }).join('') + '</div>' +
      '<div class="card"><h3>' + t('notTitle') + '</h3><ul>' +
        ['n1', 'n2', 'n3', 'n4', 'n5'].map(function (k) { return '<li>' + t(k) + '</li>'; }).join('') +
      '</ul></div>' +
    '</section>';
  }

  function footer() {
    return '<footer class="foot"><p>' + t('foot') + ' <strong>' + t('footSos') + '</strong></p>' +
      '<p>' + t('license') + '</p>' +
      '<details class="demo"' + (box.connected ? ' open' : '') + '><summary>Filo Box</summary>' +
        '<p class="muted">' + t('boxIntro') + '</p>' +
        (box.connected
          ? '<div class="row"><span class="pill ok">' + t('boxConnected') + '</span>' +
            '<button class="btn sm ghost" data-action="box-disconnect">' + t('boxDisconnect') + '</button></div>'
          : box.supported
            ? '<div class="row"><button class="btn sm" data-action="box-connect">' + t('boxConnect') + '</button></div>'
            : '<p class="small">' + t('boxUnsupported') + '</p>') +
        (box.error ? '<p class="small">' + esc(box.error) + '</p>' : '') +
      '</details>' +
      '<details class="demo sim"><summary>' + t('demo') + '</summary>' +
        '<p class="muted">' + t('simNow', { when: fmt(state.simTime, true) }) + '</p>' +
        '<div class="row">' +
          '<button class="btn sm ghost" data-action="advance" data-value="6">' + t('plus6') + '</button>' +
          '<button class="btn sm ghost" data-action="advance" data-value="24">' + t('plus1d') + '</button>' +
          '<button class="btn sm ghost" data-action="reset">' + t('reset') + '</button>' +
        '</div></details></footer>';
  }

  function render() {
    document.documentElement.lang = state.lang;
    var body;
    if (state.role === 'circle' || state.role === 'volunteer') {
      body = state.tab === 'orient' ? viewOrient() : state.tab === 'info' ? viewInfo()
        : state.role === 'volunteer' ? viewVolunteer() : viewCircle();
    } else {
      body = ({ today: viewPersonToday, reminders: viewReminders, orient: viewOrient, community: viewCommunity, info: viewInfo }[state.tab] || viewPersonToday)();
    }
    var openDemo = document.querySelector('details.sim[open]') !== null;
    document.getElementById('app').innerHTML = header() + tabs() + '<main>' + body + '</main>' + footer();
    if (openDemo) document.querySelector('details.sim').open = true;
    save();
    syncBox();
  }

  function markInTouch(logKey) {
    var me = person(ME);
    me.lastCheckin = state.simTime; me.wantsCall = false;
    me.history = (me.history || []).concat([state.simTime]);
    addLog(logKey, ME);
  }

  // ---------- Filo Box (USB, Web Serial) ----------
  // The box only sends button presses and door openings. No health data exists.
  var box = { supported: typeof navigator !== 'undefined' && 'serial' in navigator, port: null, reader: null, writer: null, connected: false, lastSent: null, error: null };

  function handleBoxLine(line) {
    if (line === 'CHECKIN') { markInTouch('logBoxCheckin'); render(); }
    else if (line === 'DOOR') { markInTouch('logDoor'); render(); }
    else if (line === 'SOS') { addLog('logSosBox', ME); render(); sendBox('SOSACK'); openSos(); }
    else if (line.indexOf('HELLO') === 0) { box.lastSent = null; syncBox(); }
  }

  function sendBox(cmd) {
    if (!box.writer) return;
    box.writer.write(new TextEncoder().encode(cmd + '\n')).catch(function () { /* box unplugged */ });
  }

  // Tell the box whether today's "Sto bene" is done (green LED steady) or not (slow blink).
  function syncBox() {
    if (!box.connected) return;
    var cmd = sameDay(person(ME).lastCheckin, state.simTime) ? 'OK' : 'WAIT';
    if (cmd !== box.lastSent) { box.lastSent = cmd; sendBox(cmd); }
  }

  async function connectBox() {
    box.error = null;
    try {
      var port = await navigator.serial.requestPort();
      await port.open({ baudRate: 115200 });
      box.port = port;
      box.writer = port.writable.getWriter();
      box.connected = true;
      box.lastSent = null;
      render();
      sendBox('PING');
      readBox(port);
    } catch (e) {
      box.error = e && e.name === 'NotFoundError' ? null : String((e && e.message) || e);
      render();
    }
  }

  async function readBox(port) {
    var decoder = new TextDecoder();
    var buf = '';
    box.reader = port.readable.getReader();
    try {
      for (;;) {
        var r = await box.reader.read();
        if (r.done) break;
        buf += decoder.decode(r.value, { stream: true });
        var lines = buf.split('\n');
        buf = lines.pop();
        lines.forEach(function (l) { l = l.trim(); if (l) handleBoxLine(l); });
      }
    } catch (e) { /* unplugged */ }
    try { box.reader.releaseLock(); } catch (e) { /* ignore */ }
    try { box.writer.releaseLock(); } catch (e) { /* ignore */ }
    try { await port.close(); } catch (e) { /* ignore */ }
    box.reader = null; box.writer = null; box.port = null; box.connected = false;
    render();
  }

  function disconnectBox() {
    if (box.reader) box.reader.cancel().catch(function () {});
  }

  // For testing without hardware: FiloBox.receive('CHECKIN' | 'SOS' | 'DOOR').
  window.FiloBox = { receive: handleBoxLine };

  // ---------- SOS dialog ----------
  var dialog = document.getElementById('dialog');
  function openSos() {
    if (dialog.open) return;
    dialog.innerHTML = '<h2>' + t('sosTitle') + '</h2><p>' + t('sosText') + '</p>' +
      '<a class="btn danger block" href="tel:112" data-action="sos-call">' + t('sosCall') + '</a>' +
      '<p class="muted small">' + t('sosCircle') + '</p>' +
      '<button class="btn ghost block" data-action="sos-cancel">' + t('cancel') + '</button>';
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
  }
  dialog.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    if (el.dataset.action === 'sos-call') { addLog('logSos', ME); save(); }
    dialog.close();
    render();
  });

  // ---------- events ----------
  document.getElementById('app').addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var a = el.dataset.action, v = el.dataset.value, id = el.dataset.id;
    var me = person(ME);
    switch (a) {
      case 'role': state.role = v; state.tab = 'today'; break;
      case 'lang': state.lang = v; break;
      case 'tab': state.tab = v; break;
      case 'checkin': markInTouch('logCheckin'); break;
      case 'box-connect': connectBox(); return;
      case 'box-disconnect': disconnectBox(); return;
      case 'wantcall':
        me.wantsCall = true; addLog('logWantCall', ME); break;
      case 'sos': openSos(); return;
      case 'toggle':
        state.reminders.forEach(function (r) { if (r.id === id) r.done = !r.done; }); break;
      case 'remove':
        state.reminders = state.reminders.filter(function (r) { return r.id !== id; }); break;
      case 'interest':
        state.interests[id] = true; addLog('logInterest', ME, id + 't'); break;
      case 'called': {
        var p = person(id);
        p.calledAt = state.simTime; p.wantsCall = false;
        addLog('logCalled', id, null, el.dataset.by || 'Marta'); break;
      }
      case 'together':
        state.together[id] = el.dataset.by;
        addLog(id === 'a4' ? 'logTogetherCall' : 'logTogether', ME, id + 't', el.dataset.by); break;
      case 'advance': state.simTime += Number(v) * HOUR; break;
      case 'reset': {
        var keep = { lang: state.lang, role: state.role };
        state = seed(); state.lang = keep.lang; state.role = keep.role; break;
      }
      default: return;
    }
    render();
  });

  document.getElementById('app').addEventListener('submit', function (e) {
    var form = e.target;
    if (form.dataset.form !== 'reminder') return;
    e.preventDefault();
    var fd = new FormData(form);
    var text = String(fd.get('text') || '').trim();
    var when = new Date(String(fd.get('when'))).getTime();
    if (!text || isNaN(when)) return;
    state.reminders.push({ id: 'r' + Date.now(), text: text, when: when, kind: String(fd.get('kind')), done: false });
    render();
  });

  render();
})();

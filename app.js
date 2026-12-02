(function () {
  'use strict';

  var STORE_KEY = 'filo-state-v3';
  var HOUR = 3600 * 1000;
  var DAY = 24 * HOUR;
  var ME = 'rosa';
  var BOX_OWNER = 'giuseppe';
  var KM_PER_UNIT = 0.008;
  var REPO_HW = 'https://github.com/ziza123/filo/tree/main/hardware';

  var PROGRAMS = { mammo: { every: 2 }, cervix: { every: 5 }, colon: { every: 2 } };

  var SERVICES = [
    { id: 's1', x: 300, y: 175, offers: ['colon', 'cervix'], bus: '2', stepFree: true },
    { id: 's2', x: 530, y: 70, offers: ['mammo', 'colon', 'cervix'], bus: '1', stepFree: true },
    { id: 's3', x: 120, y: 265, offers: ['cervix'], bus: '3', stepFree: false },
    { id: 's4', x: 255, y: 110, offers: ['mammo'], bus: '1', stepFree: true }
  ];

  function seed() {
    var start = new Date();
    start.setHours(9, 0, 0, 0);
    var t = start.getTime();
    function at(daysFromNow, hour, minute) {
      var d = new Date(t + daysFromNow * DAY);
      d.setHours(hour, minute || 0, 0, 0);
      return d.getTime();
    }
    var slots = [];
    var plan = { s1: [[3, 9], [6, 11], [10, 15]], s2: [[2, 8, 30], [5, 14], [9, 10]], s3: [[4, 10], [8, 16]], s4: [[3, 10, 30], [7, 11]] };
    Object.keys(plan).forEach(function (svc) {
      plan[svc].forEach(function (p, i) { slots.push({ id: svc + '-' + i, svc: svc, t: at(p[0], p[1], p[2] || 0), taken: false }); });
    });
    return {
      lang: 'it',
      role: 'person',
      tab: 'today',
      simTime: t,
      people: [
        { id: 'rosa', name: 'Rosa', age: 66, g: 'f', channel: 'app', home: { x: 225, y: 150 } },
        { id: 'giuseppe', name: 'Giuseppe', age: 72, g: 'm', channel: 'box', home: { x: 430, y: 235 } },
        { id: 'lucia', name: 'Lucia', age: 58, g: 'f', channel: 'phone', home: { x: 95, y: 205 } }
      ],
      invites: [
        { id: 'i1', who: 'rosa', prog: 'mammo', sentAt: at(-2, 9), status: 'open', helpAt: null, attempts: 0, slot: null, by: null, ride: null, doneAt: null },
        { id: 'i2', who: 'giuseppe', prog: 'colon', sentAt: at(-9, 9), status: 'open', helpAt: null, attempts: 0, slot: null, by: null, ride: null, doneAt: null },
        { id: 'i3', who: 'lucia', prog: 'cervix', sentAt: at(-16, 9), status: 'open', helpAt: null, attempts: 0, slot: null, by: null, ride: null, doneAt: null },
        { id: 'i0', who: 'rosa', prog: 'colon', sentAt: at(-420, 9), status: 'done', helpAt: null, attempts: 0, slot: null, by: 'self', ride: null, doneAt: at(-400, 10) }
      ],
      slots: slots,
      log: [
        { t: at(-2, 9), key: 'logSent', who: 'rosa', what: 'prog_mammo' }
      ]
    };
  }

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return seed();
  }

  var state = load();

  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
  }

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
  function daysBetween(a, b) { return Math.round((startOfDay(b) - startOfDay(a)) / DAY); }
  function person(id) { return state.people.filter(function (p) { return p.id === id; })[0]; }
  function service(id) { return SERVICES.filter(function (s) { return s.id === id; })[0]; }
  function invite(id) { return state.invites.filter(function (i) { return i.id === id; })[0]; }
  function km(p, s) {
    var d = Math.hypot(p.home.x - s.x, p.home.y - s.y) * KM_PER_UNIT;
    return d.toFixed(1).replace('.', state.lang === 'it' ? ',' : '.') + ' km';
  }
  function dist(p, s) { return Math.hypot(p.home.x - s.x, p.home.y - s.y); }
  function addLog(key, who, what, by) {
    state.log.unshift({ t: state.simTime, key: key, who: who, what: what || null, by: by || null });
    state.log = state.log.slice(0, 30);
  }

  function stage(inv) {
    var now = state.simTime;
    if (inv.status === 'done') return 'done';
    if (inv.status === 'booked') {
      if (inv.slot.t < now) return 'followup';
      if (daysBetween(now, inv.slot.t) <= 1) return 'soon';
      return 'booked';
    }
    if (inv.helpAt) return 'help';
    var d = daysBetween(inv.sentAt, now);
    if (d >= 14) return 'tocall';
    if (d >= 7) return 'reminded';
    return 'new';
  }
  function stLabel(inv) {
    var st = stage(inv);
    if (st === 'soon' && daysBetween(state.simTime, inv.slot.t) === 0) return t('st_today');
    return t('st_' + st);
  }
  var STEP_OF = { 'new': 0, reminded: 1, help: 2, tocall: 2, booked: 3, soon: 3, followup: 3, done: 4 };

  function invitesOf(id, open) {
    return state.invites.filter(function (i) { return i.who === id && (open ? i.status !== 'done' : true); });
  }

  var LOGO = '<svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="#d9f0ec"/>' +
    '<path d="M6 24c5-10 9 6 14-4s9 6 14-4" fill="none" stroke="#0f766e" stroke-width="3" stroke-linecap="round"/>' +
    '<circle cx="6" cy="24" r="3" fill="#0f766e"/><circle cx="34" cy="16" r="3" fill="#0f766e"/></svg>';

  function header() {
    return '<header class="top">' +
      '<div class="brand">' + LOGO + '<div><b>Filo</b><span>' + t('tagline') + '</span></div></div>' +
      '<div class="controls">' +
        '<div class="seg" role="group" aria-label="' + t('viewLabel') + '">' +
          btnSeg('role', 'person', t('rolePerson'), state.role === 'person') +
          btnSeg('role', 'desk', t('roleDesk'), state.role === 'desk') +
          btnSeg('role', 'volunteer', t('roleVolunteer'), state.role === 'volunteer') +
        '</div>' +
        '<div class="seg" role="group" aria-label="Lingua / Language">' +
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
      ? [['today', 'tabToday'], ['near', 'tabNear'], ['box', 'tabBox'], ['orient', 'tabOrient'], ['info', 'tabInfo']]
      : [['today', 'tabToday'], ['box', 'tabBox'], ['near', 'tabNear'], ['orient', 'tabOrient'], ['info', 'tabInfo']];
    if (!list.some(function (x) { return x[0] === state.tab; })) state.tab = 'today';
    return '<nav class="tabs">' + list.map(function (x) {
      return '<button data-action="tab" data-value="' + x[0] + '"' + (state.tab === x[0] ? ' aria-current="page"' : '') + '>' + t(x[1]) + '</button>';
    }).join('') + '</nav>';
  }

  function greetingKey() {
    var h = new Date(state.simTime).getHours();
    return h >= 18 || h < 5 ? 'helloEvening' : h >= 13 ? 'helloAfternoon' : 'hello';
  }

  function journey(inv) {
    var reached = STEP_OF[stage(inv)];
    var keys = ['stepInvite', 'stepReminder', 'stepCall', 'stepBooked', 'stepDone'];
    return '<ol class="journey" aria-label="' + t('journeyLabel') + '">' + keys.map(function (k, i) {
      return '<li class="' + (i < reached ? 'past' : i === reached ? 'now' : '') + '">' + t(k) + '</li>';
    }).join('') + '</ol>';
  }

  function slotLine(inv) {
    var s = service(inv.slot.svc), p = person(inv.who);
    return '<p class="appt"><b>' + fmt(inv.slot.t, true) + '</b><br>' + t('svc_' + s.id) +
      '<br><span class="muted small">' + km(p, s) + ' · ' + t('bus', { n: s.bus }) + (s.stepFree ? ' · ' + t('stepFree') : '') + '</span></p>';
  }

  function rideLine(inv, forPerson) {
    if (!inv.ride) return '';
    if (inv.ride === 'asked') return '<p class="pill waiting">' + t(forPerson ? 'rideAskedYou' : 'rideAsked') + '</p>';
    return '<p class="pill called">' + t(forPerson ? 'rideYou' : 'rideTaken', { by: esc(inv.ride), name: esc(person(inv.who).name) }) + '</p>';
  }

  function personInviteCard(inv) {
    var st = stage(inv);
    var prog = t('prog_' + inv.prog);
    var me = person(inv.who);
    var head = '<div class="row"><h3>' + prog + '</h3><span class="pill ' + pillClass(st) + '">' + stLabel(inv) + '</span></div>';
    var body;
    if (st === 'booked' || st === 'soon') {
      body = (st === 'soon' ? '<p class="soon">' + t(daysBetween(state.simTime, inv.slot.t) === 0 ? 'todayText' : 'soonText') + '</p>' : '<p>' + t('bookedText') + '</p>') +
        slotLine(inv) + rideLine(inv, true) +
        '<div class="row start">' +
          (inv.ride ? '' : '<button class="btn sm" data-action="ride" data-id="' + inv.id + '">' + t('askRide') + '</button>') +
          '<button class="btn sm ghost" data-action="change" data-id="' + inv.id + '">' + t('changeAppt') + '</button>' +
        '</div>';
    } else if (st === 'followup') {
      body = slotLine(inv) + '<p><b>' + t('followupQ_' + me.g) + '</b></p>' +
        '<div class="row start"><button class="btn primary sm" data-action="attended" data-id="' + inv.id + '">' + t('yesDone') + '</button>' +
        '<button class="btn sm" data-action="rebook" data-id="' + inv.id + '">' + t('noRebook') + '</button></div>';
    } else {
      body = '<p>' + t('inviteText', { prog: prog.charAt(0).toLowerCase() + prog.slice(1) }) + '</p>' +
        '<p class="muted small">' + t('sentOn', { when: fmt(inv.sentAt) }) + (st === 'reminded' || st === 'tocall' ? ' · ' + t('secondNotice') : '') + '</p>' +
        '<button class="btn primary block" data-action="pick" data-id="' + inv.id + '" data-by="self">' + t('pickSlot') + '</button>' +
        (inv.helpAt
          ? '<p class="pill waiting">' + t('callMeSent') + '</p>'
          : '<button class="btn block" data-action="callme" data-id="' + inv.id + '">' + t('callMe') + '</button>') +
        '<p class="muted small">' + t('questionsDoctor') + '</p>';
    }
    return '<div class="card invite ' + st + '">' + head + journey(inv) + body + '</div>';
  }

  function pillClass(st) {
    return { 'new': 'kind', reminded: 'waiting', help: 'waiting', tocall: 'missed', booked: 'called', soon: 'ok', followup: 'waiting', done: 'ok' }[st];
  }

  function historyCard(id) {
    var done = state.invites.filter(function (i) { return i.who === id && i.status === 'done'; });
    if (!done.length) return '';
    return '<div class="card"><h3>' + t('pathTitle') + '</h3><ul class="list">' + done.map(function (i) {
      var next = new Date(i.doneAt).getFullYear() + PROGRAMS[i.prog].every;
      return '<li><div class="row"><span>' + t('prog_' + i.prog) + '</span><span class="pill ok">' + t('st_done') + '</span></div>' +
        '<p class="muted small">' + t('doneOn', { when: fmt(i.doneAt) }) + ' · ' + t('nextInvite', { year: next }) + '</p></li>';
    }).join('') + '</ul><p class="muted small">' + t('recallNote') + '</p></div>';
  }

  function viewPersonToday() {
    var me = person(ME);
    var open = invitesOf(ME, true);
    return '<section class="stack">' +
      '<h2>' + t(greetingKey(), { name: me.name }) + '</h2>' +
      (open.length ? '<p class="muted">' + t('youHaveInvites') + '</p>' + open.map(personInviteCard).join('')
        : '<div class="checked" role="status"><b>' + t('allDoneTitle') + '</b>' + t('allDoneText') + '</div>') +
      historyCard(ME) +
      '<button class="btn danger block" data-action="sos">' + t('sos') + ' · 112</button>' +
    '</section>';
  }

  var DESK_GROUPS = [
    ['groupCall', ['help', 'tocall']],
    ['groupFollow', ['followup']],
    ['groupWaiting', ['new', 'reminded']],
    ['groupBooked', ['booked', 'soon']],
    ['groupDone', ['done']]
  ];

  function deskCard(inv, by) {
    var p = person(inv.who), st = stage(inv);
    var reason = st === 'help' ? t(p.channel === 'box' ? 'reasonBoxYes' : 'reasonHelp')
      : st === 'tocall' ? t('reasonSilent', { n: daysBetween(inv.sentAt, state.simTime) })
      : st === 'reminded' ? t('reasonReminded') : st === 'new' ? t('reasonNew')
      : st === 'followup' ? t('reasonFollowup') : '';
    var actions = '';
    if (st === 'help' || st === 'tocall') {
      actions = '<div class="row start"><button class="btn primary sm" data-action="pick" data-id="' + inv.id + '" data-by="' + by + '">' + t('calledBook') + '</button>' +
        '<button class="btn sm ghost" data-action="noanswer" data-id="' + inv.id + '" data-by="' + by + '">' + t('noAnswer') + '</button></div>' +
        (inv.attempts ? '<p class="muted small">' + t('attempts', { n: inv.attempts }) + '</p>' : '');
    } else if (st === 'followup') {
      actions = '<div class="row start"><button class="btn primary sm" data-action="attended" data-id="' + inv.id + '">' + t('confirmDone') + '</button>' +
        '<button class="btn sm" data-action="rebook" data-id="' + inv.id + '">' + t('noRebook') + '</button></div>';
    }
    return '<div class="card person' + (st === 'tocall' || st === 'help' ? ' missed' : '') + '">' +
      '<div class="row"><h3>' + esc(p.name) + ' <span class="muted small">· ' + p.age + ' ' + t('years') + '</span></h3>' +
      '<span class="pill ' + pillClass(st) + '">' + stLabel(inv) + '</span></div>' +
      '<p class="muted small">' + t('prog_' + inv.prog) + ' · ' + t('channel_' + p.channel) + '</p>' +
      journey(inv) +
      (reason ? '<p>' + reason + '</p>' : '') +
      (inv.slot && st !== 'done' ? slotLine(inv) + rideLine(inv, false) : '') +
      (st === 'done' ? '<p class="muted small">' + t('nextInvite', { year: new Date(inv.doneAt).getFullYear() + PROGRAMS[inv.prog].every }) + '</p>' : '') +
      actions +
    '</div>';
  }

  function viewDesk() {
    return '<section class="stack">' +
      '<h2>' + t('deskTitle') + '</h2><p class="muted">' + t('deskIntro') + '</p>' +
      DESK_GROUPS.map(function (g) {
        var items = state.invites.filter(function (i) { return g[1].indexOf(stage(i)) >= 0; });
        if (!items.length) return '';
        return '<h3 class="group">' + t(g[0]) + ' <span class="muted">(' + items.length + ')</span></h3>' +
          items.map(function (i) { return deskCard(i, 'Marta'); }).join('');
      }).join('') +
      logCard() +
    '</section>';
  }

  function viewVolunteer() {
    var calls = state.invites.filter(function (i) { var s = stage(i); return s === 'help' || s === 'tocall'; });
    var rides = state.invites.filter(function (i) { return i.ride && i.status === 'booked'; });
    return '<section class="stack">' +
      '<h2>' + t('volHello') + '</h2><p class="muted">' + t('volIntro') + '</p>' +
      '<div class="card"><h3>' + t('volCallTitle') + '</h3>' +
        (calls.length ? '<ul class="list">' + calls.map(function (i) {
          var p = person(i.who), st = stage(i);
          return '<li><div class="row"><b>' + esc(p.name) + ' <span class="muted small">· ' + p.age + ' ' + t('years') + '</span></b>' +
            '<button class="btn primary sm" data-action="pick" data-id="' + i.id + '" data-by="Luca">' + t('calledBook') + '</button></div>' +
            '<p class="muted small">' + t('prog_' + i.prog) + ' · ' + (st === 'help' ? t(p.channel === 'box' ? 'reasonBoxYes' : 'reasonHelp') : t('reasonSilent', { n: daysBetween(i.sentAt, state.simTime) })) + '</p></li>';
        }).join('') + '</ul>' : '<p class="muted">' + t('volCallEmpty') + '</p>') +
      '</div>' +
      '<div class="card"><h3>' + t('volRideTitle') + '</h3>' +
        (rides.length ? '<ul class="list">' + rides.map(function (i) {
          var p = person(i.who);
          return '<li><div><b>' + esc(p.name) + '</b> · ' + fmt(i.slot.t, true) + '</div><p class="muted small">' + t('svc_' + i.slot.svc) + '</p>' +
            (i.ride === 'asked'
              ? '<button class="btn primary sm" data-action="takeride" data-id="' + i.id + '">' + t('iDrive', { name: esc(p.name) }) + '</button>'
              : '<p class="pill called">' + t('rideTaken', { by: esc(i.ride), name: esc(p.name) }) + '</p>') + '</li>';
        }).join('') + '</ul>' : '<p class="muted">' + t('volRideEmpty') + '</p>') +
      '</div>' +
      logCard() +
    '</section>';
  }

  function logCard() {
    return '<div class="card"><h3>' + t('logTitle') + '</h3>' +
      (state.log.length ? '<ul class="list">' + state.log.slice(0, 8).map(function (e) {
        var p = person(e.who);
        return '<li><div>' + t(e.key, { name: esc(p ? p.name : '?'), what: e.what ? t(e.what) : '', by: esc(e.by || 'Marta') }) + '</div>' +
          '<div class="muted small">' + fmt(e.t, true) + '</div></li>';
      }).join('') + '</ul>' : '<p class="muted">' + t('logEmpty') + '</p>') +
    '</div>';
  }

  var nearFor = null;
  var nearProg = null;

  function mapSvg(p, prog) {
    var svcs = SERVICES.map(function (s, n) {
      var on = !prog || s.offers.indexOf(prog) >= 0;
      return '<g class="pin' + (on ? ' on' : '') + '"><circle cx="' + s.x + '" cy="' + s.y + '" r="15"/>' +
        '<text x="' + s.x + '" y="' + (s.y + 5) + '" text-anchor="middle">' + (n + 1) + '</text></g>';
    }).join('');
    var h = p.home;
    return '<svg class="map" viewBox="0 0 600 320" role="img" aria-label="' + t('mapLabel') + '">' +
      '<rect width="600" height="320" rx="16" class="m-bg"/>' +
      '<path d="M0 290 C120 250 180 310 300 270 S480 210 600 240 L600 320 L0 320Z" class="m-river"/>' +
      '<rect x="330" y="20" width="110" height="70" rx="12" class="m-park"/>' +
      '<path d="M20 150 H580 M300 20 V260 M60 40 L560 230 M120 300 L520 40" class="m-road"/>' +
      '<text x="24" y="30" class="m-label">Borgo Sereno</text><text x="470" y="30" class="m-label">Valle Chiara</text>' +
      '<text x="385" y="60" class="m-label small" text-anchor="middle">' + t('park') + '</text>' +
      svcs +
      '<g class="home"><path d="M' + (h.x - 14) + ' ' + (h.y + 2) + ' L' + h.x + ' ' + (h.y - 14) + ' L' + (h.x + 14) + ' ' + (h.y + 2) + ' V' + (h.y + 16) + ' H' + (h.x - 14) + 'Z"/>' +
      '<text x="' + h.x + '" y="' + (h.y + 34) + '" text-anchor="middle">' + esc(p.name) + '</text></g>' +
    '</svg>';
  }

  function viewNear() {
    var who = state.role === 'person' ? ME : (nearFor || 'giuseppe');
    var p = person(who);
    var openInv = invitesOf(who, true)[0];
    var prog = nearProg !== null ? (nearProg || null) : (openInv ? openInv.prog : null);
    var list = SERVICES.map(function (s, n) { return { s: s, n: n }; })
      .filter(function (x) { return !prog || x.s.offers.indexOf(prog) >= 0; })
      .sort(function (a, b) { return dist(p, a.s) - dist(p, b.s); });
    return '<section class="stack">' +
      '<h2>' + t('nearTitle') + '</h2><p class="muted">' + t('nearIntro') + '</p>' +
      (state.role !== 'person' ? '<div class="seg wrap" role="group">' + state.people.map(function (q) {
        return '<button data-action="nearfor" data-value="' + q.id + '" aria-pressed="' + (q.id === who) + '">' + esc(q.name) + '</button>';
      }).join('') + '</div>' : '') +
      '<div class="chips">' + ['mammo', 'cervix', 'colon'].map(function (k) {
        return '<button class="chip" data-action="nearprog" data-value="' + k + '" aria-pressed="' + (prog === k) + '">' + t('prog_' + k) + '</button>';
      }).join('') + '<button class="chip" data-action="nearprog" data-value="" aria-pressed="' + (!prog) + '">' + t('allServices') + '</button></div>' +
      mapSvg(p, prog) +
      '<div class="card"><ul class="list">' + list.map(function (x, i) {
        return '<li><div class="row"><b><span class="num">' + (x.n + 1) + '</span> ' + t('svc_' + x.s.id) + '</b><span class="pill ' + (i === 0 ? 'ok' : 'kind') + '">' + km(p, x.s) + (i === 0 ? ' · ' + t('closest') : '') + '</span></div>' +
          '<p class="muted small">' + x.s.offers.map(function (o) { return t('prog_' + o); }).join(' · ') + '</p>' +
          '<p class="muted small">' + t('bus', { n: x.s.bus }) + ' · ' + (x.s.stepFree ? t('stepFree') : t('notStepFree')) + '</p></li>';
      }).join('') + '</ul></div>' +
      '<p class="muted small">' + t('mapNote') + '</p>' +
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

  function viewInfo() {
    var stats = [['58,4%', 's1', 's1src'], ['43,5%', 's2', 's2src'], ['1/4', 's3', 's3src'], ['40%', 's4', 's4src']];
    return '<section class="stack">' +
      '<h2>' + t('infoTitle') + '</h2><p class="muted">' + t('infoIntro') + '</p>' +
      '<div class="stats">' + stats.map(function (s) {
        var num = state.lang === 'en' ? s[0].replace(',', '.') : s[0];
        return '<div class="card stat"><b>' + num + '</b><p>' + t(s[1]) + '</p><p class="muted small">' + t(s[2]) + '</p></div>';
      }).join('') + '</div>' +
      '<div class="card"><h3>' + t('howTitle') + '</h3><ol class="how">' +
        ['how1', 'how2', 'how3'].map(function (k) { return '<li><b>' + t(k + 't') + '</b> ' + t(k + 'd') + '</li>'; }).join('') +
      '</ol></div>' +
      '<div class="card"><h3>' + t('notTitle') + '</h3><ul>' +
        ['n1', 'n2', 'n3', 'n4', 'n5'].map(function (k) { return '<li>' + t(k) + '</li>'; }).join('') +
      '</ul></div>' +
    '</section>';
  }

  var box = { supported: typeof navigator !== 'undefined' && 'serial' in navigator, port: null, reader: null, writer: null, connected: false, lastSent: null, error: null, lines: [] };

  function boxState() {
    var inv = invitesOf(BOX_OWNER, true)[0];
    if (!inv) return 'IDLE';
    var st = stage(inv);
    if (st === 'help') return 'CALLME';
    if (st === 'new' || st === 'reminded' || st === 'tocall') return 'INVITE';
    if (st === 'soon') return 'REMIND';
    if (st === 'booked' || st === 'followup') return 'BOOKED';
    return 'IDLE';
  }

  function viewBox() {
    var g = person(BOX_OWNER);
    var bs = boxState();
    var inv = invitesOf(BOX_OWNER, true)[0];
    var leds = {
      inv: bs === 'INVITE' ? 'blink' : bs === 'CALLME' ? 'on' : '',
      ok: bs === 'BOOKED' ? 'on' : bs === 'REMIND' ? 'blink' : '',
      sos: box.sosUntil && Date.now() < box.sosUntil ? 'blink' : ''
    };
    return '<section class="stack">' +
      '<h2>' + t('boxTitle') + '</h2><p class="muted">' + t('boxIntro', { name: g.name, age: g.age }) + '</p>' +
      '<div class="fbox" role="group" aria-label="Filo Box">' +
        '<div class="fbox-leds">' +
          '<span class="led y ' + leds.inv + '"></span><span class="led-l">' + t('ledInvite') + '</span>' +
          '<span class="led g ' + leds.ok + '"></span><span class="led-l">' + t('ledBooked') + '</span>' +
          '<span class="led r ' + leds.sos + '"></span><span class="led-l">SOS</span>' +
        '</div>' +
        '<div class="fbox-btns">' +
          '<button class="bigbtn green" data-action="box-yes">' + t('btnYes') + '<small>' + t('btnYesHint') + '</small></button>' +
          '<button class="bigbtn red" data-hold="sos">SOS<small>' + t('btnSosHint') + '</small></button>' +
        '</div>' +
        '<p class="fbox-name">Filo Box</p>' +
      '</div>' +
      '<div class="card" role="status"><h3>' + t('boxNowTitle') + '</h3><p>' + t('boxNow_' + bs, { name: g.name }) + '</p>' +
        (inv && inv.slot ? slotLine(inv) : '') + '</div>' +
      '<div class="card"><h3>' + t('boxLegendTitle') + '</h3><ul class="legend">' +
        ['INVITE', 'CALLME', 'BOOKED', 'REMIND'].map(function (k) { return '<li><b>' + t('legend_' + k + '_t') + '</b> ' + t('legend_' + k + '_d') + '</li>'; }).join('') +
      '</ul></div>' +
      '<div class="card"><h3>' + t('boxRealTitle') + '</h3><p>' + t('boxRealText') + '</p>' +
        (box.connected
          ? '<div class="row start"><span class="pill ok">' + t('boxConnected') + '</span><button class="btn sm ghost" data-action="box-disconnect">' + t('boxDisconnect') + '</button></div>'
          : box.supported
            ? '<button class="btn sm" data-action="box-connect">' + t('boxConnect') + '</button>'
            : '<p class="small muted">' + t('boxUnsupported') + '</p>') +
        (box.error ? '<p class="small">' + esc(box.error) + '</p>' : '') +
        (box.lines.length ? '<p class="small muted">' + t('boxLines') + ' <code>' + box.lines.map(esc).join(' · ') + '</code></p>' : '') +
      '</div>' +
      '<div class="card"><h3>' + t('bomTitle') + '</h3><ul class="legend">' +
        ['bom1', 'bom2', 'bom3', 'bom4', 'bom5'].map(function (k) { return '<li>' + t(k) + '</li>'; }).join('') +
      '</ul><p class="muted small">' + t('bomTotal') + '</p>' +
      '<a class="btn sm" href="' + REPO_HW + '" target="_blank" rel="noopener">' + t('bomLink') + '</a></div>' +
      '<p class="muted small">' + t('boxNoHealth') + '</p>' +
    '</section>';
  }

  function footer() {
    return '<footer class="foot"><p>' + t('foot') + ' <strong>' + t('footSos') + '</strong></p>' +
      '<p>' + t('license') + '</p>' +
      '<details class="demo sim"><summary>' + t('demo') + '</summary>' +
        '<p class="muted">' + t('simNow', { when: fmt(state.simTime, true) }) + '</p>' +
        '<div class="row start">' +
          '<button class="btn sm ghost" data-action="advance" data-value="24">' + t('plus1d') + '</button>' +
          '<button class="btn sm ghost" data-action="advance" data-value="168">' + t('plus7d') + '</button>' +
          '<button class="btn sm ghost" data-action="reset">' + t('reset') + '</button>' +
        '</div></details></footer>';
  }

  function render() {
    document.documentElement.lang = state.lang;
    var body;
    if (state.tab === 'near') body = viewNear();
    else if (state.tab === 'box') body = viewBox();
    else if (state.tab === 'orient') body = viewOrient();
    else if (state.tab === 'info') body = viewInfo();
    else body = state.role === 'desk' ? viewDesk() : state.role === 'volunteer' ? viewVolunteer() : viewPersonToday();
    var openDemo = document.querySelector('details.sim[open]') !== null;
    document.getElementById('app').innerHTML = header() + tabs() + '<main>' + body + '</main>' + footer();
    if (openDemo) document.querySelector('details.sim').open = true;
    save();
    syncBox();
  }

  function book(inv, slotId, by) {
    var slot = state.slots.filter(function (s) { return s.id === slotId; })[0];
    if (!slot || slot.taken) return;
    if (inv.slot) freeSlot(inv);
    slot.taken = true;
    inv.status = 'booked'; inv.slot = { svc: slot.svc, t: slot.t, id: slot.id }; inv.by = by; inv.helpAt = null;
    addLog(by === 'self' ? 'logBookedSelf' : 'logBookedBy', inv.who, 'prog_' + inv.prog, by);
  }
  function freeSlot(inv) {
    state.slots.forEach(function (s) { if (inv.slot && s.id === inv.slot.id) s.taken = false; });
    inv.slot = null;
  }

  function askHelp(inv, key) {
    if (inv.status !== 'open' || inv.helpAt) return;
    inv.helpAt = state.simTime;
    addLog(key, inv.who, 'prog_' + inv.prog);
  }

  function handleBoxLine(line) {
    box.lines.unshift(line); box.lines = box.lines.slice(0, 5);
    var inv = invitesOf(BOX_OWNER, true)[0];
    if (line === 'YES') {
      if (inv && inv.status === 'open') askHelp(inv, 'logBoxYes');
      else if (inv && inv.status === 'booked') addLog('logBoxSeen', BOX_OWNER);
      render();
    } else if (line === 'SOS') {
      box.sosUntil = Date.now() + 30000;
      addLog('logSosBox', BOX_OWNER); render(); sendBox('SOSACK'); openSos(BOX_OWNER);
    } else if (line.indexOf('HELLO') === 0) { box.lastSent = null; syncBox(); render(); }
  }

  function sendBox(cmd) {
    if (!box.writer) return;
    box.writer.write(new TextEncoder().encode(cmd + '\n')).catch(function () {});
  }

  function syncBox() {
    if (!box.connected) return;
    var cmd = boxState();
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
    } catch (e) {}
    try { box.reader.releaseLock(); } catch (e) {}
    try { box.writer.releaseLock(); } catch (e) {}
    try { await port.close(); } catch (e) {}
    box.reader = null; box.writer = null; box.port = null; box.connected = false;
    render();
  }

  function disconnectBox() {
    if (box.reader) box.reader.cancel().catch(function () {});
  }

  window.FiloBox = { receive: handleBoxLine, state: boxState };

  var dialog = document.getElementById('dialog');
  function showDialog(html) {
    if (dialog.open) dialog.close();
    dialog.innerHTML = html;
    if (dialog.showModal) dialog.showModal(); else dialog.setAttribute('open', '');
  }

  function openSos(who) {
    var other = who && who !== ME;
    showDialog('<h2>' + t(other ? 'sosBoxTitle' : 'sosTitle', { name: other ? esc(person(who).name) : '' }) + '</h2>' +
      '<p>' + t(other ? 'sosBoxText' : 'sosText', { name: other ? esc(person(who).name) : '' }) + '</p>' +
      '<a class="btn danger block" href="tel:112" data-action="sos-call" data-who="' + (who || ME) + '">' + t('sosCall') + '</a>' +
      '<button class="btn ghost block" data-action="close">' + t('cancel') + '</button>');
  }

  function openPicker(inv, by) {
    var p = person(inv.who);
    var svcs = SERVICES.filter(function (s) { return s.offers.indexOf(inv.prog) >= 0; })
      .sort(function (a, b) { return dist(p, a) - dist(p, b); });
    var html = '<h2>' + t('pickTitle') + '</h2><p class="muted">' + t('pickFor', { prog: t('prog_' + inv.prog), name: esc(p.name) }) + '</p>' +
      svcs.map(function (s, i) {
        var free = state.slots.filter(function (x) { return x.svc === s.id && !x.taken && x.t > state.simTime + 12 * HOUR; })
          .sort(function (a, b) { return a.t - b.t; }).slice(0, 3);
        return '<div class="pick"><div class="row"><b>' + t('svc_' + s.id) + '</b><span class="pill ' + (i === 0 ? 'ok' : 'kind') + '">' + km(p, s) + '</span></div>' +
          '<p class="muted small">' + t('bus', { n: s.bus }) + ' · ' + (s.stepFree ? t('stepFree') : t('notStepFree')) + '</p>' +
          (free.length ? '<div class="row start">' + free.map(function (x) {
            return '<button class="btn sm" data-action="book" data-inv="' + inv.id + '" data-slot="' + x.id + '" data-by="' + by + '">' + fmt(x.t, true) + '</button>';
          }).join('') + '</div>' : '<p class="muted small">' + t('noSlots') + '</p>') + '</div>';
      }).join('') +
      '<p class="muted small">' + t('pickNote') + '</p>' +
      '<button class="btn ghost block" data-action="close">' + t('cancel') + '</button>';
    showDialog(html);
  }

  dialog.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var a = el.dataset.action;
    if (a === 'sos-call') addLog('logSos', el.dataset.who || ME);
    if (a === 'book') book(invite(el.dataset.inv), el.dataset.slot, el.dataset.by);
    dialog.close();
    render();
  });

  var holdTimer = null;
  function holdStart(e) {
    var el = e.target.closest('[data-hold]');
    if (!el) return;
    e.preventDefault();
    el.classList.add('holding');
    holdTimer = setTimeout(function () { holdTimer = null; handleBoxLine('SOS'); }, 2000);
  }
  function holdEnd() {
    if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
    var el = document.querySelector('[data-hold].holding');
    if (el) el.classList.remove('holding');
  }
  var appEl = document.getElementById('app');
  appEl.addEventListener('pointerdown', holdStart);
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (n) { appEl.addEventListener(n, holdEnd, true); });

  appEl.addEventListener('click', function (e) {
    var el = e.target.closest('[data-action]');
    if (!el) return;
    var a = el.dataset.action, v = el.dataset.value, id = el.dataset.id;
    var inv = id ? invite(id) : null;
    switch (a) {
      case 'role': state.role = v; state.tab = 'today'; nearProg = null; break;
      case 'lang': state.lang = v; break;
      case 'tab': state.tab = v; nearProg = null; break;
      case 'nearfor': nearFor = v; nearProg = null; break;
      case 'nearprog': nearProg = v || ''; break;
      case 'pick': openPicker(inv, el.dataset.by || 'self'); return;
      case 'callme': askHelp(inv, 'logHelp'); break;
      case 'noanswer': inv.attempts++; addLog('logNoAnswer', inv.who, null, el.dataset.by); break;
      case 'ride': inv.ride = 'asked'; addLog('logRideAsked', inv.who, 'prog_' + inv.prog); break;
      case 'takeride': inv.ride = 'Luca'; addLog('logRideTaken', inv.who, null, 'Luca'); break;
      case 'change': freeSlot(inv); inv.status = 'open'; inv.ride = null; addLog('logChanged', inv.who, 'prog_' + inv.prog); break;
      case 'attended': inv.status = 'done'; inv.doneAt = inv.slot.t; addLog('logDone', inv.who, 'prog_' + inv.prog); break;
      case 'rebook':
        freeSlot(inv); inv.status = 'open'; inv.sentAt = state.simTime; inv.helpAt = null; inv.ride = null;
        addLog('logRebook', inv.who, 'prog_' + inv.prog); break;
      case 'sos': openSos(ME); return;
      case 'box-yes': handleBoxLine('YES'); return;
      case 'box-connect': connectBox(); return;
      case 'box-disconnect': disconnectBox(); return;
      case 'advance': state.simTime += Number(v) * HOUR; break;
      case 'reset': {
        var keep = { lang: state.lang, role: state.role, tab: state.tab };
        state = seed(); state.lang = keep.lang; state.role = keep.role; state.tab = keep.tab; break;
      }
      default: return;
    }
    render();
  });

  setInterval(function () { if (box.sosUntil && Date.now() > box.sosUntil) { box.sosUntil = 0; if (state.tab === 'box' && !dialog.open) render(); } }, 1000);

  render();
})();

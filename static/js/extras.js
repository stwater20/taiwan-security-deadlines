// Theme switch, upcoming-event day counts and the homepage month calendar.
// Loaded before main.js, which calls window.onDeadlinesFiltered after filtering.
(function () {
  'use strict';
  var root = document.documentElement;
  var DAY = 864e5;

  // Theme ------------------------------------------------------------------
  var toggle = document.getElementById('theme-toggle');
  if (toggle) {
    toggle.hidden = false;
    toggle.addEventListener('click', function () {
      var current = root.getAttribute('data-theme') ||
        (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      var next = current === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('tsd:theme', next); } catch (e) {}
    });
  }

  // Dates are handled as UTC midnights of the Taipei calendar day.
  function day(iso) {
    var p = iso.split('-');
    return Date.UTC(+p[0], p[1] - 1, +p[2]);
  }
  function today() {
    return Math.floor((Date.now() + 8 * 36e5) / DAY) * DAY;
  }

  // Upcoming events ---------------------------------------------------------
  var upcoming = Array.prototype.slice.call(document.querySelectorAll('.up-item'));
  var shown = 0;
  upcoming.forEach(function (el) {
    var now = today();
    var start = day(el.getAttribute('data-start'));
    el.hidden = day(el.getAttribute('data-end')) < now;
    if (!el.hidden) shown++;
    var days = (start - now) / DAY;
    el.querySelector('.up-when').textContent = days > 0 ? days + ' 天後' : '進行中';
  });
  var section = document.getElementById('upcoming');
  if (section) section.hidden = shown === 0;

  // Cards: "new" badge for two weeks, calendar menu and .ics download ----------
  Array.prototype.forEach.call(document.querySelectorAll('.tag-new'), function (el) {
    var age = (today() - day(el.getAttribute('data-added'))) / DAY;
    el.hidden = age < 0 || age > 14;
  });
  Array.prototype.forEach.call(document.querySelectorAll('.cal-menu'), function (el) { el.hidden = false; });

  function icsText(value) {
    return String(value || '').replace(/([\\;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
  }
  // RFC 5545 limits a line to 75 octets; count bytes, not characters.
  function fold(line) {
    var out = '', size = 0;
    Array.from(line).forEach(function (ch) {
      var n = unescape(encodeURIComponent(ch)).length;
      if (size + n > 74) { out += '\r\n '; size = 1; }
      out += ch; size += n;
    });
    return out;
  }
  function downloadICS(card) {
    // Google's link already holds the exact deadline in UTC.
    var stamp = /dates=(\d{8}T\d{6}Z)/.exec(card.querySelector('.gcal').href);
    if (!stamp) return;
    var label = card.getAttribute('data-deadline-label');
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//SecTools.tw//Taiwan Security Deadlines//ZH-TW',
      'BEGIN:VEVENT', 'UID:' + encodeURIComponent(card.id) + '@taiwan-security-deadlines',
      'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d{3}/g, ''),
      'DTSTART:' + stamp[1], 'DTEND:' + stamp[1],
      'SUMMARY:' + icsText(card.getAttribute('data-name') + ' ' + label),
      'DESCRIPTION:' + icsText(card.getAttribute('data-comment') + '\n' + card.getAttribute('data-link')),
      'LOCATION:' + icsText(card.getAttribute('data-place')),
      'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + icsText(label), 'TRIGGER:-P1D', 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'];
    var url = URL.createObjectURL(new Blob([lines.map(fold).join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' }));
    var a = document.createElement('a');
    a.href = url;
    a.download = card.id + '.ics';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }
  document.addEventListener('click', function (e) {
    var ics = e.target.closest('.ics');
    if (ics) downloadICS(ics.closest('.card'));
    Array.prototype.forEach.call(document.querySelectorAll('.cal-menu[open]'), function (menu) {
      if (!menu.contains(e.target) || e.target.closest('.cal-menu div')) menu.open = false;
    });
  });
  document.addEventListener('keydown', function (e) {
    var open = document.querySelector('.cal-menu[open]');
    if (e.key === 'Escape' && open) { open.open = false; open.querySelector('summary').focus(); }
    var q = document.getElementById('q');
    if (e.key === '/' && q && !e.metaKey && !e.ctrlKey && !e.altKey &&
        !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { e.preventDefault(); q.focus(); }
  });

  // Month calendar ----------------------------------------------------------
  var calendar = document.getElementById('calendar');
  var switcher = document.getElementById('view-switch');
  if (!calendar || !switcher) return;
  var listView = document.getElementById('list-view');
  var grid = document.getElementById('cal-grid');
  var agenda = document.getElementById('cal-agenda');
  var view = 'list';
  var month; // UTC timestamp of the first day

  function thisMonth() {
    var d = new Date(today());
    return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1);
  }
  function shift(n) {
    var d = new Date(month);
    month = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n, 1);
    render();
  }

  function entries() {
    var list = [];
    Array.prototype.forEach.call(document.querySelectorAll('.card'), function (card) {
      var m = /^(\d{4}-\d{1,2}-\d{1,2})/.exec(card.getAttribute('data-deadline'));
      if (!m || card.hidden) return;
      var at = day(m[1]);
      list.push({
        kind: 'deadline', start: at, end: at, id: card.id,
        name: card.getAttribute('data-name'), label: card.getAttribute('data-deadline-label')
      });
    });
    upcoming.forEach(function (el) {
      var card = document.getElementById(el.getAttribute('data-card'));
      if (!card || card.hidden) return;
      list.push({
        kind: 'event', start: day(el.getAttribute('data-start')), end: day(el.getAttribute('data-end')),
        id: card.id, name: el.getAttribute('data-name'), label: '活動舉行'
      });
    });
    return list.sort(function (a, b) { return a.start - b.start; });
  }

  function link(entry) {
    var a = document.createElement('a');
    a.href = '#' + entry.id;
    a.className = 'cal-entry k-' + entry.kind;
    a.textContent = entry.name;
    a.title = entry.name + '：' + entry.label;
    a.addEventListener('click', function () { setView('list'); });
    return a;
  }
  function short(t) {
    var d = new Date(t);
    return (d.getUTCMonth() + 1) + '/' + d.getUTCDate();
  }

  function render() {
    var first = new Date(month);
    var next = Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 1);
    var inMonth = entries().filter(function (x) { return x.start < next && x.end >= month; });
    document.getElementById('cal-title').textContent =
      first.getUTCFullYear() + ' 年 ' + (first.getUTCMonth() + 1) + ' 月';

    grid.textContent = '';
    for (var t = month; t < next; t += DAY) {
      var cell = document.createElement('li');
      if (t === month) cell.style.gridColumnStart = first.getUTCDay() + 1;
      if (t === today()) cell.className = 'is-today';
      var num = document.createElement('span');
      num.className = 'cal-num';
      num.textContent = new Date(t).getUTCDate();
      cell.appendChild(num);
      inMonth.forEach(function (x) {
        if (x.start <= t && x.end >= t) cell.appendChild(link(x));
      });
      grid.appendChild(cell);
    }

    agenda.textContent = '';
    inMonth.forEach(function (x) {
      var row = document.createElement('li');
      var date = document.createElement('b');
      date.textContent = short(x.start) + (x.end > x.start ? '–' + short(x.end) : '');
      var label = document.createElement('small');
      label.textContent = x.label;
      row.appendChild(date);
      row.appendChild(link(x));
      row.appendChild(label);
      agenda.appendChild(row);
    });
    if (!inMonth.length) {
      var none = document.createElement('li');
      none.className = 'cal-none';
      none.textContent = '這個月沒有符合條件的期限或活動。';
      agenda.appendChild(none);
    }
  }

  function setView(name) {
    view = name;
    window.deadlineView = name;
    calendar.hidden = name !== 'calendar';
    listView.hidden = name === 'calendar';
    Array.prototype.forEach.call(switcher.children, function (b) {
      b.setAttribute('aria-pressed', b.getAttribute('data-view') === name ? 'true' : 'false');
    });
    if (name === 'calendar') { month = month || thisMonth(); render(); }
  }

  switcher.hidden = false;
  switcher.addEventListener('click', function (e) {
    var b = e.target.closest('[data-view]');
    if (b) { setView(b.getAttribute('data-view')); window.syncDeadlineURL(); }
  });
  document.getElementById('cal-prev').addEventListener('click', function () { shift(-1); });
  document.getElementById('cal-next').addEventListener('click', function () { shift(1); });
  document.getElementById('cal-today').addEventListener('click', function () { month = thisMonth(); render(); });
  // Any in-page link to a card (board, shared URL) needs the list to be visible.
  document.addEventListener('click', function (e) {
    if (view === 'calendar' && e.target.closest('#next-list a')) setView('list');
  });
  // Shared links may open the calendar; a card anchor always means the list.
  if (new URLSearchParams(location.search).get('view') === 'calendar' && !location.hash) setView('calendar');
  window.onDeadlinesFiltered = function () { if (view === 'calendar') render(); };
})();

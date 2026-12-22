// Offline regression checks against the shipped scripts; no browser or npm needed.
// Run: node .github/scripts/check_filters.cjs
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const now = Date.parse('2026-12-03T00:00:00+08:00');

class FrozenDate extends Date {
  constructor(...args) { super(...(args.length ? args : [now])); }
  static now() { return now; }
}

class Element {
  constructor(id = '', attrs = {}, text = '') {
    this.id = id;
    this.attrs = { ...attrs };
    this.textContent = text;
    this.value = '';
    this.hidden = false;
    this.children = [];
    this.listeners = {};
    this.selectors = {};
    const classes = new Set((attrs.class || '').split(' ').filter(Boolean));
    this.classList = {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      contains: name => classes.has(name),
      toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name)
    };
  }
  getAttribute(name) { return this.attrs[name] ?? null; }
  setAttribute(name, value) { this.attrs[name] = String(value); }
  addEventListener(type, listener) { (this.listeners[type] ||= []).push(listener); }
  fire(type) {
    const event = { target: this, preventDefault() {} };
    (this.listeners[type] || []).forEach(listener => listener(event));
  }
  appendChild(child) {
    if (child.parentNode) child.parentNode.children = child.parentNode.children.filter(item => item !== child);
    child.parentNode = this;
    this.children.push(child);
  }
  contains(child) { return this.children.includes(child); }
  querySelector(selector) { return this.selectors[selector] || null; }
  closest(selector) {
    if (selector.startsWith('.') && this.classList.contains(selector.slice(1))) return this;
    return this.parentNode ? this.parentNode.closest(selector) : null;
  }
  focus() { this.focused = true; }
  select() { this.selected = true; }
  scrollIntoView() { this.scrolled = true; }
}

function setup({ url = 'https://example.org/', savedTags = [], savedFavorites, grouped = false, clipboard } = {}) {
  const elements = {};
  const ids = ['list-open', 'list-tba', 'list-past', 'sec-tba', 'sec-past', 'h-open',
    'past-count', 'empty', 'q', 'deadline-window', 'deadline-kind', 'reset-filters',
    'share-filters', 'filter-summary', 'share-status', 'share-fallback', 'share-url',
    'stat-open', 'stat-next', 'stat-next-label', 'only-fav'];
  ids.forEach(id => { elements[id] = new Element(id); });
  elements['h-open'].parentNode = new Element('open-section');
  elements['deadline-window'].value = 'all';
  elements['deadline-kind'].value = 'all';
  elements['share-fallback'].hidden = true;
  const fixtures = [
    ['soon', '2026-12-06 09:00', 'ONLINE', 'registration', 'AIS3 報名'],
    ['seven', '2026-12-10 00:00', 'ONSITE', 'cfp', 'CFP 邊界'],
    ['month', '2026-12-20 23:59', 'ONLINE', 'cfp', 'CFP 分享'],
    ['thirty', '2027-01-02 00:00', 'ONSITE', 'registration', '營隊 邊界'],
    ['later', '2027-01-03 00:00', 'ONSITE', 'cfp', 'CFP 遠期'],
    ['past', '2026-12-02 23:59', 'ONSITE', 'cfp', 'CFP 已截止'],
    ['tba', 'TBA', 'ONLINE', 'cfp', 'CFP 待公布']
  ];
  const cards = fixtures.map(([id, deadline, tag, kind, title]) => {
    const card = new Element(id, {
      class: 'card', 'data-deadline': deadline, 'data-tz': 'Asia/Taipei',
      'data-tags': tag, 'data-kind': kind, 'data-title': title,
      'data-link': 'https://example.org/official', 'data-place': 'Taipei',
      'data-comment': '官方提醒', 'data-deadline-label': kind === 'cfp' ? '徵稿截止' : '報名截止'
    }, title);
    ['.cd-num', '.cd-unit', '.dl-time', '.gcal', '.fav'].forEach(selector => {
      card.selectors[selector] = new Element();
    });
    elements[id] = card;
    return card;
  });
  const chips = ['ONLINE', 'ONSITE'].map(tag => new Element(tag, {
    class: 'chip', 'data-tag': tag, ...(grouped ? { 'data-group': 'category' } : {})
  }));
  const values = new Map([['test:filters', JSON.stringify(savedTags)]]);
  if (savedFavorites) values.set('test:favorites', JSON.stringify(savedFavorites));
  const location = new URL(url);
  const intervals = [];
  const context = {
    Date: FrozenDate, Intl, URLSearchParams, console,
    SITE_DOMAIN: 'test', location,
    history: { replaceState(_state, _title, href) { location.href = new URL(href, location.href).href; } },
    localStorage: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: key => values.delete(key)
    },
    navigator: clipboard ? { clipboard } : {},
    matchMedia: () => ({ matches: false }),
    setTimeout() {},
    setInterval(callback) { intervals.push(callback); },
    addEventListener() {},
    document: {
      getElementById: id => elements[id] || null,
      querySelectorAll: selector => selector === '.card' ? cards : selector === '.chip' ? chips : [],
      addEventListener() {}
    }
  };
  context.window = context;
  vm.createContext(context);
  for (const file of ['share.js', 'main.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, 'static/js', file), 'utf8'), context, { filename: file });
  }
  return {
    elements, cards, chips, context, location, values, intervals,
    visible: () => cards.filter(card => !card.hidden).map(card => card.id),
    change(id, value, type = 'change') { elements[id].value = value; elements[id].fire(type); }
  };
}

async function main() {
  const page = setup();
  assert.equal(page.intervals.length, 1, 'Countdown timer must be installed');
  page.change('deadline-window', '7');
  assert.deepEqual(page.visible(), ['soon', 'seven'], '7-day filter includes its exact boundary only');
  page.change('deadline-window', '30');
  assert.deepEqual(page.visible(), ['soon', 'seven', 'month', 'thirty'], '30-day filter excludes expired/TBA/31-day entries');
  page.change('deadline-kind', 'cfp');
  assert.deepEqual(page.visible(), ['seven', 'month'], 'CFP combines with the time horizon');
  page.change('q', 'CFP 分享', 'input');
  assert.deepEqual(page.visible(), ['month'], 'Search combines with CFP and horizon');

  const shared = new URL(page.location.href);
  assert.equal(shared.searchParams.get('tags'), '', 'Unfiltered tags must be explicit in a shared URL');
  assert.equal(shared.searchParams.get('kind'), 'cfp');
  assert.equal(shared.searchParams.get('window'), '30');
  assert.equal(shared.searchParams.get('q'), 'CFP 分享');
  const recipient = setup({ url: shared.href, savedTags: ['ONSITE'] });
  assert.deepEqual(recipient.visible(), ['month'], 'Explicit empty tags override recipient saved filters');
  assert(recipient.chips.every(chip => chip.getAttribute('aria-pressed') === 'false'));
  recipient.elements['reset-filters'].fire('click');
  assert.equal(recipient.elements.q.value, '');
  assert.equal(recipient.elements['deadline-kind'].value, 'all');
  assert.equal(recipient.elements['deadline-window'].value, 'all');
  assert.equal(recipient.values.has('test:filters'), false, 'Reset clears saved tags');
  assert.deepEqual(recipient.visible(), ['soon', 'seven', 'month', 'thirty', 'later', 'past', 'tba']);
  assert.equal(recipient.location.search, '?tags=');

  const tagged = setup({ url: 'https://example.org/?tags=ONLINE&window=30&kind=cfp' });
  assert.deepEqual(tagged.visible(), ['month'], 'Nonempty URL tags are restored');
  const both = setup({ url: 'https://example.org/?tags=ONLINE,ONSITE' });
  assert.deepEqual(both.visible(), [], 'Tags in different groups must all match');
  const either = setup({ url: 'https://example.org/?tags=ONLINE,ONSITE', grouped: true });
  assert.equal(either.visible().length, 7, 'Tags in the same group match any');
  const registration = setup({ url: 'https://example.org/?tags=&kind=registration' });
  assert.deepEqual(registration.visible(), ['soon', 'thirty'], 'Registration deadlines can be isolated');

  const saved = setup({ savedFavorites: ['month'] });
  assert.equal(saved.elements.month.selectors['.fav'].getAttribute('aria-pressed'), 'true');
  saved.elements['only-fav'].fire('click');
  assert.deepEqual(saved.visible(), ['month'], 'Favorites filter shows saved cards only');
  saved.elements.soon.selectors['.fav'].fire('click');
  assert.deepEqual(saved.values.get('test:favorites'), '["month","soon"]', 'Favorites are stored');
  assert.deepEqual(saved.visible(), ['soon', 'month']);
  saved.elements['reset-filters'].fire('click');
  assert.equal(saved.visible().length, 7, 'Reset leaves the favorites view');
  assert.equal(saved.values.get('test:favorites'), '["month","soon"]', 'Reset keeps saved favorites');
  const malformed = setup({ url: 'https://example.org/#%' });
  assert.equal(malformed.intervals.length, 1, 'Malformed percent-encoded hash must not stop countdown initialization');

  const missing = setup();
  missing.elements['share-filters'].fire('click');
  assert.equal(missing.elements['share-fallback'].hidden, false, 'Missing clipboard shows manual fallback');
  assert.equal(missing.elements['share-url'].value, 'https://example.org/?tags=');
  assert(missing.elements['share-url'].focused && missing.elements['share-url'].selected);
  const rejected = setup({ clipboard: { writeText: () => Promise.reject(new Error('Denied')) } });
  rejected.context.copyShareText('https://example.org/?kind=cfp', rejected.elements['share-filters']);
  await Promise.resolve();
  assert.equal(rejected.elements['share-fallback'].hidden, false, 'Rejected clipboard shows manual fallback');
  assert.equal(rejected.elements['share-url'].value, 'https://example.org/?kind=cfp');
  assert.match(rejected.elements['share-status'].textContent, /手動複製/);
  console.log('PASS: 7/30-day boundaries, tag groups, favorites, CFP/search, shared URL restore, empty tags override, reset, malformed hash and clipboard fallbacks');
}

main().catch(error => { console.error(error); process.exitCode = 1; });

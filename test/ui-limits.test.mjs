import { test } from 'node:test';
import assert from 'node:assert/strict';

function makeElement(tag) {
  return {
    tagName: tag, className: '', textContent: undefined, hidden: false,
    children: [], attributes: {}, listeners: {}, value: '',
    appendChild(child) { this.children.push(child); return child; },
    replaceChildren() { this.children = []; },
    addEventListener(name, fn) { this.listeners[name] = fn; },
    setAttribute(name, value) { this.attributes[name] = value; },
  };
}

globalThis.document = {
  createElement: makeElement,
  createTextNode: (text) => ({ ...makeElement('#text'), textContent: text }),
};

const { renderLimits } = await import('../js/ui-limits.js');
const content = await import('../js/limits-content.js');

const flatten = (node) => [node, ...node.children.flatMap(flatten)];
const textsOf = (node) => flatten(node).map((n) => n.textContent).filter(Boolean);
const byClass = (node, cls) => flatten(node).filter((n) => String(n.className).split(' ').includes(cls));

function render(now = new Date('2026-12-14T09:00:00')) {
  const target = makeElement('section');
  renderLimits(target, {
    limits: content.LIMITS,
    protectedList: content.PROTECTED,
    general: content.GENERAL,
    checked: content.LIMITS_CHECKED,
    source: content.LIMITS_SOURCE,
    now,
  });
  return target;
}

test('every fish gets a row with its size and bag', () => {
  const target = render();
  const rows = byClass(target, 'limit-row');

  assert.equal(rows.length, content.LIMITS.length);
  const texts = textsOf(target);
  assert.ok(texts.includes('30 cm'));
  assert.ok(texts.includes('4 a day'));
  assert.ok(texts.includes('No size limit'));
});

test('a season that is on is flagged Closed now, one that is off is not', () => {
  const target = render(new Date('2026-12-14T09:00:00'));
  const seasons = byClass(target, 'limit-season');

  const galjoen = seasons.find((n) => /15 Oct/.test(n.textContent));
  const shad = seasons.find((n) => /1 Oct/.test(n.textContent));
  assert.match(galjoen.textContent, /^Closed now/);
  assert.match(galjoen.className, /is-closed/);
  assert.doesNotMatch(shad.textContent, /Closed now/);
});

test('the filter hides fish that do not match and says when none do', () => {
  const target = render();
  const filter = byClass(target, 'limits-filter')[0];
  const empty = flatten(target).find((n) => n.textContent === 'No fish by that name in this list.');

  filter.value = 'poenskop';
  filter.listeners.input();
  const shown = byClass(target, 'limit-row').filter((r) => !r.hidden);
  assert.equal(shown.length, 1);
  assert.equal(empty.hidden, true);

  filter.value = 'zzz';
  filter.listeners.input();
  assert.equal(byClass(target, 'limit-row').filter((r) => !r.hidden).length, 0);
  assert.equal(empty.hidden, false);
});

test('the page names its check date, links to DFFE and lists the no-take fish', () => {
  const target = render();
  const texts = textsOf(target);
  const link = flatten(target).find((n) => n.tagName === 'a');

  assert.ok(texts.some((t) => t.includes(content.LIMITS_CHECKED)));
  assert.equal(link.href, content.LIMITS_SOURCE);
  assert.equal(link.rel, 'noopener');
  assert.ok(texts.some((t) => /Red steenbras/.test(t)));
});

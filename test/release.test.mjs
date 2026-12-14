import { test } from 'node:test';
import assert from 'node:assert/strict';

function makeElement(tag) {
  return {
    tagName: tag, className: '', textContent: undefined, children: [], attributes: {},
    listeners: {}, hidden: false,
    appendChild(child) { this.children.push(child); return child; },
    replaceChildren() { this.children = []; },
    setAttribute(name, value) { this.attributes[name] = value; },
    addEventListener(type, fn) { (this.listeners[type] ??= []).push(fn); },
  };
}
globalThis.document = { createElement: makeElement };

const { RELEASE, RELEASE_GROUPS, RELEASE_TIPS } = await import('../js/release-content.js');
const { LIMITS, PROTECTED } = await import('../js/limits-content.js');
const { renderRelease } = await import('../js/ui-release.js');

const flatten = (node) => [node, ...node.children.flatMap(flatten)];
const textsOf = (node) => flatten(node).map((n) => n.textContent).filter(Boolean);
const byClass = (node, cls) => flatten(node).filter((n) => String(n.className).split(' ').includes(cls));

test('every release fish is complete and in a known group', () => {
  const groups = new Set(RELEASE_GROUPS.map((g) => g.key));
  const names = new Set();
  for (const f of RELEASE) {
    assert.ok(f.name && f.sci && f.id && f.handle, f.name);
    assert.ok(groups.has(f.group), `${f.name}: unknown group ${f.group}`);
    assert.ok(!names.has(f.name), `${f.name} listed twice`);
    names.add(f.name);
  }
  for (const g of RELEASE_GROUPS) assert.ok(RELEASE.some((f) => f.group === g.key), `${g.key} is empty`);
});

test('statuses are real Red List words', () => {
  const allowed = new Set(['', 'Vulnerable', 'Endangered', 'Critically endangered']);
  for (const f of RELEASE) assert.ok(allowed.has(f.status), `${f.name}: ${f.status}`);
});

test('a fish on both pages has the same scientific name', () => {
  for (const f of RELEASE) {
    const kept = LIMITS.find((r) => r.name === f.name);
    if (kept) assert.equal(kept.sci, f.sci, f.name);
    assert.equal(PROTECTED.includes(f.name), false, `${f.name} is protected, not catch and release`);
  }
});

test('the page shows each fish in its group, with status, and filters by nickname', () => {
  const target = makeElement('section');
  renderRelease(target, { fish: RELEASE, groups: RELEASE_GROUPS, tips: RELEASE_TIPS });
  const texts = textsOf(target);
  assert.equal(byClass(target, 'release-card').length, RELEASE.length);
  assert.equal(byClass(target, 'release-group').length, RELEASE_GROUPS.length);
  assert.ok(texts.includes('Critically endangered. Always let it go.'));
  assert.ok(texts.some((t) => /hot as you can stand/.test(t)));

  const filter = flatten(target).find((n) => n.id === 'release-filter');
  filter.value = 'raggie';
  filter.listeners.input[0]();
  const shown = byClass(target, 'release-card').filter((c) => !c.hidden);
  assert.equal(shown.length, 1);
  const groupsShown = byClass(target, 'release-group').filter((g) => !g.hidden);
  assert.equal(groupsShown.length, 1);

  filter.value = 'zzz';
  filter.listeners.input[0]();
  assert.equal(byClass(target, 'empty')[0].hidden, false);
});

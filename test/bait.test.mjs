import { test } from 'node:test';
import assert from 'node:assert/strict';

function makeElement(tag) {
  return {
    tagName: tag, className: '', textContent: undefined, children: [], attributes: {},
    appendChild(child) { this.children.push(child); return child; },
    replaceChildren() { this.children = []; },
    setAttribute(name, value) { this.attributes[name] = value; },
  };
}
globalThis.document = { createElement: makeElement };

const { BAITS, BAIT_RULES } = await import('../js/bait-content.js');
const { LIMITS, PROTECTED } = await import('../js/limits-content.js');
const { renderBait } = await import('../js/ui-bait.js');

const flatten = (node) => [node, ...node.children.flatMap(flatten)];
const textsOf = (node) => flatten(node).map((n) => n.textContent).filter(Boolean);

test('every bait entry is complete', () => {
  for (const b of BAITS) {
    assert.ok(b.fish, 'missing fish');
    assert.ok(b.baits.length > 0, `${b.fish} has no baits`);
    assert.ok(b.where && b.when, `${b.fish} lacks where or when`);
  }
});

test('every bait entry points at a real limit row, and no protected fish', () => {
  for (const b of BAITS) {
    assert.ok(LIMITS.some((r) => r.name === b.limit), `${b.fish}: no limit named ${b.limit}`);
    assert.equal(PROTECTED.some((p) => p.toLowerCase() === b.fish.toLowerCase()), false, b.fish);
  }
});

test('the shad entry agrees with its closed season', () => {
  const shad = BAITS.find((b) => b.fish === 'Shad');
  assert.match(shad.when, /Closed October and November/);
});

test('each card shows its baits, where, when and limit', () => {
  const target = makeElement('section');
  renderBait(target, { baits: BAITS, rules: BAIT_RULES, limits: LIMITS });
  const texts = textsOf(target);

  assert.equal(flatten(target).filter((n) => n.className === 'bait-card').length, BAITS.length);
  assert.ok(texts.includes('Sand prawn'));
  assert.ok(texts.includes('Keep from 30 cm, 4 a day.'));
  assert.ok(texts.includes('No size limit, 5 a day.'));
  assert.ok(texts.some((t) => /sunset and sunrise/.test(t)));
});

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

const { FISH_IMAGES } = await import('../js/fish-images.js');

function render(now = new Date('2026-12-14T09:00:00'), images = {}) {
  const target = makeElement('section');
  renderLimits(target, {
    limits: content.LIMITS,
    protectedList: content.PROTECTED,
    general: content.GENERAL,
    checked: content.LIMITS_CHECKED,
    source: content.LIMITS_SOURCE,
    images,
    now,
  });
  return target;
}

test('rows with a picture show it, named for the fish, and credit it', () => {
  const target = render(undefined, FISH_IMAGES);
  const pics = byClass(target, 'limit-pic').filter((n) => n.tagName === 'img');
  assert.equal(pics.length, content.LIMITS.filter((r) => FISH_IMAGES[r.name]).length);
  assert.ok(pics.some((p) => p.alt === 'Shad' && p.src === FISH_IMAGES.Shad.src));
  assert.ok(pics.every((p) => p.loading === 'lazy'));
  assert.equal(byClass(target, 'is-empty').length, content.LIMITS.length - pics.length);
  const credits = byClass(target, 'limits-credits')[0];
  assert.ok(textsOf(credits).some((t) => t.startsWith(`Shad: ${FISH_IMAGES.Shad.credit}`)));
});

test('every picture names a real fish and a file that exists', async () => {
  const { existsSync } = await import('node:fs');
  const { RELEASE } = await import('../js/release-content.js');
  const all = [...content.LIMITS, ...RELEASE];
  for (const [name, image] of Object.entries(FISH_IMAGES)) {
    assert.ok(all.some((r) => r.name === name), name);
    assert.ok(existsSync(new URL(`../${image.src}`, import.meta.url)), image.src);
    assert.ok(image.credit && image.license && image.page.startsWith('https://'), name);
  }
});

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

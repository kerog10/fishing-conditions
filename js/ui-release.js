// The "Catch and release" page in Learn. DOM only: js/release-content.js
// holds the fish.
import { matchesFish } from './limits-content.js';
import { pictureCredits } from './ui-limits.js';
import { baitChips } from './ui-bait.js';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

function line(label, text) {
  const p = el('p', 'bait-line');
  p.appendChild(el('span', 'bait-label', `${label} `));
  p.appendChild(el('span', null, text));
  return p;
}

function card(fish, image) {
  const article = el('article', 'bait-card release-card');
  const head = el('div', 'bait-head');
  if (image) {
    const img = el('img', 'limit-pic');
    img.src = image.src;
    img.alt = fish.name;
    img.loading = 'lazy';
    img.width = 88;
    img.height = 56;
    head.appendChild(img);
  }
  const names = el('div', 'limit-fish');
  names.appendChild(el('h3', 'guide-title', fish.name));
  if (fish.aka) names.appendChild(el('span', 'limit-aka', fish.aka));
  head.appendChild(names);
  article.appendChild(head);
  if (fish.status) article.appendChild(el('p', 'release-status', `${fish.status}. Always let it go.`));
  if (fish.baits?.length) article.appendChild(baitChips(fish.name, fish.baits));
  article.appendChild(line('Spot it:', fish.id));
  if (fish.where) article.appendChild(line('Where:', fish.where));
  article.appendChild(line('Handle:', fish.handle));
  return article;
}

export function renderRelease(target, { fish, groups, tips, images = {} }) {
  target.replaceChildren();
  target.appendChild(el('h2', 'guide-section', 'Catch and release'));
  target.appendChild(el('p', 'limits-intro',
    'Sharks, rays and other fish you may hook but should not eat. How to tell them apart and let them go safely.'));

  const label = el('label', 'visually-hidden', 'Find a fish to release');
  label.htmlFor = 'release-filter';
  target.appendChild(label);
  const filter = el('input', 'limits-filter');
  filter.id = 'release-filter';
  filter.type = 'search';
  filter.placeholder = 'Find a fish, e.g. raggie';
  filter.autocomplete = 'off';
  target.appendChild(filter);

  const sections = groups.map((group) => {
    const box = el('section', 'release-group');
    box.appendChild(el('h3', 'release-group-title', group.title));
    const cards = fish.filter((f) => f.group === group.key)
      .map((f) => ({ fish: f, node: card(f, images[f.name]) }));
    for (const c of cards) box.appendChild(c.node);
    target.appendChild(box);
    return { box, cards };
  });

  const empty = el('p', 'empty', 'No fish by that name in this list.');
  empty.hidden = true;
  target.appendChild(empty);

  filter.addEventListener('input', () => {
    let shown = 0;
    for (const s of sections) {
      let inGroup = 0;
      for (const c of s.cards) {
        c.node.hidden = !matchesFish(c.fish, filter.value);
        if (!c.node.hidden) inGroup += 1;
      }
      s.box.hidden = inGroup === 0;
      shown += inGroup;
    }
    empty.hidden = shown > 0;
  });

  const list = el('ul', 'limits-general');
  for (const text of tips) list.appendChild(el('li', null, text));
  target.appendChild(list);

  const credited = fish.filter((f) => images[f.name]);
  if (credited.length) target.appendChild(pictureCredits(credited, images));
}

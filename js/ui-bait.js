// The bait guide in Learn. DOM only: js/bait-content.js holds the content.

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

function limitText(rule) {
  if (!rule) return '';
  const size = rule.size ? `Keep from ${rule.size} cm` : 'No size limit';
  return `${size}, ${rule.bag} a day.`;
}

function line(label, text) {
  const p = el('p', 'bait-line');
  p.appendChild(el('span', 'bait-label', `${label} `));
  p.appendChild(el('span', null, text));
  return p;
}

function head(entry, image) {
  const top = el('div', 'bait-head');
  if (image) {
    const img = el('img', 'limit-pic');
    img.src = image.src;
    img.alt = entry.fish;
    img.loading = 'lazy';
    img.width = 88;
    img.height = 56;
    top.appendChild(img);
  }
  top.appendChild(el('h3', 'guide-title', entry.fish));
  return top;
}

export function renderBait(target, { baits, rules, limits = [], images = {} }) {
  target.replaceChildren();
  target.appendChild(el('h2', 'guide-section', 'Bait guide'));
  target.appendChild(el('p', 'limits-intro', 'What common KZN fish take, and where and when to find them.'));

  const list = el('div', 'bait-list');
  for (const entry of baits) {
    const card = el('article', 'bait-card');
    card.appendChild(head(entry, images[entry.limit]));
    const chips = el('ul', 'bait-chips');
    chips.setAttribute('aria-label', `Baits for ${entry.fish}`);
    for (const b of entry.baits) chips.appendChild(el('li', 'bait-chip', b));
    card.appendChild(chips);
    card.appendChild(line('Where:', entry.where));
    card.appendChild(line('When:', entry.when));
    const rule = limitText(limits.find((r) => r.name === entry.limit));
    if (rule) card.appendChild(line('Limit:', rule));
    list.appendChild(card);
  }
  target.appendChild(list);

  const notes = el('ul', 'limits-general');
  for (const text of rules) notes.appendChild(el('li', null, text));
  target.appendChild(notes);
}

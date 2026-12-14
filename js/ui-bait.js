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

export function baitChips(name, baits) {
  const chips = el('ul', 'bait-chips');
  chips.setAttribute('aria-label', `Baits for ${name}`);
  for (const b of baits) chips.appendChild(el('li', 'bait-chip', b));
  return chips;
}

export function renderBait(target, {
  baits, rules, limits = [], images = {}, release = [],
}) {
  target.replaceChildren();
  target.appendChild(el('h2', 'guide-section', 'Bait guide'));
  target.appendChild(el('p', 'limits-intro', 'What common KZN fish take, and where and when to find them.'));

  const list = el('div', 'bait-list');
  for (const entry of baits) {
    const card = el('article', 'bait-card');
    card.appendChild(head(entry, images[entry.limit]));
    card.appendChild(baitChips(entry.fish, entry.baits));
    card.appendChild(line('Where:', entry.where));
    card.appendChild(line('When:', entry.when));
    const rule = limitText(limits.find((r) => r.name === entry.limit));
    if (rule) card.appendChild(line('Limit:', rule));
    list.appendChild(card);
  }
  target.appendChild(list);

  const sport = release.filter((f) => f.baits?.length);
  if (sport.length) {
    target.appendChild(el('h3', 'release-group-title bait-release-title', 'Sharks, sandsharks and rays'));
    target.appendChild(el('p', 'limits-intro', 'Catch and release only. See the Sharks and rays page for safe handling.'));
    const more = el('div', 'bait-list');
    for (const fish of sport) {
      const card = el('article', 'bait-card');
      card.appendChild(head({ fish: fish.name }, images[fish.name]));
      card.appendChild(baitChips(fish.name, fish.baits));
      card.appendChild(line('Where:', fish.where));
      card.appendChild(line('Keep:', fish.status ? `No. ${fish.status}, always let it go.` : 'No. Let it go.'));
      more.appendChild(card);
    }
    target.appendChild(more);
  }

  const notes = el('ul', 'limits-general');
  for (const text of rules) notes.appendChild(el('li', null, text));
  target.appendChild(notes);
}

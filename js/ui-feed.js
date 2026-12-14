// The Kingfisher report card. DOM only -- js/feed.js decides whether there is
// anything to show.
import { dayLabel } from './format.js';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

// The Kingfisher copyright constraint requires a rendered card to always
// link out, so a link that cannot safely become an href (a javascript:
// value, a bare string, anything but http/https) must suppress the whole
// card rather than render without one.
function isHttpUrl(value) {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

// What was caught where, per part of the report. Built from fish and place
// names only, so a malformed summary is skipped rather than half drawn.
export function renderSummary(summary) {
  const sections = Array.isArray(summary?.sections) ? summary.sections : [];
  const box = el('div', 'feed-summary');
  box.appendChild(el('h4', 'feed-summary-title', 'This week at a glance'));
  let rows = 0;
  for (const section of sections) {
    const coasts = (Array.isArray(section?.coasts) ? section.coasts : [])
      .filter((c) => c?.species?.length || c?.places?.length);
    if (!coasts.length || typeof section.title !== 'string') continue;
    box.appendChild(el('p', 'feed-summary-part', section.title));
    const list = el('ul', 'feed-summary-list');
    for (const coast of coasts) {
      const item = el('li', 'feed-summary-row');
      item.appendChild(el('span', 'feed-summary-coast', coast.title || 'Across KZN'));
      const fish = (coast.species ?? []).filter((s) => typeof s === 'string');
      const places = (coast.places ?? []).filter((s) => typeof s === 'string');
      let what = fish.join(', ');
      if (places.length) what = fish.length ? `${what} at ${places.join(', ')}` : `Reports from ${places.join(', ')}`;
      item.appendChild(el('span', 'feed-summary-fish', what));
      list.appendChild(item);
      rows += 1;
    }
    box.appendChild(list);
  }
  return rows ? box : null;
}

export function renderFeedCard(target, entry, now = new Date()) {
  target.replaceChildren();
  const linkable = Boolean(entry) && isHttpUrl(entry.link);
  // No feed, a stale one, a broken one, or one with an unsafe link: the
  // section simply is not there.
  target.hidden = !linkable;
  if (!linkable) return;

  const card = el('article', 'feed-card');

  const head = el('div', 'feed-head');
  head.appendChild(el('span', 'feed-source', 'Kingfisher report'));
  head.appendChild(el('span', 'feed-date', dayLabel(new Date(entry.date), now)));
  card.appendChild(head);

  card.appendChild(el('h3', 'feed-title', entry.title));
  card.appendChild(el('p', 'feed-excerpt', entry.excerpt));
  const summary = renderSummary(entry.summary);
  if (summary) card.appendChild(summary);

  // The excerpt is capped at 50 words; the link is how the report is actually
  // read, and it is Kingfisher's to serve.
  const link = el('a', 'feed-link', 'Read the full report on kingfisher.co.za');
  link.href = entry.link;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  card.appendChild(link);

  target.appendChild(card);
}

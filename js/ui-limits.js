// The size and bag limits page in Learn. DOM only: js/limits-content.js
// holds the rules and the closed-season check.
import { isClosed, seasonText, matchesFish } from './limits-content.js';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

function row(rule, now) {
  const item = el('li', 'limit-row');
  const left = el('div', 'limit-fish');
  left.appendChild(el('span', 'limit-name', rule.name));
  if (rule.aka) left.appendChild(el('span', 'limit-aka', rule.aka));
  const season = seasonText(rule);
  if (season) {
    const closed = isClosed(rule, now);
    left.appendChild(el('span', `limit-season${closed ? ' is-closed' : ''}`,
      closed ? `Closed now. ${season}.` : `${season}.`));
  }
  item.appendChild(left);

  const right = el('div', 'limit-numbers');
  right.appendChild(el('span', 'limit-size', rule.size ? `${rule.size} cm` : 'No size limit'));
  right.appendChild(el('span', 'limit-bag', `${rule.bag} a day`));
  item.appendChild(right);
  return item;
}

export function renderLimits(target, {
  limits, protectedList, general, checked, source, now = new Date(),
}) {
  target.replaceChildren();
  target.appendChild(el('h2', 'guide-section', 'Size and bag limits'));

  const intro = el('p', 'limits-intro');
  intro.appendChild(document.createTextNode(
    `Checked on ${checked}. Rules change, so confirm them with `));
  const link = el('a', null, 'DFFE');
  link.href = source;
  link.target = '_blank';
  link.rel = 'noopener';
  intro.appendChild(link);
  intro.appendChild(document.createTextNode(' before you keep a fish.'));
  target.appendChild(intro);

  const label = el('label', 'visually-hidden', 'Find a fish');
  label.htmlFor = 'limits-filter';
  target.appendChild(label);
  const filter = el('input', 'limits-filter');
  filter.id = 'limits-filter';
  filter.type = 'search';
  filter.placeholder = 'Find a fish, e.g. shad';
  filter.autocomplete = 'off';
  target.appendChild(filter);

  const list = el('ul', 'limits-list');
  const rows = limits.map((rule) => ({ rule, node: row(rule, now) }));
  for (const r of rows) list.appendChild(r.node);
  target.appendChild(list);

  const empty = el('p', 'empty', 'No fish by that name in this list.');
  empty.hidden = true;
  target.appendChild(empty);

  filter.addEventListener('input', () => {
    let shown = 0;
    for (const r of rows) {
      r.node.hidden = !matchesFish(r.rule, filter.value);
      if (!r.node.hidden) shown += 1;
    }
    empty.hidden = shown > 0;
  });

  const banned = el('div', 'limits-protected');
  banned.appendChild(el('h3', 'guide-title', 'Never keep these'));
  banned.appendChild(el('p', 'guide-blurb', `${protectedList.join(', ')}. Release them at once.`));
  target.appendChild(banned);

  const rules = el('ul', 'limits-general');
  for (const text of general) rules.appendChild(el('li', null, text));
  target.appendChild(rules);
}

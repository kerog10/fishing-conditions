import { scoreBand, compass, hhmm, timeRange, tideLabel } from './format.js';
import { renderGetStarted, renderDayStrip } from './ui.js';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const n0 = (v) => (Number.isFinite(v) ? String(Math.round(v)) : '–');

function tideLine(tide) {
  if (!tide.state) return 'No tide data here';
  const bits = [tide.state];
  if (Number.isFinite(tide.height)) bits.push(`${tide.height.toFixed(1)} m`);
  if (tide.nextTurn) bits.push(`${tideLabel(tide.nextTurn.type)} ${hhmm(tide.nextTurn.time)}`);
  return bits.join(' · ');
}

export function renderSpotsTab(target, cards, { onOpen, onRemove, start, now = new Date() }) {
  target.replaceChildren();

  if (!cards.length) {
    target.appendChild(el('p', 'empty', 'No spots saved yet. Search for a place, then tap Save this spot.'));
    if (start) renderGetStarted(target, start);
    return;
  }

  for (const { spot, summary, intel } of cards) {
    const card = el('article', `spot-card band-${scoreBand(summary.score ?? 0)}`);

    // The whole card opens the spot, so the remove control sits outside the
    // button rather than nested inside it.
    const open = el('button', 'spot-open');
    open.type = 'button';

    const head = el('div', 'spot-head');
    head.appendChild(el('span', 'spot-title', spot.name));
    head.appendChild(el('span', 'score',
      Number.isFinite(summary.score) ? String(summary.score) : '–'));
    open.appendChild(head);

    open.appendChild(el('div', 'spot-line', tideLine(summary.tide)));
    open.appendChild(el('div', 'spot-line',
      `${n0(summary.wind.speed)} km/h ${compass(summary.wind.direction)}`.trim()));
    open.appendChild(el('div', 'spot-line', summary.nextWindow
      ? `next ${timeRange(summary.nextWindow.start, summary.nextWindow.end)} · ${summary.nextWindow.score}`
      : 'no good window in the next 7 days'));

    // Additive only: this never replaces the tide, wind or window lines, which
    // are why the card exists. Omitted entirely when there is nothing to say.
    if (intel) {
      const bits = [`${intel.count} recent video${intel.count === 1 ? '' : 's'}`];
      if (intel.species.length) bits.push(intel.species.join(', '));
      open.appendChild(el('div', 'spot-line spot-intel', bits.join(' · ')));
    }

    open.addEventListener('click', () => onOpen(spot.id));
    card.appendChild(open);

    // Beside the open button, not inside it: a button cannot hold buttons.
    if (summary.days?.length) {
      card.appendChild(renderDayStrip(summary.days, now, {
        onDay: (key) => onOpen(spot.id, key),
      }));
    }

    const drop = el('button', 'spot-remove', '×');
    drop.type = 'button';
    drop.title = `Remove ${spot.name}`;
    drop.setAttribute('aria-label', `Remove ${spot.name}`);
    drop.addEventListener('click', () => onRemove(spot.id));
    card.appendChild(drop);

    target.appendChild(card);
  }
}

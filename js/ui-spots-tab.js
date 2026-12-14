import { scoreBand, compass, hhmm, timeRange, tideLabel } from './format.js';
import {
  renderGetStarted, renderDayStrip, loadingBlock, skeleton, failureBlock, tideWords,
} from './ui.js';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const n0 = (v) => (Number.isFinite(v) ? String(Math.round(v)) : '–');

function tideLine(tide) {
  if (!tide.state) return 'No tide data here';
  const turn = tide.nextTurn
    ? ` until ${tideLabel(tide.nextTurn.type).toLowerCase()} tide at ${hhmm(tide.nextTurn.time)}`
    : '';
  const bits = [`${tideWords(tide.state)}${turn}`];
  if (Number.isFinite(tide.height)) bits.push(`${tide.height.toFixed(1)} m`);
  return bits.join(' · ');
}

function removeButton(spot, onRemove) {
  const drop = el('button', 'spot-remove', '×');
  drop.type = 'button';
  drop.title = `Remove ${spot.name}`;
  drop.setAttribute('aria-label', `Remove ${spot.name}`);
  drop.addEventListener('click', () => onRemove(spot.id));
  return drop;
}

// A card whose forecast is on its way, or failed to arrive. A blank "–" score
// here would read as a fact about the sea, not as a wait.
function pendingCard(spot, status, error, { onRemove, onRetry }) {
  const card = el('article', `spot-card spot-card-${status}`);
  const head = el('div', 'spot-pending');
  head.appendChild(el('span', 'spot-title', spot.name));
  if (status === 'loading') {
    head.appendChild(loadingBlock('Getting the forecast…'));
    head.appendChild(skeleton(['line', 'line-short', 'strip']));
  } else {
    head.appendChild(failureBlock(error || 'Could not load the forecast.',
      onRetry ? () => onRetry(spot.id) : undefined));
  }
  card.appendChild(head);
  card.appendChild(removeButton(spot, onRemove));
  return card;
}

function shareRow(spot, onShare, note) {
  const row = el('div', 'spot-actions');
  const share = el('button', 'spot-share', 'Share');
  share.type = 'button';
  share.setAttribute('aria-label', `Share ${spot.name}`);
  share.addEventListener('click', () => onShare(spot.id));
  row.appendChild(share);
  if (note) {
    const done = el('span', 'spot-share-note', note);
    done.setAttribute('role', 'status');
    row.appendChild(done);
  }
  return row;
}

export function renderSpotsTab(target, cards, {
  onOpen, onRemove, onRetry, onShare, shareNote = null, start, now = new Date(),
}) {
  target.replaceChildren();

  if (!cards.length) {
    target.appendChild(el('p', 'empty', 'No spots saved yet. Search for a place, then tap Save this spot.'));
    if (start) renderGetStarted(target, start);
    return;
  }

  for (const { spot, summary, intel, status, error } of cards) {
    if (status === 'loading' || status === 'error') {
      target.appendChild(pendingCard(spot, status, error, { onRemove, onRetry }));
      continue;
    }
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
    const sea = summary.sea ? ` · sea ${Math.round(summary.sea.now)}°C` : '';
    open.appendChild(el('div', 'spot-line',
      `${`${n0(summary.wind.speed)} km/h ${compass(summary.wind.direction)}`.trim()}${sea}`));
    if (summary.sea?.drop) {
      const d = summary.sea.drop;
      open.appendChild(el('div', 'spot-line spot-cold', d.started
        ? `Cold water: down ${d.by.toFixed(1)}°C`
        : `Cold water coming: down ${d.by.toFixed(1)}°C`));
    }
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

    if (onShare) {
      card.appendChild(shareRow(spot, onShare, shareNote?.id === spot.id ? shareNote.text : ''));
    }
    card.appendChild(removeButton(spot, onRemove));
    target.appendChild(card);
  }
}

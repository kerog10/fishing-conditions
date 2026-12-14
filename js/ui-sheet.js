import { compass, scoreBand } from './format.js';
import { renderSky } from './ui-sky.js';
import {
  actionButton, loadingBlock, skeleton, failureBlock, verdictRow, bestLine, renderDayStrip,
  renderTideTimes, tideWords, coldNote,
} from './ui.js';
import { dropWarning } from './sea-temp.js';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

function conditionsLine(summary) {
  const bits = [];
  if (Number.isFinite(summary.wind?.speed)) {
    bits.push(`Wind ${Math.round(summary.wind.speed)} km/h ${compass(summary.wind.direction)}`.trim());
  }
  if (Number.isFinite(summary.swell?.height)) bits.push(`Swell ${summary.swell.height.toFixed(1)} m`);
  if (summary.tide?.state) bits.push(`Tide ${tideWords(summary.tide.state).toLowerCase()}`);
  if (summary.sea) bits.push(`Sea ${Math.round(summary.sea.now)}°C`);
  return bits.join(' · ');
}

// The panel that slides up when a place is picked from search, the map or a
// starter beach. place: {name, loading, error, summary, saved, canSave, reason}.
export function renderPlaceSheet(target, place, {
  now = new Date(), onClose, onSave, onDay, onRetry, onShowSpots, onShare,
} = {}) {
  target.replaceChildren();
  target.hidden = !place;
  if (!place) return;

  const head = el('div', 'sheet-head');
  head.appendChild(el('h2', 'sheet-name', place.name));
  const close = actionButton('sheet-close', '×', onClose);
  close.setAttribute('aria-label', 'Close');
  head.appendChild(close);
  target.appendChild(head);

  const body = el('div', 'sheet-body');
  const summary = place.summary;
  if (place.loading) {
    body.appendChild(loadingBlock('Getting the forecast…'));
    body.appendChild(skeleton(['score', 'line', 'strip']));
  } else if (place.error) {
    body.appendChild(failureBlock(place.error, onRetry));
  } else if (summary && Number.isFinite(summary.score)) {
    body.className = `sheet-body band-${scoreBand(summary.score)}`;
    body.appendChild(verdictRow(summary.score));
    body.appendChild(el('p', 'hero-answer', bestLine(summary.best, now)));
    if (summary.days?.length) {
      body.appendChild(renderDayStrip(summary.days, now, { onDay }));
      body.appendChild(el('p', 'sheet-hint', 'Tap a day for its hours.'));
    }
    const line = conditionsLine(summary);
    if (line) body.appendChild(el('p', 'sheet-conditions', line));
    const cold = dropWarning(summary.sea, now);
    if (cold) body.appendChild(coldNote(cold));
    if (summary.tidePlan?.days.length) body.appendChild(renderTideTimes(summary.tidePlan, now));
    if (summary.sky) body.appendChild(renderSky(summary.sky));
  }
  target.appendChild(body);

  const foot = el('div', 'sheet-foot');
  if (place.saved) {
    const done = el('p', 'sheet-saved', '✓ Saved to My spots');
    done.setAttribute('role', 'status');
    foot.appendChild(done);
    if (onShowSpots) foot.appendChild(actionButton('sheet-link', 'See My spots', onShowSpots));
  } else if (place.canSave) {
    foot.appendChild(actionButton('add-spot', 'Save this spot', onSave));
  } else if (place.reason) {
    foot.appendChild(el('p', 'preview-reason', place.reason));
  }
  if (onShare) foot.appendChild(actionButton('sheet-link', 'Share', onShare));
  if (place.shareNote) {
    const note = el('p', 'sheet-share-note', place.shareNote);
    note.setAttribute('role', 'status');
    foot.appendChild(note);
  }
  target.appendChild(foot);
}

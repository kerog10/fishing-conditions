import {
  compass, scoreBand, timeRange, dayLabel, relativeAge, hhmm, tideLabel,
} from './format.js';
import { renderSky } from './ui-sky.js';
import { dropWarning, trendWords } from './sea-temp.js';

const VERDICTS = {
  excellent: 'Go now.',
  good: 'Worth a cast.',
  fair: 'Marginal.',
  poor: 'Not today.',
};

const BANDS = ['band-excellent', 'band-good', 'band-fair', 'band-poor'];

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

// Still used by renderWindows. The hero builds its own metric grid instead,
// but the window cards want this one-line form.
function metricsLine(hour) {
  const bits = [];
  if (Number.isFinite(hour.windSpeed)) {
    bits.push(`${Math.round(hour.windSpeed)} km/h ${compass(hour.windDirection)}`.trim());
  }
  if (Number.isFinite(hour.swellHeight)) {
    const period = Number.isFinite(hour.swellPeriod) ? ` @ ${Math.round(hour.swellPeriod)}s` : '';
    bits.push(`${hour.swellHeight.toFixed(1)} m swell${period}`);
  }
  if (Number.isFinite(hour.pressure)) bits.push(`${Math.round(hour.pressure)} hPa`);
  return bits.join(' · ');
}

export function setStatus(target, message, isError = false, isLoading = false) {
  target.textContent = message ?? '';
  target.classList.toggle('error', Boolean(isError));
  target.classList.toggle('loading', Boolean(isLoading));
}

function currentIndex(hours, now) {
  let best = 0;
  let bestGap = Infinity;
  hours.forEach((h, i) => {
    const gap = Math.abs(h.time - now);
    if (gap < bestGap) { bestGap = gap; best = i; }
  });
  return best;
}

const DASH = '—';

function metric(label, value) {
  const cell = el('div', 'metric');
  cell.appendChild(el('span', 'metric-key', label));
  cell.appendChild(el('span', 'metric-value', value));
  return cell;
}

export function actionButton(className, label, onClick) {
  const button = el('button', className, label);
  button.type = 'button';
  if (onClick) button.addEventListener('click', onClick);
  return button;
}

// A spinner and its words. role=status so a screen reader hears the wait too.
export function loadingBlock(text) {
  const line = el('p', 'loading-line');
  line.setAttribute('role', 'status');
  const spin = el('span', 'spinner');
  spin.setAttribute('aria-hidden', 'true');
  line.appendChild(spin);
  line.appendChild(el('span', null, text));
  return line;
}

// Grey stand-ins for content still on its way, e.g. ['score', 'line', 'strip'].
export function skeleton(kinds) {
  const box = el('div', 'skeleton-group');
  box.setAttribute('aria-hidden', 'true');
  for (const kind of kinds) box.appendChild(el('div', `skeleton sk-${kind}`));
  return box;
}

export function failureBlock(message, onRetry) {
  const box = el('div', 'failure');
  box.setAttribute('role', 'alert');
  box.appendChild(el('p', 'failure-text', message));
  if (onRetry) box.appendChild(actionButton('retry', 'Try again', onRetry));
  return box;
}

export function verdictRow(score) {
  const band = scoreBand(score);
  const verdict = el('div', 'hero-verdict');
  verdict.appendChild(el('span', 'hero-score', String(score)));
  verdict.appendChild(el('span', 'hero-word', VERDICTS[band]));
  return verdict;
}

// The first-run choices: where you are, or a known beach. Shared by the hero
// and the empty Spots tab so a new angler meets the same offer in both.
export function renderGetStarted(target, {
  starters = [], onLocate, onStarter, onPickSpot, locating = false,
} = {}) {
  const actions = el('div', 'start-actions');
  if (onLocate) {
    const button = actionButton('hero-empty-action', locating ? 'Finding you…' : 'Use my location', onLocate);
    if (locating) {
      button.disabled = true;
      button.classList.add('is-busy');
      button.setAttribute('aria-busy', 'true');
    }
    actions.appendChild(button);
  }
  if (onPickSpot) actions.appendChild(actionButton('start-secondary', 'Open the map', onPickSpot));
  target.appendChild(actions);

  if (!starters.length || !onStarter) return;
  target.appendChild(el('p', 'start-label', 'Or try a popular beach:'));
  const list = el('div', 'start-beaches');
  for (const s of starters) {
    list.appendChild(actionButton('start-beach', s.name, () => onStarter(s)));
  }
  target.appendChild(list);
}

function emptyHero(options) {
  const empty = el('div', 'hero-empty');
  empty.appendChild(el('p', 'hero-empty-text', 'Pick a spot to see when to fish it.'));
  renderGetStarted(empty, options);
  return empty;
}

const SHORT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

// One coloured cell per day, each the day's best score. Tapping a day opens
// that day in the 7-day table.
export function renderDayStrip(days, now = new Date(), { onDay } = {}) {
  const strip = el('div', 'day-strip');
  strip.setAttribute('role', 'group');
  strip.setAttribute('aria-label', 'Best score each day');
  for (const day of days) {
    const band = scoreBand(day.score);
    const name = dayLabel(day.date, now) === 'Today' ? 'Today' : SHORT_DAYS[day.date.getUTCDay()];
    const cell = el('button', `day-cell bg-${band}`);
    cell.type = 'button';
    cell.appendChild(el('span', 'day-name', name));
    cell.appendChild(el('span', 'day-score', String(day.score)));
    cell.setAttribute('aria-label', `${dayLabel(day.date, now)}: best ${day.score}, ${band}`);
    if (onDay) cell.addEventListener('click', () => onDay(day.key));
    strip.appendChild(cell);
  }
  return strip;
}

const TIDE_WORDS = { rising: 'Coming in', falling: 'Going out', slack: 'Slack' };
export const tideWords = (state) => TIDE_WORDS[state] ?? state;

const DIRECTION = { in: 'Coming in', out: 'Going out' };
const ARROW = { in: '↑', out: '↓' };

// A time on another day than the row it sits in gets that day's short name.
function clock(time, dayKey) {
  const key = time.toISOString().slice(0, 10);
  return key === dayKey ? hhmm(time) : `${hhmm(time)} ${SHORT_DAYS[time.getUTCDay()]}`;
}

// Which way the tide is going, and each stretch from turn to turn with both
// times, e.g. "Coming in 11:55 to 17:55, high 0.6 m".
export function renderTideTimes(plan, now = new Date()) {
  const box = el('div', 'tide-times');
  box.appendChild(el('h3', 'tide-times-title', 'Tides'));

  if (plan.now) {
    box.appendChild(el('p', `tide-now tide-${plan.now.direction}`,
      `${ARROW[plan.now.direction]} ${DIRECTION[plan.now.direction]} now, until ${tideLabel(plan.now.to).toLowerCase()} tide at ${hhmm(plan.now.until)}.`));
  }

  for (const day of plan.days) {
    const block = el('div', 'tide-day');
    block.appendChild(el('span', 'tide-day-name', dayLabel(day.date, now)));
    const list = el('ul', 'tide-phases');
    for (const p of day.phases) {
      const state = p.current ? ' is-now' : (p.past ? ' is-past' : '');
      const item = el('li', `tide-phase tide-${p.direction}${state}`);
      const range = p.start
        ? `${clock(p.start, day.key)} to ${clock(p.end, day.key)}`
        : `until ${clock(p.end, day.key)}`;
      const height = p.toHeight === null ? '' : ` ${p.toHeight.toFixed(1)} m`;
      item.appendChild(el('span', 'tide-dir', `${ARROW[p.direction]} ${DIRECTION[p.direction]}`));
      item.appendChild(el('span', 'tide-range', range));
      item.appendChild(el('span', 'tide-height', `${tideLabel(p.to).toLowerCase()}${height}`));
      const when = p.current ? ', happening now' : (p.past ? ', already over' : '');
      item.setAttribute('aria-label',
        `${DIRECTION[p.direction]} ${p.start ? 'from ' : ''}${range}, to ${tideLabel(p.to).toLowerCase()} tide${height}${when}`);
      list.appendChild(item);
    }
    block.appendChild(list);
    box.appendChild(block);
  }
  return box;
}

// The one sentence a casual angler came for, e.g. "Best: Tomorrow 05:00–08:00,
// pushing tide." Window times are wall-clock stamped as UTC, like hhmm expects.
export function bestLine(best, now = new Date()) {
  if (!best) return 'No good window in the next 7 days.';
  const when = best.start <= now
    ? `now until ${hhmm(best.end)}`
    : `${dayLabel(best.start, now)} ${timeRange(best.start, best.end)}`;
  return `Best: ${when}${best.tide ? `, ${best.tide}` : ''}.`;
}

// The answer the app exists to give, rendered large. Everything here comes
// from summariseSpot; there is deliberately no second computation path.
export function renderHero(target, summary, {
  now = new Date(), onDay, name = '', loading = false, error = '', onRetry, ...start
} = {}) {
  target.replaceChildren();
  target.classList.remove(...BANDS);

  if (name) target.appendChild(el('p', 'hero-name', name));

  if (loading) {
    target.appendChild(loadingBlock('Getting the forecast…'));
    target.appendChild(skeleton(['score', 'line', 'strip']));
    return;
  }
  if (error) {
    target.appendChild(failureBlock(error, onRetry));
    return;
  }
  if (!summary || summary.score === null || summary.score === undefined) {
    target.appendChild(emptyHero(start));
    return;
  }

  target.classList.add(`band-${scoreBand(summary.score)}`);
  target.appendChild(verdictRow(summary.score));
  target.appendChild(el('p', 'hero-answer', bestLine(summary.best, now)));
  if (summary.days?.length) target.appendChild(renderDayStrip(summary.days, now, { onDay }));
  target.appendChild(metricsGrid(summary));
  const cold = dropWarning(summary.sea, now);
  if (cold) target.appendChild(coldNote(cold));
  if (summary.tidePlan?.days.length) target.appendChild(renderTideTimes(summary.tidePlan, now));
  if (summary.sky) target.appendChild(renderSky(summary.sky));
}

export function metricsGrid(summary) {
  const grid = el('div', 'hero-metrics');
  grid.appendChild(metric(
    'Wind',
    Number.isFinite(summary.wind.speed)
      ? `${Math.round(summary.wind.speed)} km/h ${compass(summary.wind.direction)}`.trim()
      : DASH,
  ));
  grid.appendChild(metric('Tide', summary.tide.state ? tideWords(summary.tide.state) : DASH));
  grid.appendChild(metric(
    'Swell',
    Number.isFinite(summary.swell.height) ? `${summary.swell.height.toFixed(1)} m` : DASH,
  ));
  grid.appendChild(metric(
    'Next turn',
    summary.tide.nextTurn ? `${summary.tide.nextTurn.type} ${hhmm(summary.tide.nextTurn.time)}` : DASH,
  ));
  // Inland spots have no sea, so the pair is left out rather than dashed.
  if (summary.sea) {
    grid.appendChild(metric('Sea', `${Math.round(summary.sea.now)}°C`));
    grid.appendChild(metric('Next 24 h', trendWords(summary.sea)));
  }
  return grid;
}

export function coldNote(text) {
  const note = el('p', 'sea-drop', text);
  note.setAttribute('role', 'note');
  return note;
}

export function renderWindows(target, windows, now = new Date()) {
  target.replaceChildren();

  if (!windows.length) {
    target.appendChild(el('p', 'status', 'No windows above the threshold in the next 7 days.'));
    return;
  }

  for (const w of windows) {
    const band = scoreBand(w.meanFinal);
    const card = el('article', `window band-${band}`);

    const head = el('header');
    head.appendChild(el('span', 'when', `${dayLabel(w.start, now)} ${timeRange(w.start, w.end)}`));
    head.appendChild(el('span', 'score', String(w.meanFinal)));
    card.appendChild(head);

    if (w.minComfort < 0.6) {
      card.appendChild(el('p', 'capped',
        `Bite ${w.meanBite}, capped to ${w.meanFinal} by conditions.`));
    }

    const reasons = el('ul', 'reasons');
    for (const r of w.reasons.slice(0, 5)) reasons.appendChild(el('li', null, r));
    card.appendChild(reasons);

    card.appendChild(el('p', 'metrics', metricsLine(w.hours[0])));
    target.appendChild(card);
  }
}

export function renderSpotResults(target, results, onPick, { activeIndex = -1 } = {}) {
  target.replaceChildren();
  target.hidden = results.length === 0;

  results.forEach((r, i) => {
    const item = el('li');
    const label = [r.name, r.admin, r.country].filter(Boolean).join(', ');
    const button = el('button', i === activeIndex ? 'active' : null, label);
    if (r.hint) button.appendChild(el('span', 'result-hint', r.hint));
    button.type = 'button';
    button.id = `suggest-${i}`;
    button.setAttribute('role', 'option');
    button.setAttribute('aria-selected', String(i === activeIndex));
    // pointerdown, not click: the input loses focus first, and the focusout
    // handler hides this list before a click would ever land.
    button.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      target.hidden = true;
      onPick(r);
    });
    item.appendChild(button);
    target.appendChild(item);
  });
}

// Moves the highlight without rebuilding the list, so the arrow keys stay
// responsive while a look-up is still in flight.
export function highlightResult(target, index) {
  const buttons = [...target.querySelectorAll('button')];
  buttons.forEach((b, i) => {
    b.classList.toggle('active', i === index);
    b.setAttribute('aria-selected', String(i === index));
  });
  buttons[index]?.scrollIntoView({ block: 'nearest' });
  return buttons[index] ? `suggest-${index}` : '';
}

export function ageNotice(ageMs) {
  return `Offline — showing cached forecast from ${relativeAge(ageMs)}.`;
}

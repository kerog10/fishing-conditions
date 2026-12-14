// The Catches screen: a form to log a fish, the patterns, and the list.
// DOM only: js/catches.js does the sums.
import { MIN_FOR_PATTERNS } from './catches.js';
import { dayLabel } from './format.js';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const TIDE = { rising: 'Tide coming in', falling: 'Tide going out', slack: 'Slack tide' };
const LIGHT = { dawn: 'Sunrise', dusk: 'Sunset', day: 'Daylight', night: 'Dark' };

function field(labelText, input, id) {
  const wrap = el('div', 'catch-field');
  const label = el('label', 'catch-label', labelText);
  label.htmlFor = id;
  input.id = id;
  wrap.appendChild(label);
  wrap.appendChild(input);
  return wrap;
}

function form({ species, spots, defaultSpotId, nowValue, onSave, onCancel }) {
  const box = el('form', 'catch-form');
  box.noValidate = true;

  const fish = el('input', 'catch-input');
  fish.type = 'text';
  fish.required = true;
  fish.autocomplete = 'off';
  fish.placeholder = 'e.g. Shad';
  fish.setAttribute('list', 'catch-species');
  const options = el('datalist');
  options.id = 'catch-species';
  for (const name of species) {
    const o = el('option');
    o.value = name;
    options.appendChild(o);
  }
  box.appendChild(field('Fish', fish, 'catch-fish'));
  box.appendChild(options);

  const where = el('select', 'catch-input');
  for (const s of spots) {
    const o = el('option', null, s.name);
    o.value = s.id;
    if (s.id === defaultSpotId) o.selected = true;
    where.appendChild(o);
  }
  const other = el('option', null, 'Somewhere else');
  other.value = '';
  where.appendChild(other);
  box.appendChild(field('Where', where, 'catch-where'));

  const when = el('input', 'catch-input');
  when.type = 'datetime-local';
  when.value = nowValue;
  when.max = nowValue;
  box.appendChild(field('When', when, 'catch-when'));

  const size = el('input', 'catch-input');
  size.type = 'number';
  size.inputMode = 'numeric';
  size.min = '1';
  size.max = '400';
  size.placeholder = 'Optional';
  box.appendChild(field('Length in cm', size, 'catch-size'));

  const kept = el('div', 'catch-kept');
  kept.setAttribute('role', 'radiogroup');
  kept.setAttribute('aria-label', 'Kept or released');
  for (const [value, text] of [['released', 'Released'], ['kept', 'Kept']]) {
    const label = el('label', 'catch-choice');
    const radio = el('input');
    radio.type = 'radio';
    radio.name = 'catch-kept';
    radio.value = value;
    radio.checked = value === 'released';
    label.appendChild(radio);
    label.appendChild(el('span', null, text));
    kept.appendChild(label);
  }
  box.appendChild(kept);

  const note = el('input', 'catch-input');
  note.type = 'text';
  note.maxLength = 140;
  note.placeholder = 'Optional, e.g. sardine on a slider';
  box.appendChild(field('Bait or note', note, 'catch-note'));

  const error = el('p', 'catch-error');
  error.setAttribute('role', 'alert');
  error.hidden = true;
  box.appendChild(error);

  const actions = el('div', 'catch-actions');
  const save = el('button', 'catch-save', 'Save catch');
  save.type = 'submit';
  const cancel = el('button', 'catch-cancel', 'Cancel');
  cancel.type = 'button';
  cancel.addEventListener('click', onCancel);
  actions.appendChild(save);
  actions.appendChild(cancel);
  box.appendChild(actions);

  box.addEventListener('submit', (event) => {
    event.preventDefault();
    const name = fish.value.trim();
    const length = size.value ? Number(size.value) : null;
    let problem = '';
    if (!name) problem = 'Say which fish you caught.';
    else if (!when.value) problem = 'Say when you caught it.';
    else if (when.value > nowValue) problem = 'That time has not happened yet.';
    else if (length !== null && !(length > 0 && length <= 400)) problem = 'Length should be between 1 and 400 cm.';
    if (problem) {
      error.textContent = problem;
      error.hidden = false;
      return;
    }
    const keptRadio = [...kept.querySelectorAll('input')].find((r) => r.checked);
    onSave({
      species: name,
      spotId: where.value || null,
      time: when.value,
      sizeCm: length,
      kept: keptRadio?.value === 'kept',
      note: note.value.trim(),
    });
  });
  return { box, focus: () => fish.focus() };
}

function conditionsText(c) {
  if (!c) return '';
  const parts = [];
  if (c.tide) parts.push(TIDE[c.tide]);
  if (c.windSpeed !== null) parts.push(`Wind ${c.windSpeed} km/h ${c.windDir ?? ''}`.trim());
  if (c.swell !== null) parts.push(`Swell ${c.swell.toFixed(1)} m`);
  if (c.moon) parts.push(`${c.moon.name}, ${c.moon.lit}% lit`);
  if (c.light) parts.push(LIGHT[c.light]);
  return parts.join(' · ');
}

function row(entry, now, onRemove) {
  const item = el('li', 'catch-row');
  const head = el('div', 'catch-head');
  head.appendChild(el('span', 'catch-species', entry.species));
  const facts = [entry.sizeCm ? `${entry.sizeCm} cm` : '', entry.kept ? 'Kept' : 'Released'].filter(Boolean).join(', ');
  head.appendChild(el('span', 'catch-facts', facts));
  item.appendChild(head);

  const time = new Date(`${entry.time}:00Z`);
  const when = `${dayLabel(time, now)} ${entry.time.slice(11, 16)}`;
  item.appendChild(el('p', 'catch-when', [when, entry.spot?.name].filter(Boolean).join(' at ')));
  const cond = conditionsText(entry.conditions);
  if (cond) item.appendChild(el('p', 'catch-conditions', cond));
  if (entry.note) item.appendChild(el('p', 'catch-note', entry.note));

  const remove = el('button', 'catch-remove', 'Delete');
  remove.type = 'button';
  remove.setAttribute('aria-label', `Delete ${entry.species}, ${when}`);
  remove.addEventListener('click', () => onRemove(entry.id));
  item.appendChild(remove);
  return item;
}

export function renderCatches(target, {
  catches, patterns, species, spots, defaultSpotId, nowValue, now,
  formOpen = false, savedNote = '', onOpenForm, onSave, onCancel, onRemove,
}) {
  target.replaceChildren();
  target.appendChild(el('h2', 'guide-section', 'My catches'));
  target.appendChild(el('p', 'limits-intro',
    'Log each fish you catch. The app saves the tide, wind and moon with it, so you can see what works for you. It stays on this phone.'));

  let built = null;
  if (formOpen) {
    built = form({ species, spots, defaultSpotId, nowValue, onSave, onCancel });
    target.appendChild(built.box);
  } else {
    const open = el('button', 'catch-open', '+ Log a catch');
    open.type = 'button';
    open.addEventListener('click', onOpenForm);
    target.appendChild(open);
    if (savedNote) {
      const note = el('p', 'catch-saved', savedNote);
      note.setAttribute('role', 'status');
      target.appendChild(note);
    }
  }

  const box = el('section', 'catch-patterns');
  box.appendChild(el('h3', 'tide-times-title', 'What works for you'));
  if (patterns.length) {
    const list = el('ul', 'catch-pattern-list');
    for (const line of patterns) list.appendChild(el('li', null, line));
    box.appendChild(list);
  } else {
    const left = Math.max(0, MIN_FOR_PATTERNS - catches.length);
    box.appendChild(el('p', 'catch-empty', left
      ? `Log ${left} more ${left === 1 ? 'catch' : 'catches'} to see patterns.`
      : 'No clear pattern yet. Keep logging.'));
  }
  target.appendChild(box);

  if (catches.length) {
    target.appendChild(el('h3', 'release-group-title', `${catches.length} ${catches.length === 1 ? 'catch' : 'catches'}`));
    const list = el('ul', 'catch-list');
    for (const entry of catches) list.appendChild(row(entry, now, onRemove));
    target.appendChild(list);
  }
  return built;
}

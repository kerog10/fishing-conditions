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

function form({
  species, spots, places, defaultSpotId, nowValue, onSave, onCancel, onLocate, editing = null,
}) {
  const box = el('form', editing ? 'catch-form catch-form-edit' : 'catch-form');
  box.noValidate = true;
  if (editing) box.appendChild(el('h3', 'tide-times-title', `Edit ${editing.species}`));

  const fish = el('input', 'catch-input');
  fish.type = 'text';
  fish.required = true;
  fish.autocomplete = 'off';
  fish.placeholder = 'e.g. Shad';
  if (editing) fish.value = editing.species;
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

  // A text box, not a list: type any place, pick a saved spot or a beach,
  // or fill it from where you are standing.
  const where = el('input', 'catch-input');
  where.type = 'text';
  where.autocomplete = 'off';
  where.placeholder = 'Type a place, e.g. Warner Beach';
  where.setAttribute('list', 'catch-places');
  where.value = editing
    ? editing.spot?.name ?? ''
    : spots.find((s) => s.id === defaultSpotId)?.name ?? '';
  const placeList = el('datalist');
  placeList.id = 'catch-places';
  for (const name of [...new Set([...spots.map((s) => s.name), ...places])]) {
    const o = el('option');
    o.value = name;
    placeList.appendChild(o);
  }
  const whereField = field('Where', where, 'catch-where');
  let located = null;
  where.addEventListener('input', () => { located = null; });
  if (onLocate) {
    const here = el('button', 'catch-locate', 'Use my location');
    here.type = 'button';
    const note = el('p', 'catch-locate-note');
    note.setAttribute('role', 'status');
    here.addEventListener('click', async () => {
      here.disabled = true;
      here.textContent = 'Finding you…';
      note.textContent = '';
      const found = await onLocate();
      here.disabled = false;
      here.textContent = 'Use my location';
      if (found) {
        where.value = found.name;
        located = found;
      } else {
        note.textContent = 'Could not find your location. Type the place instead.';
      }
    });
    whereField.appendChild(here);
    whereField.appendChild(note);
  }
  box.appendChild(whereField);
  box.appendChild(placeList);

  const when = el('input', 'catch-input');
  when.type = 'datetime-local';
  when.value = editing?.time ?? nowValue;
  when.max = nowValue;
  box.appendChild(field('When', when, 'catch-when'));

  const size = el('input', 'catch-input');
  size.type = 'number';
  size.inputMode = 'numeric';
  size.min = '1';
  size.max = '400';
  size.placeholder = 'Optional';
  if (editing?.sizeCm) size.value = String(editing.sizeCm);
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
    radio.checked = value === (editing?.kept ? 'kept' : 'released');
    label.appendChild(radio);
    label.appendChild(el('span', null, text));
    kept.appendChild(label);
  }
  box.appendChild(kept);

  const note = el('input', 'catch-input');
  note.type = 'text';
  note.maxLength = 140;
  note.placeholder = 'Optional, e.g. sardine on a slider';
  if (editing?.note) note.value = editing.note;
  box.appendChild(field('Bait or note', note, 'catch-note'));

  const error = el('p', 'catch-error');
  error.setAttribute('role', 'alert');
  error.hidden = true;
  box.appendChild(error);

  const actions = el('div', 'catch-actions');
  const save = el('button', 'catch-save', editing ? 'Save changes' : 'Save catch');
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
    save.disabled = true;
    save.textContent = 'Saving…';
    onSave({
      ...(editing ? { id: editing.id } : {}),
      species: name,
      place: where.value.trim(),
      located,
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
  // Number checks, not null checks: a hand-edited backup may leave fields out.
  if (Number.isFinite(c.windSpeed)) parts.push(`Wind ${c.windSpeed} km/h ${c.windDir ?? ''}`.trim());
  if (Number.isFinite(c.swell)) parts.push(`Swell ${c.swell.toFixed(1)} m`);
  // Older catches were saved before sea temperature was recorded.
  if (Number.isFinite(c.seaTemp)) parts.push(`Sea ${Math.round(c.seaTemp)}°C`);
  if (c.moon) parts.push(`${c.moon.name}, ${c.moon.lit}% lit`);
  if (c.light) parts.push(LIGHT[c.light]);
  return parts.join(' · ');
}

function row(entry, now, onRemove, onEdit) {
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

  const actions = el('div', 'catch-row-actions');
  if (onEdit) {
    const edit = el('button', 'catch-edit', 'Edit');
    edit.type = 'button';
    edit.setAttribute('aria-label', `Edit ${entry.species}, ${when}`);
    edit.addEventListener('click', () => onEdit(entry.id));
    actions.appendChild(edit);
  }
  const remove = el('button', 'catch-remove', 'Delete');
  remove.type = 'button';
  remove.setAttribute('aria-label', `Delete ${entry.species}, ${when}`);
  remove.addEventListener('click', () => onRemove(entry.id));
  actions.appendChild(remove);
  item.appendChild(actions);
  return item;
}

function backupBox(count, onExport, onImport) {
  const box = el('section', 'catch-backup');
  box.appendChild(el('h3', 'tide-times-title', 'Backup'));
  box.appendChild(el('p', 'catch-empty',
    'Your log lives on this phone only. Save a backup file now and then, and load it on a new phone.'));
  const actions = el('div', 'catch-actions');
  if (onExport) {
    const save = el('button', 'catch-cancel catch-export', 'Save a backup file');
    save.type = 'button';
    save.disabled = count === 0;
    save.addEventListener('click', onExport);
    actions.appendChild(save);
  }
  if (onImport) {
    const label = el('label', 'catch-cancel catch-import', 'Load a backup');
    const input = el('input', 'visually-hidden');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.id = 'catch-import';
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (file) onImport(file);
    });
    label.appendChild(input);
    actions.appendChild(label);
  }
  box.appendChild(actions);
  return box;
}

export function renderCatches(target, {
  catches, patterns, species, spots, places = [], defaultSpotId, nowValue, now,
  formOpen = false, savedNote = '', onOpenForm, onSave, onCancel, onRemove, onLocate,
  onExport, onImport, editingId = null, onEdit,
}) {
  const editing = catches.find((c) => c.id === editingId) ?? null;
  target.replaceChildren();
  target.appendChild(el('h2', 'guide-section', 'My catches'));
  target.appendChild(el('p', 'limits-intro',
    'Log each fish you catch. The app saves the tide, wind and moon with it, so you can see what works for you. It stays on this phone.'));

  let built = null;
  if (formOpen && !editing) {
    built = form({
      species, spots, places, defaultSpotId, nowValue, onSave, onCancel, onLocate,
    });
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
    for (const entry of catches) {
      if (entry === editing) {
        // The form opens in the catch's own place, so you keep your spot in a long list.
        built = form({
          species, spots, places, nowValue, onSave, onCancel, onLocate, editing,
        });
        const item = el('li', 'catch-row catch-row-editing');
        item.appendChild(built.box);
        list.appendChild(item);
      } else {
        list.appendChild(row(entry, now, onRemove, onEdit));
      }
    }
    target.appendChild(list);
  }
  if (onExport || onImport) target.appendChild(backupBox(catches.length, onExport, onImport));
  return built;
}

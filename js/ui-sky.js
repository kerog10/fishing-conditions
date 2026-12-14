// Sun, moon and bite times. DOM only: js/sky.js does the sums.
import { hhmm, dayLabel } from './format.js';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

const at = (time) => (time ? hhmm(time) : 'none');

function sunLine(sky) {
  return `Sunrise ${at(sky.sunrise)}, sunset ${at(sky.sunset)}.`;
}

function moonLine(sky) {
  const { name, lit, rise, set } = sky.moon;
  const times = [rise && `rises ${hhmm(rise)}`, set && `sets ${hhmm(set)}`].filter(Boolean).join(', ');
  return `${name}, ${lit}% lit${times ? `. It ${times}` : ''}.`;
}

function biteList(sky) {
  const list = el('ul', 'sky-bites');
  list.setAttribute('aria-label', 'Bite times');
  for (const b of sky.bites) {
    const state = b.current ? ' is-now' : (b.past ? ' is-past' : '');
    const item = el('li', `sky-bite is-${b.kind}${state}`);
    item.appendChild(el('span', 'sky-bite-time', `${hhmm(b.start)} to ${hhmm(b.end)}`));
    item.appendChild(el('span', 'sky-bite-why', b.reason));
    if (b.kind === 'major') item.appendChild(el('span', 'sky-bite-tag', 'Strong'));
    const when = b.current ? ', happening now' : (b.past ? ', already over' : '');
    item.setAttribute('aria-label',
      `${b.kind === 'major' ? 'Strong bite' : 'Bite'} ${hhmm(b.start)} to ${hhmm(b.end)}, ${b.reason.toLowerCase()}${when}`);
    list.appendChild(item);
  }
  return list;
}

// Today's block for the score card and the place panel.
export function renderSky(sky) {
  const box = el('div', 'sky');
  box.appendChild(el('h3', 'tide-times-title', 'Sun and moon'));
  box.appendChild(el('p', 'sky-sun', `☀ ${sunLine(sky)}`));
  box.appendChild(el('p', 'sky-moon', `☾ ${moonLine(sky)}`));
  if (sky.moon.strong) {
    box.appendChild(el('p', 'sky-strong', 'Near new or full moon. Fish often feed harder.'));
  }
  if (sky.bites.length) {
    box.appendChild(el('p', 'sky-bites-title', 'Bite times from the moon'));
    box.appendChild(biteList(sky));
  }
  return box;
}

// One row a day for the 7 days screen.
export function renderSkyWeek(target, skies, now = new Date()) {
  target.replaceChildren();
  for (const sky of skies) {
    const day = el('div', `sky-day${sky.moon.strong ? ' is-strong' : ''}`);
    day.appendChild(el('span', 'tide-day-name', dayLabel(sky.date, now)));
    day.appendChild(el('p', 'sky-sun', `☀ ${sunLine(sky)}`));
    day.appendChild(el('p', 'sky-moon', `☾ ${moonLine(sky)}`));
    if (sky.bites.length) day.appendChild(biteList(sky));
    target.appendChild(day);
  }
}

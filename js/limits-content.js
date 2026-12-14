// From the MLRA regulations (GN R1111), checked on the date below. Rules
// change, so the page always points anglers to DFFE as well.

export const LIMITS_CHECKED = '2026-12-14';
export const LIMITS_SOURCE = 'https://www.dffe.gov.za/';

// size: minimum total length in cm, null for none. bag: per person per day.
// closed: [[fromMonth, fromDay], [toMonth, toDay]], months 1-12, inclusive.
export const LIMITS = Object.freeze([
  { name: 'Shad', aka: 'Elf', size: 30, bag: 4, closed: [[10, 1], [11, 30]] },
  { name: 'Garrick', aka: 'Leervis', size: 70, bag: 2 },
  { name: 'Kob, shore and estuary', aka: 'Dusky kob, kabeljou', size: 60, bag: 1 },
  { name: 'Kob, from a boat in KZN', aka: 'Squaretail kob', size: 40, bag: 5 },
  { name: 'Spotted grunter', aka: 'Grunter', size: 40, bag: 5 },
  { name: 'Natal stumpnose', aka: 'Yellowfin bream', size: 25, bag: 5 },
  { name: 'Cape stumpnose', aka: 'Silver bream', size: 20, bag: 5 },
  { name: 'River bream', aka: 'Perch', size: 25, bag: 5 },
  { name: 'Blacktail', aka: 'Dassie', size: 20, bag: 5 },
  { name: 'Zebra', aka: 'Wildeperd', size: 30, bag: 5 },
  { name: 'Bronze bream', aka: 'Bluefish', size: 30, bag: 2 },
  { name: 'Stonebream', aka: '', size: null, bag: 5 },
  { name: 'White musselcracker', aka: 'Brusher', size: 60, bag: 2 },
  { name: 'Black musselcracker', aka: 'Poenskop', size: 50, bag: 1 },
  { name: 'White steenbras', aka: 'Pignose grunter', size: 60, bag: 1 },
  { name: 'Galjoen', aka: 'Black bream', size: 35, bag: 2, closed: [[10, 15], [2, 29]] },
  { name: 'Baardman', aka: 'Tasselfish, bellman', size: 40, bag: 5 },
  { name: 'Rock salmon', aka: 'Mangrove jack, river snapper', size: 40, bag: 5 },
  { name: 'Kingfish', aka: 'Giant, bigeye and other kingfish', size: null, bag: 5 },
  { name: 'Pompano', aka: 'Wave garrick', size: null, bag: 5 },
  { name: 'Springer', aka: 'Ladyfish', size: null, bag: 5 },
  { name: 'Natal knifejaw', aka: 'Cuckoo bass', size: null, bag: 5 },
  { name: 'King mackerel', aka: 'Couta', size: null, bag: 10 },
  { name: 'Queen mackerel', aka: '', size: null, bag: 10 },
  { name: 'Strepie', aka: 'Karanteen', size: 15, bag: 10 },
  { name: 'Ragged-tooth shark', aka: 'Raggie', size: null, bag: 1 },
]);

// No-take: these may not be kept at all.
export const PROTECTED = Object.freeze([
  'Brindle bass', 'Potato bass', 'Seventy-four', 'Natal wrasse', 'Red steenbras', 'Great white shark',
]);

export const GENERAL = Object.freeze([
  'You need a recreational fishing permit. Buy one online from DFFE.',
  'Most species also count toward an overall limit of 10 fish per person a day.',
  'Sizes are total length, from the tip of the snout to the end of the tail.',
  'No selling any fish caught on a recreational permit.',
]);

const md = (month, day) => month * 100 + day;

// Uses local calendar dates. A season like Galjoen's wraps over New Year.
export function isClosed(rule, date = new Date()) {
  if (!rule.closed) return false;
  const [[fm, fd], [tm, td]] = rule.closed;
  const today = md(date.getMonth() + 1, date.getDate());
  const from = md(fm, fd);
  const to = md(tm, td);
  return from <= to ? today >= from && today <= to : today >= from || today <= to;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function seasonText(rule) {
  if (!rule.closed) return '';
  const [[fm, fd], [tm, td]] = rule.closed;
  const end = tm === 2 && td === 29 ? 'end Feb' : `${td} ${MONTHS[tm - 1]}`;
  return `Closed ${fd} ${MONTHS[fm - 1]} to ${end}`;
}

export function matchesFish(rule, term) {
  const t = String(term ?? '').trim().toLowerCase();
  return !t || `${rule.name} ${rule.aka}`.toLowerCase().includes(t);
}

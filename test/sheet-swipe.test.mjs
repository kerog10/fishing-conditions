import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shouldClose, swipeToClose } from '../js/sheet-swipe.js';

function fakeSheet() {
  const listeners = {};
  return {
    scrollTop: 0,
    style: { transform: '', transition: '' },
    listeners,
    addEventListener(type, fn) { (listeners[type] ??= []).push(fn); },
    getBoundingClientRect: () => ({ top: 300 }),
    setPointerCapture() {},
    fire(type, event) {
      const e = { prevented: false, preventDefault() { this.prevented = true; }, ...event };
      for (const fn of listeners[type] ?? []) fn(e);
      return e;
    },
  };
}

const touch = (x, y) => ({ touches: [{ clientX: x, clientY: y }] });

function setup() {
  let t = 0;
  let closed = 0;
  const sheet = fakeSheet();
  swipeToClose(sheet, () => { closed += 1; }, { now: () => t });
  return { sheet, tick: (ms) => { t += ms; }, closed: () => closed };
}

test('a long pull or a quick flick closes, a small nudge does not', () => {
  assert.equal(shouldClose(120, 800), true);
  assert.equal(shouldClose(40, 50), true);
  assert.equal(shouldClose(40, 400), false);
  assert.equal(shouldClose(10, 5), false);
});

test('swiping down from the top closes the sheet', () => {
  const { sheet, tick, closed } = setup();
  sheet.fire('touchstart', touch(100, 400));
  tick(100);
  const move = sheet.fire('touchmove', touch(102, 520));
  assert.equal(move.prevented, true, 'the page does not scroll as well');
  assert.equal(sheet.style.transform, 'translateY(120px)');
  tick(200);
  sheet.fire('touchend', {});
  assert.equal(closed(), 1);
  assert.equal(sheet.style.transform, '');
});

test('a short slow pull snaps back', () => {
  const { sheet, tick, closed } = setup();
  sheet.fire('touchstart', touch(100, 400));
  tick(600);
  sheet.fire('touchmove', touch(100, 440));
  sheet.fire('touchend', {});
  assert.equal(closed(), 0);
  assert.equal(sheet.style.transform, '');
});

test('a scrolled sheet scrolls instead of closing', () => {
  const { sheet, closed } = setup();
  sheet.scrollTop = 200;
  sheet.fire('touchstart', touch(100, 400));
  const move = sheet.fire('touchmove', touch(100, 600));
  sheet.fire('touchend', {});
  assert.equal(move.prevented, false);
  assert.equal(closed(), 0);
});

test('swiping up or sideways is left alone', () => {
  const { sheet, closed } = setup();
  sheet.fire('touchstart', touch(100, 400));
  assert.equal(sheet.fire('touchmove', touch(100, 300)).prevented, false);
  sheet.fire('touchmove', touch(100, 600));
  sheet.fire('touchend', {});
  sheet.fire('touchstart', touch(100, 400));
  sheet.fire('touchmove', touch(220, 420));
  sheet.fire('touchend', {});
  assert.equal(closed(), 0);
});

test('a mouse can drag the grab bar down, but not the body', () => {
  const { sheet, closed } = setup();
  const mouse = (y) => ({ pointerType: 'mouse', button: 0, clientX: 50, clientY: y, pointerId: 1 });
  sheet.fire('pointerdown', mouse(450));
  sheet.fire('pointermove', mouse(600));
  sheet.fire('pointerup', mouse(600));
  assert.equal(closed(), 0, 'started well below the bar');
  sheet.fire('pointerdown', mouse(310));
  sheet.fire('pointermove', mouse(450));
  sheet.fire('pointerup', mouse(450));
  assert.equal(closed(), 1);
});

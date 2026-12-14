// Drags start only with the sheet scrolled to the top, so its content
// still scrolls normally.

const CLOSE_PX = 90;
const FLICK_PX = 30;
const FLICK_SPEED = 0.5; // px per ms
const HANDLE_PX = 36;

// A long pull, or a short quick flick, closes. Anything else snaps back.
export function shouldClose(dy, ms) {
  if (dy >= CLOSE_PX) return true;
  return dy >= FLICK_PX && ms > 0 && dy / ms >= FLICK_SPEED;
}

export function swipeToClose(sheet, onClose, { now = () => Date.now() } = {}) {
  let drag = null;

  const move = (dy) => {
    sheet.style.transition = 'none';
    sheet.style.transform = `translateY(${Math.max(0, dy)}px)`;
  };
  const settle = (close) => {
    sheet.style.transition = '';
    sheet.style.transform = '';
    if (close) onClose();
  };
  const begin = (x, y) => {
    if (sheet.scrollTop > 0) return;
    drag = { x, y, t: now(), dy: 0, down: null };
  };
  const track = (x, y) => {
    if (!drag) return false;
    const dx = x - drag.x;
    const dy = y - drag.y;
    // Decide once: a sideways or upward start is not a swipe to close.
    if (drag.down === null) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return false;
      drag.down = dy > 0 && Math.abs(dy) > Math.abs(dx);
      if (!drag.down) { drag = null; return false; }
    }
    drag.dy = dy;
    move(dy);
    return true;
  };
  const end = () => {
    if (!drag) return;
    const close = drag.down === true && shouldClose(drag.dy, now() - drag.t);
    drag = null;
    settle(close);
  };

  sheet.addEventListener('touchstart', (e) => {
    if (e.touches.length === 1) begin(e.touches[0].clientX, e.touches[0].clientY);
  }, { passive: true });
  sheet.addEventListener('touchmove', (e) => {
    if (track(e.touches[0].clientX, e.touches[0].clientY)) e.preventDefault();
  }, { passive: false });
  sheet.addEventListener('touchend', end);
  sheet.addEventListener('touchcancel', () => { drag = null; settle(false); });

  // With a mouse, drag by the grab bar at the top.
  sheet.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    if (e.clientY - sheet.getBoundingClientRect().top > HANDLE_PX) return;
    begin(e.clientX, e.clientY);
    if (drag) sheet.setPointerCapture?.(e.pointerId);
  });
  sheet.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') track(e.clientX, e.clientY);
  });
  sheet.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'mouse') end();
  });
}

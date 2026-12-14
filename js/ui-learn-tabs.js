// Splits Learn into small pages, one per topic, picked from a row of buttons.

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

// pages: [{ key, label, render(box) }]. Each page is drawn once, up front,
// so the filter boxes keep what was typed when you switch away and back.
export function renderLearnTabs(target, pages, { initial, onChange = () => {} } = {}) {
  target.replaceChildren();
  const bar = el('div', 'learn-tabs');
  bar.setAttribute('role', 'tablist');
  bar.setAttribute('aria-label', 'Learn topics');
  target.appendChild(bar);

  const items = pages.map((page) => {
    const button = el('button', 'learn-tab', page.label);
    button.type = 'button';
    button.id = `learn-tab-${page.key}`;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-controls', `learn-page-${page.key}`);
    const box = el('section', `learn-page learn-page-${page.key}`);
    box.id = `learn-page-${page.key}`;
    box.setAttribute('role', 'tabpanel');
    box.setAttribute('aria-labelledby', button.id);
    page.render(box);
    bar.appendChild(button);
    target.appendChild(box);
    return { page, button, box };
  });

  let current = null;
  function select(key, { focus = false } = {}) {
    const chosen = items.find((i) => i.page.key === key) ?? items[0];
    for (const item of items) {
      const on = item === chosen;
      item.button.setAttribute('aria-selected', String(on));
      item.button.tabIndex = on ? 0 : -1;
      item.box.hidden = !on;
    }
    if (focus) chosen.button.focus();
    if (current !== chosen.page.key) {
      current = chosen.page.key;
      onChange(current);
    }
  }

  items.forEach((item, i) => {
    item.button.addEventListener('click', () => select(item.page.key));
    item.button.addEventListener('keydown', (event) => {
      const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
      if (!step) return;
      event.preventDefault();
      const next = items[(i + step + items.length) % items.length];
      select(next.page.key, { focus: true });
    });
  });

  select(initial);
  return { select, current: () => current };
}

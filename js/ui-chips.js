const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

// The saved-spot switcher above the 7-day table.
export function renderSpotChips(target, spots, activeId, { onSelect, onRemove }) {
  target.replaceChildren();

  for (const spot of spots) {
    const chip = el('span', `chip${spot.id === activeId ? ' chip-active' : ''}`);

    const pick = el('button', 'chip-name', spot.name);
    pick.type = 'button';
    pick.addEventListener('click', () => onSelect(spot.id));
    chip.appendChild(pick);

    const drop = el('button', 'chip-remove', '×');
    drop.type = 'button';
    drop.title = `Remove ${spot.name}`;
    drop.setAttribute('aria-label', `Remove ${spot.name}`);
    drop.addEventListener('click', () => onRemove(spot.id));
    chip.appendChild(drop);

    target.appendChild(chip);
  }
}

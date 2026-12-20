// The hangar: all 8 aircraft in one grid, the selected hero large in 3D
// on the tarmac, stat bars, role tags, locked costs, pilot rank and medals.

import { AIRCRAFT } from './config.js';

function el(tag, className, parent, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  if (parent) parent.appendChild(node);
  return node;
}

function statBar(parent, label, value) {
  const row = el('div', 'stat-row', parent);
  el('span', 'stat-label', row, label);
  const track = el('div', 'stat-track', row);
  const fill = el('div', 'stat-fill', track);
  fill.style.width = `${Math.round(value * 100)}%`;
  el('span', 'stat-value', row, String(Math.round(value * 100)));
}

export function renderHangar(root, progress, selectedId, onSelect) {
  root.innerHTML = '';
  const panel = el('div', 'hangar-panel', root);
  const header = el('div', 'screen-header', panel);
  el('div', 'screen-title', header, 'HANGAR — 8 AIRCRAFT');
  el('div', 'screen-sub', header,
    `PILOT RANK ${progress.rank} · ★ ${progress.credits.toLocaleString('en-US')} CREDITS · MEDALS ${progress.medals} · SORTIES ${progress.sorties}`);

  const grid = el('div', 'hangar-grid', panel);
  for (const spec of AIRCRAFT) {
    const owned = progress.owned.includes(spec.id);
    const card = el('button', `aircraft-card${spec.id === selectedId ? ' selected' : ''}${owned ? '' : ' locked'}`, grid);
    const swatch = el('span', 'aircraft-swatch', card);
    swatch.style.background = `linear-gradient(135deg, #${spec.body.toString(16).padStart(6, '0')} 55%, #${spec.accent.toString(16).padStart(6, '0')} 56%)`;
    const text = el('span', 'aircraft-card-text', card);
    el('span', 'aircraft-name', text, spec.name);
    el('span', 'aircraft-role', text, `${spec.role} · ${spec.kind.toUpperCase()}`);
    el('span', 'aircraft-cost', card, owned ? (spec.id === selectedId ? '● SELECTED' : 'OWNED') : `🔒 ${spec.cost.toLocaleString('en-US')}`);
    card.addEventListener('click', () => onSelect(spec.id));
  }

  const spec = AIRCRAFT.find((entry) => entry.id === selectedId) || AIRCRAFT[0];
  const detail = el('div', 'hangar-detail', panel);
  el('div', 'hangar-hero-name', detail, `${spec.name} — ${spec.role}`);
  const stats = el('div', 'hangar-stats', detail);
  statBar(stats, 'SPEED', spec.speed);
  statBar(stats, 'AGILITY', spec.agility);
  statBar(stats, 'CARGO', spec.cargo);
  statBar(stats, 'RANGE', spec.range);
  el('div', 'screen-foot', detail,
    progress.owned.includes(spec.id)
      ? 'ENTER — FLY SELECTED MISSION · M — CAMPAIGN MAP · CLICK A CARD TO CHANGE AIRCRAFT'
      : `LOCKED — EARN ${spec.cost.toLocaleString('en-US')} CREDITS FROM SORTIES TO UNLOCK · M — CAMPAIGN MAP`);
  return panel;
}

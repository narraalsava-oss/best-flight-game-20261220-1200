// Instruments that look flown: compass tape, speed and altitude tapes,
// pitch ladder, radar, fuel/hull/cargo gauges, objective and warnings.

import { headingDegrees, altitudeFeet, speedKnots, nextObjective } from './flight-model.js';
import { objectiveText } from './missions.js';
import { ISLANDS } from './config.js';
import { compassName } from './world.js';

function el(tag, className, parent, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  if (parent) parent.appendChild(node);
  return node;
}

export function buildHud(root) {
  const hud = el('div', 'hud', root);
  const title = el('div', 'hud-title', hud);
  title.innerHTML = '<div class="hud-title-name">SKYLANE</div><div class="hud-title-sub">AURORA ARCHIPELAGO</div>';

  const compass = el('div', 'compass', hud);
  const compassTape = el('div', 'compass-tape', compass);
  for (let deg = -180; deg <= 540; deg += 15) {
    const tick = el('span', 'compass-tick', compassTape);
    tick.style.left = `${(deg + 180) * 2.2}px`;
    tick.textContent = deg % 45 === 0 ? compassName(deg) : '·';
  }
  el('div', 'compass-marker', compass);
  const compassReadout = el('div', 'compass-readout', compass, 'HDG 000° N');

  const objective = el('div', 'objective', hud);
  const warning = el('div', 'warning', hud);
  const message = el('div', 'message', hud);

  const speedTape = buildTape(hud, 'tape tape-left', 'SPD', 'KT');
  const altTape = buildTape(hud, 'tape tape-right', 'ALT', 'FT');

  const ladder = el('div', 'pitch-ladder', hud);
  ladder.innerHTML = `
    <div class="ladder-line" style="top:18%"></div>
    <div class="ladder-line short" style="top:34%"></div>
    <div class="reticle"><span></span></div>
    <div class="ladder-line short" style="top:66%"></div>
    <div class="ladder-line" style="top:82%"></div>`;

  const gauges = el('div', 'gauges', hud);
  const fuel = buildGauge(gauges, 'FUEL');
  const hull = buildGauge(gauges, 'HULL');
  const throttle = buildGauge(gauges, 'THR');
  const cargoLine = el('div', 'cargo-line', gauges, 'CARGO ▣▣▣');

  const radarWrap = el('div', 'radar-wrap', hud);
  el('div', 'radar-label', radarWrap, 'RADAR · 6 ISLANDS');
  const radar = el('canvas', 'radar', radarWrap);
  radar.width = 196; radar.height = 150;

  const marker = el('div', 'objective-marker', hud, '◎ 0.0 KM');
  const strip = el('div', 'flight-strip', hud);
  const stripAlt = el('span', '', strip, 'ALT 0 FT');
  const stripSpd = el('span', '', strip, 'SPD 0 KT');
  const stripHdg = el('span', '', strip, 'HDG 000°');
  const stripVs = el('span', '', strip, 'V/S +0');
  const stripG = el('span', '', strip, 'G 1.0');

  return {
    hud, title, compassTape, compassReadout, objective, warning, message,
    speedTape, altTape, ladder, fuel, hull, throttle, cargoLine,
    radar, marker, strip, stripAlt, stripSpd, stripHdg, stripVs, stripG, gauges, radarWrap,
  };
}

function buildTape(parent, className, label, unit) {
  const tape = el('div', className, parent);
  el('div', 'tape-label', tape, `${label} ${unit}`);
  const window_ = el('div', 'tape-window', tape);
  const strip = el('div', 'tape-strip', window_);
  const readout = el('div', 'tape-readout', tape, '0');
  return { tape, strip, readout, label };
}

function fillTape(tape, value, step, format) {
  const base = Math.round(value / step) * step;
  let html = '';
  for (let i = 3; i >= -3; i--) {
    html += `<div class="tape-num${i === 0 ? ' current' : ''}">${format(Math.max(0, base + i * step))}</div>`;
  }
  tape.strip.innerHTML = html;
  tape.readout.textContent = format(Math.round(value));
}

function buildGauge(parent, label) {
  const row = el('div', 'gauge-row', parent);
  el('span', 'gauge-label', row, label);
  const track = el('div', 'gauge-track', row);
  const fill = el('div', 'gauge-fill', track);
  const value = el('span', 'gauge-value', row, '100');
  return { fill, value };
}

function setGauge(gauge, percent, dangerBelow) {
  const clamped = Math.max(0, Math.min(100, percent));
  gauge.fill.style.width = `${clamped}%`;
  gauge.fill.classList.toggle('danger', clamped < dangerBelow);
  gauge.fill.classList.toggle('amber', clamped >= dangerBelow && clamped < dangerBelow * 2.2);
  gauge.value.textContent = String(Math.round(clamped));
}

export function updateHud(refs, state, camera, compact) {
  const heading = headingDegrees(state);
  const alt = altitudeFeet(state);
  const spd = speedKnots(state);
  refs.hud.classList.toggle('compact', !!compact);
  refs.compassTape.style.transform = `translateX(${170 - (heading + 180) * 2.2}px)`;
  refs.compassReadout.textContent = `HDG ${String(Math.round(heading)).padStart(3, '0')}° ${compassName(heading)}`;
  refs.objective.textContent = objectiveText(state);
  refs.warning.textContent = state.warning ? `⚠ ${state.warning}` : '';
  refs.warning.style.display = state.warning ? 'block' : 'none';
  refs.message.textContent = state.message || '';
  fillTape(refs.speedTape, spd, 20, (v) => String(v));
  fillTape(refs.altTape, alt, 200, (v) => String(v));
  refs.ladder.style.transform = `translate(-50%, calc(-50% + ${state.pitch * 120}px)) rotate(${-state.roll * 0.55}rad)`;
  setGauge(refs.fuel, state.fuel, 18);
  setGauge(refs.hull, state.hull, 35);
  setGauge(refs.throttle, state.throttle * 100, -1);
  refs.cargoLine.textContent = state.mission.cargo > 0
    ? `CARGO ${'▣'.repeat(state.cargo)}${'▢'.repeat(Math.max(0, state.mission.cargo - state.cargoDelivered - state.cargo))}  DELIVERED ${state.cargoDelivered}/${state.mission.cargo}`
    : `GEAR ${state.gearDown ? 'DOWN ▽▽▽' : 'UP'} · FLAPS ${state.flaps ? 'DOWN' : 'UP'}`;
  refs.stripAlt.textContent = `ALT ${alt.toLocaleString('en-US')} FT`;
  refs.stripSpd.textContent = `SPD ${spd} KT`;
  refs.stripHdg.textContent = `HDG ${String(Math.round(heading)).padStart(3, '0')}° ${compassName(heading)}`;
  refs.stripVs.textContent = `V/S ${state.verticalSpeed >= 0 ? '+' : ''}${Math.round(state.verticalSpeed * 3.2)}`;
  refs.stripG.textContent = `G ${state.gForce.toFixed(1)}`;
  drawRadar(refs.radar, state);
  placeMarker(refs, state, camera);
}

function drawRadar(canvas, state) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(6,32,44,0.88)';
  ctx.fillRect(0, 0, w, h);
  const scale = 0.021;
  const cx = w / 2, cy = h / 2;
  ctx.strokeStyle = 'rgba(110,220,190,0.35)';
  for (const r of [26, 52, 72]) {
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  }
  const shortNames = {
    prime: 'PRIME', ember: 'EMBER', vesper: 'VESPER',
    lantern: 'LANTERN', coral: 'CORAL', stormrest: 'STORM',
  };
  ISLANDS.forEach((island, index) => {
    const x = cx + (island.x - state.pos.x) * scale;
    const y = cy + (island.z - state.pos.z) * scale;
    if (x < -30 || x > w + 30 || y < -30 || y > h + 30) return;
    ctx.fillStyle = '#3f9a5e';
    ctx.beginPath();
    ctx.ellipse(x, y, island.radius * scale * 0.72, island.radius * scale * 0.58, 0.4, 0, Math.PI * 2);
    ctx.fill();
    // Labels clamped inside the scope and staggered so neighbours
    // never print over each other.
    let labelX = Math.max(30, Math.min(w - 30, x));
    const labelY = Math.max(12, Math.min(h - 6, y + (index % 2 === 0 ? -4 : 11)));
    if (Math.abs(labelX - cx) < 34 && Math.abs(labelY - cy) < 18) labelX = Math.min(w - 30, cx + 42);
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(4,24,34,0.9)';
    ctx.strokeText(shortNames[island.id] || island.name.toUpperCase(), labelX, labelY);
    ctx.fillStyle = '#dff5e8';
    ctx.fillText(shortNames[island.id] || island.name.toUpperCase(), labelX, labelY);
  });
  const target = nextObjective(state);
  if (target) {
    const x = Math.max(8, Math.min(w - 8, cx + (target.x - state.pos.x) * scale));
    const y = Math.max(8, Math.min(h - 8, cy + (target.z - state.pos.z) * scale));
    ctx.strokeStyle = '#ffc93c'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.stroke();
  }
  // Own ship: a lit triangle pointing along heading.
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(state.heading);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -10); ctx.lineTo(6, 8); ctx.lineTo(0, 4); ctx.lineTo(-6, 8);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function placeMarker(refs, state, camera) {
  const target = nextObjective(state);
  if (!target || !camera) { refs.marker.style.display = 'none'; return; }
  const THREE = window.THREE;
  const vector = new THREE.Vector3(target.x, target.y, target.z).project(camera);
  const distKm = Math.hypot(target.x - state.pos.x, target.z - state.pos.z) / 1000;
  if (vector.z > 1 || vector.x < -1.15 || vector.x > 1.15 || vector.y < -1.15 || vector.y > 1.15) {
    refs.marker.style.display = 'none';
    return;
  }
  const x = (vector.x * 0.5 + 0.5) * window.innerWidth;
  // Pill floats above the ring's top edge so it never blocks the gate.
  const topVector = new THREE.Vector3(target.x, target.y + (target.radius || 40), target.z).project(camera);
  const y = (-topVector.y * 0.5 + 0.5) * window.innerHeight - 16;
  refs.marker.style.display = 'block';
  refs.marker.style.left = `${x}px`;
  refs.marker.style.top = `${y}px`;
  refs.marker.textContent = `◎ ${target.label} ${distKm.toFixed(1)} KM`;
}

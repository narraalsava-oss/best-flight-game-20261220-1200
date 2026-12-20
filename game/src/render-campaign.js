// The campaign map: 12 missions over 6 named islands, routes, goal icons,
// weather legend, and a selected-mission panel that agrees with the map.

import { ISLANDS, WEATHERS } from './config.js';
import { MISSIONS, MISSION_TYPES, missionById } from './missions.js';
import { islandById } from './world.js';
import { makeRandom } from './random.js';

function mapPoint(x, z, width, height) {
  // World ±3400 maps into the left 880px of the 1280 frame.
  return {
    x: 70 + (x + 3400) / 6800 * (width - 140),
    y: 92 + (z + 3400) / 6800 * (height - 235),
  };
}

function drawIsland(ctx, island, width, height) {
  const centre = mapPoint(island.x, island.z, width, height);
  const radius = island.radius / 6800 * (width - 140) * 0.8;
  const random = makeRandom(island.radius * 7 + 13);
  ctx.beginPath();
  for (let i = 0; i <= 26; i++) {
    const angle = (i / 26) * Math.PI * 2;
    const wobble = 0.78 + random() * 0.34;
    const x = centre.x + Math.cos(angle) * radius * wobble;
    const y = centre.y + Math.sin(angle) * radius * wobble * 0.82;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#e8d29a';
  ctx.fill();
  ctx.save();
  ctx.clip();
  ctx.fillStyle = island.kind === 'snow' ? '#dfe9ef' : island.kind === 'atoll' ? '#7fc98a' : '#3f9a5e';
  ctx.beginPath();
  ctx.ellipse(centre.x, centre.y, radius * 0.8, radius * 0.64, 0.3, 0, Math.PI * 2);
  ctx.fill();
  if (island.kind === 'snow' || island.kind === 'volcano') {
    ctx.fillStyle = island.kind === 'snow' ? '#ffffff' : '#5a3a30';
    ctx.beginPath();
    ctx.moveTo(centre.x - radius * 0.34, centre.y + radius * 0.3);
    ctx.lineTo(centre.x, centre.y - radius * 0.52);
    ctx.lineTo(centre.x + radius * 0.34, centre.y + radius * 0.3);
    ctx.closePath(); ctx.fill();
  }
  if (island.runway) {
    ctx.save();
    ctx.translate(centre.x, centre.y + radius * 0.34);
    ctx.rotate(-island.runwayHeading);
    ctx.fillStyle = '#33383f';
    ctx.fillRect(-radius * 0.52, -4, radius * 1.04, 8);
    ctx.fillStyle = '#ffffff';
    for (let i = -4; i <= 4; i++) ctx.fillRect(i * radius * 0.11 - 3, -1, 6, 2);
    ctx.restore();
  }
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 17px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 5;
  ctx.fillText(island.name.toUpperCase(), centre.x, centre.y + radius * 0.82 + 20);
  ctx.shadowBlur = 0;
  return centre;
}

export function renderCampaign(canvas, progress, selectedMissionId) {
  const ctx = canvas.getContext('2d');
  const width = canvas.width, height = canvas.height;
  const mapWidth = 880;
  const sea = ctx.createLinearGradient(0, 0, 0, height);
  sea.addColorStop(0, '#155e75');
  sea.addColorStop(0.6, '#0f4a63');
  sea.addColorStop(1, '#0a3550');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, width, height);
  // Chart grid + compass rose.
  ctx.strokeStyle = 'rgba(255,255,255,0.09)';
  ctx.lineWidth = 1;
  for (let x = 40; x < mapWidth; x += 80) { ctx.beginPath(); ctx.moveTo(x, 70); ctx.lineTo(x, height - 30); ctx.stroke(); }
  for (let y = 90; y < height - 30; y += 80) { ctx.beginPath(); ctx.moveTo(30, y); ctx.lineTo(mapWidth - 10, y); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '800 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('N ↑', mapWidth - 52, 112);

  const centres = {};
  for (const island of ISLANDS) centres[island.id] = drawIsland(ctx, island, mapWidth, height);

  // Routes and mission nodes, numbered 1-12 with goal icons.
  for (const mission of MISSIONS) {
    const from = centres[mission.from], to = centres[mission.to];
    const bend = (mission.id % 3 - 1) * 46;
    const midX = (from.x + to.x) / 2 + bend, midY = (from.y + to.y) / 2 - 30 - (mission.id % 4) * 12;
    ctx.strokeStyle = mission.id === selectedMissionId ? '#ffc93c' : 'rgba(255,240,200,0.5)';
    ctx.lineWidth = mission.id === selectedMissionId ? 3.4 : 1.8;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.quadraticCurveTo(midX, midY, to.x, to.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const t = 0.3 + (mission.id % 5) * 0.1;
    const nodeX = (1 - t) * (1 - t) * from.x + 2 * (1 - t) * t * midX + t * t * to.x;
    const nodeY = (1 - t) * (1 - t) * from.y + 2 * (1 - t) * t * midY + t * t * to.y;
    const done = progress.completed.includes(mission.id);
    ctx.beginPath();
    ctx.arc(nodeX, nodeY, mission.id === selectedMissionId ? 21 : 16, 0, Math.PI * 2);
    ctx.fillStyle = mission.id === selectedMissionId ? '#ffc93c' : done ? '#2ee66b' : '#123a5e';
    ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = mission.id === selectedMissionId ? '#22262e' : '#ffffff';
    ctx.font = '900 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(mission.id), nodeX, nodeY + 1);
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(MISSION_TYPES[mission.type].icon, nodeX, nodeY + 15);
    mission._node = { x: nodeX, y: nodeY };
  }

  // Header counts — the whole campaign in one line.
  ctx.fillStyle = 'rgba(7,24,38,0.92)';
  ctx.fillRect(0, 0, width, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SKYLANE — CAMPAIGN', 28, 42);
  ctx.font = '800 19px system-ui, sans-serif';
  ctx.fillStyle = '#ffd98a';
  ctx.textAlign = 'right';
  ctx.fillText('12 MISSIONS · 6 ISLANDS · 4 WEATHERS · 8 AIRCRAFT', width - 28, 42);

  // Weather legend on the map itself.
  ctx.fillStyle = 'rgba(7,24,38,0.88)';
  roundRect(ctx, 28, height - 118, 430, 92, 12); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('WEATHER', 46, height - 92);
  WEATHERS.forEach((weather, index) => {
    const x = 46 + (index % 2) * 212, y = height - 64 + Math.floor(index / 2) * 28;
    ctx.font = '700 16px system-ui, sans-serif';
    ctx.fillStyle = '#ffd98a';
    ctx.fillText(`${weather.icon} ${weather.name}`, x, y);
  });

  // Selected mission panel — same names, numbers and weather as the map.
  const mission = missionById(selectedMissionId);
  const weather = WEATHERS.find((entry) => entry.id === mission.weather);
  const panelX = 904;
  ctx.fillStyle = 'rgba(7,24,38,0.94)';
  roundRect(ctx, panelX, 84, width - panelX - 24, height - 116, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(255,201,60,0.65)'; ctx.lineWidth = 2;
  roundRect(ctx, panelX, 84, width - panelX - 24, height - 116, 16); ctx.stroke();
  let y = 132;
  const line = (text, font, color, gap = 30) => {
    ctx.font = font; ctx.fillStyle = color; ctx.textAlign = 'left';
    const lines = wrapText(ctx, text, panelX + 26, y, width - panelX - 76, gap - 5);
    y += gap * lines;
  };
  line(`MISSION ${mission.id} / 12`, '800 16px system-ui, sans-serif', '#ffd98a', 28);
  line(mission.name, '900 30px system-ui, sans-serif', '#ffffff', 38);
  line(`${MISSION_TYPES[mission.type].icon} ${MISSION_TYPES[mission.type].label}`, '800 19px system-ui, sans-serif', '#9fd8ef', 32);
  line(`${islandById(mission.from).name} → ${islandById(mission.to).name}`, '700 18px system-ui, sans-serif', '#ffffff', 30);
  line(`${weather.icon} Weather: ${weather.name}`, '700 18px system-ui, sans-serif', '#ffd98a', 30);
  const goals = [];
  if (mission.rings) goals.push(`${mission.rings} golden rings`);
  if (mission.cargo) goals.push(`${mission.cargo} cargo crates`);
  goals.push('land on the runway');
  line(`Goal: ${goals.join(' · ')}`, '600 17px system-ui, sans-serif', '#dff5e8', 28);
  line(mission.brief, '500 17px system-ui, sans-serif', '#c9d8e2', 26);
  y += 8;
  line(`Reward ★ ${mission.reward.toLocaleString('en-US')} · Par ${mission.par}s`, '800 18px system-ui, sans-serif', '#ffd98a', 32);
  line(`Pilot rank ${progress.rank} · ★ ${progress.credits.toLocaleString('en-US')} · Medals ${progress.medals}`, '700 16px system-ui, sans-serif', '#ffffff', 30);
  line(`Completed ${progress.completed.length} / 12 missions`, '700 16px system-ui, sans-serif', '#9fd8ef', 34);
  ctx.fillStyle = '#ffc93c';
  roundRect(ctx, panelX + 26, height - 128, width - panelX - 76, 52, 12); ctx.fill();
  ctx.fillStyle = '#22262e';
  ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('▶  FLY MISSION — ENTER', panelX + (width - panelX) / 2 - 12, height - 94);
  ctx.fillStyle = '#c9d8e2';
  ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('Click a numbered node · H hangar', panelX + (width - panelX) / 2 - 12, height - 52);
  return mission;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let lineText = '', cursorY = y, lines = 1;
  for (const word of words) {
    const test = lineText ? `${lineText} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && lineText) {
      ctx.fillText(lineText, x, cursorY);
      lineText = word; cursorY += lineHeight; lines++;
    } else lineText = test;
  }
  if (lineText) ctx.fillText(lineText, x, cursorY);
  return lines;
}

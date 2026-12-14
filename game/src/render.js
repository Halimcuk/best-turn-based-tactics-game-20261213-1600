// KAHAYAN FERRY LEDGER — canvas renderer: river board, distinct crew and
// pirate silhouettes, move/range highlights, turn order bar, flood gauge,
// unit panel, combat preview, event log, title / upgrade / end screens.
import { GRID_W, GRID_H, CREW_CLASSES, HAZARDS, UPGRADES, MAPS, TERRAIN } from './data.js';
import { activeUnit, reachable, isFlooded, floodsNext, hasCover, key, dist, effectiveElev } from './engine.js';

export const W = 1280;
export const H = 720;
export const BOARD = { x: 16, y: 116, tw: 66, th: 58 };
export const PANEL_X = 824;
export const END_BTN = { x: 1052, y: 452, w: 196, h: 52 };
export const ABILITY_BTN = { x: 840, y: 452, w: 196, h: 52 };
export const START_BTN = { x: 440, y: 560, w: 400, h: 64 };
export const RETRY_BTN = { x: 440, y: 520, w: 400, h: 64 };

export function upgradeCardRect(i) {
  return { x: 90 + i * 380, y: 210, w: 340, h: 190 };
}

export function tileFromPoint(px, py) {
  const x = Math.floor((px - BOARD.x) / BOARD.tw);
  const y = Math.floor((py - BOARD.y) / BOARD.th);
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return null;
  return { x, y };
}

export function tileCenter(x, y) {
  return { cx: BOARD.x + x * BOARD.tw + BOARD.tw / 2, cy: BOARD.y + y * BOARD.th + BOARD.th / 2 };
}

const hash = (x, y, n) => {
  let h = (x * 374761393 + y * 668265263 + n * 974634211) >>> 0;
  h = (h ^ (h >> 13)) >>> 0;
  return (h % 1000) / 1000;
};

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(ctx, str, x, y, size, color, align = 'left', weight = '700') {
  ctx.font = weight + ' ' + size + 'px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrapText(ctx, str, x, y, maxW, size, color, lineH = 19, weight = '600') {
  ctx.font = weight + ' ' + size + 'px "Segoe UI", system-ui, sans-serif';
  const words = str.split(' ');
  let line = '';
  let yy = y;
  for (const word of words) {
    const test = line ? line + ' ' + word : word;
    if (ctx.measureText(test).width > maxW && line) {
      text(ctx, line, x, yy, size, color, 'left', weight);
      line = word;
      yy += lineH;
    } else line = test;
  }
  if (line) text(ctx, line, x, yy, size, color, 'left', weight);
  return yy + lineH;
}

const TILE_COLORS = {
  '~': ['#146b7d', '#0f5a6b'], '=': ['#8a5a2b', '#7a4e24'], d: ['#a4713b', '#96652f'],
  m: ['#b9834a', '#a8743c'], s: ['#4d7c4f', '#426e45'], '.': ['#c9b078', '#bda468'],
  C: ['#a4713b', '#96652f'], P: ['#a4713b', '#96652f'], T: ['#5d8a52', '#4f7a46'],
};

function drawTile(ctx, state, tile, time) {
  const x = BOARD.x + tile.x * BOARD.tw;
  const y = BOARD.y + tile.y * BOARD.th;
  const [c1, c2] = TILE_COLORS[tile.ch];
  ctx.fillStyle = (tile.x + tile.y) % 2 ? c1 : c2;
  ctx.fillRect(x, y, BOARD.tw, BOARD.th);
  // Slight top-down tilt: lit top edge, shaded bottom edge.
  ctx.fillStyle = 'rgba(255,255,255,0.13)';
  ctx.fillRect(x, y, BOARD.tw, 4);
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.fillRect(x, y + BOARD.th - 5, BOARD.tw, 5);
  ctx.strokeStyle = 'rgba(20,40,35,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, BOARD.tw - 1, BOARD.th - 1);

  if (tile.ch === '~' || tile.ch === 's') {
    ctx.strokeStyle = tile.ch === '~' ? 'rgba(190,240,255,0.55)' : 'rgba(220,255,210,0.3)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) {
      const wy = y + 16 + i * 24 + Math.sin(time / 700 + tile.x + tile.y) * 2;
      ctx.beginPath();
      ctx.moveTo(x + 8, wy);
      ctx.quadraticCurveTo(x + 22, wy - 5, x + 36, wy);
      ctx.quadraticCurveTo(x + 48, wy + 5, x + 58, wy);
      ctx.stroke();
    }
  }
  if (tile.ch === 'd' || tile.ch === '=' || tile.ch === 'm' || tile.ch === 'C' || tile.ch === 'P') {
    ctx.strokeStyle = 'rgba(60,35,10,0.45)';
    ctx.lineWidth = 1.5;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(x, y + i * (BOARD.th / 4));
      ctx.lineTo(x + BOARD.tw, y + i * (BOARD.th / 4));
      ctx.stroke();
    }
  }
  if (tile.ch === 'm') {
    // Floating-market canopy corner, striped cloth.
    const cols = ['#d64550', '#f2b134', '#3fa7d6', '#7bc950'];
    const col = cols[Math.floor(hash(tile.x, tile.y, 3) * 4)];
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(x + 2, y + 2); ctx.lineTo(x + 34, y + 2); ctx.lineTo(x + 2, y + 24);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath();
    ctx.moveTo(x + 12, y + 2); ctx.lineTo(x + 20, y + 2); ctx.lineTo(x + 2, y + 15); ctx.lineTo(x + 2, y + 9);
    ctx.closePath(); ctx.fill();
  }
  if (tile.ch === 's') {
    ctx.strokeStyle = '#2f5d33';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
      const rx = x + 10 + hash(tile.x, tile.y, i) * 46;
      ctx.beginPath();
      ctx.moveTo(rx, y + BOARD.th - 6);
      ctx.quadraticCurveTo(rx + 3, y + 26, rx + (hash(tile.y, tile.x, i) * 8 - 4), y + 12);
      ctx.stroke();
    }
  }
  if (tile.ch === '.') {
    ctx.fillStyle = 'rgba(90,120,50,0.5)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(x + 8 + hash(tile.x, tile.y, i + 9) * 50, y + 8 + hash(tile.y, tile.x, i + 4) * 42, 2.4, 0, 7);
      ctx.fill();
    }
  }
  if (tile.ch === 'C') drawCrate(ctx, x + 13, y + 9, 40, 40, '#c98d4b', '#7a4e24');
  if (tile.ch === 'P') {
    ctx.fillStyle = '#5e3d1a';
    ctx.fillRect(x + 27, y + 6, 12, 46);
    ctx.fillStyle = '#8a5a2b';
    ctx.beginPath(); ctx.ellipse(x + 33, y + 8, 10, 5, 0, 0, 7); ctx.fill();
    ctx.strokeStyle = '#d9c9a3'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.moveTo(x + 27, y + 20); ctx.lineTo(x + 39, y + 26); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + 27, y + 30); ctx.lineTo(x + 39, y + 36); ctx.stroke();
  }
  if (tile.ch === 'T') {
    ctx.fillStyle = '#5e3d1a';
    ctx.fillRect(x + 29, y + 30, 8, 24);
    for (const [ox, oy, r] of [[33, 22, 19], [20, 30, 13], [46, 30, 13]]) {
      ctx.fillStyle = '#2f6b35';
      ctx.beginPath(); ctx.arc(x + ox, y + oy, r, 0, 7); ctx.fill();
      ctx.fillStyle = 'rgba(140,220,130,0.35)';
      ctx.beginPath(); ctx.arc(x + ox - 5, y + oy - 6, r * 0.45, 0, 7); ctx.fill();
    }
  }
  if (tile.hazard) {
    ctx.fillStyle = 'rgba(30,20,10,0.72)';
    rr(ctx, x + BOARD.tw - 24, y + 3, 21, 19, 5); ctx.fill();
    text(ctx, tile.hazard.icon, x + BOARD.tw - 13.5, y + 13, 13, '#ffd166', 'center', '800');
  }
  if (isFlooded(state, tile) && tile.ch !== '~') {
    ctx.fillStyle = 'rgba(18,110,150,0.62)';
    ctx.fillRect(x, y, BOARD.tw, BOARD.th);
    ctx.strokeStyle = 'rgba(200,245,255,0.8)';
    ctx.lineWidth = 2;
    const wy = y + 18 + Math.sin(time / 600 + tile.x * 2) * 2;
    ctx.beginPath();
    ctx.moveTo(x + 6, wy);
    ctx.quadraticCurveTo(x + 22, wy - 6, x + 38, wy);
    ctx.quadraticCurveTo(x + 50, wy + 6, x + 60, wy);
    ctx.stroke();
    text(ctx, 'FLOODED', x + BOARD.tw / 2, y + BOARD.th - 10, 9, '#dff6ff', 'center', '800');
  } else if (floodsNext(state, tile)) {
    ctx.strokeStyle = '#ff9f1c';
    ctx.lineWidth = 3;
    ctx.setLineDash([7, 5]);
    ctx.strokeRect(x + 3, y + 3, BOARD.tw - 6, BOARD.th - 6);
    ctx.setLineDash([]);
    text(ctx, 'FLOODS R' + (effectiveElev(tile) * 2 + 1), x + BOARD.tw / 2, y + BOARD.th - 9, 9, '#7a3c00', 'center', '800');
  }
}

function drawCrate(ctx, x, y, w, h, fill, edge) {
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = edge;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x, y); ctx.lineTo(x + w, y + h);
  ctx.moveTo(x + w, y); ctx.lineTo(x, y + h);
  ctx.stroke();
}

function drawCargo(ctx, state, time) {
  for (const c of state.cargo) {
    if (c.state === 'saved' || c.state === 'lost') continue;
    let x = c.x, y = c.y;
    if (c.state === 'carried') {
      const carrier = state.units.find((u) => u.uid === c.carrierId);
      if (!carrier) continue;
      x = carrier.x; y = carrier.y;
    }
    const { cx, cy } = tileCenter(x, y);
    const bob = Math.sin(time / 500 + x) * 1.5;
    if (c.state === 'waiting') {
      ctx.strokeStyle = '#ffd166';
      ctx.lineWidth = 3;
      ctx.setLineDash([6, 4]);
      ctx.beginPath(); ctx.arc(cx, cy, 27, 0, 7); ctx.stroke();
      ctx.setLineDash([]);
      drawCrate(ctx, cx - 17, cy - 16 + bob, 34, 32, '#e8b64c', '#8a5a12');
      text(ctx, '★', cx, cy + bob, 18, '#7a3c00', 'center', '900');
      // Cargo HP pips.
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      rr(ctx, cx - 18, cy + 18, 36, 7, 3); ctx.fill();
      ctx.fillStyle = '#ffd166';
      rr(ctx, cx - 17, cy + 19, 34 * (c.hp / c.maxHp), 5, 2); ctx.fill();
      text(ctx, 'CARGO', cx, cy - 24 + bob, 9, '#5e3d00', 'center', '900');
    }
  }
}

function unitDrawPos(unit, time) {
  let { cx, cy } = tileCenter(unit.x, unit.y);
  if (unit.anim) {
    const t = Math.min(1, (time - unit.anim.born) / unit.anim.dur);
    if (unit.anim.lungeX !== undefined) {
      const target = tileCenter(unit.anim.lungeX, unit.anim.lungeY);
      const k = Math.sin(t * Math.PI) * 0.38;
      cx += (target.cx - cx) * k;
      cy += (target.cy - cy) * k;
    } else {
      const from = tileCenter(unit.anim.fromX, unit.anim.fromY);
      const e = 1 - (1 - t) * (1 - t);
      cx = from.cx + (cx - from.cx) * e;
      cy = from.cy + (cy - from.cy) * e - Math.sin(t * Math.PI) * 8;
    }
    if (t >= 1) unit.anim = null;
  }
  return { cx, cy };
}

function drawUnit(ctx, state, unit, time) {
  const { cx, cy } = unitDrawPos(unit, time);
  const active = activeUnit(state);
  const isActive = active && active.uid === unit.uid;
  const spec = unit.spec;
  // Shadow + side ring.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(cx, cy + 22, 19, 6, 0, 0, 7); ctx.fill();
  ctx.lineWidth = isActive ? 4 : 3;
  ctx.strokeStyle = isActive ? '#ffe45e' : unit.side === 'crew' ? '#2ec4b6' : '#e63946';
  if (isActive) {
    const pulse = 24 + Math.sin(time / 220) * 2.5;
    ctx.beginPath(); ctx.arc(cx, cy + 4, pulse, 0, 7); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(cx, cy + 4, 22, 0, 7); ctx.stroke();
  }
  const dim = unit.side === 'crew' && unit.acted && unit.moveLeft <= 0 && !isActive;
  ctx.save();
  if (dim) ctx.globalAlpha = 0.55;
  if (time - unit.flash < 160) ctx.globalAlpha = 0.45;
  // Robe body (trapezoid silhouette differs by class width).
  const wide = spec.id === 'penjaga' || spec.id === 'kepala' ? 17 : 13;
  ctx.fillStyle = spec.color;
  ctx.beginPath();
  ctx.moveTo(cx - wide, cy + 21);
  ctx.lineTo(cx - 9, cy - 6);
  ctx.lineTo(cx + 9, cy - 6);
  ctx.lineTo(cx + wide, cy + 21);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = spec.dark;
  ctx.fillRect(cx - wide, cy + 14, wide * 2, 7);
  // Head.
  ctx.fillStyle = '#c98a5a';
  ctx.beginPath(); ctx.arc(cx, cy - 13, 9.5, 0, 7); ctx.fill();
  // Class headgear + weapon: silhouette tells the class at a glance.
  ctx.strokeStyle = spec.dark;
  ctx.fillStyle = spec.dark;
  ctx.lineWidth = 3;
  if (spec.id === 'nakhoda') {
    ctx.fillRect(cx - 11, cy - 24, 22, 6);
    ctx.fillStyle = '#f2b134'; ctx.fillRect(cx - 11, cy - 19, 22, 3);
    ctx.strokeStyle = '#5e3d1a';
    ctx.beginPath(); ctx.moveTo(cx + 13, cy + 16); ctx.lineTo(cx + 19, cy - 12); ctx.stroke();
    ctx.fillStyle = '#e8e3d9';
    ctx.beginPath(); ctx.moveTo(cx + 19, cy - 12); ctx.lineTo(cx + 24, cy - 4); ctx.lineTo(cx + 18, cy - 2); ctx.closePath(); ctx.fill();
  } else if (spec.id === 'pendayung') {
    ctx.beginPath(); ctx.arc(cx, cy - 19, 11, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#7a4e24'; ctx.lineWidth = 3.5;
    ctx.beginPath(); ctx.moveTo(cx + 16, cy + 20); ctx.lineTo(cx + 22, cy - 26); ctx.stroke();
    ctx.fillStyle = '#dfe6ea';
    ctx.beginPath(); ctx.moveTo(cx + 22, cy - 32); ctx.lineTo(cx + 27, cy - 22); ctx.lineTo(cx + 19, cy - 21); ctx.closePath(); ctx.fill();
  } else if (spec.id === 'sumpit') {
    ctx.fillStyle = '#3d6b24';
    ctx.beginPath(); ctx.moveTo(cx - 12, cy - 18); ctx.lineTo(cx + 12, cy - 18); ctx.lineTo(cx, cy - 30); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#5e3d1a'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx + 6, cy - 11); ctx.lineTo(cx + 30, cy - 16); ctx.stroke();
  } else if (spec.id === 'dukun') {
    for (let i = -2; i <= 2; i++) {
      ctx.strokeStyle = i % 2 ? '#f2b134' : '#3fa7d6';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx + i * 4, cy - 20);
      ctx.lineTo(cx + i * 8, cy - 34 + Math.abs(i) * 3);
      ctx.stroke();
    }
    ctx.strokeStyle = '#5e3d1a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx - 16, cy + 18); ctx.lineTo(cx - 20, cy - 18); ctx.stroke();
    ctx.fillStyle = '#9be15d';
    ctx.beginPath(); ctx.arc(cx - 20, cy - 21, 5, 0, 7); ctx.fill();
  } else if (spec.id === 'mesin') {
    ctx.fillStyle = '#37474f';
    ctx.fillRect(cx - 10, cy - 25, 20, 8);
    ctx.fillStyle = '#ffd166'; ctx.beginPath(); ctx.arc(cx, cy - 21, 3.5, 0, 7); ctx.fill();
    ctx.strokeStyle = '#90a4ae'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(cx + 14, cy + 12); ctx.lineTo(cx + 23, cy - 6); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 24, cy - 9, 5, 0.6, 5.4); ctx.stroke();
  } else if (spec.id === 'penjaga') {
    ctx.fillStyle = '#6b6252';
    ctx.beginPath(); ctx.arc(cx, cy - 19, 11, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#8a5a2b';
    rr(ctx, cx + 8, cy - 10, 17, 30, 5); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.5;
    rr(ctx, cx + 10.5, cy - 7.5, 12, 25, 4); ctx.stroke();
    text(ctx, '★', cx + 16.5, cy + 5, 13, '#ffd166', 'center', '900');
  } else {
    // Pirates: bandana + weapon by type.
    ctx.fillStyle = spec.id === 'kepala' ? '#f2b134' : '#2b2b2b';
    ctx.beginPath(); ctx.arc(cx, cy - 17, 10.5, Math.PI, 0); ctx.fill();
    ctx.fillRect(cx - 11, cy - 18, 22, 4);
    if (spec.id === 'kepala') text(ctx, '☠', cx, cy - 21, 11, '#641e16', 'center', '900');
    ctx.strokeStyle = '#dfe6ea'; ctx.lineWidth = 3.5;
    if (spec.id === 'parang' || spec.id === 'kepala') {
      ctx.beginPath(); ctx.moveTo(cx + 14, cy + 10); ctx.quadraticCurveTo(cx + 26, cy - 4, cx + 22, cy - 18); ctx.stroke();
    } else if (spec.id === 'pemanah') {
      ctx.strokeStyle = '#5e3d1a';
      ctx.beginPath(); ctx.arc(cx + 17, cy, 15, -1.2, 1.2); ctx.stroke();
      ctx.strokeStyle = '#e8e3d9'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(cx + 22.5, cy - 14); ctx.lineTo(cx + 22.5, cy + 14); ctx.stroke();
    } else if (spec.id === 'pembakar') {
      ctx.fillStyle = '#ff7b33';
      ctx.beginPath(); ctx.arc(cx + 18, cy - 8, 7, 0, 7); ctx.fill();
      ctx.fillStyle = '#ffd166';
      ctx.beginPath(); ctx.arc(cx + 18, cy - 10, 3.5, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
  // Carried cargo on the back.
  if (unit.carrying) drawCrate(ctx, cx - 24, cy - 26, 19, 17, '#e8b64c', '#8a5a12');
  if (unit.poisonRounds > 0) text(ctx, '☣', cx - 20, cy + 2, 14, '#9be15d', 'center', '900');
  if (unit.shielded) text(ctx, '⛨', cx + 21, cy + 16, 14, '#7fd4ff', 'center', '900');
  // Glyph badge + HP bar.
  ctx.fillStyle = unit.side === 'crew' ? '#0b3b39' : '#4a0e12';
  ctx.beginPath(); ctx.arc(cx - 19, cy - 20, 10, 0, 7); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 1.5; ctx.stroke();
  text(ctx, spec.glyph, cx - 19, cy - 19.5, 12, '#fff', 'center', '900');
  ctx.fillStyle = 'rgba(0,0,0,0.6)';
  rr(ctx, cx - 20, cy + 24, 40, 8, 3); ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#7bc950' : frac > 0.25 ? '#f2b134' : '#e63946';
  if (frac > 0) { rr(ctx, cx - 19, cy + 25, 38 * frac, 6, 2); ctx.fill(); }
  text(ctx, unit.hp + '', cx, cy + 28, 8.5, '#fff', 'center', '900');
}

function drawHighlights(ctx, state, time) {
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'crew' || state.screen !== 'play') return;
  // Range overlay (faint red) never hides the board.
  if (!unit.acted) {
    for (let y = 0; y < GRID_H; y++) for (let x = 0; x < GRID_W; x++) {
      const d = Math.abs(x - unit.x) + Math.abs(y - unit.y);
      if (d >= 1 && d <= unit.range) {
        ctx.fillStyle = 'rgba(230,57,70,0.13)';
        ctx.fillRect(BOARD.x + x * BOARD.tw + 2, BOARD.y + y * BOARD.th + 2, BOARD.tw - 4, BOARD.th - 4);
      }
    }
  }
  // Move overlay (blue) with cost numbers.
  const reach = reachable(state, unit);
  for (const node of reach.values()) {
    if (node.cost === 0) continue;
    const x = BOARD.x + node.x * BOARD.tw;
    const y = BOARD.y + node.y * BOARD.th;
    ctx.fillStyle = 'rgba(46,196,255,0.34)';
    rr(ctx, x + 3, y + 3, BOARD.tw - 6, BOARD.th - 6, 8); ctx.fill();
    ctx.strokeStyle = 'rgba(190,240,255,0.9)';
    ctx.lineWidth = 1.5;
    rr(ctx, x + 3, y + 3, BOARD.tw - 6, BOARD.th - 6, 8); ctx.stroke();
    text(ctx, node.cost + '', x + 11, y + 11, 10, '#06344a', 'center', '900');
  }
  // Targets in range get a pulsing red ring; healable allies a green ring.
  for (const other of state.units) {
    if (!other.alive || other.uid === unit.uid) continue;
    const { cx, cy } = tileCenter(other.x, other.y);
    if (other.side === 'pirate' && !unit.acted && dist(unit, other) <= unit.range) {
      ctx.strokeStyle = '#ff2e3f';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(cx, cy + 2, 27 + Math.sin(time / 200) * 2, 0, 7); ctx.stroke();
      text(ctx, '⚔', cx + 24, cy - 22, 15, '#ff2e3f', 'center', '900');
    }
    if (unit.spec.id === 'dukun' && other.side === 'crew' && !unit.acted &&
        dist(unit, other) <= 3 && other.hp < other.maxHp) {
      ctx.strokeStyle = '#5ee06e';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.arc(cx, cy + 2, 27, 0, 7); ctx.stroke();
      text(ctx, '+', cx + 24, cy - 22, 20, '#2f9e44', 'center', '900');
    }
  }
  // Keyboard cursor.
  const cur = state.cursor;
  ctx.strokeStyle = '#ffe45e';
  ctx.lineWidth = 3.5;
  rr(ctx, BOARD.x + cur.x * BOARD.tw + 2, BOARD.y + cur.y * BOARD.th + 2, BOARD.tw - 4, BOARD.th - 4, 8);
  ctx.stroke();
  // Preview line to hovered target.
  if (state.preview && state.preview.target) {
    const a = tileCenter(unit.x, unit.y);
    const b = tileCenter(state.preview.target.x, state.preview.target.y);
    ctx.strokeStyle = 'rgba(255,46,63,0.85)';
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(a.cx, a.cy); ctx.lineTo(b.cx, b.cy); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function drawHeader(ctx, state) {
  ctx.fillStyle = '#10231f';
  ctx.fillRect(0, 0, W, 64);
  ctx.fillStyle = '#f2b134';
  ctx.fillRect(0, 64, W, 3);
  text(ctx, 'KAHAYAN FERRY LEDGER', 18, 24, 27, '#ffe9b8', 'left', '900');
  const map = state.map || MAPS[state.mapIndex];
  text(ctx, 'Map ' + (state.mapIndex + 1) + '/5 · ' + map.name, 18, 50, 15, '#bfe3d8', 'left', '700');
  // Round + flood gauge.
  text(ctx, 'ROUND ' + state.round + '/' + map.rounds, 560, 24, 22, '#fff', 'center', '900');
  const nextRise = state.floodLevel >= 2 ? 'docks are drowning' :
    'rises in round ' + (state.floodLevel === 0 ? 3 : 5);
  text(ctx, 'FLOOD LEVEL ' + state.floodLevel + ' · ' + nextRise, 560, 50, 14, '#7fd4ff', 'center', '800');
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i <= state.floodLevel ? '#2196c9' : '#274b57';
    rr(ctx, 492 + i * 46, 34, 40, 9, 4); ctx.fill();
  }
  // Cargo + pirates.
  const pirates = state.units.filter((u) => u.alive && u.side === 'pirate').length;
  text(ctx, '★ CARGO ' + state.cargoSaved + '/3 SAVED', 742, 24, 20, '#ffd166', 'left', '900');
  text(ctx, 'lost ' + state.cargoLost + '/2 = defeat · pirates ' + pirates, 742, 50, 14, '#ffb3ab', 'left', '700');
  text(ctx, '6 crew · 14 hazards · 9 upgrades', 1262, 24, 15, '#bfe3d8', 'right', '800');
  text(ctx, '1 rising flood', 1262, 50, 15, '#7fd4ff', 'right', '800');
}

function drawTurnOrder(ctx, state) {
  ctx.fillStyle = '#17352e';
  ctx.fillRect(0, 67, W, 44);
  text(ctx, 'TURN ORDER', 18, 89, 15, '#ffe9b8', 'left', '900');
  text(ctx, '(fastest first)', 18, 103, 10, '#8fb8ab', 'left', '600');
  const active = activeUnit(state);
  let x = 138;
  state.order.forEach((uid, i) => {
    const unit = state.units.find((u) => u.uid === uid);
    if (!unit) return;
    const isActive = active && active.uid === uid;
    const w = isActive ? 124 : 58;
    ctx.fillStyle = !unit.alive ? '#333' : isActive ? '#f2b134' : unit.side === 'crew' ? '#14524c' : '#5e1a20';
    rr(ctx, x, 73, w, 32, 8); ctx.fill();
    ctx.strokeStyle = isActive ? '#fff' : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = isActive ? 2.5 : 1;
    rr(ctx, x, 73, w, 32, 8); ctx.stroke();
    ctx.fillStyle = unit.spec.color;
    ctx.beginPath(); ctx.arc(x + 17, 89, 12, 0, 7); ctx.fill();
    text(ctx, unit.spec.glyph, x + 17, 89.5, 13, '#10231f', 'center', '900');
    if (!unit.alive) text(ctx, '✕', x + 42, 89, 15, '#999', 'center', '900');
    else if (isActive) {
      text(ctx, unit.spec.name.split(' ')[0], x + 34, 83, 12.5, '#10231f', 'left', '900');
      text(ctx, 'HP ' + unit.hp + ' · spd ' + unit.speed, x + 34, 97, 10.5, '#4a3410', 'left', '700');
    } else {
      text(ctx, unit.hp + '', x + 42, 89, 13, '#fff', 'center', '800');
    }
    if (i < state.order.length - 1) text(ctx, '›', x + w + 7, 89, 16, '#8fb8ab', 'center', '900');
    x += w + 14;
  });
}

function drawPanel(ctx, state) {
  const x = PANEL_X;
  ctx.fillStyle = '#17352e';
  rr(ctx, x, 116, 440, 522, 12); ctx.fill();
  ctx.strokeStyle = '#2c5a4f'; ctx.lineWidth = 2;
  rr(ctx, x, 116, 440, 522, 12); ctx.stroke();
  const unit = activeUnit(state);
  let y = 138;
  text(ctx, 'OBJECTIVE', x + 16, y, 14, '#ffd166', 'left', '900');
  y = wrapText(ctx, 'Save 2 of 3 cargo on the ferry deck, or defeat every pirate. ' +
    'Flood drowns swamp in round 3 and docks in round 5.', x + 16, y + 20, 408, 14.5, '#e8f3ee', 19);
  y += 6;
  if (unit) {
    ctx.fillStyle = unit.side === 'crew' ? '#14524c' : '#5e1a20';
    rr(ctx, x + 12, y, 416, 118, 10); ctx.fill();
    ctx.fillStyle = unit.spec.color;
    ctx.beginPath(); ctx.arc(x + 44, y + 34, 24, 0, 7); ctx.fill();
    text(ctx, unit.spec.glyph, x + 44, y + 35, 24, '#10231f', 'center', '900');
    text(ctx, unit.spec.name, x + 78, y + 24, 21, '#fff', 'left', '900');
    text(ctx, unit.spec.role + (unit.side === 'crew' ? ' · YOUR TURN' : ' · PIRATE TURN'),
      x + 78, y + 46, 13.5, '#ffe9b8', 'left', '800');
    const stats = 'HP ' + unit.hp + '/' + unit.maxHp + '   MOVE ' + unit.moveLeft + '/' + unit.move +
      '   RANGE ' + unit.range + '   DMG ' + unit.dmg + '   SPD ' + unit.speed;
    text(ctx, stats, x + 16, y + 72, 15.5, '#fff', 'left', '900');
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    rr(ctx, x + 16, y + 84, 384, 10, 5); ctx.fill();
    ctx.fillStyle = '#7bc950';
    rr(ctx, x + 17, y + 85, 382 * Math.max(0, unit.hp / unit.maxHp), 8, 4); ctx.fill();
    const abilityLine = unit.side === 'crew'
      ? 'Q ' + unit.spec.ability + (unit.cooldown > 0 ? ' (cooldown ' + unit.cooldown + ')' : ' — ready') +
        (unit.armed ? ' · ARMED' : '') + (unit.acted ? ' · action used' : '')
      : unit.spec.trait;
    text(ctx, abilityLine, x + 16, y + 108, 13.5, '#bfe3d8', 'left', '700');
    y += 130;
  }
  // Combat preview / tile info.
  ctx.fillStyle = '#10231f';
  rr(ctx, x + 12, y, 416, 62, 10); ctx.fill();
  if (state.preview && state.preview.target) {
    const p = state.preview;
    text(ctx, '⚔ ' + p.target.spec.name + '  HP ' + p.target.hp + '/' + p.target.maxHp,
      x + 24, y + 18, 16, '#ffb3ab', 'left', '900');
    wrapText(ctx, 'Hit ' + p.hit + '% · Damage ' + p.dmg +
      (p.notes.length ? ' · ' + p.notes.join(', ') : ' · clean shot'),
      x + 24, y + 40, 392, 14, '#fff', 17, '700');
  } else if (state.inspect) {
    const u = state.inspect;
    text(ctx, u.spec.name + ' · ' + u.spec.role + '  HP ' + u.hp + '/' + u.maxHp,
      x + 24, y + 18, 15.5, u.side === 'crew' ? '#9be15d' : '#ffb3ab', 'left', '900');
    text(ctx, 'MOVE ' + u.move + ' · RANGE ' + u.range + ' · DMG ' + u.dmg + ' · SPD ' + u.speed +
      (u.carrying ? ' · CARRYING CARGO' : '') + ' — ' + u.spec.trait,
      x + 24, y + 42, 13, '#e8f3ee', 'left', '700');
  } else if (state.hoverTile) {
    const t = state.hoverTile;
    const hz = t.hazard ? ' · ' + t.hazard.name + ': ' + t.hazard.text : '';
    text(ctx, TERRAIN[t.ch].name + (isFlooded(state, t) ? ' · FLOODED' : floodsNext(state, t) ? ' · FLOODS NEXT' : ''),
      x + 24, y + 18, 15, '#bfe3d8', 'left', '900');
    wrapText(ctx, (hasCover(state, t) ? 'Cover nearby: ranged shots -25% hit. ' : '') + hz,
      x + 24, y + 42, 392, 13, '#e8f3ee', 16);
  } else {
    text(ctx, 'Blue = move · red ring = attack · hover a pirate for hit preview',
      x + 24, y + 20, 14, '#bfe3d8', 'left', '700');
    text(ctx, 'Crates, posts and mangroves give cover (-25% to be hit).',
      x + 24, y + 42, 14, '#e8f3ee', 'left', '600');
  }
  y += 74;
  // Buttons.
  const canAct = unit && unit.side === 'crew' && state.screen === 'play' && !state.busy;
  drawButton(ctx, ABILITY_BTN, unit && unit.side === 'crew' ? '✦ ' + unit.spec.ability + ' (Q)' : '✦ Ability (Q)',
    canAct && unit.cooldown <= 0 && !unit.acted, '#7b4b94');
  drawButton(ctx, END_BTN, 'END TURN ▸ (Space)', canAct, '#c96a12');
  // Log.
  const logY = 524;
  text(ctx, 'RIVER LOG', x + 16, logY, 13, '#ffd166', 'left', '900');
  const colors = { info: '#cfe5dc', hit: '#ffb3ab', miss: '#e8e3d9', goal: '#9be15d', bad: '#ff8a7a', flood: '#7fd4ff', round: '#ffe9b8' };
  let logCursor = logY + 20;
  for (const entry of state.log.slice(0, 6)) {
    if (logCursor > 622) break;
    logCursor = wrapText(ctx, '· ' + entry.text, x + 16, logCursor, 408, 12.5,
      colors[entry.kind] || colors.info, 15, '600') + 3;
  }
}

function drawButton(ctx, rect, label, enabled, color) {
  ctx.fillStyle = enabled ? color : '#3a4a45';
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 10); ctx.fill();
  ctx.strokeStyle = enabled ? 'rgba(255,255,255,0.65)' : 'rgba(255,255,255,0.2)';
  ctx.lineWidth = 2;
  rr(ctx, rect.x, rect.y, rect.w, rect.h, 10); ctx.stroke();
  text(ctx, label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1, 16.5,
    enabled ? '#fff' : '#9db8ae', 'center', '900');
}

function drawBottom(ctx, state) {
  ctx.fillStyle = '#10231f';
  ctx.fillRect(0, 646, W, 74);
  text(ctx, 'Click blue tile to move · click red-ringed pirate to attack · Q ability · Space end turn · WASD/arrows cursor · Enter confirm · Esc cancel · M mute',
    18, 666, 14.5, '#e8f3ee', 'left', '700');
  const active = [...new Set(state.tiles.flat().filter((t) => t.hazard).map((t) => t.hazard.name))];
  text(ctx, 'River hazards on this map (' + HAZARDS.length + ' in the full river): ' + active.join(' · '),
    18, 692, 13, '#8fb8ab', 'left', '600');
  if (state.ownedUpgrades.length) {
    const names = state.ownedUpgrades.map((id) => UPGRADES.find((u) => u.id === id).name);
    text(ctx, 'Upgrades: ' + names.join(' · '), 1262, 666, 13, '#ffd166', 'right', '800');
  }
}

function drawFloaters(ctx, state, time) {
  state.floaters = state.floaters.filter((f) => time - f.born < 1500);
  for (const f of state.floaters) {
    const t = (time - f.born) / 1500;
    const { cx, cy } = tileCenter(f.x, f.y);
    ctx.save();
    ctx.globalAlpha = 1 - t * 0.7;
    ctx.font = '900 19px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10,25,20,0.85)';
    const yy = cy - 34 - t * 34;
    ctx.strokeText(f.text, cx, yy);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, cx, yy);
    ctx.restore();
  }
}

function drawFerryLabel(ctx) {
  ctx.save();
  ctx.translate(38, 380);
  ctx.rotate(-Math.PI / 2);
  text(ctx, '⛴  FERRY — DELIVER CARGO HERE  ⛴', 0, 0, 17, '#ffe9b8', 'center', '900');
  ctx.restore();
  ctx.strokeStyle = '#5e3d1a';
  ctx.lineWidth = 5;
  ctx.strokeRect(BOARD.x + 2, BOARD.y + 2, BOARD.tw * 2 - 4, BOARD.th * GRID_H - 4);
}

export function drawBoard(ctx, state, time) {
  ctx.fillStyle = '#0c2b26';
  ctx.fillRect(0, 0, W, H);
  drawHeader(ctx, state);
  drawTurnOrder(ctx, state);
  for (const row of state.tiles) for (const tile of row) drawTile(ctx, state, tile, time);
  drawFerryLabel(ctx);
  drawHighlights(ctx, state, time);
  drawCargo(ctx, state, time);
  const sorted = state.units.filter((u) => u.alive).sort((a, b) => a.y - b.y);
  for (const unit of sorted) drawUnit(ctx, state, unit, time);
  drawPanel(ctx, state);
  drawBottom(ctx, state);
  drawFloaters(ctx, state, time);
}

export function drawTitle(ctx, state, time) {
  drawBoard(ctx, state, time);
  ctx.fillStyle = 'rgba(8,26,22,0.82)';
  ctx.fillRect(0, 64, W, H - 64);
  text(ctx, 'KAHAYAN', 640, 150, 92, '#ffe45e', 'center', '900');
  text(ctx, 'FERRY LEDGER', 640, 232, 92, '#fff', 'center', '900');
  text(ctx, '5 Maps · 6 Crew Classes · 14 River Hazards · 9 Cargo Upgrades · 1 Rising Flood',
    640, 292, 25, '#7fd4ff', 'center', '900');
  wrapText(ctx, 'Dawn on the Kahayan River, Kalimantan. Swamp pirates raid the floating market ' +
    'while the flood drowns the dock one row at a time. Fight, or carry the cargo to the ferry — you cannot do both.',
    290, 332, 700, 18, '#e8f3ee', 25);
  // Six crew class cards.
  CREW_CLASSES.forEach((spec, i) => {
    const x = 70 + i * 196;
    ctx.fillStyle = '#17352e';
    rr(ctx, x, 392, 180, 138, 12); ctx.fill();
    ctx.strokeStyle = spec.color; ctx.lineWidth = 3;
    rr(ctx, x, 392, 180, 138, 12); ctx.stroke();
    ctx.fillStyle = spec.color;
    ctx.beginPath(); ctx.arc(x + 90, 428, 24, 0, 7); ctx.fill();
    text(ctx, spec.glyph, x + 90, 429, 24, '#10231f', 'center', '900');
    text(ctx, spec.name, x + 90, 466, 15.5, '#fff', 'center', '900');
    text(ctx, 'HP ' + spec.hp + ' · MV ' + spec.move + ' · RNG ' + spec.range + ' · DMG ' + spec.dmg,
      x + 90, 490, 12.5, '#bfe3d8', 'center', '800');
    text(ctx, spec.ability, x + 90, 512, 13, '#ffd166', 'center', '800');
  });
  drawButton(ctx, START_BTN, '▶  START — MAP 1: PASAR TERAPUNG', true, '#c96a12');
  text(ctx, 'Mouse + keyboard · Space ends a turn · Q uses the class ability · sound on first click',
    640, 656, 15, '#bfe3d8', 'center', '700');
}

export function drawUpgrade(ctx, state, time) {
  drawBoard(ctx, state, time);
  ctx.fillStyle = 'rgba(8,26,22,0.88)';
  ctx.fillRect(0, 64, W, H - 64);
  text(ctx, 'MAP ' + (state.mapIndex + 1) + ' WON — CHOOSE 1 CARGO UPGRADE', 640, 118, 38, '#ffe45e', 'center', '900');
  text(ctx, state.message + '  Next: ' + MAPS[state.mapIndex + 1].name, 640, 156, 18, '#bfe3d8', 'center', '700');
  state.upgradeChoices.forEach((up, i) => {
    const r = upgradeCardRect(i);
    ctx.fillStyle = '#17352e';
    rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3.5;
    rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.stroke();
    text(ctx, '★', r.x + r.w / 2, r.y + 42, 40, '#ffd166', 'center', '900');
    text(ctx, up.name, r.x + r.w / 2, r.y + 88, 24, '#fff', 'center', '900');
    wrapText(ctx, up.text, r.x + 28, r.y + 122, r.w - 56, 17, '#e8f3ee', 23);
    text(ctx, 'Press ' + (i + 1) + ' or click', r.x + r.w / 2, r.y + r.h - 24, 14, '#8fb8ab', 'center', '800');
  });
  text(ctx, 'ALL 9 CARGO UPGRADES IN THE LEDGER', 640, 448, 18, '#ffe9b8', 'center', '900');
  UPGRADES.forEach((up, i) => {
    const x = 70 + (i % 3) * 390;
    const y = 482 + Math.floor(i / 3) * 62;
    const owned = state.ownedUpgrades.includes(up.id);
    const offered = state.upgradeChoices.some((c) => c.id === up.id);
    ctx.fillStyle = owned ? '#14524c' : offered ? '#3d3410' : '#10231f';
    rr(ctx, x, y, 370, 52, 9); ctx.fill();
    text(ctx, (owned ? '✓ ' : offered ? '★ ' : '· ') + up.name, x + 14, y + 17, 15.5,
      owned ? '#9be15d' : offered ? '#ffd166' : '#e8f3ee', 'left', '900');
    text(ctx, up.text, x + 14, y + 38, 12, '#bfe3d8', 'left', '600');
  });
}

export function drawEnd(ctx, state, time) {
  drawBoard(ctx, state, time);
  ctx.fillStyle = 'rgba(8,26,22,0.86)';
  ctx.fillRect(0, 64, W, H - 64);
  const won = state.screen === 'campaign';
  text(ctx, won ? '★ LEDGER BALANCED ★' : 'THE RIVER WINS', 640, 190, 68,
    won ? '#ffe45e' : '#ff8a7a', 'center', '900');
  wrapText(ctx, state.message, 340, 258, 600, 20, '#e8f3ee', 28);
  text(ctx, 'Maps cleared ' + (won ? 5 : state.mapIndex) + '/5 · cargo saved ' + state.totalSaved +
    ' · pirates driven off ' + state.kills + ' · upgrades ' + state.ownedUpgrades.length + '/9',
    640, 350, 20, '#bfe3d8', 'center', '800');
  if (state.ownedUpgrades.length) {
    text(ctx, state.ownedUpgrades.map((id) => UPGRADES.find((u) => u.id === id).name).join(' · '),
      640, 388, 16, '#ffd166', 'center', '700');
  }
  drawButton(ctx, RETRY_BTN, won ? '↻  PLAY THE RIVER AGAIN' : '↻  RETRY FROM MAP 1', true, '#c96a12');
  text(ctx, 'Press Enter to restart', 640, 620, 15, '#8fb8ab', 'center', '700');
}

export function drawCoverBanner(ctx, state) {
  // Shot mode only: big readable title over the live board.
  ctx.fillStyle = 'rgba(8,26,22,0.78)';
  rr(ctx, 24, 122, 790, 128, 14); ctx.fill();
  ctx.strokeStyle = '#f2b134'; ctx.lineWidth = 3;
  rr(ctx, 24, 122, 790, 128, 14); ctx.stroke();
  text(ctx, 'KAHAYAN FERRY LEDGER', 419, 162, 52, '#ffe45e', 'center', '900');
  text(ctx, '5 Maps · 6 Crew Classes · 14 River Hazards · 9 Upgrades · 1 Rising Flood',
    419, 206, 21, '#7fd4ff', 'center', '900');
  text(ctx, 'Save the cargo before the dock drowns — or fight the pirates. Not both.',
    419, 234, 16.5, '#e8f3ee', 'center', '700');
}

export { key };

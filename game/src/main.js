// KAHAYAN FERRY LEDGER — entry point: input (mouse + keyboard), the render
// loop, pirate-turn pacing, sound hooks and the ?shot= screenshot scenes.
import {
  newCampaign, startMap, activeUnit, reachable, moveUnit, attackUnit, healUnit,
  useAbility, buildCrate, endActivation, runPirateTurn, attackPreview,
  chooseUpgrade, tileAt, unitAt, key, dist, floater,
} from './engine.js';
import {
  W, H, drawBoard, drawTitle, drawUpgrade, drawEnd, drawCoverBanner,
  tileFromPoint, upgradeCardRect, END_BTN, ABILITY_BTN, START_BTN, RETRY_BTN,
} from './render.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const shot = params.get('shot');
let state = newCampaign(seed);
startMap(state, 0);
state.screen = 'title';

let prevScreen = state.screen;
let prevFlood = state.floodLevel;
let nextAiAt = 0;
let autoEndAt = 0;

function inside(rect, px, py) {
  return px >= rect.x && px <= rect.x + rect.w && py >= rect.y && py <= rect.y + rect.h;
}

function restart() {
  state = newCampaign(seed);
  startMap(state, 0);
  prevScreen = state.screen;
  prevFlood = state.floodLevel;
  sfx.horn();
}

function maybeAutoEnd() {
  const unit = activeUnit(state);
  if (unit && unit.side === 'crew' && unit.acted && unit.moveLeft <= 0 && state.screen === 'play') {
    autoEndAt = performance.now() + 550;
  }
}

function afterAction() {
  if (state.justPickedUp) { sfx.pickup(); state.justPickedUp = false; }
  if (state.justDelivered) { sfx.deliver(); state.justDelivered = false; }
  maybeAutoEnd();
}

function confirmTile(x, y) {
  if (state.screen !== 'play' || state.busy) return;
  const unit = activeUnit(state);
  if (!unit || unit.side !== 'crew') return;
  state.cursor = { x, y };
  if (state.abilityMode === 'build') {
    if (buildCrate(state, unit, x, y)) { sfx.click(); afterAction(); }
    else sfx.miss();
    return;
  }
  const target = unitAt(state, x, y);
  if (target && target.side === 'pirate' && !unit.acted && dist(unit, target) <= unit.range) {
    if (unit.spec.id === 'sumpit') sfx.dart();
    const result = attackUnit(state, unit, target);
    if (result) { if (result.hit) sfx.hit(); else sfx.miss(); }
    state.preview = null;
    afterAction();
    return;
  }
  if (target && target.side === 'crew' && unit.spec.id === 'dukun' && !unit.acted &&
      target.hp < target.maxHp && dist(unit, target) <= 3) {
    if (healUnit(state, unit, target)) sfx.heal();
    afterAction();
    return;
  }
  if (target) {
    state.inspect = target;
    sfx.select();
    return;
  }
  const reach = reachable(state, unit);
  if (reach.has(key(x, y)) && (x !== unit.x || y !== unit.y)) {
    if (moveUnit(state, unit, x, y)) {
      const tile = tileAt(state, x, y);
      if (tile.ch === '~' || tile.ch === 's') sfx.splash(); else sfx.move();
      afterAction();
    }
  }
}

function updateHover(px, py) {
  const tilePos = tileFromPoint(px, py);
  if (!tilePos || state.screen !== 'play') { state.preview = null; return; }
  state.cursor = tilePos;
  state.hoverTile = tileAt(state, tilePos.x, tilePos.y);
  const unit = activeUnit(state);
  const target = unitAt(state, tilePos.x, tilePos.y);
  state.inspect = target || null;
  if (unit && unit.side === 'crew' && target && target.side === 'pirate' &&
      !unit.acted && dist(unit, target) <= unit.range) {
    state.preview = { target, ...attackPreview(state, unit, target) };
  } else {
    state.preview = null;
  }
}

canvas.addEventListener('mousemove', (event) => {
  const rect = canvas.getBoundingClientRect();
  updateHover((event.clientX - rect.left) * (W / rect.width),
    (event.clientY - rect.top) * (H / rect.height));
});

canvas.addEventListener('click', (event) => {
  const rect = canvas.getBoundingClientRect();
  const px = (event.clientX - rect.left) * (W / rect.width);
  const py = (event.clientY - rect.top) * (H / rect.height);
  sfx.click();
  if (state.screen === 'title') {
    if (inside(START_BTN, px, py)) { state.screen = 'play'; sfx.horn(); }
    return;
  }
  if (state.screen === 'upgrade') {
    state.upgradeChoices.forEach((up, i) => {
      if (inside(upgradeCardRect(i), px, py)) { chooseUpgrade(state, up.id); sfx.deliver(); }
    });
    return;
  }
  if (state.screen === 'lose' || state.screen === 'campaign') {
    if (inside(RETRY_BTN, px, py)) restart();
    return;
  }
  if (state.screen !== 'play' || state.busy) return;
  const unit = activeUnit(state);
  if (inside(END_BTN, px, py) && unit && unit.side === 'crew') {
    endActivation(state);
    nextAiAt = performance.now() + 500;
    return;
  }
  if (inside(ABILITY_BTN, px, py) && unit && unit.side === 'crew') {
    const used = useAbility(state, unit);
    if (used === 'horn') sfx.horn();
    else if (used) sfx.select();
    afterAction();
    return;
  }
  const tilePos = tileFromPoint(px, py);
  if (tilePos) confirmTile(tilePos.x, tilePos.y);
});

window.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) event.preventDefault();
  if (k === 'm') { setMuted(!isMuted()); return; }
  if (state.screen === 'title' && (k === 'enter' || k === ' ')) {
    state.screen = 'play'; sfx.horn(); return;
  }
  if ((state.screen === 'lose' || state.screen === 'campaign') && k === 'enter') { restart(); return; }
  if (state.screen === 'upgrade' && ['1', '2', '3'].includes(k)) {
    const up = state.upgradeChoices[Number(k) - 1];
    if (up) { chooseUpgrade(state, up.id); sfx.deliver(); }
    return;
  }
  if (state.screen !== 'play') return;
  const moves = {
    arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0],
  };
  if (moves[k]) {
    const [dx, dy] = moves[k];
    state.cursor = {
      x: Math.max(0, Math.min(11, state.cursor.x + dx)),
      y: Math.max(0, Math.min(8, state.cursor.y + dy)),
    };
    const unit = activeUnit(state);
    const target = unitAt(state, state.cursor.x, state.cursor.y);
    state.hoverTile = tileAt(state, state.cursor.x, state.cursor.y);
    state.inspect = target || null;
    state.preview = unit && unit.side === 'crew' && target && target.side === 'pirate' &&
      !unit.acted && dist(unit, target) <= unit.range
      ? { target, ...attackPreview(state, unit, target) } : null;
    return;
  }
  const unit = activeUnit(state);
  if (k === 'enter') confirmTile(state.cursor.x, state.cursor.y);
  else if (k === 'escape') { state.abilityMode = null; state.preview = null; state.inspect = null; }
  else if (k === ' ' && unit && unit.side === 'crew' && !state.busy) {
    endActivation(state);
    nextAiAt = performance.now() + 500;
  } else if (k === 'q' && unit && unit.side === 'crew' && !state.busy) {
    const used = useAbility(state, unit);
    if (used === 'horn') sfx.horn(); else if (used) sfx.select();
    afterAction();
  }
});

function frame(time) {
  // Pirate activations run one at a time with a readable pause.
  if (state.screen === 'play' && !shot) {
    const unit = activeUnit(state);
    if (autoEndAt && time >= autoEndAt) {
      autoEndAt = 0;
      const cur = activeUnit(state);
      if (cur && cur.side === 'crew' && cur.acted && cur.moveLeft <= 0) {
        endActivation(state);
        nextAiAt = time + 500;
      }
    }
    if (unit && unit.side === 'pirate' && !state.busy && time >= nextAiAt) {
      state.busy = true;
      runPirateTurn(state, unit);
      sfx.hit();
      setTimeout(() => {
        state.busy = false;
        if (state.screen === 'play' && activeUnit(state) === unit) endActivation(state);
        nextAiAt = performance.now() + 650;
      }, 750);
    }
  }
  if (state.floodLevel !== prevFlood) { sfx.flood(); prevFlood = state.floodLevel; }
  if (state.screen !== prevScreen) {
    if (state.screen === 'upgrade') sfx.win();
    if (state.screen === 'campaign') sfx.win();
    if (state.screen === 'lose') sfx.lose();
    prevScreen = state.screen;
  }
  if (state.screen === 'title') drawTitle(ctx, state, time);
  else if (state.screen === 'upgrade') drawUpgrade(ctx, state, time);
  else if (state.screen === 'lose' || state.screen === 'campaign') drawEnd(ctx, state, time);
  else {
    drawBoard(ctx, state, time);
    if (shot === 'cover') drawCoverBanner(ctx, state);
  }
  requestAnimationFrame(frame);
}

// ---- Screenshot scenes: real game states posed through the same rules. ----
function setActive(specId) {
  const idx = state.order.findIndex((uid) => {
    const u = state.units.find((x) => x.uid === uid);
    return u && u.spec.id === specId;
  });
  if (idx >= 0) {
    state.turnIdx = idx;
    const unit = activeUnit(state);
    unit.moveLeft = unit.move;
    unit.acted = false;
    state.cursor = { x: unit.x, y: unit.y };
  }
  return activeUnit(state);
}

function place(specId, x, y, hp) {
  const unit = state.units.find((u) => u.spec.id === specId);
  if (unit) { unit.x = x; unit.y = y; if (hp) unit.hp = hp; }
  return unit;
}

function setupShot(name) {
  if (name === 'cover') {
    startMap(state, 0);
    place('nakhoda', 4, 4); place('pendayung', 5, 3); place('sumpit', 4, 6);
    place('dukun', 3, 5); place('mesin', 5, 6); place('penjaga', 4, 2, 17);
    const pirates = state.units.filter((u) => u.side === 'pirate');
    [[8, 2], [9, 4], [8, 6], [7, 4], [9, 7]].forEach(([x, y], i) => {
      pirates[i].x = x; pirates[i].y = y;
    });
    pirates[3].hp = 7;
    setActive('pendayung');
    const target = pirates[3];
    state.preview = { target, ...attackPreview(state, activeUnit(state), target) };
    state.log.unshift({ text: 'Pendayung Tombak readies Spear Shove beside the market boats.', kind: 'goal', round: 1 });
  } else if (name === 'play') {
    startMap(state, 0);
    state.round = 2;
    place('sumpit', 5, 4); place('nakhoda', 4, 4); place('pendayung', 5, 2);
    place('dukun', 3, 6, 9); place('mesin', 4, 7); place('penjaga', 5, 6, 15);
    const pirates = state.units.filter((u) => u.side === 'pirate');
    [[8, 4], [9, 2], [8, 7], [7, 5], [10, 6]].forEach(([x, y], i) => {
      pirates[i].x = x; pirates[i].y = y;
    });
    pirates[0].hp = 8;
    const unit = setActive('sumpit');
    unit.armed = 'poison';
    state.cursor = { x: 8, y: 4 };
    state.preview = { target: pirates[0], ...attackPreview(state, unit, pirates[0]) };
    state.log.unshift(
      { text: 'Penembak Sumpit readies Poison Dart — blue tiles are move, red ring is range 4.', kind: 'goal', round: 2 },
      { text: 'Pemanah Rawa missed Penjaga Kargo (rolled 71 vs 60% — crate/post cover -25%).', kind: 'miss', round: 2 },
      { text: 'Nakhoda aura: adjacent crew deal +1 damage.', kind: 'info', round: 2 });
  } else if (name === 'flood') {
    startMap(state, 1);
    state.round = 5;
    state.floodLevel = 2;
    prevFlood = 2;
    place('penjaga', 3, 4); place('nakhoda', 2, 3); place('pendayung', 4, 5);
    place('sumpit', 2, 6); place('dukun', 1, 5, 10); place('mesin', 3, 7, 11);
    const pirates = state.units.filter((u) => u.side === 'pirate');
    [[8, 3], [7, 5], [9, 6], [8, 1], [10, 4], [7, 7]].forEach(([x, y], i) => {
      if (pirates[i]) { pirates[i].x = x; pirates[i].y = y; }
    });
    pirates[0].hp = 5;
    state.cargo[0].state = 'lost';
    state.cargoLost = 1;
    state.cargo[1].state = 'carried';
    const guard = state.units.find((u) => u.spec.id === 'penjaga');
    state.cargo[1].carrierId = guard.uid;
    guard.carrying = state.cargo[1].id;
    state.cargo[2].x = 5; state.cargo[2].y = 4;
    setActive('penjaga');
    floater(state, 6, 2, 'FLOOD LEVEL 2', '#7fd4ff');
    floater(state, 3, 4, 'CARGO!', '#ffd166');
    state.log.unshift(
      { text: 'THE FLOOD RISES to level 2! Docks drown — Rattan bales sank. Cargo lost 1/2.', kind: 'flood', round: 5 },
      { text: 'Penjaga Kargo carries Bajakah roots to the ferry deck.', kind: 'goal', round: 5 },
      { text: 'Pembakar Perahu splashes fire on clustered crew.', kind: 'bad', round: 5 });
  } else if (name === 'upgrade') {
    startMap(state, 0);
    state.ownedUpgrades = ['hull'];
    state.cargoSaved = 2;
    state.totalSaved = 2;
    state.message = 'Every pirate is driven off the dock.';
    state.upgradeChoices = [
      { id: 'oars', name: 'Long Dayung Oars', text: 'All crew +1 move.' },
      { id: 'darts', name: 'Ipoh Poison Darts', text: 'Sumpit +2 damage, poison lasts 3 rounds.' },
      { id: 'sandbags', name: 'Sandbag Bund', text: 'The flood rises one round later on every map.' },
    ];
    state.screen = 'upgrade';
  }
}

if (shot) setupShot(shot);
requestAnimationFrame(frame);

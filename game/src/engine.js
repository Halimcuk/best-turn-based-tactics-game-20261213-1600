// KAHAYAN FERRY LEDGER — rules engine: grid, initiative turn order, movement,
// cover and hit preview, cargo rescue, the rising flood, pirate AI, upgrades.
import { GRID_W, GRID_H, CREW_CLASSES, PIRATE_TYPES, HAZARDS, UPGRADES, MAPS, TERRAIN } from './data.js';

export const key = (x, y) => x + ',' + y;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const hazardById = Object.fromEntries(HAZARDS.map((h) => [h.id, h]));

export function makeRng(seed) {
  let s = (seed >>> 0) || 123456789;
  return () => {
    s ^= s << 13; s ^= s >>> 17; s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

export function newCampaign(seed = 7) {
  return {
    screen: 'title', seed, rng: makeRng(seed),
    mapIndex: 0, round: 1, floodLevel: 0, turnIdx: 0, order: [],
    tiles: [], units: [], cargo: [], log: [], floaters: [],
    ownedUpgrades: [], upgradeChoices: [], cargoSaved: 0, cargoLost: 0,
    totalSaved: 0, kills: 0, message: '', busy: false, hover: null,
    cursor: { x: 3, y: 4 }, preview: null, abilityMode: null, lastEvent: '',
  };
}

function log(state, text, kind = 'info') {
  state.log.unshift({ text, kind, round: state.round });
  state.log = state.log.slice(0, 30);
  state.lastEvent = text;
}

export function floater(state, x, y, text, color = '#fff') {
  state.floaters.push({ x, y, text, color, born: performance.now() });
}

export function tileAt(state, x, y) {
  if (x < 0 || y < 0 || x >= GRID_W || y >= GRID_H) return null;
  return state.tiles[y][x];
}

export function unitAt(state, x, y) {
  return state.units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function cargoAt(state, x, y) {
  return state.cargo.find((c) => c.state === 'waiting' && c.x === x && c.y === y) || null;
}

export function effectiveElev(tile) {
  const base = TERRAIN[tile.ch].elev;
  return tile.hazard && tile.hazard.kind === 'early' ? base - 1 : base;
}

export function isFlooded(state, tile) {
  return effectiveElev(tile) <= state.floodLevel && tile.ch !== '=';
}

export function floodsNext(state, tile) {
  // The flood caps at level 2: dry bank (elevation 3) and the ferry never drown.
  return !isFlooded(state, tile) && effectiveElev(tile) <= Math.min(2, state.floodLevel + 1) && tile.ch !== '=';
}

export function floodLevelFor(state, round) {
  const delay = state.ownedUpgrades.includes('sandbags') ? 1 : 0;
  return Math.min(2, Math.max(0, Math.floor((round - 1 - delay) / 2)));
}

function makeUnit(state, spec, side, x, y, index) {
  const up = state.ownedUpgrades;
  let maxHp = spec.hp, move = spec.move, dmg = spec.dmg;
  if (side === 'crew') {
    if (up.includes('hull')) maxHp += 4;
    if (up.includes('oars')) move += 1;
    if (spec.id === 'sumpit' && up.includes('darts')) dmg += 2;
    if (spec.id === 'pendayung' && up.includes('spear')) dmg += 3;
  }
  return {
    uid: side + '-' + spec.id + '-' + index, spec, side, x, y,
    hp: maxHp, maxHp, move, range: spec.range, dmg, speed: spec.speed,
    alive: true, moveLeft: move, acted: false, cooldown: 0,
    poison: 0, poisonRounds: 0, carrying: null, bonusMove: 0,
    shielded: false, armed: null, anim: null, flash: 0,
  };
}

export function startMap(state, mapIndex) {
  const map = MAPS[mapIndex];
  state.mapIndex = mapIndex;
  state.map = map;
  state.round = 1;
  state.floodLevel = floodLevelFor(state, 1);
  state.cargoSaved = 0;
  state.cargoLost = 0;
  state.abilityMode = null;
  state.preview = null;
  state.tiles = map.rows.map((row, y) => [...row].map((ch, x) => ({ ch, x, y, hazard: null })));
  for (const [id, x, y] of map.hazards) {
    const tile = tileAt(state, x, y);
    if (tile) tile.hazard = hazardById[id];
  }
  state.units = [];
  CREW_CLASSES.forEach((spec, i) => {
    const [x, y] = map.crew[i];
    state.units.push(makeUnit(state, spec, 'crew', x, y, i));
  });
  map.pirates.forEach(([type, x, y], i) => {
    const spec = PIRATE_TYPES.find((p) => p.id === type);
    state.units.push(makeUnit(state, spec, 'pirate', x, y, i));
  });
  state.cargo = map.cargo.map(([x, y], i) => ({
    id: 'cargo-' + i, x, y, hp: 6, maxHp: 6, state: 'waiting', carrierId: null,
    label: ['Rattan bales', 'Bajakah roots', 'Rice sacks'][i % 3],
  }));
  state.log = [];
  log(state, map.name + ' — ' + map.sub + '. Save 2 of 3 cargo before the flood, or drive off every pirate.', 'goal');
  log(state, 'Flood level 0: the river. Swamp drowns in round 3, docks in round 5.', 'flood');
  beginRound(state, true);
  state.screen = 'play';
  return state;
}

export function activeUnit(state) {
  const uid = state.order[state.turnIdx];
  return state.units.find((u) => u.uid === uid && u.alive) || null;
}

function beginRound(state, first = false) {
  const newLevel = floodLevelFor(state, state.round);
  if (!first && newLevel > state.floodLevel) {
    state.floodLevel = newLevel;
    applyFlood(state);
  }
  for (const u of state.units) {
    if (u.cooldown > 0) u.cooldown -= 1;
    u.bonusMove = 0;
  }
  // Initiative: fastest first; crew wins ties so the player opens most rounds.
  state.order = state.units.filter((u) => u.alive)
    .sort((a, b) => b.speed - a.speed || (a.side === b.side ? 0 : a.side === 'crew' ? -1 : 1))
    .map((u) => u.uid);
  state.turnIdx = 0;
  startActivation(state);
}

function startActivation(state) {
  let unit = activeUnit(state);
  while (unit && !unit.alive) { state.turnIdx += 1; unit = activeUnit(state); }
  if (!unit) return;
  unit.shielded = unit.side === 'crew' && unit.spec.id === 'penjaga' ? false : unit.shielded;
  const carryingSlow = unit.carrying && unit.spec.id !== 'penjaga' && !state.ownedUpgrades.includes('boots');
  unit.moveLeft = Math.max(1, unit.move + unit.bonusMove - (carryingSlow ? 1 : 0));
  unit.acted = false;
  unit.armed = null;
  state.abilityMode = null;
  state.preview = null;
  state.cursor = { x: unit.x, y: unit.y };
  if (unit.poisonRounds > 0) {
    unit.poisonRounds -= 1;
    damageUnit(state, unit, unit.poison, 'poison');
    log(state, unit.spec.name + ' suffers ' + unit.poison + ' poison damage.', 'hit');
    if (!unit.alive) { advanceTurn(state); return; }
  }
  const tile = tileAt(state, unit.x, unit.y);
  if (tile && tile.hazard && tile.hazard.kind === 'storm') {
    damageUnit(state, unit, 2, 'lightning');
    log(state, 'Petir Rawa strikes ' + unit.spec.name + ' for 2.', 'hit');
  }
}

export function endActivation(state) {
  const unit = activeUnit(state);
  if (!unit || state.screen !== 'play') return;
  const tile = tileAt(state, unit.x, unit.y);
  if (tile && isFlooded(state, tile) && tile.ch !== '~') {
    damageUnit(state, unit, 2, 'floodwater');
    log(state, unit.spec.name + ' ends in floodwater: 2 damage.', 'flood');
    floater(state, unit.x, unit.y, '-2 flood', '#7fd4ff');
  }
  if (tile && tile.hazard && (tile.hazard.kind === 'bite')) {
    damageUnit(state, unit, tile.hazard.id === 'buaya' ? 3 : 2, tile.hazard.name);
    log(state, tile.hazard.name + ' bites ' + unit.spec.name + '.', 'hit');
  }
  advanceTurn(state);
}

function advanceTurn(state) {
  if (checkEnd(state)) return;
  state.turnIdx += 1;
  while (state.turnIdx < state.order.length) {
    const u = state.units.find((x) => x.uid === state.order[state.turnIdx]);
    if (u && u.alive) break;
    state.turnIdx += 1;
  }
  if (state.turnIdx >= state.order.length) {
    state.round += 1;
    if (state.round > state.map.rounds) { finishByRounds(state); return; }
    log(state, 'Round ' + state.round + ' of ' + state.map.rounds + '. Flood level ' + floodLevelFor(state, state.round) + '.', 'round');
    beginRound(state);
    checkEnd(state);
    return;
  }
  startActivation(state);
}

function applyFlood(state) {
  log(state, 'THE FLOOD RISES to level ' + state.floodLevel + '! Low tiles drown.', 'flood');
  floater(state, 6, 0, 'FLOOD RISES', '#7fd4ff');
  for (const c of state.cargo) {
    if (c.state === 'waiting' && isFlooded(state, tileAt(state, c.x, c.y))) {
      c.state = 'lost';
      state.cargoLost += 1;
      log(state, c.label + ' sank with the dock! Cargo lost ' + state.cargoLost + '/2.', 'bad');
      floater(state, c.x, c.y, 'CARGO SANK', '#ff6b5e');
    }
  }
  for (const u of state.units) {
    if (!u.alive) continue;
    const tile = tileAt(state, u.x, u.y);
    if (isFlooded(state, tile) && tile.ch !== '~' && tile.ch !== '=') {
      damageUnit(state, u, 3, 'rising flood');
      log(state, u.spec.name + ' is caught by rising water: 3 damage.', 'flood');
      floater(state, u.x, u.y, '-3 flood', '#7fd4ff');
    }
  }
}

export function moveCost(state, unit, tile) {
  const t = TERRAIN[tile.ch];
  if (!t.passable) return 99;
  if (tile.hazard && tile.hazard.kind === 'block') return 99;
  let cost = t.cost;
  if (isFlooded(state, tile) && tile.ch !== '~') cost = unit.spec.id === 'pendayung' ? 1 : 3;
  if (tile.hazard && tile.hazard.kind === 'slow') cost += 2;
  return cost;
}

// Dijkstra over the grid; returns Map key -> {cost, prev}
export function reachable(state, unit) {
  const seen = new Map([[key(unit.x, unit.y), { cost: 0, prev: null, x: unit.x, y: unit.y }]]);
  const queue = [{ x: unit.x, y: unit.y, cost: 0 }];
  while (queue.length) {
    queue.sort((a, b) => a.cost - b.cost);
    const cur = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      const tile = tileAt(state, x, y);
      if (!tile) continue;
      const step = moveCost(state, unit, tile);
      if (step >= 99) continue;
      const occupant = unitAt(state, x, y);
      if (occupant && occupant.uid !== unit.uid) continue;
      const cost = cur.cost + step;
      if (cost > unit.moveLeft) continue;
      const k = key(x, y);
      if (!seen.has(k) || cost < seen.get(k).cost) {
        seen.set(k, { cost, prev: key(cur.x, cur.y), x, y });
        queue.push({ x, y, cost });
      }
    }
  }
  return seen;
}

export function pathTo(reach, x, y) {
  const path = [];
  let k = key(x, y);
  while (k) {
    const node = reach.get(k);
    if (!node) break;
    path.unshift({ x: node.x, y: node.y });
    k = node.prev;
  }
  return path;
}

export function moveUnit(state, unit, x, y) {
  const reach = reachable(state, unit);
  const node = reach.get(key(x, y));
  if (!node || node.cost === 0) return false;
  const from = { x: unit.x, y: unit.y };
  unit.moveLeft -= node.cost;
  unit.x = x; unit.y = y;
  unit.anim = { fromX: from.x, fromY: from.y, born: performance.now(), dur: 260 };
  const tile = tileAt(state, x, y);
  log(state, unit.spec.name + ' moves to ' + TERRAIN[tile.ch].name + ' (' + unit.moveLeft + ' move left).');
  // Hazard effects on entry.
  if (tile.hazard) {
    const hz = tile.hazard;
    if (hz.kind === 'sting') {
      damageUnit(state, unit, hz.id === 'lebah' ? 2 : 1, hz.name);
      log(state, hz.name + ' hurts ' + unit.spec.name + '.', 'hit');
      floater(state, x, y, hz.name, '#ffd166');
    } else if (hz.kind === 'push' || hz.kind === 'pull') {
      const nx = hz.kind === 'push' ? x : Math.max(0, x - 1);
      const ny = hz.kind === 'push' ? Math.min(GRID_H - 1, y + 1) : y;
      const dest = tileAt(state, nx, ny);
      if (dest && TERRAIN[dest.ch].passable && !unitAt(state, nx, ny) && (nx !== x || ny !== y)) {
        unit.x = nx; unit.y = ny;
        log(state, hz.name + ' drags ' + unit.spec.name + ' to a new tile!', 'flood');
        floater(state, nx, ny, hz.name, '#7fd4ff');
      }
    } else if (hz.kind === 'slow') {
      log(state, 'Lumpur Hisap sucks at ' + unit.spec.name + "'s feet.", 'info');
    }
  }
  // Cargo pickup and delivery.
  if (unit.side === 'crew' && !unit.carrying) {
    const c = cargoAt(state, unit.x, unit.y);
    if (c) {
      c.state = 'carried'; c.carrierId = unit.uid; unit.carrying = c.id;
      log(state, unit.spec.name + ' picks up ' + c.label + '. Carry it to the ferry deck (left).', 'goal');
      floater(state, unit.x, unit.y, 'CARGO!', '#ffd166');
      state.justPickedUp = true;
    }
  }
  const here = tileAt(state, unit.x, unit.y);
  if (unit.carrying && here.ch === '=') {
    const c = state.cargo.find((k) => k.id === unit.carrying);
    if (c) {
      c.state = 'saved'; c.carrierId = null; unit.carrying = null;
      state.cargoSaved += 1; state.totalSaved += 1;
      log(state, c.label + ' is safe aboard the ferry! Cargo saved ' + state.cargoSaved + '/3.', 'goal');
      floater(state, unit.x, unit.y, 'CARGO SAVED', '#9be15d');
      state.justDelivered = true;
    }
  }
  checkEnd(state);
  return true;
}

export function hasCover(state, unit) {
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const tile = tileAt(state, unit.x + dx, unit.y + dy);
    if (tile && (TERRAIN[tile.ch].cover || (tile.hazard && tile.hazard.kind === 'block'))) return true;
  }
  return false;
}

export function attackPreview(state, attacker, target) {
  const d = dist(attacker, target);
  let hit = 85;
  const notes = [];
  if (d > 1 && hasCover(state, target)) { hit -= 25; notes.push('crate/post cover -25%'); }
  const atkTile = tileAt(state, attacker.x, attacker.y);
  if (atkTile.hazard && atkTile.hazard.kind === 'fog') {
    const penalty = atkTile.hazard.id === 'kabut' ? 20 : 15;
    hit -= penalty; notes.push(atkTile.hazard.name + ' -' + penalty + '%');
  }
  let dmg = attacker.dmg;
  const nakhoda = state.units.find((u) => u.alive && u.side === 'crew' && u.spec.id === 'nakhoda');
  if (attacker.side === 'crew' && nakhoda && attacker.spec.id !== 'nakhoda' && dist(attacker, nakhoda) === 1) {
    dmg += 1; notes.push('Nakhoda aura +1 dmg');
  }
  if (target.shielded) { dmg = Math.max(1, dmg - 3); notes.push('Shield Wall -3 dmg'); }
  if (target.side === 'crew' && state.ownedUpgrades.includes('plates') && hasCover(state, target)) {
    dmg = Math.max(1, dmg - 2); notes.push('plate armor -2 dmg');
  }
  const tgtTile = tileAt(state, target.x, target.y);
  if (attacker.spec.id === 'pembakar' && tgtTile.hazard && tgtTile.hazard.kind === 'oil') {
    dmg *= 2; notes.push('spilled oil: fire x2');
  }
  hit = Math.max(35, Math.min(95, hit));
  return { hit, dmg, notes, inRange: d <= attacker.range && d >= 1 };
}

export function damageUnit(state, unit, amount, source) {
  if (!unit.alive) return;
  unit.hp -= amount;
  unit.flash = performance.now();
  if (unit.hp <= 0) {
    unit.hp = 0;
    unit.alive = false;
    if (unit.carrying) {
      const c = state.cargo.find((k) => k.id === unit.carrying);
      if (c) { c.state = 'waiting'; c.x = unit.x; c.y = unit.y; c.carrierId = null; }
      unit.carrying = null;
      log(state, 'The cargo drops where ' + unit.spec.name + ' fell!', 'bad');
    }
    if (unit.side === 'pirate') state.kills += 1;
    log(state, unit.spec.name + ' is down (' + source + ').', unit.side === 'crew' ? 'bad' : 'goal');
    floater(state, unit.x, unit.y, 'DOWN', '#ff6b5e');
  }
}

export function attackUnit(state, attacker, target) {
  const preview = attackPreview(state, attacker, target);
  if (!preview.inRange || attacker.acted) return null;
  attacker.acted = true;
  attacker.anim = { fromX: attacker.x, fromY: attacker.y, lungeX: target.x, lungeY: target.y, born: performance.now(), dur: 240 };
  const roll = Math.floor(state.rng() * 100) + 1;
  const hit = roll <= preview.hit;
  let result;
  if (hit) {
    damageUnit(state, target, preview.dmg, attacker.spec.name);
    floater(state, target.x, target.y, '-' + preview.dmg, '#ffb3ab');
    log(state, attacker.spec.name + ' hits ' + target.spec.name + ' for ' + preview.dmg +
      ' (rolled ' + roll + ' vs ' + preview.hit + '%).', 'hit');
    if (attacker.armed === 'poison' && target.alive) {
      target.poison = 2;
      target.poisonRounds = state.ownedUpgrades.includes('darts') ? 3 : 2;
      log(state, target.spec.name + ' is poisoned by ipoh sap.', 'hit');
      floater(state, target.x, target.y, 'POISON', '#9be15d');
    }
    if (attacker.armed === 'shove' && target.alive) {
      const dx = Math.sign(target.x - attacker.x), dy = Math.sign(target.y - attacker.y);
      const nx = target.x + dx, ny = target.y + dy;
      const dest = tileAt(state, nx, ny);
      if (dest && TERRAIN[dest.ch].passable && !unitAt(state, nx, ny)) {
        target.x = nx; target.y = ny;
        log(state, 'Spear Shove pushes ' + target.spec.name + ' back!', 'hit');
        floater(state, nx, ny, 'SHOVED', '#ffd166');
      }
    }
    if (attacker.spec.id === 'pembakar') {
      for (const other of state.units) {
        if (other.alive && other.uid !== target.uid && other.side !== attacker.side && dist(other, target) === 1) {
          damageUnit(state, other, 2, 'fire splash');
          floater(state, other.x, other.y, '-2 fire', '#ffb26b');
          log(state, 'Fire splashes onto ' + other.spec.name + ' for 2.', 'hit');
        }
      }
    }
    result = { hit: true, dmg: preview.dmg };
  } else {
    const why = preview.notes.length ? preview.notes.join(', ') : 'a clean dodge';
    floater(state, target.x, target.y, 'MISS', '#e8e3d9');
    log(state, attacker.spec.name + ' misses ' + target.spec.name + ' (rolled ' + roll +
      ' vs ' + preview.hit + '% — ' + why + ').', 'miss');
    result = { hit: false, dmg: 0 };
  }
  attacker.armed = null;
  checkEnd(state);
  return result;
}

export function healUnit(state, healer, target) {
  if (healer.acted || dist(healer, target) > 3) return false;
  const amount = 7 + (state.ownedUpgrades.includes('herbs') ? 4 : 0);
  const healed = Math.min(amount, target.maxHp - target.hp);
  target.hp += healed;
  healer.acted = true;
  floater(state, target.x, target.y, '+' + healed + ' HP', '#9be15d');
  log(state, healer.spec.name + ' heals ' + target.spec.name + ' for ' + healed + ' HP.', 'goal');
  return true;
}

export function useAbility(state, unit) {
  if (unit.cooldown > 0 || unit.acted) return null;
  const id = unit.spec.id;
  if (id === 'nakhoda') {
    const bonus = state.ownedUpgrades.includes('horn') ? 3 : 2;
    let count = 0;
    for (const ally of state.units) {
      if (ally.alive && ally.side === 'crew' && ally.uid !== unit.uid && dist(ally, unit) === 1) {
        ally.bonusMove += bonus; ally.moveLeft += bonus; count += 1;
        floater(state, ally.x, ally.y, '+' + bonus + ' move', '#ffd166');
      }
    }
    unit.cooldown = state.ownedUpgrades.includes('horn') ? 1 : 3;
    unit.acted = true;
    log(state, 'Nakhoda blows the ferry horn: ' + count + ' adjacent crew gain +' + bonus + ' move.', 'goal');
    return 'horn';
  }
  if (id === 'pendayung' || id === 'sumpit') {
    unit.armed = id === 'pendayung' ? 'shove' : 'poison';
    unit.cooldown = id === 'pendayung' ? 2 : 3;
    log(state, unit.spec.name + ' readies ' + unit.spec.ability + ' — now attack.', 'goal');
    return 'armed';
  }
  if (id === 'mesin') {
    state.abilityMode = 'build';
    log(state, 'Tukang Mesin: click an adjacent empty tile to build crate cover.', 'goal');
    return 'build';
  }
  if (id === 'penjaga') {
    let count = 0;
    for (const ally of state.units) {
      if (ally.alive && ally.side === 'crew' && dist(ally, unit) <= 1) { ally.shielded = true; count += 1; }
    }
    unit.cooldown = 3;
    unit.acted = true;
    log(state, 'Penjaga Kargo raises Shield Wall over ' + count + ' crew (-3 damage taken).', 'goal');
    return 'shield';
  }
  if (id === 'dukun') {
    log(state, 'Dukun Sungai: click a wounded ally within range 3 to heal.', 'goal');
    return 'heal-hint';
  }
  return null;
}

export function buildCrate(state, unit, x, y) {
  const tile = tileAt(state, x, y);
  if (!tile || dist(unit, { x, y }) !== 1 || unitAt(state, x, y) || cargoAt(state, x, y)) return false;
  if (!TERRAIN[tile.ch].passable || isFlooded(state, tile)) return false;
  tile.ch = 'C';
  tile.hazard = null;
  unit.cooldown = 3;
  unit.acted = true;
  state.abilityMode = null;
  floater(state, x, y, 'COVER', '#ffd166');
  log(state, 'Tukang Mesin builds crate cover. Ranged shots at neighbours lose 25% hit.', 'goal');
  return true;
}

// Pirate AI: hunt cargo carriers first (chief), otherwise the nearest crew;
// archers keep range, burners splash clustered crew, raiders smash loose cargo.
export function runPirateTurn(state, unit) {
  const crew = state.units.filter((u) => u.alive && u.side === 'crew');
  if (!crew.length) return;
  const carrier = crew.find((u) => u.carrying);
  let target = null;
  if (unit.spec.id === 'kepala' && carrier) target = carrier;
  else {
    target = crew.slice().sort((a, b) =>
      (dist(unit, a) + (a.carrying ? -3 : 0) + a.hp * 0.05) -
      (dist(unit, b) + (b.carrying ? -3 : 0) + b.hp * 0.05))[0];
  }
  const inRangeNow = crew.filter((u) => dist(unit, u) <= unit.range)
    .sort((a, b) => a.hp - b.hp)[0];
  if (!inRangeNow) {
    const reach = reachable(state, unit);
    let best = null;
    for (const node of reach.values()) {
      const d = Math.abs(node.x - target.x) + Math.abs(node.y - target.y);
      const canHit = d <= unit.range && d >= 1;
      const coverBonus = hasCover(state, { x: node.x, y: node.y }) ? 0.6 : 0;
      const floodPenalty = isFlooded(state, tileAt(state, node.x, node.y)) ? 2 : 0;
      const score = (canHit ? 0 : 100) + d - coverBonus + floodPenalty + node.cost * 0.01;
      if (!best || score < best.score) best = { ...node, score };
    }
    if (best && (best.x !== unit.x || best.y !== unit.y)) moveUnit(state, unit, best.x, best.y);
  }
  if (!unit.alive || state.screen !== 'play') return;
  const targets = state.units.filter((u) => u.alive && u.side === 'crew' && dist(unit, u) <= unit.range)
    .sort((a, b) => (b.carrying ? 1 : 0) - (a.carrying ? 1 : 0) || a.hp - b.hp);
  if (targets.length) {
    attackUnit(state, unit, targets[0]);
    return;
  }
  // No crew in reach: smash loose cargo next door.
  const loose = state.cargo.find((c) => c.state === 'waiting' && dist(unit, c) === 1);
  if (loose && !unit.acted) {
    unit.acted = true;
    loose.hp -= unit.dmg;
    floater(state, loose.x, loose.y, '-' + unit.dmg + ' cargo', '#ffb3ab');
    log(state, unit.spec.name + ' smashes ' + loose.label + ' (' + Math.max(0, loose.hp) + ' HP left).', 'bad');
    if (loose.hp <= 0) {
      loose.state = 'lost';
      state.cargoLost += 1;
      log(state, loose.label + ' is smashed apart! Cargo lost ' + state.cargoLost + '/2.', 'bad');
    }
    checkEnd(state);
  }
}

function finishByRounds(state) {
  if (state.cargoSaved >= 2) winMap(state, 'The ferry casts off at the round limit with ' + state.cargoSaved + ' cargo safe.');
  else loseMap(state, 'The flood took the market. Only ' + state.cargoSaved + ' cargo reached the ferry.');
}

export function checkEnd(state) {
  if (state.screen !== 'play') return true;
  const crewAlive = state.units.some((u) => u.alive && u.side === 'crew');
  const piratesAlive = state.units.some((u) => u.alive && u.side === 'pirate');
  if (!crewAlive) { loseMap(state, 'The whole crew is down. The river keeps the ledger.'); return true; }
  if (state.cargoLost >= 2) { loseMap(state, 'Two cargo loads are gone. The market ledger is ruined.'); return true; }
  if (!piratesAlive) { winMap(state, 'Every pirate is driven off the dock.'); return true; }
  if (state.cargoSaved >= 3) { winMap(state, 'All three cargo loads are aboard. The ferry departs early!'); return true; }
  return false;
}

function winMap(state, reason) {
  state.message = reason;
  if (state.mapIndex >= MAPS.length - 1) {
    state.screen = 'campaign';
    log(state, 'Campaign won: the Kahayan ledger is balanced.', 'goal');
  } else {
    const pool = UPGRADES.filter((u) => !state.ownedUpgrades.includes(u.id));
    const start = (state.mapIndex * 3) % pool.length;
    state.upgradeChoices = [0, 1, 2].map((i) => pool[(start + i) % pool.length]);
    state.screen = 'upgrade';
    log(state, 'Map won. Choose one cargo upgrade.', 'goal');
  }
}

function loseMap(state, reason) {
  state.message = reason;
  state.screen = 'lose';
  log(state, reason, 'bad');
}

export function chooseUpgrade(state, upgradeId) {
  if (!state.ownedUpgrades.includes(upgradeId)) state.ownedUpgrades.push(upgradeId);
  const up = UPGRADES.find((u) => u.id === upgradeId);
  log(state, 'Upgrade fitted: ' + up.name + ' — ' + up.text, 'goal');
  startMap(state, state.mapIndex + 1);
}

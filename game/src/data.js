// KAHAYAN FERRY LEDGER — static game data: crew classes, pirate types,
// the 14 named river hazards, the 9 cargo upgrades and the 5 campaign maps.
// Terrain legend for map rows (12 wide x 9 tall):
//   ~ river water      = ferry deck (cargo delivery zone)
//   d wooden dock      m floating-market boat deck
//   s swamp            . dry bank / village ground
//   C cargo crate (cover, blocks movement)
//   P dock post (cover, blocks movement)
//   T mangrove tree (cover, blocks movement)
// Elevation is derived from terrain: water 0, swamp 1, dock/market 2, bank 3.
// The flood rises one level every two rounds and drowns every tile whose
// elevation is at or below the flood level.

export const GRID_W = 12;
export const GRID_H = 9;

export const CREW_CLASSES = [
  {
    id: 'nakhoda', name: 'Nakhoda', role: 'Ferry captain', glyph: 'N',
    hp: 18, move: 4, range: 1, dmg: 6, speed: 7, color: '#f2b134', dark: '#8a5a12',
    ability: 'Rally', abilityText: 'Adjacent crew gain +2 move this round. Cooldown 3.',
    trait: 'Aura: adjacent crew deal +1 damage.',
  },
  {
    id: 'pendayung', name: 'Pendayung Tombak', role: 'Spear rower', glyph: 'T',
    hp: 16, move: 5, range: 1, dmg: 7, speed: 9, color: '#3fa7d6', dark: '#1d5a78',
    ability: 'Spear Shove', abilityText: 'Next hit pushes the pirate 1 tile. Cooldown 2.',
    trait: 'Swims flooded tiles at no extra cost.',
  },
  {
    id: 'sumpit', name: 'Penembak Sumpit', role: 'Blowpipe hunter', glyph: 'S',
    hp: 12, move: 4, range: 4, dmg: 5, speed: 8, color: '#7bc950', dark: '#3d6b24',
    ability: 'Poison Dart', abilityText: 'Next hit poisons: 2 damage for 2 rounds. Cooldown 3.',
    trait: 'Long range 4, fragile up close.',
  },
  {
    id: 'dukun', name: 'Dukun Sungai', role: 'River healer', glyph: 'D',
    hp: 13, move: 4, range: 3, dmg: 3, speed: 6, color: '#c77dbb', dark: '#6e3a66',
    ability: 'River Blessing', abilityText: 'Heal an ally in range 3 for 7 HP instead of attacking.',
    trait: 'Click a wounded ally to heal.',
  },
  {
    id: 'mesin', name: 'Tukang Mesin', role: 'Engine mechanic', glyph: 'M',
    hp: 15, move: 4, range: 2, dmg: 6, speed: 5, color: '#e4572e', dark: '#7d2c12',
    ability: 'Build Crate Cover', abilityText: 'Place a crate on an adjacent empty tile. Cooldown 3.',
    trait: 'Wrench throws hit for 6 at range 2.',
  },
  {
    id: 'penjaga', name: 'Penjaga Kargo', role: 'Cargo guard', glyph: 'K',
    hp: 20, move: 3, range: 1, dmg: 5, speed: 4, color: '#e8e3d9', dark: '#6b6252',
    ability: 'Shield Wall', abilityText: 'Adjacent allies take 3 less damage until your next turn. Cooldown 3.',
    trait: 'Carries cargo with no move penalty.',
  },
];

export const PIRATE_TYPES = [
  {
    id: 'parang', name: 'Perompak Parang', role: 'Machete raider', glyph: 'p',
    hp: 12, move: 4, range: 1, dmg: 5, speed: 6, color: '#b03030', dark: '#5e1414',
    trait: 'Charges the nearest crew member.',
  },
  {
    id: 'pemanah', name: 'Pemanah Rawa', role: 'Swamp archer', glyph: 'a',
    hp: 10, move: 4, range: 3, dmg: 4, speed: 8, color: '#8e44ad', dark: '#4a235a',
    trait: 'Shoots from behind crates.',
  },
  {
    id: 'pembakar', name: 'Pembakar Perahu', role: 'Boat burner', glyph: 'b',
    hp: 11, move: 3, range: 2, dmg: 4, speed: 5, color: '#d35400', dark: '#6e2c00',
    trait: 'Fire pots splash 2 damage to neighbours.',
  },
  {
    id: 'kepala', name: 'Kepala Perompak', role: 'Pirate chief', glyph: '!',
    hp: 26, move: 4, range: 1, dmg: 8, speed: 7, color: '#641e16', dark: '#2b0a06',
    trait: 'Hunts whoever carries cargo.',
  },
];

// All 14 named river hazards. Each map activates a subset on real tiles.
export const HAZARDS = [
  { id: 'arus', name: 'Arus Deras', icon: '≋', text: 'Strong current pushes you 1 tile downstream.', kind: 'push' },
  { id: 'buaya', name: 'Buaya Muara', icon: '▲', text: 'A crocodile bites for 3 if you end beside it.', kind: 'bite' },
  { id: 'lumpur', name: 'Lumpur Hisap', icon: '◍', text: 'Sucking mud: entering costs +2 move.', kind: 'slow' },
  { id: 'pusaran', name: 'Pusaran Air', icon: '◎', text: 'Whirlpool drags you 1 tile toward the river.', kind: 'pull' },
  { id: 'kabut', name: 'Kabut Pagi', icon: '☁', text: 'Morning fog: shots from here lose 20% hit.', kind: 'fog' },
  { id: 'akar', name: 'Akar Bakau', icon: '♣', text: 'Mangrove roots block the tile, give cover.', kind: 'block' },
  { id: 'kayu', name: 'Kayu Hanyut', icon: '═', text: 'Driftwood log: cover, blocks movement.', kind: 'block' },
  { id: 'lebah', name: 'Lebah Hutan', icon: '✦', text: 'Forest bees sting for 2 when you enter.', kind: 'sting' },
  { id: 'pasang', name: 'Pasang Naik', icon: '↟', text: 'This tile floods one round earlier.', kind: 'early' },
  { id: 'ombak', name: 'Ombak Kapal', icon: '∿', text: 'Ship wake: ranged shots lose 15% hit.', kind: 'fog' },
  { id: 'tawon', name: 'Sarang Tawon', icon: '⬢', text: 'Wasp nest: 2 damage to anyone ending adjacent.', kind: 'bite' },
  { id: 'duri', name: 'Duri Rotan', icon: '✕', text: 'Rattan thorns: entering costs 1 HP.', kind: 'sting' },
  { id: 'minyak', name: 'Minyak Tumpah', icon: '●', text: 'Spilled oil: fire damage here is doubled.', kind: 'oil' },
  { id: 'petir', name: 'Petir Rawa', icon: 'ϟ', text: 'Swamp lightning: tallest unit nearby takes 2 each round.', kind: 'storm' },
];

export const UPGRADES = [
  { id: 'hull', name: 'Ironwood Hull', text: 'All crew +4 max HP and heal 4.' },
  { id: 'oars', name: 'Long Dayung Oars', text: 'All crew +1 move.' },
  { id: 'darts', name: 'Ipoh Poison Darts', text: 'Sumpit +2 damage, poison lasts 3 rounds.' },
  { id: 'herbs', name: 'Bajakah Herbs', text: 'Dukun heals +4 more.' },
  { id: 'boots', name: 'Cargo Boots', text: 'Carrying cargo no longer slows anyone.' },
  { id: 'plates', name: 'Crate Plate Armor', text: 'Crew beside cover take 2 less damage.' },
  { id: 'horn', name: 'Brass Ferry Horn', text: 'Rally cooldown 1, grants +3 move.' },
  { id: 'spear', name: 'Steel-Tip Tombak', text: 'Pendayung +3 damage.' },
  { id: 'sandbags', name: 'Sandbag Bund', text: 'The flood rises one round later on every map.' },
];

const M = (name, sub, rounds, rows, crew, pirates, cargo, hazards) =>
  ({ name, sub, rounds, rows, crew, pirates, cargo, hazards });

export const MAPS = [
  M('Pasar Terapung Flamboyan', 'Palangka Raya · dawn market', 10, [
    '==~~ddmmss..',
    '==~~dCmmCs..',
    '==~~ddmmss.T',
    '==~~Pdmmds..',
    '==~~ddCCds..',
    '==~~dmdmss..',
    '==~~ddmmCs.T',
    '==~~Pdmmss..',
    '==~~ddmmss..',
  ],
  [[1, 1], [1, 4], [1, 7], [3, 2], [3, 6], [2, 4]],
  [['parang', 9, 1], ['parang', 10, 4], ['pemanah', 9, 7], ['parang', 8, 3], ['pemanah', 10, 6]],
  [[5, 1], [5, 4], [6, 7]],
  [['arus', 2, 3], ['buaya', 3, 0], ['kabut', 6, 3], ['lumpur', 8, 5], ['kayu', 7, 2], ['pasang', 4, 8]]),
  M('Dermaga Kasongan', 'Katingan River · timber wharf', 10, [
    '==~~ssdd....',
    '==~~sCdd.C..',
    '==~~ssdd....',
    '==~~Psdd.T..',
    '==~~ssCC....',
    '==~~sddd.C..',
    '==~~ssdd....',
    '==~~Psdd.T..',
    '==~~ssdd....',
  ],
  [[1, 0], [1, 3], [1, 6], [4, 4], [4, 1], [2, 7]],
  [['parang', 9, 2], ['pembakar', 8, 5], ['pemanah', 10, 0], ['parang', 9, 7], ['pemanah', 10, 4], ['parang', 8, 1]],
  [[6, 2], [6, 6], [5, 4]],
  [['pusaran', 2, 5], ['lumpur', 4, 6], ['lebah', 7, 3], ['duri', 8, 6], ['minyak', 6, 5], ['buaya', 3, 8]]),
  M('Muara Rungan', 'where the Rungan meets the Kahayan', 11, [
    '==~~~~ss....',
    '==~~mmss.C..',
    '==~~mmCs....',
    '==~~~~ss.T..',
    '==~~ddss....',
    '==~~ddCs.C..',
    '==~~~~ss....',
    '==~~mmss.T..',
    '==~~mmss....',
  ],
  [[1, 1], [1, 4], [1, 7], [4, 4], [4, 5], [2, 3]],
  [['parang', 9, 1], ['pembakar', 8, 4], ['pemanah', 10, 7], ['parang', 9, 6], ['pemanah', 10, 2], ['pembakar', 8, 7]],
  [[6, 1], [6, 5], [7, 7]],
  [['arus', 3, 0], ['pusaran', 3, 6], ['kabut', 5, 3], ['tawon', 7, 4], ['pasang', 4, 8], ['ombak', 2, 2]]),
  M('Tumbang Samba', 'upper Kahayan · rattan village', 11, [
    '==~~....ss..',
    '==~~.C..ss.T',
    '==~~....Cs..',
    '==~~P.T.ss..',
    '==~~....ss..',
    '==~~.C..Cs.T',
    '==~~....ss..',
    '==~~P...ss..',
    '==~~....ss..',
  ],
  [[1, 2], [1, 5], [1, 8], [4, 4], [3, 0], [3, 7]],
  [['parang', 9, 0], ['parang', 10, 4], ['pembakar', 8, 2], ['pemanah', 10, 8], ['parang', 9, 6], ['pemanah', 8, 5], ['pembakar', 10, 6]],
  [[7, 2], [7, 6], [6, 4]],
  [['duri', 5, 1], ['lebah', 6, 7], ['lumpur', 8, 4], ['akar', 7, 0], ['petir', 9, 3], ['buaya', 3, 3]]),
  M('Kuala Kahayan Hilir', 'the chief waits at the flood gate', 12, [
    '==~~ddmmss..',
    '==~~dCmmCs.T',
    '==~~ddmmss..',
    '==~~PdCCds..',
    '==~~ddmmss..',
    '==~~dmdmCs..',
    '==~~ddmmss.T',
    '==~~Pdmmss..',
    '==~~ddmmss..',
  ],
  [[1, 1], [1, 4], [1, 7], [3, 2], [3, 6], [2, 4]],
  [['kepala', 10, 4], ['parang', 9, 1], ['parang', 9, 7], ['pembakar', 8, 3], ['pemanah', 10, 0], ['pemanah', 10, 8], ['pembakar', 8, 5]],
  [[5, 0], [5, 4], [6, 8]],
  [['arus', 2, 6], ['buaya', 3, 4], ['kabut', 6, 2], ['minyak', 7, 4], ['pasang', 4, 0], ['petir', 8, 8]]),
];

export const TERRAIN = {
  '~': { name: 'Kahayan river', elev: 0, cost: 2, passable: true },
  '=': { name: 'Ferry deck', elev: 3, cost: 1, passable: true },
  d: { name: 'Wooden dock', elev: 2, cost: 1, passable: true },
  m: { name: 'Market boat', elev: 2, cost: 1, passable: true },
  s: { name: 'Swamp', elev: 1, cost: 2, passable: true },
  '.': { name: 'Dry bank', elev: 3, cost: 1, passable: true },
  C: { name: 'Cargo crate', elev: 2, cost: 99, passable: false, cover: true },
  P: { name: 'Dock post', elev: 2, cost: 99, passable: false, cover: true },
  T: { name: 'Mangrove', elev: 3, cost: 99, passable: false, cover: true },
};

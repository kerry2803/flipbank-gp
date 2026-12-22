// Eight original items. Comeback weighting: the further back you are, the
// stronger the draw — leaders mostly get defence, tail-enders get chaos.
export const ITEMS = [
  { id: 'gyro',    name: 'Gyro Surge',    icon: '◎', blurb: 'Instant boost, steadies your line' },
  { id: 'anchor',  name: 'Anchor Drop',   icon: '⚓', blurb: 'Heavy hazard left behind you' },
  { id: 'magnet',  name: 'Magnet Pulse',  icon: '◉', blurb: 'Drags the kart ahead toward you' },
  { id: 'mist',    name: 'Mirror Mist',   icon: '≋', blurb: 'Rivals steer mirrored for 3 s' },
  { id: 'sail',    name: 'Slipstream Sail', icon: '⛵', blurb: 'Long sail boost in clean air' },
  { id: 'lock',    name: 'Bank Lock',     icon: '▦', blurb: 'Locks the road bank in your favour' },
  { id: 'ramp',    name: 'Pocket Ramp',   icon: '⌒', blurb: 'Hop the pack with a landing boost' },
  { id: 'horn',    name: 'Echo Horn',     icon: '♪', blurb: 'Nearest rival spins exactly once' }
];

const TABLES = [
  ['anchor', 'anchor', 'lock', 'gyro'],                                   // 1st: defence
  ['anchor', 'gyro', 'lock', 'horn'],
  ['gyro', 'horn', 'magnet', 'anchor'],
  ['gyro', 'magnet', 'sail', 'horn'],
  ['sail', 'magnet', 'mist', 'gyro'],
  ['sail', 'ramp', 'mist', 'magnet'],
  ['ramp', 'sail', 'mist', 'horn'],                                        // 7th: comeback
  ['ramp', 'mist', 'sail', 'magnet']                                       // 8th: full chaos
];

export function drawItem(position, rng) {
  const table = TABLES[Math.min(7, Math.max(0, position - 1))];
  const id = table[Math.floor(rng() * table.length)];
  return ITEMS.find(i => i.id === id);
}

export function itemById(id) { return ITEMS.find(i => i.id === id); }

// Three original circuits. Each is a recipe of road pieces; every piece carries
// an opening bank (-1 left-tilt, 0 flat, +1 right-tilt) that drifting can flip.
export const SEG_LEN = 200;
export const RUMBLE = 3;

export const TRACKS = [
  {
    id: 'cinder-mesa', name: 'Cinder Mesa GP', place: 'Red-rock canyon · sunset',
    blurb: 'Stone arches, a mesa shortcut shelf and long banked sweepers.',
    sky: ['#2b4c9b', '#f2a65a', '#ffd9a0'], groundA: '#c96f3b', groundB: '#b85f31',
    roadA: '#4b4f57', roadB: '#454a52', edgeA: '#fff3d6', edgeB: '#c0392b',
    landmark: 'arch', side: 'cactus', shortcut: 'Mesa shelf: ride the pale ledge on the right of the arch straight.',
    pieces: [
      [25, 25, 25, 0, 0, 0], [30, 30, 30, 2, 12, 1], [25, 25, 25, -3, -6, -1],
      [20, 20, 20, 0, 18, 0], [35, 35, 35, 4, -14, 1], [25, 25, 25, -2, 8, -1],
      [20, 20, 20, 0, -20, 0], [30, 30, 30, -4, 10, -1], [25, 25, 25, 3, 0, 1],
      [20, 20, 20, 0, 0, 0]
    ]
  },
  {
    id: 'tideglass', name: 'Tideglass Harbor', place: 'Glass-sea docks · morning',
    blurb: 'Cranes, a lighthouse hairpin and a pier shortcut over the water.',
    sky: ['#1d6fb8', '#7fd4e8', '#e8fbff'], groundA: '#2e8f86', groundB: '#278078',
    roadA: '#3d4756', roadB: '#37404d', edgeA: '#ffffff', edgeB: '#1464a0',
    landmark: 'lighthouse', side: 'crane', shortcut: 'Pier cut: the pale dock boards on the left skip the hairpin.',
    pieces: [
      [25, 25, 25, 0, 0, 0], [25, 25, 25, -2, 6, -1], [20, 20, 20, 5, 0, 1],
      [30, 30, 30, 0, -10, 0], [25, 25, 25, 3, 14, 1], [35, 35, 35, -4, -8, -1],
      [20, 20, 20, 0, 0, 0], [30, 30, 30, 2, 10, 1], [25, 25, 25, -3, -12, -1],
      [20, 20, 20, 0, 0, 0]
    ]
  },
  {
    id: 'bamboo-heights', name: 'Neon Bamboo Heights', place: 'Mountain bamboo · dusk',
    blurb: 'Bamboo gates, a windmill ridge and a terraced inside line.',
    sky: ['#241a4d', '#7b3f98', '#ff9e7d'], groundA: '#2f7d4f', groundB: '#286e45',
    roadA: '#424650', roadB: '#3b3f48', edgeA: '#ffe9a8', edgeB: '#1f7a4d',
    landmark: 'windmill', side: 'bamboo', shortcut: 'Terrace line: hug the lit inside ledge through the bamboo gates.',
    pieces: [
      [25, 25, 25, 0, 10, 0], [30, 30, 30, 3, -12, 1], [25, 25, 25, -4, 16, -1],
      [20, 20, 20, 0, -18, 0], [30, 30, 30, -2, 8, -1], [25, 25, 25, 4, -6, 1],
      [35, 35, 35, 0, 14, 0], [25, 25, 25, -3, -10, -1], [25, 25, 25, 2, 0, 1],
      [20, 20, 20, 0, -4, 0]
    ]
  }
];

function lastY(segments) { return segments.length ? segments[segments.length - 1].p2.world.y : 0; }

function addSegment(segments, curve, y, bank, track) {
  const n = segments.length;
  segments.push({
    index: n, curve, bank, baseBank: bank, flipped: false,
    p1: { world: { y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    color: Math.floor(n / RUMBLE) % 2 ? 'B' : 'A',
    sprite: null, itemRow: false, shortcut: false, track
  });
}

function addRoad(segments, enter, hold, leave, curve, dy, bank, track) {
  const startY = lastY(segments), total = enter + hold + leave;
  for (let n = 0; n < enter; n++) addSegment(segments, curve * n / enter, startY + dy * SEG_LEN * (n / total), bank, track);
  for (let n = 0; n < hold; n++) addSegment(segments, curve, startY + dy * SEG_LEN * ((enter + n) / total), bank, track);
  for (let n = 0; n < leave; n++) addSegment(segments, curve * (1 - n / leave), startY + dy * SEG_LEN * ((enter + hold + n) / total), bank, track);
}

export function buildTrack(track) {
  const segments = [];
  for (const [enter, hold, leave, curve, dy, bank] of track.pieces) {
    addRoad(segments, enter, hold, leave, curve, dy, bank, track);
  }
  // Close the loop vertically so the finish joins the start seamlessly.
  const drop = lastY(segments) / SEG_LEN;
  addRoad(segments, 15, 15, 15, 0, -drop, 0, track);
  segments.forEach((seg, i) => {
    if (i % 47 === 23) seg.itemRow = true;               // item pickup rows
    if (i % 31 === 10) seg.sprite = { kind: track.landmark, offset: i % 62 === 10 ? -2.6 : 2.6 };
    else if (i % 7 === 3) seg.sprite = { kind: track.side, offset: (i % 14 === 3 ? -1.9 : 1.9) };
    if (i > segments.length * 0.42 && i < segments.length * 0.52) seg.shortcut = true;
  });
  segments[2].gantry = true;
  return { segments, length: segments.length * SEG_LEN, track };
}

export function segmentAt(built, position) {
  const n = built.segments.length;
  const idx = Math.floor(position / SEG_LEN) % n;
  return built.segments[(idx + n) % n];
}

// Minimap outline: a closed loop per circuit, radius modulated by each
// segment's curve so corners bulge where the road bends; bank colours ride on top.
export function minimapPoints(built) {
  const n = built.segments.length;
  const phase = built.track.id === 'tideglass' ? 1.9 : built.track.id === 'bamboo-heights' ? 3.7 : 0.4;
  return built.segments.map((seg, i) => {
    const a = (i / n) * Math.PI * 2 - Math.PI / 2;
    const r = 0.40 + 0.075 * Math.sin(a * 3 + phase) + 0.045 * Math.sin(a * 5 + phase * 2) + seg.curve * 0.008;
    return { x: 0.5 + Math.cos(a) * r, y: 0.5 + Math.sin(a) * r * 0.92, bank: seg.bank, index: seg.index };
  });
}

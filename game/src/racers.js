// Eight racers: you plus seven named rivals, distinct by colour AND shape badge.
export const RACERS = [
  { name: 'YOU',   color: '#e63946', dark: '#8f1d2c', badge: '★', skill: 1.0,  lane: 0 },
  { name: 'VEX',   color: '#4361ee', dark: '#24347e', badge: '▲', skill: 0.985, lane: -0.7 },
  { name: 'MISO',  color: '#f4a261', dark: '#9a5a24', badge: '●', skill: 0.97, lane: 0.7 },
  { name: 'JUNO',  color: '#2a9d8f', dark: '#175e55', badge: '◆', skill: 0.96, lane: -0.35 },
  { name: 'PIP',   color: '#ffd23f', dark: '#a8860a', badge: '■', skill: 0.95, lane: 0.35 },
  { name: 'ORCA',  color: '#7209b7', dark: '#43065e', badge: '✚', skill: 0.94, lane: -0.85 },
  { name: 'BREEZE',color: '#4cc9f0', dark: '#1f6f8b', badge: '≋', skill: 0.93, lane: 0.85 },
  { name: 'TAM',   color: '#80b918', dark: '#4a6b0d', badge: '✿', skill: 0.92, lane: 0 }
];

export function makeGrid() {
  return RACERS.map((r, i) => ({
    ...r, id: i, isPlayer: i === 0,
    // Staggered 2-wide grid behind the gantry; player starts 4th so the pack is visible.
    gridSlot: [3, 0, 1, 2, 4, 5, 6, 7][i],
    progress: 0, offset: r.lane, speed: 0, lap: 1,
    spin: 0, boost: 0, item: null, itemTimer: 4 + i * 1.7,
    finished: false, finishTime: 0, wobble: i * 1.37, driftGlow: 0
  }));
}

export function rankRacers(racers) {
  return [...racers].sort((a, b) => (b.finished - a.finished) || (b.progress - a.progress));
}

export function positionOf(racers, racer) {
  return rankRacers(racers).findIndex(r => r.id === racer.id) + 1;
}

export const POINTS = [15, 12, 10, 8, 6, 4, 2, 1];

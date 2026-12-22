// FLIPBANK GP — 3 Tracks, 8 Karts, Every Drift Re-Banks the Road.
// Entry point: game state, menus (GP Cup / Single Race / Time Trial), input,
// pause/help, results podium, and deterministic screenshot staging (?shot=).
import { TRACKS, buildTrack, minimapPoints } from './tracks.js';
import { makeGrid, rankRacers, positionOf, POINTS } from './racers.js';
import { renderScene, drawKart, W, H } from './road-render.js';
import { drawHud } from './hud.js';
import { updateRace, useHeldItem, flipBankAhead, setBanner, MAX_SPEED } from './physics.js';
import { itemById } from './items.js';
import { initAudio, updateAudio, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const menuEl = document.getElementById('menu');
const statusEl = document.getElementById('sr-status');
const params = new URLSearchParams(location.search);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function mulberry(seed) {
  return function () {
    seed |= 0; seed = seed + 0x6D2B79F5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

let G = null;
const input = { left: false, right: false, gas: false, brake: false, drift: false };

function createRace(trackIndex, mode, seed = 20261222) {
  const track = TRACKS[trackIndex];
  const built = buildTrack(track);
  const racers = makeGrid();
  for (const r of racers) {
    const row = Math.floor(r.gridSlot / 2);
    r.offset = r.gridSlot % 2 === 0 ? -0.48 : 0.48;
    r.progress = -700 - row * 760;
  }
  const player = racers[0];
  G = {
    state: 'countdown', mode, trackIndex, track, built, racers,
    minimap: minimapPoints(built), rng: mulberry(seed + trackIndex * 977),
    playerProgress: player.progress, position: ((player.progress % built.length) + built.length) % built.length,
    playerX: player.offset, speed: 0, speedRatio: 0, steerVisual: 0, driftAngle: 0,
    drifting: false, driftTime: 0, driftTier: 0, driftDir: 1, boostTime: 0, hop: 0,
    shield: 0, bankLock: 0, mistTime: 0, heldItem: null, hazards: [], particles: [], skidMarks: [],
    lap: 1, lapStart: 0, bestLap: 0, raceTime: 0, time: 0, countdown: 3.4,
    banner: '', bannerTime: 0, currentBank: 0, gripLabel: 'neutral grip',
    skyOffset: 0, lastPickup: '', playerFinished: false, reducedMotion,
    cupPoints: G && mode === 'cup' ? G.cupPoints : racers.map(() => 0),
    cupRace: G && mode === 'cup' ? G.cupRace : 0, paused: false
  };
  menuEl.className = ''; menuEl.innerHTML = '';
  statusEl.textContent = `${track.name}: 8 karts on the grid, 3 laps.`;
  return G;
}

function showMenu() {
  if (!G) createRace(0, 'single');
  G.state = 'menu';
  menuEl.className = 'open';
  menuEl.innerHTML = `
    <div class="panel">
      <h1>FLIPBANK GP</h1>
      <h2>3 Tracks · 8 Karts · Every Drift Re-Banks the Road</h2>
      <p><strong>Drift (SHIFT + steer), release:</strong> boost <em>and</em> the next stretch of road
      flips its banking — grip, slide and the racing line change for everyone. Watch the
      <strong>BANK arrows</strong>, the minimap and the bank gauge. Pick a circuit:</p>
      <div class="tracks">
        ${TRACKS.map((t, i) => `<button type="button" class="track-card" data-track="${i}">
          <strong>${i + 1}. ${t.name}</strong><span>${t.place}</span><span>${t.blurb}</span>
          <span>Shortcut — ${t.shortcut}</span></button>`).join('')}
      </div>
      <div class="row">
        <button type="button" class="big" id="btn-cup">🏆 GP CUP — all 3 tracks, points</button>
        <button type="button" id="btn-trial">⏱ TIME TRIAL — Cinder Mesa, solo</button>
        <button type="button" id="btn-help">? HOW TO PLAY</button>
      </div>
      <p>↑/W gas · ↓/S brake · ←→/AD steer · SHIFT drift · SPACE item · P pause · H help · M mute.
      8 original items, comeback-weighted: last place draws the wildest gear.</p>
    </div>`;
  menuEl.querySelectorAll('[data-track]').forEach(btn => btn.addEventListener('click', () => {
    initAudio(); sfx.click(); createRace(Number(btn.dataset.track), 'single');
  }));
  document.getElementById('btn-cup').addEventListener('click', () => {
    initAudio(); G = null; createRace(0, 'cup'); G.cupPoints = G.racers.map(() => 0); G.cupRace = 0;
  });
  document.getElementById('btn-trial').addEventListener('click', () => { initAudio(); createRace(0, 'trial'); });
  document.getElementById('btn-help').addEventListener('click', showHelp);
}

function showHelp() {
  const back = G.state;
  menuEl.className = 'open';
  menuEl.innerHTML = `<div class="panel"><h1>HOW TO PLAY</h1>
    <p><strong>The flip:</strong> hold SHIFT while steering to drift. Tier 1/2/3 charge (labelled meter,
    bottom-left). Release for a boost — and the road ahead re-banks: ◀◀ LEFT or RIGHT ▶▶.
    Bank that helps the curve gives GRIP +12%; bank against it makes everyone slide downhill.</p>
    <p><strong>Items (? rows):</strong> Gyro Surge ◎ · Anchor Drop ⚓ · Magnet Pulse ◉ · Mirror Mist ≋ ·
    Slipstream Sail ⛵ · Bank Lock ▦ · Pocket Ramp ⌒ · Echo Horn ♪. SPACE uses yours.
    Further back = stronger draw, so comebacks are always live.</p>
    <p><strong>Race:</strong> 8 karts, 3 laps, first across the gantry wins. GP Cup strings all
    3 tracks together for points (15-12-10-8-6-4-2-1). Time Trial is solo against your best lap.</p>
    <div class="row"><button type="button" class="big" id="btn-back">BACK</button></div></div>`;
  document.getElementById('btn-back').addEventListener('click', () => {
    if (back === 'menu') showMenu(); else { menuEl.className = ''; menuEl.innerHTML = ''; G.paused = false; }
  });
}

function showResults() {
  G.state = 'podium';
  const ranked = rankRacers(G.racers);
  if (G.mode === 'cup') ranked.forEach((r, i) => { G.cupPoints[r.id] += POINTS[i]; });
  const pos = positionOf(G.racers, G.racers[0]);
  statusEl.textContent = `Finished ${pos} of 8 on ${G.track.name}.`;
  const nextLabel = G.mode === 'cup' && G.cupRace < 2 ? `NEXT CUP RACE — ${TRACKS[G.cupRace + 1].name}` : 'RACE AGAIN';
  menuEl.className = 'open';
  menuEl.style.alignItems = 'flex-end';
  menuEl.innerHTML = `<div class="panel" style="padding:14px 20px">
    <h2 style="margin:0">${pos === 1 ? '🏆 YOU WIN' : `FINISHED ${pos}${['st','nd','rd'][pos-1] || 'th'}`} — ${G.track.name} · ${G.raceTime.toFixed(1)}s</h2>
    <div class="row"><button type="button" class="big" id="btn-next">${nextLabel}</button>
    <button type="button" id="btn-menu">TRACK SELECT</button></div></div>`;
  document.getElementById('btn-next').addEventListener('click', () => {
    menuEl.style.alignItems = '';
    if (G.mode === 'cup' && G.cupRace < 2) { const pts = G.cupPoints, race = G.cupRace + 1; createRace(race, 'cup'); G.cupPoints = pts; G.cupRace = race; }
    else if (G.mode === 'cup') { G = null; createRace(0, 'cup'); G.cupPoints = G.racers.map(() => 0); G.cupRace = 0; }
    else createRace(G.trackIndex, G.mode);
  });
  document.getElementById('btn-menu').addEventListener('click', () => { menuEl.style.alignItems = ''; showMenu(); });
}

function drawPodium() {
  const t = G.track, grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, t.sky[0]); grad.addColorStop(0.6, t.sky[1]); grad.addColorStop(1, t.sky[2]);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = 'rgba(8,12,28,.88)'; ctx.beginPath(); ctx.roundRect(90, 26, 1100, 92, 18); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#ffd23f'; ctx.font = 'bold 44px Verdana'; ctx.textAlign = 'center';
  ctx.fillText(`🏆 ${G.track.name.toUpperCase()} — RESULTS PODIUM`, W / 2, 82);
  const ranked = rankRacers(G.racers);
  const blocks = [
    { r: ranked[1], x: 360, top: 430, h: 150, label: '2nd' },
    { r: ranked[0], x: 640, top: 360, h: 220, label: '1st ★' },
    { r: ranked[2], x: 920, top: 470, h: 110, label: '3rd' }
  ];
  for (const b of blocks) {
    ctx.fillStyle = '#14213d'; ctx.fillRect(b.x - 130, b.top, 260, b.h);
    ctx.fillStyle = b.r.color; ctx.fillRect(b.x - 130, b.top, 260, 16);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 40px Verdana'; ctx.fillText(b.label, b.x, b.top + 66);
    ctx.font = 'bold 30px Verdana'; ctx.fillText(`${b.r.badge} ${b.r.name}`, b.x, b.top + 108);
    drawKart(ctx, b.x, b.top - 6, 190, b.r, 0, {});
  }
  // Full standings + cup table naming all three circuits.
  ctx.fillStyle = 'rgba(8,12,28,.92)'; ctx.beginPath(); ctx.roundRect(90, 592, 1100, 112, 16); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.stroke();
  ctx.font = 'bold 21px Verdana'; ctx.textAlign = 'left';
  ranked.forEach((r, i) => {
    ctx.fillStyle = r.isPlayer ? '#ffd23f' : '#fff';
    const cup = G.mode === 'cup' ? ` · ${G.cupPoints[r.id]} pts` : '';
    ctx.fillText(`${i + 1}. ${r.badge} ${r.name}${cup}`, 122 + (i % 4) * 272, 632 + Math.floor(i / 4) * 38);
  });
  ctx.fillStyle = '#9fd8f0'; ctx.font = 'bold 18px Verdana'; ctx.textAlign = 'center';
  ctx.fillText('GP CUP: Cinder Mesa GP → Tideglass Harbor → Neon Bamboo Heights · 3 laps · 8 karts · bank flips every drift', W / 2, 150);
  if (!reducedMotion) for (let i = 0; i < 46; i++) {
    ctx.fillStyle = ['#ffd23f', '#4cc9f0', '#ff5d3b', '#7CFC98'][i % 4];
    const cx = (i * 173 + G.time * (30 + i % 5 * 12)) % W, cy = (i * 97 + G.time * 55) % 330 + 120;
    ctx.fillRect(cx, cy, 9, 14);
  }
}

// --- Deterministic staging for screenshots: genuine renders of this code. ---
function stageShot(kind) {
  createRace(kind === 'chaos' ? 1 : 0, 'cup');
  G.state = 'race'; G.countdown = 0; G.cupPoints = [27, 24, 21, 18, 15, 12, 9, 6]; G.cupRace = 1;
  const L = G.built.length;
  const place = (id, progress, offset, extra = {}) => Object.assign(G.racers[id], { progress, offset, speed: 4200 }, extra);
  if (kind === 'grid') {
    createRace(0, 'cup'); G.state = 'countdown'; G.countdown = 2.4; G.cupPoints = G.racers.map(() => 0);
    // Camera pulled back behind the grid so all 8 karts and the gantry read at once.
    G.playerProgress -= 4200; G.playerX = 0;
    G.position = ((G.playerProgress % G.built.length) + G.built.length) % G.built.length;
    G.currentBank = 0; G.gripLabel = 'neutral grip';
    return;
  }
  if (kind === 'podium') {
    G.state = 'podium'; G.raceTime = 96.4;
    G.racers.forEach((r, i) => { r.progress = 3 * L + (8 - i) * 900; r.finished = true; });
    // Player wins the staged cup race; order: YOU, VEX, MISO, JUNO, PIP, ORCA, BREEZE, TAM.
    G.racers[0].progress = 3 * L + 9000;
    return;
  }
  if (kind === 'chaos') {
    G.playerProgress = L * 2.35; G.lap = 3; G.raceTime = 81.2; G.bestLap = 31.4;
    G.playerX = -0.25; G.speed = 4300; G.speedRatio = G.speed / MAX_SPEED; G.boostTime = 1.2;
    G.heldItem = itemById('ramp');
    place(0, G.playerProgress, G.playerX);
    place(1, G.playerProgress + 3600, 0.45, { spin: 0.9 });
    place(2, G.playerProgress + 2700, -0.7, { boost: 1 });
    place(3, G.playerProgress + 5600, 0.1);
    place(4, G.playerProgress - 900, 0.8);
    place(5, G.playerProgress + 1900, 0.85);
    place(6, G.playerProgress - 2200, -0.5);
    place(7, G.playerProgress - 3600, 0.3);
    G.hazards = [
      { progress: G.playerProgress + 1900, offset: -0.2, owner: 3, born: 0 },
      { progress: G.playerProgress + 3300, offset: 0.55, owner: 1, born: 0 }
    ];
    flipBankAhead(G, G.playerProgress, -1, 'MISO');
    setBanner(G, '≋ COMEBACK CHAOS — VEX spun, bank flipped ◀◀', 99);
  } else { // cover: mid-drift, rivals alongside, item row ahead, bank flip visible
    // Land just before an item row so the ? boxes fill the road ahead.
    const rowSeg = G.built.segments.find(s => s.itemRow && s.index > 120 && Math.abs(s.curve) < 1.6);
    G.playerProgress = L + rowSeg.index * 200 - 4600;
    G.lap = 2; G.raceTime = 47.6; G.bestLap = 33.8;
    G.playerX = 0.18; G.speed = 4480; G.speedRatio = G.speed / MAX_SPEED;
    G.drifting = true; G.driftDir = 1; G.driftTier = 2; G.driftAngle = 0.42; G.steerVisual = 1;
    G.heldItem = itemById('magnet');
    place(0, G.playerProgress, G.playerX);
    place(1, G.playerProgress + 2900, -0.62);
    place(2, G.playerProgress + 3800, 0.66, { boost: 1 });
    place(3, G.playerProgress - 750, -0.85);
    place(4, G.playerProgress + 1750, 0.92);
    place(5, G.playerProgress - 1900, 0.7);
    place(6, G.playerProgress - 1400, -0.55);
    place(7, G.playerProgress - 3300, -0.3);
    flipBankAhead(G, G.playerProgress, 1, 'YOU');
    setBanner(G, 'YOU DRIFTED — BANK FLIP RIGHT ▶▶ ahead!', 99);
    for (let i = 0; i < 26; i++) G.particles.push({
      x: 500 + G.rng() * 280, y: 640 + G.rng() * 46, vx: -70, vy: -40,
      size: 6 + G.rng() * 12, life: 0.8, color: '#ffd9a0'
    });
    for (let i = 0; i < 9; i++) {
      G.skidMarks.push({ x1: 470 - i * 8, y1: 700 - i * 3, x2: 446 - i * 8, y2: 718, width: 10 });
      G.skidMarks.push({ x1: 640 - i * 8, y1: 700 - i * 3, x2: 616 - i * 8, y2: 718, width: 10 });
    }
  }
  G.position = ((G.playerProgress % L) + L) % L;
  G.currentBank = G.built.segments[Math.floor(G.position / 200) % G.built.segments.length].bank;
  G.gripLabel = 'GRIP +12% — bank helps curve';
}

// Autopilot demo (?demo=1): steps the real physics to the finish, proving the
// lap counter increments and first place is crossable. Result lands in the title.
function runDemo() {
  createRace(0, 'single', 4242);
  G.state = 'race'; G.countdown = 0;
  let lapsSeen = new Set([1]), steps = 0;
  while (!G.playerFinished && steps < 30 * 240) {
    const seg = G.built.segments[Math.floor(G.position / 200) % G.built.segments.length];
    const targetX = Math.max(-0.8, Math.min(0.8, -seg.curve * 0.16));
    const auto = {
      gas: true, brake: Math.abs(seg.curve) > 3.4 && G.speed > 3900,
      left: G.playerX > targetX + 0.08, right: G.playerX < targetX - 0.08,
      drift: Math.abs(seg.curve) > 2.2 && G.speed > 3000 && (steps % 150) < 42
    };
    if (auto.drift && !auto.left && !auto.right) { if (seg.curve > 0) auto.right = true; else auto.left = true; }
    if (G.heldItem && steps % 90 === 0) useHeldItem(G);
    G.raceTime += 1 / 30; G.time += 1 / 30;
    updateRace(G, 1 / 30, auto);
    lapsSeen.add(Math.min(3, G.lap));
    steps++;
  }
  const pos = positionOf(G.racers, G.racers[0]);
  const msg = `DEMO finished=${G.playerFinished} position=${pos} laps=${[...lapsSeen].join(',')} time=${G.raceTime.toFixed(1)}s steps=${steps}`;
  document.title = msg; statusEl.textContent = msg;
  console.log(msg);
  showResults();
}

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'gas', KeyW: 'gas', ArrowDown: 'brake', KeyS: 'brake',
  ShiftLeft: 'drift', ShiftRight: 'drift'
};
addEventListener('keydown', (e) => {
  initAudio();
  if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code === 'Space') { e.preventDefault(); if (G && G.state === 'race' && !G.paused) useHeldItem(G); }
  if (e.code === 'KeyM') setBanner(G, toggleMute() ? '🔇 muted' : '🔊 sound on');
  if (e.code === 'KeyP' && G && (G.state === 'race' || G.state === 'countdown')) {
    G.paused = !G.paused;
    if (G.paused) { menuEl.className = 'open'; menuEl.innerHTML = `<div class="panel"><h1>PAUSED</h1>
      <p>${G.track.name} · Lap ${Math.min(G.lap, 3)}/3</p>
      <div class="row"><button type="button" class="big" id="btn-resume">RESUME</button>
      <button type="button" id="btn-quit">TRACK SELECT</button></div></div>`;
      document.getElementById('btn-resume').addEventListener('click', () => { G.paused = false; menuEl.className = ''; menuEl.innerHTML = ''; });
      document.getElementById('btn-quit').addEventListener('click', () => { G.paused = false; showMenu(); });
    } else { menuEl.className = ''; menuEl.innerHTML = ''; }
  }
  if (e.code === 'KeyH' && G) { if (G.state === 'race') G.paused = true; showHelp(); }
});
addEventListener('keyup', (e) => { if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false; });
document.querySelectorAll('#touch button').forEach(btn => {
  const key = btn.dataset.key;
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); initAudio(); if (key === 'item') useHeldItem(G); else input[key] = true; });
  btn.addEventListener('pointerup', () => { if (key !== 'item') input[key] = false; });
  btn.addEventListener('pointerleave', () => { if (key !== 'item') input[key] = false; });
});
canvas.addEventListener('pointerdown', initAudio);

let last = performance.now(), lastCount = 4;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (G && !G.paused && !params.has('shot')) {
    G.time += dt;
    if (G.state === 'countdown') {
      G.countdown -= dt;
      const c = Math.ceil(G.countdown - 0.4);
      if (c !== lastCount && c >= 0) { lastCount = c; sfx.count(c === 0); }
      if (G.countdown <= 0) { G.state = 'race'; G.lapStart = 0; setBanner(G, 'GO! Drift to flip the bank!'); }
    } else if (G.state === 'race') {
      G.raceTime += dt;
      updateRace(G, dt, input);
      if (G.playerFinished) showResults();
    }
    updateAudio(dt, G.speedRatio, G.state === 'race');
  }
  if (G) {
    if (G.state === 'podium') drawPodium();
    else { renderScene(ctx, G); if (G.state !== 'menu') drawHud(ctx, G); }
  }
  requestAnimationFrame(frame);
}

if (params.has('shot')) stageShot(params.get('shot'));
else if (params.has('demo')) runDemo();
else showMenu();
window.__flipbank = { get G() { return G; }, createRace, stageShot };
requestAnimationFrame(frame);

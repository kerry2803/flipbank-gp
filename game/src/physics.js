// Race physics: drift tiers, the bank-flip mechanism, grip, items, AI rivals
// with comeback rubber-banding, hazards, pickups and the finish.
import { SEG_LEN, segmentAt } from './tracks.js';
import { drawItem } from './items.js';
import { positionOf } from './racers.js';
import { sfx } from './audio.js';

export const MAX_SPEED = 4600;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function flipBankAhead(G, fromProgress, dir, who) {
  if (G.bankLock > 0 && who !== 'YOU') { setBanner(G, '▦ BANK LOCK held — flip blocked!'); return false; }
  const segs = G.built.segments, n = segs.length;
  const start = Math.floor((((fromProgress % G.built.length) + G.built.length) % G.built.length) / SEG_LEN);
  let flippedTo = dir;
  for (let i = 8; i < 26; i++) {
    const seg = segs[(start + i) % n];
    seg.bank = seg.bank === 0 ? dir : -seg.bank;
    seg.flipped = true; flippedTo = seg.bank;
  }
  setBanner(G, `${who} DRIFTED — BANK FLIP ${flippedTo < 0 ? '◀◀ LEFT' : 'RIGHT ▶▶'} ahead!`);
  sfx.flip();
  return true;
}

export function setBanner(G, msg, seconds = 2.4) { G.banner = msg; G.bannerTime = seconds; }

function spinRacer(G, racer, why) {
  if (racer.spin > 0) return;               // a hit spins you exactly once
  racer.spin = 1.15; racer.speed *= 0.25;
  if (racer.isPlayer) { setBanner(G, `✦ SPUN OUT — ${why}`); sfx.spin(); }
  else if (Math.abs(racer.progress - G.playerProgress) < 9000) setBanner(G, `✦ ${racer.name} spun — ${why}!`);
}

export function useHeldItem(G) {
  const item = G.heldItem; if (!item || G.state !== 'race') return;
  G.heldItem = null;
  const player = G.racers[0];
  const ahead = G.racers.filter(r => !r.isPlayer && r.progress > G.playerProgress)
    .sort((a, b) => a.progress - b.progress)[0];
  const nearest = G.racers.filter(r => !r.isPlayer)
    .sort((a, b) => Math.abs(a.progress - G.playerProgress) - Math.abs(b.progress - G.playerProgress))[0];
  switch (item.id) {
    case 'gyro': G.boostTime = Math.max(G.boostTime, 1.1); G.shield = 2; setBanner(G, '◎ GYRO SURGE — boost + steady shield'); break;
    case 'sail': G.boostTime = Math.max(G.boostTime, 2.4); setBanner(G, '⛵ SLIPSTREAM SAIL — long boost!'); break;
    case 'ramp': G.hop = 0.0001; G.boostTime = Math.max(G.boostTime, 1.4); setBanner(G, '⌒ POCKET RAMP — over the pack!'); break;
    case 'anchor':
      G.hazards.push({ progress: G.playerProgress - 500, offset: G.playerX, owner: 0, born: G.raceTime });
      setBanner(G, '⚓ ANCHOR DROP — hazard behind you'); break;
    case 'magnet':
      if (ahead) { ahead.speed *= 0.45; ahead.offset += (G.playerX - ahead.offset) * 0.6; setBanner(G, `◉ MAGNET PULSE — dragging ${ahead.name} back!`); }
      else { G.boostTime = 1; setBanner(G, '◉ MAGNET PULSE — nobody ahead, surge instead'); }
      break;
    case 'mist':
      G.racers.forEach(r => { if (!r.isPlayer) r.mist = 3; });
      setBanner(G, '≋ MIRROR MIST — rivals steer mirrored!'); break;
    case 'lock': {
      G.bankLock = 9;
      const segs = G.built.segments, start = Math.floor(G.position / SEG_LEN);
      for (let i = 4; i < 30; i++) { const s = segs[(start + i) % segs.length]; s.bank = s.curve > 0.4 ? -1 : s.curve < -0.4 ? 1 : s.bank; s.flipped = true; }
      setBanner(G, '▦ BANK LOCK — road banked your way, flips blocked'); break;
    }
    case 'horn':
      if (nearest && Math.abs(nearest.progress - G.playerProgress) < 12000) { spinRacer(G, nearest, 'Echo Horn'); sfx.horn(); }
      else setBanner(G, '♪ ECHO HORN — no rival in earshot');
      break;
  }
  sfx.boost(2);
  void player;
}

function aiUseItem(G, r) {
  const roll = G.rng();
  if (roll < 0.42) { r.boost = 1.4; }
  else if (roll < 0.62) G.hazards.push({ progress: r.progress - 500, offset: r.offset, owner: r.id, born: G.raceTime });
  else if (roll < 0.78 && Math.abs(r.progress - G.playerProgress) < 7000 && G.shield <= 0) {
    G.mistTime = 2.6; setBanner(G, `≋ ${r.name} threw Mirror Mist — your steering is reversed!`);
  } else if (roll < 0.9 && Math.abs(r.progress - G.playerProgress) < 5000 && G.shield <= 0) {
    spinRacer(G, G.racers[0], `${r.name}'s Echo Horn`); sfx.horn();
  } else r.boost = 1;
}

export function updateRace(G, dt, input) {
  const player = G.racers[0];
  const seg = segmentAt(G.built, G.position + 900);
  G.currentBank = seg.bank;
  const favourable = seg.bank !== 0 && Math.abs(seg.curve) > 0.4 && Math.sign(seg.bank) === -Math.sign(seg.curve);
  const adverse = seg.bank !== 0 && Math.abs(seg.curve) > 0.4 && !favourable;
  G.gripLabel = favourable ? 'GRIP +12% — bank helps curve' : adverse ? 'SLIDE RISK — bank fights curve' : 'neutral grip';

  // --- Player speed: gas, brake, off-road, shortcut ledge, bank grip, boost.
  const onShortcut = seg.shortcut && Math.abs(G.playerX) > 0.8 && Math.sign(G.playerX) === (seg.curve >= 0 ? 1 : -1);
  let top = MAX_SPEED * (favourable ? 1.12 : adverse ? 0.92 : 1);
  if (Math.abs(G.playerX) > 1 && !onShortcut) top = Math.min(top, 1750);
  if (onShortcut) top *= 1.14;
  if (G.boostTime > 0) { top = 6400; G.boostTime -= dt; }
  if (player.spin > 0) { player.spin -= dt; G.speed = Math.max(0, G.speed - 5200 * dt); }
  else if (input.gas) G.speed += (G.speed < top ? 2500 : -1600) * dt;
  else if (input.brake) G.speed -= 4200 * dt;
  else G.speed -= 900 * dt;
  G.speed = clamp(G.speed, 0, 6600);
  G.speedRatio = G.speed / MAX_SPEED;

  // --- Steering, centrifugal push, bank slide, drift.
  const steerDir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const effectiveSteer = G.mistTime > 0 ? -steerDir : steerDir;
  const speedPct = G.speed / MAX_SPEED;
  const wantDrift = input.drift && steerDir !== 0 && speedPct > 0.42 && player.spin <= 0;
  if (wantDrift) {
    if (!G.drifting) { G.drifting = true; G.driftTime = 0; G.driftDir = effectiveSteer; }
    G.driftTime += dt;
    G.driftTier = G.driftTime > 1.8 ? 3 : G.driftTime > 1.1 ? 2 : G.driftTime > 0.5 ? 1 : 0;
    G.speed -= 260 * dt;
    spawnDriftFx(G);
  } else if (G.drifting) {
    G.drifting = false;
    if (G.driftTier > 0) {
      G.boostTime = Math.max(G.boostTime, 0.45 + G.driftTier * 0.5);
      sfx.boost(G.driftTier);
      flipBankAhead(G, G.playerProgress, G.driftDir, 'YOU');   // THE mechanism
    }
    G.driftTier = 0; G.driftTime = 0;
  }
  const steerPower = (G.drifting ? 3.1 : 2.15) * (0.35 + speedPct);
  G.playerX += effectiveSteer * steerPower * dt;
  G.playerX -= seg.curve * speedPct * dt * 0.62;              // centrifugal
  G.playerX -= seg.bank * speedPct * dt * 0.5;                // bank slides you downhill
  G.playerX = clamp(G.playerX, -2.4, 2.4);
  G.steerVisual += (effectiveSteer - G.steerVisual) * Math.min(1, dt * 9);
  G.driftAngle += ((G.drifting ? G.driftDir * 0.42 : effectiveSteer * 0.07) - G.driftAngle) * Math.min(1, dt * 7);
  if (G.hop > 0) { G.hop += dt * 1.5; if (G.hop >= 1) G.hop = 0; }
  if (G.shield > 0) G.shield -= dt;
  if (G.bankLock > 0) G.bankLock -= dt;
  if (G.mistTime > 0) G.mistTime -= dt;

  const prevLap = G.lap;
  G.playerProgress += G.speed * dt;
  player.progress = G.playerProgress; player.offset = G.playerX; player.speed = G.speed;
  G.position = ((G.playerProgress % G.built.length) + G.built.length) % G.built.length;
  G.lap = Math.max(1, Math.floor(G.playerProgress / G.built.length) + 1);
  if (G.lap > prevLap && G.lap <= 3) {
    const lapTime = G.raceTime - G.lapStart; G.lapStart = G.raceTime;
    if (!G.bestLap || lapTime < G.bestLap) G.bestLap = lapTime;
    setBanner(G, G.lap === 3 ? `🏁 FINAL LAP — lap ${lapTime.toFixed(1)}s` : `LAP ${G.lap}/3 — ${lapTime.toFixed(1)}s`);
    sfx.lap();
  }
  G.skyOffset += seg.curve * speedPct * dt * 26;

  // --- Item pickup rows.
  const here = segmentAt(G.built, G.position + 900);
  const pickupKey = `${G.lap}:${here.index}`;
  if (here.itemRow && !G.heldItem && G.lastPickup !== pickupKey &&
      [-0.72, -0.24, 0.24, 0.72].some(lane => Math.abs(G.playerX - lane) < 0.34)) {
    G.lastPickup = pickupKey;
    G.heldItem = drawItem(positionOf(G.racers, player), G.rng);
    setBanner(G, `${G.heldItem.icon} ${G.heldItem.name} — ${G.heldItem.blurb} [SPACE]`);
    sfx.pickup();
  }

  updateRivals(G, dt);
  updateHazards(G, dt);
  updateFx(G, dt);

  // --- Finish: cross the gantry after 3 laps.
  if (G.playerProgress >= 3 * G.built.length && !player.finished) {
    player.finished = true; player.finishTime = G.raceTime;
    G.playerFinished = true; sfx.finish();
  }
  for (const r of G.racers) {
    if (!r.finished && r.progress >= 3 * G.built.length) { r.finished = true; r.finishTime = G.raceTime; }
  }
}

function updateRivals(G, dt) {
  if (G.mode === 'trial') return;
  for (const r of G.racers) {
    if (r.isPlayer) continue;
    const gap = r.progress - G.playerProgress;
    // Comeback rubber-banding: far behind speeds up, far ahead eases off.
    const rubber = gap < -9000 ? 1.07 : gap > 9000 ? 0.955 : 1;
    const rSeg = segmentAt(G.built, ((r.progress % G.built.length) + G.built.length) % G.built.length);
    const bankHelp = rSeg.bank !== 0 && Math.abs(rSeg.curve) > 0.4 && Math.sign(rSeg.bank) === -Math.sign(rSeg.curve) ? 1.08 : 1;
    let target = MAX_SPEED * r.skill * rubber * bankHelp;
    if (r.boost > 0) { target = 6200; r.boost -= dt; }
    if (r.spin > 0) { r.spin -= dt; target = 500; }
    r.speed += clamp(target - r.speed, -3800 * dt, 1900 * dt);
    // Racing line: apex the curve, wander, mirrored under Mirror Mist.
    let line = clamp(-rSeg.curve * 0.16 + Math.sin(G.raceTime * 0.7 + r.wobble) * 0.34, -0.85, 0.85);
    if (r.mist > 0) { r.mist -= dt; line = -line; }
    r.offset += clamp(line - r.offset, -dt * 1.5, dt * 1.5);
    r.progress += r.speed * dt;
    r.lap = Math.max(1, Math.floor(r.progress / G.built.length) + 1);
    // Rivals drift too — and their drifts flip the bank for everyone.
    r.itemTimer -= dt;
    if (r.itemTimer <= 0) { r.itemTimer = 6 + G.rng() * 7; aiUseItem(G, r); }
    if (Math.abs(rSeg.curve) > 2.6 && G.rng() < dt * 0.16 && Math.abs(gap) < 16000) {
      flipBankAhead(G, r.progress, rSeg.curve > 0 ? 1 : -1, r.name);
    }
    // Gentle bump with the player.
    if (Math.abs(gap) < 420 && Math.abs(r.offset - G.playerX) < 0.34 && G.hop === 0) {
      G.playerX += (G.playerX >= r.offset ? 1 : -1) * dt * 2.2;
      if (G.speed > r.speed + 700) G.speed = r.speed + 700;
    }
  }
}

function updateHazards(G, dt) {
  void dt;
  G.hazards = G.hazards.filter(hz => G.raceTime - hz.born < 26);
  for (const hz of [...G.hazards]) {
    for (const r of G.racers) {
      if (r.id === hz.owner && G.raceTime - hz.born < 2.5) continue;
      const prog = r.isPlayer ? G.playerProgress : r.progress;
      const off = r.isPlayer ? G.playerX : r.offset;
      if (Math.abs(prog - hz.progress) < 330 && Math.abs(off - hz.offset) < 0.36 && G.hop === 0) {
        if (r.isPlayer && G.shield > 0) { setBanner(G, '◎ Shield ate the Anchor!'); }
        else spinRacer(G, r, 'Anchor Drop');
        G.hazards.splice(G.hazards.indexOf(hz), 1);
        break;
      }
    }
  }
}

function spawnDriftFx(G) {
  if (G.reducedMotion) return;
  const baseX = 640 - G.driftDir * 90;
  for (let i = 0; i < 3; i++) {
    G.particles.push({
      x: baseX + (G.rng() - 0.5) * 170, y: 668 + G.rng() * 22,
      vx: -G.driftDir * (60 + G.rng() * 90), vy: -30 - G.rng() * 60,
      size: 5 + G.rng() * 11, life: 0.75,
      color: G.driftTier >= 3 ? '#ffb59d' : G.driftTier === 2 ? '#ffd9a0' : '#e2e8f0'
    });
  }
  G.skidMarks.push({ x1: baseX - 82, y1: 692, x2: baseX - 82 - G.driftDir * 26, y2: 716, width: 9 });
  G.skidMarks.push({ x1: baseX + 82, y1: 692, x2: baseX + 82 - G.driftDir * 26, y2: 716, width: 9 });
  if (G.skidMarks.length > 46) G.skidMarks.splice(0, G.skidMarks.length - 46);
}

function updateFx(G, dt) {
  for (const p of G.particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt * 1.5; }
  G.particles = G.particles.filter(p => p.life > 0);
  if (G.bannerTime > 0) G.bannerTime -= dt;
  if (G.boostTime > 0 && !G.reducedMotion) {
    G.particles.push({ x: 640 + (G.rng() - 0.5) * 240, y: 700, vx: 0, vy: 260, size: 4 + G.rng() * 5, life: 0.4, color: '#ffd23f' });
  }
}

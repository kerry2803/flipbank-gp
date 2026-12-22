// Pseudo-3D chase view: projected road segments with visible banking tilt,
// landmarks, item rows, rival karts, particles and skid smoke.
import { SEG_LEN } from './tracks.js';

export const W = 1280, H = 720;
export const ROAD_W = 2000, CAM_H = 1150, CAM_DEPTH = 0.84;
export const PLAYER_Z = CAM_H * CAM_DEPTH;
const DRAW = 92;

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function project(p, cameraX, cameraY, cameraZ, width, height) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = CAM_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(width / 2 + p.screen.scale * p.camera.x * width / 2);
  p.screen.y = Math.round(height / 2 - p.screen.scale * p.camera.y * height / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_W * width / 2);
}

function drawSky(ctx, G) {
  const t = G.track, grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, t.sky[0]); grad.addColorStop(0.65, t.sky[1]); grad.addColorStop(1, t.sky[2]);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, W, H);
  // Sun disc + drifting cloud blobs (parallax from race progress).
  ctx.fillStyle = '#fff7d6'; ctx.beginPath(); ctx.arc(1010 - (G.skyOffset % 60), 108, 46, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * 280 - G.skyOffset * (0.4 + i * 0.12)) % 1500 + 1500) % 1500 - 110;
    const cy = 52 + (i % 3) * 42;
    ctx.beginPath(); ctx.ellipse(cx, cy, 74, 22, 0, 0, 7); ctx.ellipse(cx + 44, cy + 6, 52, 17, 0, 0, 7); ctx.fill();
  }
  // Far ridge silhouette, shape varies per circuit.
  ctx.fillStyle = 'rgba(20,24,52,.45)'; ctx.beginPath(); ctx.moveTo(0, 330);
  for (let x = 0; x <= W; x += 80) {
    const peak = t.id === 'tideglass' ? 26 : 74;
    ctx.lineTo(x, 330 - Math.abs(Math.sin((x + G.skyOffset * 2) * 0.011)) * peak - (x % 160 === 0 ? 22 : 0));
  }
  ctx.lineTo(W, 360); ctx.lineTo(0, 360); ctx.fill();
}

function drawLandmark(ctx, kind, x, y, scale, track) {
  const s = scale * 90000; if (s < 4) return;
  ctx.save(); ctx.translate(x, y);
  if (kind === 'arch') {
    ctx.strokeStyle = '#a34a24'; ctx.lineWidth = Math.max(2, s * 0.16);
    ctx.beginPath(); ctx.arc(0, 0, s * 0.75, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#c96f3b'; ctx.fillRect(-s * 0.85, -s * 0.1, s * 0.2, s * 0.1); ctx.fillRect(s * 0.65, -s * 0.1, s * 0.2, s * 0.1);
  } else if (kind === 'cactus') {
    ctx.fillStyle = '#2e7d4f';
    ctx.fillRect(-s * 0.07, -s * 0.8, s * 0.14, s * 0.8);
    ctx.fillRect(-s * 0.34, -s * 0.58, s * 0.12, s * 0.34); ctx.fillRect(-s * 0.34, -s * 0.58, s * 0.27, s * 0.12);
    ctx.fillRect(s * 0.22, -s * 0.46, s * 0.12, s * 0.3); ctx.fillRect(s * 0.07, -s * 0.46, s * 0.27, s * 0.12);
  } else if (kind === 'lighthouse') {
    ctx.fillStyle = '#f8fafc'; ctx.beginPath();
    ctx.moveTo(-s * 0.22, 0); ctx.lineTo(-s * 0.13, -s * 1.25); ctx.lineTo(s * 0.13, -s * 1.25); ctx.lineTo(s * 0.22, 0); ctx.fill();
    ctx.fillStyle = '#c0392b'; ctx.fillRect(-s * 0.18, -s * 0.85, s * 0.36, s * 0.22); ctx.fillRect(-s * 0.15, -s * 0.4, s * 0.3, s * 0.2);
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, -s * 1.36, s * 0.13, 0, 7); ctx.fill();
  } else if (kind === 'crane') {
    ctx.strokeStyle = '#173a5e'; ctx.lineWidth = Math.max(2, s * 0.07);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 1.15); ctx.lineTo(s * 0.85, -s * 1.15); ctx.lineTo(s * 0.7, -s * 0.7); ctx.stroke();
    ctx.fillStyle = '#e67e22'; ctx.fillRect(s * 0.55, -s * 0.7, s * 0.3, s * 0.24);
  } else if (kind === 'windmill') {
    ctx.fillStyle = '#e8e3d5'; ctx.beginPath();
    ctx.moveTo(-s * 0.2, 0); ctx.lineTo(-s * 0.1, -s * 1.05); ctx.lineTo(s * 0.1, -s * 1.05); ctx.lineTo(s * 0.2, 0); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, s * 0.06);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.6;
      ctx.beginPath(); ctx.moveTo(0, -s * 1.05); ctx.lineTo(Math.cos(a) * s * 0.55, -s * 1.05 + Math.sin(a) * s * 0.55); ctx.stroke();
    }
  } else { // bamboo cluster
    for (let i = -2; i <= 2; i++) {
      ctx.fillStyle = i % 2 ? '#37a05c' : '#2c7d47';
      ctx.fillRect(i * s * 0.13 - s * 0.035, -s * (1.05 - Math.abs(i) * 0.14), s * 0.07, s * (1.05 - Math.abs(i) * 0.14));
      ctx.fillStyle = 'rgba(255,233,168,.9)'; ctx.fillRect(i * s * 0.13 - s * 0.035, -s * 0.55, s * 0.07, s * 0.045);
    }
  }
  ctx.restore();
}

export function drawKart(ctx, x, y, size, racer, angle = 0, opts = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(angle);
  const s = size;
  ctx.fillStyle = 'rgba(0,0,0,.32)'; ctx.beginPath(); ctx.ellipse(0, s * 0.06, s * 0.62, s * 0.13, 0, 0, 7); ctx.fill();
  // Rear wheels with hub badges (shape + colour, never colour alone).
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#171a21'; ctx.beginPath(); ctx.ellipse(side * s * 0.46, -s * 0.14, s * 0.17, s * 0.24, 0, 0, 7); ctx.fill();
    ctx.fillStyle = racer.color; ctx.beginPath(); ctx.arc(side * s * 0.46, -s * 0.14, s * 0.075, 0, 7); ctx.fill();
  }
  // Body, seat, exhausts.
  ctx.fillStyle = racer.dark; ctx.beginPath();
  ctx.moveTo(-s * 0.5, -s * 0.05); ctx.lineTo(-s * 0.38, -s * 0.42); ctx.lineTo(s * 0.38, -s * 0.42); ctx.lineTo(s * 0.5, -s * 0.05); ctx.closePath(); ctx.fill();
  ctx.fillStyle = racer.color; ctx.beginPath();
  ctx.moveTo(-s * 0.44, -s * 0.1); ctx.lineTo(-s * 0.3, -s * 0.52); ctx.lineTo(s * 0.3, -s * 0.52); ctx.lineTo(s * 0.44, -s * 0.1); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#d7dde8';
  ctx.fillRect(-s * 0.3, -s * 0.16, s * 0.11, s * 0.12); ctx.fillRect(s * 0.19, -s * 0.16, s * 0.11, s * 0.12);
  // Driver torso, arms, helmet with badge stripe.
  ctx.fillStyle = racer.dark; ctx.beginPath(); ctx.ellipse(0, -s * 0.58, s * 0.24, s * 0.2, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = racer.dark; ctx.lineWidth = s * 0.11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-s * 0.18, -s * 0.6); ctx.lineTo(-s * 0.34, -s * 0.42); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(s * 0.18, -s * 0.6); ctx.lineTo(s * 0.34, -s * 0.42); ctx.stroke();
  ctx.fillStyle = racer.color; ctx.beginPath(); ctx.arc(0, -s * 0.84, s * 0.21, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.fillRect(-s * 0.21, -s * 0.9, s * 0.42, s * 0.09);
  ctx.fillStyle = '#10131f'; ctx.font = `bold ${Math.max(9, s * 0.17)}px Verdana`; ctx.textAlign = 'center';
  ctx.fillText(racer.badge, 0, -s * 0.42);
  if (opts.flame) {
    const f = opts.flame;
    for (const side of [-1, 1]) {
      ctx.fillStyle = f > 2 ? '#ff5d3b' : f > 1 ? '#ff9f1c' : '#4cc9f0';
      ctx.beginPath(); ctx.moveTo(side * s * 0.25 - s * 0.07, -s * 0.02);
      ctx.lineTo(side * s * 0.25, s * (0.22 + f * 0.13)); ctx.lineTo(side * s * 0.25 + s * 0.07, -s * 0.02); ctx.fill();
    }
  }
  ctx.restore();
  if (opts.name && size > 46) {
    ctx.font = 'bold 17px Verdana'; ctx.textAlign = 'center';
    const w = ctx.measureText(opts.name).width + 18;
    ctx.fillStyle = 'rgba(8,12,28,.82)'; ctx.beginPath(); ctx.roundRect(x - w / 2, y - size * 1.32, w, 25, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.fillText(opts.name, x, y - size * 1.32 + 18);
  }
}

function drawItemBox(ctx, x, y, s, time, lane) {
  const bob = Math.sin(time * 4 + lane * 1.7) * s * 0.08;
  ctx.save(); ctx.translate(x, y - s * 0.55 + bob); ctx.rotate(Math.sin(time * 2.4 + lane) * 0.16);
  ctx.fillStyle = 'rgba(76,201,240,.88)'; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(2, s * 0.06);
  ctx.beginPath(); ctx.roundRect(-s * 0.32, -s * 0.32, s * 0.64, s * 0.64, s * 0.12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#082f49'; ctx.font = `bold ${s * 0.52}px Verdana`; ctx.textAlign = 'center';
  ctx.fillText('?', 0, s * 0.19); ctx.restore();
}

export function renderScene(ctx, G) {
  drawSky(ctx, G);
  const built = G.built, segments = built.segments, total = segments.length;
  const base = segments[Math.floor(G.position / SEG_LEN) % total];
  const basePct = (G.position % SEG_LEN) / SEG_LEN;
  const playerSeg = segments[Math.floor((G.position + PLAYER_Z) / SEG_LEN) % total];
  const playerPct = ((G.position + PLAYER_Z) % SEG_LEN) / SEG_LEN;
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPct;
  let maxY = H, x = 0, dx = -(base.curve * basePct);
  const drawn = [];

  for (let n = 0; n < DRAW; n++) {
    const seg = segments[(base.index + n) % total];
    seg.looped = seg.index < base.index;
    seg.fog = Math.exp(-0.028 * n) ;
    seg.clip = maxY;
    const camZ = G.position - (seg.looped ? built.length : 0);
    project(seg.p1, G.playerX * ROAD_W - x, playerY + CAM_H, camZ, W, H);
    project(seg.p2, G.playerX * ROAD_W - x - dx, playerY + CAM_H, camZ, W, H);
    x += dx; dx += seg.curve;
    seg.p1.world.x = 0; seg.p2.world.x = 0;
    if (seg.p1.camera.z <= CAM_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) continue;
    drawn.push(seg);
    const t = G.track, alt = seg.color === 'A';
    // Banking tilt: the whole road slab slants, low edge toward the tilt.
    const tilt1 = seg.bank * seg.p1.screen.w * 0.085, tilt2 = seg.bank * seg.p2.screen.w * 0.085;
    ctx.fillStyle = alt ? t.groundA : t.groundB;
    ctx.fillRect(0, seg.p2.screen.y, W, seg.p1.screen.y - seg.p2.screen.y);
    const r1 = seg.p1.screen.w * 1.14, r2 = seg.p2.screen.w * 1.14;
    poly(ctx, seg.p1.screen.x - r1, seg.p1.screen.y + tilt1, seg.p1.screen.x + r1, seg.p1.screen.y - tilt1,
      seg.p2.screen.x + r2, seg.p2.screen.y - tilt2, seg.p2.screen.x - r2, seg.p2.screen.y + tilt2,
      alt ? t.edgeA : t.edgeB);
    poly(ctx, seg.p1.screen.x - seg.p1.screen.w, seg.p1.screen.y + tilt1, seg.p1.screen.x + seg.p1.screen.w, seg.p1.screen.y - tilt1,
      seg.p2.screen.x + seg.p2.screen.w, seg.p2.screen.y - tilt2, seg.p2.screen.x - seg.p2.screen.w, seg.p2.screen.y + tilt2,
      seg.shortcut ? (alt ? '#5a6270' : '#525a66') : (alt ? t.roadA : t.roadB));
    if (seg.shortcut) { // pale shortcut ledge on the inside
      const side = seg.curve >= 0 ? 1 : -1;
      poly(ctx, seg.p1.screen.x + side * seg.p1.screen.w * 0.72, seg.p1.screen.y - side * tilt1 * 0.72,
        seg.p1.screen.x + side * seg.p1.screen.w * 1.1, seg.p1.screen.y - side * tilt1 * 1.1,
        seg.p2.screen.x + side * seg.p2.screen.w * 1.1, seg.p2.screen.y - side * tilt2 * 1.1,
        seg.p2.screen.x + side * seg.p2.screen.w * 0.72, seg.p2.screen.y - side * tilt2 * 0.72, '#e8dcc0');
    }
    // Centre dashes + bank arrows painted on the slab (direction readable at a glance).
    if (alt) poly(ctx, seg.p1.screen.x - seg.p1.screen.w * 0.02, seg.p1.screen.y, seg.p1.screen.x + seg.p1.screen.w * 0.02, seg.p1.screen.y,
      seg.p2.screen.x + seg.p2.screen.w * 0.02, seg.p2.screen.y, seg.p2.screen.x - seg.p2.screen.w * 0.02, seg.p2.screen.y, 'rgba(255,255,255,.75)');
    if (seg.bank !== 0 && seg.index % 6 === 0 && seg.p1.screen.w > 60) {
      ctx.fillStyle = seg.flipped ? '#ffd23f' : 'rgba(255,255,255,.85)';
      ctx.font = `bold ${Math.min(44, seg.p1.screen.w * 0.16)}px Verdana`; ctx.textAlign = 'center';
      ctx.fillText(seg.bank < 0 ? '◀◀ BANK' : 'BANK ▶▶', seg.p1.screen.x, seg.p1.screen.y - 6);
    }
    if (seg.index < 3) { // chequered start/finish strip
      for (let c = 0; c < 8; c++) {
        const fx1 = seg.p1.screen.x - seg.p1.screen.w + (2 * seg.p1.screen.w * c / 8);
        const fx2 = seg.p2.screen.x - seg.p2.screen.w + (2 * seg.p2.screen.w * c / 8);
        const fw1 = 2 * seg.p1.screen.w / 8, fw2 = 2 * seg.p2.screen.w / 8;
        poly(ctx, fx1, seg.p1.screen.y, fx1 + fw1, seg.p1.screen.y, fx2 + fw2, seg.p2.screen.y, fx2, seg.p2.screen.y,
          (c + seg.index) % 2 ? '#111' : '#fff');
      }
    }
    maxY = seg.p1.screen.y;
  }

  // Sprites, items, hazards and rivals, far to near.
  const byIndex = new Map(drawn.map(s => [s.index, s]));
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    if (seg.sprite) {
      const sx = seg.p1.screen.x + seg.p1.screen.scale * seg.sprite.offset * ROAD_W * W / 2;
      drawLandmark(ctx, seg.sprite.kind, sx, seg.p1.screen.y, seg.p1.screen.scale, G.track);
    }
    if (seg.gantry) drawGantry(ctx, seg);
    if (seg.itemRow) for (const lane of [-0.72, -0.24, 0.24, 0.72]) {
      const ix = seg.p1.screen.x + seg.p1.screen.scale * lane * ROAD_W * W / 2;
      drawItemBox(ctx, ix, seg.p1.screen.y, Math.max(10, seg.p1.screen.w * 0.22), G.time, lane);
    }
  }
  for (const hz of G.hazards) {
    const rel = hz.progress - G.playerProgress;
    if (rel < -400 || rel > DRAW * SEG_LEN) continue;
    const seg = byIndex.get(Math.floor(((hz.progress % built.length) + built.length) % built.length / SEG_LEN));
    if (!seg) continue;
    const hx = seg.p1.screen.x + seg.p1.screen.scale * hz.offset * ROAD_W * W / 2;
    const s = Math.max(8, seg.p1.screen.w * 0.2);
    ctx.fillStyle = '#1c2433'; ctx.beginPath(); ctx.ellipse(hx, seg.p1.screen.y - s * 0.2, s * 0.5, s * 0.34, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd23f'; ctx.font = `bold ${s * 0.55}px Verdana`; ctx.textAlign = 'center';
    ctx.fillText('⚓', hx, seg.p1.screen.y - s * 0.02);
  }
  const visible = (G.mode === 'trial' ? [] : G.racers).filter(r => !r.isPlayer)
    .map(r => ({ r, rel: r.progress - G.playerProgress }))
    .filter(v => v.rel > -600 && v.rel < DRAW * SEG_LEN)
    .sort((a, b) => b.rel - a.rel);
  for (const { r, rel } of visible) {
    const segIdx = Math.floor((((r.progress % built.length) + built.length) % built.length) / SEG_LEN);
    const seg = byIndex.get(segIdx); if (!seg) continue;
    const pct = ((r.progress % SEG_LEN) + SEG_LEN) % SEG_LEN / SEG_LEN;
    const scale = seg.p1.screen.scale + (seg.p2.screen.scale - seg.p1.screen.scale) * pct;
    const rx = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * pct + scale * r.offset * ROAD_W * W / 2;
    const ry = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * pct;
    const size = Math.max(14, scale * ROAD_W * W / 2 * 0.27);
    const spinAngle = r.spin > 0 ? Math.sin(G.time * 22 + r.id) * 0.9 : Math.sin(G.time * 3 + r.wobble) * 0.04;
    drawKart(ctx, rx, ry, size, r, spinAngle, { name: r.name, flame: r.boost > 0 ? 2 : 0 });
    if (r.spin > 0) {
      ctx.fillStyle = '#ffd23f'; ctx.font = `bold ${Math.max(16, size * 0.4)}px Verdana`; ctx.textAlign = 'center';
      ctx.fillText('✦ ✦', rx, ry - size * 1.45);
    }
  }
  drawParticles(ctx, G);
  // Player kart, low centre, leaning with steering and drift.
  const bounce = G.reducedMotion ? 0 : Math.sin(G.time * 31) * (G.speedRatio * 3);
  const px = W / 2 - G.steerVisual * 26, py = H - 38 + bounce - (G.hop > 0 ? Math.sin(G.hop * Math.PI) * 90 : 0);
  drawKart(ctx, px, py, 235, G.racers[0], G.driftAngle, { flame: G.boostTier || (G.boostTime > 0 ? 3 : 0) });
  if (G.shield > 0) {
    ctx.strokeStyle = 'rgba(76,201,240,.9)'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.ellipse(px, py - 95, 150, 118, 0, 0, 7); ctx.stroke();
  }
}

function drawGantry(ctx, seg) {
  const w = seg.p1.screen.w, x = seg.p1.screen.x, y = seg.p1.screen.y;
  if (w < 40) return;
  ctx.fillStyle = '#14213d';
  ctx.fillRect(x - w * 1.18, y - w * 0.92, w * 0.09, w * 0.92);
  ctx.fillRect(x + w * 1.09, y - w * 0.92, w * 0.09, w * 0.92);
  ctx.fillRect(x - w * 1.18, y - w * 1.06, w * 2.36, w * 0.2);
  ctx.fillStyle = '#ffd23f'; ctx.font = `bold ${Math.min(40, w * 0.13)}px Verdana`; ctx.textAlign = 'center';
  ctx.fillText('★ FLIPBANK GP ★', x, y - w * 0.92);
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#111' : '#fff';
    ctx.fillRect(x - w * 1.18 + i * w * 0.197, y - w * 0.86, w * 0.197, w * 0.07);
  }
}

function drawParticles(ctx, G) {
  for (const p of G.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Skid marks trail behind the player while drifting.
  ctx.strokeStyle = 'rgba(20,20,26,.55)'; ctx.lineCap = 'round';
  for (const m of G.skidMarks) {
    ctx.lineWidth = m.width; ctx.beginPath(); ctx.moveTo(m.x1, m.y1); ctx.lineTo(m.x2, m.y2); ctx.stroke();
  }
}

import { CHARS, EITHY, WORLD, BOUNDS } from './config.js';

import { held } from './controls.js';

const DIRS = { up: [0,-1], down: [0,1], left: [-1,0], right: [1,0] };
const WALL = 16;

const sprites = {};
// JPG بلا شفافية: نمسح الخلفية المتصلة بحواف كل إطار (بلون زاويته)
function cutout(img, frames) {
  const c = document.createElement('canvas'), W = c.width = img.naturalWidth, H = c.height = img.naturalHeight;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0);
  const data = g.getImageData(0, 0, W, H), d = data.data, fw = Math.floor(W / frames);
  for (let f = 0; f < frames; f++) {
    const x0 = f * fw, key = d.slice(x0 * 4, x0 * 4 + 3), seen = new Uint8Array(fw * H), todo = [];
    for (let x = 0; x < fw; x++) todo.push(x, 0, x, H - 1);
    for (let y = 0; y < H; y++) todo.push(0, y, fw - 1, y);
    while (todo.length) {
      const y = todo.pop(), x = todo.pop();
      if (x < 0 || y < 0 || x >= fw || y >= H || seen[y * fw + x]) continue;
      seen[y * fw + x] = 1;
      const i = (y * W + x0 + x) * 4;
      if (Math.abs(d[i] - key[0]) + Math.abs(d[i + 1] - key[1]) + Math.abs(d[i + 2] - key[2]) > 48) continue;
      d[i + 3] = 0;
      todo.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
    }
  }
  g.putImageData(data, 0, 0);
  // حدود المحتوى المرئي عبر كل الإطارات: أساس توحيد الطول وخط الأرض
  let left = fw, right = 0, top = H, bottom = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < fw * frames; x++) if (d[(y * W + x) * 4 + 3] > 20) {
    left = Math.min(left, x % fw); right = Math.max(right, x % fw + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1);
  }
  if (right <= left) { left = top = 0; right = fw; bottom = H; }
  return { img: c, frames, fw, left, top, w: right - left, h: bottom - top };
}
for (const k of [...Object.keys(CHARS).filter(k => !CHARS[k].locked), 'eithy']) {
  const img = new Image();
  img.onload = () => {
    const frames = k === 'eithy' ? 8 : Math.max(1, Math.round(img.naturalWidth / img.naturalHeight));
    sprites[k] = cutout(img, frames);
  };
  img.src = `./assets/${k}/sprite.jpg`;
}
const view = {}, trail = [], cam = { x: 600, y: 400 };
let last = 0, sent = 0, local = null;
const hash = (x, y) => (Math.imul(x, 374761393) ^ Math.imul(y, 668265263)) >>> 0;

export function tick(t, canvas, state, net, active) {
  const scale = Math.max(2, Math.floor(Math.min(innerWidth, innerHeight) / 220));
  const W = Math.ceil(innerWidth / scale), H = Math.ceil(innerHeight / scale);
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  const g = canvas.getContext('2d'); g.imageSmoothingEnabled = false;
  const dt = Math.min((t - last) / 1000, .05); last = t;

  let dx = 0, dy = 0;
  if (state.phase === 'lobby') held.forEach(k => { dx += DIRS[k][0]; dy += DIRS[k][1]; });
  const n = Math.hypot(dx, dy) || 1; dx *= 90 * dt / n; dy *= 90 * dt / n;
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  // الكاميرا لا تتجاوز السور؛ وإذا كانت الشاشة أكبر من الساحة تتوسّطها
  const follow = (v, size, view) => view >= size + WALL * 2 ? size / 2 : clamp(v, view / 2 - WALL, size + WALL - view / 2);
  const me = state.seats[active];
  if (active !== null && me?.owner === net.id) {
    if (local?.seat !== active) local = { seat: active, x: me.x, y: me.y };
    local.x = clamp(local.x + dx, BOUNDS.minX, BOUNDS.maxX); local.y = clamp(local.y + dy, BOUNDS.minY, BOUNDS.maxY);
    if (t - sent > 70 && Math.hypot(local.x - me.x, local.y - me.y) > .5) { sent = t; net.send({ type: 'move', seat: active, x: local.x, y: local.y }); }
    cam.x = local.x; cam.y = local.y;
  } else { local = null; cam.x += dx; cam.y += dy; }
  cam.x = follow(cam.x, WORLD.w, W); cam.y = follow(cam.y, WORLD.h, H);

  const actors = [];
  state.seats.forEach((s, i) => {
    if (!s.owner) { delete view[i]; return; }
    const p = local?.seat === i ? local : s;
    const v = view[i] ||= { x: p.x, y: p.y, face: 1, turn: 1, drop: 0 };
    const mx = p.x - v.x, my = p.y - v.y;
    v.moving = Math.hypot(mx, my) > .3;
    if (Math.abs(mx) > .2) v.face = Math.sign(mx);
    v.x += mx * .4; v.y += my * .4; v.turn += (v.face - v.turn) * .25;
    if (v.moving && t - v.drop > 110) { v.drop = t; trail.push({ x: v.x, y: v.y, t }); }
    actors.push({ s, v, id: i === EITHY ? 'eithy' : s.char });
  });
  while (trail.length && t - trail[0].t > 1800) trail.shift();

  const ox = Math.round(cam.x - W / 2), oy = Math.round(cam.y - H / 2);
  g.fillStyle = '#0B1410'; g.fillRect(0, 0, W, H);
  for (const p of trail) {
    const age = (t - p.t) / 1800;
    g.strokeStyle = `rgba(120,170,140,${(1 - age) * .25})`;
    g.beginPath(); g.ellipse(p.x - ox, p.y - oy, 4 + age * 14, 2 + age * 6, 0, 0, 7); g.stroke();
  }
  const push = [...actors.map(a => ({ x: a.v.x, y: a.v.y, k: 1 })), ...trail.map(p => ({ x: p.x, y: p.y, k: 1 - (t - p.t) / 1800 }))];
  const C = 9;
  for (let cy = Math.floor(oy / C) - 1; cy * C < oy + H + 9; cy++)
    for (let cx = Math.floor(ox / C) - 1; cx * C < ox + W + 9; cx++) {
      if (cx < 0 || cy < 1 || cx * C >= WORLD.w - C || cy * C >= WORLD.h) continue;
      const h = hash(cx, cy), x = cx * C + h % C, y = cy * C + (h >>> 8) % C, len = 4 + (h >>> 16) % 5;
      let bend = Math.sin(t / 700 + x / 23 + y / 31) * 1.5, flat = 0;
      for (const p of push) {
        const ax = x - p.x, ay = y - p.y;
        if (Math.abs(ax) < 14 && Math.abs(ay) < 9) {
          const f = (1 - Math.abs(ax) / 14) * p.k;
          if (f > flat) { flat = f; bend += (ax < 0 ? -5 : 5) * f; }
        }
      }
      g.strokeStyle = ['#13221A', '#193023', '#21402D'][h % 3];
      g.beginPath(); g.moveTo(x - ox + .5, y - oy);
      g.quadraticCurveTo(x - ox, y - oy - len / 2, x - ox + bend, y - oy - len * (1 - flat * .6)); g.stroke();
    }

  const rect = (c, x, y, w, h) => { g.fillStyle = c; g.fillRect(x - ox, y - oy, w, h); };
  const W2 = WORLD.w, H2 = WORLD.h;
  for (let x = -WALL; x < W2 + WALL; x += 24) for (const y of [-WALL, H2]) {
    rect('#08070C', x, y, 24, WALL); rect('#35304A', x + 1, y + 1, 22, WALL - 3); rect('#4A445F', x + 1, y + 1, 22, 2);
  }
  for (let y = 0; y < H2; y += 16) for (const x of [-WALL, W2]) {
    rect('#08070C', x, y, WALL, 16); rect('#35304A', x + 1, y + 1, WALL - 2, 14); rect('#4A445F', x + 1, y + 1, WALL - 2, 2);
  }
  for (const x of [-WALL, W2]) for (const y of [-WALL, H2]) { rect('#E0B85A', x, y, WALL, WALL); rect('#D63B4D', x + 4, y + 4, 8, 8); }

  actors.sort((a, b) => a.v.y - b.v.y).forEach(({ s, v, id }) => {
    const x = Math.round(v.x - ox), y = Math.round(v.y - oy), sprite = sprites[id], look = CHARS[id] || { name: 'Eithy', color: '#D63B4D' };
    // قفزة عند المشي، وتنفّس هادئ عند الوقوف
    const hop = v.moving ? Math.round(Math.abs(Math.sin(t / 90)) * 3) : Math.round((Math.sin(t / 420 + s.x) + 1) / 2);
    g.fillStyle = '#0008'; g.fillRect(x - 8, y - 1, 16, 3);
    g.save(); g.translate(x, y - hop); g.scale(Math.abs(v.turn) < .1 ? .1 : v.turn, 1); // انقلاب اللوح الكرتوني
    if (sprite) {
      const { img, frames, fw, left, top, w, h } = sprite;
      const step = Math.floor(t / 140);
      // إيثي: الإطارات 1-4 وقوف، 5-8 مشي
      const f = id === 'eithy' ? (v.moving ? 4 : 0) + step % 4 : v.moving ? step % frames : 0;
      const dh = id === 'eithy' ? 46 : 38, dw = Math.round(w * dh / h); // نفس المقياس أفقياً وعمودياً
      g.drawImage(img, f * fw + left, top, w, h, -Math.round(dw / 2), -dh, dw, dh);
    } else {
      if (id === 'eithy') g.scale(1.2, 1.2);
      const box = (c, a, b, w, h) => { g.fillStyle = c; g.fillRect(a, b, w, h); };
      box('#EEE8DC', -9, -30, 18, 30); box('#12101A', -8, -29, 16, 28);
      box(look.color, -7, -15, 14, 11); box('#E8CFB5', -6, -26, 12, 11);
      box(look.color, -7, -28, 14, 5); box('#12101A', -3, -21, 2, 3); box('#12101A', 3, -21, 2, 3);
    }
    g.restore();
    g.font = '8px sans-serif'; g.textAlign = 'center'; g.fillStyle = s.ready ? '#E0B85A' : '#EEE8DC';
    g.fillText(look.name + (s.ready ? ' ✓' : ''), x, y - (id === 'eithy' ? 52 : 43));
  });
}

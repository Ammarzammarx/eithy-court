import { CHARS, ROOM, EITHY } from './config.js';

const sheets = {};
for (const k in CHARS) { const i = new Image(); i.src = `./assets/${k}/lobby_sheet.png`; sheets[k] = i; }
const keys = new Set();
const DIRS = { KeyW: [0,-1], ArrowUp: [0,-1], KeyS: [0,1], ArrowDown: [0,1], KeyA: [-1,0], ArrowLeft: [-1,0], KeyD: [1,0], ArrowRight: [1,0] };
addEventListener('keydown', e => {
  if (!DIRS[e.code] || e.target.matches('input,select')) return;
  e.preventDefault(); keys.add(e.code);
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());

const anim = {}; // موضع العرض واتجاه كل مقعد
let last = 0, sent = 0, local = null;

export function tick(t, canvas, state, net, active) {
  const dt = Math.min((t - last) / 1000, .05); last = t;
  const g = canvas.getContext('2d'); g.imageSmoothingEnabled = false;
  g.fillStyle = '#1C1927'; g.fillRect(0, 0, ROOM.w, ROOM.h);
  g.fillStyle = '#242033';
  for (let x = 0; x < ROOM.w; x += 20) for (let y = 40; y < ROOM.h; y += 20) if ((x + y) % 40 === 0) g.fillRect(x, y, 20, 20);
  g.fillStyle = '#D63B4D'; g.fillRect(140, 0, 40, ROOM.h);

  const me = state.seats[active];
  if (active !== EITHY && me?.owner === net.id) {
    if (local?.seat !== active) local = { seat: active, x: me.x, y: me.y };
    let dx = 0, dy = 0;
    keys.forEach(k => { dx += DIRS[k][0]; dy += DIRS[k][1]; });
    if (dx || dy) {
      const n = Math.hypot(dx, dy) || 1;
      local.x = Math.max(8, Math.min(ROOM.w - 8, local.x + dx / n * 70 * dt));
      local.y = Math.max(40, Math.min(ROOM.h - 8, local.y + dy / n * 70 * dt));
    }
    if (t - sent > 70 && (Math.abs(local.x - me.x) > .5 || Math.abs(local.y - me.y) > .5)) {
      sent = t; net.send({ type: 'move', seat: active, x: local.x, y: local.y });
    }
  } else local = null;

  state.seats.slice(0, EITHY).map((s, i) => ({ s, i })).filter(o => o.s.owner)
    .sort((a, b) => a.s.y - b.s.y).forEach(({ s, i }) => {
      const p = local?.seat === i ? local : s;
      const a = anim[i] ||= { x: p.x, y: p.y, dir: 0 };
      const dx = p.x - a.x, dy = p.y - a.y, moving = Math.hypot(dx, dy) > .3;
      if (moving) a.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 1 : 2) : (dy < 0 ? 3 : 0);
      a.x += dx * .4; a.y += dy * .4;
      draw(g, s, Math.round(a.x), Math.round(a.y), a.dir, moving ? Math.floor(t / 130) % 4 : 0);
    });
}
// lobby_sheet: شبكة 4×4، الصفوف: أسفل، يسار، يمين، أعلى
function draw(g, s, x, y, dir, frame) {
  const img = sheets[s.char];
  if (img.complete && img.naturalWidth) {
    const w = img.naturalWidth / 4, h = img.naturalHeight / 4;
    g.drawImage(img, frame * w, dir * h, w, h, x - 16, y - 30, 32, 32);
  } else {
    const step = frame % 2;
    g.fillStyle = CHARS[s.char].color; g.fillRect(x - 6, y - 14, 12, 11);
    g.fillStyle = '#EEE8DC'; g.fillRect(x - 5, y - 23, 10, 9);
    g.fillStyle = '#12101A'; g.fillRect(x - 5, y - 3, 4, 4 - step); g.fillRect(x + 1, y - 3, 4, 3 + step);
    if (dir !== 3) { g.fillRect(x - 3 + (dir === 2) * 2 - (dir === 1) * 2, y - 20, 2, 2); g.fillRect(x + 1 + (dir === 2) * 2 - (dir === 1) * 2, y - 20, 2, 2); }
  }
  g.font = '8px sans-serif'; g.textAlign = 'center'; g.fillStyle = s.ready ? '#E0B85A' : '#EEE8DC';
  g.fillText(CHARS[s.char].name + (s.ready ? ' ✓' : ''), x, y - 33 < 8 ? y + 10 : y - 33);
}

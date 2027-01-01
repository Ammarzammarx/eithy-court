const KEY = 'eithy-controls', DIRS = ['up', 'left', 'down', 'right'];
export const PRESETS = {
  wasd: { up: 'KeyW', left: 'KeyA', down: 'KeyS', right: 'KeyD' },
  arrows: { up: 'ArrowUp', left: 'ArrowLeft', down: 'ArrowDown', right: 'ArrowRight' },
};
export const controls = { mode: matchMedia('(pointer: coarse)').matches ? 'touch' : 'pc', keys: { ...PRESETS.wasd } };
try {
  const s = JSON.parse(localStorage.getItem(KEY));
  if (['pc', 'touch'].includes(s?.mode)) controls.mode = s.mode;
  if (DIRS.every(d => typeof s?.keys?.[d] === 'string')) controls.keys = s.keys;
} catch (e) { console.error('[controls]', e); }
export function save() {
  try { localStorage.setItem(KEY, JSON.stringify(controls)); } catch (e) { console.error('[controls]', e); }
}
export const held = new Set();
let capture = null;
const dirOf = code => controls.mode === 'pc' && DIRS.find(d => controls.keys[d] === code);

// يلتقط أربع ضغطات بالترتيب: أعلى، يسار، أسفل، يمين (Esc للإلغاء)
export function rebind(onStep) {
  const keys = {};
  let i = 0;
  onStep(DIRS[0]);
  capture = code => {
    if (code === 'Escape') { capture = null; return onStep(null); }
    if (Object.values(keys).includes(code)) return;
    keys[DIRS[i++]] = code;
    if (i < 4) return onStep(DIRS[i]);
    capture = null; controls.keys = keys; save(); onStep(null);
  };
}
addEventListener('keydown', e => {
  if (capture) { e.preventDefault(); return capture(e.code); }
  const d = dirOf(e.code);
  if (d && !e.target.matches('input,select')) { e.preventDefault(); held.add(d); }
});
addEventListener('keyup', e => held.delete(dirOf(e.code)));
addEventListener('blur', () => held.clear());
for (const b of document.querySelectorAll('#dpad button')) {
  b.onpointerdown = e => { e.preventDefault(); b.setPointerCapture(e.pointerId); held.add(b.dataset.k); };
  b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => held.delete(b.dataset.k);
}

const KEY = 'eithy-banter';
export let bank = [
  { id: 'welcome', text: 'أهلاً بكم في بلاطي.', seat: -1, audio: true },
];
const valid = l => l && /^[\w-]{1,40}$/.test(l.id) && typeof l.text === 'string';
try { const saved = JSON.parse(localStorage.getItem(KEY)); if (Array.isArray(saved)) bank = saved.filter(valid); } catch (e) { console.error('[bank]', e); }

export function save(lines = bank) {
  bank = lines.filter(valid);
  try { localStorage.setItem(KEY, JSON.stringify(bank)); } catch (e) { console.error('[bank]', e); }
}
export function exportBank() {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([JSON.stringify(bank, null, 2)], { type: 'application/json' }));
  a.download = 'eithy-banter.json'; a.click();
}
export async function importBank(file) {
  try {
    const list = JSON.parse(await file.text());
    if (!Array.isArray(list)) throw new Error('not a list');
    const map = new Map([...bank, ...list.filter(valid)].map(l => [l.id, l]));
    save([...map.values()]); return true;
  } catch (e) { console.error('[import]', e); return false; }
}

let audio, turn = 0;
function tts(text) {
  try {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = /[\u0600-\u06FF]/.test(text) ? 'ar-SA' : 'en-US';
    u.pitch = .7; u.rate = .9; speechSynthesis.speak(u);
  } catch (e) { console.error('[tts]', e); }
}
// يجرّب mp3 ثم wav ثم النطق الآلي
export async function play(line) {
  const mine = ++turn;
  audio?.pause(); window.speechSynthesis?.cancel();
  if (line.audio && /^[\w-]{1,40}$/.test(line.vo)) for (const ext of ['mp3', 'wav']) {
    try { audio = new Audio(`./assets/eithy/vo/${line.vo}.${ext}`); await audio.play(); return; }
    catch (e) { console.warn('[vo]', line.vo, ext, e.name); }
    if (mine !== turn) return;
  }
  if (mine === turn) tts(line.text);
}

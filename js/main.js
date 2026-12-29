import { CHARS, EITHY, MINIGAMES, DIFFICULTY, SPEED, ROOM } from './config.js';
import * as Net from './net.js';
import { el } from './ui.js';
import { tick } from './lobby.js';
import { panel } from './eithy.js';

const app = document.getElementById('app');
const status = m => document.getElementById('status').textContent = m;
let net, state, active = null, signature = '', spoken = 0, canvas;

function onState(s) {
  state = s;
  if (!net) return;
  if (!net.solo) { const i = s.seats.findIndex(x => x.owner === net.id); active = i < 0 ? null : i; }
  const sig = JSON.stringify([s.phase, s.taunt, active, s.seats.map(x => [x.owner, x.char, x.ready])]);
  if (sig !== signature) { signature = sig; render(); }
}

function menu() {
  const code = el('input', { placeholder: 'رمز الغرفة', maxLength: 5, dir: 'ltr' });
  const test = el('input', { type: 'checkbox' });
  const begin = make => {
    if (!test.checked && !window.Peer) return status('لم تُحمّل مكتبة PeerJS، تحقق من الاتصال');
    status('جارٍ الاتصال…'); net = make(); net.start();
    if (net.solo) status('تجربة فردية: بدّل المقعد من البطاقات');
  };
  app.replaceChildren(el('h2', {}, 'ادخلوا البلاط'),
    el('label', { className: 'row' }, test, 'تجربة فردية (5 مقاعد)'),
    el('div', { className: 'row' },
      el('button', { className: 'primary', onclick: () => begin(() => test.checked ? Net.solo(onState) : Net.host(onState, status)) }, 'أنشئ غرفة')),
    el('div', { className: 'row' }, code,
      el('button', { onclick: () => { const c = code.value.trim().toUpperCase(); if (c) { test.checked = false; begin(() => Net.join(c, onState, status)); } } }, 'انضم')));
}

function portrait(key, label) {
  const box = el('div', { className: 'avatar' }, label[0]);
  const img = el('img', { className: 'avatar', alt: label });
  img.onload = () => box.replaceWith(img);
  img.src = `./assets/${key}/master.png`;
  return box;
}

function seatCard(s, i) {
  const mine = s.owner === net.id, open = !s.owner || mine;
  const claim = char => { active = i; net.send({ type: 'claim', seat: i, char }); signature = ''; onState(state); };
  const card = el('div', { className: 'seat' + (active === i ? ' mine' : '') },
    el('h3', {}, i === EITHY ? 'Eithy (الإلهة)' : `اللاعب ${i + 1}`));
  if (s.char) card.append(portrait(s.char, CHARS[s.char]?.name || 'Eithy'));
  if (i === EITHY) card.append(el('button', { disabled: !open, onclick: () => claim() }, s.owner && !mine ? 'المقعد محجوز' : 'اجلس'));
  else card.append(el('div', { className: 'row' }, ...Object.entries(CHARS).map(([k, c]) =>
    el('button', { className: s.char === k ? 'on' : '', onclick: () => claim(k),
      disabled: !open || state.seats.some((o, j) => j !== i && o.char === k) }, c.name))));
  if (mine && i !== EITHY) card.append(el('button', { onclick: () => net.send({ type: 'ready', seat: i }) }, s.ready ? 'إلغاء الجاهزية' : 'أنا جاهز'));
  return card;
}

function speak(text) {
  try {
    if (!('speechSynthesis' in window)) return;
    const u = new SpeechSynthesisUtterance(text);
    u.lang = /[\u0600-\u06FF]/.test(text) ? 'ar-SA' : 'en-US';
    speechSynthesis.cancel(); speechSynthesis.speak(u);
  } catch (e) { console.error('[tts]', e); }
}

function render() {
  canvas = null;
  const eithy = state.seats[EITHY].owner === net.id && (net.solo ? active === EITHY : true);
  if (state.phase === 'lobby') {
    canvas = el('canvas', { width: ROOM.w, height: ROOM.h });
    app.replaceChildren(el('div', { className: 'grid' }, ...state.seats.map(seatCard)),
      el('p', {}, 'تحركوا بمفاتيح WASD أو الأسهم'), canvas, eithy ? panel(state, net) : '');
    return;
  }
  const r = state.round;
  const mine = r.players[active]?.taunt;
  const line = state.taunt?.text || mine || r.players.find(p => p.taunt)?.taunt || 'الإلهة تراقبكم.';
  const nodes = [el('div', { className: 'banner' }, line),
    el('h2', {}, MINIGAMES.find(m => m.id === r.gameId)?.title || r.gameId),
    el('p', {}, 'اللعبة نفسها قيد البناء. هذه إعدادات الجولة المستلمة:'),
    el('div', { className: 'grid' }, ...r.players.map(p => el('div', { className: 'seat' },
      el('h3', {}, CHARS[p.char]?.name || ''), el('div', {}, `الصعوبة: ${DIFFICULTY[p.difficulty]}`),
      el('div', {}, `سرعة 2x: ${SPEED[p.speed]}`), el('div', {}, p.taunt)))),
    el('button', { onclick: () => speak(line) }, 'أعد نطق العبارة')];
  if (net.solo) nodes.push(el('button', { onclick: () => { active = EITHY; signature = ''; onState(state); } }, 'لوحة الإلهة'));
  if (eithy) {
    const input = el('input', { placeholder: 'عبارة جديدة', maxLength: 200 });
    nodes.push(el('div', { className: 'row' }, input,
      el('button', { className: 'primary', onclick: () => input.value.trim() && net.send({ type: 'taunt', text: input.value.trim() }) }, 'أرسل العبارة'),
      el('button', { onclick: () => net.send({ type: 'lobby' }) }, 'ارجع للردهة')));
  }
  app.replaceChildren(...nodes);
  const id = state.taunt?.id || 1;
  if (id !== spoken) { spoken = id; speak(line); }
  if (!state.taunt) spoken = 1;
}

requestAnimationFrame(function loop(t) {
  if (canvas && state) tick(t, canvas, state, net, active);
  requestAnimationFrame(loop);
});
menu();

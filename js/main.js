import { CHARS, EITHY, MINIGAMES, DIFFICULTY, SPEED } from './config.js';
import * as Net from './net.js';
import * as Voice from './voice.js';
import { seated } from './state.js';
import { el, select } from './ui.js';
import { controls, save as saveControls, rebind, PRESETS } from './controls.js';
import { VERSION } from './config.js';
import { tick } from './lobby.js';

const $ = id => document.getElementById(id);
const hud = $('hud'), modal = $('modal'), banner = $('banner'), canvas = $('stage');
const status = m => $('status').textContent = m;
let net, state, active = null, pick = null, adding = false, open = '', sig = '', heard = 0, timer;
const cfg = { game: MINIGAMES[0].id, players: {} };
const draft = { text: '', seat: -1, id: '', audio: false };
const btn = (text, onclick, props) => el('button', { onclick, ...props }, text);
const box = (...kids) => el('div', { className: 'card' }, ...kids);
const who = i => CHARS[state.seats[i]?.char]?.name || `مقعد ${i + 1}`;

function onState(s) {
  state = s;
  if (!net) return;
  if (!net.solo) { const i = s.seats.findIndex(x => x.owner === net.id); active = i < 0 ? null : i; }
  if (s.taunt && s.taunt.id !== heard) { heard = s.taunt.id; announce(s.taunt); }
  const next = JSON.stringify([s.phase, active, s.seats.map(x => [x.owner, x.char, x.ready])]);
  if (next !== sig) { sig = next; render(); }
}

function announce(line) {
  const target = line.seat >= 0 && state.seats[line.seat]?.char ? `إلى ${who(line.seat)}: ` : '';
  banner.textContent = target + line.text; banner.hidden = false;
  banner.onclick = () => Voice.play(line);
  clearTimeout(timer); timer = setTimeout(() => banner.hidden = true, 9000);
  Voice.play(line);
}

function picker() {
  const me = state.seats.findIndex(x => x.owner === net.id);
  const isEithy = state.seats[EITHY].owner === net.id;
  modal.hidden = !(net.solo ? adding : !isEithy && me < 0);
  if (modal.hidden) return;
  const taken = k => state.seats.some(x => x.char === k);
  if (pick && taken(pick)) pick = null;
  const full = seated(state).length >= 4;
  modal.replaceChildren(box(el('h2', {}, state.phase !== 'lobby' ? 'الجولة جارية، انتظر' : full ? 'المقاعد ممتلئة' : 'اختر شخصيتك'),
    el('div', { className: 'grid' }, ...Object.entries(CHARS).map(([k, c]) => {
      const b = btn('', () => { pick = k; picker(); }, { disabled: c.locked || taken(k), className: pick === k ? 'on' : '' });
      if (!c.locked) { const img = el('img', { src: `./assets/${k}/master.jpg`, alt: '' }); img.onerror = () => img.remove(); b.append(img); }
      b.append(c.name); return b;
    })),
    el('div', { className: 'row' },
      btn('تأكيد', () => { adding = false; const k = pick; pick = null; net.send({ type: 'claim', char: k }); picker(); },
        { className: 'primary', disabled: !pick || full || state.phase !== 'lobby' }),
      net.solo ? btn('إلغاء', () => { adding = false; picker(); }) : null)));
}

function control() {
  const lines = el('datalist', { id: 'lines' }, ...Voice.bank.map(l => el('option', { value: l.text })));
  const rows = state.seats.slice(0, EITHY).map((s, i) => {
    if (!s.owner) return null;
    const p = cfg.players[i] ||= { difficulty: 'normal', speed: 'off', taunt: '' };
    const input = el('input', { value: p.taunt, placeholder: 'عبارة الافتتاح', maxLength: 200 });
    input.setAttribute('list', 'lines'); input.oninput = () => p.taunt = input.value;
    return box(el('h3', {}, who(i) + (s.ready ? ' ✓' : '')),
      select('الصعوبة', DIFFICULTY, p.difficulty, v => p.difficulty = v),
      select('سرعة 2x', SPEED, p.speed, v => p.speed = v), input);
  });
  const start = () => net.send({ type: 'start', roundConfig: { gameId: cfg.game,
    players: state.seats.slice(0, EITHY).flatMap((s, seat) => s.owner ? [{ seat, char: s.char, ...cfg.players[seat] }] : []) } });
  return box(el('h2', {}, 'حكم الإلهة'), lines,
    gameSelect(),
    ...MINIGAMES.filter(m => m.locked).map(m => el('div', { className: 'soon', title: m.note }, el('b', {}, `${m.title} (قريباً)`), el('div', {}, m.note))),
    ...rows, btn(`ابدأ الجولة (${seated(state).length})`, start, { className: 'primary', disabled: !seated(state).length }));
}

function gameSelect() {
  const node = select('اللعبة', Object.fromEntries(MINIGAMES.map(m => [m.id, m.locked ? `${m.title} (قريباً)` : m.title])), cfg.game, v => cfg.game = v);
  for (const m of MINIGAMES) if (m.locked) node.querySelector(`option[value="${m.id}"]`).disabled = true;
  return node;
}

// اختيار طريقة التحكم ومفاتيح الحركة
function settings() {
  const wrap = el('div');
  const label = code => code.replace(/^Key|^Digit/, '');
  const names = { up: 'أعلى', left: 'يسار', down: 'أسفل', right: 'يمين' };
  const draw = (waiting) => {
    const choose = (text, on, fn) => btn(text, () => { fn(); saveControls(); draw(); }, { className: on ? 'on' : '' });
    const same = p => JSON.stringify(controls.keys) === JSON.stringify(PRESETS[p]);
    wrap.replaceChildren(el('div', { className: 'row' },
      choose('موبايل / لمس', controls.mode === 'touch', () => controls.mode = 'touch'),
      choose('كمبيوتر', controls.mode === 'pc', () => controls.mode = 'pc')));
    if (controls.mode !== 'pc') return;
    wrap.append(el('div', { className: 'row' },
      choose('WASD', same('wasd'), () => controls.keys = { ...PRESETS.wasd }),
      choose('الأسهم', same('arrows'), () => controls.keys = { ...PRESETS.arrows }),
      btn('تخصيص', () => rebind(draw))),
      el('div', {}, waiting ? `اضغط مفتاح: ${names[waiting]} (Esc للإلغاء)` : Object.keys(names).map(d => `${names[d]}: ${label(controls.keys[d])}`).join('، ')));
  };
  draw();
  return wrap;
}

function banter() {
  const targets = { '-1': 'الجميع', ...Object.fromEntries([0, 1, 2, 3].map(i => [i, who(i)])) };
  const say = l => net.send({ type: 'taunt', text: l.text, vo: l.id, audio: l.audio, seat: l.seat });
  const text = el('input', { value: draft.text, placeholder: 'سطر أو نكتة داخلية', maxLength: 200 });
  const id = el('input', { value: draft.id, placeholder: 'اسم ملف الصوت (إنجليزي، اختياري)', dir: 'ltr', maxLength: 40 });
  text.oninput = () => draft.text = text.value; id.oninput = () => draft.id = id.value;
  const check = el('input', { type: 'checkbox', checked: draft.audio });
  check.onchange = () => draft.audio = check.checked;
  const add = () => {
    const key = draft.id.trim() || `line-${Date.now()}`;
    if (!draft.text.trim() || !/^[\w-]+$/.test(key)) return status('اكتب السطر، واسم الملف بحروف إنجليزية وأرقام فقط');
    Voice.save([...Voice.bank.filter(l => l.id !== key), { id: key, text: draft.text.trim(), seat: draft.seat, audio: draft.audio }]);
    Object.assign(draft, { text: '', id: '' }); render();
  };
  const file = el('input', { type: 'file', accept: '.json', hidden: true });
  file.onchange = async () => { if (await Voice.importBank(file.files[0])) render(); else status('ملف غير صالح'); };
  return box(el('h2', {}, 'بنك العبارات'), text, select('الهدف', targets, draft.seat, v => draft.seat = +v), id,
    el('label', { className: 'row' }, check, 'تسجيل صوتي'), btn('احفظ السطر', add),
    ...Voice.bank.map(l => el('div', { className: 'row' },
      btn('▶', () => say(l), { className: 'primary' }), el('span', {}, `${targets[l.seat]}: ${l.text}${l.audio ? ` (${l.id})` : ''}`),
      btn('✕', () => { Voice.save(Voice.bank.filter(x => x !== l)); render(); }, { ariaLabel: 'حذف' }))),
    el('div', { className: 'row' }, btn('تصدير', Voice.exportBank), el('label', { className: 'file' }, 'استيراد', file)));
}

function render() {
  const isEithy = state.seats[EITHY].owner === net.id;
  const lobby = state.phase === 'lobby';
  const kids = [];
  const toggle = (k, t) => btn(t, () => { open = open === k ? '' : k; render(); }, { className: open === k ? 'on' : '' });
  const bar = el('div', { className: 'row' });
  if (isEithy) bar.append(toggle('control', 'حكم الإلهة'), toggle('banter', 'العبارات'));
  if (net.solo) {
    bar.append(btn('+ لاعب', () => { adding = true; picker(); }, { disabled: !lobby || seated(state).length >= 4 }),
      btn('حرّك إيثي', () => { active = EITHY; sig = ''; onState(state); }, { className: active === EITHY ? 'on' : '' }),
      ...state.seats.slice(0, EITHY).flatMap((s, i) => s.owner ? [btn(who(i), () => { active = i; sig = ''; onState(state); }, { className: active === i ? 'on' : '' })] : []));
  }
  if (lobby && active !== null && active !== EITHY && state.seats[active].owner === net.id)
    bar.append(btn(state.seats[active].ready ? 'إلغاء الجاهزية' : 'أنا جاهز', () => net.send({ type: 'ready', seat: active })));
  kids.push(bar);
  if (!lobby) {
    const r = state.round;
    kids.push(box(el('h2', {}, MINIGAMES.find(m => m.id === r.gameId)?.title || r.gameId), el('p', {}, 'اللعبة قيد البناء. الإعدادات المستلمة:'),
      ...r.players.map(p => el('p', {}, `${CHARS[p.char]?.name}: ${DIFFICULTY[p.difficulty]}، 2x ${SPEED[p.speed]}. ${p.taunt}`)),
      isEithy ? btn('ارجع للردهة', () => net.send({ type: 'lobby' })) : null));
    const p = r.players.find(p => p.seat === active && p.taunt) || r.players.find(p => p.taunt);
    const key = JSON.stringify(r);
    if (p && key !== render.opened) {
      render.opened = key;
      const l = Voice.bank.find(l => l.text === p.taunt);
      announce({ text: p.taunt, seat: p.seat, vo: l?.id, audio: l?.audio });
    }
  } else render.opened = '';
  if (isEithy && open === 'control' && lobby) kids.push(control());
  if (isEithy && open === 'banter') kids.push(banter());
  const scroll = hud.scrollTop;
  hud.replaceChildren(...kids); hud.scrollTop = scroll;
  $('dpad').hidden = !lobby || controls.mode !== 'touch';
  picker();
}

function menu() {
  const code = el('input', { placeholder: 'رمز الغرفة', maxLength: 5, dir: 'ltr' });
  const test = el('input', { type: 'checkbox' });
  const begin = make => {
    if (!window.Peer && !test.checked) return status('لم تُحمّل PeerJS، تحقق من الاتصال');
    status('جارٍ الاتصال…'); net = make(); modal.hidden = true; net.start();
    if (net.solo) status('تجربة فردية: أضف لاعبين وبدّل بينهم');
  };
  modal.hidden = false;
  modal.replaceChildren(box(el('h2', {}, 'بلاط إيثي'), el('small', { dir: 'ltr' }, VERSION), settings(),
    el('label', { className: 'row' }, test, 'تجربة فردية'),
    btn('أنشئ غرفة (أنت إيثي)', () => begin(() => test.checked ? Net.solo(onState) : Net.host(onState, status)), { className: 'primary' }),
    el('div', { className: 'row' }, code, btn('انضم', () => {
      const c = code.value.trim().toUpperCase();
      if (c) { test.checked = false; begin(() => Net.join(c, onState, status)); }
    }))));
}

requestAnimationFrame(function loop(t) {
  if (state) tick(t, canvas, state, net, active);
  requestAnimationFrame(loop);
});
$('version').textContent = VERSION;
menu();

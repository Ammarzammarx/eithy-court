import { newState, apply, release } from './state.js';

const PREFIX = 'eithy-court-';
const log = where => err => console.error(`[net:${where}]`, err);

export function solo(onState) {
  const state = newState('solo');
  return { id: 'solo', code: 'SOLO', solo: true,
    send(a) { if (apply(state, { ...a, solo: true }, 'solo')) onState(state); },
    start() { onState(state); } };
}

export function host(onState, onStatus) {
  const code = Math.random().toString(36).slice(2, 7).toUpperCase();
  const peer = new Peer(PREFIX + code);
  const conns = new Set();
  let state = newState('host');
  const publish = () => { onState(state); conns.forEach(c => c.open && c.send({ type: 'state', state })); };
  peer.on('open', () => { onStatus(`رمز الغرفة: ${code}`); publish(); });
  peer.on('error', e => { log('host')(e); onStatus('تعذّر إنشاء الغرفة، حدّث الصفحة وحاول مجدداً'); });
  peer.on('connection', c => {
    if (conns.size >= 4) { c.on('open', () => c.close()); return; }
    conns.add(c);
    c.on('open', () => c.send({ type: 'state', state }));
    c.on('data', a => {
      // solo لا يُقبل من الشبكة
      if (a && apply(state, { ...a, solo: false }, c.peer)) publish();
    });
    c.on('close', () => { conns.delete(c); release(state, c.peer); publish(); });
    c.on('error', log('conn'));
  });
  return { id: 'host', code, send(a) { if (apply(state, a, 'host')) publish(); }, start() {} };
}

export function join(code, onState, onStatus) {
  const peer = new Peer();
  const api = { id: null, code, send() {}, start() {} };
  peer.on('open', id => {
    api.id = id;
    const c = peer.connect(PREFIX + code, { reliable: true });
    api.send = a => c.open && c.send(a);
    c.on('open', () => onStatus(`متصل بالغرفة ${code}`));
    c.on('data', m => m?.type === 'state' && onState(m.state));
    c.on('close', () => onStatus('انقطع الاتصال بالمضيف أو أن الغرفة ممتلئة'));
    c.on('error', log('conn'));
  });
  peer.on('error', e => { log('join')(e); onStatus('لم نجد الغرفة، تأكد من الرمز'); });
  return api;
}

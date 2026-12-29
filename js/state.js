import { EITHY, ROOM, CHARS } from './config.js';

export const newState = () => ({
  phase: 'lobby', round: null, taunt: null,
  seats: Array.from({ length: 5 }, (_, i) => ({ owner: null, char: null, ready: false, x: 50 + i * 55, y: 110 })),
});

// المنطق الوحيد الذي يغيّر الحالة (يعمل عند المضيف وفي الوضع الفردي)
export function apply(s, a, from) {
  const seat = s.seats[a.seat];
  const mine = seat && seat.owner === from;
  const isEithy = s.seats[EITHY].owner === from;
  switch (a.type) {
    case 'claim': {
      if (!seat || s.phase !== 'lobby' || (seat.owner && !mine)) return false;
      if (a.seat !== EITHY) {
        if (!Object.hasOwn(CHARS, a.char)) return false;
        if (s.seats.some((o, i) => i !== a.seat && o.char === a.char)) return false;
      }
      if (!a.solo) release(s, from);
      Object.assign(seat, { owner: from, char: a.seat === EITHY ? 'eithy' : a.char, ready: false });
      return true;
    }
    case 'move':
      if (!mine || a.seat === EITHY || s.phase !== 'lobby' || !Number.isFinite(a.x) || !Number.isFinite(a.y)) return false;
      seat.x = Math.max(8, Math.min(ROOM.w - 8, a.x));
      seat.y = Math.max(40, Math.min(ROOM.h - 8, a.y));
      return true;
    case 'ready':
      if (!mine || a.seat === EITHY) return false;
      seat.ready = !seat.ready; return true;
    case 'start':
      if (!isEithy || !canStart(s)) return false;
      s.phase = 'game'; s.round = a.roundConfig; return true;
    case 'taunt':
      if (!isEithy) return false;
      s.taunt = { text: String(a.text).slice(0, 200), id: Date.now() }; return true;
    case 'lobby':
      if (!isEithy) return false;
      s.phase = 'lobby'; s.round = s.taunt = null;
      s.seats.forEach(x => x.ready = false); return true;
  }
  return false;
}
export function release(s, owner) {
  s.seats.forEach(x => { if (x.owner === owner) Object.assign(x, { owner: null, char: null, ready: false }); });
}
export const canStart = s => s.seats.slice(0, EITHY).every(x => x.owner && x.ready);

import { EITHY, CHARS, BOUNDS, MINIGAMES } from './config.js';

export const newState = owner => ({
  phase: 'lobby', round: null, taunt: null,
  seats: Array.from({ length: 5 }, (_, i) => ({ owner: i === EITHY ? owner : null, char: null, ready: false, x: 540 + i * 40, y: 400 })),
});
export const seated = s => s.seats.slice(0, EITHY).filter(x => x.owner);

export function apply(s, a, from) {
  const seat = s.seats[a.seat];
  const mine = a.seat !== EITHY && seat?.owner === from;
  const isEithy = s.seats[EITHY].owner === from;
  switch (a.type) {
    case 'claim': {
      const c = Object.hasOwn(CHARS, a.char) && CHARS[a.char];
      if (s.phase !== 'lobby' || !c || c.locked || s.seats.some(o => o.char === a.char)) return false;
      if (!a.solo && (isEithy || s.seats.some(o => o.owner === from))) return false;
      const free = s.seats.slice(0, EITHY).find(o => !o.owner);
      if (!free) return false;
      Object.assign(free, { owner: from, char: a.char, ready: false });
      return true;
    }
    case 'move':
      if (seat?.owner !== from || s.phase !== 'lobby' || !Number.isFinite(a.x) || !Number.isFinite(a.y)) return false;
      seat.x = Math.max(BOUNDS.minX, Math.min(BOUNDS.maxX, a.x)); seat.y = Math.max(BOUNDS.minY, Math.min(BOUNDS.maxY, a.y));
      return true;
    case 'ready':
      if (!mine) return false;
      seat.ready = !seat.ready; return true;
    case 'start':
      if (!isEithy || !seated(s).length || !MINIGAMES.some(m => m.id === a.roundConfig?.gameId && !m.locked)) return false;
      s.phase = 'game'; s.round = a.roundConfig; s.taunt = null; return true;
    case 'taunt':
      if (!isEithy) return false;
      s.taunt = { text: String(a.text).slice(0, 200), vo: String(a.vo || ''), audio: !!a.audio, seat: a.seat, id: Date.now() };
      return true;
    case 'lobby':
      if (!isEithy) return false;
      s.phase = 'lobby'; s.round = s.taunt = null; s.seats.forEach(x => x.ready = false); return true;
  }
  return false;
}
export function release(s, owner) {
  s.seats.forEach(x => { if (x.owner === owner) Object.assign(x, { owner: null, char: null, ready: false }); });
}

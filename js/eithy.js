import { CHARS, EITHY, MINIGAMES, DIFFICULTY, SPEED } from './config.js';
import { canStart } from './state.js';
import { el, select } from './ui.js';

const cfg = { game: MINIGAMES[0].id, players: Array.from({ length: EITHY }, () => ({ difficulty: 'normal', speed: 'off', taunt: '' })) };

export function panel(state, net) {
  const games = Object.fromEntries(MINIGAMES.map(m => [m.id, m.title]));
  return el('section', {},
    el('h2', {}, 'حكم الإلهة'),
    select('اللعبة', games, cfg.game, v => cfg.game = v),
    el('div', { className: 'grid' }, ...cfg.players.map((p, i) => {
      const input = el('input', { value: p.taunt, placeholder: 'عبارة الافتتاح', maxLength: 200 });
      input.oninput = () => p.taunt = input.value;
      return el('fieldset', {}, el('legend', {}, CHARS[state.seats[i].char]?.name || `مقعد ${i + 1}`),
        select('الصعوبة', DIFFICULTY, p.difficulty, v => p.difficulty = v),
        select('سرعة 2x', SPEED, p.speed, v => p.speed = v), input);
    })),
    el('div', { className: 'row' }, el('button', { className: 'primary', disabled: !canStart(state),
      onclick: () => net.send({ type: 'start', roundConfig: {
        gameId: cfg.game,
        players: cfg.players.map((p, seat) => ({ seat, char: state.seats[seat].char, ...p })) } }) }, 'ابدأ الجولة'),
      canStart(state) ? '' : 'بانتظار جلوس أربعة لاعبين وجاهزيتهم'));
}

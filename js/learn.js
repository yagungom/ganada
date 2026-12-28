// 따라 하기 (처음 한 번): 글자 방울 잡기 → 듣고 맞는 글자 찾기.  틀은 js/coach.js
//  쉬운 문제 두 개를 진짜와 똑같이 풀어 봄. 읽어 주는 말은 따라 하기 말이 끝난 다음에 나오게 여기서 부름
import { Coach, at, disc, word, INK } from './coach.js';
import { makeRound } from './words.js';

export const KEY = 'gn.learned';
const ASK_AT = 2.4, ASK_AGAIN = 7; // 문제를 읽어 주는 때 (초)

export function startLearn(G, opts) {
  const touch = !G.camera, real = G.speaker;
  let ask = 0;
  const easy = makeRound(G.subject, 'kid').filter((q) => q.kind !== 'add').sort((a, b) => a.slots.length - b.slots.length); // 짧은 것부터
  G.speaker = { say() {}, stop() { real?.stop(); }, speaking: false };
  G.lesson = true; G.questions = easy.slice(0, 2); G.qi = -1;
  const start = (i, alone) => () => { G.qi = i - 1; G.questions[i] = { ...G.questions[i], decoys: alone ? () => [] : G.questions[i].decoys }; G._nextQuestion(); ask = ASK_AT; };
  const next = () => G.bubbles.find((b) => G._isNext(b) && b.state === 'idle');
  const done = () => G.state === 'done';
  const reach = (q) => ({ shirt: '#4d96ff', R: at(q, 0.2, [58, 74], 0.7, [80, -58], 1.3, [80, -58], 1.7, [58, 74]), look: at(q, 0.2, 0, 0.6, 0.7, 1.3, 0.7, 1.7, 0), face: q > 0.7 && q < 1.4 ? 'open' : 'smile' });
  const bubble = (c, q) => { const ch = next()?.ch || G.q?.slots[0] || ''; if (q < 0.78) { disc(c, 242, 78, 32, '#fff', 5); word(c, ch, 242, 80, 36, INK, 1, 0); } };
  const common = { side: 'R', done, kid: touch ? null : reach, prop: bubble, hold: () => G.bubbles.some((b) => b.state === 'fly') };
  const coach = G.coach = new Coach({
    ...opts, key: KEY, input: touch ? 'touch' : 'camera', low: true, here: () => touch || G.bodies.length > 0,
    steps: [
      { ...common, id: touch ? 'catch-touch' : 'catch', say: touch ? '글자 방울을 톡 눌러요!' : '글자 방울을 손으로 잡아요!', enter: start(0, true), finger: touch ? () => { const b = next(); return b ? { x: b.x / G.W, y: b.y / G.H } : null; } : null, help: () => G._complete() },
      { ...common, id: 'find', say: '잘 듣고 맞는 글자를 찾아요!', enter: start(1, false), kid: touch ? null : reach, help: () => G._complete(), tick(dt, t) { if (t > ask) { ask += ASK_AGAIN; real?.say(G.q.ask); } if (t > 12 && !G.hintOn) G.hintOn = true; } },
    ],
  });
  const end = opts.onDone; coach.onDone = () => { G.speaker = real; real?.stop(); G.lesson = false; end(); };
  return coach;
}

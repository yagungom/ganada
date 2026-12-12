// 문제 만들기 — 한글 단어 · 숫자 · 영어
//  한 판 = 10문제, 뒤로 갈수록 조금씩 어려워져요 (아기 모드는 천천히)
//  그림은 이모지(기기 글꼴)로 그려요. 문제는 모두 소리로 읽어 줘요 (글을 못 읽어도 할 수 있게)
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const shuffle = (arr) => { const a = [...arr]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ───────── 한글 ─────────
// 받침 없는 한 글자 · 두 글자 · 세 글자, 그리고 받침 있는 낱말
const HANGUL = {
  one: [['코', '👃'], ['배', '🍐'], ['소', '🐄'], ['새', '🐦'], ['비', '🌧️'], ['차', '🚗'], ['해', '☀️'], ['게', '🦀'], ['개', '🐕'], ['귀', '👂']],
  two: [['사과', '🍎'], ['나비', '🦋'], ['우유', '🥛'], ['기차', '🚂'], ['포도', '🍇'], ['오이', '🥒'], ['하마', '🦛'], ['사자', '🦁'], ['여우', '🦊'],
    ['거미', '🕷️'], ['모자', '🧢'], ['바지', '👖'], ['치마', '👗'], ['시계', '⏰'], ['피자', '🍕'], ['버스', '🚌'], ['쿠키', '🍪'], ['토끼', '🐰'],
    ['오리', '🦆'], ['고래', '🐋'], ['아기', '👶'], ['가지', '🍆'], ['기타', '🎸'], ['구두', '👞'], ['비누', '🧼']],
  three: [['바나나', '🍌'], ['토마토', '🍅'], ['고구마', '🍠'], ['코끼리', '🐘'], ['개구리', '🐸'], ['너구리', '🦝'], ['도토리', '🌰'],
    ['무지개', '🌈'], ['피아노', '🎹'], ['카메라', '📷'], ['라디오', '📻']],
  batchim: [['수박', '🍉'], ['사탕', '🍬'], ['우산', '☂️'], ['연필', '✏️'], ['사슴', '🦌'], ['곰', '🐻'], ['공', '⚽'], ['꽃', '🌸'], ['별', '⭐'],
    ['달', '🌙'], ['집', '🏠'], ['책', '📖'], ['빵', '🍞'], ['딸기', '🍓'], ['당근', '🥕'], ['양말', '🧦'], ['거북이', '🐢'], ['호랑이', '🐯'],
    ['병아리', '🐤'], ['고양이', '🐱'], ['강아지', '🐶'], ['자동차', '🚙'], ['비행기', '✈️'], ['햄버거', '🍔'], ['다람쥐', '🐿️']],
};
const CHO = ['ㄱ', 'ㄲ', 'ㄴ', 'ㄷ', 'ㄸ', 'ㄹ', 'ㅁ', 'ㅂ', 'ㅃ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅉ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
const JUNG = ['ㅏ', 'ㅐ', 'ㅑ', 'ㅒ', 'ㅓ', 'ㅔ', 'ㅕ', 'ㅖ', 'ㅗ', 'ㅘ', 'ㅙ', 'ㅚ', 'ㅛ', 'ㅜ', 'ㅝ', 'ㅞ', 'ㅟ', 'ㅠ', 'ㅡ', 'ㅢ', 'ㅣ'];
const split = (ch) => { const c = ch.charCodeAt(0) - 0xac00; if (c < 0 || c > 11171) return null; return { cho: Math.floor(c / 588), jung: Math.floor((c % 588) / 28), jong: c % 28 }; };
const join = (cho, jung, jong = 0) => String.fromCharCode(0xac00 + cho * 588 + jung * 28 + jong);
export const hasBatchim = (word) => { const s = split(word[word.length - 1]); return !!s && s.jong > 0; };
const josa = (word, a, b) => (hasBatchim(word) ? a : b);
// 헷갈리기 쉬운 짝
const CHO_NEAR = { 0: [15, 1, 3], 1: [0, 15], 2: [3, 5], 3: [16, 4, 2, 0], 4: [3, 16], 5: [2, 3], 6: [7, 11], 7: [17, 8, 6], 8: [7, 17], 9: [12, 10, 14], 10: [9, 12], 11: [18, 6], 12: [14, 9, 13], 13: [12, 14], 14: [12, 9], 15: [0, 1], 16: [3, 4], 17: [7, 8], 18: [11, 14] };
const JUNG_NEAR = { 0: [4, 2, 1], 1: [5, 0], 2: [0, 6], 4: [0, 6, 5], 5: [1, 4], 6: [4, 2], 8: [13, 12, 18], 12: [8, 17], 13: [8, 17, 18], 17: [13, 12], 18: [20, 13, 8], 20: [18, 0], 9: [8, 0], 14: [13, 4], 16: [13, 20], 11: [8, 20] };
const EASY_SYL = '가나다라마바사아자차카타파하고노도로모보소오조호구누두루무부수우주후'.split('');

function hangulDecoys(targets, n, similar) {
  const out = new Set(), bad = new Set(targets);
  const add = (ch) => { if (ch && !bad.has(ch) && !out.has(ch)) out.add(ch); };
  if (similar) {
    const pool = [];
    for (const t of targets) {
      const s = split(t); if (!s) continue;
      for (const j of JUNG_NEAR[s.jung] || []) pool.push(join(s.cho, j, s.jong));
      for (const c of CHO_NEAR[s.cho] || []) pool.push(join(c, s.jung, s.jong));
      if (s.jong) pool.push(join(s.cho, s.jung, 0)); // 받침 빼기 (공 ↔ 고)
    }
    for (const ch of shuffle(pool)) { if (out.size >= n) break; add(ch); }
  }
  // 아기 모드: 모양이 확실히 다른 쉬운 글자
  const used = targets.map(split).filter(Boolean);
  const far = EASY_SYL.filter((ch) => { const s = split(ch); return !used.some((u) => u.cho === s.cho || u.jung === s.jung); });
  for (const ch of shuffle(far.length >= n ? far : EASY_SYL)) { if (out.size >= n) break; add(ch); }
  return [...out];
}

function hangulQ([word, emoji]) {
  const slots = [...word];
  return {
    subject: 'hangul', kind: 'word', slots, label: word, lang: 'ko',
    pic: { type: 'emoji', e: emoji },
    ask: [{ text: `${word}${josa(word, '을', '를')} 찾아요`, lang: 'ko' }],
    say: (ch) => ({ text: ch, lang: 'ko' }),
    done: [{ text: word, lang: 'ko' }],
    decoys: (n, similar) => hangulDecoys(slots, n, similar),
  };
}

// ───────── 숫자 ─────────
export const KNUM = ['영', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];
const KNUM_OBJ = ['', '하나를', '둘을', '셋을', '넷을', '다섯을', '여섯을', '일곱을', '여덟을', '아홉을', '열을'];
const KNUM_FROM = ['', '하나부터', '둘부터', '셋부터', '넷부터', '다섯부터', '여섯부터', '일곱부터', '여덟부터', '아홉부터', '열부터'];
const KNUM_TO = ['', '하나까지', '둘까지', '셋까지', '넷까지', '다섯까지', '여섯까지', '일곱까지', '여덟까지', '아홉까지', '열까지'];
const KNUM_TOPIC = ['', '하나는', '둘은', '셋은', '넷은', '다섯은', '여섯은', '일곱은', '여덟은', '아홉은', '열은'];
const COUNT_EMOJI = ['🍎', '🍓', '🐟', '⭐', '🐥', '🍪', '🎈', '🌼', '🚗', '🐞'];
const numSay = (ch) => ({ text: KNUM[Number(ch)] || ch, lang: 'ko' });
function numDecoys(targets, n, max, near = null) {
  const bad = new Set(targets.map(Number)), out = [];
  const pool = near != null ? [near - 1, near + 1, near - 2, near + 2, near + 3, near - 3] : [];
  for (const v of [...pool, ...shuffle(Array.from({ length: max }, (_, i) => i + 1))]) {
    if (out.length >= n) break;
    if (v >= 1 && v <= Math.max(max, 10) && !bad.has(v) && !out.includes(v)) out.push(v);
  }
  return shuffle(out).map(String);
}
function findQ(v, max) {
  const e = pick(COUNT_EMOJI);
  return {
    subject: 'number', kind: 'find', slots: [String(v)], label: `${v} ${KNUM[v]}`, lang: 'ko',
    pic: { type: 'count', e, n: v },
    ask: [{ text: `${KNUM_OBJ[v]} 찾아요`, lang: 'ko' }],
    say: numSay, done: [{ text: KNUM[v], lang: 'ko' }],
    decoys: (n) => numDecoys([v], n, max),
  };
}
function orderQ(a, len) {
  const slots = Array.from({ length: len }, (_, i) => String(a + i));
  const b = a + len - 1;
  return {
    subject: 'number', kind: 'order', slots, label: `${a} → ${b}`, lang: 'ko',
    pic: { type: 'order', a, b },
    ask: [{ text: `${KNUM_FROM[a]} ${KNUM_TO[b]} 차례로 잡아요`, lang: 'ko' }],
    say: numSay, done: [{ text: slots.map((s) => KNUM[Number(s)]).join(', '), lang: 'ko' }],
    decoys: (n) => numDecoys(slots, n, 10),
  };
}
function addQ(a, b) {
  const s = a + b, e = pick(COUNT_EMOJI);
  return {
    subject: 'number', kind: 'add', slots: [String(s)], label: `${a} + ${b} = ${s}`, lang: 'ko',
    pic: { type: 'add', e, a, b },
    ask: [{ text: `${KNUM[a]} 더하기 ${KNUM_TOPIC[b]}?`, lang: 'ko' }],
    say: numSay, done: [{ text: `${KNUM[a]} 더하기 ${KNUM_TOPIC[b]} ${KNUM[s]}`, lang: 'ko' }],
    decoys: (n) => numDecoys([s], n, 10, s),
  };
}

// ───────── 영어 ─────────
const LETTER_WORD = {
  A: ['apple', '🍎'], B: ['bear', '🐻'], C: ['cat', '🐱'], D: ['dog', '🐶'], E: ['egg', '🥚'], F: ['fish', '🐟'], G: ['grapes', '🍇'],
  H: ['hat', '🎩'], I: ['ice', '🧊'], J: ['juice', '🧃'], K: ['key', '🔑'], L: ['lion', '🦁'], M: ['monkey', '🐵'], N: ['nose', '👃'],
  O: ['octopus', '🐙'], P: ['pig', '🐷'], Q: ['queen', '👸'], R: ['rabbit', '🐰'], S: ['sun', '☀️'], T: ['tiger', '🐯'], U: ['umbrella', '☂️'],
  V: ['violin', '🎻'], W: ['whale', '🐋'], Y: ['yo-yo', '🪀'], Z: ['zebra', '🦓'],
};
const EN_WORDS = [['CAT', '🐱'], ['DOG', '🐶'], ['SUN', '☀️'], ['BUS', '🚌'], ['CUP', '🥤'], ['EGG', '🥚'], ['PIG', '🐷'], ['HAT', '🎩'],
  ['BEE', '🐝'], ['FOX', '🦊'], ['ANT', '🐜'], ['BED', '🛏️'], ['BOX', '📦'], ['CAR', '🚗'], ['KEY', '🔑'], ['COW', '🐮'], ['BAT', '🦇'],
  ['OWL', '🦉'], ['HEN', '🐔'], ['BUG', '🐛'], ['EYE', '👁️'], ['EAR', '👂'], ['LEG', '🦵'], ['VAN', '🚐']];
const EN_NEAR = [['B', 'D', 'P', 'R'], ['M', 'N', 'W'], ['O', 'Q', 'C', 'G'], ['E', 'F'], ['I', 'L', 'T', 'J'], ['U', 'V', 'Y'], ['K', 'X'], ['S', 'Z'], ['H', 'A']];
const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
const EASY_ABC = 'ABCDEFGHKLMOPST'.split('');
function enDecoys(targets, n, similar) {
  const bad = new Set(targets), out = new Set();
  const near = (ch) => EN_NEAR.some((g) => g.includes(ch) && targets.some((t) => g.includes(t)));
  if (similar) for (const ch of shuffle(ABC)) if (!bad.has(ch) && near(ch) && out.size < n) out.add(ch);
  for (const ch of shuffle(similar ? ABC : EASY_ABC)) {
    if (out.size >= n) break;
    if (!bad.has(ch) && (similar || !near(ch))) out.add(ch);
  }
  return shuffle([...out]);
}
const letterSay = (ch) => ({ text: `${ch}.`, lang: 'en' });
function letterQ(L) {
  const [w, e] = LETTER_WORD[L];
  return {
    subject: 'english', kind: 'letter', slots: [L], label: `${L} · ${w}`, lang: 'en',
    pic: { type: 'emoji', e },
    ask: [{ text: `${L}. ${L} for ${w}.`, lang: 'en' }],
    say: letterSay, done: [{ text: `${L}. ${w}!`, lang: 'en' }],
    decoys: (n, similar) => enDecoys([L], n, similar),
  };
}
function enWordQ([word, e]) {
  const slots = [...word];
  return {
    subject: 'english', kind: 'word', slots, label: word, lang: 'en',
    pic: { type: 'emoji', e },
    ask: [{ text: `${word.toLowerCase()}!`, lang: 'en' }],
    say: letterSay, done: [{ text: `${slots.join(', ')}. ${word.toLowerCase()}!`, lang: 'en' }],
    decoys: (n, similar) => enDecoys(slots, n, similar),
  };
}

// ───────── 한 판 만들기 ─────────
//  일반: 한글 = 한 글자 2 → 두 글자 4 → 세 글자 2 → 받침 2 / 숫자 = 찾기 2 → 차례로 3 → 더하기 5 / 영어 = 알파벳 3 → 낱말 7
//  아기: 한글 = 한 글자 4 → 두 글자 6 / 숫자 = 찾기(1~5) 4 → 차례로 3 → 더하기(합 5까지) 3 / 영어 = 알파벳 5 → 낱말 5
export function makeRound(subject, modeKey) {
  const kid = modeKey === 'kid';
  const qs = [];
  if (subject === 'hangul') {
    const take = (list, k) => shuffle(list).slice(0, k).map(hangulQ);
    if (kid) qs.push(...take(HANGUL.one, 4), ...take(HANGUL.two, 6));
    else qs.push(...take(HANGUL.one, 2), ...take(HANGUL.two, 4), ...take(HANGUL.three, 2), ...take(HANGUL.batchim, 2));
  } else if (subject === 'number') {
    const max = kid ? 5 : 10;
    const finds = shuffle(Array.from({ length: max }, (_, i) => i + 1)).slice(0, kid ? 4 : 2);
    qs.push(...finds.map((v) => findQ(v, kid ? 6 : 10)));
    for (let i = 0; i < 3; i++) {
      const len = kid ? 3 : 4 + (i === 2 ? 1 : 0);
      const a = kid ? 1 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * (11 - len));
      qs.push(orderQ(a, len));
    }
    const seen = new Set();
    const maxSum = kid ? 5 : 10;
    while (qs.length < 10) {
      const s = 2 + Math.floor(Math.random() * (maxSum - 1));
      const a = 1 + Math.floor(Math.random() * (s - 1)), b = s - a;
      const key = `${a}+${b}`;
      if (seen.has(key) && seen.size < 12) continue;
      seen.add(key); qs.push(addQ(a, b));
    }
  } else {
    const letters = shuffle(kid ? EASY_ABC : Object.keys(LETTER_WORD)).slice(0, kid ? 5 : 3);
    qs.push(...letters.map(letterQ));
    qs.push(...shuffle(EN_WORDS).slice(0, kid ? 5 : 7).map(enWordQ));
  }
  return qs.slice(0, 10);
}

// 칭찬 (다 맞혔을 때)
export const PRAISE = ['참 잘했어요!', '최고예요!', '멋져요!', '딩동댕!', '와, 대단해요!', '맞았어요!'];
export const randomPraise = () => pick(PRAISE);
// 한 판을 다 맞혔을 때 읽어 주는 말. 숫자는 소리로 읽을 때 고유어로 (10문제 → '열 문제', '십 문제' 아님)
export const finishSpeech = (n) => `${KNUM[n] || n} 문제 모두 맞혔어요! 정말 잘했어요!`;

// ───────── 녹음 목소리 목록 ─────────
//  게임이 읽어 줄 수 있는 모든 문장 (tools/voice-lines.mjs 가 이걸로 대사표를 만들어요)
//  문제 문장을 고치거나 낱말을 더하면 대사표를 다시 만들고 목소리도 새로 만들어야 해요 (안 만들면 그 문장만 기기 음성)
export function voiceLines() {
  const out = [];
  const add = (group, lines) => { for (const ln of [].concat(lines)) out.push({ group, lang: ln.lang, text: ln.text }); };
  for (const [g, list] of Object.entries(HANGUL)) {
    for (const w of list) { const q = hangulQ(w); add(`한글 ${g}`, [...q.ask, ...q.done, ...q.slots.map(q.say)]); }
  }
  for (let v = 1; v <= 10; v++) { const q = findQ(v, 10); add('숫자 찾기', [...q.ask, ...q.done, numSay(String(v))]); }
  for (let len = 3; len <= 5; len++) for (let a = 1; a + len - 1 <= 10; a++) { const q = orderQ(a, len); add('숫자 차례로', [...q.ask, ...q.done]); }
  for (let s = 2; s <= 10; s++) for (let a = 1; a < s; a++) { const q = addQ(a, s - a); add('숫자 더하기', [...q.ask, ...q.done]); }
  for (const L of Object.keys(LETTER_WORD)) { const q = letterQ(L); add('영어 알파벳', [...q.ask, ...q.done]); }
  for (const L of ABC) add('영어 글자', letterSay(L));
  for (const w of EN_WORDS) { const q = enWordQ(w); add('영어 낱말', [...q.ask, ...q.done]); }
  for (const p of PRAISE) add('칭찬', { text: p, lang: 'ko' });
  return out;
}

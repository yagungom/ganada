// 그림 파일 불러오기 — Codex(GPT)가 그려 넣은 그림이 있으면 쓰고, 없으면 이모지(기기 글꼴)로 그림
//  · 문제 그림 시트 16장: assets/pics/pics-01 ~ pics-16 (3칸 × 2줄, 칸마다 물건 하나, 왼쪽 위부터 차례로)
//  · 배경: assets/bg/meadow (없으면 코드로 그린 하늘·언덕)
//  · 흰 배경이면 가장자리에서 이어진 흰색을 자동으로 지움 → 칸마다 그림이 있는 곳만 잘라 씀
//  · 파일은 .webp 를 먼저 찾고 없으면 .png
//  그림 순서는 docs/PROMPTS.md 의 표와 같아야 해요

export const SHEETS = [
  ['apple', 'pear', 'grapes', 'banana', 'strawberry', 'watermelon'],
  ['tomato', 'cucumber', 'eggplant', 'carrot', 'sweetpotato', 'acorn'],
  ['milk', 'pizza', 'cookie', 'bread', 'candy', 'hamburger'],
  ['egg', 'juice', 'ice', 'cup', 'sun', 'rain'],
  ['rainbow', 'flower', 'star', 'moon', 'nose', 'ear'],
  ['eye', 'leg', 'baby', 'queen', 'cow', 'bird'],
  ['crab', 'dog', 'butterfly', 'hippo', 'lion', 'fox'],
  ['spider', 'rabbit', 'duck', 'whale', 'elephant', 'frog'],
  ['raccoon', 'deer', 'bear', 'turtle', 'tiger', 'chick'],
  ['cat', 'squirrel', 'fish', 'monkey', 'octopus', 'pig'],
  ['zebra', 'bee', 'ant', 'bat', 'owl', 'hen'],
  ['bug', 'ladybug', 'car', 'train', 'bus', 'airplane'],
  ['van', 'cap', 'pants', 'skirt', 'shoes', 'socks'],
  ['hat', 'clock', 'soap', 'guitar', 'piano', 'violin'],
  ['camera', 'radio', 'umbrella', 'pencil', 'ball', 'book'],
  ['house', 'key', 'bed', 'box', 'yoyo', 'balloon'],
];

// 문제에 쓰는 이모지 → 그림 이름
export const EMOJI_ID = {
  '🍎': 'apple', '🍐': 'pear', '🍇': 'grapes', '🍌': 'banana', '🍓': 'strawberry', '🍉': 'watermelon',
  '🍅': 'tomato', '🥒': 'cucumber', '🍆': 'eggplant', '🥕': 'carrot', '🍠': 'sweetpotato', '🌰': 'acorn',
  '🥛': 'milk', '🍕': 'pizza', '🍪': 'cookie', '🍞': 'bread', '🍬': 'candy', '🍔': 'hamburger',
  '🥚': 'egg', '🧃': 'juice', '🧊': 'ice', '🥤': 'cup', '☀️': 'sun', '🌧️': 'rain',
  '🌈': 'rainbow', '🌸': 'flower', '🌼': 'flower', '⭐': 'star', '🌙': 'moon', '👃': 'nose', '👂': 'ear',
  '👁️': 'eye', '🦵': 'leg', '👶': 'baby', '👸': 'queen', '🐄': 'cow', '🐮': 'cow', '🐦': 'bird',
  '🦀': 'crab', '🐕': 'dog', '🐶': 'dog', '🦋': 'butterfly', '🦛': 'hippo', '🦁': 'lion', '🦊': 'fox',
  '🕷️': 'spider', '🐰': 'rabbit', '🦆': 'duck', '🐋': 'whale', '🐘': 'elephant', '🐸': 'frog',
  '🦝': 'raccoon', '🦌': 'deer', '🐻': 'bear', '🐢': 'turtle', '🐯': 'tiger', '🐤': 'chick', '🐥': 'chick',
  '🐱': 'cat', '🐿️': 'squirrel', '🐟': 'fish', '🐵': 'monkey', '🐙': 'octopus', '🐷': 'pig',
  '🦓': 'zebra', '🐝': 'bee', '🐜': 'ant', '🦇': 'bat', '🦉': 'owl', '🐔': 'hen',
  '🐛': 'bug', '🐞': 'ladybug', '🚗': 'car', '🚙': 'car', '🚂': 'train', '🚌': 'bus', '✈️': 'airplane',
  '🚐': 'van', '🧢': 'cap', '👖': 'pants', '👗': 'skirt', '👞': 'shoes', '🧦': 'socks',
  '🎩': 'hat', '⏰': 'clock', '🧼': 'soap', '🎸': 'guitar', '🎹': 'piano', '🎻': 'violin',
  '📷': 'camera', '📻': 'radio', '☂️': 'umbrella', '✏️': 'pencil', '⚽': 'ball', '📖': 'book',
  '🏠': 'house', '🔑': 'key', '🛏️': 'bed', '📦': 'box', '🪀': 'yoyo', '🎈': 'balloon',
};

export const ART = { pics: {}, bg: null, version: 0 };

function loadImg(base) {
  return new Promise((resolve) => {
    const exts = ['webp', 'png'];
    const next = () => {
      const ext = exts.shift();
      if (!ext) { resolve(null); return; }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = next;
      img.src = `${base}.${ext}`;
    };
    next();
  });
}

function toCanvas(img) {
  const cv = document.createElement('canvas'); cv.width = img.naturalWidth; cv.height = img.naturalHeight;
  cv.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0);
  return cv;
}

// 흰 배경(투명이 아닌 그림) → 가장자리에서 이어진 흰색만 투명하게 (물건 안의 흰 부분은 그대로)
//  칸 경계(가로 1/3, 2/3 · 세로 1/2)에서도 시작해서, 칸 사이 흰 여백도 지움
function clearWhiteBg(cv) {
  const { width: w, height: h } = cv, c = cv.getContext('2d', { willReadFrequently: true });
  const im = c.getImageData(0, 0, w, h), d = im.data;
  let clear = 0, n = 0;
  for (let x = 0; x < w; x += 7) for (const y of [0, h - 1]) { n++; if (d[(y * w + x) * 4 + 3] < 20) clear++; }
  if (clear / n > 0.5) return;
  const white = (i) => d[i + 3] > 0 && d[i] > 222 && d[i + 1] > 222 && d[i + 2] > 222 && Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) < 26;
  const seen = new Uint8Array(w * h), stack = [];
  const push = (x, y) => { const p = y * w + x; if (!seen[p] && white(p * 4)) { seen[p] = 1; stack.push(p); } };
  for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); push(x, Math.floor(h / 2)); }
  for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); push(Math.floor(w / 3), y); push(Math.floor(w * 2 / 3), y); }
  while (stack.length) {
    const p = stack.pop(), x = p % w, y = (p / w) | 0;
    d[p * 4 + 3] = 0;
    if (x > 0) push(x - 1, y); if (x < w - 1) push(x + 1, y); if (y > 0) push(x, y - 1); if (y < h - 1) push(x, y + 1);
  }
  c.putImageData(im, 0, 0);
}

// 3칸 × 2줄 → 6칸. 칸마다 그림이 있는 곳만 잘라냄
function slice(cv) {
  const W = cv.width, H = cv.height, cw = Math.floor(W / 3), ch = Math.floor(H / 2);
  const d = cv.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, W, H).data;
  const out = [];
  for (let r = 0; r < 2; r++) for (let col = 0; col < 3; col++) {
    const x0 = col * cw, y0 = r * ch;
    let minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
    for (let y = y0; y < y0 + ch; y++) for (let x = x0; x < x0 + cw; x++) {
      if (d[(y * W + x) * 4 + 3] > 24) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    }
    if (maxX < 0) { out.push(null); continue; }
    const fw = maxX - minX + 1, fh = maxY - minY + 1;
    // 너무 크면 줄여서 보관 (화면에서는 200px 안팎으로만 씀)
    const s = Math.min(1, 320 / Math.max(fw, fh));
    const c = document.createElement('canvas'); c.width = Math.round(fw * s); c.height = Math.round(fh * s);
    c.getContext('2d').drawImage(cv, minX, minY, fw, fh, 0, 0, c.width, c.height);
    out.push(c);
  }
  return out;
}

export async function loadArt(onChange) {
  const jobs = SHEETS.map(async (ids, i) => {
    const name = `pics-${String(i + 1).padStart(2, '0')}`;
    const img = await loadImg(`assets/pics/${name}`);
    if (!img) return;
    try {
      const cv = toCanvas(img); clearWhiteBg(cv);
      slice(cv).forEach((cell, k) => { if (cell && ids[k]) ART.pics[ids[k]] = cell; });
      ART.version++; onChange?.();
    } catch (e) { console.warn('그림 처리 실패', name, e); }
  });
  const bg = (async () => {
    const img = await loadImg('assets/bg/meadow');
    if (img) { ART.bg = img; ART.version++; onChange?.(); }
  })();
  await Promise.all([...jobs, bg]);
}

// 그림 하나를 (cx, cy) 가운데, size 상자 안에 맞춰 그림. 그림이 없으면 이모지
export function drawPic(c, emoji, cx, cy, size, emojiFont) {
  const img = ART.pics[EMOJI_ID[emoji]];
  if (img) {
    const s = size / Math.max(img.width, img.height);
    c.drawImage(img, cx - img.width * s / 2, cy - img.height * s / 2, img.width * s, img.height * s);
    return;
  }
  c.font = emojiFont(size); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(emoji, cx, cy + size * 0.05);
}

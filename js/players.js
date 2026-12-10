// 카메라 속 사람 → 몸 위치·손 위치 (화면 좌표)
//  협동 게임이라 사람마다 따로 구분하지 않고, 보이는 사람 모두의 손이 글자 방울을 잡을 수 있어요
//  몸 크기(어깨 폭)를 같이 재서 방울 크기·자리를 사람 크기에 맞춤 → 아이·어른, 가까이·멀리 서도 같은 느낌
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const HANDS = [[15, 17, 19, 21], [16, 18, 20, 22]];

// 인식 결과(0~1 비율) → 화면 좌표. view = { ox, oy, w, h }
export function bodyFrom(person, view) {
  const a = person.lm, n = 33;
  const x = new Float32Array(n), y = new Float32Array(n), v = new Float32Array(n);
  for (let i = 0; i < n; i++) { x[i] = view.ox + a[i * 3] * view.w; y[i] = view.oy + a[i * 3 + 1] * view.h; v[i] = a[i * 3 + 2]; }
  const shoulder = Math.hypot(x[11] - x[12], y[11] - y[12]);
  const torso = Math.hypot((x[11] + x[12]) / 2 - (x[23] + x[24]) / 2, (y[11] + y[12]) / 2 - (y[23] + y[24]) / 2);
  const b = Math.max(shoulder, torso * 0.62, 18);         // 몸 크기 기준
  const scx = (x[11] + x[12]) / 2, scy = (y[11] + y[12]) / 2;
  const headY = Math.min(y[0], y[2], y[5]) - b * 0.55;
  const hands = [];
  const hr = clamp(b * 0.42, 22, 95);
  for (const [w, pk, ix, th] of HANDS) {
    if (Math.max(v[w], v[ix]) < 0.35) continue;
    const kx = (x[pk] + x[ix] + x[th]) / 3, ky = (y[pk] + y[ix] + y[th]) / 3;
    hands.push({ x: x[w] + (kx - x[w]) * 1.25, y: y[w] + (ky - y[w]) * 1.25, r: hr });
  }
  return { b, scx, scy, headY, hands };
}

// 보이는 사람들 (왼쪽부터, 최대 max명)
export function bodiesFrom(persons, view, max) {
  return (persons || []).map((p) => bodyFrom(p, view)).sort((a, b) => a.scx - b.scx).slice(0, max);
}

// 선 위의 점과 선분 사이 거리² (빠르게 휘두른 손도 놓치지 않게)
export function segDist2(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  let t = L ? ((px - ax) * dx + (py - ay) * dy) / L : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + dx * t - px, y = ay + dy * t - py;
  return x * x + y * y;
}

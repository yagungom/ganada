// 가나다 글자 잡기 — 게임 엔진 (진행·판정·그리기)
//  흐름: 대기실 → 3·2·1 → [문제 → 글자 잡기 → 칭찬] × 10문제 → 결과
//  문제: 그림과 소리("사과")가 나오면, 떠다니는 글자 방울 중 '사' → '과'를 차례로 손(카메라)이나 손가락(폰)으로 톡
//  틀려도 감점 없이 방울이 살짝 흔들리고 다시 찾으면 돼요. 오래 못 찾으면 찾을 글자가 반짝이며 다시 읽어 줌
//  협동: 카메라에 보이는 사람 모두의 손이 방울을 잡을 수 있어요
import { SCREEN, RULES, MODES, SUBJECTS, PERSON_VIEW, MAX_PLAYERS } from './config.js';
import { makeRound, randomPraise, finishSpeech } from './words.js';
import { bodiesFrom, segDist2 } from './players.js';
import { ART, loadArt, drawPic } from './art.js';
import { Juice } from './juice.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const rnd = (a, b) => a + Math.random() * (b - a);
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const INK = '#2b2140';
const FONT = 'Pretendard, system-ui, "Apple SD Gothic Neo", "Noto Sans KR", "Malgun Gothic", sans-serif';
const EMOJI = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
const font = (px, w = 900) => `${w} ${Math.round(px)}px ${FONT}`;
const efont = (px) => `${Math.round(px)}px ${EMOJI}`;
// 방울 색 (연한 색 + 진한 테두리)
const TINTS = [
  ['#ffd6e0', '#ff6b8b'], ['#d6ecff', '#4d96ff'], ['#d9f7ec', '#21b38a'], ['#fff1c2', '#e0a800'],
  ['#eadcff', '#9b5de5'], ['#ffe2c4', '#ff8a30'],
];
const DEMO_CHARS = '가나다라마바사아자차카타파하ABCDEFGHIJ12345'.split('');
const SUBJECT_KEYS = Object.keys(SUBJECTS);

export class Engine {
  constructor(canvas, sound, speaker) {
    this.cv = canvas; this.c = canvas.getContext('2d');
    this.sound = sound; this.speaker = speaker;
    this.W = SCREEN.W; this.H = SCREEN.H;
    this.input = null;            // 카메라 (CameraVision)
    this.touchPlay = false;       // 📱 폰 모드
    this.subject = 'hangul';
    this.modeKey = 'normal'; this.mode = MODES.normal;
    this.state = 'idle'; this.paused = false; this.hold = false;
    this.handlers = {};
    this.lastSeq = -1; this.bodies = []; this.prevHands = [];
    this.bubbles = []; this.fx = []; this.balloons = [];
    this.questions = []; this.qi = 0; this.q = null; this.filled = 0; this.slotFx = [];
    this.times = []; this.misses = 0;
    this.zone = null;
    this.debug = false; this.t = 0; this.shake = 0;
    this.bgCache = null;
    this.juice = new Juice({ ink: INK, font }); // 잡기·성공 순간 손맛 (js/juice.js)
    loadArt(() => { this.bgCache = null; });
    this._bindTouch();
    this._last = performance.now();
    this._tick = this._tick.bind(this);
    requestAnimationFrame(this._tick);
  }

  on(e, fn) { (this.handlers[e] ||= []).push(fn); }
  emit(e, ...a) { (this.handlers[e] || []).forEach((fn) => { try { fn(...a); } catch (err) { console.warn(err); } }); }

  resize(W, H) {
    W = Math.round(W); H = Math.round(H);
    if (W === this.W && H === this.H && this.cv.width === W) return;
    this.W = W; this.H = H; this.cv.width = W; this.cv.height = H; this.bgCache = null; this.zone = null;
  }
  setMode(k) { this.modeKey = MODES[k] ? k : 'normal'; this.mode = MODES[this.modeKey]; }
  setSubject(s) { this.subject = SUBJECTS[s] ? s : 'hangul'; }
  setInput(v) { this.input = v; this.touchPlay = false; }
  setTouch() { this.input = null; this.touchPlay = true; }
  get camera() { return !!this.input; }
  get active() { return ['countdown', 'ask', 'play', 'done'].includes(this.state); }

  // 카메라 속 사람을 그리는 자리 (위쪽은 문제 카드 자리라 조금 줄여서 아래에 붙임)
  get view() {
    const s = PERSON_VIEW.scale, w = this.W * s, h = this.H * s;
    return { ox: (this.W - w) / 2, oy: this.H - h, w, h };
  }
  // 화면 배치: 위쪽 = 문제 카드(그림 + 빈칸), 아래 = 글자 방울이 떠다니는 곳
  get L() {
    const W = this.W, H = this.H, portrait = H > W * 1.05;
    const n = this.q?.slots.length || 2;
    const pic = portrait ? 190 : 146;
    const picW = this.q?.pic.type === 'add' ? pic * 1.9 : pic;
    const gap = portrait ? 18 : 16, pad = portrait ? 18 : 14;
    const maxSlotsW = W - 40 - pad * 2 - (portrait ? 0 : picW + gap);
    const slot = Math.min(portrait ? 150 : 126, (maxSlotsW - (n - 1) * 10) / n);
    let panel;
    if (portrait) { // 세로: 그림 위, 빈칸 아래
      const w = Math.max(picW, n * slot + (n - 1) * 10) + pad * 2, h = pic + gap + slot + pad * 2;
      const top = 104; // 오른쪽 위 버튼(전체화면·다시 듣기·일시정지) 아래
      panel = { x: (W - w) / 2, y: top, w, h, picX: (W - picW) / 2, picY: top + pad, slotX: (W - (n * slot + (n - 1) * 10)) / 2, slotY: top + pad + pic + gap };
    } else {
      const w = picW + gap + n * slot + (n - 1) * 10 + pad * 2, h = pic + pad * 2;
      const x = (W - w) / 2, y = 12;
      panel = { x, y, w, h, picX: x + pad, picY: y + pad, slotX: x + pad + picW + gap, slotY: y + pad + (pic - slot) / 2 };
    }
    return { portrait, pic, picW, slot, panel, playTop: panel.y + panel.h + 18, playBottom: H - (portrait ? 30 : 16) - (this.lesson ? 90 : 0) };
  }
  slotXY(i) { const L = this.L; return { x: L.panel.slotX + i * (L.slot + 10) + L.slot / 2, y: L.panel.slotY + L.slot / 2 }; }

  // ───────── 흐름 ─────────
  pause() { if (this.active && !this.lesson) { this.paused = true; this.speaker?.stop(); } }
  resume() { this.paused = false; this._last = performance.now(); }
  stop() { this.state = 'idle'; this.paused = false; this.hold = false; this.bubbles = []; this.balloons = []; this.speaker?.stop(); }

  // 첫 화면·팝업 뒤: 글자 방울이 제목 둘레에서 둥둥, 가끔 하나씩 통 (소리 없음)
  startDemo() {
    this.stop();
    this.state = 'demo'; this.q = null; this.zone = null; this.demoT = 0;
    this.bubbles = DEMO_CHARS.slice().sort(() => Math.random() - 0.5).slice(0, 8).map((ch, i) => this._bubble(ch, false, -1, i));
    for (const b of this.bubbles) b.born = this.t + Math.random() * 0.5;
    this._demo(0);
  }
  _demo(dt) {
    const W = this.W, H = this.H, wide = W > H, r = wide ? Math.min(W * 0.062, H * 0.11) : Math.min(W * 0.13, H * 0.062);
    const spots = wide
      ? [[0.075, 0.3], [0.2, 0.47], [0.075, 0.64], [0.2, 0.84], [0.925, 0.3], [0.8, 0.47], [0.925, 0.64], [0.8, 0.84]]
      : [[0.16, 0.14], [0.5, 0.13], [0.84, 0.15], [0.3, 0.255], [0.7, 0.26], [0.17, 0.9], [0.5, 0.93], [0.83, 0.9]];
    this.demoT += dt;
    if (this.demoT > 1.4) { this.demoT = 0; const b = this.bubbles[Math.floor(Math.random() * this.bubbles.length)]; b.wob = 0.55; this._spark({ x: b.x, y: b.y }, b.tint[1], 10); }
    this.bubbles.forEach((b, i) => {
      b.r = r * (i % 2 ? 1.08 : 0.94) * (1 + Math.sin((b.wob / 0.55) * Math.PI) * 0.18); b.wob = Math.max(0, b.wob - dt);
      b.x = W * spots[i][0] + Math.sin(this.t * 0.7 + b.phase) * r * 0.25; b.y = H * spots[i][1] + Math.cos(this.t * 0.9 + b.phase * 2) * r * 0.28;
    });
  }

  // 카메라 대기실: 과목 풍선 세 개 중 하나를 손으로 톡 = 시작
  enterLobby() {
    this.stop();
    this.state = 'lobby'; this.q = null; this.fx = []; this.bgCache = null;
    this.balloons = this.camera ? this._subjectBalloons() : [];
  }
  _subjectBalloons() {
    const W = this.W, y = this.H * 0.42;
    return SUBJECT_KEYS.map((k, i) => this._balloon(W * (0.25 + i * 0.25), y + (i === 1 ? -30 : 0), SUBJECTS[k].short, k, SUBJECTS[k].color, k === this.subject));
  }

  // 한 판 시작
  //  처음이면 경기 대신 따라 하기부터 (js/learn.js). 다 하면 start(과목, true) 로 진짜 경기 시작
  start(subject = this.subject, learned = false) {
    if (!learned && this.camera && !this.bodies.length && !(this.input.persons || []).length) { this.emit('need-people'); return false; }
    this.setSubject(subject);
    this.questions = makeRound(this.subject, this.modeKey);
    this.qi = -1; this.q = null; this.times = []; this.misses = 0;
    this.balloons = []; this.bubbles = []; this.fx = []; this.slotFx = [];
    if (!learned && this.wantLearn?.()) { this.state = 'learn'; this.paused = false; this.hold = false; this.speaker?.stop(); this.emit('learn'); return true; }
    this.state = 'countdown'; this.cd = RULES.COUNTDOWN_SEC; this._lastCd = -1;
    this.paused = false; this.hold = false; this.absentMs = 0; this.backMs = 0;
    this.speaker?.stop();
    this.emit('countdown', this.subject);
    return true;
  }

  _nextQuestion() {
    this.qi++;
    if (this.qi >= this.questions.length) { this._finish(); return; }
    this.q = this.questions[this.qi];
    this.filled = 0; this.qT = 0; this.qMiss = 0; this.idleT = 0; this.repeatT = 0; this.hintOn = false;
    this.slotFx = this.q.slots.map(() => 0);
    this.state = 'ask'; this.askT = 0; this.zone = null;
    // 방울: 정답 글자 + 헷갈리는 글자
    const nTarget = this.q.slots.length;
    const nDecoy = clamp(this.mode.decoys - (nTarget >= 4 ? 1 : 0), 1, 8 - nTarget);
    const chars = this.q.slots.map((ch, i) => ({ ch, target: true, idx: i }))
      .concat(this.q.decoys(nDecoy, this.mode.similar).map((ch) => ({ ch, target: false, idx: -1 })))
      .sort(() => Math.random() - 0.5);
    this.bubbles = chars.map((o, i) => this._bubble(o.ch, o.target, o.idx, i));
    this._placeAll();
    this.bubbles.forEach((b, i) => { b.born = this.t + 0.25 + i * 0.07; });
    this.speaker?.say(this.q.ask);
    if (!this.lesson) this.emit('question', this.qi);
  }

  _finish() {
    this.state = 'over'; this.q = null; this.bubbles = [];
    this.sound.allDone(); this._confetti(); this.shake = 6;
    const total = this.times.reduce((a, b) => a + b, 0);
    const ranked = this.times.length === RULES.QUESTIONS && this.times.every((t) => t >= RULES.MIN_Q_SEC && t <= RULES.MAX_Q_SEC);
    this.speaker?.say([{ text: finishSpeech(RULES.QUESTIONS), lang: 'ko' }]);
    if (this.camera) this.balloons = this._subjectBalloons();
    this.emit('over', {
      subject: this.subject, mode: this.modeKey, input: this.camera ? 'camera' : 'touch',
      times: [...this.times], total, misses: this.misses, ranked,
      players: this.camera ? Math.max(1, Math.min(MAX_PLAYERS, this.bodies.length || 1)) : 1,
    });
  }

  // ───────── 방울 ─────────
  _bubble(ch, target, idx, i) {
    const a = rnd(0, Math.PI * 2);
    return { ch, target, idx, u: 0.5, v: 0.5, vu: Math.cos(a), vv: Math.sin(a), x: 0, y: 0, r: 60, born: this.t, state: 'idle',
      wob: 0, wrongCd: 0, touching: false, tint: TINTS[i % TINTS.length], phase: rnd(0, 7), flyT: 0, fx0: 0, fy0: 0, burstT: 0 };
  }

  // 방울이 떠다니는 곳 (카메라 = 사람 손이 닿는 곳, 폰 = 화면 아래쪽 전체)
  _zoneTarget() {
    const L = this.L, W = this.W, m = 12;
    const r = this._bubbleR();
    const full = { x0: m + r, x1: W - m - r, y0: L.playTop + r, y1: L.playBottom - r };
    if (!this.camera) return full;
    if (!this.bodies.length) return this.zone || { x0: W * 0.25, x1: W * 0.75, y0: L.playTop + r, y1: Math.max(L.playTop + r + 120, this.H * 0.68) };
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const b of this.bodies) {
      x0 = Math.min(x0, b.scx - 2.3 * b.b); x1 = Math.max(x1, b.scx + 2.3 * b.b);
      y0 = Math.min(y0, b.headY - 0.1 * b.b); y1 = Math.max(y1, b.scy + 0.3 * b.b);
    }
    x0 = Math.max(x0, full.x0); x1 = Math.min(x1, full.x1);
    y0 = Math.max(y0, full.y0); y1 = Math.min(y1, full.y1);
    // 너무 좁으면 가운데 기준으로 넓힘
    const minW = Math.min(full.x1 - full.x0, 420), minH = Math.min(full.y1 - full.y0, 200);
    if (x1 - x0 < minW) { const c = clamp((x0 + x1) / 2, full.x0 + minW / 2, full.x1 - minW / 2); x0 = c - minW / 2; x1 = c + minW / 2; }
    if (y1 - y0 < minH) { const c = clamp((y0 + y1) / 2, full.y0 + minH / 2, full.y1 - minH / 2); y0 = c - minH / 2; y1 = c + minH / 2; }
    return { x0, x1, y0, y1 };
  }
  _bubbleR() {
    if (this.camera && this.bodies.length) {
      const b = this.bodies.reduce((s, q) => s + q.b, 0) / this.bodies.length;
      return clamp(b * 0.5, 42, 82) * this.mode.size;
    }
    const L = this.L;
    return (L.portrait ? 70 : RULES.BUBBLE_R) * this.mode.size;
  }

  // 방울을 서로 떨어지게 처음 자리 잡기
  _placeAll() {
    this.zone = this._zoneTarget();
    const Z = this.zone, zw = Math.max(1, Z.x1 - Z.x0), zh = Math.max(1, Z.y1 - Z.y0);
    const placed = [];
    for (const b of this.bubbles) {
      let best = null, bestD = -1;
      for (let k = 0; k < 24; k++) {
        const u = Math.random(), v = Math.random();
        const x = Z.x0 + u * zw, y = Z.y0 + v * zh;
        let d = Math.min(...placed.map((p) => Math.hypot(p.x - x, p.y - y)), 1e9);
        d -= this._torsoPenalty(x, y);
        if (d > bestD) { bestD = d; best = { u, v, x, y }; }
      }
      b.u = best.u; b.v = best.v; b.x = best.x; b.y = best.y;
      placed.push(best);
    }
  }
  // 얼굴·몸통 앞(손을 내리고 쉬는 자리)에는 방울을 놓지 않음 → 얼굴을 가리지 않고, 가만히 있는데 저절로 잡히지 않게
  _inBody(body, x, y, r) { return Math.abs(x - body.scx) < body.b * 0.85 + r * 0.4 && y > body.headY - r * 0.3; }
  _torsoPenalty(x, y) {
    if (!this.camera) return 0;
    let p = 0;
    for (const b of this.bodies) if (this._inBody(b, x, y, this._bubbleR())) p += 400;
    return p;
  }

  _updateBubbles(dt) {
    const target = this._zoneTarget();
    if (!this.zone) this.zone = target;
    const k = 1 - Math.exp(-dt * 2.2);
    for (const key of ['x0', 'x1', 'y0', 'y1']) this.zone[key] = lerp(this.zone[key], target[key], k);
    const Z = this.zone, zw = Math.max(1, Z.x1 - Z.x0), zh = Math.max(1, Z.y1 - Z.y0);
    const R = this._bubbleR();
    const speed = 0.035 * this.mode.speed;
    const live = this.bubbles.filter((b) => b.state === 'idle');
    for (const b of live) {
      b.r = lerp(b.r, R, 1 - Math.exp(-dt * 4));
      // 천천히 떠다니기 (힌트 중인 방울은 거의 멈춤)
      const sp = this.hintOn && this._isNext(b) ? speed * 0.2 : speed;
      b.u += b.vu * sp * dt * (600 / zw); b.v += b.vv * sp * dt * (600 / zh) * 0.7;
      if (b.u < 0) { b.u = 0; b.vu = Math.abs(b.vu); } if (b.u > 1) { b.u = 1; b.vu = -Math.abs(b.vu); }
      if (b.v < 0) { b.v = 0; b.vv = Math.abs(b.vv); } if (b.v > 1) { b.v = 1; b.vv = -Math.abs(b.vv); }
      if (Math.random() < dt * 0.25) { const a = rnd(0, Math.PI * 2); b.vu = Math.cos(a); b.vv = Math.sin(a); }
      b.x = Z.x0 + b.u * zw; b.y = Z.y0 + b.v * zh;
    }
    // 서로 밀어내기 + 몸통 앞 피하기
    for (let i = 0; i < live.length; i++) {
      const a = live[i];
      for (let j = i + 1; j < live.length; j++) {
        const b = live[j], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, min = a.r + b.r + 14;
        if (d < min) {
          const push = (min - d) * 0.5 * Math.min(1, dt * 8), nx = dx / d, ny = dy / d;
          a.x -= nx * push; a.y -= ny * push; b.x += nx * push; b.y += ny * push;
        }
      }
      if (this.camera) {
        for (const body of this.bodies) {
          const lim = body.b * 0.85 + a.r * 0.4;
          if (this._inBody(body, a.x, a.y, a.r)) a.x += Math.sign(a.x - body.scx || (a.u - 0.5) || 1) * Math.min(1, dt * 4) * (lim - Math.abs(a.x - body.scx) + 2);
        }
      }
    }
    for (const b of live) { b.u = clamp((b.x - Z.x0) / zw, 0, 1); b.v = clamp((b.y - Z.y0) / zh, 0, 1); b.x = Z.x0 + b.u * zw; b.y = Z.y0 + b.v * zh; }
    for (const b of this.bubbles) {
      b.wob = Math.max(0, b.wob - dt); b.wrongCd = Math.max(0, b.wrongCd - dt);
      if (b.state === 'fly') {
        b.flyT += dt / 0.38;
        if (b.flyT >= 1) { b.state = 'gone'; this.slotFx[b.idx] = 1; const s = this.slotXY(b.idx); this.juice.hit(s.x, s.y, { c: b.tint[1], p: 0.35, r: this.L.slot * 0.62, pow: false }); this.sound.pow(0.2);
          if (this.state === 'done' && b.idx === this.q.slots.length - 1) { this.juice.kick(0.5, Math.PI / 2); this.juice.cheer(); } // 마지막 글자가 꽂히면 와아
        }
      } else if (b.state === 'burst') b.burstT += dt / 0.35;
    }
    this.bubbles = this.bubbles.filter((b) => b.state !== 'gone' && !(b.state === 'burst' && b.burstT >= 1));
  }

  _isNext(b) { return b.target && this.q && b.idx === this.filled; }
  _ready(b) { return b.state === 'idle' && this.t - b.born > 0.3; }

  // 카메라: 새 인식 결과마다 손으로 방울을 건드렸는지 확인
  _cameraHits() {
    const hands = [];
    for (const body of this.bodies) for (const h of body.hands) {
      let p = h, bd = 1e9;
      for (const q of this.prevHands) { const d = (q.x - h.x) ** 2 + (q.y - h.y) ** 2; if (d < bd) { bd = d; p = q; } }
      if (bd > 260 * 260) p = h;
      hands.push({ h, p });
    }
    for (const b of this.bubbles) {
      if (!this._ready(b)) { b.touching = false; continue; }
      let hit = false;
      for (const { h, p } of hands) { const rr = b.r + h.r * 0.5; if (segDist2(b.x, b.y, p.x, p.y, h.x, h.y) < rr * rr) { hit = true; break; } }
      if (hit && !b.touching) { b.touchAt = this.t; b.fired = false; }
      b.touching = hit;
      if (!hit) continue;
      if (this._isNext(b)) { this._touch(b); return; }   // 다음 글자는 닿기만 해도 (손이 머물러 있어도) 잡힘
      // 다른 글자는 손이 잠깐(0.3초) 머물러야 '아직 아니에요' → 정답으로 손을 뻗다 스쳐 지나가는 건 세지 않음
      if (!b.fired && this.t - b.touchAt >= 0.3) { b.fired = true; this._touch(b); }
    }
  }

  // 방울을 건드림
  _touch(b) {
    if (this.state !== 'play' || this.paused || this.hold || !this._ready(b)) return;
    if (this._isNext(b)) {
      b.state = 'fly'; b.flyT = 0; b.fx0 = b.x; b.fy0 = b.y;
      this.sound.correct(this.filled);
      this.sound.pow(0.4); this.juice.hit(b.x, b.y, { c: b.tint[1], p: 0.55 });
      if (this.touchPlay) this.juice.buzz();
      this.filled++; this.idleT = 0; this.repeatT = 0; this.qMiss = 0; this.hintOn = false;
      if (this.filled >= this.q.slots.length) this._complete();
      else this.speaker?.say(this.q.say(b.ch));
      return;
    }
    if (b.wrongCd > 0) return;
    b.wob = 0.55; b.wrongCd = RULES.WRONG_COOLDOWN;
    this.sound.wrong();
    this.qMiss++; this.misses++;
    if (b.target) this._text(b.x, b.y - b.r - 10, '먼저 앞 글자!', '#7a6b8f', 26);
    if (this.qMiss >= RULES.HINT_AFTER_MISS && !this.hintOn) this._hint();
  }

  // 🔊 다시 듣기 버튼
  repeatAsk() {
    if (!this.q || !['ask', 'play'].includes(this.state)) return;
    this.repeatT = 0;
    const lines = [...this.q.ask];
    if (this.filled > 0 && this.filled < this.q.slots.length) lines.push(this.q.say(this.q.slots[this.filled]));
    this.speaker?.say(lines);
  }

  _hint() {
    this.hintOn = true; this.idleT = 0;
    this.sound.hint();
    const ch = this.q.slots[this.filled];
    this.speaker?.say(this.q.say(ch));
  }

  _complete() {
    this.times.push(this.qT);
    this.state = 'done'; this.doneT = 0;
    this.sound.done();
    for (const b of this.bubbles) if (b.state === 'idle') { b.state = 'burst'; b.burstT = 0; }
    this.praise = randomPraise();
    this.speaker?.say([...this.q.done, { text: this.praise, lang: 'ko' }]);
    if (!this.lesson) this.emit('progress', this.qi + 1);
  }

  // ───────── 매 프레임 ─────────
  _tick(now) {
    const dt = Math.min(0.05, (now - this._last) / 1000); this._last = now;
    this.t += dt;
    try { this.update(dt); this.draw(); } catch (e) { console.error(e); }
    requestAnimationFrame(this._tick);
  }

  update(dt) {
    const inp = this.input;
    if (inp) inp.updatePerson?.();
    let newPose = false;
    if (inp && inp.poseSeq !== this.lastSeq) {
      this.lastSeq = inp.poseSeq; newPose = true;
      this.prevHands = this.bodies.flatMap((b) => b.hands);
      this.bodies = bodiesFrom(inp.persons, this.view, MAX_PLAYERS);
      this.seenAt = performance.now();
    }
    if (!inp) this.bodies = [];
    this._updateFx(dt);
    this._updateBalloons(dt, newPose);
    if (this.paused) return;
    if (this.state === 'demo') this._demo(dt);
    else if (this.state === 'ask' || this.state === 'play' || this.state === 'done') this._updateBubbles(dt);
    if (this.lesson) { this.coach?.update(dt); if (!this.lesson) return; }
    if (!this.active) return;

    // 카메라: 아무도 안 보이면 잠깐 멈춤 (시간도 멈춤)
    if (this.camera && !this.lesson && (this.state === 'play' || this.state === 'ask')) {
      const any = this.bodies.length > 0 && performance.now() - (this.seenAt || 0) < 700;
      if (!any) { this.absentMs += dt * 1000; this.backMs = 0; if (this.absentMs > RULES.ABSENT_PAUSE_MS) this.hold = true; }
      else { this.absentMs = 0; if (this.hold) { this.backMs += dt * 1000; if (this.backMs > RULES.RETURN_MS) this.hold = false; } }
      if (this.hold) return;
    }

    if (this.state === 'countdown') {
      this.cd -= dt;
      const n = Math.ceil(this.cd);
      if (n !== this._lastCd && n > 0) { this._lastCd = n; this.sound.beep(false); }
      if (this.cd <= 0) { this.sound.beep(true); this._nextQuestion(); }
    } else if (this.state === 'ask') {
      this.askT += dt; this.qT += dt;   // 시간은 문제가 나온 순간부터
      for (const b of this.bubbles) if (!b.appeared && this.t >= b.born) { b.appeared = true; this.sound.appear(this.bubbles.indexOf(b) % 6); }
      if (this.askT >= RULES.ASK_SEC) this.state = 'play';
    } else if (this.state === 'play') {
      this.qT += dt; this.idleT += dt; this.repeatT += dt;
      if (newPose) this._cameraHits();
      if (this.state !== 'play') return;
      if (this.idleT >= RULES.HINT_AFTER_SEC && !this.hintOn) this._hint();
      if (this.repeatT >= RULES.REPEAT_SEC && this.filled === 0) { this.repeatT = 0; this.speaker?.say(this.q.ask); }
    } else if (this.state === 'done') {
      this.doneT += dt;
      if (this.lesson) return; // 다음 문제는 따라 하기가 내 줌
      // 칭찬을 끝까지 듣고 다음 문제로 (말이 길면 조금 더 기다림)
      const talking = this.speaker?.speaking && this.doneT < RULES.DONE_SEC + 2.5;
      if (this.doneT >= RULES.DONE_SEC && !talking) this._nextQuestion();
    }
  }

  // ───────── 효과 ─────────
  _text(x, y, text, color, size = 28) { this.fx.push({ kind: 'text', x, y, text, color, size, age: 0, life: 1.1 }); }
  _spark(p, color, n = 10) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, v = rnd(120, 420);
      this.fx.push({ kind: 'spark', x: p.x, y: p.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, color, age: 0, life: rnd(0.4, 0.8), r: rnd(3, 7) });
    }
  }
  _confetti() {
    const cols = ['#ff6b6b', '#ffd93d', '#3ecfb2', '#4d96ff', '#9b5de5', '#ff9a3c'];
    for (let i = 0; i < 110; i++) this.fx.push({ kind: 'conf', x: rnd(0, this.W), y: rnd(-240, -10), vx: rnd(-60, 60), vy: rnd(120, 300), rot: rnd(0, 6), vr: rnd(-6, 6), color: cols[i % cols.length], age: 0, life: 3.4 });
  }
  _updateFx(dt) {
    this.juice.update(dt);
    for (const f of this.fx) {
      f.age += dt;
      if (f.kind === 'spark') { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 700 * dt; }
      else if (f.kind === 'star') { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 1 - dt * 2.2; f.vy = f.vy * (1 - dt * 2.2) + 120 * dt; }
      else if (f.kind === 'conf') { f.x += f.vx * dt; f.y += f.vy * dt; f.rot += f.vr * dt; }
      else if (f.kind === 'text') f.y -= 40 * dt;
    }
    this.fx = this.fx.filter((f) => f.age < f.life);
    this.shake = Math.max(0, this.shake - dt * 30);
    for (let i = 0; i < this.slotFx.length; i++) if (this.slotFx[i] > 0) this.slotFx[i] = Math.max(0.0001, this.slotFx[i] - dt * 2.5);
  }

  // 카메라 대기실·결과 화면의 풍선: 손으로 톡 치면 그 과목으로 시작
  _balloon(x, y, label, action, color, big = false) { return { x, y, r: big ? 74 : 64, label, action, color, born: this.t, popped: 0 }; }
  _updateBalloons(dt) {
    if (!this.balloons.length || !this.camera) return;
    for (const b of this.balloons) {
      if (b.popped) { b.popped += dt; continue; }
      if (this.t - b.born < 0.8) continue;
      for (const body of this.bodies) {
        if (body.hands.some((h) => Math.hypot(h.x - b.x, h.y - b.y) < b.r + h.r * 0.6)) { this.popBalloon(b); break; }
      }
    }
    this.balloons = this.balloons.filter((b) => !b.popped || b.popped < 0.5);
  }
  popBalloon(b) {
    if (b.popped || this.balloons.some((q) => q.popped)) return;
    b.popped = 0.001; this.sound.pop(); this.sound.pow(0.5); this.juice.hit(b.x, b.y, { c: b.color, p: 0.7 });
    this.emit('balloon', b.action);
  }

  // ───────── 📱 터치 ─────────
  _bindTouch() {
    const cv = this.cv;
    const loc = (e) => { const r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * cv.width, y: (e.clientY - r.top) / r.height * cv.height }; };
    this.pointers = new Map();
    cv.addEventListener('pointerdown', (e) => {
      if (!this.touchPlay || this.state !== 'play') return;
      const q = loc(e); this.pointers.set(e.pointerId, q);
      const b = this._bubbleAt(q.x, q.y);
      if (b) this._touch(b);
    });
    cv.addEventListener('pointermove', (e) => {
      if (!this.pointers.has(e.pointerId) || this.state !== 'play') return;
      const q = loc(e); this.pointers.set(e.pointerId, q);
      const b = this._bubbleAt(q.x, q.y);
      if (b && this._isNext(b)) this._touch(b);   // 손가락을 끌어서 닿아도 다음 글자는 잡힘
    });
    const up = (e) => { this.pointers.delete(e.pointerId); };
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  }
  _bubbleAt(x, y) {
    let best = null, bd = 1e9;
    for (const b of this.bubbles) {
      if (!this._ready(b)) continue;
      const d = Math.hypot(b.x - x, b.y - y);
      if (d < b.r + 18 && d < bd) { bd = d; best = b; }
    }
    return best;
  }

  // ───────── 그리기 ─────────
  draw() {
    const c = this.c;
    c.save();
    this.juice.fit(this.W, this.H); this.juice.push(c);
    if (this.shake > 0) c.translate(rnd(-this.shake, this.shake), rnd(-this.shake, this.shake) * 0.6);
    this._drawBg();
    if (this.camera && this.input?.hasFrame) {
      const v = this.view;
      c.drawImage(this.input.person, v.ox, v.oy, v.w, v.h);
    }
    this._drawBubbles();
    if (this.q && ['ask', 'play', 'done'].includes(this.state)) this._drawPanel();
    this._drawHud();
    this._drawBalloons();
    this._drawFx(); this.juice.draw(c);
    this._drawOverlay();
    c.restore();
    if (this.debug) this._drawDebug();
  }

  _drawBg() {
    const W = this.W, H = this.H;
    const key = `${W}x${H}:${ART.bg ? 1 : 0}`;
    if (!this.bgCache || this.bgCache.key !== key) {
      const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
      const c = cv.getContext('2d');
      if (ART.bg) { // Codex 배경 그림: 화면을 꽉 채우게
        const img = ART.bg, s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
        c.drawImage(img, (W - img.naturalWidth * s) / 2, (H - img.naturalHeight * s) / 2, img.naturalWidth * s, img.naturalHeight * s);
        this.bgCache = { key, cv }; this.c.drawImage(cv, 0, 0); return;
      }
      const g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#8fd3ff'); g.addColorStop(0.6, '#c9ecff'); g.addColorStop(1, '#fff3d6');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      // 구름
      c.fillStyle = 'rgba(255,255,255,0.85)';
      const cloud = (x, y, s) => { c.beginPath(); c.arc(x, y, 30 * s, 0, 7); c.arc(x + 34 * s, y - 14 * s, 38 * s, 0, 7); c.arc(x + 74 * s, y, 30 * s, 0, 7); c.rect(x, y - 4 * s, 74 * s, 34 * s); c.fill(); };
      cloud(W * 0.06, H * 0.2, 1.1); cloud(W * 0.78, H * 0.14, 0.9); cloud(W * 0.45, H * 0.32, 0.7); cloud(W * 0.88, H * 0.42, 0.8);
      // 언덕
      c.fillStyle = '#9be27a';
      c.beginPath(); c.moveTo(0, H); c.lineTo(0, H * 0.86);
      c.quadraticCurveTo(W * 0.25, H * 0.76, W * 0.5, H * 0.86); c.quadraticCurveTo(W * 0.75, H * 0.95, W, H * 0.82); c.lineTo(W, H); c.fill();
      c.fillStyle = '#7fcf5f';
      c.beginPath(); c.moveTo(0, H); c.lineTo(0, H * 0.94); c.quadraticCurveTo(W * 0.4, H * 0.86, W, H * 0.95); c.lineTo(W, H); c.fill();
      // 작은 꽃
      for (let i = 0; i < 14; i++) {
        const x = ((i * 97) % 100) / 100 * W, y = H * (0.9 + ((i * 37) % 10) / 120);
        c.fillStyle = ['#ff8fb1', '#ffd93d', '#ffffff'][i % 3];
        for (let k = 0; k < 5; k++) { const a = k * 1.2566; c.beginPath(); c.arc(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 5, 0, 7); c.fill(); }
        c.fillStyle = '#ffb000'; c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill();
      }
      this.bgCache = { key, cv };
    }
    this.c.drawImage(this.bgCache.cv, 0, 0);
  }

  _drawBubbles() {
    const c = this.c;
    for (const b of this.bubbles) {
      let x = b.x, y = b.y, r = b.r, a = 1;
      const age = this.t - b.born;
      if (age < 0) continue;
      if (b.state === 'idle') {
        const s = easeOut(age / 0.35) * (1 + Math.sin(clamp(age / 0.35, 0, 1) * Math.PI) * 0.15);
        r *= s; y += Math.sin(this.t * 1.8 + b.phase) * 6;
        if (b.wob > 0) x += Math.sin(b.wob * 40) * 10 * (b.wob / 0.55);
      } else if (b.state === 'fly') {
        const p = this.slotXY(b.idx), k = easeOut(b.flyT), L = this.L;
        x = lerp(b.fx0, p.x, k); y = lerp(b.fy0, p.y, k) - Math.sin(k * Math.PI) * 60;
        r = lerp(b.r, L.slot * 0.46, k);
      } else if (b.state === 'burst') {
        r *= 1 + b.burstT * 0.6; a = 1 - b.burstT;
      }
      c.save(); c.globalAlpha = a;
      const next = this.state === 'play' && this.hintOn && this._isNext(b);
      if (next) { // 힌트: 반짝이는 고리
        const pr = r + 12 + Math.sin(this.t * 8) * 6;
        c.strokeStyle = '#ffd93d'; c.lineWidth = 10; c.beginPath(); c.arc(x, y, pr, 0, 7); c.stroke();
        c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, pr, 0, 7); c.stroke();
      }
      // 비눗방울: 연한 색 + 테두리 + 반짝
      const g = c.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
      g.addColorStop(0, '#ffffff'); g.addColorStop(0.55, b.tint[0]); g.addColorStop(1, b.tint[1] + 'cc');
      c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill();
      c.strokeStyle = INK; c.lineWidth = Math.max(3, r * 0.07); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.75)'; c.beginPath(); c.ellipse(x - r * 0.42, y - r * 0.45, r * 0.16, r * 0.26, -0.6, 0, 7); c.fill();
      // 글자
      const fs = b.ch.length >= 2 ? r * 0.95 : r * 1.15;
      c.font = font(fs); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineJoin = 'round'; c.lineWidth = Math.max(6, fs * 0.14); c.strokeStyle = '#ffffff';
      c.strokeText(b.ch, x, y + fs * 0.04); c.fillStyle = INK; c.fillText(b.ch, x, y + fs * 0.04);
      c.restore();
    }
  }

  // 위쪽 문제 카드: 그림 + 빈칸
  _drawPanel() {
    const c = this.c, L = this.L, P = L.panel, q = this.q;
    const k = this.state === 'ask' ? easeOut(this.askT / 0.35) : 1;
    const bounce = this.state === 'done' ? Math.sin(clamp(this.doneT / 0.4, 0, 1) * Math.PI) * 0.06 : 0;
    c.save();
    c.translate(P.x + P.w / 2, P.y + P.h / 2 - (1 - k) * 60); c.scale(1 + bounce, 1 + bounce); c.translate(-(P.x + P.w / 2), -(P.y + P.h / 2));
    c.globalAlpha = k;
    this._card(P.x, P.y, P.w, P.h);
    // 그림
    c.fillStyle = '#fff6e0'; c.strokeStyle = '#eadfc4'; c.lineWidth = 3;
    c.beginPath(); c.roundRect(P.picX, P.picY, L.picW, L.pic, 22); c.fill(); c.stroke();
    this._drawPic(q.pic, P.picX, P.picY, L.picW, L.pic);
    // 빈칸
    const guide = this.mode.guide;
    for (let i = 0; i < q.slots.length; i++) {
      const x = P.slotX + i * (L.slot + 10), y = P.slotY, s = L.slot;
      const filled = i < this.filled && !this.bubbles.some((b) => b.state === 'fly' && b.idx === i);
      const isNext = i === this.filled && this.state === 'play';
      c.save();
      if (filled) {
        const f = this.slotFx[i] || 0, sc = 1 + Math.sin(f * Math.PI) * 0.18;
        c.translate(x + s / 2, y + s / 2); c.scale(sc, sc); c.translate(-(x + s / 2), -(y + s / 2));
        c.fillStyle = '#fff1c2'; c.strokeStyle = INK; c.lineWidth = 4;
        c.beginPath(); c.roundRect(x, y, s, s, 18); c.fill(); c.stroke();
      } else {
        c.fillStyle = isNext ? '#eef8ff' : '#ffffff';
        c.setLineDash([12, 8]); c.strokeStyle = isNext ? '#4d96ff' : '#c9bcd9'; c.lineWidth = isNext ? 5 : 4;
        c.beginPath(); c.roundRect(x, y, s, s, 18); c.fill(); c.stroke(); c.setLineDash([]);
      }
      const ch = q.slots[i];
      const fs = ch.length >= 2 ? s * 0.6 : s * 0.74;
      c.font = font(fs); c.textAlign = 'center'; c.textBaseline = 'middle';
      if (filled) { c.fillStyle = INK; c.fillText(ch, x + s / 2, y + s / 2 + fs * 0.04); }
      else if (guide || (this.hintOn && isNext)) {
        c.fillStyle = this.hintOn && isNext ? 'rgba(77,150,255,0.55)' : 'rgba(43,33,64,0.16)';
        c.fillText(ch, x + s / 2, y + s / 2 + fs * 0.04);
      }
      c.restore();
    }
    c.restore();
    // 다 맞히면 낱말과 칭찬
    if (this.state === 'done' && !this.lesson) {
      const a = clamp(this.doneT / 0.3, 0, 1);
      c.save(); c.globalAlpha = a;
      const y = P.y + P.h + 44;
      const label = q.kind === 'word' || q.kind === 'add' || q.kind === 'letter' ? `${q.label}  ·  ${this.praise}` : this.praise;
      this._pill(this.W / 2, y, label, '#ff6b6b', '#ffffff', L.portrait ? 40 : 34);
      c.restore();
    }
  }

  _drawPic(pic, x, y, w, h) {
    const c = this.c;
    c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
    if (pic.type === 'emoji') {
      drawPic(c, pic.e, x + w / 2, y + h / 2, h * 0.74, efont);
    } else if (pic.type === 'count') {
      const n = pic.n, cols = n <= 3 ? n : n <= 4 ? 2 : n <= 6 ? 3 : n <= 9 ? 3 : 4, rows = Math.ceil(n / cols);
      const cell = Math.min((w - 16) / cols, (h - 16) / rows);
      for (let i = 0; i < n; i++) {
        const r = Math.floor(i / cols), col = i % cols, inRow = Math.min(cols, n - r * cols);
        const ox = x + w / 2 - (inRow * cell) / 2 + col * cell + cell / 2, oy = y + h / 2 - (rows * cell) / 2 + r * cell + cell / 2;
        drawPic(c, pic.e, ox, oy, cell * 0.86, efont);
      }
    } else if (pic.type === 'add') {
      const n = pic.a + pic.b, two = n > 5;
      c.font = font(h * (two ? 0.26 : 0.34)); c.fillStyle = INK;
      c.fillText(`${pic.a} + ${pic.b} = ?`, x + w / 2, y + h * (two ? 0.2 : 0.3));
      if (two) { // 많으면 두 줄: 윗줄 a개, 아랫줄 + b개
        const cell = Math.min((w - 30) / (Math.max(pic.a, pic.b + 1)), h * 0.3);
        for (let i = 0; i < pic.a; i++) drawPic(c, pic.e, x + w / 2 - (pic.a * cell) / 2 + cell * (i + 0.5), y + h * 0.52, cell * 0.88, efont);
        const ox = x + w / 2 - ((pic.b + 1) * cell) / 2 + cell / 2;
        c.font = font(cell * 0.8); c.fillStyle = '#e8505a'; c.textAlign = 'center'; c.fillText('+', ox, y + h * 0.81);
        for (let i = 0; i < pic.b; i++) drawPic(c, pic.e, ox + cell * (i + 1), y + h * 0.81, cell * 0.88, efont);
        c.restore(); return;
      }
      // 아래: 그림으로 세어 보기
      const cell = Math.min((w - 40) / (n + 1), h * 0.3);
      let ox = x + w / 2 - ((n + 1) * cell) / 2 + cell / 2;
      for (let i = 0; i < pic.a; i++, ox += cell) drawPic(c, pic.e, ox, y + h * 0.72, cell * 0.88, efont);
      c.font = font(cell * 0.8); c.fillStyle = '#e8505a'; c.textAlign = 'center'; c.fillText('+', ox, y + h * 0.72); ox += cell;
      for (let i = 0; i < pic.b; i++, ox += cell) drawPic(c, pic.e, ox, y + h * 0.72, cell * 0.88, efont);
    } else if (pic.type === 'order') {
      c.font = efont(h * 0.3); c.fillText('🐾', x + w / 2, y + h * 0.26);
      c.font = font(h * 0.3); c.fillStyle = INK; c.fillText(`${pic.a}→${pic.b}`, x + w / 2, y + h * 0.66);
    }
    c.restore();
  }

  _card(x, y, w, h) {
    const c = this.c;
    c.save();
    c.beginPath(); c.roundRect(x, y + 7, w, h, 28); c.fillStyle = '#bcd0ea'; c.fill();
    c.beginPath(); c.roundRect(x, y, w, h, 28); c.fillStyle = '#fff'; c.fill(); c.restore();
  }
  _pill(x, y, text, bg, fg, size = 24) {
    const c = this.c;
    c.save(); c.font = font(size); c.textAlign = 'center'; c.textBaseline = 'middle';
    const w = c.measureText(text).width + size * 1.1, h = size * 1.6;
    c.fillStyle = 'rgba(24,52,110,0.28)'; c.beginPath(); c.roundRect(x - w / 2, y - h / 2 + 4, w, h, h / 2); c.fill();
    c.fillStyle = bg; c.beginPath(); c.roundRect(x - w / 2, y - h / 2, w, h, h / 2); c.fill();
    c.fillStyle = fg; c.fillText(text, x, y + 1);
    c.restore();
  }
  _pillLeft(x, y, text, bg, fg, size) {
    const c = this.c;
    c.save(); c.font = font(size); const w = c.measureText(text).width + size * 1.1; c.restore();
    this._pill(x + w / 2, y, text, bg, fg, size);
  }

  // 왼쪽 위: 몇 번째 문제 + 걸린 시간
  _drawHud() {
    if (this.lesson || !['ask', 'play', 'done'].includes(this.state)) return;
    const L = this.L, sub = SUBJECTS[this.subject];
    const size = L.portrait ? 26 : 22;
    if (L.portrait) {
      const y = L.panel.y + L.panel.h + 34;
      this._pillLeft(20, y, `${sub.short} ${this.qi + 1}/${this.questions.length}`, '#fff', INK, size);
      return;
    }
    // 가로: 카드 왼쪽에 자리가 있을 때만
    if (L.panel.x < 190) { this._pillLeft(14, L.playTop + 16, `${this.qi + 1}/${this.questions.length}`, '#fff', INK, size); return; }
    this._pillLeft(16, 34, `${sub.short} ${this.qi + 1}/${this.questions.length}`, '#fff', INK, size);
    const t = this.times.reduce((a, b) => a + b, 0) + (this.state === 'play' ? this.qT : 0);
    this._pillLeft(16, 84, `${t.toFixed(1)}초`, '#ffffff', '#5a4d72', size * 0.9);
    // 진행 점 10개
    const c = this.c;
    for (let i = 0; i < this.questions.length; i++) {
      const done = i < this.times.length;
      c.fillStyle = done ? sub.color : i === this.qi ? '#ffd93d' : 'rgba(255,255,255,0.8)';
      c.strokeStyle = INK; c.lineWidth = 2;
      c.beginPath(); c.arc(24 + (i % 5) * 26, 124 + Math.floor(i / 5) * 26, 9, 0, 7); c.fill(); c.stroke();
    }
  }

  _drawBalloons() {
    const c = this.c;
    for (const b of this.balloons) {
      const bob = Math.sin(this.t * 2.4 + b.x) * 8, y = b.y + bob;
      const s = b.popped ? 1 + b.popped * 3 : clamp((this.t - b.born) / 0.4, 0.2, 1);
      c.save(); c.globalAlpha = b.popped ? clamp(1 - b.popped * 2, 0, 1) : 1;
      c.strokeStyle = INK; c.lineWidth = 3; c.beginPath(); c.moveTo(b.x, y + b.r * s); c.quadraticCurveTo(b.x + 10, y + b.r * s + 40, b.x, y + b.r * s + 80); c.stroke();
      c.fillStyle = b.color; c.lineWidth = 5;
      c.beginPath(); c.ellipse(b.x, y, b.r * 0.92 * s, b.r * s, 0, 0, 7); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,0.45)'; c.beginPath(); c.ellipse(b.x - b.r * 0.35 * s, y - b.r * 0.4 * s, b.r * 0.16 * s, b.r * 0.28 * s, -0.5, 0, 7); c.fill();
      c.font = font(Math.round(30 * s)); c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#fff';
      c.lineWidth = 6; c.strokeStyle = INK; c.strokeText(b.label, b.x, y); c.fillText(b.label, b.x, y);
      c.restore();
    }
  }

  _drawFx() {
    const c = this.c;
    for (const f of this.fx) {
      const a = 1 - f.age / f.life;
      c.save(); c.globalAlpha = clamp(a, 0, 1);
      if (f.kind === 'spark') { c.fillStyle = f.color; c.beginPath(); c.arc(f.x, f.y, f.r, 0, 7); c.fill(); }
      else if (f.kind === 'star') {
        c.fillStyle = f.color; c.translate(f.x, f.y); c.rotate(f.age * 4); c.beginPath();
        for (let i = 0; i < 10; i++) { const rr = i % 2 ? f.r * 0.45 : f.r, an = i * Math.PI / 5; c.lineTo(Math.cos(an) * rr, Math.sin(an) * rr); }
        c.closePath(); c.fill();
      } else if (f.kind === 'conf') { c.translate(f.x, f.y); c.rotate(f.rot); c.fillStyle = f.color; c.fillRect(-7, -4, 14, 8); }
      else if (f.kind === 'text') {
        c.font = font(f.size); c.textAlign = 'center'; c.textBaseline = 'middle';
        c.lineWidth = 6; c.strokeStyle = '#fff'; c.strokeText(f.text, f.x, f.y); c.fillStyle = f.color; c.fillText(f.text, f.x, f.y);
      }
      c.restore();
    }
  }

  _drawOverlay() {
    const c = this.c, W = this.W, H = this.H;
    if (this.state === 'countdown') {
      const n = Math.max(1, Math.ceil(this.cd)), k = this.cd - Math.floor(this.cd);
      c.save(); c.translate(W / 2, H * 0.47); c.scale(1 + k * 0.4, 1 + k * 0.4);
      c.font = font(170); c.textAlign = 'center'; c.textBaseline = 'middle';
      c.lineWidth = 16; c.strokeStyle = INK; c.strokeText(String(n), 0, 0); c.fillStyle = '#ffd93d'; c.fillText(String(n), 0, 0);
      c.restore();
      this._pill(W / 2, H * 0.47 + 140, `${SUBJECTS[this.subject].short} ${SUBJECTS[this.subject].label} · ${this.mode.label}`, '#fff', INK, 28);
    }
    if (this.state === 'lobby') {
      if (this.camera) {
        const n = this.bodies.length;
        this._pill(W / 2, 70, '하고 싶은 풍선을 손으로 톡!', '#fff', INK, 34);
        this._pill(W / 2, H - 52, n ? `${n}명 보여요 · 같이 해도 돼요` : '2~3걸음 뒤에 서 주세요', '#fff', INK, 26);
      }
    }
    if (this.state === 'over' && this.camera) { // 폰은 결과 팝업이 가운데에 뜸
      const L = this.L, y = L.portrait ? H * 0.28 : 80;
      this._pill(W / 2, y, `${RULES.QUESTIONS}문제 모두 맞혔어요!`, '#ffd93d', INK, L.portrait ? 40 : 44);
      this._pill(W / 2, H * 0.42 + 120, '풍선을 톡 치면 한 판 더!', '#fff', INK, 24);
    }
    if (this.hold) {
      c.save(); c.fillStyle = 'rgba(20,12,50,0.55)'; c.fillRect(0, 0, W, H);
      this._pill(W / 2, H / 2, '화면 안에 서 주세요', '#fff', INK, 40); c.restore();
    }
    if (this.camera && this.input?.close?.on && ['lobby', 'play', 'ask', 'countdown'].includes(this.state)) {
      const cl = this.input.close, v = this.view;
      this._pill(clamp(v.ox + cl.x / this.W * v.w, 200, W - 200), clamp(v.oy + cl.y / this.H * v.h, 260, H - 160), '한 걸음 뒤로!', '#ffd93d', INK, 30);
    }
    if (this.paused) { c.save(); c.fillStyle = 'rgba(20,12,50,0.3)'; c.fillRect(0, 0, W, H); c.restore(); }
  }

  _drawDebug() {
    const c = this.c, v = this.input;
    const lines = [];
    if (v) lines.push(`인식 ${v.fps.toFixed(1)}fps · 분리 ${v.segMs.toFixed(0)}ms · 자세 ${v.poseMs.toFixed(0)}ms · ${v.delegate}/${v.poseDelegate}${v.threaded ? ' · 워커' : ''}`);
    lines.push(`상태 ${this.state} · 문제 ${this.qi + 1} · 칸 ${this.filled}/${this.q?.slots.length || 0} · 틀림 ${this.qMiss || 0}/${this.misses}`);
    lines.push(`사람 ${this.bodies.length} · 음성 ${this.speaker?.hasVoice('ko') ? 'ko✔' : 'ko✖'} ${this.speaker?.hasVoice('en') ? 'en✔' : 'en✖'}`);
    c.save(); c.font = '600 16px monospace'; c.textBaseline = 'top';
    c.fillStyle = 'rgba(0,0,0,0.55)'; c.fillRect(this.W - 560, this.H - 30 - lines.length * 22, 540, lines.length * 22 + 10);
    c.fillStyle = '#fff'; lines.forEach((l, i) => c.fillText(l, this.W - 552, this.H - 24 - lines.length * 22 + i * 22));
    if (this.zone) { c.strokeStyle = 'rgba(255,0,255,0.6)'; c.lineWidth = 2; c.strokeRect(this.zone.x0, this.zone.y0, this.zone.x1 - this.zone.x0, this.zone.y1 - this.zone.y0); }
    for (const b of this.bodies) for (const h of b.hands) { c.strokeStyle = '#0ff'; c.lineWidth = 3; c.beginPath(); c.arc(h.x, h.y, h.r, 0, 7); c.stroke(); }
    c.restore();
  }
}

// 가나다 글자 잡기 효과음 — 기본 소리 엔진(직접 합성, 음원 파일 없음)에 글자 잡기 소리를 더함
//  틀렸을 때 소리는 작고 부드럽게 (혼나는 느낌 없이)
import { Sound } from './audio.js';

export class GameSound extends Sound {
  _noise(dur, { type = 'bandpass', freq = 1800, q = 1.2, vol = 0.4, when = 0, slideTo = null } = {}) {
    if (!this.ctx || !this.noise) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource(); src.buffer = this.noise;
    const f = this.ctx.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.master); src.start(t); src.stop(t + dur + 0.05);
  }
  // 방울이 퐁 하고 나타남
  appear(i = 0) { this.sfx(() => this.tone(520 + i * 70, 0.08, { type: 'sine', vol: 0.08, slide: 900 + i * 90 })); }
  // 맞은 글자 '톡' (n번째 글자일수록 높게)
  correct(n = 0) {
    this.sfx(() => {
      const base = 784 * Math.pow(2, Math.min(n, 7) * 2 / 12);
      this.tone(base, 0.1, { type: 'triangle', vol: 0.26, slide: base * 1.5 });
      this.tone(base * 2, 0.16, { type: 'sine', vol: 0.1, when: 0.05 });
      this._noise(0.06, { type: 'highpass', freq: 2500, vol: 0.12 });
    });
  }
  // 아직 아니에요 (부드러운 '뽀잉')
  wrong() { this.sfx(() => { this.tone(300, 0.18, { type: 'sine', vol: 0.16, slide: 220 }); this.tone(240, 0.12, { type: 'sine', vol: 0.08, when: 0.08, slide: 200 }); }); }
  // 힌트 반짝
  hint() { this.sfx(() => [1319, 1568, 1976].forEach((f, i) => this.tone(f, 0.08, { type: 'sine', vol: 0.06, when: i * 0.06 }))); }
  // 한 문제 다 맞힘 '딩동댕'
  done() { this.sfx(() => [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.18, { type: 'triangle', vol: 0.22, when: i * 0.09 }))); }
  // 10문제 끝
  allDone() {
    this.sfx(() => {
      [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => this.tone(f, 0.2, { type: 'triangle', vol: 0.22, when: i * 0.1 }));
      [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.3, { type: 'square', vol: 0.07, when: 0.8 + i * 0.12 }));
    });
  }
  // 손맛: 낮은 '퍽' 위에 짧은 '착' (p = 세기 0~1). 다른 소리와 겹쳐서 맞는 느낌을 더함
  pow(p = 0.5) {
    this.sfx(() => {
      this.tone(150 + p * 50, 0.1 + p * 0.06, { type: 'sine', vol: 0.2 + p * 0.25, slide: 55 });
      this._noise(0.05, { type: 'highpass', freq: 3000, vol: 0.1 + p * 0.14 });
    });
  }
  pop() { this.sfx(() => { this.tone(660, 0.08, { type: 'triangle', vol: 0.25, slide: 1200 }); this._noise(0.08, { type: 'highpass', freq: 2000, vol: 0.2 }); }); }
}

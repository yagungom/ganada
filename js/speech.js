// 소리로 읽어 주기 — 브라우저에 들어 있는 음성 합성(Web Speech API)을 씀
//  · 인터넷으로 글자를 보내지 않는 기기 음성을 먼저 고름 (localService)
//  · 음성이 없는 기기에서는 조용히 넘어가고, 화면 글자·그림으로 진행
const VOICE_LANG = { ko: 'ko-KR', en: 'en-US' };

export class Speaker {
  constructor() {
    this.on = true; this.rate = 0.95;
    this.synth = typeof window !== 'undefined' && 'speechSynthesis' in window ? window.speechSynthesis : null;
    this.voices = {};
    this.speaking = false;
    if (this.synth) {
      this._pickVoices();
      this.synth.addEventListener?.('voiceschanged', () => this._pickVoices());
    }
  }
  get supported() { return !!this.synth; }
  hasVoice(lang) { return !!this.voices[lang]; }

  _pickVoices() {
    const all = this.synth.getVoices() || [];
    for (const [k, tag] of Object.entries(VOICE_LANG)) {
      const pre = tag.slice(0, 2);
      const cands = all.filter((v) => (v.lang || '').replace('_', '-').toLowerCase().startsWith(pre));
      // 기기 안 음성 > 정확한 지역(ko-KR, en-US) > 아무거나
      cands.sort((a, b) => (b.localService - a.localService) || ((b.lang === tag) - (a.lang === tag)));
      this.voices[k] = cands[0] || null;
    }
  }

  // 여러 문장을 차례로 읽음. 앞에 읽던 건 끊음
  say(lines, { interrupt = true } = {}) {
    if (!this.synth || !this.on) return;
    try {
      if (interrupt) this.synth.cancel();
      for (const ln of [].concat(lines)) {
        if (!ln || !ln.text) continue;
        const u = new SpeechSynthesisUtterance(ln.text);
        const lang = ln.lang || 'ko';
        u.lang = VOICE_LANG[lang] || 'ko-KR';
        if (this.voices[lang]) u.voice = this.voices[lang];
        u.rate = (ln.rate || 1) * this.rate;
        u.pitch = ln.pitch || 1.1;
        u.volume = 1;
        u.onstart = () => { this.speaking = true; };
        u.onend = u.onerror = () => { this.speaking = this.synth.speaking; };
        this.synth.speak(u);
      }
      this.synth.resume?.(); // 안드로이드 크롬에서 가끔 멈춰 있는 것 깨우기
    } catch { /* 소리 없이 진행 */ }
  }
  stop() { try { this.synth?.cancel(); } catch { /* noop */ } this.speaking = false; }
  // 첫 터치 때 한 번 (브라우저가 사용자 동작 뒤에만 소리를 허락함)
  unlock() {
    if (!this.synth || this._unlocked) return;
    this._unlocked = true;
    try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; this.synth.speak(u); } catch { /* noop */ }
  }
}

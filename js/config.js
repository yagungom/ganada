// ─────────────────────────────────────────────────────────────
//  가나다 글자 잡기 설정 — 숫자만 바꿔서 규칙·난이도를 조절할 수 있어요
//  문제(단어·숫자·알파벳)는 js/words.js 에 있어요
// ─────────────────────────────────────────────────────────────

// 온라인 랭킹 (Supabase) — 다른 아빠표 게임들과 같은 프로젝트. 둘 다 비워두면 "우리 기기 기록"만 동작합니다.
// 키는 publishable(anon) 키: 원래 브라우저에 공개되는 값이고, 보안은 서버 쪽 RLS·검증 함수가 담당합니다.
// ⚠ service_role / secret 키는 절대 넣지 마세요. 처음 한 번 supabase/schema.sql 을 SQL Editor 에서 실행해야 켜집니다.
export const ONLINE = Object.freeze({
  SUPABASE_URL: 'https://hofykldrsauhmwepehnf.supabase.co',
  SUPABASE_KEY: 'sb_publishable_JzCBAjrAhOgG9ZOqKhwz4Q_92R80GrW',
});

// 사람 인식 엔진·모델 (이 폴더에 같이 들어 있어 외부 서버를 부르지 않습니다)
export const PATHS = Object.freeze({
  BUNDLE: 'vendor/mediapipe/vision_bundle.mjs',
  WASM: 'vendor/mediapipe/wasm',
  SEG_MODEL: 'models/selfie_segmentation.tflite',
  POSE_MODELS: { full: 'models/pose_landmarker_full.task', lite: 'models/pose_landmarker_lite.task' },
});

// 카메라 모드 화면 (16:9 고정). 폰 모드는 폰 화면에 맞춰 늘어남 (짧은 쪽 = 720)
export const SCREEN = Object.freeze({ W: 1280, H: 720 });

// 카메라 속 사람을 화면 어디에 놓을지 (위쪽은 문제 카드 자리라서 조금 줄여서 아래에 붙임)
export const PERSON_VIEW = Object.freeze({ scale: 0.84, bottom: 720 });

// 함께 하는 사람 수 (협동: 보이는 사람 손이 모두 글자를 잡을 수 있음)
export const MAX_PLAYERS = 4;

// 과목
export const SUBJECTS = Object.freeze({
  hangul: { label: '한글', short: '가나다', emoji: '🔤', color: '#ff6b6b' },
  number: { label: '숫자', short: '123', emoji: '🔢', color: '#4d96ff' },
  english: { label: '영어', short: 'ABC', emoji: '🅰️', color: '#3ecfb2' },
});

export const RULES = Object.freeze({
  QUESTIONS: 10,            // 한 판 = 10문제
  COUNTDOWN_SEC: 3,
  ASK_SEC: 0.9,             // 문제 카드가 나오고 글자 방울이 뜨기까지
  DONE_SEC: 2.4,            // 다 맞히고 칭찬하는 시간
  BUBBLE_R: 64,             // 📱 글자 방울 크기 (카메라는 몸 크기에 맞춤)
  HINT_AFTER_SEC: 9,        // 이만큼 못 찾으면 찾을 글자가 반짝 + 다시 읽어 줌
  HINT_AFTER_MISS: 2,       // 틀린 방울을 이만큼 건드려도 힌트
  REPEAT_SEC: 9,            // 이만큼마다 문제를 다시 읽어 줌 (아무것도 못 맞혔을 때)
  WRONG_COOLDOWN: 1.0,      // 같은 방울을 '틀렸어요'로 다시 세기까지 (손이 스쳐 지나가도 시끄럽지 않게)
  MAX_Q_SEC: 300,           // 한 문제가 이보다 오래 걸리면 그 판은 연습으로 (랭킹 서버도 같은 숫자로 확인: 3000 = 0.1초 단위)
  MIN_Q_SEC: 0.3,           //   〃 이보다 빠를 수는 없음 (3)
  ABSENT_PAUSE_MS: 2500,    // 카메라에 아무도 안 보이면 이 시간 뒤 잠깐 멈춤
  RETURN_MS: 800,           // 다시 보이고 이만큼 지나면 이어서
});

// 난이도 (시작 화면에서 고름)
//  decoys: 틀린 글자 방울 수 · guide: 빈칸에 글자 모양을 흐리게 보여 줌(따라 찾기) · similar: 비슷하게 생긴 글자를 섞음
//  speed: 방울 떠다니는 속도 배수 · size: 방울 크기 배수 · rate: 읽어 주는 빠르기
export const MODES = Object.freeze({
  normal: { label: '일반', emoji: '🧑', decoys: 4, guide: false, similar: true, speed: 1, size: 1, rate: 0.95 },
  kid: { label: '아기', emoji: '🍼', decoys: 2, guide: true, similar: false, speed: 0.6, size: 1.15, rate: 0.85 },
});

// 인식 화질: 사람 분리 입력 크기 + 자세 인식 입력 크기·모델 (와르르 캐치와 같음)
export const QUALITY = Object.freeze({
  best: { segW: 384, segH: 216, poseW: 640, poseH: 360, pose: 'full', label: '최고 (정확, 최신 폰)' },
  high: { segW: 384, segH: 216, poseW: 512, poseH: 288, pose: 'lite', label: '고화질' },
  normal: { segW: 288, segH: 162, poseW: 448, poseH: 252, pose: 'lite', label: '표준' },
  low: { segW: 224, segH: 126, poseW: 384, poseH: 216, pose: 'lite', label: '절전' },
});

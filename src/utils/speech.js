// Web Speech API wrapper (Italian). Always wrapped in try/catch.

let muted = false;
let lastSpoken = { text: '', at: 0 };

export function setMuted(v) {
  muted = !!v;
  if (muted) {
    try { window.speechSynthesis?.cancel(); } catch (e) { /* ignore */ }
  }
}

export function isMuted() {
  return muted;
}

export function speak(text, { dedupeMs = 8000 } = {}) {
  if (muted || !text) return;
  try {
    if (!('speechSynthesis' in window)) return;
    const now = Date.now();
    if (lastSpoken.text === text && now - lastSpoken.at < dedupeMs) return;
    lastSpoken = { text, at: now };
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'it-IT';
    u.rate = 1.0;
    u.pitch = 1.0;
    u.volume = 1.0;
    const voices = window.speechSynthesis.getVoices();
    const it = voices.find((v) => v.lang && v.lang.startsWith('it'));
    if (it) u.voice = it;
    window.speechSynthesis.speak(u);
  } catch (e) {
    console.warn('speech failed', e);
  }
}

export function primeVoices() {
  try {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.getVoices();
      // some browsers populate voices async
      window.speechSynthesis.onvoiceschanged = () => {
        window.speechSynthesis.getVoices();
      };
    }
  } catch (e) { /* ignore */ }
}

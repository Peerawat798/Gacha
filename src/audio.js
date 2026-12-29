let audioCtx = null;

function tone(freq, dur, type = 'square', vol = 0.055, slide = null, delay = 0, enabled = true) {
  if (!enabled) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  const now = audioCtx.currentTime + delay;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, slide), now + dur);
  g.gain.setValueAtTime(0.0001, now);
  g.gain.linearRampToValueAtTime(vol, now + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.connect(g);
  g.connect(audioCtx.destination);
  osc.start(now);
  osc.stop(now + dur + 0.03);
}

export function createSFX(isEnabled) {
  const ok = () => isEnabled();
  return {
    slash: () => tone(420, 0.08, 'sawtooth', 0.055, 140, 0, ok()),
    hit: crit => {
      tone(crit ? 260 : 155, 0.09, 'square', crit ? 0.085 : 0.055, 60, 0, ok());
      if (crit) tone(680, 0.11, 'triangle', 0.06, 980, 0.03, ok());
    },
    hurt: () => tone(150, 0.16, 'sawtooth', 0.08, 55, 0, ok()),
    pickup: () => tone(780, 0.07, 'sine', 0.05, 1180, 0, ok()),
    warp: () => {
      tone(300, 0.18, 'sine', 0.07, 920, 0, ok());
      tone(920, 0.2, 'triangle', 0.06, 1320, 0.1, ok());
    },
    heal: () => {
      tone(523, 0.09, 'triangle', 0.07, 659, 0, ok());
      tone(784, 0.14, 'triangle', 0.07, 1046, 0.08, ok());
    },
    henshin: () => {
      [330, 440, 554, 659, 880].forEach((n, i) => tone(n, 0.11, 'square', 0.06, n * 1.03, i * 0.06, ok()));
      tone(1175, 0.3, 'triangle', 0.07, 880, 0.34, ok());
    },
    gacha: ssr => {
      const seq = ssr ? [523, 659, 784, 1046, 1318] : [440, 554, 659];
      seq.forEach((n, i) => tone(n, 0.12, 'triangle', 0.08, n * 1.02, i * 0.07, ok()));
    },
    levelUp: () => [523, 659, 784, 1046].forEach((n, i) => tone(n, 0.12, 'square', 0.07, n, i * 0.075, ok()))
  };
}

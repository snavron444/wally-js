// ZX Spectrum-style square-wave beeper via Web Audio API.
// Frequency table extracted from the original TZX binary.

const SOUND_TABLE = [
  42,141,94,118,93,152,107,44,90,236,87,72,102,11,156,185,
  76,193,24,3,232,116,7,3,108,186,29,38,47,56,65,74,
  83,92,101,110,119,0,9,18,27,36,45,54,63,72,81,90,
  99,108,117,126,7,16,25,34,43,52,61,70,79,88,97,106,
  115,124,5,14,23,32,41,50,59,68,77,86,95,104,113,122,
  3,12,21,30,39,48,57,66,75,84,93,102,111,120,1,10,
  19,28,37,46,55,64,73,82,91,100,109,118,127,8,17,26,
  35,44,53,62,71,80,89,98,107,116,125,6,15,24,33,42,
];

export function playBeep(freqIndex, durationMs = 80) {
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  const osc  = audioCtx.createOscillator();
  const gain = audioCtx.createGain();

  osc.type = 'square';
  osc.frequency.value = 20 + SOUND_TABLE[freqIndex % SOUND_TABLE.length] * 8;

  gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + durationMs / 1000);

  osc.connect(gain);
  gain.connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + durationMs / 1000);
}

export default SOUND_TABLE;

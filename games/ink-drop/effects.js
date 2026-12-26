let audio;
export function toggleSound() {
  if (!audio) audio = new AudioContext();
  if (audio.state === 'running' && toggleSound.enabled) {
    toggleSound.enabled = false;
    audio.suspend();
  } else {
    toggleSound.enabled = true;
    audio.resume();
    effect('clear');
  }
  return toggleSound.enabled;
}
// Short synthesized impact and sweep effects, with no external recordings.
export function effect(type) {
  if (!toggleSound.enabled) return;
  const [from, to, duration, volume] = {
    drop: [145, 42, 0.095, 0.065],
    clear: [410, 1100, 0.18, 0.045],
    win: [240, 960, 0.48, 0.06],
    spin: [310, 185, 0.07, 0.035],
    attack: [860, 90, 0.24, 0.045],
  }[type];
  const t = audio.currentTime,
    osc = audio.createOscillator(),
    gain = audio.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(to, t + duration);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
  osc.connect(gain).connect(audio.destination);
  osc.start(t);
  osc.stop(t + duration);
}

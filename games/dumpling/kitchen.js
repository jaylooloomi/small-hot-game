// Short filtered noise envelopes model soft impacts and dry flour friction.
// No audio context or audio output until a deliberate button press.
export function kitchenAudio(button) {
  let context,
    noise,
    enabled = false;
  function burst(delay, duration, cutoff, gain, q = 1) {
    if (!enabled || context.state !== "running") return;
    const source = context.createBufferSource();
    const filter = context.createBiquadFilter();
    const volume = context.createGain();
    const start = context.currentTime + delay;
    source.buffer = noise;
    filter.type = "lowpass";
    filter.Q.value = q;
    filter.frequency.setValueAtTime(cutoff, start);
    filter.frequency.exponentialRampToValueAtTime(
      cutoff * 0.28,
      start + duration,
    );
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.linearRampToValueAtTime(gain, start + 0.006);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    source.connect(filter).connect(volume).connect(context.destination);
    source.start(start, Math.random() * 0.4, duration);
  }
  function play(stage) {
    if (stage === 0) {
      burst(0, 0.2, 480, 0.43, 3);
      burst(0.022, 0.13, 2300, 0.09);
    } else if (stage === 1) {
      for (let i = 0; i < 3; i++) burst(0.063 * i, 0.11, 2700 - i * 300, 0.075);
    } else if (stage === 2) {
      burst(0, 0.13, 910, 0.23, 3);
      burst(0.026, 0.11, 540, 0.16, 2);
    } else {
      burst(0, 0.22, 320, 0.44, 5);
      burst(0.04, 0.25, 1360, 0.08, 4);
    }
  }
  button.onclick = async () => {
    try {
      if (!context) {
        context = new AudioContext();
        noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
        const samples = noise.getChannelData(0);
        for (let i = 0; i < samples.length; i++)
          samples[i] = Math.random() * 2 - 1;
      }
      if (enabled) await context.suspend();
      else await context.resume();
      enabled = context.state === "running";
      button.setAttribute("aria-pressed", String(enabled));
      button.textContent = enabled ? "音效 開" : "音效 關";
      if (enabled) play(0);
    } catch {
      button.textContent = "無音效";
      button.disabled = true;
    }
  };
  return play;
}

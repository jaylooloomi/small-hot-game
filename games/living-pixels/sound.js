// Procedural environmental sound and foley. No media or network dependencies.
export function soundscape(ctx) {
  const master = ctx.createGain();
  master.gain.value = 0.48;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.ratio.value = 8;
  master.connect(limiter).connect(ctx.destination);
  const noise = ctx.createBuffer(1, ctx.sampleRate * 5, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  const random = () => 0.9 + Math.random() * 0.2;
  function filtered(freq, q) {
    const source = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter();
    source.buffer = noise;
    source.loop = true;
    filter.type = "bandpass";
    filter.frequency.value = freq;
    filter.Q.value = q;
    source.connect(filter);
    return { source, filter };
  }
  function layer(freq, q, pan, speed) {
    const { source, filter } = filtered(freq, q);
    const level = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    level.gain.value = 0;
    stereo.pan.value = pan;
    filter.connect(level).connect(stereo).connect(master);
    const tide = ctx.createOscillator(),
      drift = ctx.createGain();
    tide.frequency.value = speed;
    drift.gain.value = freq * 0.3;
    tide.connect(drift).connect(filter.frequency);
    tide.start();
    source.start(0, Math.random() * 4);
    return level.gain;
  }
  const waterL = layer(540, 0.75, -0.65, 0.17),
    waterR = layer(710, 0.8, 0.65, 0.21);
  const wind = layer(240, 1.8, 0, 0.084);
  let last = -1;
  function ambience(z, climate) {
    const t = ctx.currentTime;
    if (t - last < 0.12) return;
    last = t;
    const river = 0.024 + 0.086 * Math.exp(-Math.abs(z) * 0.4);
    waterL.setTargetAtTime(river, t, 0.25);
    waterR.setTargetAtTime(river, t, 0.25);
    wind.setTargetAtTime([0.096, 0.15, 0.067, 0.046][climate], t, 0.65);
  }
  function envelope(node, t, duration, volume, pan, attack) {
    const gain = ctx.createGain(),
      stereo = ctx.createStereoPanner();
    stereo.pan.value = pan;
    node.connect(gain).connect(stereo).connect(master);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(volume, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.00001, t + duration);
  }
  function burst(freq, duration, volume, delay = 0, pan = 0) {
    const { source, filter } = filtered(freq * random(), 1.3);
    const t = ctx.currentTime + delay;
    envelope(filter, t, duration, volume, pan, 0.008);
    source.start(t, Math.random() * 3);
    source.stop(t + duration);
  }
  function resonator(start, end, duration, volume, pan = 0) {
    const osc = ctx.createOscillator(),
      t = ctx.currentTime;
    osc.frequency.setValueAtTime(start, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + duration * 0.75);
    envelope(osc, t, duration, volume, pan, 0.004);
    osc.start(t);
    osc.stop(t + duration);
  }
  function cat() {
    // Bend a single voiced call through a changing vowel formant.
    const t = ctx.currentTime,
      osc = ctx.createOscillator(),
      filter = ctx.createBiquadFilter();
    osc.type = "sawtooth";
    osc.frequency.setValueCurveAtTime(
      [470, 695, 710, 676, 612, 493, 360],
      t,
      0.48,
    );
    filter.type = "bandpass";
    filter.Q.value = 2;
    filter.frequency.setValueCurveAtTime([850, 1940, 1610, 990, 620], t, 0.48);
    osc.connect(filter);
    envelope(filter, t, 0.68, 0.24, 0, 0.135);
    osc.start(t);
    osc.stop(t + 0.68);
  }
  function play(event, pan = 0) {
    switch (event) {
      case "wood":
        burst(1050, 0.095, 0.18, 0, pan);
        resonator(225 * random(), 98, 0.19, 0.13, pan);
        break;
      case "stone":
        burst(1590, 0.1, 0.26, 0, pan);
        burst(470, 0.14, 0.21, 0.019, pan);
        break;
      case "plant":
        burst(420, 0.22, 0.44);
        burst(4100, 0.42, 0.13, 0.1);
        break;
      case "remove":
        burst(2350, 0.32, 0.23);
        break;
      case "lamp":
        burst(3900, 0.095, 0.21);
        for (const ratio of [1, 2.37, 3.74])
          resonator(1120 * ratio, 1114 * ratio, 0.92 / ratio, 0.12 / ratio);
        break;
      case "found":
        cat();
        break;
      case "home":
        cat();
        burst(2900, 0.54, 0.19, 0.25);
        break;
      case "festival":
        for (let i = 0; i < 11; i++)
          burst(
            650 + Math.random() * 3100,
            0.72,
            0.13,
            i * 0.155,
            Math.sin(i * 2) * 0.8,
          );
        break;
    }
  }
  return { play, ambience };
}

export function bindAudio(button) {
  let ctx,
    mix,
    enabled = false;
  function label() {
    button.textContent = enabled ? "音效開" : "音效關";
    button.setAttribute("aria-pressed", String(enabled));
  }
  async function sync() {
    if (!ctx) return;
    if (enabled && !document.hidden) await ctx.resume();
    else await ctx.suspend();
  }
  function unavailable() {
    enabled = false;
    label();
    button.textContent = "音效不可用";
    button.disabled = true;
  }
  button.onclick = async () => {
    try {
      if (!ctx) {
        ctx = new AudioContext();
        mix = soundscape(ctx);
      }
      enabled = !enabled;
      label();
      await sync();
    } catch {
      unavailable();
    }
  };
  document.addEventListener("visibilitychange", () =>
    sync().catch(unavailable),
  );
  return {
    play(...args) {
      if (enabled && !document.hidden) mix.play(...args);
    },
    ambience(...args) {
      if (enabled && !document.hidden) mix.ambience(...args);
    },
  };
}

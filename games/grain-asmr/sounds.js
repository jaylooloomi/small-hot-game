// Resonance, decay and noise balance for each dry ingredient.
const profiles = [
  [4150, 0.005, 0.73],
  [1280, 0.017, 0.23],
  [2380, 0.009, 0.5],
  [1940, 0.011, 0.42],
  [1630, 0.013, 0.32],
  [3670, 0.006, 0.69],
  [1470, 0.014, 0.25],
  [1790, 0.012, 0.35],
];
export function makeSounds(ctx) {
  const output = ctx.createGain();
  output.gain.value = 0.55;
  output.connect(ctx.destination);
  const samples = profiles.map(([hz, decay, hiss]) => {
    const buffer = ctx.createBuffer(
      1,
      Math.ceil(ctx.sampleRate * decay * 7),
      ctx.sampleRate,
    );
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      const t = i / ctx.sampleRate,
        phase = 2 * Math.PI * hz * t;
      const body = 0.65 * Math.sin(phase) + 0.35 * Math.sin(phase * 1.63);
      data[i] =
        Math.exp(-t / decay) *
        ((1 - hiss) * body + hiss * (Math.random() * 2 - 1));
    }
    return buffer;
  });
  const next = profiles.map(() => 0);
  return {
    mute(on) {
      output.gain.setTargetAtTime(on ? 0 : 0.55, ctx.currentTime, 0.008);
    },
    contacts({ world, tips }, x) {
      const hits = new Map();
      for (const tip of tips) {
        const wood = tip.collider(0);
        world.contactPairsWith(wood, (grain) => {
          const body = grain.parent();
          if (!body?.isDynamic()) return;
          const k = body.userData;
          if (ctx.currentTime < next[k]) return;
          world.contactPair(wood, grain, (m) => {
            for (let j = 0; j < m.numContacts(); j++) {
              const speed = m.contactImpulse(j) / body.mass();
              if (speed > 0.085) hits.set(k, Math.max(hits.get(k) || 0, speed));
            }
          });
        });
      }
      for (const [k, speed] of hits) {
        next[k] = ctx.currentTime + 0.033;
        const source = ctx.createBufferSource(),
          gain = ctx.createGain(),
          pan = ctx.createStereoPanner();
        source.buffer = samples[k];
        source.playbackRate.value = 0.9 + Math.random() * 0.2;
        gain.gain.value = Math.min(0.52, 0.095 + 0.16 * Math.sqrt(speed));
        pan.pan.value = x * 0.15;
        source.connect(gain).connect(pan).connect(output);
        source.start();
      }
    },
  };
}

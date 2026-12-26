const { createSoundscape } = await import("../games/wild-magic/sound.js");
async function measure(event, id = 0, pan = 0, repeat = 1) {
  const ctx = new OfflineAudioContext(2, 64000, 48000);
  const sound = createSoundscape(ctx);
  sound.volume(0.72);
  for (let i = 0; i < repeat; i++) sound.effect(event, id, pan);
  const audio = await ctx.startRendering();
  const levels = [0, 1].map((i) => {
    const x = audio.getChannelData(i);
    let peak = 0,
      sum = 0;
    for (const v of x) {
      peak = Math.max(peak, Math.abs(v));
      sum += v * v;
    }
    return [peak, Math.sqrt(sum / x.length)];
  });
  return levels;
}
const result = {};
for (let i = 0; i < 6; i++) result["spell" + i] = await measure("spell", i);
for (const e of ["solved", "early", "bond", "miss"])
  result[e] = await measure(e);
result.left = await measure("fox", 0, -1);
result.right = await measure("fox", 0, 1);
result.stress = await measure("solved", 0, 0, 100);

for (const [key, channels] of Object.entries(result)) {
  for (const [i, [peak, rms]] of channels.entries()) {
    const silent = (key === "left" && i === 1) || (key === "right" && i === 0);
    if (!(peak < 1 && (silent ? rms < 1e-6 : rms > 0.0001)))
      throw new Error(key + " channel " + i + " peak " + peak + " RMS " + rms);
  }
}
console.table(
  Object.entries(result).map(([effect, [[left], [right]]]) => ({
    effect,
    left,
    right,
  })),
);

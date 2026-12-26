const urls = import.meta.glob('./audio/*.mp3', {
  eager: true,
  query: '?url',
  import: 'default',
});
// Only decode the chosen bed and ambience. Crossfade the seam off the UI thread.
export function soundscape(ctx) {
  let current = [],
    generation = 0;
  const master = ctx.createGain();
  master.connect(ctx.destination);
  async function layer(id, volume, token) {
    const res = await fetch(urls['./audio/' + id + '.mp3']);
    if (!res.ok) throw Error('Audio unavailable');
    const buffer = await ctx.decodeAudioData(await res.arrayBuffer());
    if (token !== generation) return;
    const n = Math.floor(ctx.sampleRate * 1.5);
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
      const samples = buffer.getChannelData(ch);
      for (let i = 0; i < n; i++) {
        const end = samples.length - n + i,
          a = ((i / n) * Math.PI) / 2;
        samples[end] = samples[end] * Math.cos(a) + samples[i] * Math.sin(a);
      }
    }
    const gain = ctx.createGain(),
      source = ctx.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = n / buffer.sampleRate;
    source.connect(gain).connect(master);
    gain.gain.value = 0;
    gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.22);
    source.start();
    current.push({ source, gain });
  }
  return {
    mute(muted) {
      master.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.025);
    },
    async select(id) {
      generation++;
      for (const { source, gain } of current) {
        gain.gain.setTargetAtTime(0, ctx.currentTime, 0.1);
        source.stop(ctx.currentTime + 0.6);
      }
      current = [];
      if (id === 'off') return;
      const tasks = [layer(5, id === '5' ? 0.28 : 0.12, generation)];
      if (id !== '5') tasks.push(layer(id, 0.28, generation));
      await Promise.all(tasks);
    },
  };
}

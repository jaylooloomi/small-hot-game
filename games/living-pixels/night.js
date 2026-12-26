export function makeRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

// Climate occupies the low two bits so a single number reproduces a night.
export function nextSeed(seed) {
  const random = makeRandom(seed);
  const climate = ((seed & 3) + 1 + Math.floor(random() * 3)) % 4;
  return Math.floor(random() * 1073741824) * 4 + climate;
}

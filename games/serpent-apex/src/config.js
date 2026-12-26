export const GRID = 21;
export const CELL = 1.45;
export const ARENA = GRID * CELL;

export const MODES = {
  classic: {
    label: '經典',
    subtitle: 'Solid perimeter · pure reflex',
    wrap: false,
    hazards: true,
    scoreMult: 1,
  },
  wrap: {
    label: '穿越',
    subtitle: 'Wrap-around topology · flow state',
    wrap: true,
    hazards: true,
    scoreMult: 0.9,
  },
  zen: {
    label: '禪境',
    subtitle: 'No hazards · endless drift',
    wrap: true,
    hazards: false,
    scoreMult: 0.75,
  },
};

export const DIFFICULTY = {
  chill: { label: '悠閒', baseStep: 0.165, minStep: 0.085, accel: 0.0011, hazardRate: 16 },
  standard: { label: '標準', baseStep: 0.132, minStep: 0.068, accel: 0.0016, hazardRate: 11 },
  apex: { label: '極限', baseStep: 0.105, minStep: 0.052, accel: 0.0021, hazardRate: 7 },
};

export const QUALITY = {
  ultra: { label: '極致', pixelRatio: 2, bloom: true, smaa: true, particles: 1400, dust: 900, shadows: true },
  high: { label: '高', pixelRatio: 1.5, bloom: true, smaa: false, particles: 850, dust: 500, shadows: false },
  medium: { label: '中', pixelRatio: 1, bloom: false, smaa: false, particles: 450, dust: 240, shadows: false },
  performance: { label: '流暢', pixelRatio: 0.75, bloom: false, smaa: false, particles: 200, dust: 100, shadows: false },
};

export const FOOD_TYPES = {
  energy: {
    color: 0x38f2ff,
    emissive: 0x1cd6ff,
    points: 10,
    grow: 1,
    radius: 0.42,
    lightIntensity: 14,
    label: 'ENERGY',
  },
  surge: {
    color: 0xffc857,
    emissive: 0xff9b24,
    points: 35,
    grow: 2,
    radius: 0.48,
    lightIntensity: 22,
    label: 'SURGE',
    duration: 9,
  },
  prism: {
    color: 0xff45b8,
    emissive: 0xff2aa0,
    points: 75,
    grow: 3,
    radius: 0.54,
    lightIntensity: 28,
    label: 'PRISM',
  },
  spin: {
    color: 0xa855ff,
    emissive: 0xc06bff,
    points: 45,
    grow: 1,
    radius: 0.5,
    lightIntensity: 24,
    label: 'SPIN',
    duration: 11,
  },
};

export const PALETTE = {
  void: 0x03060e,
  obsidian: 0x0a1220,
  steel: 0x1a2940,
  cyan: 0x3ef0ff,
  blue: 0x2f7bff,
  gold: 0xffc857,
  magenta: 0xff45b8,
  violet: 0xa855ff,
  white: 0xe8f8ff,
};

export const STORAGE_KEY = 'serpent-apex-v1';

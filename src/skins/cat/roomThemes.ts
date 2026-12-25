export type RoomStyle = 'studio' | 'girls';
export type TimeOfDay = 'day' | 'sunset' | 'night';

export interface RoomThemeState {
  room: RoomStyle;
  time: TimeOfDay;
}

export interface LightingPreset {
  bgHex: string;
  fogHex: string;
  fogDensity: number;
  exposure: number;
  envIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sunColor: string;
  sunIntensity: number;
  sunPos: [number, number, number];
  catRimColor: string;
  catRimIntensity: number;
  faceFillColor: string;
  faceFillIntensity: number;
  lampColor: string;
  lampIntensity: number;
  monitorGlowColor: string;
  monitorGlowIntensity: number;
  moonColor: string;
  moonIntensity: number;
  moonEmissiveIntensity: number;
  godRayColor: string;
  godRayOpacity: number;
  dustColor: string;
  dustOpacity: number;
  fairyEmissive: number;
  fairyLightIntensity: number;
  furSunTint: [number, number, number];
  furRimTint: [number, number, number];
}

export interface RoomPalette {
  wallColor: string;
  ceilingColor: string;
  floorColor: string;
  deskTint: string;
  deskLegColor: string;
  windowFrameColor: string;
  blindColor: string;
  shelfTint: string;
  chairTint: string;
  ownerShirtTint: string;
  frameColor: string;
  lampTint: string;
}

const STORAGE_ROOM_KEY = 'dlb_cat_room_style';
const STORAGE_TIME_KEY = 'dlb_cat_time_of_day';

export function loadSavedRoomTheme(): RoomThemeState {
  try {
    const r = localStorage.getItem(STORAGE_ROOM_KEY);
    const t = localStorage.getItem(STORAGE_TIME_KEY);
    const room: RoomStyle = r === 'girls' ? 'girls' : 'studio';
    const time: TimeOfDay = t === 'day' || t === 'night' ? t : 'sunset';
    return { room, time };
  } catch {
    return { room: 'studio', time: 'sunset' };
  }
}

export function saveRoomTheme(state: RoomThemeState): void {
  try {
    localStorage.setItem(STORAGE_ROOM_KEY, state.room);
    localStorage.setItem(STORAGE_TIME_KEY, state.time);
  } catch {
    // ignore storage errors
  }
}

export function getRoomPalette(room: RoomStyle): RoomPalette {
  if (room === 'girls') {
    return {
      wallColor: '#d9c0bc', // Warm dusty blush-cream plaster
      ceilingColor: '#eadbd6',
      floorColor: '#9c785c', // Warm honey-birch hardwood
      deskTint: '#d8b490', // Pale creamy oak desk (using real walnut normal/roughness grain!)
      deskLegColor: '#cbb098',
      windowFrameColor: '#efe6de', // Crisp cream wood window trim
      blindColor: '#e6d7c8', // Soft ivory-birch Venetian blinds
      shelfTint: '#efe4db', // Cream lacquer bookshelf
      chairTint: '#d4beb7', // Cozy warm oat-blush ergonomic chair
      ownerShirtTint: '#fff5f6', // Subtle warm harmony without tinting skin pink
      frameColor: '#c9a66b', // Brushed champagne-gold frame
      lampTint: '#e8b4a8', // Rose-gold architect lamp
    };
  }
  return {
    wallColor: '#1d3032', // Signature moody deep-teal studio plaster
    ceilingColor: '#1b2323',
    floorColor: '#281d15',
    deskTint: '#6c4223', // Deep roasted dark walnut
    deskLegColor: '#2b190f',
    windowFrameColor: '#332013',
    blindColor: '#7a4d2a',
    shelfTint: '#ffffff', // Preserve original deep-teal GLB material
    chairTint: '#ffffff', // Preserve original dark charcoal GLB material
    ownerShirtTint: '#ffffff', // Preserve original olive-green T-shirt GLB material
    frameColor: '#382417',
    lampTint: '#ffffff',
  };
}

export function getLightingPreset(room: RoomStyle, time: TimeOfDay): LightingPreset {
  const isGirls = room === 'girls';

  if (time === 'day') {
    return {
      bgHex: isGirls ? '#dfe8ee' : '#26393c',
      fogHex: isGirls ? '#dce3e6' : '#2f3d3e',
      fogDensity: isGirls ? 0.02 : 0.028,
      exposure: isGirls ? 0.88 : 1.06,
      envIntensity: isGirls ? 0.68 : 0.86,
      hemiSky: '#f2f9ff',
      hemiGround: isGirls ? '#8c7268' : '#354e52',
      hemiIntensity: isGirls ? 0.72 : 0.88,
      sunColor: '#fff9ef',
      sunIntensity: isGirls ? 2.35 : 3.55,
      sunPos: [-3.9, 3.3, 0.75], // Higher daytime sun angle streaming crisply through blinds!
      catRimColor: '#fff5e4',
      catRimIntensity: 0.35,
      faceFillColor: '#f5f8ff',
      faceFillIntensity: 0.22,
      lampColor: '#ffe0a8',
      lampIntensity: 0.3, // Softly dimmed during bright daytime
      monitorGlowColor: isGirls ? '#e8a8bc' : '#7ec2ff',
      monitorGlowIntensity: 0.35,
      moonColor: '#ffe2ad',
      moonIntensity: 0.22,
      moonEmissiveIntensity: 0.5,
      godRayColor: '#fff9eb',
      godRayOpacity: isGirls ? 0.042 : 0.052,
      dustColor: '#ffffff',
      dustOpacity: 0.32,
      fairyEmissive: 0.85,
      fairyLightIntensity: 0.12,
      furSunTint: [1.0, 0.96, 0.9],
      furRimTint: [1.0, 0.95, 0.85],
    };
  }

  if (time === 'night') {
    return {
      bgHex: '#090e1a',
      fogHex: '#0b101d',
      fogDensity: 0.058,
      exposure: isGirls ? 0.88 : 1.02,
      envIntensity: isGirls ? 0.16 : 0.22,
      hemiSky: '#3b5998',
      hemiGround: isGirls ? '#241720' : '#101822',
      hemiIntensity: isGirls ? 0.18 : 0.28,
      sunColor: '#6c98e8', // Cool silver-blue moonlight streaming through blinds!
      sunIntensity: isGirls ? 0.62 : 0.88,
      sunPos: [-4.0, 2.7, 0.4],
      catRimColor: '#8eb8f5',
      catRimIntensity: 0.4,
      faceFillColor: '#ffd2a1',
      faceFillIntensity: 0.24,
      lampColor: '#ffaa44',
      lampIntensity: isGirls ? 1.8 : 2.75, // Rich cozy warm tungsten architect lamp pool!
      monitorGlowColor: isGirls ? '#e89ab6' : '#5aa6ff',
      monitorGlowIntensity: isGirls ? 0.85 : 1.35,
      moonColor: '#ffb24d',
      moonIntensity: isGirls ? 1.25 : 2.0,
      moonEmissiveIntensity: 3.4,
      godRayColor: '#8ab4f8',
      godRayOpacity: 0.04,
      dustColor: '#ffdcb0',
      dustOpacity: 0.42,
      fairyEmissive: 3.4,
      fairyLightIntensity: isGirls ? 1.05 : 0,
      furSunTint: [0.82, 0.86, 1.0],
      furRimTint: [0.65, 0.82, 1.0],
    };
  }

  // Default: Golden-hour Sunset (matches our approved Taipei 101 baseline!)
  return {
    bgHex: isGirls ? '#2e2226' : '#131e20',
    fogHex: isGirls ? '#2a1f21' : '#1c1a18',
    fogDensity: isGirls ? 0.038 : 0.048,
    exposure: isGirls ? 0.9 : 1.02,
    envIntensity: isGirls ? 0.48 : 0.62,
    hemiSky: '#ffc68a',
    hemiGround: isGirls ? '#4a3538' : '#162426',
    hemiIntensity: isGirls ? 0.44 : 0.42,
    sunColor: '#ff9538',
    sunIntensity: isGirls ? 2.55 : 3.4,
    sunPos: [-4.1, 2.2, 0.45],
    catRimColor: '#ff9f4a',
    catRimIntensity: 0.42,
    faceFillColor: '#ffd8ad',
    faceFillIntensity: 0.2,
    lampColor: '#ffb654',
    lampIntensity: isGirls ? 1.2 : 1.45,
    monitorGlowColor: isGirls ? '#e8a2b8' : '#6eb0e8',
    monitorGlowIntensity: isGirls ? 0.55 : 0.75,
    moonColor: '#ffb85c',
    moonIntensity: isGirls ? 0.9 : 1.15,
    moonEmissiveIntensity: 2.5,
    godRayColor: '#ffbe73',
    godRayOpacity: 0.056,
    dustColor: '#ffe4b5',
    dustOpacity: 0.45,
    fairyEmissive: 2.4,
    fairyLightIntensity: isGirls ? 0.72 : 0,
    furSunTint: [1.0, 0.8, 0.56],
    furRimTint: [1.0, 0.74, 0.4],
  };
}

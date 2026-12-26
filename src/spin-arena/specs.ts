export type TopId = 'ember' | 'wok' | 'lotus' | 'heart';
export type SpecialId = 'rush' | 'quake' | 'siphon' | 'riposte';

export interface TopSpec {
  id: TopId;
  special: SpecialId;
  mass: number;
  /** Contact radius in arena units (arena radius is 5). */
  radius: number;
  /** How much spin the rim converts into a shove on contact. */
  blade: number;
  attack: number;
  defense: number;
  /** Durability before the top shatters. */
  armor: number;
  /** Spin fraction lost per second when left alone. */
  decay: number;
  /** Below this spin fraction the axis can no longer right itself. */
  critical: number;
  steer: number;
  drag: number;
  /** Tip traction: curls the path sideways, stronger on broad tips. */
  swirl: number;
  dash: number;
  /** 1–5 values for the selection screen, kept next to the numbers they summarise. */
  card: { power: number; weight: number; stamina: number; speed: number };
}

export const TOP_IDS: readonly TopId[] = ['ember', 'wok', 'lotus', 'heart'];

export const TOPS: Record<TopId, TopSpec> = {
  ember: {
    id: 'ember', special: 'rush', mass: 1.0, radius: 0.72, blade: 3.4, attack: 1.33, defense: 0.96,
    armor: 100, decay: 0.0118, critical: 0.2, steer: 10.5, drag: 0.75, swirl: 1.5, dash: 7.4,
    card: { power: 5, weight: 2, stamina: 2, speed: 5 },
  },
  wok: {
    id: 'wok', special: 'quake', mass: 1.75, radius: 0.82, blade: 1.7, attack: 0.95, defense: 1.38,
    armor: 135, decay: 0.0119, critical: 0.19, steer: 6.6, drag: 1.0, swirl: 0.5, dash: 5.4,
    card: { power: 3, weight: 5, stamina: 3, speed: 2 },
  },
  lotus: {
    id: 'lotus', special: 'siphon', mass: 0.95, radius: 0.76, blade: 1.3, attack: 0.92, defense: 1.12,
    armor: 112, decay: 0.0092, critical: 0.16, steer: 8.4, drag: 1.05, swirl: 0.3, dash: 6.4,
    card: { power: 2, weight: 1, stamina: 5, speed: 3 },
  },
  heart: {
    id: 'heart', special: 'riposte', mass: 1.2, radius: 0.74, blade: 2.2, attack: 1.12, defense: 1.14,
    armor: 120, decay: 0.0101, critical: 0.18, steer: 8.6, drag: 0.9, swirl: 0.8, dash: 6.4,
    card: { power: 3, weight: 3, stamina: 4, speed: 3 },
  },
};

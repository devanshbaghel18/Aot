export type LoadoutId = 'scout' | 'captain' | 'spear';

export interface LoadoutSpec {
  id: LoadoutId;
  name: string;
  tagline: string;
  maxHealth: number;
  maxGas: number;
  spareBlades: number;
  thunderSpears: number;
  critMultiplier: number;
  speedDamageScale: number;
  slashCooldown: number;
  reelBonus: number;
  spearDamageMult: number;
  accent: string;
}

export const LOADOUTS: Record<LoadoutId, LoadoutSpec> = {
  scout: {
    id: 'scout',
    name: 'Scout Classic',
    tagline: 'Balanced gear · 2 Thunder Spears',
    maxHealth: 100,
    maxGas: 100,
    spareBlades: 4,
    thunderSpears: 2,
    critMultiplier: 1.45,
    speedDamageScale: 11.5,
    slashCooldown: 0.38,
    reelBonus: 1.0,
    spearDamageMult: 1.0,
    accent: '#6CC9D8',
  },
  captain: {
    id: 'captain',
    name: 'Captain Spin',
    tagline: 'Fast spin · Huge CRITs · Lower HP',
    maxHealth: 80,
    maxGas: 115,
    spareBlades: 4,
    thunderSpears: 1,
    critMultiplier: 1.95,
    speedDamageScale: 15.0,
    slashCooldown: 0.25,
    reelBonus: 1.18,
    spearDamageMult: 1.0,
    accent: '#FFE08A',
  },
  spear: {
    id: 'spear',
    name: 'Spear Corps',
    tagline: '4 Thunder Spears · Heavy blasts',
    maxHealth: 115,
    maxGas: 95,
    spareBlades: 2,
    thunderSpears: 4,
    critMultiplier: 1.35,
    speedDamageScale: 10.0,
    slashCooldown: 0.42,
    reelBonus: 0.94,
    spearDamageMult: 1.35,
    accent: '#FF9F38',
  },
};

export const LOADOUT_LIST: LoadoutSpec[] = [
  LOADOUTS.scout,
  LOADOUTS.captain,
  LOADOUTS.spear,
];

export type RankGrade = 'SS' | 'S' | 'A' | 'B' | 'C' | 'D';

export function computeRankGrade(params: {
  kills: number;
  score: number;
  maxCombo: number;
  damageTaken: number;
  critCount: number;
}): RankGrade {
  const { kills, score, maxCombo, damageTaken, critCount } = params;
  const pts =
    score * 0.1 +
    kills * 120 +
    maxCombo * 180 +
    critCount * 160 -
    damageTaken * 6;
  if (pts >= 2600 && damageTaken === 0) return 'SS';
  if (pts >= 1900) return 'S';
  if (pts >= 1300) return 'A';
  if (pts >= 800) return 'B';
  if (pts >= 400) return 'C';
  return 'D';
}

const BEST_RECORD_KEY = 'aot_wall_city_best_v1';

export interface BestRecord {
  highScore: number;
  bestRank: RankGrade;
  maxCombo: number;
}

export function loadBestRecord(): BestRecord {
  try {
    const raw = localStorage.getItem(BEST_RECORD_KEY);
    if (!raw) return { highScore: 0, bestRank: 'D', maxCombo: 0 };
    return JSON.parse(raw) as BestRecord;
  } catch {
    return { highScore: 0, bestRank: 'D', maxCombo: 0 };
  }
}

const RANK_ORDER: RankGrade[] = ['D', 'C', 'B', 'A', 'S', 'SS'];

export function saveBestRecord(score: number, rank: RankGrade, combo: number): BestRecord {
  const cur = loadBestRecord();
  const next: BestRecord = {
    highScore: Math.max(cur.highScore, score),
    bestRank:
      RANK_ORDER.indexOf(rank) > RANK_ORDER.indexOf(cur.bestRank) ? rank : cur.bestRank,
    maxCombo: Math.max(cur.maxCombo, combo),
  };
  try {
    localStorage.setItem(BEST_RECORD_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

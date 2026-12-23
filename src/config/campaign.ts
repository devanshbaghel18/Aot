import type { LightingMood } from '../state/gameStore';
import type { TitanClass } from '../systems/titans/titanTypes';

export interface CampaignSpawnSpec {
  kind: TitanClass;
  x: number;
  z: number;
}

export interface CampaignChapter {
  index: number; // 0..3
  roman: 'I' | 'II' | 'III' | 'IV';
  title: string;
  location: string;
  mood: LightingMood;
  spawnPos: [number, number, number];
  spawnYaw: number;
  briefing: string;
  objective: string;
  startRage: number;
  bonusSpears: number;
  enemies: CampaignSpawnSpec[];
}

export const CAMPAIGN_CHAPTERS: CampaignChapter[] = [
  {
    index: 0,
    roman: 'I',
    title: 'Fall of Shiganshina',
    location: 'South Outer Gate · Year 845',
    mood: 'day',
    spawnPos: [-20, 2.4, -76],
    spawnYaw: Math.PI,
    briefing:
      'The outer gate has fallen. Hold the central canal avenue while civilians evacuate north, and break the Armored Titan advancing through the breach.',
    objective: 'Eliminate the breaching vanguard & Armored Titan',
    startRage: 0,
    bonusSpears: 0,
    enemies: [
      { kind: 'standard', x: -16, z: 75 },
      { kind: 'standard', x: 18, z: 112 },
      { kind: 'small', x: -24, z: 145 },
      { kind: 'small', x: 26, z: 175 },
      { kind: 'abnormal', x: 0, z: 205 },
      { kind: 'armored', x: 0, z: 255 },
    ],
  },
  {
    index: 1,
    roman: 'II',
    title: 'Battle of Trost',
    location: 'Inner Canal District · Year 850',
    mood: 'sunset',
    spawnPos: [-28, 2.4, -84],
    spawnYaw: Math.PI,
    briefing:
      'Reclaim the inner district under burning skies. Your Titan shifting power has awakened — press [T] when ready to shatter the flanking shifters.',
    objective: 'Defeat the Jaw, Cart & Titan assault wave',
    startRage: 100,
    bonusSpears: 1,
    enemies: [
      { kind: 'jaw', x: -18, z: 88 },
      { kind: 'cart', x: 28, z: 98 },
      { kind: 'standard', x: -42, z: 148 },
      { kind: 'abnormal', x: 40, z: 158 },
      { kind: 'crawler', x: 0, z: 185 },
      { kind: 'standard', x: 14, z: 225 },
    ],
  },
  {
    index: 2,
    roman: 'III',
    title: 'Giant Tree Forest',
    location: '57th Exterior Expedition',
    mood: 'day',
    spawnPos: [-10, 2.4, 415],
    spawnYaw: Math.PI,
    briefing:
      'Deep beyond Wall Maria beneath 80-meter trunks, the Female Titan hunts the formation while the Beast Titan watches from the clearing. Use the canopy for high-speed slingshots.',
    objective: 'Defeat the Female & Beast Titans in the Forest',
    startRage: 50,
    bonusSpears: 2,
    enemies: [
      { kind: 'female', x: -28, z: 505 },
      { kind: 'beast', x: 32, z: 560 },
      { kind: 'abnormal', x: -56, z: 530 },
      { kind: 'abnormal', x: 54, z: 495 },
      { kind: 'standard', x: 0, z: 610 },
      { kind: 'small', x: -34, z: 465 },
    ],
  },
  {
    index: 3,
    roman: 'IV',
    title: 'Return to Shiganshina',
    location: 'Wall Maria Reclamation · Final Stand',
    mood: 'night',
    spawnPos: [-18, 2.4, 118],
    spawnYaw: Math.PI,
    briefing:
      'The decisive battle for humanity begins. Armed with extra Thunder Spears and your Attack Titan form, topple the Colossal, War Hammer, Armored, and Jaw Titans to reclaim Wall Maria.',
    objective: 'Topple every Shifter Boss to reclaim Wall Maria',
    startRage: 100,
    bonusSpears: 2,
    enemies: [
      { kind: 'colossal', x: 0, z: 300 },
      { kind: 'armored', x: -48, z: 230 },
      { kind: 'warhammer', x: 52, z: 215 },
      { kind: 'jaw', x: -16, z: 175 },
    ],
  },
];

const STORAGE_KEY = 'aot_wall_city_campaign_v1';

export function loadUnlockedChapter(): number {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return 0;
    const n = parseInt(raw, 10);
    return Number.isFinite(n) ? Math.max(0, Math.min(CAMPAIGN_CHAPTERS.length - 1, n)) : 0;
  } catch {
    return 0;
  }
}

export function saveUnlockedChapter(idx: number): number {
  const clamped = Math.max(0, Math.min(CAMPAIGN_CHAPTERS.length - 1, idx));
  const best = Math.max(loadUnlockedChapter(), clamped);
  try {
    localStorage.setItem(STORAGE_KEY, String(best));
  } catch {
    // ignore
  }
  return best;
}

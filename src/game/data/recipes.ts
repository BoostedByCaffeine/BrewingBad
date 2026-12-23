import type { RecipeId } from '../types';

export interface RecipeSpec {
  id: RecipeId | 'hamlindigo_pourover' | 'lydia_drip';
  name: string;
  part: number;
  unlockStage: number;
  basePayout: number;
  hook: string;
  requiresMilk: boolean;
  requiresReagent: 'none' | 'chili_p' | 'blue_syrup' | 'ricin_amon';
  recommendedDrops: number;
  forbidsChiliP: boolean;
  doubleShot: boolean;
  steps: { label: string; iconId: string }[];
  accentColor: string;
}

export const RECIPES: RecipeSpec[] = [
  {
    id: 'chili_p_drip',
    name: 'Chili-P Street Drip',
    part: 1,
    unlockStage: 1,
    basePayout: 14,
    hook: 'Stage 1 street classic. Halts withdrawal shaking. Never serve to Tuco.',
    requiresMilk: false,
    requiresReagent: 'chili_p',
    recommendedDrops: 1,
    forbidsChiliP: false,
    doubleShot: false,
    steps: [
      { label: 'Grind Bulk Roast', iconId: 'ico-coffee-bean' },
      { label: 'Boil at 94C', iconId: 'ico-flame' },
      { label: 'Add Chili-P (1x)', iconId: 'ico-chili-p' },
      { label: 'Serve Window', iconId: 'ico-cup' },
    ],
    accentColor: '#EF4444',
  },
  {
    id: 'plain_drip',
    name: 'Desert Clean Latte',
    part: 1,
    unlockStage: 1,
    basePayout: 16,
    hook: 'Clean zero-reagent milk brew. Great for Pixelilo Cozy Aura bonus.',
    requiresMilk: true,
    requiresReagent: 'none',
    recommendedDrops: 0,
    forbidsChiliP: true,
    doubleShot: false,
    steps: [
      { label: 'Grind Clean Roast', iconId: 'ico-coffee-bean' },
      { label: 'Boil at 94C', iconId: 'ico-flame' },
      { label: 'Steam Milk', iconId: 'ico-milk' },
      { label: 'Serve Window', iconId: 'ico-cup' },
    ],
    accentColor: '#10B981',
  },
  {
    id: 'tuco_slammer',
    name: "Tuco's Junkyard Slammer",
    part: 1,
    unlockStage: 2,
    basePayout: 26,
    hook: 'Cartel Reserve double-shot + Blue Crysta-Syrup. Zero milk, zero Chili-P.',
    requiresMilk: false,
    requiresReagent: 'blue_syrup',
    recommendedDrops: 2,
    forbidsChiliP: true,
    doubleShot: true,
    steps: [
      { label: 'Cartel Reserve', iconId: 'ico-coffee-bean' },
      { label: 'Boil 94C (Distilled)', iconId: 'ico-flame' },
      { label: 'Blue Syrup (2 drops)', iconId: 'ico-blue-crystal' },
      { label: 'Serve Tuco (>=75%)', iconId: 'ico-bolt' },
    ],
    accentColor: '#F59E0B',
  },
  {
    id: 'blue_crema_latte',
    name: '99.1% Blue Crema Latte',
    part: 1,
    unlockStage: 2,
    basePayout: 28,
    hook: 'Flagship signature. Top bean + Distilled H2O + Milk + 2 Blue drops = up to 4.31x payout.',
    requiresMilk: true,
    requiresReagent: 'blue_syrup',
    recommendedDrops: 2,
    forbidsChiliP: true,
    doubleShot: false,
    steps: [
      { label: 'Top Roast Bean', iconId: 'ico-coffee-bean' },
      { label: 'Distilled 94C Boil', iconId: 'ico-flame' },
      { label: 'Steamed Milk', iconId: 'ico-milk' },
      { label: 'Blue Syrup (2 drops)', iconId: 'ico-blue-crystal' },
    ],
    accentColor: '#00E5FF',
  },
  {
    id: 'jolz_double',
    name: "Jolz's Artisanal Double",
    part: 1,
    unlockStage: 2,
    basePayout: 24,
    hook: 'Ordered by Jolz & Duminiki. Serving >=95.0% Purity unlocks Lilo 3D.',
    requiresMilk: true,
    requiresReagent: 'none',
    recommendedDrops: 0,
    forbidsChiliP: true,
    doubleShot: true,
    steps: [
      { label: 'Cartel/Madrigal', iconId: 'ico-coffee-bean' },
      { label: 'Distilled 94C Boil', iconId: 'ico-flame' },
      { label: 'Steamed Milk', iconId: 'ico-milk' },
      { label: 'No Chili-P', iconId: 'ico-sparkle' },
    ],
    accentColor: '#38BDF8',
  },
  // Part 2 Stage 3 Signature
  {
    id: 'tio_cortado',
    name: "Tio's Triple-Ding Cortado",
    part: 2,
    unlockStage: 3,
    basePayout: 32,
    hook: 'Brews 50% faster during Tio Bell Rush; freezes withdrawal 20s and satisfies Jane.',
    requiresMilk: true,
    requiresReagent: 'ricin_amon',
    recommendedDrops: 1,
    forbidsChiliP: true,
    doubleShot: true,
    steps: [
      { label: 'Cartel Reserve', iconId: 'ico-coffee-bean' },
      { label: 'Boil 94C', iconId: 'ico-flame' },
      { label: 'Half-and-Half', iconId: 'ico-milk' },
      { label: 'Ricin-amon Dust', iconId: 'ico-sparkle' },
    ],
    accentColor: '#FF8F00',
  },
  {
    id: 'hamlindigo_pourover',
    name: 'Hamlindigo Blue Pour-Over',
    part: 3,
    unlockStage: 5,
    basePayout: 38,
    hook: 'Coming in Part 3 (v1.4). Stage 5 Courthouse specialty.',
    requiresMilk: false,
    requiresReagent: 'blue_syrup',
    recommendedDrops: 2,
    forbidsChiliP: true,
    doubleShot: false,
    steps: [
      { label: 'Madrigal Bean', iconId: 'ico-coffee-bean' },
      { label: 'Distilled 94C', iconId: 'ico-flame' },
      { label: 'Blue Syrup (2x)', iconId: 'ico-blue-crystal' },
    ],
    accentColor: '#60A5FA',
  },
];

export function getRecipeById(id: string): RecipeSpec {
  return RECIPES.find((r) => r.id === id) ?? RECIPES[0];
}

import type { CompanionId, StereoStationId } from '../types';

export interface UpgradeSpec {
  id: string;
  name: string;
  category: 'gear' | 'companion';
  cost: number;
  iconId: string;
  part: number;
  unlockStage: number;
  companionId?: CompanionId;
  grantsInventoryKey?: string;
  grantsInventoryQty?: number;
  description: string;
  effectLabel: string;
}

export const UPGRADES: UpgradeSpec[] = [
  {
    id: 'distilled_h2o',
    name: 'Distilled Lab H2O Carboy',
    category: 'gear',
    cost: 120,
    iconId: 'ico-flask',
    part: 1,
    unlockStage: 1,
    grantsInventoryKey: 'distilled_h2o',
    grantsInventoryQty: 20,
    description: 'Replaces mineral-heavy RV tank water with clean 5-gallon lab distillate.',
    effectLabel: '+15% Purity ceiling & zero scale',
  },
  {
    id: 'crustless_sandwich',
    name: "Krazy-8's Crustless Sandwiches",
    category: 'gear',
    cost: 150,
    iconId: 'ico-cookie',
    part: 1,
    unlockStage: 1,
    grantsInventoryKey: 'crustless_sandwich',
    grantsInventoryQty: 10,
    description: 'Unlocks clean diagonal white-bread sandwiches on the Edibles tray.',
    effectLabel: '+$8 side bonus per paired cup',
  },
  {
    id: 'cartel_reserve',
    name: 'Cartel Dark Reserve Supply',
    category: 'gear',
    cost: 140,
    iconId: 'ico-coffee-bean',
    part: 1,
    unlockStage: 1,
    grantsInventoryKey: 'cartel_reserve',
    grantsInventoryQty: 16,
    description: 'Smuggled high-altitude beans prized across the Junkyard.',
    effectLabel: 'Base 62% Purity (Tuco favorite)',
  },
  {
    id: 'blue_syrup',
    name: 'Blue Crysta-Syrup Formula',
    category: 'gear',
    cost: 180,
    iconId: 'ico-blue-crystal',
    part: 1,
    unlockStage: 1,
    grantsInventoryKey: 'blue_syrup',
    grantsInventoryQty: 14,
    description: 'Signature cyan crystalline reagent. Exact 2 drops unlocks 99.1% Blue Crema.',
    effectLabel: '+10% Purity & 4.31x ceiling',
  },
  {
    id: 'madrigal_origin',
    name: 'Madrigal Pure-Origin Lot',
    category: 'gear',
    cost: 340,
    iconId: 'ico-sparkle',
    part: 1,
    unlockStage: 2,
    grantsInventoryKey: 'madrigal_origin',
    grantsInventoryQty: 12,
    description: 'Single-origin lab-sorted micro-lot beans required for true 99.1% perfection.',
    effectLabel: 'Base 75% Purity (99.1% capable)',
  },
  {
    id: 'ricin_amon',
    name: 'Ricin-amon Dust Vial',
    category: 'gear',
    cost: 260,
    iconId: 'ico-sparkle',
    part: 2,
    unlockStage: 3,
    grantsInventoryKey: 'ricin_amon',
    grantsInventoryQty: 10,
    description: 'Amber South Valley spice catalyst. Freezes customer withdrawal timer for 20s; key to Tio Cortado.',
    effectLabel: '20s Withdrawal Freeze · +1.5 DEA Heat',
  },
  {
    id: 'companion_tortoise',
    name: 'Cartel Tortoise',
    category: 'companion',
    cost: 160,
    iconId: 'ico-paw',
    part: 1,
    unlockStage: 1,
    companionId: 'cartel_tortoise',
    description: 'Stoic desert tortoise perched beside the dashboard stereo.',
    effectLabel: '-15% customer withdrawal decay',
  },
  {
    id: 'companion_cat',
    name: 'Junkyard Stray Cat',
    category: 'companion',
    cost: 210,
    iconId: 'ico-paw',
    part: 1,
    unlockStage: 2,
    companionId: 'junkyard_cat',
    description: 'Alert tabby watching the salvage fence line from the cab dash.',
    effectLabel: '-15% DEA Heat & +5s warning',
  },
  {
    id: 'companion_coyote',
    name: 'Desert Coyote Pup',
    category: 'companion',
    cost: 260,
    iconId: 'ico-paw',
    part: 1,
    unlockStage: 2,
    companionId: 'coyote_pup',
    description: 'Scrappy desert pup howling whenever you chain high-purity streaks.',
    effectLabel: '+20% tips on 5+ cup streaks',
  },
];

export interface StereoStationSpec {
  id: StereoStationId;
  name: string;
  bpm: number;
  genre: string;
  accentColor: string;
}

export const STEREO_STATIONS: StereoStationSpec[] = [
  {
    id: 'desert_mariachi',
    name: 'Desert Mariachi',
    bpm: 116,
    genre: 'Stages 1-3',
    accentColor: '#F59E0B',
  },
  {
    id: 'dark_synthwave',
    name: 'Dark Synthwave',
    bpm: 104,
    genre: 'Lab Focus',
    accentColor: '#00E5FF',
  },
  {
    id: 'dusty_slide',
    name: 'Dusty Slide Guitar',
    bpm: 84,
    genre: 'Twilight Drift',
    accentColor: '#10B981',
  },
];

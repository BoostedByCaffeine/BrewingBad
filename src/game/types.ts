export type GamePhase = 'title' | 'playing' | 'paused' | 'manifest' | 'victory' | 'credits';

export type GraphicsPreset = 'MEDIUM' | 'HIGH' | 'ULTRA';

export type StationId = 'grinder' | 'bunsen' | 'milk' | 'pipette' | 'edibles' | 'window';

export type BeanId = 'bulk_roast' | 'cartel_reserve' | 'madrigal_origin';
export type WaterId = 'rv_water' | 'distilled_h2o';
export type MilkId = 'none' | 'whole_milk' | 'half_and_half' | 'soy_milk';
export type ReagentId = 'none' | 'chili_p' | 'blue_syrup';
export type EdibleId = 'chili_brownie' | 'crustless_sandwich';
export type CompanionId = 'cartel_tortoise' | 'junkyard_cat' | 'coyote_pup' | 'pixelilo' | 'lilo_3d';
export type StereoStationId = 'desert_mariachi' | 'dark_synthwave' | 'dusty_slide';

export type RecipeId =
  | 'chili_p_drip'
  | 'blue_crema_latte'
  | 'jolz_double'
  | 'tuco_slammer'
  | 'plain_drip';

export type CustomerArchetype =
  | 'generic'
  | 'tuco'
  | 'jolz_duminiki'
  | 'secret_base'
  | 'secret_polocap'
  | 'secret_skater'
  | 'secret_hiker';

export type StreetRunnerId = 'batcher' | 'skinny_latte';

export interface CupDraft {
  bean: BeanId | null;
  doubleShot: boolean;
  water: WaterId | null;
  brewed: boolean;
  brewTempC: number;
  burntSludge: boolean;
  milk: MilkId;
  reagent: ReagentId;
  reagentDrops: number;
  edible: EdibleId | null;
}

export interface CupEvaluation {
  purity: number;
  payoutMultiplier: number;
  basePayout: number;
  tipBonus: number;
  totalPayout: number;
  turfDelta: number;
  heatDelta: number;
  isBlueCrema: boolean;
  isPerfect99: boolean;
  isBurntSludge: boolean;
  tucoRage: boolean;
  tucoPass: boolean;
  matchedOrder: boolean;
  gradeLabel: string;
}

export interface PantryInventory {
  bulk_roast: number;
  cartel_reserve: number;
  madrigal_origin: number;
  rv_water: number;
  distilled_h2o: number;
  whole_milk: number;
  half_and_half: number;
  soy_milk: number;
  chili_p: number;
  blue_syrup: number;
  chili_brownie: number;
  crustless_sandwich: number;
}

export interface SaveDataV1 {
  saveVersion: number;
  cash: number;
  currentStage: number;
  highestUnlockedStage: number;
  freeplayMode: boolean;
  part1Completed: boolean;
  shiftNumber: number;
  turfByStage: Record<number, number>;
  inventory: PantryInventory;
  unlockedItems: string[];
  companions: CompanionId[];
  activeStereoStation: StereoStationId;
  tutorialCompleted: boolean;
  stats: {
    totalCupsBrewed: number;
    highestPurity: number;
    totalCashEarned: number;
    bestStreak: number;
    tucoTestsPassed: number;
    secretNpcsServed: number;
  };
  settings: {
    graphicsPreset: GraphicsPreset;
    masterVolume: number;
    bgmVolume: number;
    sfxVolume: number;
    muted: boolean;
    bloomEnabled: boolean;
    vignetteEnabled: boolean;
    walterOutfit: 'hazmat' | 'olive';
    jesseAutoPrep: boolean;
  };
  // Pre-reserved forward-compatible keys for Parts 2-4 (v2 -> v4)
  deaHeat: number;
  hasCarWash: boolean;
  hasHuell: boolean;
  hasEspressoTurret: boolean;
  usedDevTools: boolean;
  shiftsSinceJolz: number;
}

export interface ActiveCustomerSnapshot {
  id: string;
  name: string;
  archetype: CustomerArchetype;
  recipeId: RecipeId;
  recipeName: string;
  requiredMinPurity: number;
  forbidsChiliP: boolean;
  wantsEdible: EdibleId | null;
  patience: number; // 0..100
  maxPatience: number;
  isBoss: boolean;
  isRare: boolean;
  status: 'walking_in' | 'waiting' | 'served' | 'angry';
  stepIcons: string[];
}

export interface StreetRunnerSnapshot {
  active: boolean;
  runnerId: StreetRunnerId | null;
  name: string;
  thermosesNeeded: number;
  thermosesFilled: number;
  timeRemaining: number;
  turfReward: number;
}

export interface DialogueMessage {
  id: string;
  mode: 'A' | 'B';
  speaker: string;
  role: string;
  portraitId: string;
  accentColor: string;
  text: string;
  actionLabel?: string;
  skipLabel?: string;
  durationSec?: number;
}

export interface ShiftSummary {
  shiftNumber: number;
  stageId: number;
  stageName: string;
  cupsServed: number;
  walkouts: number;
  averagePurity: number;
  peakPurity: number;
  cashEarned: number;
  tipBonusEarned: number;
  turfBefore: number;
  turfAfter: number;
  rivalPushback: number;
  stageConquered: boolean;
  part1Victory: boolean;
}

export interface FloatingTagEvent {
  id: number;
  text: string;
  subtext?: string;
  color: string;
  x: number;
  y: number;
}

export interface ProjectedBubble {
  id: string;
  kind: 'customer' | 'runner' | 'sprout' | 'rival' | 'empty';
  x: number;
  y: number;
  visible: boolean;
  title: string;
  subtitle?: string;
  patience?: number;
  accent?: string;
  icons?: string[];
  badge?: string;
}

export interface GameSnapshot {
  phase: GamePhase;
  stageId: number;
  stageName: string;
  rivalName: string;
  cash: number;
  turfPercent: number;
  shiftNumber: number;
  shiftCupsServed: number;
  shiftCupQuota: number;
  shiftTimeLeft: number;
  streak: number;
  hypeFrenzyRemaining: number;
  boilerDebuffRemaining: number;
  boilerActive: boolean;
  boilerTempC: number;
  boilerSweetMin: number;
  boilerSweetMax: number;
  activeStation: StationId | null;
  hoveredStation: StationId | null;
  hoveredLabel: string | null;
  cup: CupDraft;
  activeCustomer: ActiveCustomerSnapshot | null;
  queueLength: number;
  runner: StreetRunnerSnapshot;
  desertSproutActive: boolean;
  selectedBean: BeanId;
  selectedWater: WaterId;
  selectedMilk: MilkId;
  selectedReagent: ReagentId;
  inventory: PantryInventory;
  unlockedItems: string[];
  companions: CompanionId[];
  freeplayMode: boolean;
  part1Completed: boolean;
  highestUnlockedStage: number;
  turfByStage: Record<number, number>;
  activeStereoStation: StereoStationId;
  stereoBpm: number;
  tutorialStep: number; // -1 when inactive/done
  tucoBanner: string | null;
  lowStockIds: string[];
  dialogueModeA: DialogueMessage | null;
  dialogueModeB: DialogueMessage | null;
  shiftSummary: ShiftSummary | null;
  stats: SaveDataV1['stats'];
  settings: SaveDataV1['settings'];
  usedDevTools: boolean;
  jesseStatus: string;
  jesseAutoPrep: boolean;
  cabPeekActive: boolean;
  fanSpinning: boolean;
  krazyQueueLength: number;
  krazyPromoActive: boolean;
  rivalSalesCount: number;
  customersPoached: number;
  nextStepStation: StationId | 'dump' | null;
  nextStepLabel: string;
  boilerZone: 'idle' | 'heating' | 'sweet' | 'danger' | 'burnt';
  fps: number;
  rendererBackend: 'WebGPU' | 'WebGL2';
}

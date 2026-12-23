import { getIngredientById } from '../data/ingredients';
import { getRecipeById } from '../data/recipes';
import { getTerritoryById } from '../data/territories';
import type {
  ActiveCustomerSnapshot,
  CompanionId,
  CupDraft,
  CupEvaluation,
  DeaTierLabel,
} from '../types';

export interface CalculateCupContext {
  cup: CupDraft;
  customer: ActiveCustomerSnapshot | null;
  stageId: number;
  streak: number;
  companions: CompanionId[];
  hypeFrenzyActive: boolean;
  deaHeat?: number;
  gothicLatteBuffActive?: boolean;
}

export class BalanceEngine {
  static getSweetSpotBounds(companions: CompanionId[]): { min: number; max: number } {
    const hasLilo3D = companions.includes('lilo_3d');
    return hasLilo3D ? { min: 91, max: 97 } : { min: 92, max: 96 };
  }

  static getDeaTierLabel(heat: number): DeaTierLabel {
    if (heat >= 100) return 'IMPOUND';
    if (heat >= 75) return 'STAKEOUT';
    if (heat >= 50) return 'SPOT CHECK';
    if (heat >= 25) return 'SUV';
    return 'SAFE';
  }

  static applyOvernightHeatDecay(heat: number): number {
    return Math.max(0, Math.round((heat - 8.0) * 10) / 10);
  }

  /**
   * Resolves 100% DEA Heat RV Impound:
   * Seizes 50% of cash (reduced to 25% if Huell is hired in Part 3+) and resets Heat to 40%.
   */
  static calculateImpoundResult(cash: number, hasHuell = false): {
    seizedCash: number;
    remainingCash: number;
    resetHeat: number;
  } {
    const seizeRate = hasHuell ? 0.25 : 0.5;
    const seizedCash = Math.round(Math.max(0, cash) * seizeRate);
    return {
      seizedCash,
      remainingCash: Math.max(0, Math.round(cash) - seizedCash),
      resetHeat: 40,
    };
  }

  /**
   * ASAC Hank Spot Check (25s base, +5s early warning with Junkyard Stray Cat).
   * Failure when Blue Crysta-Syrup is left EXPOSED fines -$250 cash and -15% Turf.
   */
  static getHankSpotCheckDuration(companions: CompanionId[]): number {
    return companions.includes('junkyard_cat') ? 30 : 25;
  }

  static calculateHankCheckOutcome(blueSyrupExposed: boolean): {
    passed: boolean;
    cashPenalty: number;
    turfPenalty: number;
  } {
    if (!blueSyrupExposed) {
      return { passed: true, cashPenalty: 0, turfPenalty: 0 };
    }
    return { passed: false, cashPenalty: 250, turfPenalty: 15.0 };
  }

  /**
   * Salamancafe Twins Dual-Order Sync Validation (5s window):
   * Both cups must be non-burnt, zero Chili-P, high purity (>= 80%), and served within 5.0s of each other.
   */
  static evaluateTwinsDualSync(opts: {
    firstCupPurity: number;
    secondCupPurity: number;
    elapsedBetweenCupsSec: number;
    hadChiliP: boolean;
    hadBurnt: boolean;
  }): {
    passed: boolean;
    cashReward: number;
    turfDelta: number;
    wipesQueue: boolean;
  } {
    const passed =
      !opts.hadChiliP &&
      !opts.hadBurnt &&
      opts.firstCupPurity >= 80 &&
      opts.secondCupPurity >= 80 &&
      opts.elapsedBetweenCupsSec <= 5.0;

    if (passed) {
      return { passed: true, cashReward: 220, turfDelta: 12.0, wipesQueue: false };
    }
    return { passed: false, cashReward: 0, turfDelta: -12.0, wipesQueue: true };
  }

  static calculateBunsenScore(tempC: number, companions: CompanionId[]): {
    score: number;
    isBurntSludge: boolean;
  } {
    if (tempC > 100) {
      return { score: -25, isBurntSludge: true };
    }
    const { min, max } = BalanceEngine.getSweetSpotBounds(companions);
    if (tempC < min || tempC > max) {
      return { score: -10, isBurntSludge: false };
    }
    const halfSpan = (max - min) / 2;
    const dist = Math.abs(tempC - 94);
    const score = 10 - (dist / halfSpan) * 5;
    return { score, isBurntSludge: false };
  }

  static calculatePipetteScore(reagent: CupDraft['reagent'], drops: number): number {
    if (reagent === 'blue_syrup') {
      if (drops === 2) return 10;
      if (drops === 1) return 5;
      if (drops >= 3) return -15;
      return 0;
    }
    if (reagent === 'ricin_amon') {
      if (drops === 1) return 8;
      if (drops === 2) return 4;
      if (drops >= 3) return -12;
      return 0;
    }
    if (reagent === 'chili_p') {
      if (drops >= 3) return -15;
      return 0;
    }
    return 0;
  }

  static calculatePayoutMultiplier(purity: number): number {
    const clampedP = Math.max(0, Math.min(99.1, purity));
    const jBlue = clampedP >= 99.0 ? 1.25 : 1.0;
    const raw = (1 + 2.5 * Math.pow(clampedP / 100, 2.2)) * jBlue;
    return Math.round(raw * 100) / 100;
  }

  static calculateTurfDelta(
    payoutMultiplier: number,
    streak: number,
    stageId: number
  ): number {
    const territory = getTerritoryById(stageId);
    const streakBonus = Math.min(0.5, Math.max(0, streak) * 0.05);
    const rawPct = ((10 * payoutMultiplier * (1 + streakBonus)) / territory.syndicateHP) * 100;
    return Math.round(rawPct * 100) / 100;
  }

  static calculateStreetRunnerTurfSpike(stageId: number): number {
    const territory = getTerritoryById(stageId);
    const rawPct = (45 / territory.syndicateHP) * 100;
    return Math.round(rawPct * 100) / 100;
  }

  static calculateWalkoutTurfPenalty(stageId: number): number {
    const territory = getTerritoryById(stageId);
    const rawPct = (15 / territory.syndicateHP) * 100;
    return Math.round(rawPct * 100) / 100;
  }

  static calculateHeatDelta(
    cup: CupDraft,
    purity: number,
    companions: CompanionId[],
    isZeroHeatCustomer: boolean
  ): number {
    if (isZeroHeatCustomer) return 0;
    const beanSpec = cup.bean ? getIngredientById(cup.bean) : null;
    const reagentSpec = cup.reagent !== 'none' ? getIngredientById(cup.reagent) : null;
    const hBase = beanSpec?.heatDelta ?? 0.4;
    const hReagent = reagentSpec?.heatDelta ?? 0;
    const highPurityHeat = Math.max(0, purity - 75) * 0.12;
    const mitigation = companions.includes('junkyard_cat') ? 0.15 : 0;
    const delta = (hBase + hReagent + highPurityHeat) * (1 - mitigation);
    return Math.round(delta * 100) / 100;
  }

  static calculateWithdrawalDecayRate(
    baseRate: number,
    companions: CompanionId[],
    hasChiliP?: boolean,
    opts?: {
      bellRushActive?: boolean;
      gothicLatteBuffActive?: boolean;
      withdrawalFrozen?: boolean;
    }
  ): number {
    if (opts?.withdrawalFrozen) return 0;
    let mult = 1.0;
    if (companions.includes('cartel_tortoise')) mult -= 0.15;
    if (companions.includes('pixelilo')) mult -= 0.10;
    if (opts?.gothicLatteBuffActive) mult -= 0.25;
    if (hasChiliP) mult *= 0.85;
    if (opts?.bellRushActive) mult *= 2.0;
    return Math.max(0.2, baseRate * mult);
  }

  static calculateCup(ctx: CalculateCupContext): CupEvaluation {
    const {
      cup,
      customer,
      stageId,
      streak,
      companions,
      hypeFrenzyActive,
      deaHeat = 0,
      gothicLatteBuffActive = false,
    } = ctx;
    const beanSpec = cup.bean ? getIngredientById(cup.bean) : null;
    const waterSpec = cup.water ? getIngredientById(cup.water) : null;

    const bBean = beanSpec?.purityBase ?? 45;
    const wWater = waterSpec?.purityBase ?? 0;
    const { score: tBunsen, isBurntSludge: tempBurnt } = BalanceEngine.calculateBunsenScore(
      cup.brewTempC,
      companions
    );
    const isBurntSludge = cup.burntSludge || tempBurnt;
    const rPipette = BalanceEngine.calculatePipetteScore(cup.reagent, cup.reagentDrops);

    const pCap = cup.reagent === 'chili_p' ? 72.0 : 99.1;
    let purity = isBurntSludge
      ? 15.0
      : Math.max(10.0, Math.min(pCap, bBean + wWater + tBunsen + rPipette));
    purity = Math.round(purity * 10) / 10;

    const isBlueCrema = cup.reagent === 'blue_syrup' && cup.reagentDrops > 0 && !isBurntSludge;
    const isRicinAmon = cup.reagent === 'ricin_amon' && cup.reagentDrops > 0 && !isBurntSludge;
    const isPerfect99 = purity >= 99.0 && !isBurntSludge;
    const payoutMultiplier = BalanceEngine.calculatePayoutMultiplier(purity);

    const isTuco = customer?.archetype === 'tuco';
    const isJolz = customer?.archetype === 'jolz_duminiki';
    const isSecretNpc = Boolean(customer?.archetype.startsWith('secret_'));

    const tucoRage = Boolean(
      isTuco && (cup.reagent === 'chili_p' || isBurntSludge || purity < 75.0)
    );
    const tucoPass = Boolean(isTuco && !tucoRage && purity >= 75.0);

    const recipeSpec = customer ? getRecipeById(customer.recipeId) : null;
    let matchedOrder = !isBurntSludge;
    if (customer && recipeSpec) {
      if (customer.forbidsChiliP && cup.reagent === 'chili_p') {
        matchedOrder = false;
      }
      if (purity < customer.requiredMinPurity) {
        matchedOrder = false;
      }
      if (recipeSpec.requiresReagent === 'chili_p' && cup.reagent !== 'chili_p') {
        matchedOrder = purity >= 55;
      }
    }

    const baseDrinkValue = recipeSpec?.basePayout ?? 16;
    const basePayout = Math.round(baseDrinkValue * payoutMultiplier);

    let tipBonus = 0;
    if (matchedOrder && !tucoRage) {
      tipBonus += Math.round(basePayout * (purity >= 90 ? 0.25 : 0.12));
      if (companions.includes('coyote_pup') && streak >= 5) {
        tipBonus = Math.round(tipBonus * 1.2);
      }
      if (companions.includes('pixelilo') && !isBlueCrema) {
        tipBonus += Math.round(basePayout * 0.1);
      }
      if (gothicLatteBuffActive) {
        tipBonus = Math.round(tipBonus * 1.35);
      }
      // DEA Unmarked SUV tier (25-49%+) trims tips by 10%
      if (deaHeat >= 25) {
        tipBonus = Math.round(tipBonus * 0.9);
      }
      if (hypeFrenzyActive) {
        tipBonus *= 2;
      }
      if (isSecretNpc) {
        tipBonus += 25;
      }
    }

    let edibleBonus = 0;
    if (cup.edible === 'crustless_sandwich') {
      edibleBonus = 8;
    } else if (cup.edible === 'chili_brownie') {
      edibleBonus = 4;
    }

    let totalPayout = isBurntSludge || tucoRage ? 0 : basePayout + tipBonus + edibleBonus;
    let turfDelta =
      isBurntSludge || tucoRage
        ? -2.0
        : BalanceEngine.calculateTurfDelta(payoutMultiplier, streak, stageId);

    if (tucoPass) {
      totalPayout = Math.max(totalPayout, 150);
      turfDelta = 10.0;
    } else if (tucoRage) {
      totalPayout = 0;
      turfDelta = -8.0;
    }

    const heatDelta = BalanceEngine.calculateHeatDelta(
      cup,
      purity,
      companions,
      isJolz || isSecretNpc
    );

    let gradeLabel = 'STANDARD ROAST';
    if (tucoRage) gradeLabel = 'TUCO RAGE';
    else if (tucoPass) gradeLabel = 'TIGHT! TIGHT! TIGHT!';
    else if (isBurntSludge) gradeLabel = 'BROWN SLUDGE';
    else if (isPerfect99) gradeLabel = '99.1% PURE BLUE';
    else if (isRicinAmon) gradeLabel = 'RICIN-AMON CORTADO';
    else if (purity >= 90) gradeLabel = 'LAB GRADE';
    else if (purity >= 75) gradeLabel = 'HIGH GRADE';
    else if (cup.reagent === 'chili_p') gradeLabel = 'CHILI-P STREET';

    return {
      purity,
      payoutMultiplier,
      basePayout,
      tipBonus,
      totalPayout,
      turfDelta,
      heatDelta,
      isBlueCrema,
      isPerfect99,
      isBurntSludge,
      tucoRage,
      tucoPass,
      matchedOrder,
      gradeLabel,
      freezesWithdrawal: isRicinAmon,
    };
  }
}

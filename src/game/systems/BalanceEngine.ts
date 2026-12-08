import { getIngredientById } from '../data/ingredients';
import { getRecipeById } from '../data/recipes';
import { getTerritoryById } from '../data/territories';
import type {
  ActiveCustomerSnapshot,
  CompanionId,
  CupDraft,
  CupEvaluation,
} from '../types';

export interface CalculateCupContext {
  cup: CupDraft;
  customer: ActiveCustomerSnapshot | null;
  stageId: number;
  streak: number;
  companions: CompanionId[];
  hypeFrenzyActive: boolean;
}

export class BalanceEngine {
  static getSweetSpotBounds(companions: CompanionId[]): { min: number; max: number } {
    const hasLilo3D = companions.includes('lilo_3d');
    return hasLilo3D ? { min: 91, max: 97 } : { min: 92, max: 96 };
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
    const halfSpan = (max - min) / 2; // 2 default, 3 with Lilo 3D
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
    hasChiliP?: boolean
  ): number {
    let mult = 1.0;
    if (companions.includes('cartel_tortoise')) mult -= 0.15;
    if (companions.includes('pixelilo')) mult -= 0.10;
    if (hasChiliP) mult *= 0.85;
    return Math.max(0.25, baseRate * mult);
  }

  static calculateCup(ctx: CalculateCupContext): CupEvaluation {
    const { cup, customer, stageId, streak, companions, hypeFrenzyActive } = ctx;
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
        // Soft mismatch unless completely burnt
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
      if (hypeFrenzyActive) {
        tipBonus *= 2;
      }
      if (isSecretNpc) {
        tipBonus += 25;
      }
    }

    // Edibles bonus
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
    };
  }
}

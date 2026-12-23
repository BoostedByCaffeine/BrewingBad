import { getRecipeById } from '../data/recipes';
import type {
  ActiveCustomerSnapshot,
  CupDraft,
  PantryInventory,
  ReagentId,
  StationId,
} from '../types';

export type BoilerZone = 'idle' | 'heating' | 'sweet' | 'danger' | 'burnt';

export interface BrewAdvice {
  nextStation: StationId | 'dump' | null;
  actionLabel: string;
  recommendedReagent: ReagentId | null;
  boilerZone: BoilerZone;
}

export interface BrewAdvisorInput {
  cup: CupDraft;
  boilerActive: boolean;
  boilerTempC: number;
  sweetMin: number;
  sweetMax: number;
  activeCustomer: ActiveCustomerSnapshot | null;
  inventory: PantryInventory;
  unlockedItems: string[];
  runnerActive: boolean;
  blueSyrupStashed?: boolean;
  bellRushActive?: boolean;
}

/**
 * Classifies the live Bunsen temperature zone for HUD, flask visuals, and warning chimes.
 */
export function classifyBoilerZone(
  boilerActive: boolean,
  boilerTempC: number,
  sweetMin: number,
  sweetMax: number
): BoilerZone {
  if (!boilerActive) return 'idle';
  if (boilerTempC > 100) return 'burnt';
  if (boilerTempC >= sweetMax + 1.2) return 'danger';
  if (boilerTempC >= sweetMin && boilerTempC <= sweetMax) return 'sweet';
  return 'heating';
}

/**
 * Smoother, skill-rewarding Bunsen heating curve:
 * - Brisk climb from 72C -> sweetMin (8.8 C/s)
 * - Gentle tactile slowdown inside the sweet spot (5.4 C/s) for crisp 94.0C pulls
 * - Fair warning window before burning at 100C (7.2 C/s)
 * - Tio's Triple-Ding Cortado brews 50% faster during Bell Rush!
 */
export function computeBoilerHeatRate(
  tempC: number,
  sweetMin: number,
  sweetMax: number,
  debuffActive: boolean,
  bellRushCortadoBoost = false
): number {
  const speedMult = (debuffActive ? 0.72 : 1.0) * (bellRushCortadoBoost ? 1.5 : 1.0);
  let baseRate = 8.8;
  if (tempC >= sweetMin - 0.5 && tempC <= sweetMax + 0.5) {
    baseRate = 5.4;
  } else if (tempC > sweetMax + 0.5) {
    baseRate = 7.2;
  }
  return baseRate * speedMult;
}

/**
 * Computes the single smartest next cooking action based on current cup state & active order.
 * Drives live 3D station rings, bottom HUD next-step highlight, and single-key [E] interaction.
 */
export function computeNextBrewStep(input: BrewAdvisorInput): BrewAdvice {
  const {
    cup,
    boilerActive,
    boilerTempC,
    sweetMin,
    sweetMax,
    activeCustomer,
    inventory,
    unlockedItems,
    runnerActive,
    blueSyrupStashed = false,
  } = input;

  const boilerZone = classifyBoilerZone(boilerActive, boilerTempC, sweetMin, sweetMax);

  if (cup.burntSludge) {
    return {
      nextStation: 'dump',
      actionLabel: 'Dump Burnt Cup',
      recommendedReagent: null,
      boilerZone: 'burnt',
    };
  }

  if (boilerActive) {
    if (boilerZone === 'sweet') {
      return {
        nextStation: 'bunsen',
        actionLabel: 'Pull Clean Boil!',
        recommendedReagent: null,
        boilerZone,
      };
    }
    if (boilerZone === 'danger') {
      return {
        nextStation: 'bunsen',
        actionLabel: 'Pull Now! Overheating',
        recommendedReagent: null,
        boilerZone,
      };
    }
    return {
      nextStation: 'bunsen',
      actionLabel: `Heating (${Math.round(boilerTempC)}C -> ${sweetMin}-${sweetMax}C)`,
      recommendedReagent: null,
      boilerZone,
    };
  }

  if (!cup.bean) {
    return {
      nextStation: 'grinder',
      actionLabel: 'Grind Beans',
      recommendedReagent: null,
      boilerZone,
    };
  }

  if (!cup.brewed) {
    return {
      nextStation: 'bunsen',
      actionLabel: 'Ignite Bunsen',
      recommendedReagent: null,
      boilerZone,
    };
  }

  if (activeCustomer) {
    const recipe = getRecipeById(activeCustomer.recipeId);

    if (
      recipe.requiresMilk &&
      cup.milk === 'none' &&
      (inventory.whole_milk > 0 || inventory.half_and_half > 0 || inventory.soy_milk > 0)
    ) {
      return {
        nextStation: 'milk',
        actionLabel: 'Steam Milk',
        recommendedReagent: null,
        boilerZone,
      };
    }

    if (recipe.requiresReagent === 'chili_p' && !activeCustomer.forbidsChiliP) {
      if (cup.reagent !== 'chili_p' && inventory.chili_p > 0) {
        return {
          nextStation: 'pipette',
          actionLabel: 'Add Chili-P',
          recommendedReagent: 'chili_p',
          boilerZone,
        };
      }
    } else if (recipe.requiresReagent === 'blue_syrup') {
      const hasBlueUnlocked = unlockedItems.includes('blue_syrup') && inventory.blue_syrup > 0;
      const neededDrops = Math.max(1, recipe.recommendedDrops);
      const currentBlueDrops = cup.reagent === 'blue_syrup' ? cup.reagentDrops : 0;
      if (hasBlueUnlocked && !blueSyrupStashed && currentBlueDrops < neededDrops) {
        return {
          nextStation: 'pipette',
          actionLabel: `Add Blue Syrup (${currentBlueDrops + 1}/${neededDrops})`,
          recommendedReagent: 'blue_syrup',
          boilerZone,
        };
      }
    } else if (recipe.requiresReagent === 'ricin_amon') {
      const hasRicinUnlocked = unlockedItems.includes('ricin_amon') && inventory.ricin_amon > 0;
      if (hasRicinUnlocked && cup.reagent !== 'ricin_amon') {
        return {
          nextStation: 'pipette',
          actionLabel: 'Add Ricin-amon',
          recommendedReagent: 'ricin_amon',
          boilerZone,
        };
      }
    }

    if (activeCustomer.wantsEdible && !cup.edible) {
      const hasEdible =
        (inventory.crustless_sandwich > 0 && unlockedItems.includes('crustless_sandwich')) ||
        inventory.chili_brownie > 0;
      if (hasEdible) {
        return {
          nextStation: 'edibles',
          actionLabel: 'Add Side Snack',
          recommendedReagent: null,
          boilerZone,
        };
      }
    }

    return {
      nextStation: 'window',
      actionLabel: `Serve ${activeCustomer.name.split(' ')[0]}`,
      recommendedReagent: null,
      boilerZone,
    };
  }

  if (runnerActive) {
    return {
      nextStation: 'window',
      actionLabel: 'Fill Runner Thermos',
      recommendedReagent: null,
      boilerZone,
    };
  }

  return {
    nextStation: 'window',
    actionLabel: 'Ready at Window',
    recommendedReagent: null,
    boilerZone,
  };
}

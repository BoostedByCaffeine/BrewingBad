import { INITIAL_INVENTORY } from '../data/ingredients';
import type { SaveDataV1 } from '../types';

const STORAGE_KEY = 'brewing_bad_save_v1';

export function createDefaultSave(): SaveDataV1 {
  return {
    saveVersion: 2,
    cash: 110,
    currentStage: 1,
    highestUnlockedStage: 1,
    freeplayMode: false,
    part1Completed: false,
    part2Completed: false,
    shiftNumber: 1,
    turfByStage: {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
      6: 0,
      7: 0,
      8: 0,
    },
    inventory: { ...INITIAL_INVENTORY },
    unlockedItems: ['bulk_roast', 'rv_water', 'whole_milk', 'half_and_half', 'soy_milk', 'chili_p', 'chili_brownie'],
    companions: [],
    activeStereoStation: 'desert_mariachi',
    tutorialCompleted: false,
    stats: {
      totalCupsBrewed: 0,
      highestPurity: 0,
      totalCashEarned: 0,
      bestStreak: 0,
      tucoTestsPassed: 0,
      secretNpcsServed: 0,
      hankChecksPassed: 0,
      twinsSyncPassed: 0,
      janeVisitsServed: 0,
    },
    settings: {
      graphicsPreset: 'HIGH',
      masterVolume: 0.78,
      bgmVolume: 0.55,
      sfxVolume: 0.85,
      muted: false,
      bloomEnabled: true,
      vignetteEnabled: true,
      aoEnabled: true,
      ssrEnabled: true,
      colorGradingEnabled: true,
      filmGrainEnabled: true,
      dofEnabled: true,
      dynamicResEnabled: true,
      volumetricsEnabled: true,
      walterOutfit: 'hazmat',
      jesseAutoPrep: true,
      hapticsEnabled: true,
    },
    // Forward-compatible keys for Parts 2-4 migrations (v1 -> v4)
    deaHeat: 0,
    hasCarWash: false,
    hasHuell: false,
    hasEspressoTurret: false,
    usedDevTools: false,
    shiftsSinceJolz: 0,
  };
}

export class SaveManager {
  static hasExistingSave(): boolean {
    try {
      return typeof window !== 'undefined' && Boolean(window.localStorage.getItem(STORAGE_KEY));
    } catch {
      return false;
    }
  }

  static load(): SaveDataV1 {
    const defaults = createDefaultSave();
    try {
      if (typeof window === 'undefined') return defaults;
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw) as Partial<SaveDataV1>;
      return SaveManager.migrate(parsed, defaults);
    } catch {
      return defaults;
    }
  }

  /**
   * Migrates v1 -> v2 saves seamlessly while preserving v1->v4 forward-compatible keys.
   * Players who already conquered Stage 2 (part1Completed or Stage 2 turf >= 100%) automatically unlock Stage 3.
   */
  static migrate(parsed: Partial<SaveDataV1>, defaults: SaveDataV1): SaveDataV1 {
    const turfByStage: Record<number, number> = {
      ...defaults.turfByStage,
      ...(parsed.turfByStage ?? {}),
    };
    const part1Done = Boolean(parsed.part1Completed || (turfByStage[2] ?? 0) >= 100);
    const part2Done = Boolean(parsed.part2Completed || (turfByStage[4] ?? 0) >= 100);
    let highestUnlocked = parsed.highestUnlockedStage ?? defaults.highestUnlockedStage;
    if (part1Done && highestUnlocked < 3) {
      highestUnlocked = 3;
    }
    if ((turfByStage[3] ?? 0) >= 100 && highestUnlocked < 4) {
      highestUnlocked = 4;
    }

    return {
      ...defaults,
      ...parsed,
      saveVersion: 2,
      part1Completed: part1Done,
      part2Completed: part2Done,
      highestUnlockedStage: highestUnlocked,
      deaHeat: Math.max(0, Math.min(100, Number(parsed.deaHeat ?? defaults.deaHeat))),
      turfByStage,
      inventory: {
        ...defaults.inventory,
        ...(parsed.inventory ?? {}),
      },
      stats: {
        ...defaults.stats,
        ...(parsed.stats ?? {}),
      },
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
      },
      unlockedItems: Array.isArray(parsed.unlockedItems)
        ? Array.from(new Set([...defaults.unlockedItems, ...parsed.unlockedItems]))
        : defaults.unlockedItems,
      companions: Array.isArray(parsed.companions) ? parsed.companions : [],
    };
  }

  static save(data: SaveDataV1): void {
    try {
      if (typeof window === 'undefined') return;
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // Ignore storage quota or private-mode errors gracefully
    }
  }

  static reset(): SaveDataV1 {
    const fresh = createDefaultSave();
    try {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(STORAGE_KEY);
      }
    } catch {
      // Ignore
    }
    return fresh;
  }
}

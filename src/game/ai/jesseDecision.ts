import type { CupDraft } from '../types';

export type JesseWaypointId =
  | 'stereo'
  | 'grinder'
  | 'bunsen'
  | 'steamer'
  | 'window_lookout';

export type JesseIntent =
  | 'groove'
  | 'assist_grind'
  | 'assist_milk'
  | 'watch_boil'
  | 'tuco_alert'
  | 'tutorial_guide'
  | 'window_greet';

export interface JesseDecisionInput {
  autoPrepEnabled: boolean;
  tutorialActive: boolean;
  hasWaitingCustomer: boolean;
  customerIsBoss: boolean;
  customerRequiresMilk: boolean;
  cup: CupDraft;
  boilerActive: boolean;
  boilerTempC: number;
  sweetSpotMin: number;
  hasSelectedBeanStock: boolean;
  hasSelectedMilkStock: boolean;
  idleSinceCustomerSec: number;
  idleSinceBrewedSec: number;
  boilWarningSent: boolean;
  roamIndex: number;
}

export interface JesseDecisionResult {
  targetStation: JesseWaypointId;
  intent: JesseIntent;
  shouldTriggerBoilWarning: boolean;
}

const ROAM_CYCLE: JesseWaypointId[] = ['window_lookout', 'bunsen', 'steamer', 'stereo'];

/**
 * Pure, side-effect-free decision brain for Jesse Drinkman inside the 1986 Bounder RV.
 * Safe guardrails:
 *  - Never interrupts an active Bunsen extraction.
 *  - Never dumps a cup or adds Chili-P / Blue Syrup reagents (safe for Tuco & strict recipes).
 *  - Only doses beans or steams milk after a polite player grace window when Auto-Prep is enabled.
 */
export function decideJesseAssistAction(input: JesseDecisionInput): JesseDecisionResult {
  if (input.tutorialActive) {
    return {
      targetStation: 'bunsen',
      intent: 'tutorial_guide',
      shouldTriggerBoilWarning: false,
    };
  }

  // Active boil always takes priority visually, never interrupting player control
  if (input.boilerActive) {
    const warn = !input.boilWarningSent && input.boilerTempC >= input.sweetSpotMin + 1.2;
    return {
      targetStation: 'bunsen',
      intent: 'watch_boil',
      shouldTriggerBoilWarning: warn,
    };
  }

  // Autonomous prep step 1: Dose fresh grounds when customer is waiting & cup is still empty
  if (
    input.autoPrepEnabled &&
    input.hasWaitingCustomer &&
    !input.cup.bean &&
    !input.cup.brewed &&
    input.hasSelectedBeanStock &&
    input.idleSinceCustomerSec >= 1.6
  ) {
    return {
      targetStation: 'grinder',
      intent: 'assist_grind',
      shouldTriggerBoilWarning: false,
    };
  }

  // Autonomous prep step 2: Steam milk after extraction if the active order actually wants milk
  if (
    input.autoPrepEnabled &&
    input.hasWaitingCustomer &&
    input.cup.brewed &&
    !input.cup.burntSludge &&
    input.customerRequiresMilk &&
    input.cup.milk === 'none' &&
    input.hasSelectedMilkStock &&
    input.idleSinceBrewedSec >= 1.4
  ) {
    return {
      targetStation: 'steamer',
      intent: 'assist_milk',
      shouldTriggerBoilWarning: false,
    };
  }

  // Boss vigilance (Tuco Salamancafe at the serving window)
  if (input.customerIsBoss) {
    return {
      targetStation: 'window_lookout',
      intent: 'tuco_alert',
      shouldTriggerBoilWarning: false,
    };
  }

  // Natural patrol between stereo, serving window lookout, and bench
  const idx = ((Math.floor(input.roamIndex) % ROAM_CYCLE.length) + ROAM_CYCLE.length) % ROAM_CYCLE.length;
  const station = input.hasWaitingCustomer && idx === 1 ? 'window_lookout' : ROAM_CYCLE[idx];
  return {
    targetStation: station,
    intent: station === 'window_lookout' && input.hasWaitingCustomer ? 'window_greet' : 'groove',
    shouldTriggerBoilWarning: false,
  };
}

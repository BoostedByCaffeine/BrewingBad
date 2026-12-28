import test from 'node:test';
import assert from 'node:assert/strict';
import { BalanceEngine } from './BalanceEngine';
import { EventDirector } from '../core/EventDirector';
import { createDefaultSave, SaveManager } from '../core/SaveManager';
import { decideJesseAssistAction } from '../ai/jesseDecision';
import {
  calculateRivalSaleTurfDrain,
  decideCustomerShopChoice,
  evaluateShopAttraction,
} from '../ai/rivalCompetition';
import { clampRVPlayerPosition, computeYawPitchToTarget, RV_WALK_LIMITS } from '../core/rvWalkBounds';
import { getHudExclusionRects, resolveBubbleOverlaps } from '../../ui/bubbleLayout';
import { classifyBoilerZone, computeBoilerHeatRate, computeNextBrewStep } from './brewAdvisor';
import { applyDevFullUnlock, isSecretUnlockCodeMatch, sha256Hex } from '../core/devSecretUnlock';
import { FPSMonitor } from '../core/GraphicsConfig';
import type { ActiveCustomerSnapshot, CupDraft, ProjectedBubble, SaveDataV1 } from '../types';

test('BalanceEngine payout multiplier checkpoints match specification', () => {
  assert.equal(BalanceEngine.calculatePayoutMultiplier(50.0), 1.54);
  assert.equal(BalanceEngine.calculatePayoutMultiplier(72.0), 2.21);
  assert.equal(BalanceEngine.calculatePayoutMultiplier(85.0), 2.75);
  assert.equal(BalanceEngine.calculatePayoutMultiplier(90.0), 2.98);
  assert.equal(BalanceEngine.calculatePayoutMultiplier(99.1), 4.31);
});

test('BalanceEngine enforces 99.1% ceiling with Blue Crema and 72.0% cap with Chili-P', () => {
  const perfectCup: CupDraft = {
    bean: 'madrigal_origin',
    doubleShot: false,
    water: 'distilled_h2o',
    brewed: true,
    brewTempC: 94.0,
    burntSludge: false,
    milk: 'whole_milk',
    reagent: 'blue_syrup',
    reagentDrops: 2,
    edible: null,
  };
  const perfectEval = BalanceEngine.calculateCup({
    cup: perfectCup,
    customer: null,
    stageId: 2,
    streak: 0,
    companions: [],
    hypeFrenzyActive: false,
  });
  assert.equal(perfectEval.purity, 99.1);
  assert.equal(perfectEval.payoutMultiplier, 4.31);
  assert.equal(perfectEval.isPerfect99, true);

  const chiliCup: CupDraft = {
    ...perfectCup,
    reagent: 'chili_p',
    reagentDrops: 1,
  };
  const chiliEval = BalanceEngine.calculateCup({
    cup: chiliCup,
    customer: null,
    stageId: 1,
    streak: 0,
    companions: [],
    hypeFrenzyActive: false,
  });
  assert.equal(chiliEval.purity, 72.0);
  assert.equal(chiliEval.payoutMultiplier, 2.21);
});

test('Lilo 3D widens Bunsen Burner sweet spot to 91C-97C', () => {
  const noLilo91 = BalanceEngine.calculateBunsenScore(91, []);
  assert.equal(noLilo91.score, -10);

  const withLilo91 = BalanceEngine.calculateBunsenScore(91, ['lilo_3d']);
  assert.equal(withLilo91.score, 5);

  const withLilo97 = BalanceEngine.calculateBunsenScore(97, ['lilo_3d']);
  assert.equal(withLilo97.score, 5);
});

test('Tuco Taste Test triggers rage on Chili-P and passes cleanly on >=75% Cartel Reserve', () => {
  const tucoCustomer: ActiveCustomerSnapshot = {
    id: 'tuco-1',
    name: 'Tuco Salamancafe',
    archetype: 'tuco',
    recipeId: 'tuco_slammer',
    recipeName: "Tuco's Junkyard Slammer",
    requiredMinPurity: 75,
    forbidsChiliP: true,
    wantsEdible: null,
    patience: 90,
    maxPatience: 100,
    isBoss: true,
    isRare: false,
    status: 'waiting',
    stepIcons: [],
  };

  const chiliEval = BalanceEngine.calculateCup({
    cup: {
      bean: 'cartel_reserve',
      doubleShot: true,
      water: 'distilled_h2o',
      brewed: true,
      brewTempC: 94,
      burntSludge: false,
      milk: 'none',
      reagent: 'chili_p',
      reagentDrops: 1,
      edible: null,
    },
    customer: tucoCustomer,
    stageId: 2,
    streak: 2,
    companions: [],
    hypeFrenzyActive: false,
  });
  assert.equal(chiliEval.tucoRage, true);
  assert.equal(chiliEval.tucoPass, false);
  assert.equal(chiliEval.turfDelta, -8.0);

  const passEval = BalanceEngine.calculateCup({
    cup: {
      bean: 'cartel_reserve',
      doubleShot: true,
      water: 'distilled_h2o',
      brewed: true,
      brewTempC: 94,
      burntSludge: false,
      milk: 'none',
      reagent: 'blue_syrup',
      reagentDrops: 2,
      edible: null,
    },
    customer: tucoCustomer,
    stageId: 2,
    streak: 2,
    companions: [],
    hypeFrenzyActive: false,
  });
  assert.equal(passEval.tucoRage, false);
  assert.equal(passEval.tucoPass, true);
  assert.equal(passEval.turfDelta, 10.0);
  assert.ok(passEval.totalPayout >= 150);
});

test('EventDirector enforces single-interrupt lockout and 35s global cooldown', () => {
  const director = new EventDirector();
  const fired: string[] = [];
  director.setTriggerHandler((ev) => fired.push(ev.type));

  assert.equal(director.requestInterrupt({ type: 'TUCO_TASTE_TEST', priority: 10 }), true);
  assert.equal(director.isLocked(), true);
  assert.equal(director.areRareTimersPaused(), true);
  assert.equal(director.requestInterrupt({ type: 'BELL_RUSH', priority: 5 }), false);

  director.resolveActiveInterrupt();
  assert.equal(director.isLocked(), false);
  assert.equal(director.getCooldownRemaining(), 35);

  director.update(20);
  assert.equal(fired.length, 1);

  director.update(16);
  assert.equal(fired.length, 2);
  assert.equal(fired[1], 'BELL_RUSH');
});

test('SaveManager preserves forward-compatible v1->v4 keys and auto-unlocks Stage 3 for Part 1 finishers', () => {
  const defaults = createDefaultSave();
  const migrated = SaveManager.migrate({ saveVersion: 1, cash: 500, usedDevTools: true }, defaults);
  assert.equal(migrated.saveVersion, 2);
  assert.equal(migrated.cash, 500);
  assert.equal(migrated.usedDevTools, true);
  assert.equal(migrated.deaHeat, 0);
  assert.equal(migrated.hasCarWash, false);
  assert.equal(migrated.hasHuell, false);
  assert.equal(migrated.hasEspressoTurret, false);

  const part1Finisher = SaveManager.migrate(
    { saveVersion: 1, part1Completed: true, highestUnlockedStage: 2, cash: 920 },
    defaults
  );
  assert.equal(part1Finisher.saveVersion, 2);
  assert.equal(part1Finisher.highestUnlockedStage, 3);
  assert.equal(part1Finisher.cash, 920);
});

test('Jesse AI assists grind after grace period, respects Auto-Prep toggle, and never interrupts active Bunsen', () => {
  const emptyCup: CupDraft = {
    bean: null,
    doubleShot: false,
    water: null,
    brewed: false,
    brewTempC: 72,
    burntSludge: false,
    milk: 'none',
    reagent: 'none',
    reagentDrops: 0,
    edible: null,
  };

  // Before grace period elapses -> does not jump to grinder prematurely
  const tooEarly = decideJesseAssistAction({
    autoPrepEnabled: true,
    tutorialActive: false,
    hasWaitingCustomer: true,
    customerIsBoss: false,
    customerRequiresMilk: true,
    cup: emptyCup,
    boilerActive: false,
    boilerTempC: 72,
    sweetSpotMin: 92,
    hasSelectedBeanStock: true,
    hasSelectedMilkStock: true,
    idleSinceCustomerSec: 1.0,
    idleSinceBrewedSec: 0,
    boilWarningSent: false,
    roamIndex: 0,
  });
  assert.notEqual(tooEarly.intent, 'assist_grind');

  // After grace period -> walks to grinder to dose beans
  const readyGrind = decideJesseAssistAction({
    autoPrepEnabled: true,
    tutorialActive: false,
    hasWaitingCustomer: true,
    customerIsBoss: true,
    customerRequiresMilk: false,
    cup: emptyCup,
    boilerActive: false,
    boilerTempC: 72,
    sweetSpotMin: 92,
    hasSelectedBeanStock: true,
    hasSelectedMilkStock: true,
    idleSinceCustomerSec: 2.6,
    idleSinceBrewedSec: 0,
    boilWarningSent: false,
    roamIndex: 0,
  });
  assert.equal(readyGrind.intent, 'assist_grind');
  assert.equal(readyGrind.targetStation, 'grinder');

  // Auto-Prep OFF -> never auto-grinds, watches Tuco instead
  const manualOnly = decideJesseAssistAction({
    autoPrepEnabled: false,
    tutorialActive: false,
    hasWaitingCustomer: true,
    customerIsBoss: true,
    customerRequiresMilk: false,
    cup: emptyCup,
    boilerActive: false,
    boilerTempC: 72,
    sweetSpotMin: 92,
    hasSelectedBeanStock: true,
    hasSelectedMilkStock: true,
    idleSinceCustomerSec: 5.0,
    idleSinceBrewedSec: 0,
    boilWarningSent: false,
    roamIndex: 0,
  });
  assert.equal(manualOnly.intent, 'tuco_alert');
  assert.equal(manualOnly.targetStation, 'window_lookout');

  // Active Bunsen boil -> watches temp & emits sweet-spot warning without interfering
  const activeBoil = decideJesseAssistAction({
    autoPrepEnabled: true,
    tutorialActive: false,
    hasWaitingCustomer: true,
    customerIsBoss: false,
    customerRequiresMilk: true,
    cup: { ...emptyCup, bean: 'bulk_roast' },
    boilerActive: true,
    boilerTempC: 93.4,
    sweetSpotMin: 92,
    hasSelectedBeanStock: true,
    hasSelectedMilkStock: true,
    idleSinceCustomerSec: 4.0,
    idleSinceBrewedSec: 0,
    boilWarningSent: false,
    roamIndex: 0,
  });
  assert.equal(activeBoil.intent, 'watch_boil');
  assert.equal(activeBoil.targetStation, 'bunsen');
  assert.equal(activeBoil.shouldTriggerBoilWarning, true);

  // Brewed cup wanting milk -> assists milk; brewed cup NOT wanting milk -> skips milk
  const brewedCup: CupDraft = { ...emptyCup, bean: 'cartel_reserve', brewed: true, brewTempC: 94.0 };
  const wantsMilk = decideJesseAssistAction({
    autoPrepEnabled: true,
    tutorialActive: false,
    hasWaitingCustomer: true,
    customerIsBoss: false,
    customerRequiresMilk: true,
    cup: brewedCup,
    boilerActive: false,
    boilerTempC: 94.0,
    sweetSpotMin: 92,
    hasSelectedBeanStock: true,
    hasSelectedMilkStock: true,
    idleSinceCustomerSec: 0,
    idleSinceBrewedSec: 2.0,
    boilWarningSent: false,
    roamIndex: 0,
  });
  assert.equal(wantsMilk.intent, 'assist_milk');
  assert.equal(wantsMilk.targetStation, 'steamer');

  const noMilkWanted = decideJesseAssistAction({
    autoPrepEnabled: true,
    tutorialActive: false,
    hasWaitingCustomer: true,
    customerIsBoss: true,
    customerRequiresMilk: false,
    cup: brewedCup,
    boilerActive: false,
    boilerTempC: 94.0,
    sweetSpotMin: 92,
    hasSelectedBeanStock: true,
    hasSelectedMilkStock: true,
    idleSinceCustomerSec: 0,
    idleSinceBrewedSec: 4.0,
    boilWarningSent: false,
    roamIndex: 0,
  });
  assert.equal(noMilkWanted.intent, 'tuco_alert');
});

test('Rival competition responds dynamically to Purity, streak, and Krazy Cake $1 promo', () => {
  const lowPurityPromo = evaluateShopAttraction({
    avgPurity: 52,
    streak: 0,
    rvQueueLength: 2,
    krazyQueueLength: 0,
    krazyPromoActive: true,
    turfPercent: 10,
  });
  const highPurityStreak = evaluateShopAttraction({
    avgPurity: 96,
    streak: 4,
    rvQueueLength: 0,
    krazyQueueLength: 2,
    krazyPromoActive: false,
    turfPercent: 60,
  });

  assert.ok(highPurityStreak.playerShare > lowPurityPromo.playerShare + 0.3);
  assert.ok(highPurityStreak.poachChance >= 0.7);
  assert.equal(decideCustomerShopChoice({
    avgPurity: 96,
    streak: 4,
    rvQueueLength: 0,
    krazyQueueLength: 2,
    krazyPromoActive: false,
    turfPercent: 60,
  }, 0.2), 'rv');
  assert.equal(calculateRivalSaleTurfDrain(0, true), 0);
  assert.equal(calculateRivalSaleTurfDrain(100, true), 0);
  assert.equal(calculateRivalSaleTurfDrain(12, true), 0.9);
  assert.equal(calculateRivalSaleTurfDrain(12, false), 0.5);
});

test('RV free-roam walk bounds clamp player inside cabin and clear of right serving counter', () => {
  const outerWall = clampRVPlayerPosition(-5.0, -4.0);
  assert.equal(outerWall.x, RV_WALK_LIMITS.minX);
  assert.equal(outerWall.z, RV_WALK_LIMITS.minZ);

  // Inside right-counter L-cutout (x=0.75, z=-0.1) should resolve outside rightCounterMaxX or rightCounterMaxZ
  const counterClip = clampRVPlayerPosition(0.75, -0.1);
  const stillInsideCutout =
    counterClip.x > RV_WALK_LIMITS.rightCounterMaxX && counterClip.z < RV_WALK_LIMITS.rightCounterMaxZ;
  assert.equal(stillInsideCutout, false);

  // Looking straight toward -Z yields yaw near 0
  const forwardLook = computeYawPitchToTarget(0, 1.72, 0, 0, 1.72, -3);
  assert.ok(Math.abs(forwardLook.yaw) < 1e-4);
  assert.ok(Math.abs(forwardLook.pitch) < 1e-4);
});

test('Smart 2D bubble layout separates colliding customer, runner, twins, rival, and sprout cards cleanly', () => {
  const colliding: ProjectedBubble[] = [
    { id: 'c', kind: 'customer', x: 960, y: 310, visible: true, title: 'Dusty Ray', subtitle: 'Chili-P Drip' },
    { id: 'r', kind: 'runner', x: 970, y: 315, visible: true, title: 'Skinny Latte', subtitle: 'Thermos 0/3' },
    { id: 't', kind: 'twins', x: 962, y: 311, visible: true, title: '', iconOnly: true, monochrome: true },
    { id: 'k', kind: 'rival', x: 965, y: 312, visible: true, title: 'Krazy Cake', subtitle: '$1 Promo' },
    { id: 's', kind: 'sprout', x: 968, y: 318, visible: true, title: 'Desert Sprout', subtitle: 'Click flower' },
  ];

  const resolved = resolveBubbleOverlaps(colliding, 1440, 900);
  const sizes: Record<ProjectedBubble['kind'], { w: number; h: number }> = {
    twins: { w: 176, h: 66 },
    customer: { w: 196, h: 86 },
    runner: { w: 186, h: 64 },
    rival: { w: 180, h: 60 },
    sprout: { w: 152, h: 52 },
    empty: { w: 144, h: 48 },
  };

  for (let i = 0; i < resolved.length; i++) {
    const a = resolved[i];
    const sa = sizes[a.kind];
    assert.ok(a.x - sa.w / 2 >= 16 && a.x + sa.w / 2 <= 1424);
    assert.ok(a.y - sa.h >= 88 && a.y <= 766);
    for (let j = i + 1; j < resolved.length; j++) {
      const b = resolved[j];
      const sb = sizes[b.kind];
      const overlapX = Math.min(a.x + sa.w / 2, b.x + sb.w / 2) - Math.max(a.x - sa.w / 2, b.x - sb.w / 2);
      const overlapY = Math.min(a.y, b.y) - Math.max(a.y - sa.h, b.y - sb.h);
      assert.equal(overlapX > 0 && overlapY > 0, false, `Bubbles ${a.id} and ${b.id} still overlap`);
    }
  }
});

test('Bubble layout pushes projected cards completely clear of top-left, top-center, and top-right HUD panels', () => {
  const vw = 1440;
  const vh = 900;
  const trapped: ProjectedBubble[] = [
    { id: 'tl', kind: 'customer', x: 140, y: 150, visible: true, title: 'Dusty Ray', subtitle: 'Chili-P Drip' },
    { id: 'tr', kind: 'rival', x: 1280, y: 110, visible: true, title: 'Krazy Cake', subtitle: '$1 Promo' },
  ];

  const resolved = resolveBubbleOverlaps(trapped, vw, vh);
  const exclusions = getHudExclusionRects(vw);
  const sizes: Record<ProjectedBubble['kind'], { w: number; h: number }> = {
    twins: { w: 176, h: 66 },
    customer: { w: 196, h: 86 },
    runner: { w: 186, h: 64 },
    rival: { w: 180, h: 60 },
    sprout: { w: 152, h: 52 },
    empty: { w: 144, h: 48 },
  };

  for (const b of resolved) {
    const s = sizes[b.kind];
    const left = b.x - s.w / 2;
    const right = b.x + s.w / 2;
    const top = b.y - s.h;
    const bottom = b.y;
    for (const ex of exclusions) {
      const ox = Math.min(right, ex.right) - Math.max(left, ex.left);
      const oy = Math.min(bottom, ex.bottom) - Math.max(top, ex.top);
      assert.equal(ox > 0 && oy > 0, false, `Bubble ${b.id} still overlaps HUD exclusion box`);
    }
  }
});

test('Brew advisor guides grind -> boil -> milk -> reagent -> edible -> serve and slows boiler in sweet spot', () => {
  const emptyCup: CupDraft = {
    bean: null,
    doubleShot: false,
    water: null,
    brewed: false,
    brewTempC: 72,
    burntSludge: false,
    milk: 'none',
    reagent: 'none',
    reagentDrops: 0,
    edible: null,
  };
  const regularCustomer: ActiveCustomerSnapshot = {
    id: 'cust-1',
    name: 'Dusty Ray',
    archetype: 'generic',
    recipeId: 'blue_crema_latte',
    recipeName: 'Blue Crema Latte',
    requiredMinPurity: 85,
    forbidsChiliP: false,
    wantsEdible: 'chili_brownie',
    patience: 80,
    maxPatience: 100,
    isBoss: false,
    isRare: false,
    status: 'waiting',
    stepIcons: [],
  };
  const inventory = createDefaultSave().inventory;
  inventory.blue_syrup = 10;
  inventory.chili_brownie = 5;
  const unlockedItems = ['bulk_roast', 'cartel_reserve', 'blue_syrup', 'chili_brownie'];

  const warmRate = computeBoilerHeatRate(82, 92, 96, false);
  const sweetRate = computeBoilerHeatRate(94, 92, 96, false);
  assert.ok(sweetRate < warmRate * 0.7);
  assert.equal(classifyBoilerZone(true, 94, 92, 96), 'sweet');
  assert.equal(classifyBoilerZone(true, 97.5, 92, 96), 'danger');

  const s1 = computeNextBrewStep({
    cup: emptyCup,
    boilerActive: false,
    boilerTempC: 72,
    sweetMin: 92,
    sweetMax: 96,
    activeCustomer: regularCustomer,
    inventory,
    unlockedItems,
    runnerActive: false,
  });
  assert.equal(s1.nextStation, 'grinder');

  const s2Start = computeNextBrewStep({
    cup: { ...emptyCup, bean: 'cartel_reserve' },
    boilerActive: false,
    boilerTempC: 72,
    sweetMin: 92,
    sweetMax: 96,
    activeCustomer: regularCustomer,
    inventory,
    unlockedItems,
    runnerActive: false,
  });
  assert.equal(s2Start.nextStation, 'bunsen');

  const s2Sweet = computeNextBrewStep({
    cup: { ...emptyCup, bean: 'cartel_reserve' },
    boilerActive: true,
    boilerTempC: 94.2,
    sweetMin: 92,
    sweetMax: 96,
    activeCustomer: regularCustomer,
    inventory,
    unlockedItems,
    runnerActive: false,
  });
  assert.equal(s2Sweet.nextStation, 'bunsen');
  assert.match(s2Sweet.actionLabel, /Pull/i);

  const brewedCup: CupDraft = { ...emptyCup, bean: 'cartel_reserve', brewed: true, brewTempC: 94 };
  const s3Milk = computeNextBrewStep({
    cup: brewedCup,
    boilerActive: false,
    boilerTempC: 94,
    sweetMin: 92,
    sweetMax: 96,
    activeCustomer: regularCustomer,
    inventory,
    unlockedItems,
    runnerActive: false,
  });
  assert.equal(s3Milk.nextStation, 'milk');

  const s4Pipette = computeNextBrewStep({
    cup: { ...brewedCup, milk: 'whole_milk' },
    boilerActive: false,
    boilerTempC: 94,
    sweetMin: 92,
    sweetMax: 96,
    activeCustomer: regularCustomer,
    inventory,
    unlockedItems,
    runnerActive: false,
  });
  assert.equal(s4Pipette.nextStation, 'pipette');

  const s5Edible = computeNextBrewStep({
    cup: { ...brewedCup, milk: 'whole_milk', reagent: 'blue_syrup', reagentDrops: 2 },
    boilerActive: false,
    boilerTempC: 94,
    sweetMin: 92,
    sweetMax: 96,
    activeCustomer: regularCustomer,
    inventory,
    unlockedItems,
    runnerActive: false,
  });
  assert.equal(s5Edible.nextStation, 'edibles');

  const s6Serve = computeNextBrewStep({
    cup: {
      ...brewedCup,
      milk: 'whole_milk',
      reagent: 'blue_syrup',
      reagentDrops: 2,
      edible: 'chili_brownie',
    },
    boilerActive: false,
    boilerTempC: 94,
    sweetMin: 92,
    sweetMax: 96,
    activeCustomer: regularCustomer,
    inventory,
    unlockedItems,
    runnerActive: false,
  });
  assert.equal(s6Serve.nextStation, 'window');

  const sDump = computeNextBrewStep({
    cup: { ...brewedCup, burntSludge: true },
    boilerActive: false,
    boilerTempC: 100,
    sweetMin: 92,
    sweetMax: 96,
    activeCustomer: regularCustomer,
    inventory,
    unlockedItems,
    runnerActive: false,
  });
  assert.equal(sDump.nextStation, 'dump');
});

test('RV rear lab aisle clamps X clear of shelves, mini-fridge, and camper bunk', () => {
  const rearLeft = clampRVPlayerPosition(-1.2, 1.8);
  assert.equal(rearLeft.x, RV_WALK_LIMITS.rearAisleMinX);
  assert.equal(rearLeft.z, 1.8);

  const rearRight = clampRVPlayerPosition(1.2, 2.2);
  assert.equal(rearRight.x, RV_WALK_LIMITS.rearAisleMaxX);
  assert.equal(rearRight.z, 2.2);

  const rearWall = clampRVPlayerPosition(0, 4.0);
  assert.equal(rearWall.z, RV_WALK_LIMITS.maxZ);
});

test('Part 2 DEA Heat tiers, overnight -8.0 decay, and 100% RV Impound math', () => {
  assert.equal(BalanceEngine.getDeaTierLabel(0), 'SAFE');
  assert.equal(BalanceEngine.getDeaTierLabel(25), 'SUV');
  assert.equal(BalanceEngine.getDeaTierLabel(50), 'SPOT CHECK');
  assert.equal(BalanceEngine.getDeaTierLabel(75), 'STAKEOUT');
  assert.equal(BalanceEngine.getDeaTierLabel(100), 'IMPOUND');

  assert.equal(BalanceEngine.applyOvernightHeatDecay(34.5), 26.5);
  assert.equal(BalanceEngine.applyOvernightHeatDecay(5.0), 0);

  const impoundStandard = BalanceEngine.calculateImpoundResult(800, false);
  assert.equal(impoundStandard.seizedCash, 400);
  assert.equal(impoundStandard.remainingCash, 400);
  assert.equal(impoundStandard.resetHeat, 40);

  const impoundWithHuell = BalanceEngine.calculateImpoundResult(800, true);
  assert.equal(impoundWithHuell.seizedCash, 200);
  assert.equal(impoundWithHuell.remainingCash, 600);
  assert.equal(impoundWithHuell.resetHeat, 40);
});

test('Part 2 ASAC Hank Spot Check pass/fail and Junkyard Stray Cat +5s bonus', () => {
  assert.equal(BalanceEngine.getHankSpotCheckDuration([]), 25);
  assert.equal(BalanceEngine.getHankSpotCheckDuration(['junkyard_cat']), 30);

  const pass = BalanceEngine.calculateHankCheckOutcome(false);
  assert.equal(pass.passed, true);
  assert.equal(pass.cashPenalty, 0);
  assert.equal(pass.turfPenalty, 0);

  const bust = BalanceEngine.calculateHankCheckOutcome(true);
  assert.equal(bust.passed, false);
  assert.equal(bust.cashPenalty, 250);
  assert.equal(bust.turfPenalty, 15.0);
});

test('Part 2 Tio Bell Rush 2x decay, Gothic Latte -25% decay/+35% tips, and Ricin-amon freeze', () => {
  const baseDecay = BalanceEngine.calculateWithdrawalDecayRate(2.0, [], false);
  const bellDecay = BalanceEngine.calculateWithdrawalDecayRate(2.0, [], false, { bellRushActive: true });
  const gothicDecay = BalanceEngine.calculateWithdrawalDecayRate(2.0, [], false, { gothicLatteBuffActive: true });
  const frozenDecay = BalanceEngine.calculateWithdrawalDecayRate(2.0, [], false, {
    bellRushActive: true,
    withdrawalFrozen: true,
  });

  assert.equal(bellDecay, baseDecay * 2);
  assert.equal(gothicDecay, baseDecay * 0.75);
  assert.equal(frozenDecay, 0);

  const ricinCup: CupDraft = {
    bean: 'cartel_reserve',
    doubleShot: false,
    water: 'distilled_h2o',
    brewed: true,
    brewTempC: 94,
    burntSludge: false,
    milk: 'whole_milk',
    reagent: 'ricin_amon',
    reagentDrops: 1,
    edible: null,
  };
  const normalEval = BalanceEngine.calculateCup({
    cup: ricinCup,
    customer: null,
    stageId: 3,
    streak: 0,
    companions: [],
    hypeFrenzyActive: false,
    deaHeat: 0,
    gothicLatteBuffActive: false,
  });
  const gothicEval = BalanceEngine.calculateCup({
    cup: ricinCup,
    customer: null,
    stageId: 3,
    streak: 0,
    companions: [],
    hypeFrenzyActive: false,
    deaHeat: 0,
    gothicLatteBuffActive: true,
  });
  const suvHeatEval = BalanceEngine.calculateCup({
    cup: ricinCup,
    customer: null,
    stageId: 3,
    streak: 0,
    companions: [],
    hypeFrenzyActive: false,
    deaHeat: 35,
    gothicLatteBuffActive: false,
  });

  assert.equal(normalEval.freezesWithdrawal, true);
  assert.ok(gothicEval.tipBonus > normalEval.tipBonus);
  assert.ok(suvHeatEval.tipBonus <= normalEval.tipBonus);
});

test('Part 2 Salamancafe Twins 5.0s dual-sync pass and Tamper-Axe failure', () => {
  const synced = BalanceEngine.evaluateTwinsDualSync({
    firstCupPurity: 88,
    secondCupPurity: 92,
    elapsedBetweenCupsSec: 4.2,
    hadChiliP: false,
    hadBurnt: false,
  });
  assert.equal(synced.passed, true);
  assert.equal(synced.cashReward, 220);
  assert.equal(synced.turfDelta, 12.0);
  assert.equal(synced.wipesQueue, false);

  const tooSlow = BalanceEngine.evaluateTwinsDualSync({
    firstCupPurity: 90,
    secondCupPurity: 90,
    elapsedBetweenCupsSec: 5.4,
    hadChiliP: false,
    hadBurnt: false,
  });
  assert.equal(tooSlow.passed, false);
  assert.equal(tooSlow.turfDelta, -12.0);
  assert.equal(tooSlow.wipesQueue, true);

  const chiliPenalty = BalanceEngine.evaluateTwinsDualSync({
    firstCupPurity: 90,
    secondCupPurity: 90,
    elapsedBetweenCupsSec: 2.0,
    hadChiliP: true,
    hadBurnt: false,
  });
  assert.equal(chiliPenalty.passed, false);
  assert.equal(chiliPenalty.wipesQueue, true);
});

test('Secret developer cheat verifier matches exact salted SHA-256 code and unlocks full sandbox', () => {
  // Known NIST SHA-256 test vector check
  assert.equal(
    sha256Hex('abc'),
    'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
  );

  const secret = ['BBC', '991', 'PURE'].join('');
  assert.equal(isSecretUnlockCodeMatch(secret), true);
  assert.equal(isSecretUnlockCodeMatch(`WASD${secret.toLowerCase()}`), true);
  assert.equal(isSecretUnlockCodeMatch('BBC991PURX'), false);
  assert.equal(isSecretUnlockCodeMatch('HEISENBREW'), false);
  assert.equal(isSecretUnlockCodeMatch('SHORT'), false);

  const fresh = createDefaultSave();
  const unlocked = applyDevFullUnlock(fresh);
  assert.equal(unlocked.highestUnlockedStage, 4);
  assert.equal(unlocked.freeplayMode, true);
  assert.equal(unlocked.part1Completed, true);
  assert.equal(unlocked.part2Completed, true);
  assert.equal(unlocked.usedDevTools, true);
  assert.equal(unlocked.cash, 5000);
  assert.equal(unlocked.turfByStage[1], 100);
  assert.equal(unlocked.turfByStage[2], 100);
  assert.equal(unlocked.turfByStage[3], 100);
  assert.equal(unlocked.turfByStage[4], 100);
  assert.equal(unlocked.companions.length, 5);
  assert.ok(unlocked.unlockedItems.includes('blue_syrup'));
  assert.ok(unlocked.unlockedItems.includes('ricin_amon'));
  assert.ok(unlocked.unlockedItems.includes('madrigal_origin'));
  assert.equal(unlocked.inventory.blue_syrup, 30);
  assert.equal(unlocked.inventory.ricin_amon, 20);
});

test('Phase 5: FPSMonitor dynamic resolution steps cleanly with hysteresis and SaveManager migrates visual toggles', () => {
  const monitor = new FPSMonitor();
  // Simulate 2.1s at 33 FPS (< 44 FPS threshold) -> steps down 1.00 -> 0.95
  let scale = 1.0;
  for (let i = 0; i < 70; i++) {
    scale = monitor.updateDynamicResolution(0.03, true, true);
  }
  assert.equal(scale, 0.95);

  // Immediately simulate another 2.0s at 33 FPS inside 2.5s cooldown -> must hold at 0.95
  for (let i = 0; i < 67; i++) {
    scale = monitor.updateDynamicResolution(0.03, true, true);
  }
  assert.equal(scale, 0.95);

  // Simulate 3.0s at 62 FPS (> 57 FPS after cooldown expires) -> steps back up to 1.00
  for (let i = 0; i < 190; i++) {
    scale = monitor.updateDynamicResolution(0.016, true, true);
  }
  assert.equal(scale, 1.0);

  // Disabling dynamic res snaps straight to 1.0
  assert.equal(monitor.updateDynamicResolution(0.03, false, true), 1.0);

  // Legacy save without Phase 5 visual keys migrates cleanly with all toggles defaulted to true
  const defaults = createDefaultSave();
  const migrated = SaveManager.migrate(
    {
      saveVersion: 1,
      settings: {
        graphicsPreset: 'HIGH',
        masterVolume: 0.5,
        bgmVolume: 0.4,
        sfxVolume: 0.7,
        muted: false,
        bloomEnabled: true,
        vignetteEnabled: false,
        walterOutfit: 'olive',
        jesseAutoPrep: true,
        hapticsEnabled: true,
      } as unknown as SaveDataV1['settings'],
    },
    defaults
  );
  assert.equal(migrated.settings.vignetteEnabled, false);
  assert.equal(migrated.settings.aoEnabled, true);
  assert.equal(migrated.settings.ssrEnabled, true);
  assert.equal(migrated.settings.colorGradingEnabled, true);
  assert.equal(migrated.settings.filmGrainEnabled, true);
  assert.equal(migrated.settings.dofEnabled, true);
  assert.equal(migrated.settings.dynamicResEnabled, true);
  assert.equal(migrated.settings.volumetricsEnabled, true);
});





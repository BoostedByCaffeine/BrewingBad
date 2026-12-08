import test from 'node:test';
import assert from 'node:assert/strict';
import { BalanceEngine } from './BalanceEngine';
import { EventDirector } from '../core/EventDirector';
import { createDefaultSave, SaveManager } from '../core/SaveManager';
import type { ActiveCustomerSnapshot, CupDraft } from '../types';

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

test('SaveManager preserves forward-compatible v1->v4 keys', () => {
  const defaults = createDefaultSave();
  const migrated = SaveManager.migrate({ cash: 500, usedDevTools: true }, defaults);
  assert.equal(migrated.saveVersion, 1);
  assert.equal(migrated.cash, 500);
  assert.equal(migrated.usedDevTools, true);
  assert.equal(migrated.deaHeat, 0);
  assert.equal(migrated.hasCarWash, false);
  assert.equal(migrated.hasHuell, false);
  assert.equal(migrated.hasEspressoTurret, false);
});

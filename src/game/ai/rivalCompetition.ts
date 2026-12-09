export interface RivalCompetitionInput {
  avgPurity: number; // 0..99.1 (recent shift average, default 65 when 0 cups served)
  streak: number;
  rvQueueLength: number;
  krazyQueueLength: number;
  krazyPromoActive: boolean;
  turfPercent: number;
}

export interface ShopAttractionResult {
  playerScore: number;
  rivalScore: number;
  playerShare: number; // 0.15..0.88 probability a new pedestrian picks player RV
  poachChance: number; // 0..0.85 probability a Krazy Cake shopper defects on great serve
}

/**
 * Computes live tug-of-war attraction between Walter's RV and Krazy-Bake's Krazy Cake shack.
 * Pure deterministic math (zero Three.js dependencies) for direct unit testing.
 */
export function evaluateShopAttraction(input: RivalCompetitionInput): ShopAttractionResult {
  const effectivePurity = input.avgPurity > 0 ? input.avgPurity : 62;
  const purityBonus = (effectivePurity - 55) * 0.9; // -50 to +40
  const streakBonus = Math.min(28, input.streak * 6.5);
  const rvWaitPenalty = Math.max(0, input.rvQueueLength - 1) * 14;
  const turfMomentum = (input.turfPercent - 35) * 0.22;

  const playerScore = Math.max(15, 52 + purityBonus + streakBonus + turfMomentum - rvWaitPenalty);

  const promoBoost = input.krazyPromoActive ? 24 : 0;
  const krazyWaitPenalty = Math.max(0, input.krazyQueueLength - 2) * 12;
  const rivalScore = Math.max(18, 48 + promoBoost - krazyWaitPenalty - Math.max(0, input.turfPercent - 60) * 0.3);

  const rawShare = playerScore / (playerScore + rivalScore);
  const playerShare = Math.max(0.15, Math.min(0.88, Math.round(rawShare * 1000) / 1000));

  const poachBase =
    effectivePurity >= 85
      ? 0.55 + Math.min(0.3, input.streak * 0.08)
      : effectivePurity >= 72
        ? 0.28 + Math.min(0.22, input.streak * 0.06)
        : 0.08;
  const poachChance = Math.max(0, Math.min(0.85, Math.round((poachBase - (input.krazyPromoActive ? 0.12 : 0)) * 1000) / 1000));

  return {
    playerScore: Math.round(playerScore * 10) / 10,
    rivalScore: Math.round(rivalScore * 10) / 10,
    playerShare,
    poachChance,
  };
}

/**
 * Decides whether an arriving desert pedestrian queues at the player's RV or Krazy Cake.
 */
export function decideCustomerShopChoice(
  input: RivalCompetitionInput,
  roll: number
): 'rv' | 'krazy_cake' {
  // Never starve Krazy Cake completely when he has 0 shoppers and promo is running
  const { playerShare } = evaluateShopAttraction(input);
  return roll <= playerShare ? 'rv' : 'krazy_cake';
}

/**
 * Computes modest, fair Turf pushback whenever Krazy-Bake completes a sale at his shack.
 * Keeps turf competition tangible while never dropping below 0 or reverting a 100% victory.
 */
export function calculateRivalSaleTurfDrain(currentTurf: number, krazyPromoActive: boolean): number {
  if (currentTurf <= 0 || currentTurf >= 100) return 0;
  const drain = krazyPromoActive ? 0.9 : 0.5;
  return Math.min(currentTurf, drain);
}

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applySpinSliceReward,
  calculateRoundRewards,
  claimDailyReward,
  consumeSpinAttempt,
  createDefaultSave,
  evaluateCharge,
  formatCountdown,
  getArenaTheme,
  getBotProfile,
  getDailyStatus,
  getUpgradeCost,
  getUpgradeStats,
  hasAvailableSpin,
  isOffBridge,
  msUntilMidnight,
  purchaseOrEquipSkin,
  purchaseUpgrade,
  sanitizeSave,
  SPIN_SLICES,
} from './rules';

test('upgrade costs and stat scaling match spec', () => {
  assert.equal(getUpgradeCost('power', 1), 50);
  assert.equal(getUpgradeCost('chargeSpeed', 1), 60);
  assert.equal(getUpgradeCost('grip', 1), 75);
  assert.equal(getUpgradeCost('coinMult', 1), 80);
  assert.equal(getUpgradeCost('power', 5), null);

  let save = createDefaultSave();
  save = { ...save, coins: 100 };
  save = purchaseUpgrade(save, 'power');
  assert.equal(save.upgrades.power, 2);
  assert.equal(save.coins, 50);

  const stats = getUpgradeStats({ power: 5, chargeSpeed: 5, grip: 5, coinMult: 5 });
  assert.ok(stats.slapPowerMult > 1.8);
  assert.ok(stats.chargeSpeedMult > 1.7);
  assert.ok(stats.gripKnockbackScale < 0.55);
  assert.equal(stats.coinMultiplier, 1.8);
});

test('cannot buy upgrade without enough coins or past max level', () => {
  const broke = { ...createDefaultSave(), coins: 10 };
  const after = purchaseUpgrade(broke, 'power');
  assert.equal(after.upgrades.power, 1);
  assert.equal(after.coins, 10);

  const maxed = {
    ...createDefaultSave(),
    coins: 9999,
    upgrades: { power: 5, chargeSpeed: 1, grip: 1, coinMult: 1 },
  };
  assert.equal(purchaseUpgrade(maxed, 'power').upgrades.power, 5);
  assert.equal(purchaseUpgrade(maxed, 'power').coins, 9999);
});

test('skin purchase and equip updates owned list and equipped skin', () => {
  const save = { ...createDefaultSave(), coins: 200 };
  const bought = purchaseOrEquipSkin(save, 'golden');
  assert.equal(bought.coins, 50);
  assert.equal(bought.equippedSkin, 'golden');
  assert.ok(bought.ownedSkins.includes('golden'));

  const switchedBack = purchaseOrEquipSkin(bought, 'classic');
  assert.equal(switchedBack.equippedSkin, 'classic');
  assert.equal(switchedBack.coins, 50);
});

test('daily login streak progresses and resets countdown', () => {
  const day1 = new Date(2026, 4, 10, 14, 30, 0);
  const save0 = createDefaultSave();
  assert.equal(getDailyStatus(save0, day1).canClaim, true);
  assert.equal(getDailyStatus(save0, day1).rewardAmount, 50);

  const res1 = claimDailyReward(save0, day1);
  assert.ok(res1);
  assert.equal(res1.reward, 50);
  assert.equal(res1.save.dailyStreak, 1);
  assert.equal(getDailyStatus(res1.save, day1).canClaim, false);

  const day2 = new Date(2026, 4, 11, 9, 0, 0);
  const res2 = claimDailyReward(res1.save, day2);
  assert.ok(res2);
  assert.equal(res2.reward, 75);
  assert.equal(res2.save.dailyStreak, 2);

  const ms = msUntilMidnight(new Date(2026, 4, 11, 23, 59, 30));
  assert.equal(formatCountdown(ms), '00:00:30');
});

test('lucky spin consumes daily spin, bonus spins, and applies rewards', () => {
  const now = new Date(2026, 4, 10, 12, 0, 0);
  let save = createDefaultSave();
  assert.equal(hasAvailableSpin(save, now), true);

  const attempt1 = consumeSpinAttempt(save, now);
  assert.ok(attempt1);
  assert.equal(attempt1.usedBonus, false);
  save = attempt1.save;
  assert.equal(hasAvailableSpin(save, now), false);

  const freeSlice = SPIN_SLICES.find((s) => s.kind === 'freeSpin')!;
  save = applySpinSliceReward(save, freeSlice);
  assert.equal(save.bonusSpins, 1);
  assert.equal(hasAvailableSpin(save, now), true);

  const attempt2 = consumeSpinAttempt(save, now);
  assert.ok(attempt2);
  assert.equal(attempt2.usedBonus, true);
  save = attempt2.save;

  const doubleSlice = SPIN_SLICES.find((s) => s.kind === 'doubleNextWin')!;
  save = applySpinSliceReward(save, doubleSlice);
  assert.equal(save.doubleNextWin, true);
});

test('round reward breakdown calculates critical, dodge, boss, multiplier and 2x buff', () => {
  const reward = calculateRoundRewards({
    round: 5,
    isBoss: true,
    criticalHits: 2,
    cleanDodges: 3,
    coinMultLevel: 2, // 1.2x
    doubleNextWin: true, // 2.4x total
  });
  // base 25 + wave 25 + crit 20 + dodge 15 + boss 100 = 185 * 2.4 = 444
  assert.equal(reward.subtotal, 185);
  assert.equal(reward.total, 444);
  assert.equal(reward.doubleBuffApplied, true);
});

test('bot archetypes and arena themes cycle correctly', () => {
  assert.equal(getBotProfile(1).archetype, 'rookie');
  assert.equal(getBotProfile(2).archetype, 'ninja');
  assert.equal(getBotProfile(3).archetype, 'sumo');
  assert.equal(getBotProfile(5).isBoss, true);
  assert.equal(getBotProfile(5).archetype, 'boss');

  assert.equal(getArenaTheme(1).id, 'sky');
  assert.equal(getArenaTheme(2).id, 'lava');
  assert.equal(getArenaTheme(3).id, 'cyber');
  assert.equal(getArenaTheme(4).id, 'sunset');
  assert.equal(getArenaTheme(5).id, 'sky');
});

test('charge evaluation and bridge boundary checks', () => {
  assert.equal(evaluateCharge(0.2).zone, 'weak');
  assert.equal(evaluateCharge(0.55).zone, 'solid');
  assert.equal(evaluateCharge(0.8).isCritical, true);
  assert.equal(evaluateCharge(0.95).isMaxPower, true);

  assert.equal(isOffBridge(0, 0), false);
  assert.equal(isOffBridge(0, 9.5), true);
  assert.equal(isOffBridge(3.1, 0), true);
});

test('sanitizeSave recovers gracefully from malformed data', () => {
  const recovered = sanitizeSave({ coins: -50, upgrades: { power: 99, grip: 'bad' }, ownedSkins: ['fake'] });
  assert.equal(recovered.coins, 0);
  assert.equal(recovered.upgrades.power, 5);
  assert.equal(recovered.upgrades.grip, 1);
  assert.deepEqual(recovered.ownedSkins, ['classic']);
  assert.equal(recovered.equippedSkin, 'classic');
});

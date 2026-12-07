// Biến thể của lượt chơi: vài điều kiện ngẫu nhiên làm màn khó hơn, đổi lại thưởng nhiều hơn.
// Số liệu ở config.json → mutators. Hiệu ứng được gộp một lần thành object `mut` mà Game đọc ở nhiều chỗ.

// Bốc `count` biến thể khác nhau. rng là RNG riêng (không dùng RNG của trận để không đổi diễn biến cũ).
export function rollMutators(rng, cfg, count) {
  const pool = [...cfg.mutators.list];
  const out = [];
  for (let i = 0; i < count && pool.length; i++) out.push(pool.splice(rng.int(0, pool.length - 1), 1)[0]);
  return out;
}

// Số biến thể theo trọng số countWeights (1, 2 hoặc 3 biến thể).
export function rollCount(rng, cfg) {
  const w = cfg.mutators.countWeights;
  const r = rng.next() * w.reduce((a, b) => a + b, 0);
  let acc = 0;
  for (let i = 0; i < w.length; i++) { acc += w[i]; if (r < acc) return i + 1; }
  return w.length;
}

// Gộp hiệu ứng của danh sách biến thể.
export function mutatorEffects(list, cfg) {
  const m = { hp: 1, speed: 1, dmg: 1, horde: 1, eliteChance: 0, resist: 0, noPotions: false, manaRegen: 1, taken: 1, volatileChance: 0, volatile: null, regen: 0, reward: 0 };
  for (const x of list) {
    if (x.hpMult) m.hp *= x.hpMult;
    if (x.speedMult) m.speed *= x.speedMult;
    if (x.dmgMult) m.dmg *= x.dmgMult;
    if (x.hordeMult) m.horde *= x.hordeMult;
    if (x.eliteChance) m.eliteChance += x.eliteChance;
    if (x.resist) m.resist += x.resist;
    if (x.noPotions) m.noPotions = true;
    if (x.manaRegenMult) m.manaRegen *= x.manaRegenMult;
    if (x.damageTakenMult) m.taken *= x.damageTakenMult;
    if (x.volatileChance) { m.volatileChance += x.volatileChance; m.volatile = x.volatile; }
    if (x.regenPct) m.regen += x.regenPct;
    m.reward += x.reward || 0;
  }
  m.reward = Math.min(m.reward, cfg.mutators.rewardCap ?? 1);
  return m;
}

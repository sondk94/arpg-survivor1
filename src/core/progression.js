// Nhân vật vĩnh viễn: cấp, kinh nghiệm, thuộc tính, kỹ năng, ô kỹ năng, đồ đạc. Dùng chung cho game, giao diện và bot.
import { sumGear } from './items.js';

export const ATTRS = ['str', 'dex', 'vit', 'ene'];
export const ELEMENTS = ['fire', 'cold', 'lightning'];

// Giá trị tham số kỹ năng theo cấp: số cố định hoặc { base, perLevel }.
export function lv(param, level) {
  if (typeof param === 'number') return param;
  return param.base + param.perLevel * (level - 1);
}

// Khoảng sát thương một đòn, kèm sát thương vật lý cộng thẳng từ Sức mạnh cộng thêm (chỉ kỹ năng vật lý).
// Sát thương cộng thẳng mỗi đòn: Sức mạnh cộng thêm cho kỹ năng vật lý, Năng lượng cộng thêm cho kỹ năng phép,
// nhân hệ số flatScale của từng kỹ năng (kỹ năng đánh nhanh, nhiều đòn nhỏ nhận ít hơn).
export function flatFor(skill, stats, scaleKey = 'flatScale') {
  if (!stats) return 0;
  const base = skill.summon ? stats.summonFlat || 0 : skill.element === 'physical' ? stats.physFlat || 0 : stats.spellFlat || 0;
  return base * (skill[scaleKey] ?? 1);
}

// Loại vũ khí cộng sát thương cơ bản cho kỹ năng: cận chiến → kỹ năng vật lý, phép → kỹ năng phép, vật tổ → thú.
export function weaponKindFor(skill) {
  return skill.summon ? 'totem' : skill.element === 'physical' ? 'melee' : 'caster';
}

// Sát thương cơ bản của vũ khí đang cầm cộng vào một đòn của kỹ năng (đã nhân flatScale). [min, max]
export function weaponFlat(skill, stats, scaleKey = 'flatScale') {
  const w = stats?.weapon;
  if (!w || w.kind !== weaponKindFor(skill)) return [0, 0];
  const fs = skill[scaleKey] ?? 1;
  // Dòng "+sát thương vật lý mỗi đòn" của vũ khí cận chiến cộng chung vào phần vật lý.
  const add = w.kind === 'melee' ? stats.adds?.physical || 0 : 0;
  return [(w.min + add) * fs, (w.max + add) * fs];
}

// Phần cộng thẳng theo giây cho vùng sát thương (Bão Tuyết, Tường Lửa, Động Đất, Bầy Ong…): thuộc tính + trung bình vũ khí.
export function dpsFlat(skill, stats, scaleKey = 'flatScale') {
  const [a, b] = weaponFlat(skill, stats, scaleKey);
  return flatFor(skill, stats, scaleKey) + (a + b) / 2;
}

export function hitRange(skill, level, stats) {
  const [a, b] = damageRange(skill, level);
  const f = flatFor(skill, stats);
  const [wa, wb] = weaponFlat(skill, stats);
  return [a + f + wa, b + f + wb];
}

// Sát thương cơ bản của một vũ khí: theo loại vũ khí × sức mạnh theo cấp đồ × (1 + % sát thương vũ khí).
export function weaponDamage(item, data) {
  const base = item && data.items.basesById[item.base];
  if (!base || !base.damage) return null;
  const m = (item.power || 1) * (1 + (item.stats?.weaponDmgPct || 0) / 100);
  return { kind: base.weaponKind, min: Math.round(base.damage[0] * m * 10) / 10, max: Math.round(base.damage[1] * m * 10) / 10 };
}

export function damageRange(skill, level) {
  const d = skill.damage;
  const k = level - 1;
  const pMin = d.perLevelMin ?? d.perLevel ?? 0;
  const pMax = d.perLevelMax ?? d.perLevel ?? 0;
  return [d.min + pMin * k, d.max + pMax * k];
}

export function xpToNext(level, cfg) {
  return Math.round(cfg.xp.base * Math.pow(level, cfg.xp.exp));
}

export function unlockLevel(skill, cfg) {
  return cfg.testMode ? skill.unlockTest : skill.unlock;
}

// Lớp nhân vật và thông số cơ bản (config.player, ghi đè bởi classes.json).
export function getClass(ch, data) {
  return data.classes[ch.classId] || data.classList[0];
}
export function playerCfg(ch, data) {
  return { ...data.config.player, ...(getClass(ch, data).player || {}) };
}
export function classTrees(ch, data) {
  return getClass(ch, data).trees;
}

let charSeq = 0;
export function createCharacter(data, classId = data.classList[0].id, name = '') {
  const p = data.config.player;
  const cls = data.classes[classId] || data.classList[0];
  const ch = {
    version: 1,
    uid: `c${Date.now().toString(36)}${(charSeq++).toString(36)}${Math.floor(Math.random() * 1e6).toString(36)}`,
    name: name || cls.short,
    classId: cls.id,
    level: 1,
    xp: 0,
    attrs: { ...(cls.startAttributes || p.startAttributes) },
    attrPoints: p.startAttrPoints || 0,
    skillPoints: p.startSkillPoints || 0,
    skills: {},
    slots: new Array(p.maxSlots).fill(null),
    gold: 0,
    inventory: new Array(data.items.inventorySize).fill(null),
    equipment: Object.fromEntries(data.items.slots.map((s) => [s.id, null])),
    runs: 0,
    deaths: 0,
    clears: 0,
    mapDeaths: {},
    mapProgress: 0, // số màn đã qua ở độ khó Bình thường (hạ boss màn i thì mở màn i+1)
    mapClears: {},
    diffProgress: {}, // số màn đã qua ở Ác mộng / Địa ngục
    records: {}, // kỷ lục thời gian hạ boss: { "normal:1-1": giây }
    shards: 0, // mảnh (nguyên liệu lò chế)
    lootFilter: { normal: 'pick', magicMinLevel: 0, makeRoom: false }, // bộ lọc nhặt đồ
    buyback: [], // 10 món vừa bán gần nhất (mua lại được)
    overflow: [], // túi tạm: đồ từ rương thưởng khi kho đầy
    endless: { best: 0, bestTime: 0 }, // Vô Tận: tầng cao nhất đã hạ boss
    mutatorsOn: false, // bật biến thể ngẫu nhiên cho lượt chơi thường
  };
  applyStartSkills(ch, data);
  return ch;
}

function applyStartSkills(ch, data) {
  for (const [id, l] of Object.entries(data.config.player.startSkills || {})) {
    ch.skills[id] = l;
    if (data.skills[id].type === 'active') {
      const free = ch.slots.indexOf(null);
      if (free >= 0) ch.slots[free] = id;
    }
  }
}

export function totalAttrs(ch, gear, data) {
  const g = gear || sumGear(ch, data).stats;
  const o = {};
  for (const k of ATTRS) o[k] = ch.attrs[k] + (g[k] || 0);
  return o;
}

// Chỉ số cộng thêm từ kỹ năng bị động (theo cấp hiệu lực).
function passiveBonuses(ch, data, skillBonus) {
  const o = { crit: 0, critMult: 0, armor: 0, resAll: 0, hpRegen: 0, leech: 0, summonDmg: 0, summonHp: 0, summonArmor: 0, summonRes: 0, summonCrit: 0, flyingDmg: 0 };
  for (const [id, base] of Object.entries(ch.skills)) {
    const sk = data.skills[id];
    if (!sk || sk.type !== 'passive' || !base) continue;
    const l = Math.min(skillCap(sk, data), base + (skillBonus[sk.tree] || 0) + (skillBonus.all || 0));
    if (sk.critPerLevel) o.crit += sk.critPerLevel * l;
    if (sk.critMultPerLevel) o.critMult += sk.critMultPerLevel * l;
    if (sk.armor) o.armor += lv(sk.armor, l);
    if (sk.resAllPerLevel) o.resAll += sk.resAllPerLevel * l;
    if (sk.hpRegen) o.hpRegen += lv(sk.hpRegen, l);
    if (sk.leech) o.leech += lv(sk.leech, l);
    // Bị động của Triệu hồi sư.
    if (sk.summonDmgPct) o.summonDmg += sk.summonDmgPct * l;
    if (sk.summonHpPct) o.summonHp += sk.summonHpPct * l;
    if (sk.summonArmor) o.summonArmor += lv(sk.summonArmor, l);
    if (sk.summonResistPerLevel) o.summonRes += sk.summonResistPerLevel * l;
    if (sk.summonCritPerLevel) o.summonCrit += sk.summonCritPerLevel * l;
    if (sk.flyingDmgPct) o.flyingDmg += sk.flyingDmgPct * l;
  }
  return o;
}

export function computeStats(ch, data) {
  const c = data.config;
  const p = playerCfg(ch, data);
  const a = c.attributes;
  const gear = sumGear(ch, data);
  const g = gear.stats;
  const at = totalAttrs(ch, g);
  const pct = (k) => (g[k] || 0) / 100;
  const maxHp = p.baseHp + at.vit * (p.hpPerVit ?? a.vit.hp) + ch.level * p.hpPerLevel + (g.maxHp || 0);
  const maxMana = p.baseMana + at.ene * (p.manaPerEne ?? a.ene.mana) + ch.level * p.manaPerLevel + (g.maxMana || 0);
  const skillBonus = { all: g.allSkills || 0 };
  for (const t of data.trees) skillBonus[t.id] = g[`${t.id}Skills`] || 0;
  const pb = passiveBonuses(ch, data, skillBonus);
  const start0 = getClass(ch, data).startAttributes || p.startAttributes || {};
  // Kháng mọi loại của lớp (Pháp sư 15%) + theo Năng lượng cộng thêm (Pháp sư +1% mỗi 10 điểm).
  const classRes = (p.classResist || 0) + Math.max(0, at.ene - (start0.ene ?? 0)) * (p.resistPerEne || 0);
  const resAll = pct('resAll') + pb.resAll + classRes;
  const start = getClass(ch, data).startAttributes || p.startAttributes || {};
  const extraEne = Math.max(0, at.ene - (start.ene ?? 0));
  const st = {
    attrs: at,
    maxHp,
    maxMana,
    manaRegen: maxMana * p.manaRegenPct * (1 + pct('manaRegenPct')),
    hpRegen: maxHp * (p.hpRegenPct + pb.hpRegen + pct('hpRegenPct')),
    cdSpeed: 1 + at.dex * a.dex.cdSpeedPct + pct('cdSpeedPct'),
    dodge: Math.min(c.caps.dodge, at.dex * a.dex.dodgePct),
    physDmgPct: at.str * a.str.physDmgPct + pct('physDmgPct'),
    // +1 sát thương vật lý mỗi đòn cho mỗi điểm Sức mạnh vượt mức khởi đầu của lớp (từ điểm cộng và từ đồ).
    physFlat: Math.max(0, at.str - (start.str ?? 0)) * (a.str.physFlatPerPoint || 0),
    // +1 sát thương phép mỗi đòn cho mỗi điểm Năng lượng vượt mức khởi đầu của lớp.
    spellFlat: extraEne * (a.ene.spellFlatPerPoint || 0),
    // Vật triệu hồi: +1 sát thương mỗi đòn và +1% máu cho mỗi điểm Năng lượng cộng thêm.
    summonFlat: extraEne * (a.ene.summonFlatPerPoint || 0),
    summonDmgPct: at.ene * a.ene.spellDmgPct + pct('summonDmgPct') + pb.summonDmg,
    summonHpMult: 1 + extraEne * (a.ene.summonHpPctPerPoint || 0) + pct('summonHpPct') + pb.summonHp,
    summonArmor: pb.summonArmor,
    summonResist: pb.summonRes,
    summonCrit: pb.summonCrit + pct('summonCritPct'),
    summonExtra: g.summonExtra || 0, // +1 con mỗi loại thú (bộ SSR Vua Muôn Thú)
    specials: gear.specials || {}, // hiệu ứng bộ SSR đang kích hoạt, theo id
    // Vũ khí đang cầm (đủ yêu cầu): sát thương cơ bản; các dòng cộng thẳng mỗi đòn của vũ khí cận chiến.
    weapon: ch.equipment?.weapon && !gear.inactive.includes('weapon') ? weaponDamage(ch.equipment.weapon, data) : null,
    adds: { physical: g.addPhys || 0, fire: g.addFire || 0, cold: g.addCold || 0, lightning: g.addLightning || 0 },
    flyingDmgPct: pb.flyingDmg,
    spellDmgPct: at.ene * a.ene.spellDmgPct + pct('spellDmgPct'),
    elemDmgPct: { fire: pct('fireDmgPct'), cold: pct('coldDmgPct'), lightning: pct('lightningDmgPct') },
    // +% sát thương lên tinh anh và trùm nhỏ theo nguyên tố (mặc định của nhánh + từ đồ).
    eliteDmgPct: { lightning: (c.eliteDmgBonus?.lightning || 0) + pct('lightningEliteDmgPct') },
    skillBonus,
    moveSpeed: p.moveSpeed * (1 + pct('moveSpeedPct')),
    pickupRadius: p.pickupRadius * (1 + pct('pickupPct')),
    critChance: p.critChance + pct('critChance') + pb.crit,
    critMult: p.critMult + pb.critMult,
    // Chiến Binh: tổng giáp ×1,5 (classes.json → player.armorMult).
    armor: Math.round(((p.baseArmor || 0) + (g.armor || 0) + pb.armor) * (p.armorMult || 1) * (1 + pct('armorPct'))),
    // Hút máu: bị động (Chiến Binh) + dòng "Hút % sát thương thành máu" trên đồ, tối đa caps.leech (Chiến Binh 30%).
    leech: Math.min(p.leechCap ?? c.caps.leech ?? 1, pb.leech + pct('leechPct')),
    resist: {
      fire: pct('resFire') + resAll,
      cold: pct('resCold') + resAll,
      lightning: pct('resLightning') + resAll,
      poison: pct('resPoison') + resAll,
    },
    hpOnKill: g.hpOnKill || 0,
    freezeHitsReduce: g.freezeHits || 0,
    inactiveGear: gear.inactive,
    sets: gear.sets,
  };
  applyUltimatePassive(st, ch, data);
  return st;
}

// Phần thường trực của tuyệt kỹ cộng vào chỉ số (các phần còn lại xử lý trong trận, xem ultimates.js).
function applyUltimatePassive(st, ch, data) {
  const u = ultimateOf(ch, data);
  st.ultimate = u ? u.id : null;
  if (!u) return;
  const pv = u.passive || {};
  if (pv.fireDmgPct) st.elemDmgPct.fire += pv.fireDmgPct;
  if (pv.physDmgPct) st.physDmgPct += pv.physDmgPct;
  if (pv.leech) st.leech += pv.leech; // vượt trần hút máu
  if (pv.flyingDmgPct) st.flyingDmgPct += pv.flyingDmgPct;
}

// Cấp hiệu lực = điểm đã cộng + cấp cộng từ đồ (chỉ với kỹ năng đã học, giống Diablo 2).
export function skillLevel(ch, id, data, stats) {
  const base = ch.skills[id] || 0;
  if (!base) return 0;
  const sk = data.skills[id];
  if (sk.type === 'ultimate') return 1; // tuyệt kỹ luôn cấp 1, không nhận +cấp từ đồ
  const b = stats ? stats.skillBonus : { all: 0 };
  return Math.min(skillCap(sk, data), base + (b[sk.tree] || 0) + (b.all || 0));
}

// Trần cấp hiệu lực: cấp tối đa + capAboveMax (mặc định 15 → cấp 35).
export function skillCap(sk, data) {
  return sk.maxLevel + (data.config.skillLevels?.capAboveMax ?? 10);
}

// Thưởng vượt cấp: mỗi cấp hiệu lực trên cấp tối đa cộng thêm overMaxDmgPct sát thương cho chính kỹ năng đó.
export function overLevelPct(ch, skill, data, stats) {
  const per = data.config.skillLevels?.overMaxDmgPct || 0;
  if (!per || !skill.maxLevel) return 0;
  return Math.max(0, skillLevel(ch, skill.id, data, stats) - skill.maxLevel) * per;
}

// %Synergy: chỉ tính điểm đã cộng thật (không tính cấp từ đồ).
export function synergyPct(ch, skill) {
  let s = 0;
  for (const syn of skill.synergies || []) s += (ch.skills[syn.from] || 0) * syn.pct;
  return s;
}

// %Bị động theo nguyên tố (Thông Thạo Lửa/Băng/Sét), theo cấp hiệu lực.
export function passivePct(ch, element, data, stats) {
  let s = 0;
  for (const sk of data.skillList) {
    if (sk.type !== 'passive' || !sk.dmgPct || element !== sk.element) continue;
    s += skillLevel(ch, sk.id, data, stats) * sk.dmgPct;
  }
  return s;
}

// Hệ số nhân sát thương: 1 + %Thuộc tính + %Synergy + %Bị động + %Đồ (cộng dồn trước rồi mới nhân).
export function damageMult(ch, skill, stats, data) {
  // Vật lý tăng theo Sức mạnh (+% sát thương vật lý), phép tăng theo Năng lượng (+% sát thương phép).
  // Kỹ năng triệu hồi dùng %sát thương vật triệu hồi (Năng lượng, đồ, bị động); thú bay cộng thêm Thông Thạo Hoang Dã.
  if (skill.summon) {
    const fly = skill.flying || skill.minion?.flying ? stats.flyingDmgPct || 0 : 0;
    return 1 + (stats.summonDmgPct || 0) + fly + synergyPct(ch, skill) + overLevelPct(ch, skill, data, stats);
  }
  const base = skill.element === 'physical' ? stats.physDmgPct : stats.spellDmgPct;
  return 1 + base + synergyPct(ch, skill) + passivePct(ch, skill.element, data, stats) + (stats.elemDmgPct[skill.element] || 0) + overLevelPct(ch, skill, data, stats);
}

export function addAttr(ch, key, n = 1) {
  const k = Math.min(n, ch.attrPoints);
  if (k <= 0 || !ATTRS.includes(key)) return 0;
  ch.attrs[key] += k;
  ch.attrPoints -= k;
  return k;
}

export function canLearn(ch, id, data) {
  const sk = data.skills[id];
  const cur = ch.skills[id] || 0;
  if (ch.skillPoints <= 0) return { ok: false, reason: 'Hết điểm kỹ năng' };
  if (cur >= sk.maxLevel) return { ok: false, reason: 'Đã tối đa' };
  if (!classTrees(ch, data).includes(sk.tree)) return { ok: false, reason: 'Kỹ năng của lớp khác' };
  const need = unlockLevel(sk, data.config);
  if (ch.level < need) return { ok: false, reason: `Cần cấp ${need}` };
  // Tuyệt kỹ: chỉ học được 1 trong các tuyệt kỹ của lớp.
  if (sk.type === 'ultimate') {
    const other = ultimateOf(ch, data);
    if (other && other.id !== id) return { ok: false, reason: `Đã chọn ${other.name}` };
  }
  return { ok: true };
}

// Tuyệt kỹ đã học (nếu có).
export function ultimateOf(ch, data) {
  for (const [id, l] of Object.entries(ch.skills || {})) {
    const sk = data.skills[id];
    if (l > 0 && sk?.type === 'ultimate') return sk;
  }
  return null;
}

// Hệ số sát thương phần bộc phát của tuyệt kỹ: mỗi điểm đã cộng trong cùng nhánh +treePct (4%).
export function ultimateTreePct(ch, sk, data) {
  let n = 0;
  for (const s of data.skillList) if (s.tree === sk.tree && s.type !== 'ultimate') n += ch.skills[s.id] || 0;
  return n * (sk.treePct || 0);
}

// Học kỹ năng. Trả về 'ok' | 'needSlot' | lý do lỗi.
export function learnSkill(ch, id, data, replaceSlot = null) {
  const chk = canLearn(ch, id, data);
  if (!chk.ok) return chk.reason;
  const sk = data.skills[id];
  const isNew = !ch.skills[id];
  if (sk.type === 'active' && isNew && !ch.slots.includes(id)) {
    const free = ch.slots.indexOf(null);
    if (free >= 0) ch.slots[free] = id;
    else if (replaceSlot === null) return 'needSlot';
    else ch.slots[replaceSlot] = id;
  }
  ch.skills[id] = (ch.skills[id] || 0) + 1;
  ch.skillPoints -= 1;
  return 'ok';
}

export function equipSkill(ch, id, slot) {
  if (!ch.skills[id]) return false;
  const cur = ch.slots.indexOf(id);
  if (cur >= 0) ch.slots[cur] = ch.slots[slot];
  ch.slots[slot] = id;
  return true;
}

// ---------- Độ khó và tiến độ ----------
export function progressOf(ch, diff = 'normal') {
  return diff === 'normal' ? ch.mapProgress || 0 : ch.diffProgress?.[diff] || 0;
}
export function setProgress(ch, diff, n) {
  if (diff === 'normal') ch.mapProgress = Math.max(ch.mapProgress || 0, n);
  else { ch.diffProgress = ch.diffProgress || {}; ch.diffProgress[diff] = Math.max(ch.diffProgress[diff] || 0, n); }
}
export function clearKey(diff, mapId) {
  return diff === 'normal' ? mapId : `${diff}:${mapId}`;
}
// Ác mộng mở khi qua hết 20 màn Bình thường; Địa ngục mở khi qua hết Ác mộng.
export function unlockedDifficulties(ch, data) {
  return data.difficulties.filter((d) => !d.unlockAfter || progressOf(ch, d.unlockAfter) >= data.mapOrder.length).map((d) => d.id);
}

// Vô Tận mở khi qua hết 20 màn của độ khó endless.base (Vực Thẳm).
export function endlessUnlocked(ch, data) {
  const E = data.config.endless;
  return !!E && progressOf(ch, E.base) >= data.mapOrder.length;
}
export function endlessBest(ch) {
  return ch.endless?.best || 0;
}

// Các màn đã mở ở một độ khó: màn đầu luôn mở, hạ boss màn i thì mở màn i+1.
export function unlockedMaps(ch, data, diff = 'normal') {
  if (!unlockedDifficulties(ch, data).includes(diff)) return [];
  return data.mapOrder.slice(0, Math.min(data.mapOrder.length, progressOf(ch, diff) + 1));
}

export function hasActiveSkill(ch) {
  return ch.slots.some((id) => id && ch.skills[id]);
}

export function respecCost(ch, data) {
  return data.items.respecCostPerLevel * ch.level;
}

// Tẩy điểm: trả lại toàn bộ điểm thuộc tính và kỹ năng.
export function respec(ch, data) {
  const cost = respecCost(ch, data);
  if (ch.gold < cost) return `Cần ${cost} vàng`;
  const p = data.config.player;
  ch.gold -= cost;
  ch.attrs = { ...(getClass(ch, data).startAttributes || p.startAttributes) };
  ch.attrPoints = (p.startAttrPoints || 0) + (ch.level - 1) * p.attrPointsPerLevel;
  ch.skills = {};
  ch.slots = new Array(p.maxSlots).fill(null);
  applyStartSkills(ch, data); // kỹ năng khởi đầu là miễn phí, không tính vào điểm
  ch.skillPoints = (p.startSkillPoints || 0) + (ch.level - 1) * p.skillPointsPerLevel;
  return 'ok';
}

// Tẩy điểm thuộc tính: chỉ trả lại điểm thuộc tính, giữ kỹ năng. Giá bằng ½ tẩy điểm toàn bộ.
export function respecAttrsCost(ch, data) {
  return Math.round(respecCost(ch, data) * (data.items.respecAttrsMult ?? 0.5));
}

export function respecAttrs(ch, data) {
  const cost = respecAttrsCost(ch, data);
  if (ch.gold < cost) return `Cần ${cost} vàng`;
  const p = data.config.player;
  ch.gold -= cost;
  ch.attrs = { ...(getClass(ch, data).startAttributes || p.startAttributes) };
  ch.attrPoints = (p.startAttrPoints || 0) + (ch.level - 1) * p.attrPointsPerLevel;
  return 'ok';
}

// Tẩy điểm kỹ năng: chỉ trả lại điểm kỹ năng (kể cả tuyệt kỹ), giữ điểm thuộc tính. Giá bằng ½ tẩy điểm toàn bộ.
export function respecSkillsCost(ch, data) {
  return Math.round(respecCost(ch, data) * (data.items.respecSkillsMult ?? 0.5));
}

export function respecSkills(ch, data) {
  const cost = respecSkillsCost(ch, data);
  if (ch.gold < cost) return `Cần ${cost} vàng`;
  const p = data.config.player;
  ch.gold -= cost;
  ch.skills = {};
  ch.slots = new Array(p.maxSlots).fill(null);
  applyStartSkills(ch, data);
  ch.skillPoints = (p.startSkillPoints || 0) + (ch.level - 1) * p.skillPointsPerLevel;
  return 'ok';
}

export function snapshot(ch) {
  return JSON.parse(JSON.stringify({
    level: ch.level, xp: ch.xp, attrs: ch.attrs, attrPoints: ch.attrPoints,
    skillPoints: ch.skillPoints, skills: ch.skills, slots: ch.slots,
  }));
}

// Hoàn tác: chỉ khôi phục phần cộng điểm (không lấy lại cấp, kinh nghiệm hay đồ).
export function restoreAllocation(ch, snap) {
  ch.attrs = { ...snap.attrs };
  ch.attrPoints = snap.attrPoints;
  ch.skillPoints = snap.skillPoints;
  ch.skills = { ...snap.skills };
  ch.slots = [...snap.slots];
}

export function allocationDiff(before, after) {
  const attrs = {};
  for (const k of ATTRS) {
    const d = after.attrs[k] - before.attrs[k];
    if (d) attrs[k] = d;
  }
  const skills = {};
  for (const k of new Set([...Object.keys(before.skills), ...Object.keys(after.skills)])) {
    const d = (after.skills[k] || 0) - (before.skills[k] || 0);
    if (d) skills[k] = d;
  }
  return { attrs, skills };
}

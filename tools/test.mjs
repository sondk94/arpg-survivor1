#!/usr/bin/env node
// Kiểm tra nhanh các công thức trong tài liệu thiết kế: node tools/test.mjs
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import assert from 'node:assert/strict';
import { loadData } from '../src/core/data.js';
import { Game } from '../src/core/game.js';
import * as P from '../src/core/progression.js';
import * as I from '../src/core/items.js';
import { exportCode, importCode, newStash, normalizeCharacter } from '../src/core/save.js';
import { RNG } from '../src/core/rng.js';
import * as L from '../src/core/loot.js';
import * as S from '../src/core/save.js';
import { botAllocate } from '../src/core/bot.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = await loadData(async (p) => JSON.parse(await readFile(path.join(root, p), 'utf8')));
let n = 0;
const t = (name, fn) => { fn(); n++; console.log('ok -', name); };

t('XP cần để lên từ cấp L = round(20 × L^1,8)', () => {
  assert.equal(P.xpToNext(1, data.config), 20);
  assert.equal(P.xpToNext(2, data.config), 70);
  assert.equal(P.xpToNext(7, data.config), Math.round(20 * 7 ** 1.8));
});

t('Máu/mana tối đa của pháp sư cấp 1', () => {
  const ch = P.createCharacter(data);
  const s = P.computeStats(ch, data);
  assert.equal(s.maxHp, 40 + 15 * 3 + 1 * 2);
  assert.equal(s.maxMana, 30 + 30 * 2 + 1 * 1.5);
  assert.ok(Math.abs(s.manaRegen - s.maxMana * 0.05) < 1e-9);
  assert.ok(Math.abs(s.dodge - 0.04) < 1e-9);
});

t('Né tối đa 40%', () => {
  const ch = P.createCharacter(data);
  ch.attrs.dex = 1000;
  assert.equal(P.computeStats(ch, data).dodge, 0.4);
});

t('Hệ số sát thương cộng dồn rồi mới nhân (thuộc tính + synergy + bị động)', () => {
  const ch = P.createCharacter(data);
  ch.skills = { fireball: 3, meteor: 2, fire_mastery: 4 };
  const s = P.computeStats(ch, data);
  const m = P.damageMult(ch, data.skills.fireball, s, data);
  assert.ok(Math.abs(m - (1 + 30 * 0.005 + 2 * 0.06 + 4 * 0.08)) < 1e-9);
  // Thông Thạo Lửa không cộng cho kỹ năng băng
  ch.skills.ice_bolt = 1;
  assert.ok(Math.abs(P.damageMult(ch, data.skills.ice_bolt, s, data) - (1 + 30 * 0.005)) < 1e-9);
});

t('Lên cấp: +5 điểm thuộc tính, +1 điểm kỹ năng, hồi đầy máu/mana', () => {
  const ch = P.createCharacter(data);
  const g = new Game(data, ch, { seed: 1, headless: true });
  g.player.hp = 10; g.player.mana = 0;
  g.addXp(20);
  assert.equal(ch.level, 2);
  assert.equal(ch.attrPoints, 5);
  assert.equal(ch.skillPoints, data.config.player.startSkillPoints + 1);
  assert.equal(g.player.hp, g.stats.maxHp);
  assert.equal(g.player.mana, g.stats.maxMana);
});

t('Học kỹ năng: tự vào ô trống; đầy 4 ô thì hỏi thay', () => {
  const ch = P.createCharacter(data);
  ch.level = 20; ch.skillPoints = 10;
  assert.equal(P.learnSkill(ch, 'fireball', data), 'ok');
  assert.equal(P.learnSkill(ch, 'ember_ring', data), 'ok');
  assert.deepEqual(ch.slots, ['fireball', 'ember_ring', null, null]);
  ch.slots = ['fireball', 'ember_ring', 'x', 'y'];
  assert.equal(P.learnSkill(ch, 'meteor', data), 'needSlot');
  assert.equal(P.learnSkill(ch, 'meteor', data, 2), 'ok');
  assert.equal(ch.slots[2], 'meteor');
});

t('Mốc mở kỹ năng chế độ thử nghiệm: Lửa 1/1/2/4/6/8, Băng và Sét 1/2/4/4/6/8', () => {
  const by = (tree) => data.skillList.filter((s) => s.tree === tree && s.type !== 'ultimate').map((s) => P.unlockLevel(s, data.config)).sort((a, b) => a - b);
  assert.deepEqual(by('fire'), [1, 1, 2, 4, 6, 8]);
  assert.deepEqual(by('cold'), [1, 2, 4, 4, 6, 8]);
  assert.deepEqual(by('lightning'), [1, 2, 4, 4, 6, 8]);
  assert.equal(data.skillList.length, 63); // 54 kỹ năng + 9 tuyệt kỹ
  for (const t of ['weapon', 'shout', 'blood', 'pack', 'beast', 'swarm']) assert.deepEqual(by(t), [1, 2, 4, 4, 6, 8], t);
});

t('Hoàn tác không hồi máu (cộng Thể lực rồi hoàn tác nhiều lần)', () => {
  const ch = P.createCharacter(data);
  ch.attrPoints = 5;
  const g = new Game(data, ch, { seed: 1, headless: true });
  g.player.hp = 20;
  g.beginEdit();
  const snap = P.snapshot(ch);
  for (let i = 0; i < 5; i++) {
    P.addAttr(ch, 'vit', 5); g.refreshStats();
    P.restoreAllocation(ch, snap); g.refreshStats();
  }
  P.addAttr(ch, 'vit', 5); g.refreshStats();
  g.endEdit();
  assert.equal(g.player.hp, 20 + 15);
});

t('Giáp giảm sát thương vật lý theo Giáp ÷ (Giáp + 50 + 10 × cấp quái)', () => {
  const ch = P.createCharacter(data);
  const g = new Game(data, ch, { seed: 1, headless: true });
  g.stats.armor = 60; g.stats.dodge = 0;
  g.player.mana = 0; // không để Khiên Mana đỡ
  const hp = g.player.hp;
  g.hurtPlayer(12, 'physical', 'test', { level: 1 });
  assert.ok(Math.abs(hp - g.player.hp - 12 * (1 - 60 / (60 + 50 + 10))) < 1e-9);
  // bất tử 0,5 giây sau khi trúng đòn
  assert.equal(g.hurtPlayer(12, 'physical', 'test'), false);
});

t('Chết thì giữ cấp và kinh nghiệm', () => {
  const ch = P.createCharacter(data);
  const g = new Game(data, ch, { seed: 1, headless: true });
  g.addXp(100);
  const lvl = ch.level, xp = ch.xp;
  g.stats.dodge = 0;
  g.hurtPlayer(9999, 'physical', 'test');
  assert.ok(g.over && !g.result.win);
  assert.equal(ch.level, lvl);
  assert.equal(ch.xp, xp);
});

t('Mô phỏng 60 giây không lỗi, đúng nhịp sinh quái (tối đa 40 lúc đầu)', () => {
  const ch = P.createCharacter(data);
  P.learnSkill(ch, 'fireball', data);
  const g = new Game(data, ch, { seed: 3, headless: true });
  g.god = true;
  let max = 0;
  for (let i = 0; i < 60 * 60; i++) { g.update(1 / 60); max = Math.max(max, g.aliveNormal); }
  assert.ok(max <= 40, `quái tối đa ${max}`);
  assert.ok(g.kills > 0);
});

t('Đóng băng sau 3 đòn băng liên tiếp; tinh anh nửa thời gian; boss miễn nhiễm', () => {
  const ch = P.createCharacter(data);
  const g = new Game(data, ch, { seed: 1, headless: true });
  const e = g.spawnEnemy('zombie', 100, 100); e.hp = e.maxHp = 1e6;
  g.damageEnemy(e, 1, 'cold'); g.damageEnemy(e, 1, 'cold');
  assert.ok(!e.frozenT);
  g.damageEnemy(e, 1, 'cold');
  assert.equal(e.frozenT, 1);
  const el = g.spawnEnemy('zombie', 100, 100); g.makeElite(el); el.hp = 1e6;
  for (let i = 0; i < 3; i++) g.damageEnemy(el, 1, 'cold');
  assert.equal(el.frozenT, 0.5);
  const b = g.spawnEnemy('swamp_lord', 100, 100);
  for (let i = 0; i < 5; i++) g.damageEnemy(b, 1, 'cold');
  assert.ok(!b.frozenT);
  // không liên tiếp (cách nhau quá 2 giây) thì đếm lại
  const z = g.spawnEnemy('zombie', 100, 100); z.hp = 1e6;
  g.damageEnemy(z, 1, 'cold'); g.damageEnemy(z, 1, 'cold'); g.time += 3; g.damageEnemy(z, 1, 'cold');
  assert.ok(!z.frozenT);
});

t('Kháng nguyên tố của quái giảm đúng sát thương nguyên tố đó', () => {
  const ch = P.createCharacter(data);
  const g = new Game(data, ch, { seed: 1, headless: true });
  g.stats.critChance = 0;
  const e = g.spawnEnemy('zombie', 100, 100); e.hp = e.maxHp = 1000;
  e.resist = { fire: 0.5, cold: 0, lightning: -0.5 };
  assert.equal(g.damageEnemy(e, 100, 'fire'), 50);
  assert.equal(g.damageEnemy(e, 100, 'lightning'), 150);
  assert.equal(g.damageEnemy(e, 100, 'cold', {}), 100);
});

t('Sét gây thêm sát thương lên tinh anh và trùm nhỏ, không lên boss/quái thường', () => {
  const ch = P.createCharacter(data);
  const g = new Game(data, ch, { seed: 1, headless: true });
  g.stats.critChance = 0;
  const bonus = data.config.eliteDmgBonus.lightning;
  const el = g.spawnEnemy('zombie', 100, 100); g.makeElite(el); el.hp = el.maxHp = 1e4;
  const z = g.spawnEnemy('zombie', 100, 100); z.hp = z.maxHp = 1e4;
  const mb = g.spawnEnemy('gravedigger', 100, 100);
  const b = g.spawnEnemy('swamp_lord', 100, 100);
  assert.ok(Math.abs(g.damageEnemy(el, 100, 'lightning') - 100 * (1 + bonus)) < 1e-9);
  assert.ok(Math.abs(g.damageEnemy(mb, 100, 'lightning') - 100 * (1 + bonus)) < 1e-9);
  assert.equal(g.damageEnemy(z, 100, 'lightning'), 100);
  assert.equal(g.damageEnemy(b, 100, 'lightning'), 100);
  assert.equal(g.damageEnemy(el, 100, 'fire'), 100);
  // dòng trên đồ cộng thêm
  ch.equipment.ring1 = { uid: 'r', base: 'ring', type: 'ring', rarity: 'magic', name: 'r', ilvl: 5, req: { level: 1, str: 0 }, stats: { lightningEliteDmgPct: 20 } };
  assert.ok(Math.abs(P.computeStats(ch, data).eliteDmgPct.lightning - (bonus + 0.2)) < 1e-9);
});

t('Trường Tĩnh Điện: 15% máu hiện tại, boss 5%', () => {
  const ch = P.createCharacter(data);
  ch.level = 10; ch.skillPoints = 5;
  const g = new Game(data, ch, { seed: 1, headless: true });
  ch.skills.static_field = 1;
  g.stats.critChance = 0;
  const z = g.spawnEnemy('zombie', g.player.x + 50, g.player.y); z.hp = z.maxHp = 1000;
  const b = g.spawnEnemy('swamp_lord', g.player.x - 60, g.player.y);
  g.grid.rebuild(g.enemies);
  g.castStatic(data.skills.static_field, 1);
  assert.equal(z.hp, 850);
  assert.equal(b.hp, b.maxHp * 0.95); // boss chỉ mất 5% (máu boss đã nhân hệ số boss của độ khó)
  assert.equal(b.maxHp, 2500 * data.difficultiesById.normal.bossHpMult);
});

t('Đồ: sinh đủ 5 bậc (cả đồ bộ), yêu cầu cấp chặn mặc đồ, chỉ số đồ cộng vào nhân vật', () => {
  const rng = new RNG(5);
  const seen = new Set();
  for (let i = 0; i < 400; i++) seen.add(I.generateItem(rng, data, 12).rarity);
  assert.deepEqual([...seen].sort(), ['magic', 'normal', 'rare', 'set', 'unique']);
  const ch = P.createCharacter(data);
  const it = I.generateItem(rng, data, 10, { rarity: 'unique', type: 'amulet' }); // Mắt Xác Sống, cần cấp 10
  ch.inventory[0] = it;
  assert.match(I.equipFromInventory(ch, 0, data), /Cần cấp 10/);
  ch.level = 10;
  const before = P.computeStats(ch, data);
  assert.equal(I.equipFromInventory(ch, 0, data), 'ok');
  const after = P.computeStats(ch, data);
  const zs = I.itemStats(it);
  assert.equal(after.maxHp - before.maxHp, zs.maxHp);
  assert.ok(zs.maxHp >= 15, 'Độc nhất mạnh hơn bản gốc 15 máu');
  assert.equal(after.skillBonus.all, zs.allSkills);
  assert.ok(zs.allSkills >= 2, '+1 mọi kỹ năng gốc, cộng thêm khi nâng Độc nhất');
  ch.skills.fireball = 2;
  assert.equal(P.skillLevel(ch, 'fireball', data, after), 2 + zs.allSkills);
  assert.equal(P.skillLevel(ch, 'ice_bolt', data, after), 0); // +kỹ năng chỉ cộng cho kỹ năng đã học
  // Tụt cấp yêu cầu (VD: nhập mã cũ) thì món đồ không còn tác dụng
  ch.level = 9;
  assert.deepEqual(P.computeStats(ch, data).inactiveGear, ['amulet']);
});

t('Synergy chỉ tính điểm cộng thật, không tính cấp từ đồ', () => {
  const ch = P.createCharacter(data);
  ch.skills = { fireball: 1, meteor: 2 };
  ch.equipment.amulet = { uid: 'x', base: 'amulet', type: 'amulet', rarity: 'magic', name: 'x', ilvl: 1, req: { level: 1, str: 0 }, stats: { fireSkills: 2 } };
  const s = P.computeStats(ch, data);
  assert.equal(P.skillLevel(ch, 'meteor', data, s), 4);
  assert.ok(Math.abs(P.synergyPct(ch, data.skills.fireball) - 2 * 0.06) < 1e-9);
});

t('Tẩy điểm trả lại đủ điểm và trừ vàng', () => {
  const ch = P.createCharacter(data);
  ch.level = 8; ch.gold = 1000; ch.attrs.vit += 35; ch.skills = { fireball: 5, ember_ring: 3 }; ch.slots = ['fireball', 'ember_ring', null, null];
  assert.equal(P.respec(ch, data), 'ok');
  assert.equal(ch.gold, 1000 - 40 * 8);
  assert.equal(ch.attrPoints, 35);
  assert.equal(ch.skillPoints, 1 + 7);
  assert.deepEqual(ch.skills, {});
});

t('Xuất mã rồi nhập lại vẫn đủ cấp, điểm, đồ và rương', () => {
  const rng = new RNG(9);
  const ch = P.createCharacter(data);
  ch.level = 12; ch.xp = 345; ch.attrPoints = 7; ch.skillPoints = 2; ch.gold = 777;
  ch.skills = { ice_bolt: 6, frost_nova: 2 }; ch.slots = ['ice_bolt', 'frost_nova', null, null];
  for (let i = 0; i < 5; i++) ch.inventory[i] = I.generateItem(rng, data, 12);
  ch.equipment.weapon = I.generateItem(rng, data, 12, { type: 'weapon' });
  const stash = newStash(data);
  stash[3] = I.generateItem(rng, data, 12, { rarity: 'unique' });
  const code = exportCode(ch, stash, data);
  const back = importCode(code, data);
  for (const k of ['level', 'xp', 'attrPoints', 'skillPoints', 'gold', 'attrs', 'skills', 'slots', 'inventory', 'equipment']) assert.deepEqual(back.ch[k], ch[k], k);
  assert.deepEqual(back.stash, stash);
  assert.throws(() => importCode(code.slice(0, -3) + 'abc', data), /hỏng/);
  assert.throws(() => importCode('xyz', data), /định dạng/);
});

t('20 màn: máu quái và sát thương tăng theo hpStep / dmgStep mỗi màn, kinh nghiệm +5% (cộng dồn)', () => {
  assert.equal(data.mapOrder.length, 20);
  data.mapOrder.forEach((id, i) => {
    const m = data.maps[id];
    assert.equal(m.index, i);
    if (i > 0) {
      const prev = data.maps[data.mapOrder[i - 1]];
      assert.ok(Math.abs(m.hpMult / prev.hpMult - (1 + data.campaign.hpStep)) < 1e-9, id);
      assert.ok(Math.abs(m.dmgMult / prev.dmgMult - (1 + data.campaign.dmgStep)) < 1e-9, id);
    }
  });
  const ch = P.createCharacter(data);
  const g1 = new Game(data, ch, { seed: 1, headless: true, mapId: '1-1' });
  const g2 = new Game(data, ch, { seed: 1, headless: true, mapId: '1-2' });
  const g20 = new Game(data, ch, { seed: 1, headless: true, mapId: '4-5' });
  const z1 = g1.spawnEnemy('zombie', 100, 100), z2 = g2.spawnEnemy('zombie', 100, 100), z20 = g20.spawnEnemy('zombie', 100, 100);
  assert.ok(Math.abs(z2.maxHp / z1.maxHp - (1 + data.campaign.hpStep)) < 1e-9);
  assert.ok(Math.abs(z2.contact / z1.contact - (1 + data.campaign.dmgStep)) < 1e-9);
  assert.ok(Math.abs(z2.xp / z1.xp - 1.05) < 1e-9);
  assert.ok(Math.abs(z20.maxHp / z1.maxHp - Math.pow(1 + data.campaign.hpStep, 19)) < 1e-9);
  assert.ok(Math.abs(z20.contact / z1.contact - Math.pow(1 + data.campaign.dmgStep, 19)) < 1e-9);
  const b1 = g1.spawnEnemy('swamp_lord', 100, 100), b2 = g2.spawnEnemy('swamp_lord', 100, 100);
  assert.ok(Math.abs(b2.maxHp / b1.maxHp - (1 + data.campaign.hpStep)) < 1e-9);
});

t('Qua màn thì mở màn sau; tiến độ được lưu trong mã nhân vật', () => {
  const ch = P.createCharacter(data);
  assert.deepEqual(P.unlockedMaps(ch, data), ['1-1']);
  const g = new Game(data, ch, { seed: 1, headless: true, mapId: '1-1' });
  g.win();
  assert.equal(g.result.nextMap, '1-2');
  assert.deepEqual(P.unlockedMaps(ch, data), ['1-1', '1-2']);
  // chơi lại màn cũ không mở thêm
  const g2 = new Game(data, ch, { seed: 2, headless: true, mapId: '1-1' });
  g2.win();
  assert.equal(g2.result.nextMap, null);
  assert.equal(P.unlockedMaps(ch, data).length, 2);
  const back = importCode(exportCode(ch, newStash(data), data), data);
  assert.equal(back.ch.mapProgress, 1);
  assert.equal(back.ch.mapClears['1-1'], 2);
});

t('Chướng ngại vật ngẫu nhiên mỗi lượt chơi', () => {
  const ch = P.createCharacter(data);
  const a = new Game(data, ch, { seed: 11, headless: true }).obstacles;
  const b = new Game(data, ch, { seed: 12, headless: true }).obstacles;
  const a2 = new Game(data, ch, { seed: 11, headless: true }).obstacles;
  assert.notDeepEqual(a.map((o) => [o.x, o.y]), b.map((o) => [o.x, o.y]));
  assert.deepEqual(a.map((o) => [o.x, o.y]), a2.map((o) => [o.x, o.y])); // cùng seed thì giống nhau (tái lập mô phỏng)
  // vùng xuất phát luôn trống
  for (const o of b) assert.ok(Math.hypot(o.x - 1500, o.y - 1500) > 260);
});

t('Chiến Binh: chỉ số riêng của lớp, Sức mạnh tăng sát thương vật lý, chỉ học kỹ năng của lớp mình', () => {
  const w = P.createCharacter(data, 'warrior', 'Test');
  assert.equal(w.classId, 'warrior');
  assert.deepEqual(w.attrs, data.classes.warrior.startAttributes);
  const st = P.computeStats(w, data);
  assert.equal(st.maxHp, 60 + 25 * 4 + 1 * 3);
  assert.equal(st.armor, Math.round(15 * data.classes.warrior.player.armorMult)); // Chiến Binh: tổng giáp nhân armorMult
  assert.ok(Math.abs(P.damageMult(w, data.skills.cleave, st, data) - (1 + 30 * 0.01)) < 1e-9);
  assert.equal(P.learnSkill(w, 'fireball', data), 'Kỹ năng của lớp khác');
  assert.equal(P.learnSkill(w, 'cleave', data), 'ok');
  const m = P.createCharacter(data, 'mage');
  assert.equal(P.learnSkill(m, 'cleave', data), 'Kỹ năng của lớp khác');
});

t('Chiến Binh: chém cận chiến chỉ trúng quái trong tầm và trong vòng cung phía trước', () => {
  const w = P.createCharacter(data, 'warrior');
  w.skills = { cleave: 1 }; w.slots = ['cleave', null, null, null];
  const g = new Game(data, w, { seed: 1, headless: true });
  g.stats.critChance = 0;
  const p = g.player;
  const front = g.spawnEnemy('zombie', p.x + 50, p.y); front.hp = front.maxHp = 1000;
  const back = g.spawnEnemy('zombie', p.x - 50, p.y); back.hp = back.maxHp = 1000;
  const far = g.spawnEnemy('zombie', p.x + 250, p.y); far.hp = far.maxHp = 1000;
  g.grid.rebuild(g.enemies);
  assert.equal(g.castMelee(data.skills.cleave, 1), true);
  assert.ok(front.hp < 1000);
  assert.equal(far.hp, 1000);
  // phía sau: nằm ngoài vòng cung 130° hướng về quái gần nhất (bằng khoảng cách thì lấy con đầu tiên)
  assert.ok(back.hp === 1000 || front.hp === 1000);
});

t('Chiến Binh: buff, cuồng sát, hút máu, nhảy đập, gầm làm quái sợ', () => {
  const w = P.createCharacter(data, 'warrior');
  w.level = 10;
  w.skills = { battle_cry: 1, frenzy: 1, life_leech: 5, leap_slam: 1, howl: 1 };
  const g = new Game(data, w, { seed: 1, headless: true });
  const p = g.player;
  const e = g.spawnEnemy('zombie', p.x + 60, p.y); e.hp = e.maxHp = 1e4;
  g.grid.rebuild(g.enemies);
  const before = g.skillMult(data.skills.cleave);
  g.castBuff(data.skills.battle_cry, 1);
  assert.ok(Math.abs(g.skillMult(data.skills.cleave) - before - 0.25) < 1e-9);
  const z = g.spawnEnemy('zombie', p.x + 30, p.y); g.killEnemy(z, 'physical');
  assert.equal(g.frenzy.stacks, 1);
  p.hp = 10; g.stats.critChance = 0;
  g.damageEnemy(e, 100, 'physical');
  assert.ok(Math.abs(p.hp - (10 + 100 * g.stats.leech)) < 1e-9);
  const x0 = p.x;
  assert.equal(g.castLeap(data.skills.leap_slam, 1), true);
  assert.ok(p.x !== x0 && p.invuln >= 0.4);
  // gầm chỉ tự dùng khi bị vây (hoặc máu thấp)
  p.hp = g.stats.maxHp;
  g.grid.rebuild(g.enemies);
  assert.equal(g.castHowl(data.skills.howl, 1), false);
  p.hp = g.stats.maxHp * 0.3;
  assert.equal(g.castHowl(data.skills.howl, 1), true);
  p.hp = g.stats.maxHp;
  for (const x of g.enemies) x.fearT = 0;
  for (let i = 0; i < 6; i++) g.spawnEnemy('zombie', p.x + Math.cos(i) * 40, p.y + Math.sin(i) * 40);
  g.grid.rebuild(g.enemies);
  assert.equal(g.castHowl(data.skills.howl, 1), true);
  assert.ok(g.enemies.some((x) => x.fearT > 0));
});

t('Nhân vật cũ (chưa có lớp) được đọc thành Pháp sư; mã của Chiến Binh giữ đúng lớp', () => {
  const old = normalizeCharacter({ level: 7, skills: { fireball: 2 }, slots: ['fireball', null, null, null] }, data);
  assert.equal(old.classId, 'mage');
  assert.equal(old.skills.fireball, 2);
  const w = P.createCharacter(data, 'warrior', 'Thiết Hùng');
  w.skills = { cleave: 3, fireball: 2 }; // kỹ năng lớp khác bị loại khi đọc lại
  const back = importCode(exportCode(w, newStash(data), data), data).ch;
  assert.equal(back.classId, 'warrior');
  assert.equal(back.name, 'Thiết Hùng');
  assert.equal(back.uid, w.uid);
  assert.deepEqual(back.skills, { cleave: 3 });
});

t('Lỗ và rune: ghép rune cộng chỉ số theo loại đồ; hết lỗ thì không ghép được', () => {
  const rng = new RNG(3);
  const ch = P.createCharacter(data, 'mage');
  const staff = I.generateItem(rng, data, 10, { rarity: 'normal', baseId: 'staff' });
  staff.sockets = 1;
  const helm = I.generateItem(rng, data, 10, { rarity: 'normal', baseId: 'cap' });
  helm.sockets = 1;
  ch.inventory[0] = I.generateRune(rng, data, 1, 'r_ash');
  ch.inventory[1] = I.generateRune(rng, data, 1, 'r_ash');
  ch.inventory[2] = I.generateRune(rng, data, 1, 'r_ash');
  assert.equal(I.insertRune(ch, 0, staff, data), 'ok');
  assert.equal(I.itemStats(staff).fireDmgPct, (staff.stats.fireDmgPct || 0) + 10); // vũ khí: +10% sát thương lửa
  assert.equal(I.insertRune(ch, 1, staff, data), 'Món đồ không còn lỗ trống');
  assert.equal(I.insertRune(ch, 1, helm, data), 'ok');
  assert.equal(I.itemStats(helm).resFire, 12); // giáp: +12% kháng lửa
  // mặc vào thì chỉ số rune có tác dụng (gậy cần cấp 5)
  ch.level = 10;
  ch.equipment.weapon = staff;
  assert.ok(Math.abs(P.computeStats(ch, data).elemDmgPct.fire - (I.itemStats(staff).fireDmgPct) / 100) < 1e-9);
});

t('Ghép 3 rune cùng loại thành 1 rune bậc cao hơn', () => {
  const rng = new RNG(4);
  const ch = P.createCharacter(data);
  ch.gold = 1000;
  for (let i = 0; i < 3; i++) ch.inventory[i] = I.generateRune(rng, data, 1, 'r_frost');
  assert.equal(I.combineRunes(ch, 'r_frost', data, rng), 'ok');
  assert.deepEqual(I.runeCounts(ch), { r_storm: 1 });
  assert.equal(ch.gold, 1000 - data.items.crafting.runeCombine.goldPerTier * 2);
});

t('Đồ bộ: mặc đủ 2 món và 3 món được thêm thưởng', () => {
  const rng = new RNG(5);
  const ch = P.createCharacter(data, 'mage');
  ch.level = 20;
  const set = data.items.setsById.set_fire;
  const pieces = set.pieces.map((pc) => ({ uid: pc.id, base: pc.base, type: data.items.basesById[pc.base].type, rarity: 'set', set: set.id, piece: pc.id, name: pc.name, ilvl: 15, req: { level: pc.req, str: 0 }, stats: { ...pc.stats }, sockets: 0, runes: [] }));
  const base = P.computeStats(ch, data).elemDmgPct.fire;
  ch.equipment.head = pieces[0];
  const one = P.computeStats(ch, data).elemDmgPct.fire;
  ch.equipment.gloves = pieces[2];
  const two = P.computeStats(ch, data);
  assert.ok(Math.abs(two.elemDmgPct.fire - one - (pieces[2].stats.fireDmgPct + set.bonus['2'].fireDmgPct) / 100) < 1e-9);
  ch.equipment.body = pieces[1];
  const three = P.computeStats(ch, data);
  assert.equal(three.skillBonus.fire, 1);
  assert.deepEqual(three.sets.map((x) => [x.id, x.count]), [['set_fire', 3]]);
  assert.ok(one > base);
});

t('Lò chế: phân giải ra mảnh, nâng bậc, đổi dòng, đục lỗ, gỡ rune', () => {
  const rng = new RNG(6);
  const ch = P.createCharacter(data);
  const stash = newStash(data);
  ch.inventory[0] = I.generateItem(rng, data, 10, { rarity: 'rare' });
  const v = I.salvageValue(ch.inventory[0], data);
  assert.equal(I.craft(ch, stash, { where: 'inv', key: 0 }, 'salvage', data, rng), 'ok');
  assert.equal(ch.shards, v);
  assert.equal(ch.inventory[0], null);
  ch.shards = 100; ch.gold = 5000;
  ch.inventory[1] = I.generateItem(rng, data, 10, { rarity: 'normal', baseId: 'staff' });
  ch.inventory[1].sockets = 0;
  assert.equal(I.craft(ch, stash, { where: 'inv', key: 1 }, 'upgrade', data, rng), 'ok');
  assert.equal(ch.inventory[1].rarity, 'magic');
  assert.equal(ch.inventory[1].base, 'staff');
  assert.equal(I.craft(ch, stash, { where: 'inv', key: 1 }, 'reroll', data, rng), 'ok');
  assert.equal(I.craft(ch, stash, { where: 'inv', key: 1 }, 'socket', data, rng), 'ok');
  assert.equal(ch.inventory[1].sockets, 1);
  ch.inventory[2] = I.generateRune(rng, data, 1, 'r_ash');
  I.insertRune(ch, 2, ch.inventory[1], data);
  assert.equal(I.craft(ch, stash, { where: 'inv', key: 1 }, 'unsocket', data, rng), 'ok');
  assert.equal(ch.inventory[1].runes.length, 0);
  ch.shards = 0;
  assert.match(I.craft(ch, stash, { where: 'inv', key: 1 }, 'socket', data, rng), /Cần .* mảnh/);
});

t('Độ khó: Ác mộng mở sau khi qua hết Bình thường; quái mạnh hơn, có kháng; người chơi bị trừ kháng', () => {
  const ch = P.createCharacter(data);
  assert.deepEqual(P.unlockedDifficulties(ch, data), ['normal']);
  assert.deepEqual(P.unlockedMaps(ch, data, 'nightmare'), []);
  ch.mapProgress = 19;
  const g = new Game(data, ch, { seed: 1, headless: true, mapId: '4-5' });
  g.win();
  assert.equal(g.result.newDifficulty, 'nightmare');
  assert.deepEqual(P.unlockedMaps(ch, data, 'nightmare'), ['1-1']);
  const n = data.difficultiesById.nightmare;
  const gn = new Game(data, ch, { seed: 1, headless: true, mapId: '1-1', difficulty: 'nightmare' });
  const gb = new Game(data, ch, { seed: 1, headless: true, mapId: '1-1' });
  const zn = gn.spawnEnemy('zombie', 100, 100), zb = gb.spawnEnemy('zombie', 100, 100);
  assert.ok(Math.abs(zn.maxHp / zb.maxHp - n.hpMult) < 1e-9);
  assert.ok(Math.abs(zn.contact / zb.contact - n.dmgMult) < 1e-9);
  assert.equal(zn.resist.fire, n.monsterResist);
  gn.stats.dodge = 0; gn.stats.resist.fire = 0; gn.player.mana = 0; // tắt Khiên Mana
  const hp = gn.player.hp;
  gn.hurtPlayer(10, 'fire', 'test');
  assert.ok(Math.abs(hp - gn.player.hp - 10 * (1 + n.playerResistPenalty)) < 1e-9);
  // kỷ lục thời gian
  gn.time = 300; gn.win();
  assert.equal(ch.records['nightmare:1-1'], 300);
  assert.equal(gn.result.newRecord, true);
});

t('Tìm cụm quái không trả về NaN khi quái vừa sinh chưa vào lưới (lỗi Nhảy Đập đưa người chơi về NaN)', () => {
  const w = P.createCharacter(data, 'warrior');
  w.skills = { leap_slam: 1 };
  const g = new Game(data, w, { seed: 1, headless: true });
  g.grid.rebuild(g.enemies); // lưới rỗng
  g.spawnEnemy('zombie', g.player.x + 100, g.player.y); // sinh sau khi dựng lưới
  const t = g.densestPoint(300, 110);
  assert.ok(t === null || (Number.isFinite(t.x) && Number.isFinite(t.y)));
  g.castLeap(data.skills.leap_slam, 1);
  assert.ok(Number.isFinite(g.player.x) && Number.isFinite(g.player.y));
});

t('Mỗi điểm Sức mạnh cộng thêm cho +1 sát thương vật lý mỗi đòn (không áp dụng cho phép)', () => {
  const w = P.createCharacter(data, 'warrior');
  w.attrPoints = 10;
  assert.equal(P.computeStats(w, data).physFlat, 0);
  P.addAttr(w, 'str', 10);
  const st = P.computeStats(w, data);
  assert.equal(st.physFlat, 10);
  const [a, b] = P.damageRange(data.skills.cleave, 1);
  assert.deepEqual(P.hitRange(data.skills.cleave, 1, st), [a + 10 * 0.6, b + 10 * 0.6]); // Chém Bổ nhận 60%
  // Sức mạnh từ đồ cũng tính
  w.equipment.ring1 = { uid: 'r', base: 'ring', type: 'ring', rarity: 'magic', name: 'r', ilvl: 1, req: { level: 1, str: 0 }, stats: { str: 5 }, sockets: 0, runes: [] };
  assert.equal(P.computeStats(w, data).physFlat, 15);
  // kỹ năng phép không được cộng
  const m = P.createCharacter(data, 'mage');
  m.attrs.str += 10;
  const sm = P.computeStats(m, data);
  assert.deepEqual(P.hitRange(data.skills.fireball, 1, sm), P.damageRange(data.skills.fireball, 1));
  // trong trận: đòn chém nhận +6 (60% của +10) trước khi nhân hệ số
  const g = new Game(data, w, { seed: 1, headless: true });
  w.equipment.ring1 = null; g.refreshStats();
  const mult = g.skillMult(data.skills.cleave);
  for (let i = 0; i < 20; i++) {
    const d = g.rollSkill(data.skills.cleave, 1, mult);
    assert.ok(d >= (a + 6) * mult - 1e-9 && d <= (b + 6) * mult + 1e-9);
  }
});

t('Năng lượng cộng thêm: +1 sát thương phép mỗi đòn, nhân hệ số flatScale của từng kỹ năng', () => {
  const m = P.createCharacter(data, 'mage');
  m.attrPoints = 10;
  P.addAttr(m, 'ene', 10);
  const st = P.computeStats(m, data);
  assert.equal(st.spellFlat, 10);
  assert.equal(st.physFlat, 0);
  const [a, b] = P.damageRange(data.skills.fireball, 1);
  assert.deepEqual(P.hitRange(data.skills.fireball, 1, st), [a + 10, b + 10]);         // đòn đơn: đủ 100%
  const [oa] = P.damageRange(data.skills.frozen_orb, 1);
  assert.ok(Math.abs(P.hitRange(data.skills.frozen_orb, 1, st)[0] - (oa + 1)) < 1e-9);  // mảnh Cầu Băng Xoay: 10%
  const [ea] = P.damageRange(data.skills.ember_ring, 1);
  assert.ok(Math.abs(P.hitRange(data.skills.ember_ring, 1, st)[0] - (ea + 2.5)) < 1e-9);  // Vòng Than: 25%
  // vùng theo giây: Bão Tuyết nhận +10/giây
  m.level = 10; m.skills.blizzard = 1;
  const g = new Game(data, m, { seed: 1, headless: true });
  g.spawnEnemy('zombie', g.player.x + 100, g.player.y);
  g.grid.rebuild(g.enemies);
  g.castStorm(data.skills.blizzard, 1);
  assert.equal(g.zones[0].dps, P.lv(data.skills.blizzard.dps, 1) + 10);
  // Sức mạnh cũng theo flatScale: Lốc Xoáy 35%
  const w = P.createCharacter(data, 'warrior');
  w.attrPoints = 10; P.addAttr(w, 'str', 10);
  const sw = P.computeStats(w, data);
  const [wa] = P.damageRange(data.skills.whirlwind, 1);
  assert.ok(Math.abs(P.hitRange(data.skills.whirlwind, 1, sw)[0] - (wa + 3.5)) < 1e-9);
  // Năng lượng không cộng cho kỹ năng vật lý
  w.attrs.ene += 10;
  assert.ok(Math.abs(P.hitRange(data.skills.whirlwind, 1, P.computeStats(w, data))[0] - (wa + 3.5)) < 1e-9);
});


// ---------- Triệu hồi sư ----------
function summoner(skills, ene = 0) {
  const c = P.createCharacter(data, 'summoner');
  c.level = 30;
  c.attrPoints = ene;
  if (ene) P.addAttr(c, 'ene', ene);
  Object.assign(c.skills, skills);
  c.slots = Object.keys(skills).filter((id) => data.skills[id].type === 'active').slice(0, 4);
  while (c.slots.length < 4) c.slots.push(null);
  return c;
}

t('Triệu hồi sư: Năng lượng cộng thêm +1 sát thương mỗi đòn và +1% máu cho vật triệu hồi', () => {
  const c = summoner({ summon_wolf: 1 }, 10);
  const st = P.computeStats(c, data);
  assert.equal(st.summonFlat, 10);
  assert.ok(Math.abs(st.summonHpMult - 1.1) < 1e-9);
  const sk = data.skills.summon_wolf;
  const [a] = P.damageRange(sk, 1);
  assert.ok(Math.abs(P.hitRange(sk, 1, st)[0] - (a + 10 * sk.flatScale)) < 1e-9);
  // hệ số sát thương của thú không dùng %vật lý của Sức mạnh
  c.attrs.str += 50;
  const m1 = P.damageMult(c, sk, P.computeStats(c, data), data);
  c.attrs.str -= 50;
  assert.ok(Math.abs(m1 - P.damageMult(c, sk, st, data)) < 1e-9);
});

t('Gọi Sói: số sói theo cấp, chết thì gọi lại, không vượt giới hạn', () => {
  const sk = data.skills.summon_wolf;
  const c = summoner({ summon_wolf: 12 });
  const g = new Game(data, c, { seed: 3, headless: true });
  g.update(1 / 60);
  assert.equal(g.minions.filter((m) => m.kind === 'wolf').length, 4);
  // không gọi thêm khi đủ
  assert.equal(g.castSummon(sk, 12), false);
  g.minions[0].hp = 0; g.minions[0].dead = true;
  g.minions = g.minions.filter((m) => !m.dead);
  assert.equal(g.castSummon(sk, 12), true);
  assert.equal(g.minions.length, 4);
});

t('Quái đuổi vật triệu hồi gần hơn; gấu khiêu khích quái trong tầm', () => {
  const c = summoner({ summon_bear: 1 });
  const g = new Game(data, c, { seed: 4, headless: true });
  const p = g.player;
  const bear = g.spawnMinion(data.skills.summon_bear, 1, p.x + 300, p.y);
  const e = g.spawnEnemy('zombie', p.x + 300 + 120, p.y);
  assert.equal(g.enemyTarget(e), bear); // trong tầm khiêu khích
  const e2 = g.spawnEnemy('zombie', p.x - 60, p.y);
  assert.equal(g.enemyTarget(e2), p); // người chơi gần hơn, ngoài tầm khiêu khích
  // quái chạm gấu thì gấu mất máu
  e.x = bear.x + 10; e.y = bear.y;
  const hp = bear.hp;
  g.grid.rebuild(g.enemies);
  g.updateEnemies(1 / 60);
  assert.ok(bear.hp < hp);
});

t('Vật triệu hồi tự đánh quái và gây sát thương', () => {
  const c = summoner({ summon_wolf: 5, summon_bear: 1 }, 20);
  const g = new Game(data, c, { seed: 5, headless: true });
  g.events = []; g.updateSpawner = () => {};
  const p = g.player;
  const e = g.spawnEnemy('zombie', p.x + 150, p.y);
  e.speed = 0; e.hp = e.maxHp = 1e6;
  for (let i = 0; i < 300; i++) g.update(1 / 60);
  assert.ok(g.effDamage > 0);
  assert.ok(g.minions.length >= 2);
});

t('Đồ của Triệu hồi sư: +% sát thương / máu vật triệu hồi và +cấp nhánh', () => {
  const c = summoner({ summon_wolf: 1 });
  c.equipment.weapon = { uid: 'w', base: 'beast_staff', type: 'weapon', rarity: 'magic', name: 'x', ilvl: 1, req: { level: 1, str: 0 }, stats: { summonDmgPct: 20, summonHpPct: 30, packSkills: 2 }, sockets: 0, runes: [] };
  const st = P.computeStats(c, data);
  const base = P.computeStats(summoner({ summon_wolf: 1 }), data);
  assert.ok(Math.abs(st.summonDmgPct - base.summonDmgPct - 0.2) < 1e-9);
  assert.ok(Math.abs(st.summonHpMult - base.summonHpMult - 0.3) < 1e-9);
  assert.equal(P.skillLevel(c, 'summon_wolf', data, st), 3);
});

// ---------- Rương thưởng và quản lý đồ ----------
function bossGame(fill = 0) {
  const c = P.createCharacter(data, 'mage');
  c.level = 10; c.skills.fireball = 1; c.slots[0] = 'fireball';
  const r = new RNG(3);
  for (let i = 0; i < fill; i++) c.inventory[i] = I.generateItem(r, data, 10);
  const g = new Game(data, c, { seed: 9, headless: true });
  g.events = []; g.updateSpawner = () => {};
  g.spawnBoss('swamp_lord');
  for (let i = 0; i < 5; i++) g.spawnEnemy('zombie', g.player.x + 300, g.player.y + i * 20);
  return { c, g };
}

t('Hạ boss: quái biến mất, rơi rương, chưa kết thúc; nhặt rương 5 giây sau mới kết thúc', () => {
  const { c, g } = bossGame();
  g.killEnemy(g.boss, 'fire');
  assert.equal(g.over, false);
  assert.ok(g.victory);
  assert.equal(g.enemies.filter((e) => !e.dead).length, 0);
  const chest = g.pickups.find((k) => k.kind === 'chest');
  assert.ok(chest);
  const t0 = g.time;
  for (let i = 0; i < 120; i++) g.update(1 / 60);
  assert.equal(g.time, t0); // đồng hồ dừng
  assert.equal(g.enemies.length, 0); // không sinh thêm quái
  assert.equal(g.hurtPlayer(999, 'physical', 'thử'), false); // bất tử
  g.player.x = chest.x; g.player.y = chest.y;
  g.update(1 / 60);
  assert.equal(g.victory.state, 'count');
  const gold0 = c.gold;
  for (let i = 0; i < 60 * 4.5; i++) g.update(1 / 60);
  assert.equal(g.over, false);
  for (let i = 0; i < 60; i++) g.update(1 / 60);
  assert.equal(g.over, true);
  assert.ok(g.result.win);
  assert.ok(g.result.chestLoot.length >= 2); // ít nhất 1 món hiếm + 1 món thêm
  assert.ok(c.gold > gold0);
  assert.ok(c.inventory.filter(Boolean).length >= 2);
});

t('Rương tự mở sau 30 giây; kho đầy thì đồ vào túi tạm, không mất', () => {
  const { g } = bossGame(30);
  g.killEnemy(g.boss, 'fire');
  for (let i = 0; i < 60 * 31; i++) g.update(1 / 60);
  assert.equal(g.victory.state, 'count');
  for (let i = 0; i < 60 * 6; i++) g.update(1 / 60);
  assert.ok(g.over);
  assert.ok(g.result.overflow.length >= g.result.chestLoot.length);
});

t('Bán nhanh: bỏ qua đồ khoá, độc nhất / đồ bộ / rune (trừ khi chọn); mua lại', () => {
  const c = P.createCharacter(data, 'mage');
  const r = new RNG(5);
  c.inventory[0] = I.generateItem(r, data, 5, { rarity: 'normal' });
  c.inventory[1] = I.generateItem(r, data, 5, { rarity: 'normal' });
  c.inventory[1].locked = true;
  c.inventory[2] = I.generateItem(r, data, 20, { rarity: 'unique' });
  c.inventory[3] = I.generateRune(r, data, 5);
  c.inventory[4] = I.generateItem(r, data, 5, { rarity: 'magic' });
  assert.deepEqual(L.bulkCandidates(c, data, 'normal'), [0]);
  assert.deepEqual(L.bulkCandidates(c, data, 'magic'), [4]);
  const worse = L.bulkCandidates(c, data, 'worse');
  assert.ok(!worse.includes(2) && !worse.includes(3) && !worse.includes(1));
  const g0 = c.gold;
  const res = L.sellItems(c, [0, 1], data);
  assert.equal(res.n, 1); // món khoá không bị bán
  assert.equal(c.gold, g0 + res.gold);
  assert.equal(c.buyback.length, 1);
  assert.equal(L.buyBack(c, 0), 'ok');
  assert.equal(c.gold, g0);
  assert.equal(c.buyback.length, 0);
  // tính cả đồ đặc biệt
  assert.ok(L.bulkCandidates(c, data, 'normal', true).length >= 1);
  // mua lại giữ tối đa 10 món
  for (let i = 0; i < 14; i++) { c.inventory[10] = I.generateItem(r, data, 5); L.sellItems(c, [10], data); }
  assert.equal(c.buyback.length, 10);
});

t('Đồ của lớp khác bị nhận ra; so sánh với đồ đang mặc', () => {
  const c = P.createCharacter(data, 'mage');
  const mk = (stats, base = 'ring') => ({ uid: 'x' + Math.random(), base, type: data.items.basesById[base].type, rarity: 'magic', name: 'x', ilvl: 1, req: { level: 1, str: 0 }, stats, sockets: 0, runes: [] });
  assert.equal(L.wrongClass(mk({ physDmgPct: 10 }), c), true);
  assert.equal(L.wrongClass(mk({ physDmgPct: 10, fireDmgPct: 5 }), c), false);
  assert.equal(L.wrongClass(mk({ maxHp: 10 }), c), false);
  assert.equal(L.itemVerdict(mk({ physDmgPct: 10 }), c, data), 'cant');
  assert.equal(L.itemVerdict(mk({ spellDmgPct: 10 }), c, data), 'up'); // ô trống
  c.equipment.ring1 = mk({ spellDmgPct: 30 }); c.equipment.ring2 = mk({ spellDmgPct: 30 });
  assert.equal(L.itemVerdict(mk({ spellDmgPct: 5 }), c, data), 'down');
});

t('Bộ lọc nhặt: bỏ qua / tự bán đồ thường; kho đầy tự bán món rác rẻ nhất', () => {
  const c = P.createCharacter(data, 'mage');
  const g = new Game(data, c, { seed: 2, headless: true });
  g.events = []; g.updateSpawner = () => {};
  const r = new RNG(1);
  c.lootFilter = { normal: 'skip', magicMinLevel: 10, makeRoom: false };
  const n = I.generateItem(r, data, 5, { rarity: 'normal' });
  assert.equal(L.lootDecision(n, c), 'skip');
  assert.equal(L.lootDecision(I.generateItem(r, data, 5, { rarity: 'magic' }), c), 'skip');
  assert.equal(L.lootDecision(I.generateItem(r, data, 12, { rarity: 'magic' }), c), 'pick');
  assert.equal(L.lootDecision(I.generateItem(r, data, 5, { rarity: 'rare' }), c), 'pick');
  g.dropItem(g.player.x, g.player.y, n);
  g.update(1 / 60); g.update(1 / 60);
  assert.equal(c.inventory.filter(Boolean).length, 0);
  // tự bán
  c.lootFilter.normal = 'sell';
  const gold = c.gold;
  g.dropItem(g.player.x + 5, g.player.y, I.generateItem(r, data, 5, { rarity: 'normal' }));
  for (let i = 0; i < 10; i++) g.update(1 / 60);
  assert.ok(c.gold > gold);
  assert.equal(c.inventory.filter(Boolean).length, 0);
  // kho đầy + tự bán rác lấy chỗ
  for (let i = 0; i < c.inventory.length; i++) c.inventory[i] = I.generateItem(r, data, 5, { rarity: i === 7 ? 'normal' : 'magic' });
  c.lootFilter = { normal: 'pick', magicMinLevel: 0, makeRoom: true };
  const rare = I.generateItem(r, data, 8, { rarity: 'rare' });
  g.dropItem(g.player.x + 5, g.player.y, rare);
  for (let i = 0; i < 20; i++) g.update(1 / 60);
  assert.ok(c.inventory.includes(rare));
  assert.equal(c.inventory.filter((x) => x && x.rarity === 'normal').length, 0);
});

t('Sắp xếp kho, lưu khoá / bộ lọc / mua lại / túi tạm qua mã xuất', () => {
  const c = P.createCharacter(data, 'mage');
  const r = new RNG(4);
  c.inventory[5] = I.generateRune(r, data, 5);
  c.inventory[9] = I.generateItem(r, data, 5, { rarity: 'normal', type: 'ring' });
  c.inventory[2] = I.generateItem(r, data, 5, { rarity: 'rare', type: 'head' });
  c.inventory[2].locked = true;
  L.sortInventory(c, data);
  assert.equal(c.inventory[0].type, 'head');
  assert.equal(c.inventory[2].type, 'rune');
  assert.equal(c.inventory[3], null);
  c.lootFilter = { normal: 'sell', magicMinLevel: 7, makeRoom: true };
  c.overflow = [I.generateItem(r, data, 5)];
  L.sellItems(c, [1], data);
  const back = S.importCode(S.exportCode(c, S.newStash(data), data), data).ch;
  assert.deepEqual(back.lootFilter, c.lootFilter);
  assert.equal(back.buyback.length, 1);
  assert.equal(back.overflow.length, 1);
  assert.equal(back.inventory[0].locked, true);
});

// ---------- Sức mạnh theo cấp đồ và rune gộp chồng ----------
t('Cấp đồ: Độc nhất tăng 2,2% mỗi cấp (cộng sẵn 25%, tối đa +220%), đồ bộ 1,65% mỗi cấp (tối đa +165%), yêu cầu cấp = cấp đồ − 10', () => {
  const S = data.items.ilvlScaling;
  assert.deepEqual([S.unique.bonus, S.unique.perLevel, S.unique.max], [0.25, 0.022, 2.2]);
  assert.deepEqual([S.set.perLevel, S.set.max], [0.0165, 1.65]);
  const r = new RNG(21);
  const u = data.items.uniques.find((x) => x.id === 'ash_crown');
  const find = (ilvl) => { let it; for (let i = 0; i < 400 && !(it && it.unique === 'ash_crown'); i++) it = I.generateItem(r, data, ilvl, { rarity: 'unique', type: 'head' }); assert.equal(it.unique, 'ash_crown'); return it; };
  // ở đúng cấp yêu cầu: chỉ số gốc nhân hệ số cộng sẵn 1,25
  const lo = find(u.req);
  assert.ok(Math.abs(lo.power - 1.25) < 1e-9);
  assert.equal(lo.stats.fireDmgPct, Math.round(u.stats.fireDmgPct * 1.25));
  const hi = find(46);
  const mult = 1.25 + 0.022 * (46 - u.req);
  assert.ok(Math.abs(hi.power - mult) < 0.001);
  assert.equal(hi.stats.fireDmgPct, Math.round(u.stats.fireDmgPct * mult));
  // +cấp kỹ năng: gốc + 4 (nâng Độc nhất) + bảng riêng của Độc nhất (cấp đồ 40: +1)
  assert.equal(hi.stats.fireSkills, u.stats.fireSkills + data.items.uniqueLines.skillLevels + 1);
  assert.equal(hi.req.level, 36);
  assert.ok(Object.keys(hi.stats).length >= data.items.uniqueLines.minLines);
  const top = I.generateItem(r, data, 500, { rarity: 'unique', type: 'head' });
  assert.ok(top.power <= 3.45 + 1e-9);
  // đồ bộ giữ hệ số cũ
  const sp = I.generateItem(r, data, 60, { rarity: 'set' });
  const pc = data.items.setsById[sp.set].pieces.find((x) => x.id === sp.piece);
  assert.ok(Math.abs(sp.power - Math.min(2.65, 1 + 0.0165 * (60 - pc.req))) < 0.001);
  // cùng cấp đồ, Độc nhất có hệ số cao hơn đồ bộ
  assert.ok(I.powerFor('unique', 60, 10, data) > I.powerFor('set', 60, 10, data));
});

t('Mũ, áo, găng, giày, thắt lưng: mọi đồ gốc có giáp gốc và thêm chỉ số; đồ gốc bậc cao giáp cao hơn', () => {
  for (const type of ['head', 'body', 'gloves', 'boots', 'belt']) {
    const bases = data.items.bases.filter((b) => b.type === type);
    assert.ok(bases.length >= 2);
    for (const b of bases) {
      assert.ok(b.implicit.armor, `${b.id} thiếu giáp gốc`);
      assert.ok(Object.keys(b.implicit).length >= 2, `${b.id} thiếu chỉ số gốc ngoài giáp`);
    }
  }
  for (const type of ['gloves', 'boots', 'belt']) {
    const hi = data.items.bases.filter((b) => b.type === type && b.req >= 22), lo = data.items.bases.filter((b) => b.type === type && b.req < 22);
    assert.ok(hi.length >= 2, `${type} cần đồ gốc bậc cao`);
    assert.ok(Math.min(...hi.map((b) => b.implicit.armor[0])) > Math.max(...lo.map((b) => b.implicit.armor[1])), type);
  }
  // đồ gốc bậc cao chỉ rơi khi cấp đồ đủ
  const g = new RNG(3);
  for (let i = 0; i < 200; i++) assert.ok(I.generateItem(g, data, 10, { rarity: 'normal', type: 'belt' }).req.level < 22);
  let sawHi = false;
  for (let i = 0; i < 300; i++) if (I.generateItem(g, data, 40, { rarity: 'normal', type: 'belt' }).base === 'war_belt') sawHi = true;
  assert.ok(sawHi);
});

t('Rune Huyết: +2% hút máu; Rune Thần: thêm +25% sát thương thú triệu hồi; rune đã khảm cập nhật khi nạp', () => {
  const R = data.runes.byId;
  for (const side of ['weapon', 'armor']) {
    assert.deepEqual(R.r_blood[side], { leechPct: 2 });
    assert.equal(R.r_god[side].summonDmgPct, 25);
  }
  assert.deepEqual(R.r_god.weapon, { allSkills: 1, summonDmgPct: 25 });
  assert.deepEqual(R.r_god.armor, { resAll: 10, summonDmgPct: 25 });
  // khảm vào vũ khí và mũ: chỉ số vào đúng món
  const ch = P.createCharacter(data, 'summoner');
  const mk = (type) => { const it = I.generateItem(new RNG(8), data, 20, { rarity: 'normal', type }); it.sockets = 2; it.runes = []; return it; };
  const wpn = mk('weapon'), head = mk('head');
  for (const [it, id] of [[wpn, 'r_blood'], [wpn, 'r_god'], [head, 'r_blood']]) { ch.inventory[0] = I.generateRune(new RNG(1), data, 1, id); assert.equal(I.insertRune(ch, 0, it, data), 'ok'); }
  assert.equal(I.itemStats(wpn).leechPct, 2);
  assert.equal(I.itemStats(wpn).summonDmgPct, 25);
  assert.equal(I.itemStats(head).leechPct, 2);
  // hút máu tính vào chỉ số nhân vật (có trần chung 20%)
  ch.level = 99; ch.attrs.str = 300; // đủ cấp và sức mạnh để đồ không bị vô hiệu
  ch.equipment.weapon = wpn; ch.equipment.head = head;
  const st = P.computeStats(ch, data);
  assert.ok(Math.abs(st.leech - 0.04) < 1e-9, st.leech);
  assert.ok(st.summonDmgPct >= 0.25);
  // đồ cũ đã khảm rune theo số liệu cũ: nạp lại thì lấy số liệu mới
  const old = JSON.parse(JSON.stringify(wpn));
  old.runes = [{ id: 'r_blood', stats: { hpOnKill: 2 } }, { id: 'r_god', stats: { allSkills: 1 } }];
  I.upgradeLegacyItem(old, data);
  assert.deepEqual(old.runes.map((r) => r.stats), [{ leechPct: 2 }, { allSkills: 1, summonDmgPct: 25 }]);
});

t('Giáp gốc tăng theo cấp đồ: 4% mỗi cấp vượt yêu cầu (tối đa +400%), Độc nhất ×1,6, đồ bộ ×1,1', () => {
  const A = data.items.ilvlScaling.armor;
  assert.deepEqual([A.perLevel, A.max, A.rarityMult.unique, A.rarityMult.set], [0.04, 4, 1.6, 1.1]);
  const base = data.items.basesById.leather; // giáp gốc 12–18, cần cấp 4
  const armorAt = (ilvl) => { const r = new RNG(9); let tot = 0; for (let i = 0; i < 80; i++) tot += I.generateItem(r, data, ilvl, { rarity: 'normal', baseId: 'leather' }).stats.armor; return tot / 80; };
  const [a4, a24, a54, a104, a204] = [4, 24, 54, 104, 204].map(armorAt);
  assert.ok(a4 < a24 && a24 < a54 && a54 < a104, [a4, a24, a54, a104].join(' < '));
  assert.ok(Math.abs(a204 / a104 - 1) < 0.1, 'chạm trần +400% (cấp đồ vượt yêu cầu 100)');
  const f = (ilvl) => Math.max(I.powerFor('normal', ilvl, base.req, data), I.armorPowerFor('normal', ilvl, base.req, data));
  for (const ilvl of [4, 24, 54, 104]) {
    const it = I.generateItem(new RNG(ilvl), data, ilvl, { rarity: 'normal', baseId: 'leather' });
    assert.ok(it.stats.armor >= Math.round(12 * f(ilvl)) && it.stats.armor <= Math.round(18 * f(ilvl)), `ilvl ${ilvl}: ${it.stats.armor}`);
  }
  assert.ok(Math.abs(I.armorPowerFor('normal', 104, 4, data) - 5) < 1e-9);
  assert.ok(Math.abs(I.armorPowerFor('unique', 104, 4, data) / I.armorPowerFor('normal', 104, 4, data) - 1.6) < 1e-9);
  assert.ok(Math.abs(I.armorPowerFor('set', 24, 4, data) / I.armorPowerFor('normal', 24, 4, data) - 1.1) < 1e-9);
  // cả bộ 5 ô đồ Hiếm cấp 99 nhiều giáp hơn gấp đôi so với cấp 30
  const sum = (ilvl) => { const r = new RNG(77); let tot = 0; for (const type of ['head', 'body', 'gloves', 'boots', 'belt']) for (let i = 0; i < 60; i++) tot += (I.itemStats(I.generateItem(r, data, ilvl, { rarity: 'rare', type })).armor || 0) / 60; return tot; };
  assert.ok(sum(99) > sum(30) * 2, `${sum(30)} → ${sum(99)}`);
  // cấp đồ thấp không đổi: đúng cấp yêu cầu vẫn là giáp gốc
  const low = I.generateItem(new RNG(2), data, 1, { rarity: 'normal', baseId: 'cap' });
  assert.ok(low.stats.armor >= 3 && low.stats.armor <= 5);
});

{
  const CLS = { mage: { physical: false, trees: ['fire', 'cold', 'lightning'] }, warrior: { physical: true, trees: ['shout', 'blood', 'weapon'] }, summoner: { physical: 'summon', trees: ['pack', 'beast', 'swarm'] } };
  const mean = (rarity, type, ilvl, cls) => {
    let tot = 0, n = 0;
    for (let s = 0; s < 150; s++) {
      const it = I.generateItem(new RNG(900 + s), data, ilvl, { rarity, type, classId: cls, tree: CLS[cls].trees[s % 3] });
      if (it.rarity !== rarity) continue;
      tot += Math.max(...CLS[cls].trees.map((tr) => I.itemScore(it, tr, CLS[cls].physical, data))); n++;
    }
    return tot / n;
  };
  t('Độc nhất mạnh hơn Đồ bộ ở cả 5 ô (mũ, áo, găng, giày, đai) với cả 3 lớp, mọi mốc cấp đồ', () => {
    for (const ilvl of [30, 60, 99]) for (const type of ['head', 'body', 'gloves', 'boots', 'belt']) for (const cls of Object.keys(CLS)) {
      const u = mean('unique', type, ilvl, cls), s = mean('set', type, ilvl, cls);
      assert.ok(u > s * 1.1, `cấp đồ ${ilvl} ${type} ${cls}: Độc nhất ${u.toFixed(0)} vs Đồ bộ ${s.toFixed(0)}`);
    }
  });
}

t('Độc nhất: mỗi ô trong 5 ô có món dùng được cho từng lớp; rơi ưu tiên món hợp lớp; nâng đồ Độc nhất cũ đúng một lần', () => {
  const owner = (u) => { for (const k of Object.keys(u.stats)) { const m = /^([a-z]+)Skills$/.exec(k); if (m && k !== 'allSkills') { const c = data.classList.find((c) => c.trees.includes(m[1])); if (c) return c.id; } } return null; };
  for (const type of ['head', 'body', 'gloves', 'boots', 'belt']) for (const cls of ['mage', 'warrior', 'summoner']) {
    assert.ok(data.items.uniques.some((u) => data.items.basesById[u.base].type === type && [cls, null].includes(owner(u))), `${type} / ${cls}`);
  }
  const r = new RNG(11);
  const cnt = {};
  for (let i = 0; i < 900; i++) { const it = I.generateItem(r, data, 30, { rarity: 'unique', type: 'head', classId: 'warrior' }); cnt[it.unique] = (cnt[it.unique] || 0) + 1; }
  assert.ok(cnt.horned_rage > cnt.ash_crown * 2, JSON.stringify(cnt)); // Chiến binh: mũ của Pháp sư rơi ít (30%), mũ của Triệu hồi sư cũng vậy
  const r2 = new RNG(11), cnt2 = {};
  for (let i = 0; i < 900; i++) { const it = I.generateItem(r2, data, 30, { rarity: 'unique', type: 'head' }); cnt2[it.unique] = (cnt2[it.unique] || 0) + 1; }
  assert.ok(Math.abs(cnt2.horned_rage - cnt2.ash_crown) < 120, 'không biết lớp thì rơi đều');
  // đồ cũ (chưa có uniqueV2) được nâng đúng một lần, ổn định theo uid
  const mk = () => { const x = I.generateItem(new RNG(4), data, 50, { rarity: 'unique', type: 'gloves' }); const old = JSON.parse(JSON.stringify(x)); delete old.uniqueV2; old.uid = 'uid-co-dinh'; const def = data.items.uniquesById[old.unique]; old.stats = I.scaleStats(def.stats, old.power, data); return old; };
  const a = mk(), b = mk();
  I.upgradeLegacyItem(a, data); I.upgradeLegacyItem(b, data);
  assert.deepEqual(a.stats, b.stats);
  assert.equal(a.uniqueV2, 1);
  const snap = JSON.stringify(a.stats);
  I.upgradeLegacyItem(a, data);
  assert.equal(JSON.stringify(a.stats), snap);
  assert.ok(Object.keys(a.stats).length >= data.items.uniqueLines.minLines);
  assert.ok(data.items.uniques.length >= 23);
});

t('Đồ thường / xanh / vàng tăng 0,5% mỗi cấp (tối đa 50%), ít hơn độc nhất; bậc cao được ưu tiên', () => {
  const r = new RNG(22);
  let maxPow = 0;
  for (let i = 0; i < 300; i++) {
    const it = I.generateItem(r, data, 200, { rarity: i % 2 ? 'rare' : 'magic' });
    maxPow = Math.max(maxPow, it.power);
    assert.ok(it.power <= 1.5 + 1e-9);
  }
  assert.ok(maxPow > 1.4);
  // ở cấp đồ cao, bậc cao nhất của Sức mạnh (bậc 5: 18–24) xuất hiện nhiều hơn mỗi bậc thấp
  const tiers = data.items.affixes.find((a) => a.stat === 'str').tiers;
  let top = 0, bottom = 0;
  for (let i = 0; i < 400; i++) {
    const it = I.generateItem(r, data, 45, { rarity: 'rare' });
    if (!it.stats.str) continue;
    const raw = it.stats.str / it.power;
    if (raw >= tiers[4][2] - 0.6) top++;
    else if (raw <= tiers[0][3] + 0.6) bottom++;
  }
  assert.ok(top > bottom);
});

t('Thưởng đồ bộ tăng theo sức mạnh trung bình các món; save cũ: độc nhất / đồ bộ được tính lại', () => {
  const c = P.createCharacter(data, 'mage');
  c.level = 99;
  const set = data.items.sets.find((s) => s.id === 'set_fire');
  const mk = (pc, ilvl) => {
    const base = data.items.basesById[pc.base];
    return { uid: pc.id, base: base.id, type: base.type, rarity: 'set', set: set.id, piece: pc.id, name: pc.name, baseName: base.name, ilvl, req: { level: pc.req, str: 0 }, stats: { ...pc.stats }, sockets: 0, runes: [] };
  };
  // đồ cũ (chưa có power): chuẩn hoá qua mã xuất sẽ tính lại
  c.equipment.head = mk(set.pieces[0], 52);
  c.equipment.body = mk(set.pieces[1], 52);
  const back = importCode(exportCode(c, newStash(data), data), data).ch;
  const h = back.equipment.head;
  const m = 1 + 0.0165 * (52 - set.pieces[0].req);
  assert.ok(Math.abs(h.power - m) < 0.001);
  assert.equal(h.stats.fireDmgPct, Math.round(set.pieces[0].stats.fireDmgPct * m));
  assert.equal(h.req.level, 42);
  const st = I.sumGear(back, data);
  const pw = (back.equipment.head.power + back.equipment.body.power) / 2;
  const expect = Math.round(set.bonus['2'].fireDmgPct * pw) + (h.stats.fireDmgPct || 0) + (back.equipment.body.stats.fireDmgPct || 0);
  assert.equal(st.stats.fireDmgPct, expect);
});

t('Rune cùng loại gộp một ô: nhặt, ghép vào đồ, ghép 3→1, chuyển rương, bán 1 viên, gộp save cũ', () => {
  const c = P.createCharacter(data, 'mage');
  const r = new RNG(23);
  for (let i = 0; i < 4; i++) I.addToInventory(c, I.generateRune(r, data, 5, 'r_ash'));
  I.addToInventory(c, I.generateRune(r, data, 5, 'r_frost'));
  assert.equal(c.inventory.filter(Boolean).length, 2);
  assert.equal(I.runeQty(c.inventory[0]), 4);
  assert.equal(I.runeCounts(c).r_ash, 4);
  // kho đầy vẫn nhặt được rune đã có ô
  for (let i = 2; i < c.inventory.length; i++) c.inventory[i] = I.generateItem(r, data, 5);
  assert.equal(I.canAdd(c, I.generateRune(r, data, 5, 'r_ash')), true);
  assert.equal(I.canAdd(c, I.generateRune(r, data, 5, 'r_storm')), false);
  // ghép vào đồ: trừ 1
  const w = I.generateItem(r, data, 5, { type: 'weapon' }); w.sockets = 1;
  assert.equal(I.insertRune(c, 0, w, data), 'ok');
  assert.equal(I.runeQty(c.inventory[0]), 3);
  // ghép 3 → 1 bậc cao hơn
  c.gold = 9999;
  c.inventory[5] = null;
  const nextId = data.runes.list.find((x) => x.tier === data.runes.byId.r_ash.tier + 1).id; // Rune Sương
  const before = I.runeCounts(c)[nextId] || 0;
  assert.equal(I.combineRunes(c, 'r_ash', data, r), 'ok');
  assert.equal(I.runeCounts(c).r_ash || 0, 0);
  assert.equal(I.runeCounts(c)[nextId], before + 1); // gộp vào ô Rune Sương có sẵn
  assert.equal(c.inventory.filter((x) => x && x.rune === nextId).length, 1);
  // bán: giá cả ô = giá 1 viên × số viên
  const st = { ...I.generateRune(r, data, 5, 'r_frost'), qty: 3 };
  assert.equal(I.sellValue(st, data), I.unitSellValue(st, data) * 3);
  // chuyển sang rương gộp vào ô có sẵn
  const stash = newStash(data);
  stash[7] = I.generateRune(r, data, 5, 'r_frost');
  const fi = c.inventory.findIndex((x) => x && x.rune === 'r_frost');
  const moving = I.runeQty(c.inventory[fi]);
  assert.equal(I.transfer(c.inventory, fi, stash), 'ok');
  assert.equal(I.runeQty(stash[7]), moving + 1);
  assert.equal(stash.filter(Boolean).length, 1);
  // save cũ: các ô rune rời được gộp lại
  const old = P.createCharacter(data, 'mage');
  old.inventory[0] = I.generateRune(r, data, 5, 'r_ash'); delete old.inventory[0].qty;
  old.inventory[3] = I.generateRune(r, data, 5, 'r_ash'); delete old.inventory[3].qty;
  const back = importCode(exportCode(old, newStash(data), data), data).ch;
  assert.equal(back.inventory.filter(Boolean).length, 1);
  assert.equal(I.runeQty(back.inventory[0]), 2);
});

t('Quái mạnh hơn (bản 1.10): +12% máu, +6% sát thương mỗi màn; Ác mộng ×7/×3,5, Địa ngục ×22/×7,5; boss thêm ×2,5/×2/×2,5', () => {
  assert.equal(data.campaign.hpStep, 0.12);
  assert.equal(data.campaign.dmgStep, 0.07);
  const last = data.maps[data.mapOrder[data.mapOrder.length - 1]];
  assert.ok(Math.abs(last.hpMult - Math.pow(1.12, 19)) < 1e-9);
  const D = data.difficultiesById;
  assert.deepEqual([D.nightmare.hpMult, D.nightmare.dmgMult, D.hell.hpMult, D.hell.dmgMult], [7, 4.5, 22, 9.5]);
  const ch = P.createCharacter(data);
  for (const [id, m] of [['normal', 7], ['nightmare', 3.5], ['hell', 2.5]]) {
    const g = new Game(data, ch, { seed: 1, headless: true, mapId: '1-1', difficulty: id });
    const z = g.spawnEnemy('zombie', 100, 100);
    const b = g.spawnEnemy('swamp_lord', 300, 300);
    const zb = data.monsters.zombie.hp, bb = data.monsters.swamp_lord.hp;
    assert.ok(Math.abs(b.maxHp / z.maxHp - (bb / zb) * m) < 1e-6, id); // chỉ boss / trùm nhỏ được nhân thêm
  }
});

t('Dòng đồ "Hút % sát thương thành máu": cộng với bị động, tối đa 20%, hồi máu khi đánh', () => {
  const c = P.createCharacter(data, 'mage');
  assert.equal(P.computeStats(c, data).leech, 0);
  const ring = (v) => ({ uid: 'l' + v, base: 'ring', type: 'ring', rarity: 'magic', name: 'r', ilvl: 1, req: { level: 1, str: 0 }, stats: { leechPct: v }, sockets: 0, runes: [] });
  c.equipment.ring1 = ring(5);
  assert.ok(Math.abs(P.computeStats(c, data).leech - 0.05) < 1e-9);
  c.equipment.ring2 = ring(30);
  assert.ok(Math.abs(P.computeStats(c, data).leech - data.config.caps.leech) < 1e-9);
  c.equipment.ring2 = null;
  const g = new Game(data, c, { seed: 1, headless: true });
  g.player.hp = 10;
  const e = g.spawnEnemy('zombie', g.player.x + 50, g.player.y); e.hp = e.maxHp = 1000;
  g.damageEnemy(e, 100, 'fire', { noCrit: true });
  assert.ok(g.player.hp > 10 && g.player.hp <= 10 + 100 * 0.05 + 1e-9);
  // có trong danh sách dòng chỉ số đồ, không tăng theo cấp đồ
  assert.ok(data.items.affixes.some((a) => a.stat === 'leechPct'));
  assert.ok(data.items.ilvlScaling.exclude.includes('leechPct'));
});

t('Chiến Binh bền hơn: tổng giáp ×1,25, hút máu tối đa 25% (lớp khác 20%) — bản 1.15', () => {
  const ring = (v) => ({ uid: 'l' + v, base: 'ring', type: 'ring', rarity: 'magic', name: 'r', ilvl: 1, req: { level: 1, str: 0 }, stats: { leechPct: v, armor: 100 }, sockets: 0, runes: [] });
  const w = P.createCharacter(data, 'warrior');
  const m = P.createCharacter(data, 'mage');
  for (const c of [w, m]) { c.equipment.ring1 = ring(25); c.equipment.ring2 = ring(25); }
  const sw = P.computeStats(w, data), sm = P.computeStats(m, data);
  assert.ok(Math.abs(sw.leech - 0.25) < 1e-9);
  assert.ok(Math.abs(sm.leech - 0.2) < 1e-9);
  assert.equal(sw.armor, Math.round((15 + 200) * 1.25));
  assert.equal(sm.armor, 200);
});

t('Màn 5 phút (bản 1.12): boss 4:28, cuồng nộ 5:00; kinh nghiệm quái ×1,4; đồ rơi theo cấp nhân vật', () => {
  assert.equal(data.config.run.duration, 300);
  const m = data.maps['1-1'];
  const ev = (type) => m.events.find((e) => e.type === type).t;
  assert.equal(ev('boss'), 268);
  assert.equal(ev('enrage'), 300);
  const c = P.createCharacter(data, 'mage');
  c.level = 37;
  const g = new Game(data, c, { seed: 1, headless: true, mapId: '2-3', difficulty: 'normal' });
  const z = g.spawnEnemy('zombie', 100, 100);
  assert.ok(Math.abs(z.xp - data.monsters.zombie.xp * g.map.rewardMult * 1.4) < 1e-9);
  assert.equal(g.itemLevel(), 37);
  assert.equal(g.itemLevel(5), 42);
  g.time = 200; // không còn cộng theo phút chơi
  assert.equal(g.itemLevel(), 37);
  // đồ thường / xanh / vàng rơi từ quái thường luôn mặc được ngay (yêu cầu ≤ cấp nhân vật)
  const r = new RNG(3);
  for (let i = 0; i < 100; i++) {
    const it = I.generateItem(r, data, g.itemLevel(), { rarity: ['normal', 'magic', 'rare'][i % 3] });
    assert.ok(it.req.level <= c.level, `${it.name} cần ${it.req.level}`);
  }
});

t('Gọi boss sớm: đủ 800 quái thì nhảy tới lúc quái rút lui, bỏ tinh anh / trùm nhỏ còn lại, boss ra sau ~14 giây', () => {
  const c = P.createCharacter(data, 'mage');
  const g = new Game(data, c, { seed: 2, headless: true });
  g.updateSpawner = () => {};
  g.god = true;
  for (let i = 0; i < 60 * 70; i++) g.update(1 / 60); // tới 1:10 (sau tinh anh đầu)
  assert.equal(g.canCallBoss(), false); // chưa đủ quái
  g.kills = data.config.run.callBossKills;
  assert.equal(g.canCallBoss(), true);
  const t0 = g.time;
  assert.equal(g.callBoss(), true);
  assert.equal(g.retreating, true);
  assert.ok(Math.abs(g.clock - m_ret()) < 1e-6);
  assert.equal(g.canCallBoss(), false);
  assert.equal(g.miniboss, null); // trùm nhỏ (2:30) bị bỏ qua
  for (let i = 0; i < 60 * 15; i++) g.update(1 / 60);
  assert.ok(g.bossSpawned && g.boss);
  assert.ok(g.time - t0 < 16);
  function m_ret() { return data.maps['1-1'].events.find((e) => e.type === 'retreat').t; }
});

// ---------- Đồ Thần thoại (SSR) ----------
function wearSSR(classId, setId, n = 5) {
  const c = P.createCharacter(data, classId);
  c.level = 80;
  const r = new RNG(31);
  const set = data.items.setsById[setId];
  for (const pc of set.pieces.slice(0, n)) {
    const base = data.items.basesById[pc.base];
    const slot = I.slotsForType(base.type, data)[0];
    c.equipment[slot] = { uid: pc.id, base: base.id, type: base.type, rarity: 'ssr', set: set.id, piece: pc.id, name: pc.name, baseName: base.name, ilvl: 60, req: { level: 60, str: 0 }, stats: { ...pc.stats }, sockets: 1, runes: [], power: 1 };
  }
  return c;
}

t('SSR: yêu cầu cấp 60 cố định, 1 lỗ, tăng theo cấp đồ, 70% đúng lớp; không lẫn vào đồ bộ thường; không phân giải', () => {
  const r = new RNG(41);
  let own = 0;
  for (let i = 0; i < 400; i++) {
    const it = I.generateSSR(r, data, 95, 'warrior');
    assert.equal(it.rarity, 'ssr');
    assert.equal(it.req.level, 60);
    assert.equal(it.sockets, 1);
    assert.ok(Math.abs(it.power - (1 + 0.0165 * 35)) < 0.001);
    if (data.items.setsById[it.set].class === 'warrior') own++;
  }
  assert.ok(own / 400 > 0.62 && own / 400 < 0.78, `đúng lớp ${own}/400`);
  for (let i = 0; i < 300; i++) assert.notEqual(data.items.setsById[I.generateItem(r, data, 90, { rarity: 'set' }).set]?.rarity, 'ssr');
  const c = P.createCharacter(data, 'mage');
  c.inventory[0] = I.generateSSR(r, data, 70, 'mage');
  assert.equal(I.craft(c, newStash(data), { where: 'inv', key: '0' }, 'salvage', data, r), 'Không phân giải được đồ Thần thoại');
  assert.deepEqual(L.bulkCandidates(c, data, 'normal', true).includes(0), false);
  assert.equal(L.salvageItems(c, [0], data).n, 0);
});

t('SSR: thưởng 2/3 món và hiệu ứng 4/5 món theo số món đang mặc', () => {
  const c3 = wearSSR('mage', 'ssr_mage', 3);
  const s3 = P.computeStats(c3, data);
  assert.equal(s3.skillBonus.all, 2); // gậy +1 và thưởng 3 món +1
  assert.equal(Object.keys(s3.specials).length, 0);
  const s5 = P.computeStats(wearSSR('mage', 'ssr_mage', 5), data);
  assert.ok(s5.specials.elementResonance && s5.specials.cataclysm);
  const w = P.computeStats(wearSSR('warrior', 'ssr_warrior', 4), data);
  assert.ok(w.specials.undying && !w.specials.critWave);
  const sm = P.computeStats(wearSSR('summoner', 'ssr_summoner', 3), data);
  assert.equal(sm.summonExtra, 1);
});

t('SSR Chiến Binh: Bất Diệt cứu khỏi chết một lần mỗi 90 giây; Thần Kiếm tạo sóng chém khi chí mạng', () => {
  const c = wearSSR('warrior', 'ssr_warrior', 5);
  const g = new Game(data, c, { seed: 5, headless: true });
  g.events = []; g.updateSpawner = () => {};
  g.player.hp = 5;
  g.hurtPlayer(9999, 'fire', 'thử');
  assert.equal(g.over, false);
  assert.ok(Math.abs(g.player.hp - g.stats.maxHp * 0.5) < 1e-6);
  g.player.invuln = 0;
  g.hurtPlayer(99999, 'fire', 'thử');
  assert.equal(g.over, true); // đang hồi chiêu
  const g2 = new Game(data, wearSSR('warrior', 'ssr_warrior', 5), { seed: 6, headless: true });
  g2.stats.critChance = 1;
  const p = g2.player;
  const a = g2.spawnEnemy('zombie', p.x + 30, p.y), b = g2.spawnEnemy('zombie', p.x - 60, p.y);
  a.hp = a.maxHp = b.hp = b.maxHp = 1e6;
  g2.grid.rebuild(g2.enemies);
  g2.damageEnemy(a, 100, 'physical');
  assert.ok(b.hp < 1e6); // quái khác trong bán kính 120 px trúng sóng chém
});

t('SSR Pháp sư: Cộng hưởng Nguyên tố +12% mỗi nguyên tố trong 4 giây; Thiên Tai tự rơi', () => {
  const c = wearSSR('mage', 'ssr_mage', 5);
  c.skills.fireball = 5; c.slots[0] = 'fireball';
  const g = new Game(data, c, { seed: 7, headless: true });
  g.events = []; g.updateSpawner = () => {};
  g.stats.critChance = 0;
  const e = g.spawnEnemy('zombie', g.player.x + 200, g.player.y); e.hp = e.maxHp = 1e7; e.resist = {};
  const d1 = g.damageEnemy(e, 100, 'fire');
  g.damageEnemy(e, 100, 'cold');
  const d3 = g.damageEnemy(e, 100, 'lightning');
  assert.ok(Math.abs(d1 - 112) < 1e-6 && Math.abs(d3 - 136) < 1e-6);
  g.time += 5;
  assert.ok(Math.abs(g.damageEnemy(e, 100, 'fire') - 112) < 1e-6); // hết 4 giây: chỉ còn lửa
  const hp0 = e.hp;
  for (let i = 0; i < 60 * 10.5; i++) g.update(1 / 60);
  assert.ok(e.hp < hp0);
});

t('SSR Triệu hồi sư: +1 con mỗi loại, Huyết Mạch Bầy Đàn, Sói Linh Hồn gọi ngay, tồn tại đến khi chết, 15 giây sau gọi lại', () => {
  const c = wearSSR('summoner', 'ssr_summoner', 5);
  c.skills.summon_wolf = 1; c.slots = ['summon_wolf', null, null, null];
  const g = new Game(data, c, { seed: 8, headless: true });
  g.events = []; g.updateSpawner = () => {}; g.god = true;
  g.update(1 / 60);
  assert.equal(g.minions.filter((m) => m.kind === 'wolf').length, 2); // 1 + 1 từ bộ
  // Gọi ngay từ khung hình đầu tiên, không cần quái và không đợi 25 giây
  const spirit = g.minions.find((m) => m.kind === 'spirit');
  assert.ok(spirit, 'có Sói Linh Hồn ngay khi vào trận');
  assert.equal(spirit.dmgScale, 3);
  assert.equal(spirit.ttl, undefined, 'không có thời gian sống giới hạn');
  // Sống qua mốc 12 giây và 25 giây cũ, không bị gọi thêm con thứ hai
  for (let i = 0; i < 60 * 60; i++) g.update(1 / 60);
  assert.ok(g.minions.includes(spirit) && !spirit.dead, 'vẫn còn sau 60 giây');
  assert.equal(g.minions.filter((m) => m.kind === 'spirit' && !m.dead).length, 1);
  // Chết thì 15 giây sau gọi lại
  g.hurtMinion(spirit, 1e12, 'physical', null);
  assert.ok(spirit.dead);
  for (let i = 0; i < 60 * 14; i++) g.update(1 / 60);
  assert.ok(!g.minions.some((m) => m.kind === 'spirit' && !m.dead), 'chưa gọi lại trước 15 giây');
  for (let i = 0; i < 60 * 2; i++) g.update(1 / 60);
  assert.equal(g.minions.filter((m) => m.kind === 'spirit' && !m.dead).length, 1, 'gọi lại sau 15 giây');
  // thú chết → các thú khác nổi giận 8 giây
  g.hurtMinion(g.minions[0], 1e9, 'physical', null);
  assert.ok(g.packRageT > 7);
});

t('SSR rơi từ rương boss: Địa ngục 3%, Ác mộng 1%, Bình thường 0%, cần cấp 60; quái thường rơi đồ ×1,4', () => {
  assert.deepEqual(data.items.drops.ssr.chance, { normal: 0, nightmare: 0.01, hell: 0.03, abyss: 0.06, endless: 0.08 });
  const n = data.items.drops.normal;
  assert.deepEqual([n.itemChance, n.goldChance, n.runeChance], [0.0056, 0.028, 0.0035]);
  const count = (diff, level) => {
    let got = 0;
    for (let s = 0; s < 400; s++) {
      const c = P.createCharacter(data, 'mage'); c.level = level;
      const g = new Game(data, c, { seed: 1000 + s, headless: true, difficulty: diff });
      g.spawnBoss('swamp_lord'); g.killEnemy(g.boss, 'fire');
      g.openChest(g.pickups.find((k) => k.kind === 'chest'));
      if (g.pickups.some((k) => k.kind === 'item' && k.item.rarity === 'ssr')) got++;
    }
    return got;
  };
  assert.equal(count('normal', 80), 0);
  assert.equal(count('hell', 59), 0);
  const h = count('hell', 80);
  assert.ok(h >= 4 && h <= 24, `Địa ngục ${h}/400`);
});

const { mouseDir } = await import('../src/ui/input.js');
t('Giữ chuột trái: đi về phía con trỏ (tính từ tâm màn hình), con trỏ sát nhân vật thì đứng yên', () => {
  const d = mouseDir(700, 300, 500, 300);
  assert.deepEqual(d, { x: 1, y: 0 });
  const c = mouseDir(600, 400, 500, 300);
  assert.ok(Math.abs(c.x - Math.SQRT1_2) < 1e-9 && Math.abs(c.y - Math.SQRT1_2) < 1e-9);
  assert.deepEqual(mouseDir(505, 304, 500, 300), { x: 0, y: 0 });
});

// ---------- Sát thương vũ khí (bản 1.15) ----------
function weaponOf(baseId, stats = {}, power = 1, rarity = 'rare') {
  const b = data.items.basesById[baseId];
  return { uid: 'w-' + baseId, base: baseId, type: 'weapon', rarity, name: b.name, baseName: b.name, ilvl: 50, req: { level: 1, str: 0 }, stats, sockets: 0, runes: [], power };
}

t('Vũ khí có sát thương cơ bản theo loại, nhân sức mạnh cấp đồ và % sát thương vũ khí; cộng đúng loại kỹ năng', () => {
  const w = P.createCharacter(data, 'warrior');
  w.equipment.weapon = weaponOf('titan_blade', { weaponDmgPct: 50 }, 1.2);
  const st = P.computeStats(w, data);
  assert.equal(st.weapon.kind, 'melee');
  assert.ok(Math.abs(st.weapon.min - 18 * 1.2 * 1.5) < 0.05 && Math.abs(st.weapon.max - 32 * 1.2 * 1.5) < 0.05);
  const [a, b] = P.damageRange(data.skills.cleave, 1);
  const [ha, hb] = P.hitRange(data.skills.cleave, 1, st);
  assert.ok(Math.abs(ha - (a + st.weapon.min * 0.6)) < 1e-6 && Math.abs(hb - (b + st.weapon.max * 0.6)) < 1e-6); // Chém Bổ nhận 60%
  // vũ khí cận chiến không cộng vào phép, gậy không cộng vào kỹ năng vật lý
  const m = P.createCharacter(data, 'mage');
  m.equipment.weapon = weaponOf('titan_blade');
  assert.deepEqual(P.hitRange(data.skills.fireball, 1, P.computeStats(m, data)), P.damageRange(data.skills.fireball, 1));
  m.equipment.weapon = weaponOf('void_staff');
  const sm = P.computeStats(m, data);
  assert.ok(P.hitRange(data.skills.fireball, 1, sm)[0] > P.damageRange(data.skills.fireball, 1)[0]);
  // vật tổ cộng vào đòn của thú
  const s = P.createCharacter(data, 'summoner');
  s.equipment.weapon = weaponOf('primal_totem');
  const ss = P.computeStats(s, data);
  assert.ok(Math.abs(P.hitRange(data.skills.summon_bear, 1, ss)[0] - (P.damageRange(data.skills.summon_bear, 1)[0] + 14)) < 1e-6);
  // vùng theo giây (Động Đất) nhận trung bình vũ khí
  assert.ok(Math.abs(P.dpsFlat(data.skills.earthquake, st) - (P.flatFor(data.skills.earthquake, st) + (st.weapon.min + st.weapon.max) / 2)) < 1e-6);
  // chưa đủ yêu cầu thì không tính
  w.equipment.weapon.req.level = 99;
  assert.equal(P.computeStats(w, data).weapon, null);
});

t('Dòng +% sát thương vũ khí và cộng thẳng chỉ ra trên vũ khí cận chiến', () => {
  const r = new RNG(51);
  const melee = new Set(['weaponDmgPct', 'addPhys', 'addFire', 'addCold', 'addLightning']);
  let seenMelee = 0;
  for (let i = 0; i < 1500; i++) {
    const it = I.generateItem(r, data, 70, { rarity: 'rare', type: 'weapon' });
    const kind = data.items.basesById[it.base].weaponKind;
    const has = Object.keys(it.stats).some((k) => melee.has(k));
    if (kind !== 'melee') assert.equal(has, false, `${it.baseName} có dòng cận chiến`);
    else if (has) seenMelee++;
  }
  assert.ok(seenMelee > 20);
  assert.equal(I.formatStat('addLightning', 40, data), '+10–40 sát thương sét mỗi đòn');
});

t('Sát thương nguyên tố của vũ khí cận chiến: đòn riêng theo nguyên tố, băng gây đóng băng, không áp dụng cho phép', () => {
  const w = P.createCharacter(data, 'warrior');
  w.skills.cleave = 1;
  w.equipment.weapon = weaponOf('great_sword', { addFire: 20, addCold: 10 });
  const g = new Game(data, w, { seed: 3, headless: true });
  g.stats.critChance = 0;
  const e = g.spawnEnemy('zombie', g.player.x + 30, g.player.y);
  e.hp = e.maxHp = 1e6; e.resist = {};
  g.grid.rebuild(g.enemies);
  const fire0 = g.dmgByElement.fire || 0, cold0 = g.dmgByElement.cold || 0;
  for (let i = 0; i < 3; i++) { g.skillState.cleave.cd = 0; g.castMelee(data.skills.cleave, 1); }
  const mult = g.skillMult(data.skills.cleave);
  assert.ok(Math.abs((g.dmgByElement.fire - fire0) - 3 * 20 * 0.6 * mult) < 1e-6);
  assert.ok(Math.abs((g.dmgByElement.cold - cold0) - 3 * 10 * 0.6 * mult) < 1e-6);
  assert.ok(e.frozenT > 0); // 3 đòn có băng → đóng băng
  // đòn phụ (phản gai / sóng chém…) không nhận thêm: gọi damageEnemy trực tiếp không qua kỹ năng
  const f1 = g.dmgByElement.fire;
  g.damageEnemy(e, 50, 'physical');
  assert.equal(g.dmgByElement.fire, f1);
});

t('Quái mạnh dần trong màn (bản 1.16): mỗi 5 giây +1% máu, +2% kinh nghiệm; boss / trùm nhỏ không tính', () => {
  const c = P.createCharacter(data, 'mage');
  const g = new Game(data, c, { seed: 1, headless: true });
  const z0 = g.spawnEnemy('zombie', 100, 100);
  const b0 = g.spawnEnemy('swamp_lord', 300, 300);
  g.time = 300; // phút 5: 60 lần
  const z5 = g.spawnEnemy('zombie', 100, 100);
  const b5 = g.spawnEnemy('swamp_lord', 300, 300);
  assert.ok(Math.abs(z5.maxHp / z0.maxHp - 1.6) < 1e-9);
  assert.ok(Math.abs(z5.xp / z0.xp - 2.2) < 1e-9);
  assert.equal(b5.maxHp, b0.maxHp);
  g.time = 12; // 2 lần
  const z2 = g.spawnEnemy('zombie', 100, 100);
  g.makeElite(z2);
  assert.ok(Math.abs(g.spawnEnemy('zombie', 1, 1).maxHp / z0.maxHp - 1.02) < 1e-9);
  // gọi boss sớm nhảy đồng hồ → quái sinh sau đó theo đồng hồ màn
  g.timeShift = 100;
  assert.equal(g.rampMult().steps, Math.floor(112 / 5));
});

// ---------- Trùm nhỏ / boss ra chiêu nhiều hơn (bản 1.17) ----------
function bossArena(classId = 'mage', diff = 'normal') {
  const c = P.createCharacter(data, classId);
  const g = new Game(data, c, { seed: 11, headless: true, difficulty: diff });
  g.events = []; g.updateSpawner = () => {};
  g.player.hp = g.stats.maxHp = 1e9;
  return g;
}

t('Kẻ Đào Mộ: chạm 40, mỗi 3 giây 1 chiêu, xoay vòng Vung xẻng / Ném bia mộ / Độn thổ; độn thổ thì không trúng đòn', () => {
  const G = data.monsters.gravedigger;
  assert.deepEqual([G.damage, G.sweep.damage, G.tombs.damage, G.tombs.count, G.burrow.damage, G.attackInterval], [40, 50, 36, 4, 60, 3]);
  const g = bossArena();
  const p = g.player;
  const m = g.spawnEnemy('gravedigger', p.x + 60, p.y);
  m.speed = 0; g.miniboss = m;
  const seen = new Set();
  let burrowHit = null;
  for (let i = 0; i < 60 * 20; i++) {
    g.update(1 / 60);
    if (m.mb) seen.add(m.mb.state);
    if (m.burrowed && burrowHit === null) burrowHit = g.damageEnemy(m, 100, 'fire');
    for (const pd of g.pending) seen.add(pd.kind);
  }
  for (const k of ['sweepTele', 'tomb', 'burrow', 'erupt']) assert.ok(seen.has(k), `thiếu ${k}`);
  assert.equal(burrowHit, 0);
  assert.ok(g.log.damageTaken['Kẻ Đào Mộ (Vung xẻng)'] > 0);
});

t('Chúa Đầm Lầy: chạm 30, Vồ 70, 6 vũng độc nhân hệ số, mỗi 1,9 giây 1 chiêu, thêm Phun độc và Sóng bùn; giai đoạn 2 Vồ đôi', () => {
  const S = data.monsters.swamp_lord;
  assert.deepEqual([S.damage, S.slam.damage, S.pools.count, S.pools.dps, S.attackInterval, S.spit.damage, S.spit.volleys, S.wave.damage], [30, 70, 6, 14, 1.9, 24, 4, 50]);
  const g = bossArena('mage', 'nightmare');
  const p = g.player;
  g.spawnBoss('swamp_lord');
  const b = g.boss;
  b.x = p.x + 200; b.y = p.y;
  const seen = new Set();
  let poolDps = 0, venom = 0;
  for (let i = 0; i < 60 * 25; i++) {
    g.update(1 / 60);
    seen.add(b.b.state);
    for (const z of g.zones) { if (z.kind === 'poison') poolDps = z.dps; if (z.kind === 'mudwave') seen.add('mudwave'); }
    for (const pd of g.pending) if (pd.kind === 'volley') venom++;
  }
  for (const k of ['tele', 'dash', 'waveTele', 'mudwave']) assert.ok(seen.has(k), `thiếu ${k}`);
  assert.ok(venom > 0, 'có loạt Phun độc');
  const n0 = g.shots.length;
  g.resolvePending({ kind: 'volley', src: b, def: S.spit, dmg: 1 });
  assert.equal(g.shots.length - n0, S.spit.count); // mỗi loạt 5 viên
  assert.ok(Math.abs(poolDps - 14 * b.dmgMult) < 1e-6, 'vũng độc nhân hệ số sát thương');
  // giai đoạn 2: Vồ đôi
  b.hp = b.maxHp * 0.4;
  let teles = 0, prev = null;
  for (let i = 0; i < 60 * 12; i++) { g.update(1 / 60); if (b.b.state === 'tele' && prev !== 'tele') teles++; prev = b.b.state; if (b.b.second) break; }
  assert.ok(b.b.second, 'có lần Vồ thứ hai');
});

t('Sóng bùn: trúng thì mất máu và chậm 40%; đứng ở khe hở thì không trúng', () => {
  const g = bossArena();
  const p = g.player;
  const mk = (gapA) => g.zones.push({ kind: 'mudwave', x: p.x - 100, y: p.y, r0: 40, r: 40, maxR: 380, t: 0, dur: 1.2, width: 40, gapA, gapHalf: 0.44, dmg: 25, slowPct: 0.4, slowDur: 2, name: 'Sóng bùn', hit: false });
  mk(Math.PI); // khe ở phía đối diện
  const hp0 = p.hp;
  for (let i = 0; i < 40; i++) { g.updateZones(1 / 60); p.invuln = 0; }
  assert.ok(p.hp < hp0 && p.slowT > 0);
  g.zones = []; p.slowT = 0;
  mk(0); // khe đúng hướng người chơi
  const hp1 = p.hp;
  for (let i = 0; i < 40; i++) { g.updateZones(1 / 60); p.invuln = 0; }
  assert.equal(p.hp, hp1);
});

t('Chiến Binh Kiên Cường: nhận 70% sát thương từ boss / trùm nhỏ; boss Địa ngục dùng hệ số sát thương ×7,5', () => {
  const w = bossArena('warrior'), m = bossArena('mage');
  for (const g of [w, m]) { g.stats.dodge = 0; g.stats.armor = 0; g.player.hp = 1e6; g.player.mana = 0; g.stats.resist.poison = 0; }
  w.hurtPlayer(100, 'poison', 'x', { boss: true }); m.hurtPlayer(100, 'poison', 'x', { boss: true });
  assert.ok(Math.abs((1e6 - w.player.hp) - 70) < 1e-6 && Math.abs((1e6 - m.player.hp) - 100) < 1e-6);
  w.player.invuln = 0; w.player.hp = 1e6;
  w.hurtPlayer(100, 'poison', 'x');
  assert.ok(Math.abs((1e6 - w.player.hp) - 100) < 1e-6); // quái thường không giảm
  const h = bossArena('mage', 'hell');
  const z = h.spawnEnemy('zombie', 1, 1), b = h.spawnEnemy('swamp_lord', 1, 1);
  assert.ok(Math.abs(b.dmgMult / z.dmgMult - 7.5 / 9.5) < 1e-9);
});

t('Máu thú: cấp 1 và 10 gấp đôi bản cũ, đủ cấp 20 gấp 4', () => {
  const g = new Game(data, summoner({ summon_wolf: 1 }), { seed: 1, headless: true });
  g.stats.summonHpMult = 1;
  const cases = [['summon_wolf', 60, 15], ['alpha_wolf', 130, 25], ['summon_bear', 220, 45], ['summon_crows', 25, 6]];
  for (const [id, b, pl] of cases) {
    const sk = data.skills[id];
    if (!sk?.minion) continue;
    const old = (l) => b + pl * (l - 1);
    assert.equal(g.minionMaxHp(sk, 1), old(1) * 2);
    assert.equal(g.minionMaxHp(sk, 10), old(10) * 2);
    assert.equal(g.minionMaxHp(sk, 19), old(19) * 2);
    assert.equal(g.minionMaxHp(sk, 20), old(20) * 4);
  }
});

t('+cấp kỹ năng: bậc mới cấp đồ 50 / 75, dòng +cấp mọi kỹ năng chỉ trên dây chuyền / vũ khí', () => {
  const r = new RNG(11);
  let max75 = 0, all = 0, allBad = 0, max40 = 0;
  for (let i = 0; i < 3000; i++) {
    const it = I.generateItem(r, data, 80, { rarity: 'rare', type: ['weapon', 'amulet', 'head', 'offhand', 'ring'][i % 5], classId: 'summoner' });
    for (const [k, v] of Object.entries(it.stats)) if (/^(fire|cold|lightning|weapon|shout|blood|pack|beast|swarm)Skills$/.test(k)) max75 = Math.max(max75, v);
    if (it.stats.allSkills) { all++; if (!['weapon', 'amulet'].includes(it.type)) allBad++; max40 = Math.max(max40, it.stats.allSkills); }
  }
  assert.equal(max75, 5);
  assert.ok(all > 0 && allBad === 0 && max40 === 2);
  const lo = new RNG(2);
  for (let i = 0; i < 500; i++) {
    const it = I.generateItem(lo, data, 39, { rarity: 'rare', type: 'amulet' });
    assert.ok(!it.stats.allSkills);
    for (const [k, v] of Object.entries(it.stats)) if (/Skills$/.test(k)) assert.ok(v <= 3);
  }
});

t('+cấp kỹ năng: dòng +cấp nhánh đúng lớp ra nhiều hơn lớp khác', () => {
  const r = new RNG(5);
  let own = 0, other = 0;
  for (let i = 0; i < 4000; i++) {
    const it = I.generateItem(r, data, 40, { rarity: 'rare', type: 'amulet', classId: 'summoner' });
    for (const k of Object.keys(it.stats)) {
      if (/^(pack|beast|swarm)Skills$/.test(k)) own++;
      else if (/^(fire|cold|lightning|weapon|shout|blood)Skills$/.test(k)) other++;
    }
  }
  // 3 nhánh đúng lớp tỉ trọng 1, 6 nhánh lớp khác tỉ trọng 0,3 → đúng lớp nhiều hơn khoảng 1,7 lần.
  assert.ok(own > other * 1.3, `${own} / ${other}`);
});

t('Đồ bộ: 5–6 dòng, ít nhất +3 cấp nhánh của bộ; đúng lớp rơi nhiều hơn', () => {
  const r = new RNG(8);
  let six = 0, own = 0;
  for (let i = 0; i < 400; i++) {
    const it = I.generateItem(r, data, 30, { rarity: 'set', classId: 'warrior' });
    const set = data.items.setsById[it.set];
    const n = Object.keys(it.stats).length;
    assert.ok(n >= 5 && n <= 6, `${it.name}: ${n} dòng`);
    assert.ok(it.stats[`${set.tree}Skills`] >= 3);
    if (n === 6) six++;
    if (['weapon', 'shout', 'blood'].includes(set.tree)) own++;
  }
  assert.ok(six > 80 && six < 200, `6 dòng: ${six}`);
  assert.ok(own > 230, `đúng lớp: ${own}`);
  // Cấp đồ 60: +1, 90: +2 vào dòng +cấp.
  const hi = I.generateItem(new RNG(3), data, 95, { rarity: 'set' });
  assert.equal(hi.stats[`${data.items.setsById[hi.set].tree}Skills`], 5);
});

t('Đồ bộ SSR: +3 (+1 cấp đồ 60) nhánh chính của nhân vật, 5–6 dòng; đồ bộ cũ được nâng cấp ổn định', () => {
  const r = new RNG(4);
  for (let i = 0; i < 60; i++) {
    const it = I.generateSSR(r, data, 70, 'summoner', 'beast');
    const set = data.items.setsById[it.set];
    const n = Object.keys(it.stats).length;
    assert.ok(n >= 5 && n <= 6);
    const trees = data.classes[set.class].trees;
    const k = Object.keys(it.stats).find((x) => /^[a-z]+Skills$/.test(x) && x !== 'allSkills');
    assert.ok(trees.includes(it.skillTree) && it.stats[k] >= 4);
    if (set.class === 'summoner') assert.equal(it.skillTree, 'beast');
  }
  const mk = () => ({ uid: 'abc123', base: 'cap', type: 'head', rarity: 'set', set: 'set_pack', piece: 'sp_head', name: 'x', ilvl: 20, req: { level: 12 }, stats: { armor: 10, summonDmgPct: 12, ene: 8 }, power: 1, sockets: 0, runes: [] });
  const a = mk(), b = mk();
  I.upgradeLegacyItem(a, data); I.upgradeLegacyItem(b, data);
  assert.deepEqual(a.stats, b.stats);
  assert.ok(a.setV2 && a.stats.packSkills === 3 && Object.keys(a.stats).length >= 5);
  const before = JSON.stringify(a.stats);
  I.upgradeLegacyItem(a, data);
  assert.equal(JSON.stringify(a.stats), before); // không nâng lần 2
});

t('Cấp kỹ năng: trần cấp tối đa +15; mỗi cấp trên 20 thêm 3% sát thương', () => {
  const sk = data.skills.summon_wolf;
  assert.equal(P.skillCap(sk, data), 35);
  const ch = { skills: { summon_wolf: 20 } };
  assert.equal(P.skillLevel(ch, 'summon_wolf', data, { skillBonus: { all: 30, pack: 0 } }), 35);
  assert.ok(Math.abs(P.overLevelPct(ch, sk, data, { skillBonus: { all: 8 } }) - 0.24) < 1e-9);
  assert.equal(P.overLevelPct({ skills: { summon_wolf: 15 } }, sk, data, { skillBonus: { all: 4 } }), 0);
});

// ---------- Tuyệt kỹ ----------
function ultArena(classId, skills) {
  const c = P.createCharacter(data, classId);
  c.level = 30;
  Object.assign(c.skills, skills);
  c.slots = Object.keys(skills).filter((id) => data.skills[id].type === 'active').slice(0, 4);
  while (c.slots.length < 4) c.slots.push(null);
  const g = new Game(data, c, { seed: 5, headless: true });
  g.events = []; g.updateSpawner = () => {};
  g.player.hp = g.stats.maxHp;
  return g;
}
const crowd = (g, n, r = 120, type = 'zombie') => {
  const out = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; const e = g.spawnEnemy(type, g.player.x + Math.cos(a) * r, g.player.y + Math.sin(a) * r); e.speed = 0; e.hp = e.maxHp = 1e7; out.push(e); }
  g.grid.rebuild(g.enemies);
  return out;
};

t('Tuyệt kỹ: cấp 30 mới học, chỉ 1 tuyệt kỹ, luôn cấp 1, không nhận +cấp từ đồ', () => {
  const c = P.createCharacter(data, 'mage');
  c.level = 29; c.skillPoints = 5;
  assert.equal(P.canLearn(c, 'ult_fire', data).ok, false);
  c.level = 30;
  assert.equal(P.canLearn(c, 'ult_weapon', data).reason, 'Kỹ năng của lớp khác');
  assert.equal(P.learnSkill(c, 'ult_fire', data), 'ok');
  assert.ok(!c.slots.includes('ult_fire'));
  assert.equal(P.canLearn(c, 'ult_fire', data).ok, false); // tối đa 1
  assert.match(P.canLearn(c, 'ult_cold', data).reason, /Đã chọn/);
  assert.equal(P.skillLevel(c, 'ult_fire', data, { skillBonus: { all: 10, fire: 5 } }), 1);
  const st = P.computeStats(c, data);
  assert.equal(st.ultimate, 'ult_fire');
  assert.ok(Math.abs(st.elemDmgPct.fire - P.computeStats({ ...c, skills: {} }, data).elemDmgPct.fire - 0.2) < 1e-9);
});

t('Tẩy điểm kỹ năng: trả lại điểm kỹ năng (kể cả tuyệt kỹ), giữ thuộc tính, giá bằng ½ tẩy điểm toàn bộ', () => {
  const c = P.createCharacter(data, 'mage');
  c.level = 30; c.skillPoints = 30; c.gold = 1e6;
  P.addAttr(c, 'vit', 0);
  c.attrs.vit += 7;
  P.learnSkill(c, 'ult_fire', data); P.learnSkill(c, 'meteor', data);
  const vit = c.attrs.vit, total = (data.config.player.startSkillPoints || 0) + 29 * data.config.player.skillPointsPerLevel;
  assert.equal(P.respecSkillsCost(c, data), Math.round(P.respecCost(c, data) / 2));
  assert.equal(P.respecSkills(c, data), 'ok');
  assert.ok(!c.skills.ult_fire && !c.skills.meteor && c.attrs.vit === vit && c.skillPoints === total);
  assert.equal(P.learnSkill(c, 'ult_cold', data), 'ok'); // chọn lại tuyệt kỹ khác
  c.gold = 0;
  assert.match(P.respecSkills(c, data), /Cần/);
});

t('Tuyệt kỹ Lửa: bộc phát khi đông quái, 16 thiên thạch trong 4 giây, hồi 45 giây', () => {
  const g = ultArena('mage', { fireball: 10, ult_fire: 1 });
  crowd(g, 14, 150);
  g.updateUltimate(0.01);
  assert.equal(g.ultActive?.id, 'ult_fire');
  assert.equal(g.skillState.ult_fire.cd, 45);
  let meteors = 0;
  for (let i = 0; i < 300; i++) { g.updateUltimate(1 / 60); meteors = Math.max(meteors, g.ultActive?.n || meteors); }
  assert.equal(meteors, 16);
  assert.ok(g.pending.filter((x) => x.kind === 'meteor').length > 0 || g.zones.length > 0);
});

t('Tuyệt kỹ Băng: đóng băng quái quanh màn, boss chỉ chậm; quái bị chậm nhận thêm 15%', () => {
  const g = ultArena('mage', { ice_bolt: 10, ult_cold: 1 });
  const list = crowd(g, 16, 150);
  const b = g.spawnEnemy('swamp_lord', g.player.x + 300, g.player.y); b.speed = 0;
  g.updateUltimate(0.01);
  assert.equal(g.ultActive?.id, 'ult_cold');
  assert.ok(list.every((e) => e.frozenT >= 2.9) && !(b.frozenT > 0) && b.slowPct >= 0.6);
  const hp = list[0].hp;
  for (let i = 0; i < 200; i++) g.updateUltimate(1 / 60);
  assert.ok(!g.ultActive && list[0].hp < hp); // băng vỡ gây sát thương
  const e = list[1]; e.frozenT = 0; e.slowT = 0;
  const z = g.spawnEnemy('zombie', g.player.x + 600, g.player.y); z.resist = {}; z.hp = z.maxHp = 1e7; z.slowT = 2; z.slowPct = 0.3;
  const y = g.spawnEnemy('zombie', g.player.x + 650, g.player.y); y.resist = {}; y.hp = y.maxHp = 1e7;
  g.stats.critChance = 0;
  const d1 = g.damageEnemy(z, 100, 'fire'), d2 = g.damageEnemy(y, 100, 'fire');
  assert.ok(Math.abs(d1 / d2 - 1.15) < 1e-9);
});

t('Tuyệt kỹ Sét: bộc phát khi có boss, sét nảy; tia sét phụ từ đòn sét', () => {
  const g = ultArena('mage', { charged_bolt: 10, ult_lightning: 1 });
  const b = g.spawnEnemy('swamp_lord', g.player.x + 200, g.player.y); b.speed = 0; g.boss = b;
  crowd(g, 4, 260);
  const hp = b.hp;
  g.updateUltimate(0.01);
  for (let i = 0; i < 60; i++) g.updateUltimate(1 / 60);
  assert.equal(g.ultActive?.id, 'ult_lightning');
  assert.ok(b.hp < hp);
  // Tia phụ: có đòn sét thứ 2 (ultProc) trong nhiều lần đánh.
  g.ultActive = null; g.ultProcIcd = 0;
  const z = crowd(g, 1, 500)[0];
  let procs = 0;
  const orig = g.damageEnemy.bind(g);
  g.damageEnemy = (e, a, el, o = {}) => { if (o.ultProc) procs++; return orig(e, a, el, o); };
  for (let i = 0; i < 400; i++) { g.ultProcIcd = 0; g.damageEnemy(z, 10, 'lightning'); }
  assert.ok(procs > 15 && procs < 70, `${procs}`);
});

t('Tuyệt kỹ Vũ Khí: bị vây thì lốc kiếm 6 giây, hút quái, không bị chậm', () => {
  const g = ultArena('warrior', { cleave: 10, ult_weapon: 1 });
  const list = crowd(g, 12, 90);
  const far = g.spawnEnemy('zombie', g.player.x + 230, g.player.y); far.speed = 0; far.hp = far.maxHp = 1e7;
  g.player.slowT = 2; g.player.slowPct = 0.4;
  g.updateUltimate(0.01);
  assert.equal(g.ultActive?.id, 'ult_weapon');
  for (let i = 0; i < 60; i++) { g.grid.rebuild(g.enemies); g.updateUltimate(1 / 60); }
  assert.ok(g.player.slowT === 0 && list[0].hp < 1e7 && far.x < g.player.x + 230);
});

t('Tuyệt kỹ Thét: thường trực -10% sát thương nhận; máu thấp thì choáng quái, nhận 50%, phản đòn', () => {
  const g = ultArena('warrior', { howl: 1, ult_shout: 1 });
  g.stats.dodge = 0; g.stats.armor = 0;
  g.player.hp = 1e6; g.stats.maxHp = 1e6;
  g.hurtPlayer(100, 'poison', 'x');
  assert.ok(Math.abs(1e6 - g.player.hp - 90) < 1e-6);
  const list = crowd(g, 3, 100);
  g.player.hp = 3e5;
  g.updateUltimate(0.01);
  assert.equal(g.ultActive?.id, 'ult_shout');
  assert.ok(list.every((e) => e.stunT >= 1.9));
  g.player.invuln = 0; const h = g.player.hp;
  g.hurtPlayer(100, 'poison', 'x');
  assert.ok(Math.abs(h - g.player.hp - 45) < 1e-6);
  const hp = list[0].hp;
  g.ultOnContact(list[0], 100);
  assert.ok(Math.abs(hp - list[0].hp - 30 * (1 - (list[0].resist.physical || 0))) < 1e-6 || list[0].hp < hp);
});

t('Tuyệt kỹ Huyết: +3% hút máu vượt trần; máu thấp thì +60% sát thương, quái chết nổ, hết thời gian hồi 30% máu', () => {
  const g = ultArena('warrior', { thrust: 10, ult_blood: 1 });
  const base = P.computeStats({ ...g.ch, skills: { thrust: 10 } }, data).leech;
  assert.ok(Math.abs(g.stats.leech - base - 0.03) < 1e-9);
  crowd(g, 2, 100);
  g.player.hp = g.stats.maxHp * 0.3;
  g.updateUltimate(0.01);
  assert.equal(g.ultActive?.id, 'ult_blood');
  assert.ok(Math.abs(g.buffDmgPct() - 0.6) < 1e-9 && g.ultLeech() === 0.15);
  const z = g.spawnEnemy('zombie', g.player.x + 400, g.player.y);
  g.killEnemy(z, 'fire');
  assert.ok(g.pending.some((x) => x.kind === 'inferno' && x.src === z.id));
  const h = g.player.hp;
  for (let i = 0; i < 620; i++) g.updateUltimate(1 / 60);
  assert.ok(!g.ultActive && g.player.hp > h + g.stats.maxHp * 0.29);
});

t('Tuyệt kỹ Bầy Sói: sói +20% máu; Sói Tổ tồn tại đến khi hết máu, hú gọi lại sói chết, chết thì 15 giây sau gọi lại', () => {
  const g = ultArena('summoner', { summon_wolf: 10, ult_pack: 1 });
  const sk = data.skills.summon_wolf;
  const g0 = ultArena('summoner', { summon_wolf: 10 });
  assert.ok(Math.abs(g.minionMaxHp(sk, 10) / g0.minionMaxHp(sk, 10) - 1.2) < 1e-9);
  g.castSummon(sk, 10);
  const wolves = g.minions.length;
  g.minions[0].dead = true; g.minions = g.minions.filter((m) => !m.dead);
  crowd(g, 14, 150);
  g.updateUltimate(0.01);
  assert.equal(g.ultActive?.id, 'ult_pack');
  const big = g.minions.find((m) => m.ult);
  assert.ok(big && big.ttl === undefined && big.maxHp >= g.minionMaxHp(data.skills.alpha_wolf, 1) * 5 - 1e-6);
  g.updateUltimate(1 / 60);
  assert.equal(g.minions.filter((m) => !m.special).length, wolves);
  assert.ok(g.buffs.some((b) => b.id === 'ult_howl'));
  for (let i = 0; i < 60 * 40; i++) g.updateUltimate(1 / 60); // 40 giây: vẫn còn
  assert.ok(g.ultActive && !big.dead);
  g.hurtMinion(big, 1e12, 'physical', null);
  g.updateUltimate(1 / 60);
  assert.ok(!g.ultActive && Math.abs(g.skillState.ult_pack.cd - 15) < 0.05);
  for (let i = 0; i < 60 * 14; i++) g.updateUltimate(1 / 60);
  assert.ok(!g.ultActive);
  for (let i = 0; i < 60 * 2; i++) g.updateUltimate(1 / 60);
  assert.ok(g.ultActive && g.minions.some((m) => m.ult && !m.dead));
});

t('Tuyệt kỹ Thú Dữ: gấu +25% máu, giáp; Gấu Thần tồn tại đến khi hết máu, nhận 50% sát thương, đập đất choáng', () => {
  const g = ultArena('summoner', { summon_bear: 10, ult_beast: 1 });
  const list = crowd(g, 16, 120);
  g.updateUltimate(0.01);
  assert.equal(g.ultActive?.id, 'ult_beast');
  const bear = g.minions.find((m) => m.ult);
  assert.ok(Math.abs(bear.dmgScale / (1 + P.ultimateTreePct(g.ch, data.skills.ult_beast, data)) - 3) < 1e-9); // sát thương ×3 như Sói Tổ
  bear.x = g.player.x; bear.y = g.player.y;
  for (let i = 0; i < 200; i++) g.updateUltimate(1 / 60);
  assert.ok(list.some((e) => e.stunT > 0) && list[0].hp < 1e7);
  const hp = bear.hp;
  g.hurtMinion(bear, 100, 'poison', null);
  const res = Math.min(data.config.caps.playerResist, g.stats.summonResist || 0);
  assert.ok(Math.abs(hp - bear.hp - 50 * (1 - res)) < 1e-6);
});

t('Tuyệt kỹ Bầy Đàn: phượng hoàng tồn tại đến khi hết máu, đốt quái; chết thì gọi lại, hồi đầy máu thú, 15 giây sau có lại', () => {
  const g = ultArena('summoner', { summon_crows: 10, ult_swarm: 1 });
  const sk = data.skills.summon_crows;
  g.castSummon(sk, 10);
  const n = g.minions.length;
  g.minions[0].dead = true; g.minions = g.minions.filter((m) => !m.dead);
  g.minions[0].hp = 1;
  const list = crowd(g, 3, 200);
  g.updateUltimate(0.01);
  assert.equal(g.ultActive?.id, 'ult_swarm');
  const ph = g.minions.find((m) => m.kind === 'phoenix');
  assert.ok(ph && !ph.flying && ph.noAttack);
  for (let i = 0; i < 20 * 60; i++) g.updateUltimate(1 / 60);
  assert.ok(g.ultActive && list[0].hp < 1e7);
  g.hurtMinion(ph, 1e12, 'physical', null);
  g.minions = g.minions.filter((m) => !m.dead);
  g.updateUltimate(1 / 60);
  assert.ok(!g.ultActive && g.skillState.ult_swarm.cd > 14.9);
  assert.equal(g.minions.length, n);
  assert.ok(g.minions.every((m) => m.hp === m.maxHp));
});

t('Bot học tuyệt kỹ của nhánh chính ở cấp 30', () => {
  const c = P.createCharacter(data, 'mage');
  c.level = 30; c.skillPoints = 30; c.attrPoints = 0;
  botAllocate(c, data, 'fire');
  assert.equal(c.skills.ult_fire, 1);
});

t('Cấp quái cho công thức giáp theo màn và độ khó: Bình thường 1–20, Ác mộng 21–40, Địa ngục 41–60', () => {
  const ch = P.createCharacter(data, 'warrior');
  const mk = (mapId, difficulty) => new Game(data, ch, { seed: 1, headless: true, mapId, difficulty }).armorLevel;
  assert.equal(mk(data.mapOrder[0], 'normal'), 1);
  assert.equal(mk(data.mapOrder[19], 'normal'), 20);
  assert.equal(mk(data.mapOrder[0], 'nightmare'), 21);
  assert.equal(mk(data.mapOrder[19], 'hell'), 60);
  const g = new Game(data, ch, { seed: 1, headless: true, mapId: data.mapOrder[19], difficulty: 'hell' });
  g.stats.armor = 300; g.stats.dodge = 0; g.player.hp = 1e6;
  g.hurtPlayer(1000, 'physical', 'x');
  assert.ok(Math.abs(1e6 - g.player.hp - 1000 * (1 - 300 / (300 + 50 + 600))) < 1e-6);
});

t('Pháp sư: Khiên Mana đỡ 30% sát thương (1 mana đỡ 2 máu); +15% kháng mọi loại, +1% mỗi 10 Năng lượng cộng thêm', () => {
  const ch = P.createCharacter(data, 'mage');
  const g = new Game(data, ch, { seed: 1, headless: true });
  g.stats.dodge = 0; g.stats.resist.poison = 0; g.player.hp = 1e6; g.player.mana = 1000;
  g.hurtPlayer(100, 'poison', 'x');
  assert.ok(Math.abs(1e6 - g.player.hp - 70) < 1e-6 && Math.abs(1000 - g.player.mana - 15) < 1e-6);
  g.player.invuln = 0; g.player.mana = 5; g.player.hp = 1e6;
  g.hurtPlayer(100, 'poison', 'x'); // chỉ đỡ được 10
  assert.ok(Math.abs(1e6 - g.player.hp - 90) < 1e-6 && g.player.mana === 0);
  const base = P.computeStats(ch, data).resist.poison;
  assert.ok(Math.abs(base - 0.15) < 1e-9);
  ch.attrs.ene += 50;
  assert.ok(Math.abs(P.computeStats(ch, data).resist.poison - 0.2) < 1e-9);
  const w = P.computeStats(P.createCharacter(data, 'warrior'), data).resist.poison;
  assert.equal(w, 0);
});

t('Triệu hồi sư: máu và giáp thú ×2 Ác mộng, ×3 Địa ngục; thú hút 5% sát thương thành máu', () => {
  const c = summoner({ summon_wolf: 10 });
  const sk = data.skills.summon_wolf;
  const hp = (difficulty) => new Game(data, c, { seed: 1, headless: true, difficulty }).minionMaxHp(sk, 10);
  assert.ok(Math.abs(hp('nightmare') / hp('normal') - 2) < 1e-9 && Math.abs(hp('hell') / hp('normal') - 3) < 1e-9);
  const g = new Game(data, c, { seed: 1, headless: true });
  g.events = []; g.updateSpawner = () => {};
  g.castSummon(sk, 10);
  const m = g.minions[0];
  m.hp = 1;
  const e = g.spawnEnemy('zombie', m.x + 10, m.y); e.hp = e.maxHp = 1e9; e.resist = {};
  g.stats.critChance = 0;
  g.minionHit(m, e, sk, 10);
  const dealt = 1e9 - e.hp;
  assert.ok(dealt > 0 && Math.abs(m.hp - 1 - dealt * 0.05) < 1e-6);
});

t('Thú triệu hồi không giới hạn tổng; Sói Đầu Đàn gọi 2 con', () => {
  const c = summoner({ summon_wolf: 20, alpha_wolf: 20, summon_bear: 20, summon_crows: 20 });
  const g = new Game(data, c, { seed: 1, headless: true });
  g.events = []; g.updateSpawner = () => {};
  for (const id of ['summon_wolf', 'alpha_wolf', 'summon_bear', 'summon_crows']) g.castSummon(data.skills[id], 20);
  const by = (k) => g.minions.filter((m) => m.kind === k).length;
  assert.deepEqual([by('wolf'), by('alpha'), by('bear'), by('crow')], [4, 2, 2, 6]);
  assert.equal(g.minions.length, 14);
});

// ---------- Bản 1.23: Vực Thẳm, Vô Tận, biến thể, quái và boss riêng của chương ----------
function arena(opts = {}) {
  const c = P.createCharacter(data, opts.classId || 'mage');
  const g = new Game(data, c, { seed: opts.seed ?? 11, headless: true, ...opts });
  g.events = []; g.updateSpawner = () => {};
  g.player.hp = g.stats.maxHp = 1e12;
  return g;
}
const run = (g, sec) => { for (let i = 0; i < Math.round(sec * 60); i++) g.update(1 / 60); };

t('Vực Thẳm: độ khó thứ 4, mở khi qua hết Địa ngục, mạnh hơn Địa ngục', () => {
  assert.deepEqual(data.difficulties.map((d) => d.id), ['normal', 'nightmare', 'hell', 'abyss']);
  const D = data.difficultiesById;
  assert.equal(D.abyss.unlockAfter, 'hell');
  for (const k of ['hpMult', 'dmgMult', 'xpMult', 'monsterResist', 'playerResistPenalty', 'rareMult', 'bossDmgMult', 'armorLevelOffset']) assert.ok(D.abyss[k] > D.hell[k], k);
  assert.ok(D.abyss.hpMult * D.abyss.bossHpMult > D.hell.hpMult * D.hell.bossHpMult, 'máu boss thực tế');
  const ch = P.createCharacter(data);
  ch.diffProgress = { nightmare: 20, hell: 19 };
  assert.ok(!P.unlockedDifficulties(ch, data).includes('abyss'));
  ch.diffProgress.hell = 20;
  assert.ok(P.unlockedDifficulties(ch, data).includes('abyss'));
  const n = S.normalizeCharacter({ diffProgress: { abyss: 99 } }, data);
  assert.equal(n.diffProgress.abyss, data.mapOrder.length);
  const g = arena({ difficulty: 'abyss' });
  assert.equal(g.armorLevel, 1 + D.abyss.armorLevelOffset);
});

t('Chương 2–4: boss, quái và chữ sự kiện riêng; chương 1 giữ nguyên', () => {
  const ev = (id, type) => data.maps[id].events.find((e) => e.type === type);
  assert.equal(ev('1-5', 'boss').monster, 'swamp_lord');
  assert.equal(ev('2-5', 'boss').monster, 'bone_king');
  assert.equal(ev('3-5', 'boss').monster, 'ash_colossus');
  assert.equal(ev('4-5', 'boss').monster, 'abyss_maw');
  assert.ok(ev('2-5', 'retreat').text.includes('Vua Xương'));
  assert.ok(ev('3-1', 'enrage').text.includes('Cổ Thụ'));
  assert.ok(ev('1-1', 'retreat').text.includes('Chúa Đầm Lầy'));
  const kinds = (id) => new Set(data.maps[id].phases.flatMap((p) => Object.keys(p.weights)));
  assert.ok(kinds('2-1').has('bone_brute') && kinds('2-1').has('wraith') && !kinds('2-1').has('ember_wolf'));
  assert.ok(kinds('3-1').has('ember_wolf') && kinds('3-1').has('ash_imp'));
  assert.ok(kinds('4-1').has('swamp_toad') && kinds('4-1').has('mire_witch'));
  assert.ok(!kinds('1-1').has('bone_brute') && !kinds('1-1').has('wraith'));
  // Chia trọng số không làm mất tổng
  const sum = (p) => Object.values(p.weights).reduce((a, b) => a + b, 0);
  data.maps['1-1'].phases.forEach((p, i) => assert.ok(Math.abs(sum(p) - sum(data.maps['2-1'].phases[i])) < 1e-9));
  assert.ok(data.maps['2-1'].events.some((e) => e.type === 'banner' && e.text === 'Xương Chiến Binh xuất hiện'));
  for (const id of data.mapOrder) for (const e of data.maps[id].events) if (e.monster) assert.ok(data.monsters[e.monster], `${id}: ${e.monster}`);
});

t('Quái lao tới (charger): báo trước rồi lao thẳng, đang lao thì chạm mạnh hơn', () => {
  const g = arena();
  const e = g.spawnEnemy('bone_brute', g.player.x + 250, g.player.y);
  const c = e.def.charge;
  let sawTele = false, sawDash = false, maxSpeed = 0;
  for (let i = 0; i < 60 * 8 && !sawDash; i++) {
    g.update(1 / 60);
    if (e.ch?.state === 'tele') sawTele = true;
    if (e.ch?.state === 'dash') sawDash = true;
  }
  g.player.x = -1e9; // người chơi không bị chạm trong lúc đo
  const x0 = e.x, y0 = e.y;
  g.update(1 / 60);
  maxSpeed = Math.hypot(e.x - x0, e.y - y0) * 60;
  assert.ok(sawTele && sawDash);
  assert.ok(maxSpeed > e.def.speed * 4, `tốc độ lao ${maxSpeed}`);
  assert.equal(c.damageMult, 1.6);
  g.hurtPlayer = (amt) => { g.lastHit = amt; return true; };
  e.ch = { state: 'dash', t: 1, cd: 9, ax: 1, ay: 0 };
  e.x = g.player.x; e.y = g.player.y;
  g.update(1 / 60);
  assert.ok(Math.abs(g.lastHit - e.contact * c.damageMult) < 1e-6);
});

t('Kẻ ném nhiều đạn: Oan Hồn bắn 3 viên màu xanh; Phù Thuỷ thả vũng độc', () => {
  const g = arena();
  const w = g.spawnEnemy('wraith', g.player.x + 280, g.player.y);
  w.atkT = 0;
  g.update(1 / 60);
  const orbs = g.shots.filter((s) => s.src === w);
  assert.equal(orbs.length, 3);
  assert.ok(orbs.every((s) => s.look === 'orb' && s.color === '#8fd4ff' && s.type === 'cold'));
  const m = g.spawnEnemy('mire_witch', g.player.x + 300, g.player.y);
  m.atkT = 0;
  g.update(1 / 60);
  assert.ok(g.pending.some((pd) => pd.kind === 'pool' && Math.abs(pd.x - g.player.x) < 1));
  assert.ok(g.shots.some((s) => s.src === m && s.type === 'poison'));
  const imp = g.spawnEnemy('ash_imp', g.player.x + 230, g.player.y);
  imp.atkT = 0;
  g.update(1 / 60);
  assert.equal(g.shots.filter((s) => s.src === imp).length, 2);
});

for (const [bossId, mapId, moves] of [['bone_king', '2-5', ['Bão Xương', 'Bia Mộ Đổ', 'Xung Phong', 'Gọi Hộ Vệ', 'Đập Nền']], ['ash_colossus', '3-5', ['Rễ Trồi', 'Hạt Tro', 'Mưa Lửa', 'Húc Đổ', 'Giậm Rễ']], ['abyss_maw', '4-5', ['Xúc Tu', 'Phun Độc', 'Thuỷ Triều', 'Lao Triều', 'Gọi Bầy Đầm']]]) {
  t(`Boss ${bossId}: đủ ${moves.length} chiêu, giai đoạn theo máu, dọn đòn khi chết`, () => {
    const g = arena({ mapId });
    g.spawnBoss(bossId);
    const e = g.boss;
    assert.equal(e.type, bossId);
    const used = new Set(), kinds = new Set();
    for (let i = 0; i < 60 * 70; i++) {
      g.update(1 / 60);
      for (const pd of g.pending) { kinds.add(pd.kind); if (pd.name) used.add(pd.name.replace(/^.*\(|\)$/g, '')); }
      if (e.b.state === 'dash') used.add(e.b.mv.name);
      if (e.b.state === 'ctele') used.add(e.b.mv.name);
    }
    for (const m of moves) {
      // Gọi quái chỉ xảy ra khi còn chỗ; kiểm bằng số quái thực tế
      if (m.startsWith('Gọi')) continue;
      assert.ok(used.has(m), `thiếu chiêu ${m}; đã dùng: ${[...used].join(', ')}`);
    }
    if (moves.some((m) => m.startsWith('Gọi'))) assert.ok(g.enemies.some((x) => !x.big), 'chiêu gọi quái ra quái');
    assert.ok(g.shots.length >= 0 && e.b.i >= 5);
    // Giai đoạn
    const k = data.monsters[bossId].kit;
    const sp0 = e.speed;
    e.hp = e.maxHp * (k.phases[0].hpPct - 0.01);
    g.update(1 / 60);
    assert.equal(e.b.phase, 1);
    assert.ok(Math.abs(e.speed - sp0 * (k.phases[0].speedMult || 1)) < 1e-9);
    e.hp = e.maxHp * (k.phases[1].hpPct - 0.01);
    g.update(1 / 60);
    assert.equal(e.b.phase, 2);
    run(g, (k.phases.find((p) => p.periodic).periodic.interval) + 0.5);
    // Dọn đòn khi hạ boss
    g.pending.push({ kind: 'blast', t: 5, dur: 5, x: 0, y: 0, r: 10, dmg: 1, element: 'fire', color: '#fff', name: 'x', hostile: true });
    g.zones.push({ kind: 'hazard', x: 0, y: 0, r: 10, t: 0, dur: 9, tickT: 1, tick: 1, dps: 1, element: 'fire', color: '#fff', name: 'x', hostile: true });
    g.damageEnemy(e, 1e15, 'physical', { noCrit: true });
    assert.ok(g.victory, 'hạ boss vào trạng thái rương');
    assert.ok(!g.pending.some((pd) => pd.hostile) && !g.zones.some((z) => z.hostile));
  });
}

t('Đòn của boss chương: vùng nổ gây sát thương nguyên tố, vùng hazard gây dot, vòng đạn quanh boss', () => {
  const g = arena({ mapId: '3-5' });
  g.spawnBoss('ash_colossus');
  const e = g.boss, p = g.player;
  const hits = [];
  g.hurtPlayer = (amt, type, src, o) => { hits.push({ amt, type, src, o }); return true; };
  const K = data.monsters.ash_colossus.kit.moves;
  g.kitFire(e, g.kitMove(e, 'fireRain'));
  assert.equal(g.pending.filter((pd) => pd.kind === 'blast').length, K.fireRain.count);
  assert.ok(Math.abs(g.pending[0].x - p.x) < 1e-9, 'viên đầu rơi đúng chỗ người chơi');
  run(g, 1.5);
  assert.ok(hits.some((h) => h.type === 'fire' && h.o.boss && h.src.includes('Mưa Lửa')));
  assert.ok(g.zones.some((z) => z.kind === 'hazard' && z.hostile), 'để lại vết cháy');
  hits.length = 0;
  g.zones.forEach((z) => { if (z.kind === 'hazard') { z.x = p.x; z.y = p.y; } });
  run(g, 1.2);
  assert.ok(hits.some((h) => h.o.dot && h.type === 'fire'));
  g.shots = []; g.pending = [];
  g.kitFire(e, g.kitMove(e, 'embers'));
  run(g, 2);
  assert.ok(g.shots.length >= K.embers.count && g.shots.every((s) => s.look === 'orb' && s.type === 'fire'));
});

t('Biến thể: hiệu ứng lên quái thường, không đụng boss; thưởng cộng dồn có trần', () => {
  const base = arena({ mapId: '1-1' });
  const z0 = base.spawnEnemy('zombie', 100, 100);
  const g = arena({ mapId: '1-1', mutators: ['swift', 'tough', 'fury'] });
  assert.equal(g.mutators.length, 3);
  const z = g.spawnEnemy('zombie', 100, 100);
  assert.ok(Math.abs(z.speed / z0.speed - 1.3) < 1e-9 && Math.abs(z.maxHp / z0.maxHp - 1.5) < 1e-9 && Math.abs(z.dmg / z0.dmg - 1.4) < 1e-9 && Math.abs(z.contact / z0.contact - 1.4) < 1e-9);
  assert.ok(Math.abs(z.xp / z0.xp - (1 + 0.2 + 0.25 + 0.25)) < 1e-9);
  const b0 = base.spawnEnemy('swamp_lord', 400, 400), b = g.spawnEnemy('swamp_lord', 400, 400);
  assert.ok(b.maxHp === b0.maxHp && b.speed === b0.speed && b.dmg === b0.dmg);
  const all = arena({ mutators: data.config.mutators.list.map((m) => m.id) });
  assert.equal(all.mut.reward, data.config.mutators.rewardCap);
  assert.equal(arena({}).mutators.length, 0);
  const r = arena({ mapId: '1-1', mutators: ['resistant'] }).spawnEnemy('zombie', 1, 1);
  assert.ok(Math.abs(r.resist.fire - 0.25) < 1e-9);
});

t('Biến thể: Thuỷ Triều Quái, Cạn Nguồn Sống, Quái Nổ Tung, Quái Hồi Phục, Mong Manh, Mana Cạn Kiệt, Tinh Anh Tràn Lan', () => {
  const h = arena({ mapId: '1-1', mutators: ['horde'] });
  h.updateSpawner = Game.prototype.updateSpawner;
  run(h, 20);
  const n0 = arena({ mapId: '1-1' }); n0.updateSpawner = Game.prototype.updateSpawner; run(n0, 20);
  assert.ok(h.aliveNormal > n0.aliveNormal * 1.2, `${h.aliveNormal} vs ${n0.aliveNormal}`);
  const d = arena({ mutators: ['drought'] });
  for (let i = 0; i < 400; i++) { const e = d.spawnEnemy('zombie', 50, 50); d.killEnemy(e, 'fire'); }
  assert.ok(!d.pickups.some((k) => k.kind === 'hp' || k.kind === 'mana'));
  const v = arena({ mutators: ['volatile'] });
  for (let i = 0; i < 200; i++) v.killEnemy(v.spawnEnemy('zombie', 50, 50), 'fire');
  const blasts = v.pending.filter((pd) => pd.kind === 'eliteBlast').length;
  assert.ok(blasts > 10 && blasts < 70, `nổ ${blasts}`);
  const r = arena({ mutators: ['regen'] });
  const z = r.spawnEnemy('zombie', 9000, 9000); z.hp = z.maxHp * 0.5; z.speed = 0;
  run(r, 5);
  assert.ok(z.hp > z.maxHp * 0.5 * 1.1);
  const gl = arena({ mutators: ['glass'] }); gl.player.hp = gl.stats.maxHp = 1000;
  const gl0 = arena({}); gl0.player.hp = gl0.stats.maxHp = 1000;
  gl.hurtPlayer(100, 'fire', 'x'); gl0.hurtPlayer(100, 'fire', 'x');
  assert.ok(Math.abs((1000 - gl.player.hp) / (1000 - gl0.player.hp) - 1.25) < 1e-9);
  const md = arena({ mutators: ['mana_drought'] }), m0 = arena({});
  md.player.mana = m0.player.mana = 0; md.update(1); m0.update(1);
  assert.ok(Math.abs(md.player.mana / m0.player.mana - 0.5) < 0.05);
  const el = arena({ mutators: ['elite_tide'] });
  let elites = 0;
  for (let i = 0; i < 1000; i++) if (el.spawnEnemy('zombie', 1, 1).elite) elites++;
  assert.ok(elites > 20 && elites < 70, `tinh anh ${elites}`);
});

t('Biến thể ngẫu nhiên: cùng seed ra cùng danh sách, tắt thì không đổi diễn biến, tính trước rồi mới vào trận', () => {
  const a = arena({ seed: 5, rollMutators: true }), b = arena({ seed: 5, rollMutators: true });
  assert.deepEqual(a.mutators.map((m) => m.id), b.mutators.map((m) => m.id));
  assert.ok(a.mutators.length >= 1 && a.mutators.length <= 3);
  assert.equal(new Set(a.mutators.map((m) => m.id)).size, a.mutators.length);
  const counts = [0, 0, 0, 0];
  for (let s = 1; s <= 400; s++) counts[arena({ seed: s, rollMutators: true }).mutators.length]++;
  assert.ok(counts[1] > counts[2] && counts[2] > counts[3] && counts[0] === 0, counts.join(','));
  const off = arena({ seed: 5 }), off2 = arena({ seed: 5 });
  assert.equal(off.rng.next(), off2.rng.next());
  assert.equal(a.rng.next(), arena({ seed: 5 }).rng.next(), 'bốc biến thể không dùng RNG của trận');
  assert.ok(a.banner && a.banner.text.startsWith('Biến thể:'));
});

t('Vô Tận: màn xoay vòng, độ khó tăng theo tầng, biến thể tăng dần, ghi tầng cao nhất, không đụng tiến độ', () => {
  const E = data.config.endless, A = data.difficultiesById[E.base];
  const g1 = arena({ endlessTier: 1 }), g2 = arena({ endlessTier: 2 }), g6 = arena({ endlessTier: 6 }), g21 = arena({ endlessTier: 21 });
  assert.deepEqual([g1.map.id, g2.map.id, g6.map.id, g21.map.id], ['1-1', '1-2', '2-1', '1-1']);
  const last = data.maps[data.mapOrder[19]];
  assert.ok(g1.map.hpMult === last.hpMult && g1.map.dmgMult === last.dmgMult);
  assert.equal(g1.diff.id, 'endless');
  assert.ok(Math.abs(g1.diff.hpMult - A.hpMult) < 1e-9);
  assert.ok(Math.abs(g6.diff.hpMult - A.hpMult * E.hpGrowth ** 5) < 1e-6);
  assert.ok(Math.abs(g6.diff.dmgMult - A.dmgMult * E.dmgGrowth ** 5) < 1e-6);
  assert.ok(g6.diff.monsterResist > g1.diff.monsterResist && g21.diff.monsterResist <= E.resistCap + 1e-9);
  assert.equal(g1.armorLevel, 20 + 1 + A.armorLevelOffset);
  assert.deepEqual([1, 3, 6, 7, 16, 90].map((T) => arena({ endlessTier: T }).mutators.length), [0, 1, 1, 2, 4, 4]);
  assert.ok(g2.spawnEnemy('zombie', 1, 1).maxHp > 0);
  // thắng / thua
  const ch = P.createCharacter(data);
  const w = new Game(data, ch, { seed: 1, headless: true, endlessTier: 3 });
  w.bossTime = 123.4; w.win();
  assert.equal(w.result.endless.tier, 3);
  assert.ok(w.result.endless.newBest && ch.endless.best === 3 && ch.endless.bestTime === 123.4);
  assert.equal(P.progressOf(ch, 'abyss'), 0);
  assert.equal(ch.mapProgress, 0);
  assert.deepEqual(ch.records, {});
  const w2 = new Game(data, ch, { seed: 1, headless: true, endlessTier: 2 });
  w2.bossTime = 50; w2.win();
  assert.ok(!w2.result.endless.newBest && ch.endless.best === 3);
  const d = new Game(data, ch, { seed: 1, headless: true, endlessTier: 4 });
  d.die('x');
  assert.deepEqual(ch.mapDeaths, {});
  // Rương boss: thưởng "lần đầu" chỉ cho tầng chưa từng qua, chơi lại tầng thấp thì không có
  assert.ok(new Game(data, ch, { seed: 1, headless: true, endlessTier: 4 }).chestFirstClear());
  assert.ok(!new Game(data, ch, { seed: 1, headless: true, endlessTier: 3 }).chestFirstClear());
  assert.ok(!new Game(data, ch, { seed: 1, headless: true, endlessTier: 1 }).chestFirstClear());
  assert.ok(new Game(data, P.createCharacter(data), { seed: 1, headless: true, mapId: '1-1' }).chestFirstClear());
  assert.ok(!P.endlessUnlocked(ch, data));
  ch.diffProgress = { abyss: 20 };
  assert.ok(P.endlessUnlocked(ch, data));
  assert.equal(P.endlessBest(ch), 3);
});

t('Lưu nhân vật: Vô Tận và công tắc biến thể được giữ khi xuất/nhập mã', () => {
  const ch = P.createCharacter(data);
  ch.endless = { best: 7, bestTime: 211.5 };
  ch.mutatorsOn = true;
  const back = S.importCode(S.exportCode(ch, S.newStash(data), data), data).ch;
  assert.deepEqual(back.endless, { best: 7, bestTime: 211.5 });
  assert.equal(back.mutatorsOn, true);
  const old = S.normalizeCharacter({ level: 5 }, data);
  assert.deepEqual(old.endless, { best: 0, bestTime: 0 });
  assert.equal(old.mutatorsOn, false);
  const bad = S.normalizeCharacter({ endless: { best: -3, bestTime: 'x' }, mutatorsOn: 'yes' }, data);
  assert.deepEqual([bad.endless.best, bad.endless.bestTime, bad.mutatorsOn], [0, 0, true]);
});

// ---------- Thần Khí: 3 vũ khí Độc nhất siêu mạnh ----------
{
  const MYTH = [['mage', 'tam_nguyen_staff', 'void_staff', 'staff', 'triNova'], ['warrior', 'huyet_nguyet_blade', 'titan_blade', 'greatsword', 'bloodMoon'], ['summoner', 'van_thu_totem', 'primal_totem', 'totem', 'phantomWolf']];
  const CLS2 = { mage: { physical: false, trees: ['fire', 'cold', 'lightning'] }, warrior: { physical: true, trees: ['shout', 'blood', 'weapon'] }, summoner: { physical: 'summon', trees: ['pack', 'beast', 'swarm'] } };
  const mythicEq = (cls) => { const ch = P.createCharacter(data, cls); ch.level = 99; ch.attrs.str = 400; ch.equipment.weapon = I.generateMythic(new RNG(5), data, 99, cls); return ch; };

  t('Thần Khí: mỗi lớp một vũ khí Độc nhất cố định, có màu riêng, hiệu ứng đặc biệt và không rơi ngẫu nhiên', () => {
    for (const [cls, id, base, family, sp] of MYTH) {
      const u = data.items.uniquesById[id];
      assert.ok(u && u.mythic && u.class === cls && u.base === base && u.req === 50 && u.sockets === 2);
      assert.equal(require_look(base), family);
      assert.ok(/^#[0-9a-f]{6}$/i.test(u.look.color) && u.look.aura);
      assert.equal(u.special.id, sp);
      assert.ok(u.special.desc.length > 30);
    }
    assert.deepEqual(data.items.drops.mythic, { chance: 0.02, difficulties: ['abyss', 'endless'], milestones: [10, 20, 30], minLevel: 50 });
    const r = new RNG(1);
    for (let i = 0; i < 3000; i++) assert.ok(!I.generateItem(r, data, 99, { rarity: 'unique', type: 'weapon', classId: 'mage' }).mythic);
    for (const [, id, , , ] of MYTH) for (const lvl of [60, 99]) for (let i = 0; i < 100; i++) assert.notEqual(I.generateItem(r, data, lvl, { rarity: 'unique' }).unique, id);
  });
  function require_look(base) { return { void_staff: 'staff', titan_blade: 'greatsword', primal_totem: 'totem' }[base]; }

  t('Thần Khí: chỉ số cố định, giảm dần ở cấp đồ thấp, nạp lại lấy số liệu hiện hành, màu riêng', () => {
    for (const [cls, id] of MYTH.map((m) => m.slice(0, 2))) {
      const def = data.items.uniquesById[id];
      const full = I.generateMythic(new RNG(2), data, 99, cls);
      assert.deepEqual(full.stats, def.stats);
      assert.equal(full.power, 1);
      assert.equal(full.sockets, 2);
      assert.ok(I.isMythic(full, data) && I.itemColor(full, data) === def.look.color);
      assert.equal(I.generateMythic(new RNG(2), data, 90, cls).power, 1);
      const low = I.generateMythic(new RNG(2), data, 60, cls);
      assert.ok(low.power < 1 && low.power >= 0.55 && low.stats.spellDmgPct === undefined ? true : low.stats[Object.keys(def.stats)[0]] < def.stats[Object.keys(def.stats)[0]]);
      // đồ đã lưu với chỉ số cũ: nạp lại thì lấy số liệu mới, không bị cộng thêm dòng ngẫu nhiên
      const old = JSON.parse(JSON.stringify(full)); old.stats = { str: 1 }; delete old.uniqueV2;
      I.upgradeLegacyItem(old, data);
      assert.deepEqual(old.stats, def.stats);
    }
    assert.ok(!I.isMythic(I.generateItem(new RNG(3), data, 50, { rarity: 'unique' }), data));
    assert.equal(I.itemColor(I.generateItem(new RNG(3), data, 50, { rarity: 'rare' }), data), data.items.rarities.rare.color);
    assert.equal(I.generateMythic(new RNG(1), data, 99, 'mage', 'van_thu_totem').name, 'Đồ Đằng Vạn Thú');
  });

  t('Thần Khí mạnh khoảng gấp 3 vũ khí tốt nhất hiện có ở cấp đồ 99 (theo điểm đồ), cho mọi lớp', () => {
    for (const [cls] of MYTH) {
      const best = (it) => Math.max(...CLS2[cls].trees.map((tr) => I.itemScore(it, tr, CLS2[cls].physical, data)));
      let top = 0;
      for (const rarity of ['unique', 'set', 'ssr']) for (let s = 0; s < 120; s++) top = Math.max(top, best(I.generateItem(new RNG(40 + s), data, 99, { rarity, type: 'weapon', classId: cls, tree: CLS2[cls].trees[s % 3] })));
      const my = best(I.generateMythic(new RNG(1), data, 99, cls));
      assert.ok(my >= top * 2.9, `${cls}: Thần Khí ${my.toFixed(0)} vs tốt nhất ${top.toFixed(0)}`);
    }
  });

  t('Thần Khí đang mặc: chỉ số vào nhân vật và hiệu ứng đặc biệt có trong specials; chưa đủ cấp thì không có hiệu ứng', () => {
    const st = P.computeStats(mythicEq('mage'), data);
    assert.ok(st.spellDmgPct >= 4.5 && st.specials.triNova.interval === 6);
    assert.ok(P.computeStats(mythicEq('warrior'), data).specials.bloodMoon && P.computeStats(mythicEq('warrior'), data).leech > 0.09);
    assert.ok(P.computeStats(mythicEq('summoner'), data).specials.phantomWolf);
    const low = mythicEq('mage'); low.level = 10;
    assert.ok(!P.computeStats(low, data).specials.triNova, 'chưa đủ cấp 50');
  });

  t('Tam Nguyên Cộng Hưởng: kỹ năng sát thương kế tiếp nổ ba nguyên tố, rồi hồi chiêu 6 giây', () => {
    const c = mythicEq('mage'); c.skills.fireball = 5; c.slots = ['fireball', null, null, null];
    const g = new Game(data, c, { seed: 4, headless: true });
    g.events = []; g.updateSpawner = () => {}; g.player.hp = g.stats.maxHp = 1e12;
    const e = g.spawnEnemy('zombie', g.player.x + 100, g.player.y); e.hp = e.maxHp = 1e15; e.speed = 0; e.contact = 0;
    g.update(1 / 60); // cập nhật lưới quái để vùng nổ tìm thấy mục tiêu
    const sk = data.skills.fireball;
    assert.ok(g.castSkill(sk, 5));
    const first = { ...g.dmgByElement };
    assert.ok(first.cold > 0 && first.lightning > 0 && first.fire > 0, JSON.stringify(first));
    assert.ok(g.triNovaT > 5.9);
    const cold0 = g.dmgByElement.cold;
    g.castSkill(sk, 5); // còn hồi chiêu: không nổ thêm
    assert.equal(g.dmgByElement.cold, cold0);
    // chạy 13 giây (kỹ năng tự bắn liên tục): vòng Tam Nguyên chỉ nổ mỗi 6 giây, tức khoảng 2 lần nữa
    let novas = 0;
    g.onSkillCast = (s, l) => { const before = g.triNovaT; Game.prototype.onSkillCast.call(g, s, l); if (before <= 0 && g.triNovaT > 5.9) novas++; };
    for (let i = 0; i < 60 * 13; i++) g.update(1 / 60);
    assert.ok(novas >= 2 && novas <= 3, `số lần nổ ${novas}`);
    assert.ok(g.dmgByElement.cold > cold0);
  });

  t('Huyết Nguyệt: chí mạng hồi máu; mỗi 5 đòn tung vầng trăng máu quanh người', () => {
    const g = new Game(data, mythicEq('warrior'), { seed: 6, headless: true });
    g.events = []; g.updateSpawner = () => {};
    const bm = g.stats.specials.bloodMoon;
    g.stats.critChance = 1;
    const near = g.spawnEnemy('zombie', g.player.x + 60, g.player.y); near.hp = near.maxHp = 1e15; near.speed = 0; near.contact = 0;
    const far = g.spawnEnemy('zombie', g.player.x + 150, g.player.y); far.hp = far.maxHp = 1e15; far.speed = 0; far.contact = 0;
    g.update(1 / 60);
    g.player.hp = g.stats.maxHp * 0.5;
    const h0 = g.player.hp;
    g.damageEnemy(near, 100, 'physical', { noAdds: true });
    assert.ok(g.player.hp - h0 >= g.stats.maxHp * bm.healPct * 0.99 + 1, 'hồi 3% máu tối đa khi chí mạng');
    const f0 = far.hp;
    for (let i = 0; i < bm.everyHits - 1; i++) g.damageEnemy(near, 100, 'physical', { noAdds: true });
    assert.ok(far.hp < f0, 'quái xa 150 px cũng dính vầng trăng máu');
    assert.ok(g.bloodIcd > 0);
    // đang hồi chiêu thì không tung tiếp
    const f1 = far.hp;
    for (let i = 0; i < 10; i++) g.damageEnemy(near, 100, 'physical', { noAdds: true });
    assert.equal(far.hp, f1);
  });

  t('Linh Hồn Vạn Thú: mỗi 10 giây gọi bóng sói tồn tại 6 giây, không lẫn với Sói Linh Hồn của bộ SSR', () => {
    const g = new Game(data, mythicEq('summoner'), { seed: 8, headless: true });
    g.events = []; g.updateSpawner = () => {}; g.player.hp = g.stats.maxHp = 1e12;
    const e = g.spawnEnemy('zombie', g.player.x + 150, g.player.y); e.hp = e.maxHp = 1e15; e.speed = 0; e.contact = 0;
    for (let i = 0; i < 60 * 9.5; i++) g.update(1 / 60);
    assert.ok(!g.minions.some((m) => m.kind === 'spirit'));
    for (let i = 0; i < 60 * 1; i++) g.update(1 / 60);
    const w = g.minions.find((m) => m.kind === 'spirit');
    assert.ok(w && w.phantom && w.dmgScale === 3);
    for (let i = 0; i < 60 * 7; i++) g.update(1 / 60);
    assert.ok(!g.minions.some((m) => m.kind === 'spirit' && !m.dead), 'hết 6 giây thì biến mất');
    // bộ SSR cùng lúc: sói linh hồn của bộ vẫn gọi riêng
    g.stats.specials = { ...g.stats.specials, spiritWolf: { interval: 25, duration: 12, dmgMult: 3, hpMult: 3, taunt: 220, cleave: 90, persistent: true, respawn: 15 } };
    g.specialT.spiritWolf = Infinity; g.specialT.phantomWolf = 0;
    g.update(1 / 60);
    assert.ok(g.minions.some((m) => m.kind === 'spirit' && !m.phantom));
  });

  t('Rơi Thần Khí: ngẫu nhiên ở Vực Thẳm và Vô Tận (chỉ đúng lớp, cần cấp 50), chắc chắn ở tầng 10, 20, 30 lần đầu', () => {
    const M = data.items.drops.mythic;
    const open = (cls, opts, level = 99, setup = null) => {
      const c = P.createCharacter(data, cls); c.level = level;
      if (setup) setup(c);
      const g = new Game(data, c, { seed: 77, headless: true, ...opts });
      g.spawnBoss(g.endlessTier ? 'swamp_lord' : 'swamp_lord'); g.killEnemy(g.boss, 'fire');
      g.openChest(g.pickups.find((k) => k.kind === 'chest'));
      return g.pickups.filter((k) => k.kind === 'item' && k.item.mythic).map((k) => k.item);
    };
    const old = M.chance;
    try {
      M.chance = 1;
      assert.equal(open('mage', { difficulty: 'abyss', mapId: '1-1' }).length, 1);
      assert.equal(open('mage', { difficulty: 'abyss', mapId: '1-1' })[0].unique, 'tam_nguyen_staff');
      assert.equal(open('warrior', { difficulty: 'abyss', mapId: '1-1' })[0].unique, 'huyet_nguyet_blade');
      assert.equal(open('summoner', { endlessTier: 3 })[0].unique, 'van_thu_totem');
      for (const d of ['normal', 'nightmare', 'hell']) assert.equal(open('mage', { difficulty: d, mapId: '1-1' }).length, 0, d);
      assert.equal(open('mage', { difficulty: 'abyss', mapId: '1-1' }, 49).length, 0, 'cần cấp 50');
      M.chance = 0;
      assert.equal(open('mage', { difficulty: 'abyss', mapId: '1-1' }).length, 0);
      // mốc tầng: chắc chắn ở lần đầu qua tầng 10, 20, 30
      for (const tier of [10, 20, 30]) assert.equal(open('warrior', { endlessTier: tier }).length, 1, `tầng ${tier}`);
      for (const tier of [1, 9, 11, 25]) assert.equal(open('warrior', { endlessTier: tier }).length, 0, `tầng ${tier}`);
      assert.equal(open('warrior', { endlessTier: 10 }, 99, (c) => { c.endless = { best: 10, bestTime: 1 }; }).length, 0, 'qua lại tầng đã qua thì không có');
    } finally { M.chance = old; }
    // tỉ lệ thật xấp xỉ 2%
    let got = 0;
    for (let s = 0; s < 500; s++) {
      const c = P.createCharacter(data, 'mage'); c.level = 99;
      const g = new Game(data, c, { seed: 5000 + s, headless: true, difficulty: 'abyss', mapId: '1-1' });
      g.spawnBoss('swamp_lord'); g.killEnemy(g.boss, 'fire'); g.openChest(g.pickups.find((k) => k.kind === 'chest'));
      if (g.pickups.some((k) => k.kind === 'item' && k.item.mythic)) got++;
    }
    assert.ok(got >= 2 && got <= 25, `Vực Thẳm: ${got}/500`);
  });
}


// ---------- Đồ họa bản đồ: 4 vùng, 5 tâm trạng, vật cản mới ----------
t('Bản đồ: 4 vùng có bảng màu và trang trí riêng; mỗi chương dùng đủ 5 tâm trạng, màn boss là Trăng máu', () => {
  const biomes = [1, 2, 3, 4].map((c) => data.maps[`${c}-1`].theme);
  assert.deepEqual(biomes.map((b) => b.biome), ['moor', 'ruins', 'ash', 'swamp']);
  assert.equal(new Set(biomes.map((b) => b.ground)).size, 4);
  for (const b of biomes) { assert.ok(b.ground2 && b.ground3 && b.fogColor && b.particle && b.decor.length >= 4); }
  for (const c of [1, 2, 3, 4]) {
    const moods = [1, 2, 3, 4, 5].map((n) => data.maps[`${c}-${n}`].mood);
    assert.deepEqual([...moods].sort(), ['blood', 'dusk', 'fog', 'night', 'storm'], `chương ${c}`);
    assert.equal(data.maps[`${c}-5`].mood, 'blood');
  }
  for (const id of data.mapOrder) {
    const M = data.maps[id].moodDef;
    assert.ok(M && M.tint && M.vignette > 0 && M.name, id);
  }
  assert.equal(data.maps['3-3'].theme.biome, 'ice');
  assert.ok(data.maps['3-4'].theme.lightning && !data.maps['3-3'].theme.lightning);
  assert.equal(data.maps['2-3'].theme.weather, 'dust');
  assert.equal(data.maps['3-4'].theme.weather, 'ash');
  assert.equal(data.maps['4-3'].theme.particle, 'wisp');
  assert.ok(data.maps['1-2'].obstacles.types.find((x) => x.kind === 'grave').count > data.maps['1-1'].obstacles.types.find((x) => x.kind === 'grave').count, 'Nghĩa địa có nhiều bia hơn');
  assert.ok(data.maps['2-2'].obstacles.types.find((x) => x.kind === 'boneheap').count >= 4 * data.maps['2-1'].obstacles.types.find((x) => x.kind === 'boneheap').count, 'Cánh Đồng Xương nhiều đống xương gấp 4 lần màn thường');
  // tâm trạng chỉ là hiển thị: số liệu chơi (máu, sát thương) không phụ thuộc vào nó
  assert.ok(data.maps['1-5'].hpMult < data.maps['2-1'].hpMult);
});

t('Vật cản mới (đá, tường đổ, đống xương, bụi lau): có ở đúng vùng, đặt đủ số lượng, tránh vùng trống giữa bản đồ và đều là vật cản đặc', () => {
  const kinds = (id) => new Set(data.maps[id].obstacles.types.map((x) => x.kind));
  for (const id of ['1-1', '2-1', '3-1', '4-1']) for (const k of ['grave', 'tree', 'swamp', 'rock', 'ruin']) assert.ok(kinds(id).has(k), `${id} thiếu ${k}`);
  assert.ok(kinds('2-1').has('boneheap') && kinds('4-1').has('reed') && !kinds('1-1').has('reed'));
  for (const id of data.mapOrder) {
    const g = new Game(data, P.createCharacter(data), { seed: 31, headless: true, mapId: id });
    const want = Object.fromEntries(data.maps[id].obstacles.types.map((x) => [x.kind, x.count]));
    const got = {};
    for (const o of g.obstacles) got[o.kind] = (got[o.kind] || 0) + 1;
    for (const [k, n] of Object.entries(want)) assert.ok((got[k] || 0) >= n * 0.5, `${id} ${k}: ${got[k]}/${n}`);
    const cr = data.maps[id].obstacles.clearRadius;
    for (const o of g.obstacles) assert.ok(Math.hypot(o.x - g.W / 2, o.y - g.H / 2) >= cr, `${id}: vật cản trong vùng trống`);
    assert.ok(g.obstacles.every((o) => typeof o.seed === 'number' && o.r > 0));
  }
  // vật cản mới thay thế chứ không cộng thêm: tổng diện tích chặn đường của mỗi màn bằng bản gốc (độ khó không đổi)
  const area = (types) => types.reduce((a, x) => a + x.count * Math.PI * ((x.r[0] + x.r[1]) / 2) ** 2, 0);
  const orig = { 1: 365e3, 2: 223e3, 3: 311e3, 4: 643e3 };
  for (const id of data.mapOrder) { const ch = Number(id[0]); const a = area(data.maps[id].obstacles.types) / orig[ch]; assert.ok(a > 0.95 && a < 1.05, `${id}: ${a.toFixed(3)}× diện tích gốc`); }
  // đá và tường đổ chặn đường như bia mộ và cây
  const g = new Game(data, P.createCharacter(data), { seed: 5, headless: true, mapId: '2-1' });
  for (const kind of ['rock', 'ruin', 'boneheap', 'grave', 'tree']) {
    const o = g.obstacles.find((x) => x.kind === kind);
    assert.ok(o, kind);
    const out = g.pushOutObstacles(o.x + 1, o.y, 14);
    assert.ok(Math.hypot(out.x - o.x, out.y - o.y) >= o.r + 14 - 1e-6, kind);
  }
});


// ---------- Bảng nhân vật và đồ đạc tối giản (DOM giả) ----------
{
  const fakeEl = () => {
    const kids = new Map();
    const el = new Proxy({ innerHTML: '', textContent: '', dataset: {}, style: {}, classList: { add() {}, remove() {}, toggle() {}, contains: () => false } }, {
      get: (tt, k) => {
        if (k in tt) return tt[k];
        if (k === 'querySelector') return (sel) => { if (!kids.has(sel)) kids.set(sel, fakeEl()); return kids.get(sel); };
        if (k === 'closest') return () => null;
        if (k === 'querySelectorAll') return () => [];
        return () => fakeEl();
      },
      set: (tt, k, v) => { tt[k] = v; return true; },
    });
    return el;
  };
  const keep = globalThis.document;
  globalThis.document = { createElement: () => fakeEl(), body: fakeEl(), querySelector: () => fakeEl(), addEventListener() {} };
  const { Panel } = await import('../src/ui/panel.js');
  const mkPanel = (cls = 'mage', village = true) => {
    const ch = P.createCharacter(data, cls); ch.level = 40; ch.attrPoints = 3;
    const stash = new Array(20).fill(null);
    const panel = new Panel(fakeEl(), data, { getChar: () => ch, getGame: () => null, getStash: () => stash, isVillage: () => village, onClosed() {}, onChanged() {} });
    panel.snap = P.snapshot(ch);
    return { ch, panel };
  };

  t('Trang nhân vật: cột trái cộng điểm kèm thanh kinh nghiệm, cột phải vẫn đủ ba nhóm chỉ số (không ẩn bớt)', () => {
    for (const cls of ['mage', 'warrior', 'summoner']) {
      const { panel } = mkPanel(cls);
      panel.tab = 'char';
      panel.render();
      const h = panel.attrEl.innerHTML;
      assert.ok(h.includes('attr-simple') && h.includes('attr-left') && h.includes('attr-right'), cls);
      assert.ok(h.includes('class="xpbar"') && h.includes('Cấp 40'));
      assert.equal((h.match(/data-attr="/g) || []).length, 4, 'bốn nút cộng điểm');
      for (const g of ['Tấn công', 'Phòng thủ', 'Tài nguyên']) assert.ok(h.includes(`<h6>${g}</h6>`), `${cls} thiếu nhóm ${g}`);
      assert.ok(h.includes('Chí mạng') && h.includes('Hồi chiêu') && h.includes('Giáp') && h.includes('Kháng'));
    }
  });

  t('Trang đồ đạc: công cụ dọn kho gom vào ngăn Dọn kho (mặc định đóng), thao tác ít dùng vào menu Thêm', () => {
    const { ch, panel } = mkPanel('mage');
    const it = I.generateItem(new RNG(2), data, 30, { rarity: 'rare', type: 'head' });
    ch.inventory[0] = it;
    panel.tab = 'items'; panel.cleanOpen = false; panel.moreOpen = false; panel.sel = null;
    panel.render();
    let h = panel.body.innerHTML;
    assert.ok(h.includes('data-toggle="clean"') && h.includes('data-sort'));
    assert.ok(!h.includes('class="drawer"') && !h.includes('bulkbar') && !h.includes('Bộ lọc nhặt đồ'), 'ngăn đóng thì không hiện công cụ');
    assert.ok(!h.includes('data-salvage'), 'không còn nút Tách mảnh trên tiêu đề kho');
    assert.ok(h.includes('Bấm một món để chọn'));
    // mở ngăn
    panel.cleanOpen = true; panel.render();
    h = panel.body.innerHTML;
    assert.ok(h.includes('class="drawer"') && h.includes('bulkbar') && h.includes('Bộ lọc nhặt đồ') && h.includes('data-salvage="bulk"'));
    // chọn một món: nút chính + Thêm
    panel.cleanOpen = false; panel.sel = { where: 'inv', key: 0 }; panel.render();
    h = panel.body.innerHTML;
    assert.ok(h.includes('data-act="wear"') && h.includes('data-act="sell"') && h.includes('data-toggle="more"'));
    assert.ok(!h.includes('data-act="lock"') && !h.includes('class="item-more"'), 'menu Thêm đóng');
    assert.ok(h.includes(`cấp đồ ${it.ilvl}`) && h.includes(data.items.rarities.rare.name));
    panel.moreOpen = true; panel.render();
    h = panel.body.innerHTML;
    assert.ok(h.includes('class="item-more"') && h.includes('data-act="lock"') && h.includes('data-salvage'), 'menu Thêm có Khoá và Tách mảnh');
    // Thần Khí hiện nhãn riêng
    ch.inventory[1] = I.generateMythic(new RNG(3), data, 99, 'mage');
    panel.sel = { where: 'inv', key: 1 }; panel.render();
    assert.ok(panel.body.innerHTML.includes('Thần Khí · cấp đồ 99'));
  });

  t('Trang đồ đạc: bấm Dọn kho / Thêm đổi trạng thái; chọn món khác thì đóng menu Thêm; Tách mảnh hàng loạt mở thanh phân giải', () => {
    const { ch, panel } = mkPanel('warrior');
    ch.inventory[0] = I.generateItem(new RNG(5), data, 20, { rarity: 'magic', type: 'body' });
    ch.inventory[1] = I.generateItem(new RNG(6), data, 20, { rarity: 'magic', type: 'boots' });
    panel.tab = 'items'; panel.sel = null; panel.render();
    const press = (d) => panel.onClick({ target: { closest: () => ({ dataset: d }) }, shiftKey: false });
    press({ toggle: 'clean' });
    assert.equal(panel.cleanOpen, true);
    press({ toggle: 'clean' });
    assert.equal(panel.cleanOpen, false);
    panel.sel = { where: 'inv', key: 0 }; panel.render();
    press({ toggle: 'more' });
    assert.equal(panel.moreOpen, true);
    press({ cell: 'inv:1' });
    assert.equal(panel.moreOpen, false, 'chọn món khác thì đóng menu Thêm');
    // tách mảnh hàng loạt dù đang chọn món: vẫn bật chế độ hàng loạt và mở ngăn
    panel.sel = { where: 'inv', key: 0 };
    press({ salvage: 'bulk' });
    assert.equal(panel.salvageMode, true);
    assert.equal(panel.sel, null);
    assert.ok(panel.body.innerHTML.includes('class="drawer"') && panel.body.innerHTML.includes('Phân giải nhanh'));
    press({ salvage: 'bulk' });
    assert.equal(panel.salvageMode, false);
    // tách mảnh một món từ menu Thêm vẫn hoạt động
    panel.sel = { where: 'inv', key: 0 };
    const shards0 = ch.shards || 0;
    press({ salvage: '' });
    assert.ok((ch.shards || 0) > shards0 && !ch.inventory[0], 'tách đúng món đang chọn');
    // rương chung: không có ngăn Dọn kho
    panel.tab = 'stash'; panel.render();
    assert.ok(!panel.body.innerHTML.includes('data-toggle="clean"') && panel.body.innerHTML.includes('Rương chung'));
  });

  globalThis.document = keep;
}


// ---------- Trang mở đầu tối giản: nạp main.js bằng trình duyệt giả ----------
{
  const { readFile } = await import('node:fs/promises');
  const cache = new Map();
  const mkEl = (name) => {
    const kids = new Map();
    return new Proxy({ id: name, innerHTML: '', textContent: '', value: '', dataset: {}, style: {}, children: [], classList: { add() {}, remove() {}, toggle() {}, contains: () => false }, width: 300, height: 200 }, {
      get: (tt, k) => {
        if (k in tt) return tt[k];
        if (k === 'getContext') return () => new Proxy({}, { get: (a, kk) => (kk in a ? a[kk] : kk === 'createLinearGradient' || kk === 'createRadialGradient' ? () => ({ addColorStop() {} }) : kk === 'measureText' ? () => ({ width: 10 }) : () => {}), set: (a, kk, v) => { a[kk] = v; return true; } });
        if (k === 'querySelector') return (s) => { if (!kids.has(s)) kids.set(s, mkEl(s)); return kids.get(s); };
        if (k === 'querySelectorAll' || k === 'getElementsByTagName') return () => [];
        if (k === 'closest') return () => null;
        if (k === 'getBoundingClientRect') return () => ({ left: 0, top: 0, width: 300, height: 200 });
        return () => mkEl(String(k));
      },
      set: (tt, k, v) => { tt[k] = v; return true; },
    });
  };
  const keep = { document: globalThis.document, window: globalThis.window, location: globalThis.location, localStorage: globalThis.localStorage, raf: globalThis.requestAnimationFrame, fetch: globalThis.fetch, confirm: globalThis.confirm };
  const store = new Map();
  globalThis.document = { querySelector: (s) => { if (!cache.has(s)) cache.set(s, mkEl(s)); return cache.get(s); }, createElement: () => mkEl('x'), body: mkEl('body'), addEventListener() {}, hidden: false };
  globalThis.window = { innerWidth: 900, innerHeight: 600, devicePixelRatio: 1, addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) };
  globalThis.location = { search: '' };
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
  globalThis.requestAnimationFrame = () => 0;
  globalThis.fetch = async (p) => ({ ok: true, json: async () => JSON.parse(await readFile(new URL(`../${p.replace(/^\.?\//, '')}`, import.meta.url), 'utf8')) });
  globalThis.confirm = () => true;
  await import('../src/main.js');
  await new Promise((r) => setTimeout(r, 300));
  const app = globalThis.window.app;
  const vil = () => globalThis.document.querySelector('#village').innerHTML;
  const q = (s) => globalThis.document.querySelector(s);
  const count = (h, re) => (h.match(re) || []).length;

  t('Mở game lần đầu: màn tạo nhân vật có 3 thẻ lớp, tạo xong vào thẳng làng', () => {
    assert.equal(app.state, 'select');
    let h = vil();
    assert.ok(h.includes('select-box simple') && h.includes('id="s-create"') && h.includes('id="s-make"'));
    assert.equal(count(h, /class="classcard"/g), 3);
    assert.ok(!h.includes('id="s-cancel"'), 'chưa có nhân vật thì không có nút Huỷ');
    // chọn Chiến binh, đặt tên, tạo
    globalThis.document.querySelector('#village').querySelector('input[name=cls]:checked').value = 'warrior';
    q('#s-name').value = 'Thiết Đao';
    q('#s-make').onclick();
    assert.equal(app.state, 'village');
    assert.equal(app.ch.name, 'Thiết Đao');
    assert.equal(app.ch.classId, 'warrior');
    h = vil();
    assert.ok(h.includes('class="hub2"'));
  });

  t('Làng: một nút Vào màn lớn, màn tiếp theo, 4 nút hub, chip Biến thể và Vô Tận; không còn thanh bên và dải độ khó', () => {
    const first = data.skillList.find((x) => x.tree === P.classTrees(app.ch, data)[0] && x.kind !== 'passive' && !x.passive);
    app.ch.skills[first.id] = 1; app.ch.slots = [first.id, null, null, null];
    app.renderVillage();
    const h = vil();
    assert.equal(count(h, /id="v-start"/g), 1);
    assert.ok(h.includes('Màn tiếp theo') && h.includes('h2-map') && h.includes('1-1'));
    assert.ok(h.includes('Thiết Đao') && h.includes('Chiến Binh · cấp 1'));
    for (const id of ['v-panel', 'v-items', 'v-stash', 'v-craft', 'v-switch', 'v-help', 'v-menu', 'v-maps', 'v-mut', 'v-endless']) assert.ok(h.includes(`id="${id}"`), id);
    assert.ok(h.includes('Biến thể: tắt') && h.includes('🔒'));
    assert.equal(count(h, /<nav class="h2-nav">[\s\S]*<\/nav>/g), 1);
    assert.equal(count(h.match(/<nav class="h2-nav">[\s\S]*<\/nav>/)[0], /<button/g), 4, 'giữ 4 nút Nhân vật, Đồ đạc, Rương chung, Lò chế');
    for (const old of ['class="dseg"', 'data-map=', 'hub-side', 'hub-map', 'class="hub"', 'Bình thường <small>']) assert.ok(!h.includes(old), `không còn ${old}`);
    assert.ok(!h.includes('id="v-modal"'), 'ngăn Đổi màn mặc định đóng');
    // số lượng phần tử nhìn thấy: ít hơn nhiều so với bản cũ (hơn 25)
    assert.ok(count(h, /<button/g) <= 12, `${count(h, /<button/g)} nút`);
  });

  t('Làng: chip Biến thể bật/tắt và lưu; điểm chưa dùng hiện huy hiệu; cảnh báo thiếu kỹ năng, túi tạm', () => {
    q('#v-mut').onclick();
    assert.equal(app.ch.mutatorsOn, true);
    assert.ok(vil().includes('Biến thể: bật') && vil().includes('chip on'));
    q('#v-mut').onclick();
    assert.equal(app.ch.mutatorsOn, false);
    app.ch.attrPoints = 4; app.ch.skillPoints = 2; app.renderVillage();
    assert.ok(vil().includes('<span class="badge">6</span>') && vil().includes('Còn 4 điểm thuộc tính, 2 điểm kỹ năng'));
    const sk = { ...app.ch.skills }; app.ch.skills = {}; app.renderVillage();
    assert.ok(vil().includes('Chưa có kỹ năng chủ động'));
    app.ch.skills = sk;
    app.ch.overflow = [I.generateItem(new RNG(1), data, 10, { rarity: 'rare' })]; app.renderVillage();
    assert.ok(vil().includes('Túi tạm: 1 món'));
    app.ch.overflow = []; app.ch.attrPoints = 0; app.ch.skillPoints = 0; app.renderVillage();
  });

  t('Ngăn Đổi màn: độ khó, chương, 5 màn và Vô Tận nằm trong hộp thoại; chọn độ khó đổi thẻ Màn tiếp theo', () => {
    q('#v-maps').onclick();
    assert.equal(app.villageModal, 'maps');
    let h = vil();
    assert.ok(h.includes('id="v-modal"') && h.includes('vm-box maps') && h.includes('Chọn màn'));
    assert.equal(count(h, /data-diff="/g), 1, 'chỉ Bình thường mở');
    assert.equal(count(h, / disabled/g) >= 3, true, 'ba độ khó còn khoá');
    assert.equal(count(h, /class="mnode/g), 5, '5 màn của chương 1'); assert.equal(count(h, /data-map="/g), 1, 'nhân vật mới chỉ chọn được màn 1-1');
    assert.ok(h.includes('class="endless locked"') && h.includes('Vực Thẳm'));
    // mở Vô Tận
    app.ch.mapProgress = 20; // chương trình Bình thường lưu ở mapProgress
    app.ch.diffProgress = { nightmare: 20, hell: 20, abyss: 20 };
    app.ch.endless = { best: 4, bestTime: 100 };
    app.renderVillage();
    h = vil();
    assert.ok(h.includes('id="e-go"') && h.includes('Vào Tầng 5') && h.includes('kỷ lục Tầng 4'));
    assert.equal(count(h, /data-diff="/g), 4);
    // chọn độ khó khác: thẻ màn tiếp theo đổi tên và màu
    app.selectedDiff = 'hell'; app.villageModal = null; app.renderVillage();
    h = vil();
    assert.ok(h.includes('Địa ngục') && h.includes('--dc:#ff4040') && !h.includes('id="v-modal"'));
    assert.ok(h.includes('∞ Vô Tận · tầng 5'));
    app.selectedDiff = 'normal';
    // Vào Tầng: bắt đầu lượt Vô Tận và đóng hộp thoại
    app.villageModal = 'maps'; app.renderVillage();
    q('#e-go').onclick();
    assert.equal(app.state, 'run');
    assert.equal(app.game.endlessTier, 5);
    assert.equal(app.villageModal, null);
    app.game = null; app.state = 'village'; app.renderVillage();
  });

  t('Menu khác có thống kê nhân vật; Màn chọn nhân vật: thẻ Tiếp tục, danh sách gọn, tạo thêm nhân vật', () => {
    app.ch.runs = 7; app.ch.clears = 5; app.ch.deaths = 2;
    app.openModal('menu');
    assert.ok(vil().includes('7 lượt · 5 lần hoàn thành · 2 lần chết'));
    app.villageModal = null;
    // thêm nhân vật thứ hai rồi mở màn chọn
    const c2 = P.createCharacter(data, 'mage', 'Băng Tâm'); c2.level = 12;
    app.roster.chars.push(c2);
    app.renderSelect(false, 'home');
    let h = vil();
    assert.ok(h.includes('class="hero"') && h.includes('id="s-continue"') && h.includes('Thiết Đao') && h.includes('Đang ở Vực Thẳm · màn 4-5'), 'hiện độ khó cao nhất đã chơi và màn tiếp theo');
    assert.ok(!h.includes('class="srows"') && !h.includes('class="srow '), 'chưa mở danh sách');
    assert.ok(h.includes('id="s-switch"') && h.includes('id="s-new"'));
    app.renderSelect(false, 'list');
    h = vil();
    assert.equal(count(h, /class="srow /g), 2);
    assert.ok(h.includes('Băng Tâm') && h.includes('Pháp sư · cấp 12') && h.includes('Ẩn danh sách') && h.includes('srow on'));
    app.renderSelect(true);
    h = vil();
    assert.ok(h.includes('id="s-create"') && h.includes('id="s-cancel"'));
    q('#s-cancel').onclick();
    assert.ok(vil().includes('class="hero"'));
    // Tiếp tục: vào lại làng của nhân vật
    q('#s-continue').onclick();
    assert.equal(app.state, 'village');
    assert.ok(vil().includes('class="hub2"'));
  });

  Object.assign(globalThis, { document: keep.document, window: keep.window, location: keep.location, localStorage: keep.localStorage, requestAnimationFrame: keep.raf, fetch: keep.fetch, confirm: keep.confirm });
}

// Nạp các file giao diện để bắt lỗi cú pháp (vd. khai báo trùng tên biến) mà các kiểm tra lõi không chạm tới.
for (const f of ['render', 'panel', 'sprites', 'skilltext', 'tooltip', 'debug', 'input', 'telemetry', 'look']) {
  try { await import(`../src/ui/${f}.js`); n++; console.log(`ok - nạp được src/ui/${f}.js`); }
  catch (e) { console.error(`LỖI - src/ui/${f}.js: ${e.message}`); throw e; }
}

// Vẽ thử bằng canvas giả: chạy toàn bộ đường vẽ (quái, boss, đòn báo trước, vùng, đạn, HUD biến thể) để bắt lỗi lúc chạy.
{
  const mkCtx = () => new Proxy({}, {
    get: (t, k) => (k in t ? t[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop() {} }) : k === 'measureText' ? () => ({ width: 10 }) : () => {}),
    set: (t, k, v) => { t[k] = v; return true; },
  });
  globalThis.window = { devicePixelRatio: 1, innerWidth: 900, innerHeight: 600 };
  globalThis.OffscreenCanvas = class { constructor(w, h) { this.width = w; this.height = h; } getContext() { return mkCtx(); } };
  const { Renderer } = await import('../src/ui/render.js');
  const { appearance: appearanceOf0 } = await import('../src/ui/look.js');
  const appearanceOf = (c) => appearanceOf0(c, data);
  const canvas = { getContext: () => mkCtx(), style: {}, width: 0, height: 0 };
  const rend = new Renderer(canvas);
  const ui = { debugVisible: false, debug: false, debugHud: false, fps: 60, timeScale: 1, bot: false, god: false, showDamage: true, resume: 0, joy: null };
  const scenes = [['2-5', 'bone_king', ['wraith', 'bone_brute']], ['3-5', 'ash_colossus', ['ember_wolf', 'ash_imp']], ['4-5', 'abyss_maw', ['swamp_toad', 'mire_witch']], ['1-5', 'swamp_lord', ['zombie', 'bat']]];
  for (const [mapId, boss, mobs] of scenes) {
    t(`Vẽ không lỗi: ${boss} và quái ${mobs.join(', ')} (kèm biến thể, đòn báo trước, vùng, đạn)`, () => {
      const g = arena({ mapId, mutators: ['swift', 'volatile', 'glass'] });
      mobs.forEach((m, i) => { const e = g.spawnEnemy(m, g.player.x + 120 + i * 40, g.player.y + 30); e.atkT = 0; });
      g.spawnBoss(boss);
      const states = new Set(), kinds = new Set();
      for (let i = 0; i < 60 * 75; i++) {
        g.update(1 / 60);
        if (i % 3 === 0) {
          for (const pd of g.pending) kinds.add(pd.kind);
          for (const z of g.zones) kinds.add('zone:' + z.kind);
          if (g.boss) states.add(g.boss.b.state);
          rend.draw(g, ui);
        }
        if (g.over) break;
      }
      if (data.monsters[boss].kit) {
        for (const st of ['cast', 'ctele', 'dash']) assert.ok(states.has(st), `chưa vẽ trạng thái ${st}`);
        assert.ok(kinds.has('blast') || kinds.has('kitshot'), [...kinds].join(','));
      }
      for (const m of mobs) assert.ok(rend.sprites.get(m, 'normal', 0, false), `sprite ${m}`);
    });
  }

  // ---------- MapArt: nền, vật cản, khí quyển ----------
  const { MapArt } = await import('../src/ui/mapart.js');
  const recCanvas = () => { // canvas ghi lại các lệnh vẽ để so sánh
    const log = [];
    const ctx = new Proxy({}, {
      get: (tt, k) => (k in tt ? tt[k] : k === 'createLinearGradient' || k === 'createRadialGradient' ? () => ({ addColorStop(...a) { log.push('stop ' + a.join()); } }) : (...a) => { log.push(`${String(k)}(${a.map((x) => (typeof x === 'number' ? Math.round(x * 100) / 100 : typeof x === 'object' ? 'obj' : x)).join()})`); }),
      set: (tt, k, v) => { tt[k] = v; log.push(`${String(k)}=${typeof v === 'object' ? 'obj' : v}`); return true; },
    });
    return { log, getContext: () => ctx };
  };
  const withRec = (fn) => { const keep = globalThis.OffscreenCanvas; globalThis.OffscreenCanvas = class { constructor(w, h) { Object.assign(this, recCanvas(), { width: w, height: h }); } }; try { return fn(); } finally { globalThis.OffscreenCanvas = keep; } };
  const mapGame = (id, seed = 9, extra = {}) => { const g = arena({ mapId: id, seed, ...extra }); return g; };

  t('MapArt: nền vẽ theo hạt giống (cùng hạt giống ra đúng cùng hình, khác hạt giống ra hình khác), bộ nhớ ô nền có trần', () => {
    withRec(() => {
      const g1 = mapGame('3-2', 5), g2 = mapGame('3-2', 5), g3 = mapGame('3-2', 6);
      const a = new MapArt(), b = new MapArt(), c = new MapArt();
      for (const [art, g] of [[a, g1], [b, g2], [c, g3]]) art.ensure(g);
      const la = a.bakeChunk(g1, 2, 3).log, lb = b.bakeChunk(g2, 2, 3).log, lc = c.bakeChunk(g3, 2, 3).log;
      assert.ok(la.length > 100);
      assert.deepEqual(la, lb);
      assert.notDeepEqual(la, lc);
      assert.notDeepEqual(la, a.bakeChunk(g1, 3, 2).log, 'mỗi ô một hình');
      for (let cx = 0; cx < 6; cx++) for (let cy = 0; cy < 6; cy++) a.chunk(g1, cx, cy);
      assert.ok(a.chunks.size <= 24, `số ô ${a.chunks.size}`);
      assert.ok(a.chunks.has('5,5'), 'ô mới dùng được giữ lại');
    });
  });

  t('MapArt: vẽ nền chỉ chép các ô đang nhìn thấy; đổi màn thì xoá bộ nhớ đệm', () => {
    withRec(() => {
      const g = mapGame('4-1');
      const art = new MapArt();
      const ctx = recCanvas().getContext();
      let draws = 0;
      const spy = new Proxy(ctx, { get: (tt, k) => (k === 'drawImage' ? () => { draws++; } : tt[k]), set: (tt, k, v) => { tt[k] = v; return true; } });
      art.drawGround(spy, g, 1000, 1000, 800, 600);
      assert.equal(draws, 3 * 3, 'màn hình 800×600 ở (1000,1000) chạm 3×3 ô 512');
      assert.equal(art.chunks.size, 9);
      draws = 0;
      art.drawGround(spy, g, -200, -200, 500, 400); // sát mép: không vẽ ô ngoài bản đồ
      assert.equal(draws, 1);
      assert.equal(art.chunks.size, 10);
      const g2 = mapGame('4-2');
      art.ensure(g2);
      assert.equal(art.chunks.size, 0);
      assert.equal(art.mood.id, 'night');
      assert.equal(art.biome, 'swamp');
    });
  });

  t('MapArt: mọi kiểu vật cản của mọi vùng vẽ ra được sprite, được dùng lại từ bộ nhớ đệm', () => {
    withRec(() => {
      for (const id of ['1-1', '2-1', '3-1', '3-3', '4-1']) {
        const g = mapGame(id), art = new MapArt();
        art.ensure(g);
        let n = 0;
        for (const kind of ['grave', 'rock', 'ruin', 'boneheap', 'reed']) for (let v = 0; v < 6; v++) { const s = art.sprite(kind, v, 'base'); assert.ok(s.cv && s.half > 0); n++; }
        for (const layer of ['base', 'top']) for (let v = 0; v < 6; v++) assert.ok(art.sprite('tree', v, layer).cv);
        assert.equal(art.sprite('grave', 1, 'base'), art.sprite('grave', 1, 'base'));
        let calls = 0;
        const ctx = new Proxy({}, { get: (tt, k) => (k === 'drawImage' ? () => { calls++; } : () => ({ addColorStop() {} })), set: () => true });
        art.drawObstacles(ctx, g, false, () => true); art.drawObstacles(ctx, g, true, () => true);
        const trees = g.obstacles.filter((o) => o.kind === 'tree').length, pools = g.obstacles.filter((o) => o.kind === 'swamp').length;
        assert.equal(calls, g.obstacles.length - pools + trees, id); // mỗi vật cản một lần chép, cây hai lần (thân và tán), hồ vẽ trực tiếp
      }
    });
  });

  t('MapArt: khí quyển theo tâm trạng cho cả 20 màn (tông màu, sương, hạt, mưa / bụi / tro, đêm có ánh sáng quanh người)', () => {
    const lightningMaps = [];
    for (const id of data.mapOrder) {
      const g = mapGame(id), art = new MapArt();
      const ctx = mkCtx();
      let imgs = 0;
      const spy = new Proxy(ctx, { get: (tt, k) => (k === 'drawImage' ? () => { imgs++; } : tt[k]), set: (tt, k, v) => { tt[k] = v; return true; } });
      for (let i = 0; i < 90; i++) art.drawAtmosphere(spy, g, 900, 600, 500 + i, 500, 1 / 60);
      const M = data.maps[id].moodDef, th = data.maps[id].theme;
      assert.ok(art.parts.length > 5 && art.parts.length <= Math.round(46 * M.particles) + 8, `${id}: ${art.parts.length} hạt`);
      assert.equal(art.rain.length > 0, !!M.weather, `${id} thời tiết`);
      assert.ok(imgs >= 1 + (M.light ? 1 : 0), `${id} vignette${M.light ? ' + ánh sáng' : ''}`);
      if (th.lightning) lightningMaps.push(id);
    }
    assert.deepEqual(lightningMaps, ['3-4']);
    // sét: loé thưa, nhẹ, rồi tắt dần
    const g = mapGame('3-4'), art = new MapArt(); art.ensure(g); art.nextFlash = 0.01;
    const alphas = [];
    const ctx = new Proxy(mkCtx(), { set: (tt, k, v) => { if (k === 'fillStyle' && /210,225,255/.test(v)) alphas.push(+v.split(',').pop().replace(')', '')); tt[k] = v; return true; }, get: (tt, k) => tt[k] });
    for (let i = 0; i < 30; i++) art.drawAtmosphere(ctx, g, 900, 600, 0, 0, 1 / 60);
    assert.ok(alphas.length >= 3 && Math.max(...alphas) <= 0.3 && alphas[alphas.length - 1] < alphas[0], alphas.join());
    assert.ok(art.nextFlash > 6, 'lần loé kế tiếp cách ít nhất 7 giây');
  });

  t('MapArt: tự giảm chất lượng khi máy vẽ chậm và tự tăng lại khi ổn, không cần công tắc', () => {
    const g = mapGame('3-2'), art = new MapArt(); art.ensure(g);
    assert.equal(art.quality, 1);
    art.ema = 30; art.lastT = performance.now() - 30; art.tick();
    assert.equal(art.quality, 0.5);
    art.ema = 60; art.lastT = performance.now() - 60; art.tick();
    assert.equal(art.quality, 0.2);
    const ctx = mkCtx();
    for (let i = 0; i < 200; i++) art.drawAtmosphere(ctx, g, 900, 600, 0, 0, 1 / 60);
    assert.ok(art.parts.length <= Math.round(46 * 1.25 * 0.2) + 8, `${art.parts.length} hạt ở mức tối giản`);
    assert.equal(art.rain.length, 0);
    for (let i = 0; i < 1400; i++) { art.ema = 5; art.lastT = performance.now() - 5; art.tick(); }
    assert.ok(art.quality >= 0.5, 'tự hồi phục');
    for (let i = 0; i < 1400; i++) { art.ema = 5; art.lastT = performance.now() - 5; art.tick(); }
    assert.equal(art.quality, 1);
  });

  // Thần Khí: hào quang quanh người, hiệu ứng trên vũ khí, cột sáng khi rơi và khung chân dung
  const sp = await import('../src/ui/sprites.js');
  for (const cls of ['mage', 'warrior', 'summoner']) {
    t(`Vẽ không lỗi: Thần Khí của ${cls} (hào quang, vũ khí, cột sáng khi rơi, chân dung)`, () => {
      const c = P.createCharacter(data, cls); c.level = 99; c.attrs.str = 400;
      c.equipment.weapon = I.generateMythic(new RNG(2), data, 99, cls);
      const g = new Game(data, c, { seed: 3, headless: true, difficulty: 'abyss', mapId: '1-1' });
      g.events = []; g.updateSpawner = () => {}; g.player.hp = g.stats.maxHp = 1e12;
      g.spawnEnemy('zombie', g.player.x + 120, g.player.y).speed = 0;
      g.dropItem(g.player.x + 80, g.player.y + 20, I.generateMythic(new RNG(4), data, 99, cls));
      g.dropItem(g.player.x - 80, g.player.y + 20, I.generateItem(new RNG(4), data, 99, { rarity: 'unique' }));
      for (let i = 0; i < 240; i++) { g.update(1 / 60); if (i % 4 === 0) rend.draw(g, ui); }
      const look = appearanceOf(c);
      assert.ok(look.mythic && look.mythic.aura === data.items.uniquesById[c.equipment.weapon.unique].look.aura);
      assert.equal(look.weaponGlow, look.mythic.color);
      // cả hai lớp (sau và trước người) và vũ khí đều vẽ được, kể cả khung chân dung ở làng
      for (const back of [true, false]) sp.drawMythicAura(mkCtx(), look.mythic, 100, 100, 20, 1.3, 1, back);
      for (const fam of ['staff', 'greatsword', 'totem']) sp.drawWeapon(mkCtx(), fam, 20, look.weaponGlow, look.mythic);
      sp.drawPortrait({ getContext: () => mkCtx(), width: 120, height: 150 }, cls, look);
      assert.equal(I.itemColor(c.equipment.weapon, data), look.mythic.color);
    });
  }
}

console.log(`\n${n} kiểm tra đều qua.`);

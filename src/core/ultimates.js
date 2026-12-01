// Tuyệt kỹ (cấp 30, mỗi nhân vật chỉ 1): nội tại gồm phần thường trực và phần bộc phát tự kích hoạt (hồi 45 giây).
// Phần thường trực cộng vào chỉ số nằm ở progression.js (applyUltimatePassive); ở đây là các phần chạy trong trận.
// Các hàm được gắn vào Game.prototype (xem cuối game.js).
import * as P from './progression.js';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const UltimateMixin = {
  ultSkill() {
    const id = this.stats.ultimate;
    return id ? this.data.skills[id] : null;
  },

  // Hệ số sát thương phần bộc phát: như kỹ năng thường + 4% mỗi điểm đã cộng trong nhánh.
  ultMult(sk) {
    return this.skillMult(sk) + P.ultimateTreePct(this.ch, sk, this.data);
  },

  ultRoll(sk) {
    return this.rollSkill(sk, 1, this.ultMult(sk));
  },

  countNear(x, y, r) {
    let n = 0;
    this.grid.query(x, y, r + 30, (e) => { if (!e.dead && !e.flee && Math.hypot(e.x - x, e.y - y) < r + e.r) n++; });
    return n;
  },

  ultTriggered(sk) {
    const tr = sk.trigger || {};
    const p = this.player;
    if (tr.boss) {
      for (const b of [this.boss, this.miniboss]) if (b && !b.dead && !b.flee && Math.hypot(b.x - p.x, b.y - p.y) < 700) return true;
    }
    if (tr.crowd && this.countNear(p.x, p.y, tr.crowdRange) >= tr.crowd) return true;
    if (tr.close && this.countNear(p.x, p.y, tr.closeRange) >= tr.close) return true;
    if (tr.lowHp && p.hp < this.stats.maxHp * tr.lowHp && this.nearestEnemy(400)) return true;
    if (tr.any && this.nearestEnemy(tr.any)) return true;
    return false;
  },

  updateUltimate(dt) {
    if (this.ultProcIcd > 0) this.ultProcIcd -= dt;
    const sk = this.ultSkill();
    if (!sk) return;
    const st = this.skillState[sk.id];
    if (this.ultActive) {
      const a = this.ultActive;
      a.t += dt;
      // Thú tuyệt kỹ (Triệu hồi sư): tồn tại đến khi hết máu; chết thì hồi chiêu `respawn` giây rồi gọi lại.
      if (sk.persistent && (!a.pet || a.pet.dead)) {
        this.ultEnd(sk, a);
        this.ultActive = null;
        st.cd = st.cdMax = sk.respawn;
      } else {
        this.ultTick(sk, a, dt);
        if (a.t >= a.dur) { this.ultEnd(sk, a); this.ultActive = null; }
      }
    }
    st.cd = Math.max(0, st.cd - dt);
    if (st.cd > 0 || this.ultActive || this.victory) return;
    this.ultCheckT = (this.ultCheckT || 0) - dt;
    if (this.ultCheckT > 0) return;
    this.ultCheckT = 0.25;
    if (!this.ultTriggered(sk)) return;
    if (this.ultStart(sk) === false) return;
    st.cd = sk.persistent ? 0 : sk.cooldown;
    st.cdMax = sk.persistent ? sk.respawn : sk.cooldown;
    this.log.ults = (this.log.ults || 0) + 1;
    this.showBanner(sk.name, 1.6);
    this.emit({ type: 'shake', amount: 5 });
  },

  ultStart(sk) {
    const b = sk.burst;
    const p = this.player;
    const a = { id: sk.id, t: 0, dur: sk.persistent ? Infinity : b.duration || 0, next: 0, x: p.x, y: p.y };
    switch (sk.id) {
      case 'ult_cold': {
        a.list = [];
        for (const e of this.enemies) {
          if (e.dead || e.flee || Math.hypot(e.x - p.x, e.y - p.y) > b.range) continue;
          if (e.ai === 'boss') { e.slowPct = Math.max(e.slowPct || 0, b.bossSlow); e.slowT = Math.max(e.slowT || 0, b.duration); }
          else e.frozenT = Math.max(e.frozenT || 0, b.duration * (e.elite || e.ai === 'miniboss' ? b.eliteMult : 1));
          a.list.push(e);
        }
        this.addFx({ kind: 'nova', x: p.x, y: p.y, dur: 0.8, r: b.range, color: sk.color });
        break;
      }
      case 'ult_shout': {
        this.grid.query(p.x, p.y, b.radius + 45, (e) => {
          if (e.dead || e.flee || Math.hypot(e.x - p.x, e.y - p.y) > b.radius + e.r) return;
          e.stunT = Math.max(e.stunT || 0, b.stun * (e.big ? b.bossStunMult : 1));
        });
        this.buffs = this.buffs.filter((x) => x.id !== sk.id);
        this.buffs.push({ id: sk.id, armorMult: b.armorMult, t: b.duration, dur: b.duration, color: sk.color });
        this.addFx({ kind: 'nova', x: p.x, y: p.y, dur: 0.6, r: b.radius, color: sk.color });
        break;
      }
      case 'ult_blood':
        this.buffs = this.buffs.filter((x) => x.id !== sk.id);
        this.buffs.push({ id: sk.id, dmgPct: b.dmgPct, t: b.duration, dur: b.duration, color: sk.color });
        this.addFx({ kind: 'nova', x: p.x, y: p.y, dur: 0.6, r: 140, color: sk.color });
        break;
      case 'ult_pack': {
        const m = this.spawnBigMinion(this.data.skills.alpha_wolf, 'alpha_wolf', b, 2.2);
        m.kind = 'spirit';
        m.cleave = b.cleave;
        a.howlT = 0;
        a.pet = m;
        break;
      }
      case 'ult_beast': {
        const m = this.spawnBigMinion(this.data.skills.summon_bear, 'summon_bear', b, 2);
        m.dmgTaken = b.dmgTaken;
        a.slamT = b.slamEvery;
        a.bear = a.pet = m;
        break;
      }
      case 'ult_swarm': {
        // Phượng hoàng: đi theo người chơi, quái đánh được (để có thể chết), không cắn; mỗi giây rải lửa.
        const m = this.spawnBigMinion(this.data.skills.summon_crows, 'summon_crows', b, 2.4);
        m.kind = 'phoenix';
        m.flying = false;
        m.noAttack = true;
        m.dmgScale = 0;
        a.pet = m;
        break;
      }
      default:
        if (sk.id === 'ult_weapon') this.addFx({ kind: 'nova', x: p.x, y: p.y, dur: 0.4, r: b.radius, color: sk.color });
    }
    this.ultActive = a;
    return true;
  },

  // Thú khổng lồ có hạn (Sói Tổ, Gấu Thần): dựa trên kỹ năng gọi thú, máu × hpMult, khiêu khích.
  spawnBigMinion(base, id, b, scale) {
    const lvl = Math.max(1, this.lvl(id));
    const p = this.player;
    const m = this.spawnMinion(base, lvl, clamp(p.x + 40, 20, this.W - 20), clamp(p.y, 20, this.H - 20));
    const ult = this.ultSkill();
    m.special = true;
    m.ult = true;
    m.r = base.minion.radius * scale;
    m.maxHp = m.hp = this.minionMaxHp(base, lvl) * b.hpMult;
    m.dmgScale = (b.dmgMult || 1) * (1 + P.ultimateTreePct(this.ch, ult, this.data));
    m.taunt = b.taunt;
    if (b.duration) m.ttl = b.duration; // không có thời lượng: tồn tại đến khi hết máu
    this.addFx({ kind: 'nova', x: m.x, y: m.y, dur: 0.7, r: 120, color: ult.color });
    return m;
  },

  ultTick(sk, a, dt) {
    const b = sk.burst;
    const p = this.player;
    switch (sk.id) {
      case 'ult_fire': {
        const every = b.duration / b.count;
        a.next -= dt;
        while (a.next <= 0 && (a.n || 0) < b.count) {
          a.next += every;
          a.n = (a.n || 0) + 1;
          const t = this.densestPoint(b.range, b.radius) || this.randomEnemy(b.range);
          if (!t || !Number.isFinite(t.x)) continue;
          const x = t.x + this.rng.range(-60, 60), y = t.y + this.rng.range(-60, 60);
          this.pending.push({ kind: 'meteor', t: 0.6, dur: 0.6, x, y, r: b.radius, skill: sk, lvl: 1, mult: this.ultMult(sk) });
        }
        break;
      }
      case 'ult_lightning': {
        a.next -= dt;
        if (a.next > 0) break;
        a.next += b.interval;
        let first = null, hp = -1;
        for (const e of this.enemies) {
          if (e.dead || e.flee || e.burrowed || Math.hypot(e.x - p.x, e.y - p.y) > b.range) continue;
          const v = e.hp + (e.big ? 1e9 : 0);
          if (v > hp) { hp = v; first = e; }
        }
        if (!first) break;
        const mult = this.ultMult(sk);
        const hit = new Set();
        const pts = [[first.x, first.y - 260]];
        let cur = first;
        for (let i = 0; i <= b.chains && cur; i++) {
          hit.add(cur.id);
          pts.push([cur.x, cur.y]);
          this.damageEnemy(cur, this.rollSkill(sk, 1, mult) * (cur.big ? b.bossMult : 1), 'lightning', { ultProc: true });
          let next = null, bd = b.chainRange * b.chainRange;
          const from = cur;
          this.grid.query(from.x, from.y, b.chainRange, (e) => {
            if (hit.has(e.id) || e.flee || e.dead) return;
            const dd = (e.x - from.x) ** 2 + (e.y - from.y) ** 2;
            if (dd < bd) { bd = dd; next = e; }
          });
          cur = next;
        }
        this.addFx({ kind: 'bolt', pts, dur: 0.3, color: sk.color, w: 4 });
        this.addFx({ kind: 'strike', x: first.x, y: first.y, dur: 0.3, color: sk.color });
        break;
      }
      case 'ult_weapon': {
        p.slowT = 0; // không bị làm chậm
        // Hút quái (trừ boss / trùm nhỏ) vào giữa lốc.
        this.grid.query(p.x, p.y, b.radius + 120, (e) => {
          if (e.dead || e.big || e.flee) return;
          const dx = p.x - e.x, dy = p.y - e.y, d = Math.hypot(dx, dy);
          if (d > b.radius + 100 || d < p.r + e.r + 8) return;
          e.x += (dx / d) * b.pull * dt;
          e.y += (dy / d) * b.pull * dt;
        });
        a.next -= dt;
        if (a.next > 0) break;
        a.next += b.interval;
        const mult = this.ultMult(sk);
        this.areaDamage(p.x, p.y, b.radius, () => this.rollSkill(sk, 1, mult), 'physical');
        a.spin = (a.spin || 0) + 1.3;
        this.addFx({ kind: 'slash', x: p.x, y: p.y, a: a.spin, half: 1.4, r: b.radius, dur: 0.22, color: sk.color });
        break;
      }
      case 'ult_pack': {
        a.howlT -= dt;
        if (a.howlT > 0) break;
        a.howlT += b.howlEvery;
        this.buffs = this.buffs.filter((x) => x.id !== 'ult_howl');
        this.buffs.push({ id: 'ult_howl', dmgPct: b.howlDmgPct, t: b.howlEvery, dur: b.howlEvery, color: sk.color });
        for (const m of this.minions) if (!m.dead) m.hp = Math.min(m.maxHp, m.hp + m.maxHp * b.howlHeal);
        for (const id of ['summon_wolf', 'alpha_wolf']) if (this.ch.skills[id]) this.castSummon(this.data.skills[id], this.lvl(id));
        const w = this.minions.find((m) => m.ult) || p;
        this.addFx({ kind: 'nova', x: w.x, y: w.y, dur: 0.5, r: 160, color: sk.color });
        break;
      }
      case 'ult_beast': {
        const m = a.bear;
        if (!m || m.dead) break;
        a.slamT -= dt;
        if (a.slamT > 0) break;
        a.slamT += b.slamEvery;
        const mult = this.ultMult(sk);
        const list = [];
        this.grid.query(m.x, m.y, b.slamRadius + 45, (e) => { if (!e.dead && !e.flee && Math.hypot(e.x - m.x, e.y - m.y) < b.slamRadius + e.r) list.push(e); });
        for (const e of list) {
          this.damageEnemy(e, this.rollSkill(sk, 1, mult), 'physical', { critBonus: this.stats.summonCrit || 0 });
          if (!e.dead) e.stunT = Math.max(e.stunT || 0, b.stun * (e.big ? 0.4 : 1));
        }
        this.addFx({ kind: 'nova', x: m.x, y: m.y, dur: 0.5, r: b.slamRadius, color: sk.color });
        this.emit({ type: 'shake', amount: 3 });
        break;
      }
      case 'ult_swarm': {
        const ph = a.pet || p;
        a.x = ph.x; a.y = ph.y - 30;
        a.next -= dt;
        if (a.next > 0) break;
        a.next += b.interval;
        const list = [];
        this.grid.query(p.x, p.y, b.range, (e) => { if (!e.dead && !e.flee && !e.burrowed && Math.hypot(e.x - p.x, e.y - p.y) < b.range) list.push(e); });
        const mult = this.ultMult(sk);
        for (let i = 0; i < b.targets && list.length; i++) {
          const e = list.splice(Math.floor(this.rng.next() * list.length), 1)[0];
          this.areaDamage(e.x, e.y, b.radius, () => this.rollSkill(sk, 1, mult), 'fire', { critBonus: this.stats.summonCrit || 0 });
          this.addFx({ kind: 'bolt', pts: [[a.x, a.y], [e.x, e.y]], dur: 0.25, color: sk.color, w: 3 });
          this.addFx({ kind: 'burst', x: e.x, y: e.y, dur: 0.3, r: b.radius, color: sk.color });
        }
        break;
      }
    }
  },

  ultEnd(sk, a) {
    const b = sk.burst;
    const p = this.player;
    if (sk.id === 'ult_cold') {
      const mult = this.ultMult(sk);
      for (const e of a.list) {
        if (e.dead) continue;
        this.damageEnemy(e, this.rollSkill(sk, 1, mult), 'cold', { quiet: !e.big && !e.elite });
        if (!this.headless) this.addFx({ kind: 'death', x: e.x, y: e.y, dur: 0.3, r: e.r, color: '#dff6ff' });
      }
      this.emit({ type: 'shake', amount: 4 });
    } else if (sk.id === 'ult_blood') {
      p.hp = Math.min(this.stats.maxHp, p.hp + this.stats.maxHp * b.healEnd);
      this.addText(p.x, p.y - 40, `+${Math.round(this.stats.maxHp * b.healEnd)}`, '#7dff9a', 16);
    } else if (sk.id === 'ult_swarm') {
      // Phượng hoàng biến mất: gọi lại mọi thú đã chết và hồi đầy máu.
      for (const [id, l] of Object.entries(this.ch.skills)) {
        const s = this.data.skills[id];
        if (l > 0 && s?.kind === 'summon') this.castSummon(s, this.lvl(id));
      }
      for (const m of this.minions) if (!m.dead) m.hp = m.maxHp;
      this.addFx({ kind: 'nova', x: p.x, y: p.y, dur: 0.6, r: 150, color: sk.color });
    }
  },

  // ---------- Các móc vào trận đấu ----------
  // Nhân sát thương nhận vào (Chiến Thần Nộ Hống).
  ultDmgTakenMult() {
    if (this.stats.ultimate !== 'ult_shout') return 1;
    const sk = this.data.skills.ult_shout;
    return sk.passive.dmgTaken * (this.ultActive?.id === 'ult_shout' ? sk.burst.dmgTaken : 1);
  },

  // Phản sát thương cận chiến khi Chiến Thần Nộ Hống đang bộc phát.
  ultOnContact(e, amount) {
    if (this.ultActive?.id !== 'ult_shout' || !e || e.dead) return;
    this.damageEnemy(e, amount * this.data.skills.ult_shout.burst.reflect, 'physical', { noCrit: true, quiet: true });
  },

  // Hút máu thêm khi Huyết Thần Thức Tỉnh đang bộc phát.
  ultLeech() {
    return this.ultActive?.id === 'ult_blood' ? this.data.skills.ult_blood.burst.leech : 0;
  },

  // Nhân sát thương lên quái (Kỷ Băng Hà: quái bị chậm / đóng băng nhận thêm).
  ultDmgMult(e) {
    if (this.stats.ultimate === 'ult_cold' && (e.frozenT > 0 || e.slowT > 0)) return 1 + this.data.skills.ult_cold.passive.slowedDmgTaken;
    return 1;
  },

  // Sau mỗi đòn: tia sét phụ của Thần Lôi Phán Xử.
  ultAfterHit(e, dmg, element, opts) {
    if (this.stats.ultimate !== 'ult_lightning' || element !== 'lightning' || opts.ultProc || this.ultProcIcd > 0 || dmg <= 0) return;
    const pv = this.data.skills.ult_lightning.passive;
    if (this.rng.next() >= pv.procChance) return;
    this.ultProcIcd = pv.procIcd;
    const t = e.dead ? this.nearestEnemy(200, e) : e;
    if (!t) return;
    this.damageEnemy(t, dmg * pv.procMult, 'lightning', { ultProc: true, noCrit: true });
    this.addFx({ kind: 'strike', x: t.x, y: t.y, dur: 0.25, color: '#ffe14d' });
  },

  // Quái chết khi Huyết Thần Thức Tỉnh đang bộc phát: nổ như Huyết Bạo.
  ultOnKill(e) {
    if (this.ultActive?.id !== 'ult_blood') return;
    const b = this.data.skills.ult_blood.burst;
    this.pending.push({ kind: 'inferno', t: 0.05, dur: 0.05, x: e.x, y: e.y, r: b.burstRadius, dmg: e.maxHp * b.burstHpPct, src: e.id, element: 'physical' });
  },

  // Thường trực của Sói Tổ / Gấu Thần: +% máu thú theo loại.
  ultMinionHpMult(sk) {
    const u = this.stats.ultimate;
    if (u === 'ult_pack' && (sk.id === 'summon_wolf' || sk.id === 'alpha_wolf')) return 1 + this.data.skills.ult_pack.passive.wolfPct;
    if (u === 'ult_beast' && sk.id === 'summon_bear') return 1 + this.data.skills.ult_beast.passive.bearPct;
    return 1;
  },

  ultMinionDmgPct(sk) {
    if (this.stats.ultimate === 'ult_pack' && (sk.id === 'summon_wolf' || sk.id === 'alpha_wolf')) return this.data.skills.ult_pack.passive.wolfPct;
    return 0;
  },

  ultMinionArmorMult(sk) {
    if (this.stats.ultimate === 'ult_beast' && sk.id === 'summon_bear') return 1 + this.data.skills.ult_beast.passive.bearPct;
    return 1;
  },
};

// Boss riêng của từng chương (Vua Xương Bất Tử, Cổ Thụ Tro Tàn, Thuỷ Quái Vực Sâu).
// Mỗi boss là số liệu trong monsters.json → def.kit: order (thứ tự chiêu), moves (chiêu), phases (giai đoạn theo máu).
// Các hàm ở đây được gắn vào Game.prototype (xem cuối game.js).
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const ChapterMixin = {
  initKitBoss(def) {
    return { state: 'chase', atkT: def.attackInterval, i: 0, t: 0, phase: 0, atkMult: 1, mods: {}, per: [] };
  },

  // Chiêu hiện tại = chiêu gốc + chỉnh sửa của các giai đoạn đã qua.
  kitMove(e, id) {
    return { ...e.def.kit.moves[id], ...(e.b.mods[id] || {}) };
  },

  updateKitBoss(e, dt, ux, uy, d, spd) {
    const def = e.def, K = def.kit, b = e.b, p = this.player;
    const enr = this.enraged ? def.enrageDmgMult : 1;
    // Giai đoạn theo máu: tăng tốc, chỉnh chiêu, thêm chiêu phụ chạy định kỳ.
    while (b.phase < (K.phases || []).length && e.hp < e.maxHp * K.phases[b.phase].hpPct) {
      const ph = K.phases[b.phase++];
      if (ph.speedMult) e.speed *= ph.speedMult;
      if (ph.atkMult) b.atkMult *= ph.atkMult;
      for (const [id, over] of Object.entries(ph.mod || {})) b.mods[id] = { ...(b.mods[id] || {}), ...over };
      if (ph.periodic) b.per.push({ t: ph.periodic.interval, every: ph.periodic.interval, move: ph.periodic.move });
      if (ph.banner) this.showBanner(ph.banner, 2.5);
    }
    for (const per of b.per) {
      per.t -= dt;
      if (per.t <= 0) { per.t += per.every; this.kitFire(e, per.move); }
    }
    switch (b.state) {
      case 'chase': {
        b.atkT -= dt;
        if (b.atkT > 0) return [ux * spd, uy * spd];
        // Chọn chiêu kế tiếp; Đập Nền chỉ dùng khi người chơi ở gần, ở xa thì sang chiêu sau.
        let mv = null;
        for (let tries = 0; tries < K.order.length; tries++) {
          const id = K.order[b.i++ % K.order.length];
          const cand = this.kitMove(e, id);
          if (cand.type === 'slam' && d > cand.radius + 180) continue;
          mv = cand;
          break;
        }
        if (!mv) { b.atkT = 0.5; return [ux * spd, uy * spd]; }
        if (mv.type === 'charge') {
          b.state = 'ctele'; b.t = b.teleDur = mv.telegraph; b.mv = mv;
          b.sx = e.x; b.sy = e.y; b.tx = p.x; b.ty = p.y;
          return [0, 0];
        }
        this.kitFire(e, mv);
        b.state = 'cast';
        b.t = (mv.cast || 0) + (mv.type === 'wave' ? mv.telegraph + 0.3 : 0) + (mv.waves > 1 ? (mv.waves - 1) * (mv.waveGap || 0.5) : 0) + (mv.volleys > 1 ? (mv.volleys - 1) * (mv.volleyGap || 0.3) : 0) + (mv.type === 'slam' ? (mv.delay || 0) * 0.5 : 0);
        b.moveName = mv.name;
        return [0, 0];
      }
      case 'cast':
        b.t -= dt;
        if (b.t <= 0) { b.state = 'chase'; b.atkT = def.attackInterval * b.atkMult; }
        return [0, 0];
      case 'ctele': {
        b.t -= dt;
        if (b.t <= 0) {
          b.state = 'dash';
          const dx = b.tx - e.x, dy = b.ty - e.y, len = Math.hypot(dx, dy) || 1;
          b.dist = len + 120; // lao quá người chơi một đoạn
          b.dx = dx / len; b.dy = dy / len; b.hitDone = false;
        }
        return [0, 0];
      }
      case 'dash': {
        const mv = b.mv;
        b.dist -= mv.speed * dt;
        if (!b.hitDone && Math.hypot(p.x - e.x, p.y - e.y) < e.r + p.r + 6) {
          b.hitDone = true;
          this.hurtPlayer(mv.damage * e.dmgMult * enr, 'physical', `${e.name} (${mv.name})`, { boss: true });
        }
        if (b.dist <= 0) {
          b.state = 'cast'; b.t = mv.recover || 0.5;
          this.emit({ type: 'shake', amount: 6 });
          this.addFx({ kind: 'burst', x: e.x, y: e.y, dur: 0.4, r: 90, color: '#c23b3b' });
        }
        return [b.dx * mv.speed, b.dy * mv.speed];
      }
    }
    return [0, 0];
  },

  // Tung một chiêu (cũng dùng cho chiêu phụ định kỳ). Mọi đòn đều báo trước bằng hàng chờ `pending`.
  kitFire(e, mv) {
    const p = this.player;
    const enr = this.enraged ? e.def.enrageDmgMult : 1;
    const dmg = (mv.damage || 0) * e.dmgMult * enr;
    const name = `${e.name} (${mv.name})`;
    const W = this.W, H = this.H;
    switch (mv.type) {
      case 'ring':
        for (let w = 0; w < (mv.waves || 1); w++) {
          const t = (mv.cast || 0) + w * (mv.waveGap || 0.5);
          this.pending.push({ kind: 'kitshot', mode: 'ring', t, dur: t, x: e.x, y: e.y, r: 120, src: e, mv, a0: this.rng.next() * TAU + (w * (mv.rotateDeg || 0) * Math.PI) / 180, dmg, name, hostile: true });
        }
        break;
      case 'fan':
        for (let v = 0; v < (mv.volleys || 1); v++) {
          const t = (mv.cast || 0) + v * (mv.volleyGap || 0.3);
          this.pending.push({ kind: 'kitshot', mode: 'fan', t, dur: t, x: e.x, y: e.y, r: 0, src: e, mv, dmg, name, hostile: true });
        }
        break;
      case 'rain': {
        const cx = mv.center === 'boss' ? e.x : p.x, cy = mv.center === 'boss' ? e.y : p.y;
        for (let i = 0; i < mv.count; i++) {
          const ox = i === 0 && mv.center !== 'boss' ? 0 : this.rng.range(-mv.spread, mv.spread);
          const oy = i === 0 && mv.center !== 'boss' ? 0 : this.rng.range(-mv.spread, mv.spread);
          const t = mv.delay + i * (mv.stagger || 0);
          this.pending.push(this.kitBlast(e, mv, clamp(cx + ox, 20, W - 20), clamp(cy + oy, 20, H - 20), t, dmg, name));
        }
        break;
      }
      case 'line': {
        const a = Math.atan2(p.y - e.y, p.x - e.x);
        for (let i = 0; i < mv.count; i++) {
          const dist = e.r + (i + 1) * mv.gap;
          this.pending.push(this.kitBlast(e, mv, clamp(e.x + Math.cos(a) * dist, 20, W - 20), clamp(e.y + Math.sin(a) * dist, 20, H - 20), mv.delay + i * (mv.stagger || 0), dmg, name));
        }
        break;
      }
      case 'slam':
        this.pending.push(this.kitBlast(e, mv, e.x, e.y, mv.delay, dmg, name));
        break;
      case 'summon': {
        const cap = this.phase()?.maxAlive ?? 40;
        if (cap - this.aliveNormal < (mv.minRoom || 0)) break;
        mv.monsters.forEach((id, i) => {
          const a = (i / mv.monsters.length) * TAU + this.rng.next();
          const pt = this.pushOutObstacles(clamp(e.x + Math.cos(a) * mv.radius, 20, W - 20), clamp(e.y + Math.sin(a) * mv.radius, 20, H - 20), 14);
          this.spawnEnemy(id, pt.x, pt.y);
        });
        this.addFx({ kind: 'burst', x: e.x, y: e.y, dur: 0.5, r: mv.radius + 20, color: e.color });
        break;
      }
      case 'wave':
        this.pending.push({ kind: 'kitwave', t: mv.telegraph, dur: mv.telegraph, x: e.x, y: e.y, r: e.r + 60, src: e, mv, dmg, name, hostile: true });
        break;
    }
  },

  kitBlast(e, mv, x, y, t, dmg, name) {
    return { kind: 'blast', t, dur: t, x, y, r: mv.radius, dmg, element: mv.element || 'physical', color: mv.color || '#ff5a3c', name, knock: mv.knockback || 0, leave: mv.leave || null, dmgMult: e.dmgMult, hostile: true };
  },

  resolveKitPending(pd) {
    const p = this.player;
    switch (pd.kind) {
      case 'blast': {
        const dx = p.x - pd.x, dy = p.y - pd.y, dist = Math.hypot(dx, dy);
        if (dist < pd.r + p.r && this.hurtPlayer(pd.dmg, pd.element, pd.name, { boss: true }) && pd.knock) {
          const dd = dist || 1;
          const o = this.pushOutObstacles(clamp(p.x + (dx / dd) * pd.knock * 0.4, p.r, this.W - p.r), clamp(p.y + (dy / dd) * pd.knock * 0.4, p.r, this.H - p.r), p.r);
          p.x = o.x; p.y = o.y;
        }
        this.addFx({ kind: 'burst', x: pd.x, y: pd.y, dur: 0.4, r: pd.r, color: pd.color });
        this.emit({ type: 'shake', amount: pd.r >= 150 ? 6 : 2 });
        if (pd.leave) {
          const L = pd.leave;
          this.zones.push({ kind: 'hazard', x: pd.x, y: pd.y, r: pd.r, t: 0, dur: L.duration, tickT: L.tick, tick: L.tick, dps: L.dps * pd.dmgMult, element: pd.element, color: pd.color, name: pd.name, hostile: true });
        }
        break;
      }
      case 'kitshot': {
        const e = pd.src;
        if (!e || e.dead) break;
        const mv = pd.mv;
        const shot = (a) => this.shots.push({ x: e.x, y: e.y, vx: Math.cos(a) * mv.speed, vy: Math.sin(a) * mv.speed, r: mv.radius, dmg: pd.dmg, life: mv.range / mv.speed, name: pd.name, type: mv.element || 'physical', boss: true, look: 'orb', color: mv.color, dead: false });
        if (pd.mode === 'ring') {
          for (let i = 0; i < mv.count; i++) shot(pd.a0 + (i / mv.count) * TAU);
        } else {
          const a0 = Math.atan2(p.y - e.y, p.x - e.x), spread = ((mv.spreadDeg || 0) * Math.PI) / 180;
          for (let i = 0; i < mv.count; i++) shot(a0 + (mv.count > 1 ? (i / (mv.count - 1) - 0.5) * spread : 0));
        }
        break;
      }
      case 'kitwave': {
        const e = pd.src, W = pd.mv;
        if (!e || e.dead) break;
        this.zones.push({ kind: 'mudwave', x: e.x, y: e.y, r0: e.r, r: e.r, maxR: W.maxRadius, t: 0, dur: W.duration, width: W.width, gapA: this.rng.next() * TAU, gapHalf: ((W.gapDeg * Math.PI) / 180) / 2, dmg: pd.dmg, slowPct: W.slowPct, slowDur: W.slowDur, name: pd.name, hit: false, color: W.color, hostile: true });
        this.emit({ type: 'shake', amount: 4 });
        break;
      }
    }
  },
};

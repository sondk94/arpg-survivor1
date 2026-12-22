// Nhân vật vẽ bằng hình khối có chân chạy.
// - Quái thường: vẽ sẵn thành các khung hình (8 khung bước chân × 2 hướng × 4 kiểu màu) để vẽ nhanh khi có 300 quái.
// - Người chơi, trùm nhỏ, boss: vẽ trực tiếp mỗi khung hình (chỉ 1–2 con).
const TAU = Math.PI * 2;
export const WALK_FRAMES = 8;

function limb(ctx, x1, y1, x2, y2, w, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

// Chân có đầu gối: góc đùi theo nhịp bước, cẳng chân gập khi đưa chân về phía sau.
function leg(ctx, hx, hy, len, swing, w, color, foot) {
  const thigh = len * 0.52, shin = len * 0.5;
  const kx = hx + Math.sin(swing) * thigh, ky = hy + Math.cos(swing) * thigh;
  const bend = Math.max(0, -swing) * 0.9 + 0.05;
  const fx = kx + Math.sin(swing - bend) * shin, fy = ky + Math.cos(swing - bend) * shin;
  limb(ctx, hx, hy, kx, ky, w, color);
  limb(ctx, kx, ky, fx, fy, w * 0.9, color);
  if (foot) {
    ctx.fillStyle = foot;
    ctx.beginPath();
    ctx.ellipse(fx + w * 0.35, fy, w * 0.75, w * 0.42, 0, 0, TAU);
    ctx.fill();
  }
}

// ---------- Quái thường (hướng mặt sang phải, tâm = tâm va chạm) ----------
function paintZombie(ctx, r, ph) {
  const a = ph * TAU, s = Math.sin(a), c = Math.cos(a);
  const bob = -Math.abs(c) * 0.06 * r;
  const hipY = 0.28 * r + bob, L = 0.95 * r;
  const skin = '#8fae6a', skinDark = '#6d8a50', cloth = '#55603f', pants = '#3e3a30';
  leg(ctx, -0.05 * r, hipY, L, -s * 0.5, 0.3 * r, '#2f2c24', '#24221c');
  limb(ctx, 0.05 * r, -0.38 * r + bob, 0.9 * r, -0.28 * r + s * 0.06 * r + bob, 0.22 * r, skinDark); // tay sau
  ctx.save();
  ctx.translate(0, bob);
  ctx.rotate(0.18);
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.roundRect(-0.36 * r, -0.62 * r, 0.7 * r, 0.98 * r, 0.18 * r);
  ctx.fill();
  ctx.fillStyle = '#46502f'; // vết rách
  ctx.beginPath();
  ctx.moveTo(-0.36 * r, 0.2 * r); ctx.lineTo(-0.15 * r, 0.36 * r); ctx.lineTo(0.02 * r, 0.18 * r); ctx.lineTo(0.2 * r, 0.36 * r); ctx.lineTo(0.34 * r, 0.22 * r); ctx.lineTo(0.34 * r, 0.36 * r); ctx.lineTo(-0.36 * r, 0.36 * r);
  ctx.fill();
  ctx.restore();
  leg(ctx, 0.05 * r, hipY, L, s * 0.5, 0.3 * r, pants, '#2a2720');
  // đầu
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0.3 * r, -0.86 * r + bob, 0.4 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = skinDark;
  ctx.beginPath(); ctx.arc(0.18 * r, -0.98 * r + bob, 0.12 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#c0392b';
  ctx.beginPath(); ctx.arc(0.5 * r, -0.9 * r + bob, 0.07 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2a1a1a';
  ctx.fillRect(0.42 * r, -0.7 * r + bob, 0.22 * r, 0.06 * r);
  limb(ctx, 0.08 * r, -0.34 * r + bob, 1.0 * r, -0.2 * r - s * 0.06 * r + bob, 0.22 * r, skin); // tay trước
}

function paintSkeleton(ctx, r, ph) {
  const a = ph * TAU, s = Math.sin(a), c = Math.cos(a);
  const bob = -Math.abs(c) * 0.07 * r;
  const bone = '#e6dfc8', shade = '#b9b096';
  const hipY = 0.25 * r + bob, L = 1.0 * r;
  leg(ctx, 0, hipY, L, -s * 0.6, 0.13 * r, shade, shade);
  // tay sau giơ cao cầm xương chuẩn bị ném
  limb(ctx, -0.05 * r, -0.45 * r + bob, -0.45 * r, -0.95 * r + bob + s * 0.05 * r, 0.12 * r, shade);
  ctx.save();
  ctx.translate(-0.45 * r, -1.0 * r + bob);
  ctx.rotate(-0.8);
  ctx.fillStyle = bone;
  ctx.fillRect(-0.32 * r, -0.06 * r, 0.64 * r, 0.12 * r);
  ctx.beginPath(); ctx.arc(-0.32 * r, -0.07 * r, 0.09 * r, 0, TAU); ctx.arc(-0.32 * r, 0.07 * r, 0.09 * r, 0, TAU); ctx.arc(0.32 * r, -0.07 * r, 0.09 * r, 0, TAU); ctx.arc(0.32 * r, 0.07 * r, 0.09 * r, 0, TAU); ctx.fill();
  ctx.restore();
  // xương sống + xương sườn
  limb(ctx, 0, hipY, 0.02 * r, -0.55 * r + bob, 0.1 * r, bone);
  for (let i = 0; i < 3; i++) {
    const y = -0.45 * r + i * 0.18 * r + bob;
    ctx.strokeStyle = bone;
    ctx.lineWidth = 0.08 * r;
    ctx.beginPath(); ctx.ellipse(0.02 * r, y, 0.3 * r, 0.08 * r, 0, 0, Math.PI); ctx.stroke();
  }
  ctx.fillStyle = bone;
  ctx.beginPath(); ctx.ellipse(0, hipY, 0.22 * r, 0.09 * r, 0, 0, TAU); ctx.fill();
  leg(ctx, 0, hipY, L, s * 0.6, 0.13 * r, bone, bone);
  // sọ
  ctx.fillStyle = bone;
  ctx.beginPath(); ctx.arc(0.12 * r, -0.85 * r + bob, 0.34 * r, 0, TAU); ctx.fill();
  ctx.fillRect(0.02 * r, -0.66 * r + bob, 0.32 * r, 0.16 * r);
  ctx.fillStyle = '#1b1714';
  ctx.beginPath(); ctx.arc(0.26 * r, -0.88 * r + bob, 0.09 * r, 0, TAU); ctx.arc(0.04 * r, -0.88 * r + bob, 0.08 * r, 0, TAU); ctx.fill();
  ctx.fillRect(0.08 * r, -0.6 * r + bob, 0.04 * r, 0.08 * r);
  ctx.fillRect(0.18 * r, -0.6 * r + bob, 0.04 * r, 0.08 * r);
  limb(ctx, 0.05 * r, -0.42 * r + bob, 0.55 * r, -0.05 * r - s * 0.1 * r + bob, 0.12 * r, bone); // tay trước
}

function paintBat(ctx, r, ph) {
  const flap = Math.sin(ph * TAU);
  const body = '#6a4a9a', wing = '#8a62c4', mem = '#5a3d85';
  const wy = -flap * 0.9 * r;
  for (const side of [-1, 1]) {
    ctx.fillStyle = side < 0 ? mem : wing;
    ctx.beginPath();
    ctx.moveTo(0, -0.1 * r);
    ctx.lineTo(side * 0.9 * r, wy - 0.4 * r);
    ctx.lineTo(side * 1.7 * r, wy * 0.6 - 0.1 * r);
    ctx.lineTo(side * 1.3 * r, wy * 0.4 + 0.2 * r);
    ctx.lineTo(side * 0.95 * r, wy * 0.3 + 0.05 * r);
    ctx.lineTo(side * 0.6 * r, wy * 0.2 + 0.35 * r);
    ctx.lineTo(0, 0.3 * r);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, 0.05 * r, 0.42 * r, 0.6 * r, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-0.3 * r, -0.4 * r); ctx.lineTo(-0.22 * r, -0.85 * r); ctx.lineTo(-0.05 * r, -0.45 * r); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0.3 * r, -0.4 * r); ctx.lineTo(0.22 * r, -0.85 * r); ctx.lineTo(0.05 * r, -0.45 * r); ctx.fill();
  ctx.fillStyle = '#ff4d4d';
  ctx.beginPath(); ctx.arc(-0.14 * r, -0.2 * r, 0.09 * r, 0, TAU); ctx.arc(0.14 * r, -0.2 * r, 0.09 * r, 0, TAU); ctx.fill();
  // chân quặp
  limb(ctx, -0.12 * r, 0.6 * r, -0.16 * r, 0.85 * r, 0.08 * r, '#3e2a5e');
  limb(ctx, 0.12 * r, 0.6 * r, 0.16 * r, 0.85 * r, 0.08 * r, '#3e2a5e');
}

// ---------- Quái mới của chương 2–4 ----------
// Oan Hồn (bay): áo choàng ma trôi, đuôi uốn lượn.
function paintWraith(ctx, r, ph) {
  const w = Math.sin(ph * TAU);
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = '#7fb4e6';
  ctx.beginPath();
  ctx.moveTo(0.1 * r, -0.2 * r);
  ctx.bezierCurveTo(0.7 * r, -0.1 * r, 0.5 * r, 0.6 * r, -0.3 * r, 0.7 * r + w * 0.1 * r);
  ctx.bezierCurveTo(-0.9 * r, 0.7 * r + w * 0.2 * r, -1.3 * r, 0.5 * r + w * 0.25 * r, -1.5 * r, 0.9 * r - w * 0.2 * r);
  ctx.bezierCurveTo(-1.0 * r, 0.1 * r, -0.7 * r, -0.4 * r, -0.2 * r, -0.5 * r);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#bfe3ff';
  ctx.beginPath(); ctx.arc(0.25 * r, -0.55 * r, 0.42 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#12304a';
  ctx.beginPath(); ctx.ellipse(0.36 * r, -0.58 * r, 0.09 * r, 0.14 * r, 0, 0, TAU); ctx.ellipse(0.12 * r, -0.58 * r, 0.08 * r, 0.13 * r, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(0.26 * r, -0.3 * r, 0.1 * r, 0.07 * r, 0, 0, TAU); ctx.fill();
  limb(ctx, 0.35 * r, -0.05 * r, 0.95 * r, -0.15 * r + w * 0.08 * r, 0.1 * r, '#9fd0ff');
  ctx.restore();
}

// Xương Chiến Binh: bộ xương to, giáp ngực và chùy gai.
function paintBrute(ctx, r, ph) {
  paintSkeleton(ctx, r, ph);
  const s = Math.sin(ph * TAU);
  ctx.fillStyle = '#5a5f66';
  ctx.beginPath(); ctx.roundRect(-0.3 * r, -0.55 * r, 0.62 * r, 0.6 * r, 0.1 * r); ctx.fill();
  ctx.fillStyle = '#8a9099';
  ctx.beginPath(); ctx.arc(0.28 * r, -0.6 * r, 0.2 * r, Math.PI, TAU); ctx.fill(); // giáp vai
  const cx = 0.65 * r, cy = -0.1 * r - s * 0.1 * r;
  limb(ctx, cx, cy, cx + 0.55 * r, cy - 0.75 * r, 0.14 * r, '#6b4a2a');
  ctx.fillStyle = '#7d7d86';
  ctx.beginPath(); ctx.arc(cx + 0.6 * r, cy - 0.85 * r, 0.3 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#c9c9d2';
  for (let i = 0; i < 5; i++) { const a = (i / 5) * TAU; ctx.beginPath(); ctx.arc(cx + 0.6 * r + Math.cos(a) * 0.3 * r, cy - 0.85 * r + Math.sin(a) * 0.3 * r, 0.07 * r, 0, TAU); ctx.fill(); }
}

// Sói Than Hồng: thân thấp, lông cháy đỏ cam, đuôi lửa.
function paintEmberWolf(ctx, r, ph) {
  const a = ph * TAU, s = Math.sin(a);
  const fur = '#c9531f', dark = '#7a2e12';
  for (const [x, off] of [[-0.55, 0.5], [-0.25, 0], [0.3, 0.5], [0.6, 0]]) {
    const sw = Math.sin(a + off * TAU) * 0.6;
    limb(ctx, x * r, 0.25 * r, x * r + sw * 0.3 * r, 0.85 * r, 0.16 * r, dark);
  }
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(0, 0.1 * r, 0.95 * r, 0.5 * r, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.ellipse(-0.1 * r, -0.05 * r, 0.55 * r, 0.22 * r, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(0.95 * r, -0.1 * r, 0.42 * r, 0.3 * r, 0.2, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0.85 * r, -0.3 * r); ctx.lineTo(0.95 * r, -0.62 * r); ctx.lineTo(1.1 * r, -0.28 * r); ctx.fill();
  ctx.fillStyle = '#ffe9a0';
  ctx.beginPath(); ctx.arc(1.08 * r, -0.17 * r, 0.07 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff8a2a';
  ctx.beginPath(); ctx.moveTo(-0.9 * r, 0); ctx.quadraticCurveTo(-1.5 * r, -0.4 * r + s * 0.2 * r, -1.35 * r, -0.9 * r); ctx.quadraticCurveTo(-1.0 * r, -0.4 * r, -0.9 * r, 0.2 * r); ctx.fill();
}

// Tiểu Quỷ Tro: quỷ nhỏ có sừng, cầm cầu lửa.
function paintAshImp(ctx, r, ph) {
  const a = ph * TAU, s = Math.sin(a), bob = -Math.abs(Math.cos(a)) * 0.06 * r;
  leg(ctx, -0.1 * r, 0.3 * r + bob, 0.7 * r, -s * 0.5, 0.16 * r, '#4a2418', '#2a140c');
  leg(ctx, 0.1 * r, 0.3 * r + bob, 0.7 * r, s * 0.5, 0.16 * r, '#5a2c1c', '#2a140c');
  ctx.fillStyle = '#8a3a22';
  ctx.beginPath(); ctx.ellipse(0, -0.1 * r + bob, 0.45 * r, 0.6 * r, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#a84a2a';
  ctx.beginPath(); ctx.arc(0.15 * r, -0.85 * r + bob, 0.4 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2a1410';
  ctx.beginPath(); ctx.moveTo(-0.05 * r, -1.1 * r + bob); ctx.lineTo(-0.15 * r, -1.55 * r + bob); ctx.lineTo(0.12 * r, -1.15 * r + bob); ctx.fill();
  ctx.beginPath(); ctx.moveTo(0.3 * r, -1.1 * r + bob); ctx.lineTo(0.45 * r, -1.5 * r + bob); ctx.lineTo(0.5 * r, -1.05 * r + bob); ctx.fill();
  ctx.fillStyle = '#ffd25a';
  ctx.beginPath(); ctx.arc(0.3 * r, -0.88 * r + bob, 0.07 * r, 0, TAU); ctx.arc(0.08 * r, -0.88 * r + bob, 0.06 * r, 0, TAU); ctx.fill();
  limb(ctx, 0.2 * r, -0.3 * r + bob, 0.85 * r, -0.55 * r + bob + s * 0.05 * r, 0.12 * r, '#8a3a22');
  ctx.fillStyle = 'rgba(255,130,40,0.4)';
  ctx.beginPath(); ctx.arc(0.95 * r, -0.6 * r + bob, 0.34 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ffb347';
  ctx.beginPath(); ctx.arc(0.95 * r, -0.6 * r + bob, 0.18 * r, 0, TAU); ctx.fill();
}

// Cóc Đầm Lầy: thân tròn xanh rêu, mắt lồi, đốm độc.
function paintToad(ctx, r, ph) {
  const a = ph * TAU, s = Math.sin(a), sq = 1 + Math.abs(s) * 0.06;
  ctx.fillStyle = '#3d5f26';
  limb(ctx, -0.6 * r, 0.35 * r, -0.95 * r, 0.8 * r, 0.3 * r, '#3d5f26');
  limb(ctx, 0.5 * r, 0.4 * r, 0.9 * r, 0.8 * r, 0.22 * r, '#3d5f26');
  ctx.fillStyle = '#6f9a3c';
  ctx.beginPath(); ctx.ellipse(0, 0.05 * r, 1.0 * r, 0.7 * r * sq, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#b8d46a';
  ctx.beginPath(); ctx.ellipse(0.1 * r, 0.3 * r, 0.7 * r, 0.3 * r, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#4a7226';
  for (const [x, y] of [[-0.5, -0.2], [-0.15, -0.4], [0.25, -0.25], [-0.3, 0.1]]) { ctx.beginPath(); ctx.arc(x * r, y * r, 0.1 * r, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#e8f0a0';
  ctx.beginPath(); ctx.arc(0.5 * r, -0.55 * r, 0.22 * r, 0, TAU); ctx.arc(0.1 * r, -0.6 * r, 0.2 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#16200c';
  ctx.beginPath(); ctx.arc(0.57 * r, -0.55 * r, 0.1 * r, 0, TAU); ctx.arc(0.17 * r, -0.6 * r, 0.09 * r, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#16200c'; ctx.lineWidth = 0.06 * r;
  ctx.beginPath(); ctx.moveTo(0.2 * r, 0.05 * r); ctx.quadraticCurveTo(0.7 * r, 0.25 * r, 0.95 * r, 0.0); ctx.stroke();
}

// Phù Thuỷ Đầm Lầy: áo choàng tím, mũ nhọn, gậy cầu độc.
function paintMireWitch(ctx, r, ph) {
  const a = ph * TAU, s = Math.sin(a), bob = -Math.abs(Math.cos(a)) * 0.04 * r;
  ctx.fillStyle = '#4a3466';
  ctx.beginPath();
  ctx.moveTo(-0.5 * r, 0.75 * r + bob + s * 0.04 * r); ctx.lineTo(-0.3 * r, -0.5 * r + bob); ctx.lineTo(0.35 * r, -0.5 * r + bob); ctx.lineTo(0.55 * r, 0.75 * r + bob - s * 0.04 * r);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#6a4a8a';
  ctx.beginPath(); ctx.moveTo(-0.1 * r, -0.4 * r + bob); ctx.lineTo(0.1 * r, 0.7 * r + bob); ctx.lineTo(0.3 * r, -0.4 * r + bob); ctx.fill();
  ctx.fillStyle = '#9fb873';
  ctx.beginPath(); ctx.arc(0.1 * r, -0.72 * r + bob, 0.3 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2a1f3d';
  ctx.beginPath(); ctx.ellipse(0.05 * r, -0.92 * r + bob, 0.55 * r, 0.1 * r, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-0.22 * r, -0.95 * r + bob); ctx.lineTo(0.15 * r, -1.7 * r + bob); ctx.lineTo(0.32 * r, -0.95 * r + bob); ctx.fill();
  ctx.fillStyle = '#9dff6a';
  ctx.beginPath(); ctx.arc(0.22 * r, -0.74 * r + bob, 0.06 * r, 0, TAU); ctx.arc(0.0 * r, -0.74 * r + bob, 0.05 * r, 0, TAU); ctx.fill();
  limb(ctx, 0.9 * r, 0.7 * r, 0.95 * r, -0.7 * r, 0.09 * r, '#6b4a2a');
  limb(ctx, 0.3 * r, -0.2 * r + bob, 0.9 * r, -0.2 * r + bob, 0.11 * r, '#4a3466');
  ctx.fillStyle = 'rgba(127,224,90,0.4)';
  ctx.beginPath(); ctx.arc(0.95 * r, -0.8 * r, 0.3 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#7fe05a';
  ctx.beginPath(); ctx.arc(0.95 * r, -0.8 * r, 0.15 * r, 0, TAU); ctx.fill();
}

const PAINTERS = { zombie: paintZombie, bone_thrower: paintSkeleton, bat: paintBat, wraith: paintWraith, bone_brute: paintBrute, ember_wolf: paintEmberWolf, ash_imp: paintAshImp, swamp_toad: paintToad, mire_witch: paintMireWitch };
// Khung bao của từng loại (theo bán kính r, tâm = tâm va chạm): [trái, trên, phải, dưới]
const BOUNDS = {
  zombie: [-1.25, -1.45, 1.35, 1.35], bone_thrower: [-1.05, -1.5, 1.05, 1.4], bat: [-1.85, -1.3, 1.85, 1.1],
  wraith: [-1.6, -1.15, 1.2, 1.1], bone_brute: [-1.05, -1.5, 1.75, 1.4], ember_wolf: [-1.6, -1.0, 1.6, 1.0],
  ash_imp: [-1.0, -1.6, 1.4, 1.1], swamp_toad: [-1.3, -1.0, 1.3, 1.0], mire_witch: [-1.0, -1.8, 1.4, 1.0],
};
const TINTS = { normal: null, hit: 'rgba(255,255,255,0.75)', frozen: 'rgba(190,235,255,0.7)', slow: 'rgba(120,200,255,0.35)' };

// Bộ sprite vẽ sẵn đúng kích thước điểm ảnh trên màn hình (pxPerUnit = tỉ lệ phóng × devicePixelRatio),
// để lúc vẽ chỉ còn sao chép 1:1, không phải co giãn ảnh.
// sprites.get(type, tint, frame, flip) → { img, x0, y0, w, h } (x0..h theo px thế giới, tính từ tâm).
export function buildSprites(monsters, pxPerUnit) {
  const cache = {};
  for (const [type, paint] of Object.entries(PAINTERS)) {
    const r = monsters[type].radius;
    const [bl, bt, br, bb] = BOUNDS[type];
    const pw = Math.ceil((br - bl) * r * pxPerUnit), phh = Math.ceil((bb - bt) * r * pxPerUnit);
    const ox = -bl * r * pxPerUnit, oy = -bt * r * pxPerUnit;
    const set = {};
    for (const tint of Object.keys(TINTS)) {
      set[tint] = [[], []];
      for (let f = 0; f < WALK_FRAMES; f++) {
        for (const flip of [0, 1]) {
          const cv = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(pw, phh) : Object.assign(document.createElement('canvas'), { width: pw, height: phh });
          const ctx = cv.getContext('2d');
          ctx.translate(flip ? pw - ox : ox, oy);
          ctx.scale(pxPerUnit * (flip ? -1 : 1), pxPerUnit);
          paint(ctx, r, f / WALK_FRAMES);
          if (TINTS[tint]) {
            ctx.setTransform(1, 0, 0, 1, 0, 0);
            ctx.globalCompositeOperation = 'source-atop';
            ctx.fillStyle = TINTS[tint];
            ctx.fillRect(0, 0, pw, phh);
          }
          set[tint][flip].push(cv);
        }
      }
    }
    const w = pw / pxPerUnit, h = phh / pxPerUnit;
    cache[type] = { r, set, w, h, x0: bl * r, y0: bt * r, x0f: -(w + bl * r) };
  }
  return {
    pxPerUnit,
    get(type, tint, frame, flip) {
      const c = cache[type];
      return { img: c.set[tint][flip ? 1 : 0][frame % WALK_FRAMES], x0: flip ? c.x0f : c.x0, y0: c.y0, w: c.w, h: c.h, r: c.r };
    },
  };
}

// ---------- Người chơi: pháp sư áo choàng, mũ nhọn, gậy phép ----------
// Vũ khí trên tay, vẽ dọc trục +x tính từ chỗ cầm (gốc toạ độ). glow: màu độ hiếm (đồ xanh trở lên).
export function drawWeapon(ctx, family, r, glow, fx = null) {
  ctx.save();
  if (glow) { ctx.shadowColor = glow; ctx.shadowBlur = 0.5 * r; }
  const wood = '#6b4a2a', steel = '#d9dde3', gold = '#b08a3a';
  if (family === 'wand') {
    limb(ctx, -0.3 * r, 0, 0.75 * r, 0, 0.07 * r, wood);
    ctx.fillStyle = glow || '#9fd3ff';
    ctx.beginPath(); ctx.arc(0.82 * r, 0, 0.1 * r, 0, TAU); ctx.fill();
  } else if (family === 'staff') {
    limb(ctx, -0.95 * r, 0, 0.85 * r, 0, 0.1 * r, '#7a5230');
    ctx.fillStyle = glow ? `${glow}59` : 'rgba(255,170,60,0.35)';
    ctx.beginPath(); ctx.arc(0.95 * r, 0, 0.3 * r, 0, TAU); ctx.fill();
    ctx.fillStyle = glow || '#ffb347';
    ctx.beginPath(); ctx.arc(0.95 * r, 0, 0.15 * r, 0, TAU); ctx.fill();
  } else if (family === 'totem') {
    limb(ctx, -0.95 * r, 0, 0.85 * r, 0, 0.1 * r, wood);
    ctx.fillStyle = glow ? `${glow}59` : 'rgba(95,191,106,0.35)';
    ctx.beginPath(); ctx.arc(0.95 * r, 0, 0.3 * r, 0, TAU); ctx.fill();
    ctx.fillStyle = '#efe6cf';
    ctx.beginPath(); ctx.ellipse(0.95 * r, 0, 0.13 * r, 0.16 * r, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a2a2a';
    ctx.beginPath(); ctx.arc(0.97 * r, -0.05 * r, 0.035 * r, 0, TAU); ctx.fill();
    ctx.fillStyle = glow || '#c0503a';
    ctx.beginPath(); ctx.ellipse(0.7 * r, 0.12 * r, 0.16 * r, 0.05 * r, 0.3, 0, TAU); ctx.fill();
  } else if (family === 'sword') {
    ctx.fillStyle = steel;
    ctx.beginPath(); ctx.moveTo(0.12 * r, -0.07 * r); ctx.lineTo(0.95 * r, -0.05 * r); ctx.lineTo(1.08 * r, 0); ctx.lineTo(0.95 * r, 0.05 * r); ctx.lineTo(0.12 * r, 0.07 * r); ctx.closePath(); ctx.fill();
    ctx.fillStyle = gold; ctx.fillRect(0.06 * r, -0.18 * r, 0.08 * r, 0.36 * r);
    ctx.fillStyle = '#5a3d22'; ctx.fillRect(-0.18 * r, -0.05 * r, 0.24 * r, 0.1 * r);
  } else if (family === 'axe') {
    limb(ctx, -0.25 * r, 0, 1.2 * r, 0, 0.08 * r, wood);
    ctx.fillStyle = steel;
    ctx.beginPath();
    ctx.moveTo(0.95 * r, -0.05 * r); ctx.quadraticCurveTo(1.05 * r, -0.4 * r, 1.3 * r, -0.38 * r);
    ctx.quadraticCurveTo(1.2 * r, 0, 1.3 * r, 0.38 * r); ctx.quadraticCurveTo(1.05 * r, 0.4 * r, 0.95 * r, 0.05 * r);
    ctx.closePath(); ctx.fill();
  } else {
    // greatsword (kiếm lớn mặc định của Chiến Binh)
    ctx.fillStyle = steel;
    ctx.beginPath(); ctx.moveTo(0.15 * r, -0.1 * r); ctx.lineTo(1.45 * r, -0.07 * r); ctx.lineTo(1.6 * r, 0); ctx.lineTo(1.45 * r, 0.07 * r); ctx.lineTo(0.15 * r, 0.1 * r); ctx.closePath(); ctx.fill();
    ctx.fillStyle = gold; ctx.fillRect(0.08 * r, -0.25 * r, 0.1 * r, 0.5 * r);
    ctx.fillStyle = '#5a3d22'; ctx.fillRect(-0.25 * r, -0.06 * r, 0.33 * r, 0.12 * r);
  }
  if (fx) drawMythicWeaponFx(ctx, fx, family, r);
  ctx.restore();
}

// Cầm vũ khí dựng đứng (Pháp sư, Triệu hồi sư): xoay trục +x lên trên.
function heldUpright(ctx, look, sx, sy, r) {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(-Math.PI / 2 + 0.05);
  drawWeapon(ctx, look.weapon, r, look.weaponGlow, look.mythic);
  ctx.restore();
}

export function drawMage(ctx, x, y, r, face, phase, moving, opts = {}) {
  const a = phase * TAU, s = moving ? Math.sin(a) : 0, c = Math.cos(a);
  const bob = moving ? -Math.abs(c) * 0.08 * r : 0;
  ctx.save();
  ctx.translate(x, y);
  if (face < 0) ctx.scale(-1, 1);
  const look = opts.look || {};
  const robe = opts.hurt ? '#c0506a' : look.body?.[0] || '#5b4bc4', robeDark = opts.hurt ? '#93394f' : look.body?.[1] || '#3f328f';
  const hipY = 0.35 * r + bob, L = 0.85 * r;
  // chân (lộ ra dưới áo choàng)
  leg(ctx, -0.08 * r, hipY, L, -s * 0.55, 0.24 * r, '#2b2233', '#3a2a1e');
  leg(ctx, 0.08 * r, hipY, L, s * 0.55, 0.24 * r, '#3a2f4a', '#4a3424');
  // áo choàng
  ctx.fillStyle = robe;
  ctx.beginPath();
  ctx.moveTo(-0.32 * r, -0.55 * r + bob);
  ctx.lineTo(0.32 * r, -0.55 * r + bob);
  ctx.lineTo(0.5 * r, 0.62 * r + bob);
  ctx.quadraticCurveTo(0, 0.75 * r + bob + s * 0.05 * r, -0.55 * r, 0.62 * r + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = robeDark;
  ctx.fillRect(-0.05 * r, -0.5 * r + bob, 0.1 * r, 1.15 * r);
  ctx.fillStyle = '#d9b35c'; // thắt lưng
  ctx.fillRect(-0.4 * r, 0.05 * r + bob, 0.82 * r, 0.1 * r);
  // mặt
  ctx.fillStyle = '#f0c9a0';
  ctx.beginPath(); ctx.arc(0.08 * r, -0.78 * r + bob, 0.3 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e8e4f0'; // râu
  ctx.beginPath(); ctx.moveTo(-0.08 * r, -0.66 * r + bob); ctx.lineTo(0.36 * r, -0.66 * r + bob); ctx.lineTo(0.16 * r, -0.28 * r + bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2a2a3a';
  ctx.beginPath(); ctx.arc(0.22 * r, -0.82 * r + bob, 0.05 * r, 0, TAU); ctx.fill();
  // mũ nhọn
  ctx.fillStyle = robeDark;
  ctx.beginPath(); ctx.ellipse(0.05 * r, -0.98 * r + bob, 0.55 * r, 0.12 * r, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = robe;
  ctx.beginPath();
  ctx.moveTo(-0.3 * r, -1.0 * r + bob);
  ctx.lineTo(0.38 * r, -1.0 * r + bob);
  ctx.quadraticCurveTo(0.1 * r, -1.5 * r + bob, -0.35 * r - s * 0.08 * r, -1.75 * r + bob);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd86b';
  ctx.beginPath(); ctx.arc(0.05 * r, -1.25 * r + bob, 0.07 * r, 0, TAU); ctx.fill();
  // gậy phép + tay
  const sx = 0.62 * r, sy = -0.1 * r + bob - s * 0.05 * r;
  heldUpright(ctx, { weapon: look.weapon || 'staff', weaponGlow: look.weaponGlow }, sx, sy, r);
  limb(ctx, 0.1 * r, -0.4 * r + bob, sx, sy, 0.18 * r, robe);
  ctx.fillStyle = '#f0c9a0';
  ctx.beginPath(); ctx.arc(sx, sy, 0.1 * r, 0, TAU); ctx.fill();
  ctx.restore();
}

// ---------- Trùm nhỏ: Kẻ Đào Mộ, to lớn, mũ rộng vành, vác xẻng ----------
export function drawGravedigger(ctx, e, face, phase, tint) {
  const r = e.r, a = phase * TAU, s = Math.sin(a), c = Math.cos(a);
  const bob = -Math.abs(c) * 0.05 * r;
  ctx.save();
  ctx.translate(e.x, e.y);
  if (face < 0) ctx.scale(-1, 1);
  const coat = tint || '#6b4f32', dark = tint || '#4a3622';
  leg(ctx, -0.1 * r, 0.3 * r + bob, 0.85 * r, -s * 0.45, 0.24 * r, '#2e261c', '#1e1912');
  // xẻng vác trên vai
  ctx.save();
  ctx.translate(-0.1 * r, -0.5 * r + bob);
  ctx.rotate(-0.9 + s * 0.05);
  limb(ctx, -0.2 * r, 0, 1.3 * r, 0, 0.09 * r, '#7a5a35');
  ctx.fillStyle = tint || '#8e9499';
  ctx.beginPath(); ctx.roundRect(1.25 * r, -0.2 * r, 0.42 * r, 0.4 * r, 0.12 * r); ctx.fill();
  ctx.restore();
  ctx.fillStyle = coat;
  ctx.beginPath(); ctx.roundRect(-0.48 * r, -0.62 * r + bob, 0.96 * r, 1.05 * r, 0.25 * r); ctx.fill();
  ctx.fillStyle = dark;
  ctx.fillRect(-0.48 * r, 0.1 * r + bob, 0.96 * r, 0.08 * r);
  leg(ctx, 0.1 * r, 0.3 * r + bob, 0.85 * r, s * 0.45, 0.24 * r, '#3b3024', '#241d14');
  ctx.fillStyle = tint || '#b9a07a';
  ctx.beginPath(); ctx.arc(0.18 * r, -0.82 * r + bob, 0.3 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#ff6a3a';
  ctx.beginPath(); ctx.arc(0.32 * r, -0.85 * r + bob, 0.05 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = tint || '#2e2418'; // mũ rộng vành
  ctx.beginPath(); ctx.ellipse(0.1 * r, -1.0 * r + bob, 0.6 * r, 0.12 * r, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.roundRect(-0.2 * r, -1.35 * r + bob, 0.55 * r, 0.38 * r, 0.06 * r); ctx.fill();
  limb(ctx, 0.2 * r, -0.35 * r + bob, 0.7 * r, 0.0 + bob - s * 0.08 * r, 0.2 * r, coat);
  ctx.restore();
}

// ---------- Boss: Chúa Đầm Lầy, khối bùn rêu khổng lồ, 4 chân, 2 vuốt ----------
export function drawSwampLord(ctx, e, face, phase, opts = {}) {
  const r = e.r, a = phase * TAU, s = Math.sin(a), c = Math.cos(a);
  const bob = -Math.abs(c) * 0.04 * r;
  ctx.save();
  ctx.translate(e.x, e.y);
  if (face < 0) ctx.scale(-1, 1);
  const body = opts.tint || '#3f6b4a', dark = opts.tint || '#2a4a33', moss = '#5f8f4a';
  // 4 chân, bước so le
  const legs = [[-0.55, 0], [-0.2, 0.5], [0.2, 0.25], [0.55, 0.75]];
  for (const [lx, off] of legs) {
    const sw = Math.sin(a + off * TAU) * 0.35;
    leg(ctx, lx * r, 0.35 * r + bob, 0.75 * r, sw, 0.22 * r, dark, '#1d3324');
  }
  // thân
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-0.95 * r, 0.4 * r + bob);
  ctx.bezierCurveTo(-1.05 * r, -0.6 * r + bob, -0.4 * r, -1.1 * r + bob, 0.2 * r, -1.0 * r + bob);
  ctx.bezierCurveTo(0.85 * r, -0.95 * r + bob, 1.05 * r, -0.2 * r + bob, 0.95 * r, 0.4 * r + bob);
  ctx.quadraticCurveTo(0, 0.65 * r + bob, -0.95 * r, 0.4 * r + bob);
  ctx.fill();
  ctx.fillStyle = moss;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath(); ctx.arc((-0.7 + i * 0.28) * r, (-0.55 + (i % 2) * 0.2) * r + bob, 0.14 * r, 0, TAU); ctx.fill();
  }
  // rêu rủ xuống
  ctx.strokeStyle = dark;
  ctx.lineWidth = 0.06 * r;
  for (let i = 0; i < 5; i++) {
    const x = (-0.6 + i * 0.3) * r;
    ctx.beginPath(); ctx.moveTo(x, 0.35 * r + bob); ctx.quadraticCurveTo(x + 0.05 * r, 0.55 * r + bob, x - 0.04 * r + s * 0.04 * r, 0.7 * r + bob); ctx.stroke();
  }
  // vuốt
  const claw = (y, k) => {
    limb(ctx, 0.5 * r, y + bob, 1.15 * r, y + 0.25 * r + bob + k * s * 0.12 * r, 0.24 * r, dark);
    ctx.strokeStyle = '#d8d0b0';
    ctx.lineWidth = 0.06 * r;
    for (let j = -1; j <= 1; j++) { ctx.beginPath(); ctx.moveTo(1.15 * r, y + 0.25 * r + bob); ctx.lineTo(1.4 * r, y + 0.25 * r + j * 0.12 * r + bob); ctx.stroke(); }
  };
  claw(-0.35 * r, 1);
  claw(0.0, -1);
  // mắt
  ctx.fillStyle = opts.enraged ? '#ff3030' : '#d8ff5a';
  ctx.beginPath(); ctx.arc(0.35 * r, -0.5 * r + bob, 0.11 * r, 0, TAU); ctx.arc(0.62 * r, -0.45 * r + bob, 0.1 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1b2a1e';
  ctx.beginPath(); ctx.ellipse(0.55 * r, -0.18 * r + bob, 0.22 * r, 0.08 * r + Math.abs(s) * 0.05 * r, 0, 0, TAU); ctx.fill();
  ctx.restore();
}

// ---------- Boss chương 2–4 (vẽ trực tiếp mỗi khung hình) ----------
// Vua Xương Bất Tử: bộ xương khổng lồ đội vương miện, cầm trượng xương.
export function drawBoneKing(ctx, e, face, phase, opts = {}) {
  const r = e.r, a = phase * TAU, s = Math.sin(a), c = Math.cos(a);
  const bob = -Math.abs(c) * 0.04 * r;
  const bone = opts.tint || '#e2dac0', shade = opts.tint || '#b3aa8c', dark = '#1b1714';
  ctx.save();
  ctx.translate(e.x, e.y);
  if (face < 0) ctx.scale(-1, 1);
  leg(ctx, -0.25 * r, 0.4 * r + bob, 0.95 * r, -s * 0.4, 0.2 * r, shade, shade);
  // áo choàng rách
  ctx.fillStyle = opts.tint || '#4a2a5a';
  ctx.beginPath();
  ctx.moveTo(-0.7 * r, -0.6 * r + bob); ctx.lineTo(-1.1 * r, 0.8 * r + bob + s * 0.05 * r); ctx.lineTo(-0.7 * r, 0.65 * r + bob); ctx.lineTo(-0.45 * r, 0.9 * r + bob); ctx.lineTo(-0.2 * r, 0.5 * r + bob); ctx.lineTo(0.1 * r, -0.6 * r + bob);
  ctx.closePath(); ctx.fill();
  // xương sườn
  limb(ctx, 0, 0.35 * r + bob, 0.05 * r, -0.7 * r + bob, 0.16 * r, bone);
  ctx.strokeStyle = bone; ctx.lineWidth = 0.1 * r;
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(0.04 * r, (-0.55 + i * 0.22) * r + bob, 0.5 * r, 0.12 * r, 0, 0, Math.PI); ctx.stroke(); }
  ctx.fillStyle = bone;
  ctx.beginPath(); ctx.ellipse(0, 0.38 * r + bob, 0.34 * r, 0.12 * r, 0, 0, TAU); ctx.fill();
  leg(ctx, 0.2 * r, 0.4 * r + bob, 0.95 * r, s * 0.4, 0.2 * r, bone, bone);
  // trượng
  limb(ctx, 0.75 * r, 0.7 * r, 0.95 * r, -1.2 * r + bob, 0.1 * r, '#7a5a35');
  ctx.fillStyle = opts.enraged ? '#ff4040' : '#8fd8ff';
  ctx.beginPath(); ctx.arc(0.95 * r, -1.3 * r + bob, 0.22 * r, 0, TAU); ctx.fill();
  limb(ctx, 0.2 * r, -0.35 * r + bob, 0.78 * r, -0.1 * r + bob - s * 0.08 * r, 0.14 * r, bone);
  // sọ + vương miện
  ctx.fillStyle = bone;
  ctx.beginPath(); ctx.arc(0.18 * r, -0.98 * r + bob, 0.42 * r, 0, TAU); ctx.fill();
  ctx.fillRect(0.0, -0.68 * r + bob, 0.42 * r, 0.2 * r);
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.arc(0.34 * r, -1.0 * r + bob, 0.11 * r, 0, TAU); ctx.arc(0.04 * r, -1.0 * r + bob, 0.1 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = opts.enraged ? '#ff3030' : '#7fd8ff';
  ctx.beginPath(); ctx.arc(0.34 * r, -1.0 * r + bob, 0.04 * r, 0, TAU); ctx.arc(0.04 * r, -1.0 * r + bob, 0.04 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#d4a93a';
  ctx.beginPath();
  ctx.moveTo(-0.18 * r, -1.28 * r + bob); ctx.lineTo(-0.12 * r, -1.62 * r + bob); ctx.lineTo(0.0, -1.38 * r + bob); ctx.lineTo(0.18 * r, -1.7 * r + bob); ctx.lineTo(0.34 * r, -1.38 * r + bob); ctx.lineTo(0.5 * r, -1.62 * r + bob); ctx.lineTo(0.54 * r, -1.28 * r + bob);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Cổ Thụ Tro Tàn: cây cổ thụ cháy dở có mặt và hai cánh tay cành, rễ làm chân.
export function drawAshColossus(ctx, e, face, phase, opts = {}) {
  const r = e.r, a = phase * TAU, s = Math.sin(a), c = Math.cos(a);
  const bob = -Math.abs(c) * 0.03 * r;
  const bark = opts.tint || '#4a3022', dark = opts.tint || '#2c1c12', ember = opts.enraged ? '#ff4a1a' : '#ff8a2a';
  ctx.save();
  ctx.translate(e.x, e.y);
  if (face < 0) ctx.scale(-1, 1);
  // rễ làm chân
  for (const [lx, off] of [[-0.6, 0], [-0.2, 0.5], [0.25, 0.25], [0.65, 0.75]]) {
    const sw = Math.sin(a + off * TAU) * 0.3;
    leg(ctx, lx * r, 0.45 * r + bob, 0.7 * r, sw, 0.2 * r, dark, '#1a0f08');
  }
  // thân cây
  ctx.fillStyle = bark;
  ctx.beginPath();
  ctx.moveTo(-0.8 * r, 0.55 * r + bob);
  ctx.bezierCurveTo(-0.95 * r, -0.4 * r + bob, -0.6 * r, -1.0 * r + bob, -0.2 * r, -1.2 * r + bob);
  ctx.lineTo(0.35 * r, -1.2 * r + bob);
  ctx.bezierCurveTo(0.8 * r, -0.9 * r + bob, 0.95 * r, -0.2 * r + bob, 0.85 * r, 0.55 * r + bob);
  ctx.quadraticCurveTo(0, 0.8 * r + bob, -0.8 * r, 0.55 * r + bob);
  ctx.fill();
  ctx.strokeStyle = dark; ctx.lineWidth = 0.05 * r;
  for (let i = 0; i < 5; i++) { const x = (-0.55 + i * 0.28) * r; ctx.beginPath(); ctx.moveTo(x, -0.9 * r + bob); ctx.quadraticCurveTo(x + 0.08 * r, -0.2 * r + bob, x - 0.04 * r, 0.5 * r + bob); ctx.stroke(); }
  // tán lá cháy: cành khô + lửa trên đỉnh
  ctx.strokeStyle = dark; ctx.lineWidth = 0.1 * r; ctx.lineCap = 'round';
  for (const [dx, dy] of [[-0.5, -1.7], [-0.1, -1.95], [0.3, -1.8], [0.65, -1.55]]) { ctx.beginPath(); ctx.moveTo(dx * 0.4 * r, -1.15 * r + bob); ctx.lineTo(dx * r, dy * r + bob); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,120,30,0.55)';
  for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse((-0.45 + i * 0.35) * r, (-1.75 - (i % 2) * 0.12) * r + bob + s * 0.03 * r, 0.16 * r, 0.3 * r, 0, 0, TAU); ctx.fill(); }
  // cánh tay cành
  const arm = (y, k) => { limb(ctx, 0.6 * r, y + bob, 1.3 * r, y + 0.2 * r + bob + k * s * 0.12 * r, 0.22 * r, dark); limb(ctx, 1.3 * r, y + 0.2 * r + bob, 1.55 * r, y + 0.05 * r + bob, 0.1 * r, dark); limb(ctx, 1.3 * r, y + 0.2 * r + bob, 1.55 * r, y + 0.4 * r + bob, 0.1 * r, dark); };
  arm(-0.45 * r, 1); arm(0.0, -1);
  // mặt cháy sáng
  ctx.fillStyle = ember;
  ctx.beginPath(); ctx.ellipse(0.28 * r, -0.62 * r + bob, 0.13 * r, 0.1 * r, 0, 0, TAU); ctx.ellipse(-0.1 * r, -0.62 * r + bob, 0.12 * r, 0.09 * r, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1a0f08';
  ctx.beginPath(); ctx.ellipse(0.12 * r, -0.2 * r + bob, 0.28 * r, 0.1 * r + Math.abs(s) * 0.05 * r, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = ember;
  ctx.fillRect(0.0, -0.22 * r + bob, 0.05 * r, 0.1 * r); ctx.fillRect(0.2 * r, -0.22 * r + bob, 0.05 * r, 0.1 * r);
  ctx.restore();
}

// Thuỷ Quái Vực Sâu: thân xanh thẫm, miệng đầy răng, xúc tu uốn quanh.
export function drawAbyssMaw(ctx, e, face, phase, opts = {}) {
  const r = e.r, a = phase * TAU, s = Math.sin(a), c = Math.cos(a);
  const bob = -Math.abs(c) * 0.03 * r;
  const body = opts.tint || '#1f5a66', dark = opts.tint || '#103a44', light = opts.tint || '#3aa0a8';
  ctx.save();
  ctx.translate(e.x, e.y);
  if (face < 0) ctx.scale(-1, 1);
  ctx.lineCap = 'round';
  // xúc tu
  for (let i = 0; i < 6; i++) {
    const bx = (-0.8 + i * 0.32) * r, ph = a + i * 1.1;
    ctx.strokeStyle = i % 2 ? dark : body; ctx.lineWidth = 0.2 * r;
    ctx.beginPath(); ctx.moveTo(bx, 0.3 * r + bob);
    ctx.quadraticCurveTo(bx + Math.sin(ph) * 0.35 * r, 0.85 * r, bx + Math.sin(ph + 1) * 0.5 * r, 1.15 * r);
    ctx.stroke();
  }
  // thân
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, -0.1 * r + bob, 1.05 * r, 0.9 * r, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = light;
  for (let i = 0; i < 7; i++) { ctx.beginPath(); ctx.arc((-0.7 + i * 0.23) * r, (-0.75 + (i % 3) * 0.12) * r + bob, 0.07 * r, 0, TAU); ctx.fill(); }
  // vây lưng
  ctx.fillStyle = dark;
  ctx.beginPath(); ctx.moveTo(-0.4 * r, -0.9 * r + bob); ctx.lineTo(-0.1 * r, -1.55 * r + bob); ctx.lineTo(0.1 * r, -0.95 * r + bob); ctx.lineTo(0.35 * r, -1.4 * r + bob); ctx.lineTo(0.55 * r, -0.85 * r + bob); ctx.closePath(); ctx.fill();
  // miệng và răng
  const gape = 0.1 * r + Math.abs(s) * 0.07 * r;
  ctx.fillStyle = '#0a1c22';
  ctx.beginPath(); ctx.ellipse(0.45 * r, 0.05 * r + bob, 0.5 * r, gape + 0.12 * r, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#e8e4d0';
  for (let i = 0; i < 5; i++) { const x = (0.1 + i * 0.18) * r; ctx.beginPath(); ctx.moveTo(x, 0.05 * r - gape + bob); ctx.lineTo(x + 0.06 * r, 0.05 * r + bob); ctx.lineTo(x - 0.06 * r, 0.05 * r + bob); ctx.fill(); }
  // mắt
  ctx.fillStyle = opts.enraged ? '#ff3030' : '#d8ff5a';
  ctx.beginPath(); ctx.arc(0.4 * r, -0.55 * r + bob, 0.14 * r, 0, TAU); ctx.arc(0.7 * r, -0.4 * r + bob, 0.11 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#10261c';
  ctx.beginPath(); ctx.arc(0.43 * r, -0.55 * r + bob, 0.06 * r, 0, TAU); ctx.arc(0.72 * r, -0.4 * r + bob, 0.05 * r, 0, TAU); ctx.fill();
  ctx.restore();
}

// Chọn hình vẽ theo def.look của boss.
export const KIT_BOSS_PAINTERS = { bone_king: drawBoneKing, ash_colossus: drawAshColossus, abyss_maw: drawAbyssMaw };

// ---------- Chiến Binh: giáp, mũ sừng, kiếm lớn; vung kiếm khi chém ----------
export function drawWarrior(ctx, x, y, r, face, phase, moving, opts = {}) {
  const a = phase * TAU, s = moving ? Math.sin(a) : 0, c = Math.cos(a);
  const bob = moving ? -Math.abs(c) * 0.08 * r : 0;
  ctx.save();
  ctx.translate(x, y);
  if (face < 0) ctx.scale(-1, 1);
  const look = opts.look || {};
  const plate = opts.hurt ? '#d08080' : '#8e959e', plateDark = opts.hurt ? '#a05a5a' : '#5d636b', cloth = look.body?.[0] || '#8a2f2a';
  const hipY = 0.3 * r + bob, L = 0.95 * r;
  leg(ctx, -0.12 * r, hipY, L, -s * 0.6, 0.3 * r, '#3a3330', '#2a2522');
  // áo choàng đỏ sau lưng
  ctx.fillStyle = cloth;
  ctx.beginPath();
  ctx.moveTo(-0.3 * r, -0.55 * r + bob); ctx.lineTo(-0.75 * r - s * 0.08 * r, 0.55 * r + bob); ctx.lineTo(-0.1 * r, 0.4 * r + bob); ctx.closePath();
  ctx.fill();
  // thân giáp
  ctx.fillStyle = plate;
  ctx.beginPath(); ctx.roundRect(-0.42 * r, -0.62 * r + bob, 0.84 * r, 0.98 * r, 0.2 * r); ctx.fill();
  ctx.fillStyle = look.body?.[1] || plateDark; // thắt lưng theo màu áo
  ctx.fillRect(-0.42 * r, 0.05 * r + bob, 0.84 * r, 0.12 * r);
  ctx.fillStyle = plateDark;
  ctx.beginPath(); ctx.arc(-0.38 * r, -0.5 * r + bob, 0.2 * r, 0, TAU); ctx.fill(); // vai sau
  leg(ctx, 0.12 * r, hipY, L, s * 0.6, 0.3 * r, '#4a423d', '#2e2824');
  // đầu + mũ sừng
  ctx.fillStyle = '#e8b890';
  ctx.beginPath(); ctx.arc(0.08 * r, -0.85 * r + bob, 0.3 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = plateDark;
  ctx.beginPath(); ctx.arc(0.08 * r, -0.92 * r + bob, 0.33 * r, Math.PI, TAU); ctx.fill();
  ctx.fillRect(0.2 * r, -0.95 * r + bob, 0.16 * r, 0.3 * r);
  ctx.fillStyle = '#efe6cf';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0.08 * r + sx * 0.25 * r, -1.0 * r + bob);
    ctx.quadraticCurveTo(0.08 * r + sx * 0.55 * r, -1.1 * r + bob, 0.08 * r + sx * 0.5 * r, -1.45 * r + bob);
    ctx.lineTo(0.08 * r + sx * 0.18 * r, -1.08 * r + bob);
    ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#2a2a2a';
  ctx.beginPath(); ctx.arc(0.22 * r, -0.83 * r + bob, 0.05 * r, 0, TAU); ctx.fill();
  // kiếm lớn: giơ cao rồi chém xuống khi đang chém (opts.swing 0..1)
  const sw = opts.swing || 0;
  const ang = sw > 0 ? -1.9 + (1 - sw) * 2.6 : -0.5 + s * 0.15;
  const hx = 0.35 * r, hy = -0.25 * r + bob;
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  drawWeapon(ctx, look.weapon || 'greatsword', r, look.weaponGlow, look.mythic);
  ctx.restore();
  limb(ctx, 0.05 * r, -0.4 * r + bob, hx, hy, 0.22 * r, plate);
  ctx.fillStyle = plateDark;
  ctx.beginPath(); ctx.arc(0.32 * r, -0.48 * r + bob, 0.19 * r, 0, TAU); ctx.fill(); // vai trước
  ctx.restore();
}

// ---------- Triệu hồi sư Hoang dã: áo choàng lông, mũ gạc hươu, gậy vật tổ ----------
export function drawSummoner(ctx, x, y, r, face, phase, moving, opts = {}) {
  const a = phase * TAU, s = moving ? Math.sin(a) : 0, c = Math.cos(a);
  const bob = moving ? -Math.abs(c) * 0.08 * r : 0;
  ctx.save();
  ctx.translate(x, y);
  if (face < 0) ctx.scale(-1, 1);
  const look = opts.look || {};
  const fur = opts.hurt ? '#c07060' : '#7a5a3a', furDark = opts.hurt ? '#904a40' : '#5a3f28', tunic = look.body?.[0] || '#3f6b3a';
  const hipY = 0.33 * r + bob, L = 0.88 * r;
  leg(ctx, -0.1 * r, hipY, L, -s * 0.58, 0.26 * r, '#3b3326', '#2a2018');
  // áo choàng lông sau lưng
  ctx.fillStyle = furDark;
  ctx.beginPath();
  ctx.moveTo(-0.25 * r, -0.6 * r + bob);
  ctx.lineTo(-0.7 * r - s * 0.08 * r, 0.6 * r + bob);
  ctx.lineTo(-0.45 * r, 0.52 * r + bob); ctx.lineTo(-0.3 * r, 0.64 * r + bob); ctx.lineTo(-0.1 * r, 0.45 * r + bob);
  ctx.closePath(); ctx.fill();
  // thân áo xanh lá
  ctx.fillStyle = tunic;
  ctx.beginPath(); ctx.roundRect(-0.36 * r, -0.58 * r + bob, 0.72 * r, 0.98 * r, 0.18 * r); ctx.fill();
  ctx.fillStyle = '#6b4a2a';
  ctx.fillRect(-0.36 * r, 0.05 * r + bob, 0.72 * r, 0.1 * r);
  leg(ctx, 0.1 * r, hipY, L, s * 0.58, 0.26 * r, '#4a3f2e', '#2e241a');
  // cổ lông
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.ellipse(0, -0.55 * r + bob, 0.45 * r, 0.17 * r, 0, 0, TAU); ctx.fill();
  // đầu + mũ trùm da sói
  ctx.fillStyle = '#e2b48a';
  ctx.beginPath(); ctx.arc(0.08 * r, -0.83 * r + bob, 0.29 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = fur;
  ctx.beginPath(); ctx.arc(0.04 * r, -0.92 * r + bob, 0.33 * r, Math.PI * 0.95, TAU * 1.02); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-0.2 * r, -1.1 * r + bob); ctx.lineTo(-0.12 * r, -1.38 * r + bob); ctx.lineTo(0.02 * r, -1.18 * r + bob); ctx.closePath(); ctx.fill();
  // gạc hươu
  ctx.strokeStyle = '#e8dcc0'; ctx.lineWidth = 0.07 * r; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0.15 * r, -1.15 * r + bob); ctx.lineTo(0.3 * r, -1.55 * r + bob);
  ctx.moveTo(0.23 * r, -1.35 * r + bob); ctx.lineTo(0.42 * r, -1.42 * r + bob);
  ctx.moveTo(0.27 * r, -1.47 * r + bob); ctx.lineTo(0.2 * r, -1.68 * r + bob);
  ctx.stroke();
  ctx.fillStyle = '#2a2a2a';
  ctx.beginPath(); ctx.arc(0.22 * r, -0.82 * r + bob, 0.05 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#5fbf6a'; // vạch sơn mặt
  ctx.fillRect(0.12 * r, -0.74 * r + bob, 0.2 * r, 0.04 * r);
  // gậy vật tổ có đầu lâu thú và lông vũ
  const sx = 0.6 * r, sy = -0.1 * r + bob - s * 0.05 * r;
  heldUpright(ctx, { weapon: look.weapon || 'totem', weaponGlow: look.weaponGlow }, sx, sy, r);
  limb(ctx, 0.1 * r, -0.4 * r + bob, sx, sy, 0.18 * r, tunic);
  ctx.fillStyle = '#e2b48a';
  ctx.beginPath(); ctx.arc(sx, sy, 0.1 * r, 0, TAU); ctx.fill();
  ctx.restore();
}

// ---------- Vật triệu hồi ----------
// Sói (kind wolf/alpha): thân ngang, 4 chân chạy, đuôi, tai nhọn. r = bán kính va chạm.
export function drawWolf(ctx, m, face, phase, alpha) {
  const r = m.r * 1.4;
  const a = phase * TAU, s = m.moving ? Math.sin(a) : 0;
  const bite = m.swing > 0 ? 0.12 * r : 0;
  ctx.save();
  ctx.translate(m.x, m.y);
  if (face < 0) ctx.scale(-1, 1);
  const body = m.hit > 0 ? '#ff9a9a' : alpha ? '#d8d4cc' : '#8f8578', dark = alpha ? '#a8a298' : '#6a6258';
  const lw = 0.16 * r;
  // chân sau / trước (2 cặp lệch pha)
  leg(ctx, -0.45 * r, 0.1 * r, 0.55 * r, s * 0.7, lw, dark);
  leg(ctx, 0.4 * r, 0.1 * r, 0.55 * r, -s * 0.7, lw, dark);
  // đuôi
  ctx.strokeStyle = body; ctx.lineWidth = 0.18 * r; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-0.7 * r, -0.1 * r); ctx.quadraticCurveTo(-1.0 * r, -0.2 * r + s * 0.1 * r, -1.1 * r, 0.15 * r); ctx.stroke();
  // thân
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, -0.05 * r, 0.75 * r, 0.33 * r, 0, 0, TAU); ctx.fill();
  leg(ctx, -0.3 * r, 0.12 * r, 0.52 * r, -s * 0.7, lw, body);
  leg(ctx, 0.55 * r, 0.12 * r, 0.52 * r, s * 0.7, lw, body);
  // đầu
  const hx = 0.78 * r + bite, hy = -0.3 * r;
  ctx.beginPath(); ctx.ellipse(hx, hy, 0.3 * r, 0.24 * r, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx + 0.15 * r, hy - 0.1 * r); ctx.lineTo(hx + 0.55 * r, hy + 0.02 * r); ctx.lineTo(hx + 0.15 * r, hy + 0.16 * r); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx - 0.15 * r, hy - 0.15 * r); ctx.lineTo(hx - 0.05 * r, hy - 0.48 * r); ctx.lineTo(hx + 0.08 * r, hy - 0.18 * r); ctx.closePath(); ctx.fill();
  ctx.fillStyle = alpha ? '#ff5a3a' : '#ffd23f';
  ctx.beginPath(); ctx.arc(hx + 0.1 * r, hy - 0.05 * r, 0.05 * r, 0, TAU); ctx.fill();
  ctx.restore();
}

// Gấu: to, tròn, đứng 4 chân, vả khi tấn công.
export function drawBear(ctx, m, face, phase) {
  const r = m.r * 1.2;
  const a = phase * TAU, s = m.moving ? Math.sin(a) : 0;
  const sw = m.swing > 0 ? m.swing / 0.3 : 0;
  ctx.save();
  ctx.translate(m.x, m.y);
  if (face < 0) ctx.scale(-1, 1);
  const body = m.hit > 0 ? '#d08070' : '#6e4a2c', dark = '#4e3320';
  const lw = 0.26 * r;
  leg(ctx, -0.45 * r, 0.15 * r, 0.5 * r, s * 0.5, lw, dark);
  leg(ctx, 0.35 * r, 0.15 * r, 0.5 * r, -s * 0.5, lw, dark);
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.ellipse(0, -0.1 * r, 0.8 * r, 0.5 * r, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.ellipse(-0.2 * r, -0.45 * r, 0.4 * r, 0.25 * r, 0, 0, TAU); ctx.fill(); // bướu vai
  leg(ctx, -0.3 * r, 0.2 * r, 0.48 * r, -s * 0.5, lw, body);
  // chân trước: giơ lên khi vả
  ctx.save();
  ctx.translate(0.5 * r, 0.1 * r);
  ctx.rotate(-sw * 1.4 + s * 0.4);
  limb(ctx, 0, 0, 0, 0.48 * r, lw, body);
  ctx.fillStyle = '#e8dcc0';
  for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.arc(i * 0.07 * r, 0.56 * r, 0.035 * r, 0, TAU); ctx.fill(); }
  ctx.restore();
  // đầu
  ctx.fillStyle = body;
  ctx.beginPath(); ctx.arc(0.75 * r, -0.35 * r, 0.33 * r, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(0.6 * r, -0.66 * r, 0.11 * r, 0, TAU); ctx.fill();
  ctx.fillStyle = '#b08a60';
  ctx.beginPath(); ctx.ellipse(1.0 * r, -0.28 * r, 0.16 * r, 0.12 * r, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = '#1a1410';
  ctx.beginPath(); ctx.arc(1.12 * r, -0.3 * r, 0.05 * r, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(0.82 * r, -0.44 * r, 0.04 * r, 0, TAU); ctx.fill();
  ctx.restore();
}

// Chim (quạ / đại bàng): cánh vỗ. size = nửa sải cánh.
export function drawBird(ctx, x, y, size, face, t, color, beak) {
  const flap = Math.sin(t * 18) * 0.6;
  ctx.save();
  ctx.translate(x, y);
  if (face < 0) ctx.scale(-1, 1);
  ctx.fillStyle = color;
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-0.3 * size, -size * (0.4 + flap) * k * 0.8, -size * 0.9, -size * (0.2 + flap) * k);
    ctx.lineTo(-0.2 * size, 0.1 * size * k);
    ctx.closePath(); ctx.fill();
  }
  ctx.beginPath(); ctx.ellipse(0, 0, size * 0.45, size * 0.18, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(size * 0.4, -size * 0.06, size * 0.16, 0, TAU); ctx.fill();
  ctx.fillStyle = beak;
  ctx.beginPath(); ctx.moveTo(size * 0.52, -size * 0.1); ctx.lineTo(size * 0.8, -size * 0.02); ctx.lineTo(size * 0.52, 0.02 * size); ctx.closePath(); ctx.fill();
  ctx.restore();
}

// Hào quang bộ SSR đủ 5 món. back: vẽ phía sau nhân vật (true) hay phía trước (false).
export function drawSSRAura(ctx, cls, x, y, r, t, face, back) {
  if (cls === 'mage') {
    // 3 quả cầu lửa / băng / sét bay vòng quanh; nửa vòng sau vẽ trước nhân vật.
    const cols = ['#ff7a2a', '#9fe3ff', '#ffe14d'];
    for (let i = 0; i < 3; i++) {
      const a = t * 2.2 + (i * TAU) / 3;
      const behind = Math.sin(a) < 0;
      if (behind !== back) continue;
      const ox = x + Math.cos(a) * r * 1.5, oy = y - r * 0.3 + Math.sin(a) * r * 0.55;
      const g = ctx.createRadialGradient(ox, oy, 1, ox, oy, r * 0.45);
      g.addColorStop(0, cols[i]); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(ox, oy, r * 0.45, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath(); ctx.arc(ox, oy, r * 0.1, 0, TAU); ctx.fill();
    }
  } else if (cls === 'warrior' && back) {
    // Áo choàng lửa: các lưỡi lửa bập bùng sau lưng.
    for (let i = 0; i < 6; i++) {
      const k = (t * 1.6 + i * 0.37) % 1;
      const bx = x - face * r * (0.35 + 0.1 * Math.sin(i * 2.1)), by = y + r * 0.4 - k * r * 1.6;
      const sz = r * (0.35 - k * 0.25);
      ctx.fillStyle = `rgba(255,${120 + ((i * 30) % 100)},40,${0.75 * (1 - k)})`;
      ctx.beginPath(); ctx.moveTo(bx - sz * 0.5, by); ctx.quadraticCurveTo(bx, by - sz * 2, bx + sz * 0.5, by); ctx.closePath(); ctx.fill();
    }
  } else if (cls === 'summoner' && back) {
    // Linh hồn sói mờ đi theo phía sau.
    ctx.save();
    ctx.globalAlpha = 0.35 + 0.1 * Math.sin(t * 3);
    drawWolf(ctx, { x: x - face * r * 1.6, y: y + r * 0.6, r: r * 0.6, moving: true, swing: 0, hit: 0 }, face, (t * 1.5) % 1, true);
    ctx.restore();
  }
}

// ---------- Thần Khí: hiệu ứng trên vũ khí và hào quang quanh người ----------
const fxClock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function halo(ctx, x, y, rad, col, a) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
  g.addColorStop(0, rgba(col, a));
  g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
}

// Vẽ trong toạ độ vũ khí (+x là hướng lưỡi / đầu gậy).
export function drawMythicWeaponFx(ctx, m, family, r) {
  const t = fxClock(), pulse = 0.65 + 0.35 * Math.sin(t * 4);
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (m.aura === 'tam_nguyen') {
    halo(ctx, 0.95 * r, 0, 0.95 * r, m.color, 0.6 * pulse);
    [m.color2, m.color3, m.color4].forEach((c, i) => {
      const a = t * 3.2 + (i * TAU) / 3;
      const ox = 0.95 * r + Math.cos(a) * 0.5 * r, oy = Math.sin(a) * 0.5 * r;
      halo(ctx, ox, oy, 0.3 * r, c, 0.95);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ox, oy, 0.06 * r, 0, TAU); ctx.fill();
    });
  } else if (m.aura === 'huyet_nguyet') {
    ctx.strokeStyle = rgba(m.color, 0.9 * pulse); ctx.lineWidth = 0.15 * r; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(0.15 * r, 0); ctx.lineTo(1.6 * r, 0); ctx.stroke();
    halo(ctx, 0.9 * r, 0, 1.0 * r, m.color, 0.4 * pulse);
    for (let i = 0; i < 7; i++) {
      const k = (t * 1.4 + i * 0.29) % 1;
      ctx.fillStyle = rgba(m.color2, 0.85 * (1 - k));
      ctx.beginPath(); ctx.arc((0.3 + i * 0.2) * r, -0.08 * r - k * 0.75 * r, 0.075 * r * (1 - k * 0.6), 0, TAU); ctx.fill();
    }
  } else if (m.aura === 'van_thu') {
    halo(ctx, 0.95 * r, 0, 0.85 * r, m.color, 0.55 * pulse);
    ctx.fillStyle = rgba(m.color2, 1);
    ctx.beginPath(); ctx.arc(0.9 * r, -0.04 * r, 0.05 * r, 0, TAU); ctx.arc(1.02 * r, -0.04 * r, 0.05 * r, 0, TAU); ctx.fill();
    for (let i = 0; i < 5; i++) {
      const a = t * (0.9 + i * 0.13) + i * 1.9;
      halo(ctx, 0.95 * r + Math.cos(a) * 0.55 * r, Math.sin(a * 1.2) * 0.55 * r, 0.14 * r, m.color3, 0.9);
    }
  }
  ctx.restore();
}

// Hào quang quanh người cầm Thần Khí. back=true: lớp phía sau nhân vật; back=false: lớp phía trước.
export function drawMythicAura(ctx, m, x, y, r, t, face, back) {
  const cy = y + r * 1.45;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  if (m.aura === 'tam_nguyen') {
    const rx = r * 2.3, ry = r * 0.75;
    if (back) {
      halo(ctx, x, y, r * 2.7, m.color, 0.38);
      ctx.strokeStyle = rgba(m.color, 0.75); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, cy, rx, ry, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(m.color, 0.4);
      ctx.beginPath(); ctx.ellipse(x, cy, rx * 0.72, ry * 0.72, 0, 0, TAU); ctx.stroke();
      for (let tri = 0; tri < 2; tri++) {
        ctx.strokeStyle = rgba(tri ? m.color3 : m.color2, 0.55);
        ctx.beginPath();
        for (let k = 0; k <= 3; k++) {
          const a = t * 0.7 + (k * TAU) / 3 + tri * (Math.PI / 3);
          const px = x + Math.cos(a) * rx * 0.86, py = cy + Math.sin(a) * ry * 0.86;
          if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
    }
    const cols = [m.color2, m.color3, m.color4];
    for (let i = 0; i < 3; i++) {
      const a = t * 2.4 + (i * TAU) / 3;
      if ((Math.sin(a) < 0) !== back) continue;
      for (let j = 5; j >= 1; j--) { // đuôi sao chổi
        const aj = a - j * 0.13;
        halo(ctx, x + Math.cos(aj) * r * 1.9, y - r * 0.1 + Math.sin(aj) * r * 0.7, r * 0.3 * (1 - j * 0.14), cols[i], 0.5 * (1 - j * 0.16));
      }
      const ox = x + Math.cos(a) * r * 1.9, oy = y - r * 0.1 + Math.sin(a) * r * 0.7;
      halo(ctx, ox, oy, r * 0.6, cols[i], 0.95);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(ox, oy, r * 0.12, 0, TAU); ctx.fill();
    }
    if (!back) { // tia sét nhỏ nhảy dưới chân
      const seed = Math.floor(t * 9);
      ctx.strokeStyle = rgba(m.color4, 0.9); ctx.lineWidth = 1.5;
      for (let k = 0; k < 3; k++) {
        const a0 = (Math.sin(seed * 12.9 + k * 4.1) * 0.5 + 0.5) * TAU;
        let px = x + Math.cos(a0) * rx * 0.8, py = cy + Math.sin(a0) * ry * 0.8;
        ctx.beginPath(); ctx.moveTo(px, py);
        for (let s = 0; s < 3; s++) { px += Math.sin(seed * 7.7 + k + s) * r * 0.25; py -= r * 0.25; ctx.lineTo(px, py); }
        ctx.stroke();
      }
    }
  } else if (m.aura === 'huyet_nguyet') {
    if (back) {
      const mx = x - face * r * 0.2, my = y - r * 0.9, R = r * 2.1;
      halo(ctx, mx, my, R * 1.5, m.color, 0.35);
      ctx.fillStyle = rgba(m.color, 0.55);
      ctx.beginPath();
      ctx.arc(mx, my, R, 0, TAU);
      ctx.arc(mx + face * R * 0.42, my - R * 0.08, R * 0.86, 0, TAU);
      ctx.fill('evenodd');
      const pulse = 0.5 + 0.5 * Math.sin(t * 3);
      ctx.strokeStyle = rgba(m.color, 0.5 + 0.3 * pulse); ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.ellipse(x, cy, r * 1.9 + pulse * r * 0.3, r * 0.6, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(m.color2, 0.35);
      ctx.beginPath(); ctx.ellipse(x, cy, r * 1.2, r * 0.38, 0, 0, TAU); ctx.stroke();
    }
    for (let i = 0; i < 10; i++) { // lửa máu bốc quanh chân
      if ((i % 2 === 0) !== back) continue;
      const k = (t * 1.3 + i * 0.173) % 1;
      const bx = x + Math.sin(i * 2.3) * r * 1.1, by = y + r * 0.95 - k * r * 1.9, sz = r * (0.36 - k * 0.26);
      ctx.fillStyle = `rgba(255,${45 + ((i * 17) % 60)},50,${0.8 * (1 - k)})`;
      ctx.beginPath(); ctx.moveTo(bx - sz * 0.5, by); ctx.quadraticCurveTo(bx, by - sz * 2.2, bx + sz * 0.5, by); ctx.closePath(); ctx.fill();
    }
    if (!back) { // tia máu bay lên
      for (let i = 0; i < 6; i++) {
        const k = (t * 0.9 + i * 0.37) % 1;
        ctx.fillStyle = rgba(m.color2, 0.85 * (1 - k));
        ctx.beginPath(); ctx.arc(x + Math.cos(i * 2.7 + t) * r * 1.3, y + r * 0.4 - k * r * 2.2, r * 0.07, 0, TAU); ctx.fill();
      }
    }
  } else if (m.aura === 'van_thu') {
    if (back) {
      halo(ctx, x, y, r * 2.5, m.color, 0.32);
      ctx.strokeStyle = rgba(m.color, 0.7); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(x, cy, r * 2.2, r * 0.7, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = rgba(m.color2, 0.7); ctx.lineWidth = 2.5;
      for (let i = 0; i < 8; i++) { // dấu khắc quay quanh vòng
        const a = t * 0.5 + (i * TAU) / 8;
        const c = Math.cos(a), s = Math.sin(a);
        ctx.beginPath(); ctx.moveTo(x + c * r * 1.95, cy + s * r * 0.61); ctx.lineTo(x + c * r * 2.2, cy + s * r * 0.7); ctx.stroke();
      }
    }
    const aw = t * 0.8; // bóng sói đi vòng
    if ((Math.sin(aw) < 0) === back) {
      ctx.globalAlpha = 0.5;
      drawWolf(ctx, { x: x + Math.cos(aw) * r * 2.0, y: y + r * 0.6 + Math.sin(aw) * r * 0.5, r: r * 0.5, moving: true, swing: 0, hit: 0 }, -Math.sin(aw) > 0 ? 1 : -1, (t * 1.5) % 1, true);
      ctx.globalAlpha = 1;
    }
    const ab = 2 - t * 1.1; // bóng đại bàng bay cao
    if ((Math.sin(ab) < 0) === back) {
      ctx.globalAlpha = 0.55;
      drawBird(ctx, x + Math.cos(ab) * r * 1.8, y - r * 1.6 + Math.sin(ab) * r * 0.4, r * 0.4, -Math.sin(ab) > 0 ? 1 : -1, t, rgba(m.color3, 1).replace(/rgba\((\d+),(\d+),(\d+),1\)/, 'rgb($1,$2,$3)'), '#f5c542');
      ctx.globalAlpha = 1;
    }
    if (!back) { // đom đóm linh hồn
      for (let i = 0; i < 8; i++) {
        const a = t * (0.7 + i * 0.11) + i * 1.7;
        halo(ctx, x + Math.cos(a) * r * (1.2 + 0.4 * Math.sin(i)), y - r * 0.3 + Math.sin(a * 1.3) * r, r * 0.2, m.color3, 0.9 * (0.5 + 0.5 * Math.sin(t * 5 + i)));
      }
    }
  }
  ctx.restore();
}

// Ảnh chân dung cho màn chọn nhân vật. ap: ngoại hình theo đồ đang mặc (tuỳ chọn).
export function drawPortrait(canvas, look, ap = null) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w / 2, h * 0.55, 4, w / 2, h * 0.55, w * 0.6);
  g.addColorStop(0, 'rgba(255,220,150,0.25)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  const r = h * 0.2;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(w / 2, h * 0.58 + r * 1.3, r * 0.9, r * 0.25, 0, 0, TAU); ctx.fill();
  const o = { swing: 0, look: ap || {} };
  const cls = look === 'warrior' ? 'warrior' : look === 'summoner' ? 'summoner' : 'mage';
  const px = w / 2 - r * (cls === 'summoner' ? 0.3 : 0.2), py = h * 0.58;
  if (ap?.ssr) drawSSRAura(ctx, ap.ssr, px, py, r, 0.4, 1, true);
  if (ap?.mythic) drawMythicAura(ctx, ap.mythic, px, py, r, fxClock(), 1, true);
  if (cls === 'warrior') drawWarrior(ctx, px, py, r, 1, 0.15, true, o);
  else if (cls === 'summoner') {
    drawWolf(ctx, { x: w / 2 + r * 0.95, y: h * 0.58 + r * 0.55, r: r * 0.45, moving: false, swing: 0, hit: 0 }, -1, 0, false);
    drawSummoner(ctx, px, py, r, 1, 0.15, true, o);
  } else drawMage(ctx, px, py, r, 1, 0.15, true, o);
  if (ap?.ssr) drawSSRAura(ctx, ap.ssr, px, py, r, 0.4, 1, false);
  if (ap?.mythic) drawMythicAura(ctx, ap.mythic, px, py, r, fxClock(), 1, false);
}

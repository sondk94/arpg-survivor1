// Đồ họa bản đồ: nền vẽ sẵn theo ô (có đốm đất và trang trí rải theo hạt giống), vật cản nhiều kiểu theo vùng,
// và lớp khí quyển phủ lên màn hình (tông màu, vignette, ánh sáng đêm, sương, hạt bay, mưa / bụi / tro, sét).
// Mọi thứ tĩnh được vẽ một lần vào canvas rồi chép lại; phần động chỉ vài chục hạt. Chỉ ảnh hưởng hiển thị, không đổi cách chơi.
import { RNG } from '../core/rng.js';

const TAU = Math.PI * 2;
const CHUNK = 512; // cạnh một ô nền
const MAX_CHUNKS = 24; // số ô nền giữ trong bộ nhớ (ô cũ bị bỏ khi vượt)
const R0 = 32; // bán kính danh nghĩa khi vẽ sẵn sprite vật cản

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const hex = (c) => parseInt(c.slice(1), 16);
function rgba(c, a) { const n = hex(c); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`; }
function shade(c, f) { const n = hex(c); const m = (s) => clamp(Math.round(((n >> s) & 255) * f), 0, 255); return `rgb(${m(16)},${m(8)},${m(0)})`; }
function mix(c1, c2, t) { const a = hex(c1), b = hex(c2); const m = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t); return `rgb(${m(16)},${m(8)},${m(0)})`; }
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function mkCanvas(w, h) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  return Object.assign(document.createElement('canvas'), { width: w, height: h });
}

// Bảng màu vật cản theo vùng.
const PAL = {
  moor: { stone: '#70737a', moss: '#4a5a36', wood: '#4a3a2a', leaf: '#4f6a3a', water: '#2b4a40', rim: '#3a5e50', accent: '#8a9a62' },
  ruins: { stone: '#8a7f6a', moss: '#5a5a3a', wood: '#4a3a2a', leaf: '#6a5a3a', water: '#2f3a38', rim: '#46544f', accent: '#b0a07a' },
  ash: { stone: '#4c4846', moss: '#3a3532', wood: '#1f1a18', leaf: '#2a2220', water: '#1a1210', rim: '#3a2a24', accent: '#ff7a2a' },
  swamp: { stone: '#5a6660', moss: '#3a5a3a', wood: '#3a3326', leaf: '#3f6a3f', water: '#1f4a47', rim: '#2f6a62', accent: '#7fe05a' },
  ice: { stone: '#6f7f8c', moss: '#4a5f6a', wood: '#2a2f36', leaf: '#3a4a58', water: '#0f1a22', rim: '#3a5568', accent: '#bfe6ff' },
};
// Kiểu cây theo vùng (chọn theo seed của từng cây).
const TREES = { moor: ['dead', 'bare'], ruins: ['bare', 'dead'], ash: ['charred', 'charred', 'bare'], swamp: ['mangrove', 'mangrove', 'dead'], ice: ['bare', 'dead'] };
const VARIANTS = { grave: 6, rock: 4, ruin: 4, boneheap: 3, reed: 3 };

// ---------- vẽ sẵn sprite vật cản (toạ độ quanh gốc, bán kính danh nghĩa R0) ----------
function shadow(ctx, rx, ry, dy = 0) {
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(0, dy, rx, ry, 0, 0, TAU); ctx.fill();
}

function paintGrave(ctx, pal, v, rng) {
  const ww = R0 * 1.5, hh = R0 * 1.9, st = pal.stone, dk = shade(st, 0.72);
  shadow(ctx, ww * 0.7, hh * 0.18, hh * 0.45);
  ctx.fillStyle = st;
  if (v === 0) { // phiến đỉnh tròn
    ctx.beginPath(); ctx.roundRect(-ww / 2, -hh / 2, ww, hh, [ww / 2, ww / 2, 3, 3]); ctx.fill();
    ctx.fillStyle = dk; ctx.fillRect(-2, -hh / 4, 4, hh / 2); ctx.fillRect(-ww / 4, -hh / 8, ww / 2, 4);
  } else if (v === 1) { // chữ thập
    ctx.fillRect(-ww * 0.12, -hh / 2, ww * 0.24, hh); ctx.fillRect(-ww * 0.38, -hh * 0.3, ww * 0.76, ww * 0.22);
    ctx.fillStyle = dk; ctx.fillRect(-ww * 0.5, hh * 0.38, ww, hh * 0.12);
  } else if (v === 2) { // phiến vỡ
    ctx.beginPath(); ctx.moveTo(-ww / 2, hh / 2); ctx.lineTo(-ww / 2, -hh * 0.15); ctx.lineTo(-ww * 0.15, -hh * 0.42); ctx.lineTo(0, -hh * 0.22); ctx.lineTo(ww * 0.22, -hh * 0.5); ctx.lineTo(ww / 2, -hh * 0.1); ctx.lineTo(ww / 2, hh / 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = dk; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-ww * 0.1, -hh * 0.2); ctx.lineTo(ww * 0.05, hh * 0.1); ctx.lineTo(-ww * 0.05, hh * 0.35); ctx.stroke();
  } else if (v === 3) { // tượng thiên thần
    ctx.fillStyle = dk; ctx.fillRect(-ww * 0.42, hh * 0.28, ww * 0.84, hh * 0.22);
    ctx.fillStyle = st; ctx.beginPath(); ctx.ellipse(0, hh * 0.02, ww * 0.2, hh * 0.28, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -hh * 0.36, ww * 0.16, 0, TAU); ctx.fill();
    ctx.fillStyle = shade(st, 1.12);
    ctx.beginPath(); ctx.moveTo(-ww * 0.15, -hh * 0.12); ctx.lineTo(-ww * 0.62, -hh * 0.4); ctx.lineTo(-ww * 0.3, hh * 0.1); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.moveTo(ww * 0.15, -hh * 0.12); ctx.lineTo(ww * 0.62, -hh * 0.4); ctx.lineTo(ww * 0.3, hh * 0.1); ctx.closePath(); ctx.fill();
  } else if (v === 4) { // gò đất có cọc gỗ
    ctx.fillStyle = mix(pal.wood, '#6a5238', 0.4); ctx.beginPath(); ctx.ellipse(0, hh * 0.25, ww * 0.7, hh * 0.28, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = pal.wood; ctx.fillRect(-2, -hh * 0.4, 4, hh * 0.65); ctx.fillRect(-ww * 0.25, -hh * 0.22, ww * 0.5, 4);
  } else { // bia nhọn
    ctx.beginPath(); ctx.moveTo(-ww * 0.28, hh / 2); ctx.lineTo(-ww * 0.18, -hh * 0.35); ctx.lineTo(0, -hh * 0.55); ctx.lineTo(ww * 0.18, -hh * 0.35); ctx.lineTo(ww * 0.28, hh / 2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = dk; ctx.fillRect(-ww * 0.28, hh * 0.38, ww * 0.56, hh * 0.12);
  }
  ctx.fillStyle = rgba(pal.moss, 0.55); // rêu phủ mép
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse((rng.next() - 0.5) * ww * 0.6, -hh * 0.3 + rng.next() * hh * 0.6, 3 + rng.next() * 4, 2 + rng.next() * 3, 0, 0, TAU); ctx.fill(); }
}

function branches(ctx, rng, n, len, wMax, col) {
  ctx.strokeStyle = col; ctx.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const a = rng.next() * TAU, l = len * (0.6 + rng.next() * 0.6);
    const x1 = Math.cos(a) * l, y1 = Math.sin(a) * l;
    ctx.lineWidth = wMax; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(x1 * 0.5 + (rng.next() - 0.5) * 10, y1 * 0.5 + (rng.next() - 0.5) * 10, x1, y1); ctx.stroke();
    ctx.lineWidth = wMax * 0.5;
    for (let k = 0; k < 2; k++) { const b = a + (k ? 0.6 : -0.6); ctx.beginPath(); ctx.moveTo(x1 * 0.65, y1 * 0.65); ctx.lineTo(x1 * 0.65 + Math.cos(b) * l * 0.4, y1 * 0.65 + Math.sin(b) * l * 0.4); ctx.stroke(); }
  }
}

// layer 'base': thân và rễ (dưới quái); 'top': tán và cành (trên quái)
function paintTree(ctx, pal, kind, layer, rng) {
  const bark = kind === 'charred' ? '#1c1614' : kind === 'mangrove' ? '#3a3326' : pal.wood;
  if (layer === 'base') {
    shadow(ctx, R0 * 1.0, R0 * 0.4, R0 * 0.35);
    if (kind === 'mangrove') { // rễ chống
      ctx.strokeStyle = bark; ctx.lineWidth = 4; ctx.lineCap = 'round';
      for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + 0.3; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R0 * 0.3, Math.sin(a) * R0 * 0.3); ctx.quadraticCurveTo(Math.cos(a) * R0 * 0.9, Math.sin(a) * R0 * 0.9 - 8, Math.cos(a) * R0 * 1.15, Math.sin(a) * R0 * 1.15); ctx.stroke(); }
    }
    ctx.fillStyle = bark; ctx.beginPath(); ctx.arc(0, 0, R0 * 0.55, 0, TAU); ctx.fill();
    ctx.strokeStyle = shade(bark, 0.6); ctx.lineWidth = 1.5;
    for (let i = 1; i <= 2; i++) { ctx.beginPath(); ctx.arc(0, 0, R0 * 0.18 * i, 0, TAU); ctx.stroke(); }
    if (kind === 'charred') { ctx.fillStyle = rgba('#ff7a2a', 0.8); for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc((rng.next() - 0.5) * R0 * 0.7, (rng.next() - 0.5) * R0 * 0.7, 1.6, 0, TAU); ctx.fill(); } }
    return;
  }
  if (kind === 'mangrove') {
    ctx.fillStyle = rgba(pal.leaf, 0.9);
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse((rng.next() - 0.5) * R0 * 1.8, (rng.next() - 0.5) * R0 * 1.6, R0 * (0.35 + rng.next() * 0.3), R0 * (0.25 + rng.next() * 0.2), rng.next() * 3, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = rgba(pal.moss, 0.8); ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) { const x = (rng.next() - 0.5) * R0 * 1.6, y = (rng.next() - 0.3) * R0 * 0.8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 1, y + 8 + rng.next() * 12); ctx.stroke(); }
    return;
  }
  branches(ctx, rng, kind === 'bare' ? 7 : 5, R0 * 1.4, kind === 'bare' ? 2.4 : 3.2, rgba(kind === 'charred' ? '#2a2220' : '#46342a', 0.92));
  if (kind === 'charred') { ctx.fillStyle = rgba('#ff8a3c', 0.85); for (let i = 0; i < 6; i++) { const a = rng.next() * TAU, l = R0 * (0.5 + rng.next() * 0.9); ctx.beginPath(); ctx.arc(Math.cos(a) * l, Math.sin(a) * l, 1.5, 0, TAU); ctx.fill(); } }
}

function poly(ctx, pts) { ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); }

function paintRock(ctx, pal, v, rng, biome) {
  shadow(ctx, R0 * 1.05, R0 * 0.4, R0 * 0.55);
  const n = 7 + (v % 2), pts = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, r = R0 * (0.78 + rng.next() * 0.3); pts.push([Math.cos(a) * r, Math.sin(a) * r * 0.85]); }
  ctx.fillStyle = shade(pal.stone, 0.8); poly(ctx, pts); ctx.fill();
  ctx.fillStyle = shade(pal.stone, 1.12); poly(ctx, pts.map(([x, y]) => [x * 0.78 - 2, y * 0.78 - 4])); ctx.fill();
  ctx.strokeStyle = shade(pal.stone, 0.55); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(-R0 * 0.2, -R0 * 0.5); ctx.lineTo(R0 * 0.05, 0); ctx.lineTo(-R0 * 0.1, R0 * 0.4); ctx.stroke();
  if (biome === 'swamp' || biome === 'moor') { ctx.fillStyle = rgba(pal.moss, 0.6); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse((rng.next() - 0.5) * R0, -R0 * 0.2 + rng.next() * R0 * 0.3, 5 + rng.next() * 4, 3, 0, 0, TAU); ctx.fill(); } }
  if (biome === 'ice') { ctx.fillStyle = rgba('#ffffff', 0.65); ctx.beginPath(); ctx.ellipse(-3, -R0 * 0.5, R0 * 0.5, R0 * 0.18, 0, 0, TAU); ctx.fill(); }
  if (biome === 'ash') { ctx.strokeStyle = rgba('#ff7a2a', 0.7); ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(-R0 * 0.1, -R0 * 0.3); ctx.lineTo(R0 * 0.1, 0); ctx.stroke(); }
}

function paintRuin(ctx, pal, v, rng) {
  const st = pal.stone, dk = shade(st, 0.7), lt = shade(st, 1.15);
  shadow(ctx, R0 * 1.1, R0 * 0.35, R0 * 0.62);
  if (v === 0) { // đoạn tường
    for (let row = 0; row < 3; row++) for (let i = 0; i < 4 - row; i++) {
      if (rng.next() < 0.12) continue;
      ctx.fillStyle = (row + i) % 2 ? st : lt; ctx.fillRect(-R0 * 0.9 + i * R0 * 0.46 + row * R0 * 0.23, R0 * 0.45 - (row + 1) * R0 * 0.34, R0 * 0.44, R0 * 0.32);
      ctx.strokeStyle = dk; ctx.lineWidth = 1; ctx.strokeRect(-R0 * 0.9 + i * R0 * 0.46 + row * R0 * 0.23, R0 * 0.45 - (row + 1) * R0 * 0.34, R0 * 0.44, R0 * 0.32);
    }
  } else if (v === 1) { // cột gãy
    ctx.fillStyle = st; ctx.fillRect(-R0 * 0.32, -R0 * 0.55, R0 * 0.64, R0 * 1.1);
    ctx.fillStyle = lt; ctx.fillRect(-R0 * 0.32, -R0 * 0.55, R0 * 0.18, R0 * 1.1);
    ctx.fillStyle = dk; for (let i = 0; i < 3; i++) ctx.fillRect(-R0 * 0.36, -R0 * 0.35 + i * R0 * 0.4, R0 * 0.72, 3);
    ctx.fillStyle = st; poly(ctx, [[-R0 * 0.32, -R0 * 0.55], [-R0 * 0.1, -R0 * 0.75], [R0 * 0.1, -R0 * 0.5], [R0 * 0.32, -R0 * 0.6], [R0 * 0.32, -R0 * 0.55]]); ctx.fill();
  } else if (v === 2) { // mảnh vòm
    ctx.strokeStyle = st; ctx.lineWidth = R0 * 0.34; ctx.beginPath(); ctx.arc(0, R0 * 0.5, R0 * 0.8, Math.PI * 1.05, Math.PI * 1.62); ctx.stroke();
    ctx.strokeStyle = lt; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, R0 * 0.5, R0 * 0.92, Math.PI * 1.05, Math.PI * 1.62); ctx.stroke();
    ctx.fillStyle = dk; ctx.fillRect(-R0 * 0.95, R0 * 0.1, R0 * 0.3, R0 * 0.4);
  } else { // đống gạch vụn
    for (let i = 0; i < 12; i++) { const x = (rng.next() - 0.5) * R0 * 1.5, y = (rng.next() - 0.3) * R0 * 0.7; ctx.fillStyle = i % 2 ? st : dk; poly(ctx, [[x, y], [x + 6 + rng.next() * 6, y + 1], [x + 7, y + 7 + rng.next() * 3], [x - 1, y + 6]]); ctx.fill(); }
  }
}

function paintBones(ctx, pal, v, rng) {
  const bone = '#d8d2bc', dk = '#8a8470';
  shadow(ctx, R0 * 0.9, R0 * 0.3, R0 * 0.4);
  ctx.strokeStyle = bone; ctx.lineWidth = 3; ctx.lineCap = 'round';
  for (let i = 0; i < 4 + v; i++) { const a = rng.next() * TAU, l = R0 * (0.5 + rng.next() * 0.4), cx = (rng.next() - 0.5) * R0 * 0.8, cy = (rng.next() - 0.5) * R0 * 0.4; ctx.beginPath(); ctx.moveTo(cx - Math.cos(a) * l * 0.5, cy - Math.sin(a) * l * 0.5); ctx.lineTo(cx + Math.cos(a) * l * 0.5, cy + Math.sin(a) * l * 0.5); ctx.stroke(); }
  ctx.strokeStyle = dk; ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(R0 * 0.1, R0 * 0.12, R0 * (0.25 + i * 0.12), Math.PI * 0.15, Math.PI * 0.85); ctx.stroke(); }
  ctx.fillStyle = bone; ctx.beginPath(); ctx.arc(-R0 * 0.2, -R0 * 0.05, R0 * 0.3, 0, TAU); ctx.fill();
  ctx.fillRect(-R0 * 0.34, R0 * 0.1, R0 * 0.28, R0 * 0.14);
  ctx.fillStyle = '#1a1612'; ctx.beginPath(); ctx.arc(-R0 * 0.3, -R0 * 0.08, 3, 0, TAU); ctx.arc(-R0 * 0.1, -R0 * 0.08, 3, 0, TAU); ctx.fill();
}

function paintReed(ctx, pal, v, rng) {
  shadow(ctx, R0 * 0.8, R0 * 0.25, R0 * 0.4);
  const n = 8 + v * 2;
  for (let i = 0; i < n; i++) {
    const x = (rng.next() - 0.5) * R0 * 1.1, h = R0 * (0.9 + rng.next() * 0.9), sway = (rng.next() - 0.5) * R0 * 0.5;
    ctx.strokeStyle = i % 3 ? pal.leaf : shade(pal.leaf, 1.3); ctx.lineWidth = 2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x, R0 * 0.4); ctx.quadraticCurveTo(x + sway * 0.4, R0 * 0.4 - h * 0.6, x + sway, R0 * 0.4 - h); ctx.stroke();
    if (i % 4 === 0) { ctx.fillStyle = '#5a3d22'; ctx.beginPath(); ctx.ellipse(x + sway, R0 * 0.4 - h, 2.4, 6, 0, 0, TAU); ctx.fill(); }
  }
}

// ---------- trang trí rải trên nền (nhỏ, vẽ trực tiếp lên ô nền) ----------
function paintDecor(ctx, kind, x, y, rng, pal, th) {
  ctx.save(); ctx.translate(x, y);
  switch (kind) {
    case 'grass': ctx.strokeStyle = rgba(pal.leaf, 0.75); ctx.lineWidth = 1.2; for (let i = 0; i < 4; i++) { const a = -Math.PI / 2 + (i - 1.5) * 0.35; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * (5 + rng.next() * 5), Math.sin(a) * (5 + rng.next() * 5)); ctx.stroke(); } break;
    case 'stone': ctx.fillStyle = rgba(shade(pal.stone, 0.85), 0.8); ctx.beginPath(); ctx.ellipse(0, 0, 2 + rng.next() * 4, 1.5 + rng.next() * 2.5, rng.next() * 3, 0, TAU); ctx.fill(); break;
    case 'flower': ctx.fillStyle = ['#c8c08a', '#a090c0', '#c09090'][(rng.next() * 3) | 0]; ctx.globalAlpha = 0.6; ctx.beginPath(); ctx.arc(0, 0, 1.6, 0, TAU); ctx.fill(); break;
    case 'bones': ctx.strokeStyle = 'rgba(216,210,188,0.65)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-5, -2); ctx.lineTo(5, 2); ctx.moveTo(-4, 3); ctx.lineTo(4, -3); ctx.stroke(); break;
    case 'crack': case 'icecrack': ctx.strokeStyle = kind === 'icecrack' ? 'rgba(190,225,255,0.45)' : 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.1; ctx.beginPath(); ctx.moveTo(0, 0); for (let i = 0; i < 4; i++) ctx.lineTo((rng.next() - 0.3) * 26, (rng.next() - 0.5) * 18 + i * 4); ctx.stroke(); break;
    case 'rubble': ctx.fillStyle = rgba(shade(pal.stone, 0.9), 0.75); for (let i = 0; i < 3; i++) { ctx.fillRect((rng.next() - 0.5) * 10, (rng.next() - 0.5) * 6, 2 + rng.next() * 3, 2 + rng.next() * 2); } break;
    case 'weed': ctx.strokeStyle = rgba(pal.leaf, 0.7); ctx.lineWidth = 1; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(i * 2 - 2, 0); ctx.lineTo(i * 3 - 3 + (rng.next() - 0.5) * 3, -6 - rng.next() * 5); ctx.stroke(); } break;
    case 'blood': ctx.fillStyle = 'rgba(80,16,20,0.45)'; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse((rng.next() - 0.5) * 12, (rng.next() - 0.5) * 8, 1.5 + rng.next() * 4, 1 + rng.next() * 3, rng.next() * 3, 0, TAU); ctx.fill(); } break;
    case 'ashpile': ctx.fillStyle = 'rgba(120,112,108,0.28)'; ctx.beginPath(); ctx.ellipse(0, 0, 8 + rng.next() * 12, 4 + rng.next() * 5, rng.next() * 3, 0, TAU); ctx.fill(); break;
    case 'embercrack': ctx.strokeStyle = 'rgba(255,110,30,0.55)'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(0, 0); for (let i = 0; i < 3; i++) ctx.lineTo((rng.next() - 0.3) * 18, (rng.next() - 0.5) * 12 + i * 3); ctx.stroke(); ctx.strokeStyle = 'rgba(255,200,90,0.35)'; ctx.lineWidth = 0.6; ctx.stroke(); break;
    case 'charcoal': ctx.fillStyle = 'rgba(8,6,6,0.6)'; poly(ctx, [[0, 0], [3 + rng.next() * 3, 1], [2, 3 + rng.next() * 2], [-1, 2]]); ctx.fill(); break;
    case 'reeds': ctx.strokeStyle = rgba(pal.leaf, 0.7); ctx.lineWidth = 1.2; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(i * 2, 0); ctx.quadraticCurveTo(i * 2 + 1, -6, i * 2 + (rng.next() - 0.5) * 6, -9 - rng.next() * 5); ctx.stroke(); } break;
    case 'mud': ctx.fillStyle = 'rgba(8,14,10,0.5)'; ctx.beginPath(); ctx.ellipse(0, 0, 7 + rng.next() * 10, 3 + rng.next() * 4, rng.next() * 3, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(80,120,96,0.3)'; ctx.lineWidth = 1; ctx.stroke(); break;
    case 'mushroom': ctx.fillStyle = rgba(pal.accent, 0.12); ctx.beginPath(); ctx.arc(0, -2, 6, 0, TAU); ctx.fill(); ctx.fillStyle = '#c9d6b0'; ctx.fillRect(-0.8, -2, 1.6, 4); ctx.fillStyle = rgba(pal.accent, 0.85); ctx.beginPath(); ctx.ellipse(0, -2.5, 3, 2, 0, Math.PI, TAU); ctx.fill(); break;
    case 'moss': ctx.fillStyle = rgba(pal.moss, 0.22); ctx.beginPath(); ctx.ellipse(0, 0, 8 + rng.next() * 12, 4 + rng.next() * 6, rng.next() * 3, 0, TAU); ctx.fill(); break;
    default: break;
  }
  ctx.restore();
}

// Hạt bay theo vùng; mỗi loại có màu, cách rơi và có phát sáng hay không.
const PARTS = {
  leaf: { col: '#8a9a5a', size: [1.5, 3], vx: [-18, 18], vy: [10, 26], glow: false, sway: 1.0 },
  dust: { col: '#c8b48a', size: [1, 2.4], vx: [10, 40], vy: [-4, 8], glow: false, sway: 0.4 },
  ash: { col: '#9a928c', size: [1.2, 3], vx: [-14, 14], vy: [14, 34], glow: false, sway: 0.8 },
  ember: { col: '#ff8a3c', size: [1, 2.4], vx: [-10, 10], vy: [-34, -14], glow: true, sway: 0.6 },
  firefly: { col: '#b4ff7a', size: [1.6, 3], vx: [-10, 10], vy: [-8, 8], glow: true, sway: 2.0 },
  wisp: { col: '#7fe8ff', size: [2, 4], vx: [-8, 8], vy: [-10, 6], glow: true, sway: 2.0 },
  frost: { col: '#dff2ff', size: [1.2, 2.6], vx: [-8, 8], vy: [10, 26], glow: false, sway: 1.2 },
};

export class MapArt {
  constructor() {
    this.key = null;
    this.chunks = new Map();
    this.sprites = new Map();
    this.parts = [];
    this.fog = [];
    this.vig = null; this.vigKey = '';
    this.lightCv = null; this.lightKey = '';
    this.softs = new Map();
    this.quality = 1; // 1 đầy đủ; 0,5 giảm; 0,2 tối giản — tự điều chỉnh theo thời gian vẽ mỗi khung hình
    this.ema = 16; this.lastT = 0; this.goodFor = 0; this.badFor = 0;
    this.flash = 0; this.nextFlash = 8;
    this.rain = []; this.t = 0;
  }

  // Thay màn thì xoá bộ nhớ đệm.
  ensure(g) {
    const key = `${g.map.id}|${g.seed}|${g.endlessTier || 0}`;
    if (key === this.key) return;
    this.key = key;
    this.chunks.clear(); this.sprites.clear(); this.softs.clear(); this.parts = []; this.rain = [];
    const th = g.map.theme || {};
    this.th = th;
    this.biome = th.biome || 'moor';
    this.pal = PAL[this.biome] || PAL.moor;
    this.mood = g.map.moodDef || null;
    this.fog = [];
    const rng = new RNG((g.seed ^ 0x51ed270b) >>> 0);
    for (let i = 0; i < 7; i++) this.fog.push({ x: rng.range(0, g.W), y: rng.range(0, g.H), r: rng.range(380, 760), vx: rng.range(-7, 7), vy: rng.range(-3, 3), a: rng.range(0.5, 1) });
    this.flash = 0; this.nextFlash = 6 + rng.range(0, 6);
  }

  // Tự điều chỉnh chất lượng theo thời gian vẽ trung bình, không cần công tắc.
  tick() {
    const t = now();
    if (this.lastT) {
      const dt = clamp(t - this.lastT, 1, 200);
      this.ema += (dt - this.ema) * 0.05;
      if (this.ema > 40) this.quality = Math.min(this.quality, 0.2);
      else if (this.ema > 26) this.quality = Math.min(this.quality, 0.5);
      if (this.ema < 19 && this.quality < 1) { this.goodFor += dt; if (this.goodFor > 6000) { this.quality = this.quality < 0.5 ? 0.5 : 1; this.goodFor = 0; } } else this.goodFor = 0;
    }
    this.lastT = t;
  }

  // ---------- nền ----------
  bakeChunk(g, cx, cy) {
    const cv = mkCanvas(CHUNK, CHUNK), ctx = cv.getContext('2d');
    const th = this.th, pal = this.pal;
    const rng = new RNG(((g.seed ^ Math.imul(cx + 1, 73856093) ^ Math.imul(cy + 1, 19349663)) >>> 0) || 1);
    ctx.fillStyle = th.ground || '#23261c';
    ctx.fillRect(0, 0, CHUNK, CHUNK);
    // đốm đất / cỏ / tro lớn, mờ
    const blotch = (col, n, rMin, rMax, a) => { for (let i = 0; i < n; i++) { const x = rng.range(-40, CHUNK + 40), y = rng.range(-40, CHUNK + 40), r = rng.range(rMin, rMax); const gr = ctx.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgba(col, a)); gr.addColorStop(1, rgba(col, 0)); ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); } };
    blotch(th.ground2 || '#2e3524', 7, 60, 150, 0.55);
    blotch(th.ground3 || '#1a1c14', 6, 50, 130, 0.5);
    // hạt nhiễu mịn
    for (let i = 0; i < 260; i++) { ctx.fillStyle = rng.next() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.08)'; ctx.fillRect(rng.range(0, CHUNK), rng.range(0, CHUNK), 1 + (rng.next() < 0.3 ? 1 : 0), 1); }
    // trang trí rải theo số lượng trên cả bản đồ, chia theo diện tích ô
    const share = (CHUNK * CHUNK) / (g.W * g.H);
    for (const [kind, count] of th.decor || []) {
      const n = Math.max(1, Math.round(count * share));
      for (let i = 0; i < n; i++) paintDecor(ctx, kind, rng.range(0, CHUNK), rng.range(0, CHUNK), rng, pal, th);
    }
    return cv;
  }

  chunk(g, cx, cy) {
    const k = cx + ',' + cy;
    let c = this.chunks.get(k);
    if (c) { this.chunks.delete(k); this.chunks.set(k, c); return c; } // làm mới thứ tự dùng
    c = this.bakeChunk(g, cx, cy);
    this.chunks.set(k, c);
    if (this.chunks.size > MAX_CHUNKS) this.chunks.delete(this.chunks.keys().next().value);
    return c;
  }

  drawGround(ctx, g, camX, camY, w, h) {
    this.ensure(g);
    ctx.fillStyle = this.th.ground || '#23261c';
    ctx.fillRect(0, 0, g.W, g.H);
    const x0 = Math.max(0, Math.floor(camX / CHUNK)), x1 = Math.min(Math.ceil(g.W / CHUNK) - 1, Math.floor((camX + w) / CHUNK));
    const y0 = Math.max(0, Math.floor(camY / CHUNK)), y1 = Math.min(Math.ceil(g.H / CHUNK) - 1, Math.floor((camY + h) / CHUNK));
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) ctx.drawImage(this.chunk(g, cx, cy), cx * CHUNK, cy * CHUNK);
    ctx.strokeStyle = '#5a2b2b'; ctx.lineWidth = 6; ctx.strokeRect(0, 0, g.W, g.H);
  }

  // ---------- vật cản ----------
  sprite(kind, variant, layer) {
    const key = `${this.biome}|${kind}|${variant}|${layer}`;
    let s = this.sprites.get(key);
    if (s) return s;
    const size = R0 * 6, cv = mkCanvas(size, size), ctx = cv.getContext('2d');
    ctx.translate(size / 2, size / 2);
    const rng = new RNG(((variant + 1) * 2654435761 + kind.length * 97 + this.biome.length * 31) >>> 0 || 1);
    const pal = this.pal;
    if (kind === 'grave') paintGrave(ctx, pal, variant, rng);
    else if (kind === 'tree') paintTree(ctx, pal, TREES[this.biome]?.[variant % TREES[this.biome].length] || 'dead', layer, rng);
    else if (kind === 'rock') paintRock(ctx, pal, variant, rng, this.biome);
    else if (kind === 'ruin') paintRuin(ctx, pal, variant, rng);
    else if (kind === 'boneheap') paintBones(ctx, pal, variant, rng);
    else if (kind === 'reed') paintReed(ctx, pal, variant, rng);
    s = { cv, half: size / 2 };
    this.sprites.set(key, s);
    return s;
  }

  drawPool(ctx, o, t) {
    const pal = this.pal, ry = o.r * 0.92, rot = o.seed * 3;
    ctx.fillStyle = pal.water;
    ctx.beginPath(); ctx.ellipse(o.x, o.y, o.r, ry, rot, 0, TAU); ctx.fill();
    ctx.fillStyle = rgba('#000000', 0.22);
    ctx.beginPath(); ctx.ellipse(o.x, o.y, o.r * 0.7, ry * 0.7, rot, 0, TAU); ctx.fill();
    ctx.strokeStyle = pal.rim; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(o.x, o.y, o.r, ry, rot, 0, TAU); ctx.stroke();
    for (let i = 0; i < 2; i++) { // gợn nước loang ra
      const k = (t * 0.25 + i * 0.5 + o.seed) % 1;
      ctx.strokeStyle = rgba('#ffffff', 0.14 * (1 - k)); ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.ellipse(o.x + Math.sin(o.seed * 40) * o.r * 0.2, o.y + Math.cos(o.seed * 30) * o.r * 0.2, o.r * (0.2 + k * 0.6), ry * (0.2 + k * 0.6), rot, 0, TAU); ctx.stroke();
    }
    if (this.biome === 'swamp') { // lá súng
      ctx.fillStyle = rgba(pal.leaf, 0.85);
      for (let i = 0; i < Math.min(9, Math.round(o.r / 12)); i++) { const a = o.seed * 20 + i * 2.4, d = o.r * (0.25 + ((i * 37) % 10) / 16); ctx.beginPath(); ctx.ellipse(o.x + Math.cos(a) * d, o.y + Math.sin(a) * d * 0.9, 7, 5, a, 0, TAU); ctx.fill(); }
    } else if (this.biome === 'ash') { // hố nhựa đen có ánh lửa
      ctx.fillStyle = rgba('#ff7a2a', 0.18 + 0.1 * Math.sin(t * 2 + o.seed * 9));
      ctx.beginPath(); ctx.ellipse(o.x - o.r * 0.2, o.y - o.r * 0.1, o.r * 0.28, ry * 0.2, rot, 0, TAU); ctx.fill();
    } else if (this.biome === 'ice') { // băng đen nứt trắng
      ctx.strokeStyle = rgba('#dff2ff', 0.4); ctx.lineWidth = 1.2; ctx.beginPath();
      for (let i = 0; i < 4; i++) { const a = o.seed * 10 + i * 1.6; ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + Math.cos(a) * o.r * 0.9, o.y + Math.sin(a) * o.r * 0.8); }
      ctx.stroke();
    }
  }

  // tall=false: vật cản dưới quái và người; tall=true: tán cây trên đầu
  drawObstacles(ctx, g, tall, vis) {
    this.ensure(g);
    for (const o of g.obstacles) {
      if (!vis(o.x, o.y, o.r + 40)) continue;
      if (o.kind === 'swamp') { if (!tall) this.drawPool(ctx, o, g.time); continue; }
      const n = VARIANTS[o.kind];
      const variant = o.kind === 'tree' ? Math.floor(o.seed * 6) : Math.floor(o.seed * (n || 1)) % (n || 1);
      const layer = o.kind === 'tree' ? (tall ? 'top' : 'base') : 'base';
      if (o.kind !== 'tree' && tall) continue;
      const s = this.sprite(o.kind, variant, layer);
      const k = o.r / R0 * (o.kind === 'grave' ? 1 : 1);
      ctx.drawImage(s.cv, o.x - s.half * k, o.y - s.half * k, s.half * 2 * k, s.half * 2 * k);
    }
  }

  // ---------- khí quyển (toạ độ màn hình, vẽ sau khi khôi phục camera) ----------
  // Đốm sáng mềm vẽ sẵn theo màu: dùng cho sương và hạt phát sáng, tránh tạo gradient mới mỗi khung hình.
  soft(col, size = 64) {
    const key = `${col}|${size}`;
    let cv = this.softs.get(key);
    if (cv) return cv;
    cv = mkCanvas(size, size);
    const c = cv.getContext('2d'), gr = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    gr.addColorStop(0, rgba(col, 1)); gr.addColorStop(1, rgba(col, 0));
    c.fillStyle = gr; c.fillRect(0, 0, size, size);
    this.softs.set(key, cv);
    return cv;
  }

  vignette(w, h, strength) {
    const key = `${w}x${h}|${strength}`;
    if (this.vigKey === key && this.vig) return this.vig;
    const cv = mkCanvas(w, h), c = cv.getContext('2d');
    const gr = c.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.hypot(w, h) * 0.55);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${strength})`);
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    this.vigKey = key; return (this.vig = cv);
  }

  nightLight(w, h, L) {
    const key = `${w}x${h}|${L.radius}|${L.dark}`;
    if (this.lightKey === key && this.lightCv) return this.lightCv;
    const cv = mkCanvas(w, h), c = cv.getContext('2d');
    const gr = c.createRadialGradient(w / 2, h / 2, L.radius * 0.18, w / 2, h / 2, L.radius);
    gr.addColorStop(0, 'rgba(4,6,20,0)'); gr.addColorStop(1, `rgba(4,6,20,${L.dark})`);
    c.fillStyle = gr; c.fillRect(0, 0, w, h);
    this.lightKey = key; return (this.lightCv = cv);
  }

  spawnPart(g, camX, camY, w, h, rng, kind) {
    const P = PARTS[kind] || PARTS.dust;
    this.parts.push({ x: camX + rng.range(-60, w + 60), y: camY + rng.range(-60, h + 60), vx: rng.range(P.vx[0], P.vx[1]), vy: rng.range(P.vy[0], P.vy[1]), s: rng.range(P.size[0], P.size[1]), ph: rng.range(0, TAU), kind, life: rng.range(6, 14) });
  }

  drawAtmosphere(ctx, g, w, h, camX, camY, dt) {
    this.ensure(g);
    this.tick();
    dt = clamp(dt || 1 / 60, 0, 0.1);
    this.t += dt;
    const M = this.mood, th = this.th, q = this.quality;
    if (!M) return;
    const rng = this.rng || (this.rng = new RNG(12345));
    ctx.save();
    // sương trôi (toạ độ thế giới, vẽ ở dạng đốm mềm)
    if (q >= 0.5 && M.fog > 0) {
      for (const f of this.fog) {
        f.x += f.vx * dt; f.y += f.vy * dt;
        if (f.x < -f.r) f.x = g.W + f.r; if (f.x > g.W + f.r) f.x = -f.r;
        if (f.y < -f.r) f.y = g.H + f.r; if (f.y > g.H + f.r) f.y = -f.r;
        const sx = f.x - camX, sy = f.y - camY;
        if (sx + f.r < 0 || sx - f.r > w || sy + f.r < 0 || sy - f.r > h) continue;
        ctx.globalAlpha = clamp(0.2 * M.fog * f.a, 0, 0.5);
        ctx.drawImage(this.soft(th.fogColor || '#8fa08a', 128), sx - f.r, sy - f.r, f.r * 2, f.r * 2);
      }
      ctx.globalAlpha = 1;
    }
    // hạt bay theo vùng
    const kind = th.particle || 'dust';
    const target = Math.round(46 * (M.particles || 1) * q);
    for (let i = 0; i < 4 && this.parts.length < target; i++) this.spawnPart(g, camX, camY, w, h, rng, kind);
    const P = PARTS[kind] || PARTS.dust;
    const glow = P.glow ? this.soft(P.col, 32) : null;
    if (P.glow) ctx.globalCompositeOperation = 'lighter';
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.life -= dt; p.ph += dt * P.sway;
      p.x += (p.vx + Math.sin(p.ph) * 12 * P.sway) * dt; p.y += (p.vy + Math.cos(p.ph * 0.8) * 6 * P.sway) * dt;
      const sx = p.x - camX, sy = p.y - camY;
      if (p.life <= 0 || sx < -80 || sx > w + 80 || sy < -80 || sy > h + 80 || this.parts.length > target + 8) { this.parts.splice(i, 1); continue; }
      const a = clamp(Math.min(p.life, 1.5) / 1.5, 0, 1) * (P.glow ? 0.55 + 0.45 * Math.sin(p.ph * 2.2) : 0.7);
      if (P.glow) {
        ctx.globalAlpha = a;
        ctx.drawImage(glow, sx - p.s * 4, sy - p.s * 4, p.s * 8, p.s * 8);
      } else { ctx.globalAlpha = 1; ctx.fillStyle = rgba(P.col, a); ctx.fillRect(sx, sy, p.s, p.s); }
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    // tông màu và vignette
    if (M.tintAlpha > 0) { ctx.fillStyle = rgba(M.tint, M.tintAlpha); ctx.fillRect(0, 0, w, h); }
    ctx.drawImage(this.vignette(w, h, M.vignette), 0, 0);
    if (M.light && q >= 0.5) ctx.drawImage(this.nightLight(w, h, M.light), 0, 0);
    // thời tiết
    if (M.weather && q >= 0.5) this.drawWeather(ctx, w, h, dt, th.weather || 'rain', q);
    // sét (chỉ màn có cờ lightning): loé nhẹ, thưa
    if (th.lightning) {
      this.nextFlash -= dt;
      if (this.nextFlash <= 0) { this.flash = 1; this.nextFlash = 7 + rng.range(0, 8); }
      if (this.flash > 0) { ctx.fillStyle = `rgba(210,225,255,${0.28 * this.flash})`; ctx.fillRect(0, 0, w, h); this.flash = Math.max(0, this.flash - dt * 5); }
    }
    ctx.restore();
  }

  drawWeather(ctx, w, h, dt, type, q) {
    const n = Math.round((type === 'rain' ? 110 : type === 'dust' ? 50 : 90) * q);
    while (this.rain.length < n) this.rain.push({ x: Math.random() * w, y: Math.random() * h, v: 0.7 + Math.random() * 0.6, l: 0.5 + Math.random() * 0.8 });
    if (this.rain.length > n) this.rain.length = n;
    ctx.lineWidth = type === 'rain' ? 1.2 : 1.6; ctx.lineCap = 'round';
    ctx.strokeStyle = type === 'rain' ? 'rgba(180,205,230,0.35)' : type === 'dust' ? 'rgba(200,170,120,0.30)' : 'rgba(150,140,135,0.35)';
    ctx.beginPath();
    for (const r of this.rain) {
      const vx = type === 'rain' ? -120 : type === 'dust' ? 520 : 260, vy = type === 'rain' ? 720 : type === 'dust' ? 40 : 300;
      r.x += vx * r.v * dt; r.y += vy * r.v * dt;
      if (r.y > h + 20 || r.x < -40 || r.x > w + 40) { r.x = type === 'dust' ? -30 : Math.random() * (w + 80) - 20; r.y = type === 'dust' ? Math.random() * h : -20; }
      const k = 0.03 * r.l * 1.0;
      ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - vx * r.v * k, r.y - vy * r.v * k);
    }
    ctx.stroke();
  }
}

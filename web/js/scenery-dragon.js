// Grandmaster Go – scenery: Dragon's Peak (龍) – a storm above a sea of clouds
// where an Eastern dragon coils around its glowing pearl.
import { rng, n, poly, smooth, cloud, lin, rad, blurFilter, glowSprite, W, H } from './scenery-lib.js';
import { Motes, Fireworks } from './scenery-fx.js';

// ---------------- static art ----------------

/** Jagged rock spire. Returns {d, lit} path data. */
function spire(r, x, base, w, h, lean = 0) {
  const L = [], R = [];
  const steps = 14;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const y = base - h * u;
    const half = (w / 2) * Math.pow(1 - u, 0.75) + 4;
    const cx = x + lean * u * u;
    const jag = () => (r() - 0.5) * half * 0.35;
    L.push([cx - half + jag(), y + (r() - 0.5) * 14]);
    R.push([cx + half + jag(), y + (r() - 0.5) * 14]);
  }
  const tip = [x + lean + r.range(-6, 6), base - h - r.range(10, 30)];
  const d = poly([...L, tip, ...R.reverse()]);
  // lit left faces: a narrower band along the left edge
  const lit = poly([...L, tip, ...L.slice().reverse().map(([px, py], i) => [px + (w / 2) * 0.35 * Math.pow(1 - (L.length - 1 - i) / steps, 0.8), py + 6])]);
  return { d, lit, L, tip };
}

let spireId = 0;
function spireArt(r, P, x, base, w, h, lean, fill, litc, op = 1) {
  const { d, lit, L } = spire(r, x, base, w, h, lean);
  const id = `${P}-sp${spireId++}`;
  let s = `<g opacity="${op}"><path d="${d}" fill="${fill}"/>`;
  let fac = '';
  // faceted rock planes
  for (let i = 0; i < L.length - 2; i += 1) {
    const u = i / (L.length - 1);
    const cx = x + lean * u * u + r.range(-0.15, 0.2) * w * (1 - u);
    const [ax, ay] = L[i], [bx, by] = L[Math.min(L.length - 1, i + r.int(1, 3))];
    const tone = r();
    fac += `<path d="M${n(ax)} ${n(ay)}L${n(bx)} ${n(by)}L${n(cx + r.range(-20, 20))} ${n((ay + by) / 2 + r.range(-30, 10))}Z" fill="${tone < 0.6 ? litc : '#000'}" opacity="${n(tone < 0.6 ? r.range(0.25, 0.6) : r.range(0.15, 0.35))}"/>`;
    const rx = x + lean * u * u + (w / 2) * Math.pow(1 - u, 0.75);
    fac += `<path d="M${n(cx)} ${n(ay)}L${n(rx)} ${n(ay + r.range(-10, 10))}L${n(rx - r.range(10, 40))} ${n(ay - r.range(30, 70))}Z" fill="#000" opacity="${n(r.range(0.1, 0.3))}"/>`;
  }
  s += `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})"><path d="${lit}" fill="${litc}" opacity="0.4"/>${fac}</g>`;
  // cracks and strata
  for (let i = 0; i < 10; i++) {
    const u = r.range(0.05, 0.85), y = base - h * u, half = (w / 2) * Math.pow(1 - u, 0.75);
    s += `<path d="M${n(x - half * r.range(0.2, 0.9))} ${n(y)}l${n(r.range(10, 40))} ${n(r.range(-8, 8))}l${n(r.range(5, 30))} ${n(r.range(4, 18))}" stroke="#05080d" stroke-width="${n(r.range(1, 2.5))}" fill="none" opacity="0.6"/>`;
  }
  // tiny gnarled pines on ledges
  for (let i = 0; i < 3; i++) {
    const [px, py] = L[r.int(3, L.length - 4)];
    s += `<path d="M${n(px + 6)} ${n(py)}q-10 -8 -22 -10" stroke="#06090c" stroke-width="2.5" fill="none"/><ellipse cx="${n(px - 18)}" cy="${n(py - 12)}" rx="14" ry="5" fill="#0a1512"/><ellipse cx="${n(px - 8)}" cy="${n(py - 18)}" rx="10" ry="4" fill="#0a1512"/>`;
  }
  return s + '</g>';
}

function pagodaOnPeak(x, base) {
  let s = '';
  let y = base;
  for (let i = 0; i < 4; i++) {
    const w = 64 - i * 11, h = 20;
    s += `<rect x="${n(x - w * 0.3)}" y="${n(y - h)}" width="${n(w * 0.6)}" height="${h}" fill="#0b0f16"/>`;
    s += `<rect x="${n(x - w * 0.18)}" y="${n(y - h + 6)}" width="${n(w * 0.36)}" height="7" fill="#ffb050" opacity="0.85"/>`;
    y -= h;
    s += `<path d="M${n(x - w * 0.62)} ${n(y + 3)}Q${n(x - w * 0.3)} ${n(y - 1)} ${n(x - w * 0.2)} ${n(y - 9)}L${n(x + w * 0.2)} ${n(y - 9)}Q${n(x + w * 0.3)} ${n(y - 1)} ${n(x + w * 0.62)} ${n(y + 3)}Z" fill="#0b0f16"/>`;
    y -= 9;
  }
  s += `<path d="M${n(x)} ${n(y)}v-34" stroke="#0b0f16" stroke-width="3"/>`;
  // banner
  s += `<path d="M${n(x + 34)} ${n(base)}V${n(base - 110)}" stroke="#0b0f16" stroke-width="3"/><path d="M${n(x + 35)} ${n(base - 108)}h26l-4 30l4 30h-26z" fill="#b23a2e"/>`;
  return s;
}

function cloudBand(r, y, count, w, h, fill, op) {
  let s = '';
  for (let i = 0; i < count; i++) {
    const x = -200 + (i / count) * (W + 400) + r.range(-60, 60);
    s += `<path d="${cloud(r, x, y + r.range(-20, 20), w * r.range(0.7, 1.3), h * r.range(0.7, 1.3), 7)}" fill="${fill}" opacity="${op}"/>`;
  }
  return s;
}

// ---------------- the dragon ----------------

const BODY_L = 1520;
const N = 96;

function pathAt(th) {
  return [960 + 850 * Math.cos(th) + 50 * Math.cos(3 * th + 1), 500 + 360 * Math.sin(th) + 60 * Math.sin(2 * th + 0.5)];
}

function scalePattern(c) {
  const tile = document.createElement('canvas');
  tile.width = 64; tile.height = 48;
  const x = tile.getContext('2d');
  x.fillStyle = '#123f3a';
  x.fillRect(0, 0, 64, 48);
  const draw = (cx, cy) => {
    const g = x.createRadialGradient(cx, cy - 10, 2, cx, cy - 4, 18);
    g.addColorStop(0, '#4fb3a0');
    g.addColorStop(0.6, '#1f6f63');
    g.addColorStop(1, '#0d2f2b');
    x.fillStyle = g;
    x.beginPath();
    x.arc(cx, cy - 8, 16, 0, Math.PI);
    x.fill();
    x.strokeStyle = 'rgba(232,196,120,0.75)';
    x.lineWidth = 1.6;
    x.beginPath();
    x.arc(cx, cy - 8, 16, 0.15, Math.PI - 0.15);
    x.stroke();
  };
  for (const [cx, cy] of [[0, 24], [32, 24], [64, 24], [16, 48], [48, 48], [16, 0], [48, 0]]) draw(cx, cy);
  const p = c.createPattern(tile, 'repeat');
  if (p.setTransform) p.setTransform(new DOMMatrix([0.5, 0, 0, 0.5, 0, 0]));
  return p;
}

class Dragon {
  constructor() {
    this.th = -1.0;
    this.speed = 0.085;
    this.pattern = null;
    this.glow = glowSprite('#9ff6ee', 128);
    this.glowGold = glowSprite('#ffd27a', 96);
    this.flare = 0;
    this.lit = 0;
  }
  spine(t) {
    // sample the loop behind the head, then resample by arc length
    const raw = [];
    let th = this.th;
    let acc = 0;
    let prev = pathAt(th);
    raw.push([prev[0], prev[1], 0]);
    while (acc < BODY_L + 20) {
      th -= 0.004;
      const p = pathAt(th);
      acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]);
      raw.push([p[0], p[1], acc]);
      prev = p;
    }
    const pts = [];
    let j = 0;
    for (let i = 0; i < N; i++) {
      const d = (i / (N - 1)) * BODY_L;
      while (j < raw.length - 2 && raw[j + 1][2] < d) j++;
      const a = raw[j], b = raw[j + 1];
      const u = (d - a[2]) / (b[2] - a[2] || 1);
      pts.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]);
    }
    // serpentine undulation
    const out = pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(N - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const l = Math.hypot(dx, dy) || 1;
      dx /= l; dy /= l;
      const u = i / (N - 1);
      const wv = Math.sin(i * 0.2 - t * 2.0) * 42 * Math.min(1, u * 4);
      return [p[0] - dy * wv, p[1] + dx * wv];
    });
    return out;
  }
  width(u) {
    const m = 74;
    if (u < 0.06) return m * (0.62 + (u / 0.06) * 0.2);
    if (u < 0.28) return m * (0.82 + ((u - 0.06) / 0.22) * 0.18);
    return m * Math.max(0.08, 1 - ((u - 0.28) / 0.72) * 0.94);
  }
  draw(c, t, dt) {
    if (!this.pattern) this.pattern = scalePattern(c);
    this.th += this.speed * dt;
    this.flare = Math.max(0, this.flare - dt * 0.6);
    this.lit = Math.max(0, this.lit - dt * 2.5);
    const sp = this.spine(t);
    // normals & side (belly = side facing down on average)
    const nor = sp.map((p, i) => {
      const a = sp[Math.max(0, i - 1)], b = sp[Math.min(N - 1, i + 1)];
      let dx = b[0] - a[0], dy = b[1] - a[1];
      const l = Math.hypot(dx, dy) || 1;
      return [dy / l, -dx / l]; // points to one side
    });
    let avg = 0;
    for (let i = 0; i < 30; i++) avg += nor[i][1];
    const bs = avg < 0 ? -1 : 1; // multiply normal → belly side (downwards)
    const side = (i, k) => [sp[i][0] + nor[i][0] * bs * k, sp[i][1] + nor[i][1] * bs * k];
    const Lb = [], Lback = [];
    for (let i = 0; i < N; i++) {
      const w = this.width(i / (N - 1)) / 2;
      Lb.push(side(i, w));
      Lback.push(side(i, -w));
    }
    // --- far-side legs (behind body)
    this.legs(c, sp, nor, bs, t, true);
    // --- back fins (dorsal spikes)
    for (let i = 3; i < N - 4; i += 2) {
      const u = i / (N - 1);
      const w = this.width(u) / 2;
      const fh = (30 - u * 18) * (1 + 0.15 * Math.sin(t * 3 + i));
      const a = side(i, -w + 4), b = side(i + 2, -w + 4);
      const tipBase = side(i + 3, -w - fh);
      c.fillStyle = i % 4 === 1 ? '#c2412f' : '#8f2a20';
      c.beginPath();
      c.moveTo(a[0], a[1]);
      c.quadraticCurveTo((a[0] + tipBase[0]) / 2, (a[1] + tipBase[1]) / 2 - 2, tipBase[0], tipBase[1]);
      c.lineTo(b[0], b[1]);
      c.closePath();
      c.fill();
    }
    // --- body
    const body = new Path2D();
    body.moveTo(Lback[0][0], Lback[0][1]);
    for (let i = 1; i < N; i++) body.lineTo(Lback[i][0], Lback[i][1]);
    for (let i = N - 1; i >= 0; i--) body.lineTo(Lb[i][0], Lb[i][1]);
    body.closePath();
    c.fillStyle = this.pattern;
    c.fill(body);
    // back highlight & belly shadow along the body
    c.lineCap = 'round';
    c.lineJoin = 'round';
    c.strokeStyle = 'rgba(140,240,220,0.18)';
    c.lineWidth = 10;
    c.beginPath();
    for (let i = 2; i < N - 6; i++) { const p = side(i, -this.width(i / (N - 1)) * 0.25); if (i === 2) c.moveTo(p[0], p[1]); else c.lineTo(p[0], p[1]); }
    c.stroke();
    // belly plates
    const bellyO = [], bellyI = [];
    for (let i = 0; i < N - 3; i++) {
      const w = this.width(i / (N - 1)) / 2;
      bellyO.push(side(i, w * 0.98));
      bellyI.push(side(i, w * 0.38));
    }
    c.fillStyle = '#d8b46a';
    c.beginPath();
    c.moveTo(bellyO[0][0], bellyO[0][1]);
    for (const p of bellyO) c.lineTo(p[0], p[1]);
    for (let i = bellyI.length - 1; i >= 0; i--) c.lineTo(bellyI[i][0], bellyI[i][1]);
    c.closePath();
    c.fill();
    c.strokeStyle = '#8a6428';
    c.lineWidth = 1.6;
    c.beginPath();
    for (let i = 1; i < bellyO.length; i += 2) { c.moveTo(bellyI[i][0], bellyI[i][1]); c.lineTo(bellyO[i][0], bellyO[i][1]); }
    c.stroke();
    c.strokeStyle = '#06130f';
    c.lineWidth = 2.4;
    c.stroke(body);
    // tail tuft
    this.tail(c, sp, nor, bs, t);
    // --- pearl + near legs
    this.legs(c, sp, nor, bs, t, false);
    // --- head
    this.head(c, sp, nor, bs, t);
    // lightning light-up
    if (this.lit > 0.01) {
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = this.lit * 0.35;
      c.fillStyle = '#bfe8ff';
      c.fill(body);
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
    }
  }
  pearlPos(sp, nor, bs, t) {
    const i = 9;
    const p = [sp[i][0] + nor[i][0] * bs * 95, sp[i][1] + nor[i][1] * bs * 95];
    const a = sp[2], b = sp[i];
    const dx = a[0] - b[0], dy = a[1] - b[1], l = Math.hypot(dx, dy) || 1;
    return [p[0] + (dx / l) * 40, p[1] + (dy / l) * 40 + Math.sin(t * 1.3) * 6];
  }
  legs(c, sp, nor, bs, t, far) {
    const pearl = this.pearlPos(sp, nor, bs, t);
    const spots = far ? [[17, 0.4], [58, 2.1]] : [[19, 0], [60, 1.6]];
    for (const [i, ph] of spots) {
      const u = i / (N - 1);
      const w = this.width(u) / 2;
      const base = [sp[i][0] + nor[i][0] * bs * w * 0.6, sp[i][1] + nor[i][1] * bs * w * 0.6];
      const a = sp[Math.max(0, i - 3)], b = sp[i + 3];
      let fx = a[0] - b[0], fy = a[1] - b[1];
      const fl = Math.hypot(fx, fy) || 1; fx /= fl; fy /= fl; // forward
      const dn = [nor[i][0] * bs, nor[i][1] * bs]; // downward (belly side)
      const sw = Math.sin(t * 1.6 + ph);
      let elbow = [base[0] - fx * 30 + dn[0] * 55, base[1] - fy * 30 + dn[1] * 55];
      let paw = [elbow[0] + fx * (50 + sw * 14) + dn[0] * 40, elbow[1] + fy * (50 + sw * 14) + dn[1] * 40];
      if (!far && i === 19) { // the front leg clutches the pearl
        paw = [pearl[0] - dn[0] * 18, pearl[1] - dn[1] * 18];
        elbow = [(base[0] + paw[0]) / 2 - fx * 30 + dn[0] * 30, (base[1] + paw[1]) / 2 - fy * 30 + dn[1] * 30];
      }
      c.lineCap = 'round';
      c.strokeStyle = far ? '#0d2e2a' : '#1d5c52';
      c.lineWidth = far ? 24 : 30;
      c.beginPath(); c.moveTo(base[0], base[1]); c.quadraticCurveTo(elbow[0], elbow[1], paw[0], paw[1]); c.stroke();
      c.strokeStyle = far ? '#5a4020' : '#d8b46a';
      c.lineWidth = far ? 8 : 11;
      c.beginPath(); c.moveTo(base[0] + dn[0] * 8, base[1] + dn[1] * 8); c.quadraticCurveTo(elbow[0] + dn[0] * 6, elbow[1] + dn[1] * 6, paw[0], paw[1]); c.stroke();
      // elbow flame tufts
      c.strokeStyle = far ? '#6a1e16' : '#c2412f';
      c.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        c.beginPath();
        c.moveTo(elbow[0], elbow[1]);
        c.quadraticCurveTo(elbow[0] - fx * 20 + dn[0] * (4 + k * 6), elbow[1] - fy * 20 + dn[1] * (4 + k * 6), elbow[0] - fx * (34 + k * 6) + dn[0] * (k * 10 - 6) + Math.sin(t * 3 + k) * 4, elbow[1] - fy * (34 + k * 6) + dn[1] * (k * 10 - 6));
        c.stroke();
      }
      // claws (4 talons)
      c.strokeStyle = far ? '#8a7a50' : '#f3e3b0';
      c.lineWidth = 4;
      for (let k = -1.5; k <= 1.5; k += 1) {
        const ang = Math.atan2(dn[1], dn[0]) + k * 0.45 + (far ? 0 : Math.sin(t * 2) * 0.05);
        const cx = paw[0] + Math.cos(ang) * 16, cy = paw[1] + Math.sin(ang) * 16;
        c.beginPath();
        c.moveTo(paw[0], paw[1]);
        c.quadraticCurveTo(cx, cy, cx + Math.cos(ang + 1.2) * 9, cy + Math.sin(ang + 1.2) * 9);
        c.stroke();
      }
    }
    if (!far) {
      // the flaming pearl
      const [px, py] = pearl;
      const pul = 1 + 0.08 * Math.sin(t * 3) + this.flare * 0.8;
      c.globalCompositeOperation = 'lighter';
      c.globalAlpha = 0.55 + this.flare * 0.4;
      c.drawImage(this.glow, px - 110 * pul, py - 110 * pul, 220 * pul, 220 * pul);
      c.globalAlpha = 0.5;
      // swirling flame wisps around the pearl
      for (let k = 0; k < 6; k++) {
        const a = t * 1.4 + k * 1.047;
        c.drawImage(this.glowGold, px + Math.cos(a) * 30 - 18, py + Math.sin(a) * 30 - 18, 36, 36);
      }
      c.globalAlpha = 1;
      c.globalCompositeOperation = 'source-over';
      const g = c.createRadialGradient(px - 7, py - 8, 2, px, py, 26);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.4, '#d8fff8');
      g.addColorStop(1, '#3fbfb0');
      c.fillStyle = g;
      c.beginPath(); c.arc(px, py, 24, 0, Math.PI * 2); c.fill();
      // claw over the pearl
      c.strokeStyle = '#f3e3b0';
      c.lineWidth = 4;
      c.beginPath(); c.arc(px, py, 26, -2.4, -0.7); c.stroke();
    }
  }
  tail(c, sp, nor, bs, t) {
    const i = N - 1, p = sp[i], q = sp[i - 4];
    const a = Math.atan2(p[1] - q[1], p[0] - q[0]);
    c.save();
    c.translate(p[0], p[1]);
    c.rotate(a);
    c.scale(1, bs);
    for (let k = 0; k < 7; k++) {
      const s = (k - 3) / 3;
      const len = 70 + (1 - Math.abs(s)) * 40;
      c.strokeStyle = k % 2 ? '#c2412f' : '#e8743a';
      c.lineWidth = 6 - Math.abs(s) * 2;
      c.beginPath();
      c.moveTo(-4, 0);
      c.quadraticCurveTo(len * 0.5, s * 30 + Math.sin(t * 3 + k) * 8, len, s * 50 + Math.sin(t * 2.4 + k) * 14);
      c.stroke();
    }
    c.restore();
  }
  head(c, sp, nor, bs, t) {
    const p = sp[0], q = sp[3];
    const ang = Math.atan2(p[1] - q[1], p[0] - q[0]);
    const roar = this.flare;
    c.save();
    c.translate(p[0], p[1]);
    c.rotate(ang);
    c.scale(1.25, 1.25 * bs);
    // mane (behind head): flame-shaped locks that ripple in the wind
    for (let k = 0; k < 13; k++) {
      const s0 = k / 12;
      const len = 100 + Math.sin(k * 2.1) * 34;
      const y0 = -26 + s0 * 46;
      const wob = Math.sin(t * 2.1 + k * 0.8);
      const ex = -len - 20, ey = y0 * 1.6 + 10 + wob * 18;
      const mx = -len * 0.5, my = y0 * 1.2 - 12 + Math.sin(t * 2.5 + k) * 10;
      const th = 9 - s0 * 3;
      c.fillStyle = k % 3 === 0 ? '#e8743a' : k % 3 === 1 ? '#b8322a' : '#f1d9a0';
      c.beginPath();
      c.moveTo(-4, y0 - th);
      c.quadraticCurveTo(mx, my - th, ex, ey);
      c.quadraticCurveTo(mx + 10, my + th, -4, y0 + th);
      c.closePath();
      c.fill();
    }
    // antlers
    c.strokeStyle = '#e9dcb4';
    c.lineCap = 'round';
    for (const [ox, oy, sc] of [[-4, -30, 1], [6, -28, 0.85]]) {
      c.lineWidth = 7 * sc;
      c.beginPath();
      c.moveTo(ox, oy);
      c.quadraticCurveTo(ox - 30 * sc, oy - 30 * sc, ox - 70 * sc, oy - 48 * sc);
      c.moveTo(ox - 28 * sc, oy - 22 * sc);
      c.quadraticCurveTo(ox - 30 * sc, oy - 44 * sc, ox - 20 * sc, oy - 60 * sc);
      c.moveTo(ox - 52 * sc, oy - 38 * sc);
      c.quadraticCurveTo(ox - 58 * sc, oy - 58 * sc, ox - 50 * sc, oy - 72 * sc);
      c.stroke();
    }
    // lower jaw (opens with roar)
    const jaw = 0.12 + 0.06 * Math.sin(t * 0.9) + roar * 0.35;
    c.save();
    c.translate(30, 10);
    c.rotate(jaw);
    c.fillStyle = '#7a1a14';
    c.beginPath(); c.moveTo(0, -4); c.lineTo(70, -2); c.lineTo(70, 6); c.lineTo(0, 8); c.fill();
    c.fillStyle = '#185a50';
    c.beginPath();
    c.moveTo(-6, 0); c.quadraticCurveTo(40, 4, 76, 2); c.quadraticCurveTo(80, 12, 66, 16); c.quadraticCurveTo(30, 22, -4, 16); c.closePath();
    c.fill();
    c.fillStyle = '#d8b46a';
    c.beginPath(); c.moveTo(0, 12); c.quadraticCurveTo(36, 18, 66, 14); c.lineTo(60, 18); c.quadraticCurveTo(30, 24, 0, 18); c.fill();
    c.fillStyle = '#fff8e8';
    for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(14 + k * 10, 2); c.lineTo(18 + k * 10, -6); c.lineTo(22 + k * 10, 2); c.fill(); }
    // beard
    c.strokeStyle = '#f1d9a0';
    c.lineWidth = 3;
    for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(10 + k * 9, 18); c.quadraticCurveTo(0 + k * 6, 40, -14 + k * 4 + Math.sin(t * 2 + k) * 6, 58 + k * 3); c.stroke(); }
    c.restore();
    // skull & upper jaw
    const g = c.createLinearGradient(0, -36, 0, 16);
    g.addColorStop(0, '#2f8f80');
    g.addColorStop(0.6, '#1d6a5e');
    g.addColorStop(1, '#0f3a34');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-24, -26);
    c.quadraticCurveTo(10, -44, 40, -30);
    c.quadraticCurveTo(70, -24, 96, -20);
    c.quadraticCurveTo(116, -16, 114, -2);
    c.quadraticCurveTo(110, 8, 96, 8);
    c.lineTo(30, 10);
    c.quadraticCurveTo(4, 24, -22, 16);
    c.quadraticCurveTo(-34, -4, -24, -26);
    c.fill();
    c.strokeStyle = '#06130f';
    c.lineWidth = 2;
    c.stroke();
    // upper teeth
    c.fillStyle = '#fff8e8';
    for (let k = 0; k < 6; k++) { c.beginPath(); c.moveTo(40 + k * 10, 8); c.lineTo(44 + k * 10, 17); c.lineTo(48 + k * 10, 8); c.fill(); }
    c.beginPath(); c.moveTo(92, 6); c.lineTo(96, 22); c.lineTo(100, 6); c.fill();
    // snout ridge scales
    c.strokeStyle = 'rgba(232,196,120,0.7)';
    c.lineWidth = 1.5;
    for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(50 + k * 12, -24 + k * 1.2, 7, Math.PI * 0.1, Math.PI * 0.9); c.stroke(); }
    // nostril curl
    c.strokeStyle = '#06130f';
    c.lineWidth = 2.5;
    c.beginPath(); c.arc(102, -10, 5, 0.5, 5.5); c.stroke();
    // brow ridge (flame)
    c.fillStyle = '#c2412f';
    c.beginPath();
    c.moveTo(14, -30); c.quadraticCurveTo(30, -52, 54, -38); c.quadraticCurveTo(40, -40, 34, -30); c.quadraticCurveTo(24, -36, 14, -30);
    c.fill();
    // eye
    c.globalCompositeOperation = 'lighter';
    c.globalAlpha = 0.6 + roar * 0.4;
    c.drawImage(this.glowGold, 18, -40, 36, 36);
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#ffe27a';
    c.beginPath(); c.ellipse(36, -22, 9, 6, -0.2, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1a0a04';
    c.beginPath(); c.ellipse(37, -22, 2.2, 5.5, -0.2, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff';
    c.beginPath(); c.arc(33, -24, 1.6, 0, Math.PI * 2); c.fill();
    // cheek fin
    c.fillStyle = '#c2412f';
    c.beginPath(); c.moveTo(-6, 6); c.quadraticCurveTo(-30, 10, -48, 30); c.quadraticCurveTo(-24, 22, -2, 18); c.fill();
    // whiskers (long barbels)
    for (const [sx, sy, ph, dir] of [[104, -6, 0, -1], [100, 2, 1.7, 1]]) {
      let px = sx, py = sy;
      for (let k = 1; k <= 22; k++) {
        const nx = sx - k * 9 + 30, ny = sy + dir * k * 3.2 + Math.sin(t * 2.2 + ph - k * 0.35) * k * 1.4 - k * k * 0.05 * dir;
        c.strokeStyle = '#f1d9a0';
        c.lineWidth = Math.max(0.6, 3.6 - k * 0.15);
        c.beginPath(); c.moveTo(px, py); c.lineTo(nx, ny); c.stroke();
        px = nx; py = ny;
      }
    }
    c.restore();
  }
}

// ---------------- lightning ----------------

function bolt(r, x0, y0, x1, y1, rough, depth, out) {
  if (depth === 0) { out.push([x0, y0, x1, y1]); return; }
  const mx = (x0 + x1) / 2 + (r() - 0.5) * rough, my = (y0 + y1) / 2 + (r() - 0.5) * rough * 0.3;
  bolt(r, x0, y0, mx, my, rough / 2, depth - 1, out);
  bolt(r, mx, my, x1, y1, rough / 2, depth - 1, out);
  if (depth > 3 && r() < 0.35) {
    const a = Math.atan2(y1 - y0, x1 - x0) + (r() - 0.5) * 1.2;
    const L = Math.hypot(x1 - x0, y1 - y0) * 0.5;
    bolt(r, mx, my, mx + Math.cos(a) * L, my + Math.sin(a) * L, rough / 2, depth - 2, out);
  }
}

class Storm {
  constructor() {
    this.r = rng(99);
    this.bolts = [];
    this.flash = 0;
    this.timer = 4;
  }
  strike(x = null, power = 1) {
    const r = this.r;
    const x0 = x ?? r.range(200, 1720);
    const segs = [];
    bolt(r, x0, -20, x0 + r.range(-260, 260), r.range(560, 820), 260, 7, segs);
    this.bolts.push({ segs, t: 0, life: 0.55 + power * 0.2 });
    this.flash = Math.min(1, this.flash + 0.75 * power);
  }
  update(dt, auto) {
    this.timer -= dt;
    if (auto && this.timer <= 0) {
      this.strike();
      if (this.r() < 0.4) setTimeout(() => this.strike(null, 0.6), 160);
      this.timer = this.r.range(7, 16);
    }
    this.flash = Math.max(0, this.flash - dt * 2.2);
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].t += dt;
      if (this.bolts[i].t > this.bolts[i].life) this.bolts.splice(i, 1);
    }
  }
  draw(c) {
    if (this.flash > 0.01) {
      c.fillStyle = `rgba(190,215,255,${(this.flash * 0.45).toFixed(3)})`;
      c.fillRect(-100, -100, W + 200, H + 200);
    }
    c.lineCap = 'round';
    for (const b of this.bolts) {
      const a = 1 - b.t / b.life;
      const flick = 0.6 + 0.4 * Math.sin(b.t * 60);
      c.globalCompositeOperation = 'lighter';
      for (const [w, col] of [[14, `rgba(120,160,255,${(0.18 * a).toFixed(3)})`], [6, `rgba(180,210,255,${(0.5 * a * flick).toFixed(3)})`], [2, `rgba(255,255,255,${(a * flick).toFixed(3)})`]]) {
        c.strokeStyle = col;
        c.lineWidth = w;
        c.beginPath();
        for (const [x0, y0, x1, y1] of b.segs) { c.moveTo(x0, y0); c.lineTo(x1, y1); }
        c.stroke();
      }
      c.globalCompositeOperation = 'source-over';
    }
  }
}

// ---------------- drifting cloud puffs ----------------

function puffSprite(seed, col = [170, 190, 210]) {
  const r = rng(seed);
  const c = document.createElement('canvas');
  c.width = 512; c.height = 200;
  const x = c.getContext('2d');
  for (let i = 0; i < 26; i++) {
    const cx = r.range(60, 452), cy = r.range(80, 150), rr = r.range(30, 80);
    const g = x.createRadialGradient(cx, cy - rr * 0.3, 0, cx, cy, rr);
    const lift = Math.round(r.range(-20, 20));
    g.addColorStop(0, `rgba(${col[0] + lift},${col[1] + lift},${col[2] + lift},0.55)`);
    g.addColorStop(1, `rgba(${col[0] - 60},${col[1] - 60},${col[2] - 50},0)`);
    x.fillStyle = g;
    x.beginPath(); x.arc(cx, cy, rr, 0, Math.PI * 2); x.fill();
  }
  return c;
}

/** Builds the dragon scene spec. */
export function build({ uid }) {
  const P = uid + 'dr';
  const r = rng(888888);
  let sky = `<defs>
    ${lin(`${P}-sky`, [[0, '#03050a'], [0.3, '#0a1320'], [0.6, '#16283a'], [0.78, '#25404e'], [1, '#1a2a36']])}
    ${rad(`${P}-glow`, [[0, '#6fe0d0', 0.22], [1, '#2a6070', 0]])}
    ${lin(`${P}-cl`, [[0, '#3a5266'], [0.5, '#1a2a3a'], [1, '#0a121c']])}
    ${lin(`${P}-cl2`, [[0, '#5a7488'], [1, '#1a2836']])}
    ${blurFilter(`${P}-b6`, 6)}
  </defs>`;
  sky += `<rect x="-50" y="-50" width="${W + 100}" height="${H + 100}" fill="url(#${P}-sky)"/>`;
  sky += `<ellipse cx="960" cy="380" rx="900" ry="420" fill="url(#${P}-glow)"/>`;
  // swirling storm clouds (spiral arms)
  let sw = '';
  for (let k = 0; k < 4; k++) {
    for (let i = 0; i < 9; i++) {
      const a = k * 1.57 + i * 0.32, rr = 220 + i * 70;
      const x = 960 + Math.cos(a) * rr * 1.6, y = 300 + Math.sin(a) * rr * 0.45;
      sw += `<path d="${cloud(r, x - 160, y, r.range(260, 420), r.range(40, 80), 7)}" fill="url(#${P}-${i % 2 ? 'cl' : 'cl2'})" opacity="${n(0.35 + i * 0.05)}"/>`;
    }
  }
  sky += `<g filter="url(#${P}-b6)">${sw}</g>`;

  let far = `<defs>${lin(`${P}-pf`, [[0, '#1c2c3c'], [1, '#2a3e50']])}${lin(`${P}-fog`, [[0, '#5a7488', 0], [1, '#5a7488', 0.6]])}</defs>`;
  for (let i = 0; i < 9; i++) far += spireArt(r, P, r.range(300, 1620), 820, r.range(100, 180), r.range(240, 420), r.range(-40, 40), `url(#${P}-pf)`, '#46627a', 0.85);
  far += `<rect x="-50" y="560" width="${W + 100}" height="300" fill="url(#${P}-fog)"/>`;
  far += cloudBand(r, 790, 12, 380, 70, '#4a6276', 0.8);

  let peaks = `<defs>${lin(`${P}-pk`, [[0, '#121c26'], [1, '#0a1018']])}${lin(`${P}-pl`, [[0, '#6a8aa0'], [1, '#2a3a4a']])}</defs>`;
  peaks += spireArt(r, P, 140, 1000, 330, 860, 40, `url(#${P}-pk)`, `url(#${P}-pl)`);
  peaks += spireArt(r, P, 400, 1000, 220, 560, -30, `url(#${P}-pk)`, `url(#${P}-pl)`);
  peaks += spireArt(r, P, 1760, 1000, 360, 940, -50, `url(#${P}-pk)`, `url(#${P}-pl)`);
  peaks += spireArt(r, P, 1530, 1000, 220, 600, 30, `url(#${P}-pk)`, `url(#${P}-pl)`);
  peaks += pagodaOnPeak(395, 470);

  let sea = `<defs>${lin(`${P}-sea`, [[0, '#9fb4c6'], [0.35, '#5a7086'], [1, '#1a2634']])}${lin(`${P}-sea2`, [[0, '#c0d0dc'], [0.4, '#6a8094'], [1, '#22303e']])}</defs>`;
  sea += cloudBand(r, 900, 9, 420, 110, `url(#${P}-sea)`, 0.95);
  sea += cloudBand(r, 990, 8, 480, 120, `url(#${P}-sea2)`, 1);
  sea += cloudBand(r, 1090, 8, 520, 130, `url(#${P}-sea)`, 1);
  sea += `<rect x="-50" y="1050" width="${W + 100}" height="80" fill="#1a2634"/>`;
  // red seal stamp
  sea += `<g transform="translate(1790 960) rotate(-4)"><rect x="-44" y="-44" width="88" height="88" rx="6" fill="#b23a2e"/><rect x="-38" y="-38" width="76" height="76" rx="3" fill="none" stroke="#f3d6c0" stroke-width="2"/><text x="0" y="24" font-family="Brush JP" font-size="64" text-anchor="middle" fill="#f6e2d2">龍</text></g>`;
  const bandSprite = (seed, y, op) => {
    const rr = rng(seed);
    return { x: -120, y: y - 140, w: W + 240, h: 200, markup: `<defs>${lin(`${P}-bs${seed}`, [[0, '#b0c4d4'], [1, '#2a3a4a']])}</defs>${cloudBand(rr, 160, 9, 380, 90, `url(#${P}-bs${seed})`, op)}`, cls: 'scn-breathe', dur: 14 + seed % 5, delay: -seed };
  };

  // dynamic
  const dragon = new Dragon();
  const storm = new Storm();
  const embers = new Motes({ count: 40, color: '#ff8a3a', area: { x0: 0, x1: W, y0: -40, y1: H + 20 }, size: [3, 8], mode: 'ember', seed: 7 });
  const sparks = new Motes({ count: 0, color: '#9ff6ee', size: [5, 12], mode: 'spark' });
  const fw = new Fireworks(['#9ff6ee', '#ffd27a', '#ff6a4a', '#ffffff']);
  const puffs = [puffSprite(1), puffSprite(2, [150, 170, 190]), puffSprite(3)];
  const drift = [];
  const pr = rng(5);
  for (let i = 0; i < 9; i++) drift.push({ x: pr.range(-300, W), y: pr.range(760, 1040), s: pr.range(0.9, 1.8), v: pr.range(6, 16), img: puffs[i % 3] });
  return {
    bg: '#0a1320',
    focus: [960, 540],
    startTime: 3,
    ownThunderFlash: true,
    layers: [
      { depth: 0.04, svg: sky },
      { depth: 0.05, canvas: 'sky' },
      { depth: 0.12, svg: far },
      { depth: 0.25, svg: peaks },
      { depth: 0.35, canvas: 'dragon', maxPix: 5.5e6 },
      { depth: 0.5, svg: sea, sprites: [bandSprite(11, 880, 0.8)] },
      { depth: 0.6, canvas: 'fx' },
    ],
    frame(ctx, t, dt) {
      storm.update(dt, dt > 0);
      storm.draw(ctx.sky);
      dragon.lit = Math.max(dragon.lit, storm.flash);
      dragon.draw(ctx.dragon, t, dt);
      const f = ctx.fx;
      for (const d of drift) {
        d.x += d.v * dt;
        if (d.x > W + 100) d.x = -d.img.width * d.s - 100;
        f.globalAlpha = 0.75;
        f.drawImage(d.img, d.x, d.y - 100 * d.s, 512 * d.s, 200 * d.s);
      }
      f.globalAlpha = 1;
      embers.update(dt, t);
      embers.draw(f, t);
      sparks.update(dt, t);
      sparks.draw(f, t);
      fw.update(dt);
      fw.draw(f);
      if (storm.flash > 0.01) {
        f.fillStyle = `rgba(200,220,255,${(storm.flash * 0.12).toFixed(3)})`;
        f.fillRect(-100, -100, W + 200, H + 200);
      }
    },
    pulse(kind, inst, { at }) {
      const [x, y] = at || [960, 520];
      if (kind === 'capture') { sparks.burst(x, y, 26, 260); dragon.flare = Math.max(dragon.flare, 0.4); }
      else if (kind === 'atari') storm.strike(null, 0.5);
      else if (kind === 'thunder') { storm.strike(); setTimeout(() => storm.strike(null, 0.7), 140); }
      else if (kind === 'win') { dragon.flare = 1.2; storm.strike(500); storm.strike(1400, 0.8); fw.launch(8, 300, 1600); sparks.burst(960, 420, 80, 460); }
      else if (kind === 'lose') { storm.strike(960, 1.2); dragon.flare = 0.6; }
    },
  };
}

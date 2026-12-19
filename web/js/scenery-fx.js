// Grandmaster Go – scenery: canvas particle systems shared by the scenes.
// All coordinates are in the 1920×1080 design space.

import { rng, W, H, glowSprite, rgba } from './scenery-lib.js';

/** Petal sprite (sakura): notched oval with a soft gradient. */
export function petalSprite(c1 = '#ffe3ec', c2 = '#f29ab4', size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const s = size / 2;
  x.translate(s, s);
  const gr = x.createLinearGradient(-s, 0, s, 0);
  gr.addColorStop(0, c2);
  gr.addColorStop(0.55, c1);
  gr.addColorStop(1, c1);
  x.fillStyle = gr;
  x.beginPath();
  x.moveTo(-s * 0.9, 0);
  x.bezierCurveTo(-s * 0.6, -s * 0.75, s * 0.55, -s * 0.7, s * 0.9, -s * 0.18);
  x.lineTo(s * 0.68, 0);
  x.lineTo(s * 0.9, s * 0.18);
  x.bezierCurveTo(s * 0.55, s * 0.7, -s * 0.6, s * 0.75, -s * 0.9, 0);
  x.fill();
  x.strokeStyle = rgba(c2, 0.5);
  x.lineWidth = size * 0.02;
  x.beginPath();
  x.moveTo(-s * 0.85, 0);
  x.lineTo(s * 0.3, 0);
  x.stroke();
  return c;
}

/** Leaf sprite: maple (5 lobes) or simple almond leaf. */
export function leafSprite(color = '#d9622b', vein = '#8a2f12', kind = 'maple', size = 64) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const x = c.getContext('2d');
  const s = size / 2;
  x.translate(s, s);
  x.fillStyle = color;
  x.beginPath();
  if (kind === 'maple') {
    const lobes = 5;
    for (let i = 0; i <= lobes * 2; i++) {
      const a = -Math.PI / 2 + (i / (lobes * 2)) * Math.PI * 1.6 - Math.PI * 0.8;
      const r = i % 2 === 0 ? s * 0.92 : s * 0.38;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) x.moveTo(px, py); else x.lineTo(px, py);
    }
    x.lineTo(0, s * 0.2);
    x.closePath();
  } else {
    x.moveTo(-s * 0.9, 0);
    x.quadraticCurveTo(0, -s * 0.7, s * 0.9, 0);
    x.quadraticCurveTo(0, s * 0.7, -s * 0.9, 0);
  }
  x.fill();
  const gr = x.createRadialGradient(-s * 0.2, -s * 0.2, 0, 0, 0, s);
  gr.addColorStop(0, 'rgba(255,240,200,0.35)');
  gr.addColorStop(1, 'rgba(0,0,0,0.15)');
  x.globalCompositeOperation = 'source-atop';
  x.fillStyle = gr;
  x.fillRect(-s, -s, size, size);
  x.globalCompositeOperation = 'source-over';
  x.strokeStyle = vein;
  x.lineWidth = size * 0.025;
  x.beginPath();
  if (kind === 'maple') {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * Math.PI * 0.32;
      x.moveTo(0, s * 0.15);
      x.lineTo(Math.cos(a) * s * 0.75, Math.sin(a) * s * 0.75);
    }
    x.moveTo(0, s * 0.15);
    x.lineTo(0, s * 0.85);
  } else {
    x.moveTo(-s * 0.85, 0);
    x.lineTo(s * 0.8, 0);
  }
  x.stroke();
  return c;
}

/** Snowflake sprite (soft dot). */
export function snowSprite(size = 32) {
  return glowSprite('#ffffff', size);
}

/**
 * Falling things: petals, leaves, snow. Particles sway, spin and flip in 3D.
 */
export class Fall {
  constructor(opts) {
    this.o = Object.assign({
      count: 60, sprites: [], size: [10, 18], speed: [30, 60], sway: 30, spin: 1.5, wind: 20,
      area: { x0: -100, x1: W + 100, y0: -60, y1: H + 40 }, flip: true, alpha: [0.75, 1], seed: 11,
      floor: null, // optional (x) => y where particles may settle (e.g. water) – they then drift and fade
      settle: 0, // chance to settle when reaching floor
      additive: false,
    }, opts);
    this.r = rng(this.o.seed);
    this.ps = [];
    this.gust = 0;
    for (let i = 0; i < this.o.count; i++) this.ps.push(this.spawn(true));
  }
  spawn(anywhere = false) {
    const { area, size, speed, sprites, alpha } = this.o;
    const r = this.r;
    return {
      x: r.range(area.x0, area.x1),
      y: anywhere ? r.range(area.y0, area.y1) : area.y0 - r.range(0, 80),
      vx: 0, vy: 0,
      size: r.range(size[0], size[1]),
      sp: r.range(speed[0], speed[1]),
      ph: r.range(0, Math.PI * 2),
      fr: r.range(0.4, 1.2),
      rot: r.range(0, Math.PI * 2),
      vr: r.range(-1, 1) * this.o.spin,
      flip: r.range(0, Math.PI * 2),
      vf: r.range(1, 3),
      img: sprites[Math.floor(r() * sprites.length)],
      a: r.range(alpha[0], alpha[1]),
      life: -1, // settled time left
      burst: 0,
    };
  }
  /** Explosive burst at (x, y) that then falls. */
  burst(x, y, nCount = 30, power = 260, sprites = null) {
    const r = this.r;
    for (let i = 0; i < nCount; i++) {
      const p = this.spawn(true);
      p.x = x + r.gauss() * 10;
      p.y = y + r.gauss() * 10;
      const a = r.range(0, Math.PI * 2), v = power * (0.3 + r() * 0.9);
      p.vx = Math.cos(a) * v;
      p.vy = Math.sin(a) * v - power * 0.35;
      p.burst = 1;
      p.vr *= 3;
      if (sprites) p.img = sprites[Math.floor(r() * sprites.length)];
      this.ps.push(p);
    }
  }
  /** A gust of wind (temporary sideways push). */
  blow(strength = 160) { this.gust = strength; }
  update(dt, t) {
    const o = this.o;
    this.gust *= Math.exp(-dt * 0.8);
    const wind = o.wind + this.gust + Math.sin(t * 0.21) * o.wind * 0.6;
    for (let i = this.ps.length - 1; i >= 0; i--) {
      const p = this.ps[i];
      if (p.life >= 0) { // settled on a surface: drift slowly
        p.life -= dt;
        p.x += (wind * 0.08 + Math.sin(t * 0.5 + p.ph) * 2) * dt;
        p.rot += p.vr * 0.05 * dt;
        if (p.life <= 0) {
          if (this.ps.length > o.count) this.ps.splice(i, 1); else this.ps[i] = this.spawn();
        }
        continue;
      }
      if (p.burst) {
        p.vx *= Math.exp(-dt * 1.6);
        p.vy = p.vy * Math.exp(-dt * 1.6) + 40 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (Math.hypot(p.vx, p.vy) < 20) p.burst = 0;
      }
      p.x += (wind + Math.sin(t * p.fr + p.ph) * o.sway) * dt;
      p.y += p.sp * dt * (0.8 + 0.4 * Math.sin(t * p.fr * 1.3 + p.ph));
      p.rot += p.vr * dt;
      p.flip += p.vf * dt;
      if (o.floor && o.settle && p.y > 0) {
        const fy = o.floor(p.x, p);
        if (fy != null && p.y >= fy && p.y < fy + 30 && this.r() < o.settle) {
          p.life = 6 + this.r() * 10;
          p.y = fy + this.r() * 10;
          continue;
        }
      }
      if (p.y > o.area.y1 || p.x > o.area.x1 + 120 || p.x < o.area.x0 - 200) {
        if (this.ps.length > o.count) this.ps.splice(i, 1); else this.ps[i] = this.spawn();
      }
    }
  }
  draw(c) {
    const o = this.o;
    if (o.additive) c.globalCompositeOperation = 'lighter';
    for (const p of this.ps) {
      if (!p.img) continue;
      const settled = p.life >= 0;
      const sx = o.flip && !settled ? Math.cos(p.flip) : 1;
      const sy = settled ? 0.45 : 1;
      const fade = settled ? Math.min(1, p.life / 2) : 1;
      c.globalAlpha = p.a * fade * (o.flip ? 0.75 + 0.25 * Math.abs(sx) : 1);
      const cs = Math.cos(p.rot), sn = Math.sin(p.rot);
      const k = p.size / p.img.width;
      // transform relative to the design transform: use save/restore-free math
      c.save();
      c.translate(p.x, p.y);
      c.scale(1, sy);
      c.transform(cs * sx * k, sn * sx * k, -sn * k, cs * k, 0, 0);
      c.drawImage(p.img, -p.img.width / 2, -p.img.height / 2);
      c.restore();
    }
    c.globalAlpha = 1;
    if (o.additive) c.globalCompositeOperation = 'source-over';
  }
}

/**
 * Glowing motes: fireflies, embers, sparks. mode 'firefly' wanders and blinks,
 * 'ember' rises and flickers, 'spark' is a burst that falls with gravity.
 */
export class Motes {
  constructor({ count = 30, color = '#ffd36b', area = { x0: 0, x1: W, y0: 600, y1: H }, size = [6, 14], mode = 'firefly', seed = 5 } = {}) {
    this.r = rng(seed);
    this.img = glowSprite(color, 64);
    this.core = glowSprite('#fffbe6', 32);
    this.area = area;
    this.mode = mode;
    this.size = size;
    this.count = count;
    this.ps = [];
    for (let i = 0; i < count; i++) this.ps.push(this.spawn(true));
    this.extra = [];
  }
  spawn(anywhere) {
    const r = this.r, a = this.area;
    return {
      x: r.range(a.x0, a.x1), y: anywhere ? r.range(a.y0, a.y1) : a.y1 + 10,
      vx: r.range(-10, 10), vy: this.mode === 'ember' ? -r.range(20, 60) : 0,
      s: r.range(this.size[0], this.size[1]), ph: r.range(0, 7), f: r.range(0.5, 1.6), life: r.range(4, 9),
    };
  }
  burst(x, y, nCount = 40, power = 300, color = null) {
    const r = this.r;
    const img = color ? glowSprite(color, 64) : this.img;
    for (let i = 0; i < nCount; i++) {
      const a = r.range(0, Math.PI * 2), v = power * (0.2 + r() * 0.8);
      this.extra.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - power * 0.2, s: r.range(this.size[0], this.size[1] * 1.6), life: r.range(1.2, 2.6), t: 0, img });
    }
  }
  update(dt, t) {
    const a = this.area;
    for (let i = 0; i < this.ps.length; i++) {
      const p = this.ps[i];
      if (this.mode === 'firefly') {
        p.vx += Math.sin(t * p.f + p.ph) * 12 * dt;
        p.vy += Math.cos(t * p.f * 0.8 + p.ph * 2) * 10 * dt;
        p.vx *= 0.99; p.vy *= 0.99;
        p.x += p.vx * dt; p.y += p.vy * dt;
        if (p.x < a.x0 || p.x > a.x1 || p.y < a.y0 || p.y > a.y1) { p.vx = (a.x0 + a.x1) / 2 > p.x ? 8 : -8; p.vy = (a.y0 + a.y1) / 2 > p.y ? 6 : -6; }
      } else {
        p.x += (p.vx + Math.sin(t * 2 * p.f + p.ph) * 15) * dt;
        p.y += p.vy * dt;
        p.life -= dt;
        if (p.y < a.y0 || p.life < 0) this.ps[i] = this.spawn(false);
      }
    }
    for (let i = this.extra.length - 1; i >= 0; i--) {
      const p = this.extra[i];
      p.t += dt;
      p.vx *= Math.exp(-dt * 1.2);
      p.vy = p.vy * Math.exp(-dt * 1.2) + 90 * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.t > p.life) this.extra.splice(i, 1);
    }
  }
  draw(c, t) {
    c.globalCompositeOperation = 'lighter';
    for (const p of this.ps) {
      let al;
      if (this.mode === 'firefly') al = Math.max(0, Math.sin(t * p.f * 1.7 + p.ph)) ** 2;
      else al = Math.min(1, p.life / 2) * (0.6 + 0.4 * Math.sin(t * 9 * p.f + p.ph));
      if (al < 0.02) continue;
      c.globalAlpha = al;
      c.drawImage(this.img, p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
      c.drawImage(this.core, p.x - p.s * 0.25, p.y - p.s * 0.25, p.s * 0.5, p.s * 0.5);
    }
    for (const p of this.extra) {
      const al = 1 - p.t / p.life;
      c.globalAlpha = al;
      c.drawImage(p.img, p.x - p.s, p.y - p.s, p.s * 2, p.s * 2);
      c.drawImage(this.core, p.x - p.s * 0.3, p.y - p.s * 0.3, p.s * 0.6, p.s * 0.6);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }
}

/**
 * Fireworks / celebration rockets (used by 'win' pulses at night scenes).
 */
export class Fireworks {
  constructor(colors = ['#ffd36b', '#ff6b5b', '#8fe3ff', '#ffffff', '#ff9ad5']) {
    this.colors = colors;
    this.r = rng(77);
    this.rockets = [];
    this.sparks = [];
    this.imgs = {};
  }
  img(col) { return this.imgs[col] || (this.imgs[col] = glowSprite(col, 48)); }
  launch(count = 6, x0 = 200, x1 = W - 200) {
    for (let i = 0; i < count; i++) {
      const r = this.r;
      this.rockets.push({ x: r.range(x0, x1), y: H + 20, vy: -r.range(620, 820), vx: r.range(-40, 40), delay: i * r.range(0.15, 0.45), ty: r.range(140, 420), col: r.pick(this.colors) });
    }
  }
  update(dt) {
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const k = this.rockets[i];
      if (k.delay > 0) { k.delay -= dt; continue; }
      k.x += k.vx * dt; k.y += k.vy * dt; k.vy += 260 * dt;
      if (k.y <= k.ty || k.vy > -60) {
        const nn = 70;
        for (let j = 0; j < nn; j++) {
          const a = (j / nn) * Math.PI * 2, v = 160 + this.r() * 120;
          this.sparks.push({ x: k.x, y: k.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 1.4 + this.r() * 0.9, col: k.col });
        }
        this.rockets.splice(i, 1);
      }
    }
    for (let i = this.sparks.length - 1; i >= 0; i--) {
      const s = this.sparks[i];
      s.t += dt;
      s.vx *= Math.exp(-dt * 1.3); s.vy = s.vy * Math.exp(-dt * 1.3) + 70 * dt;
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.t > s.life) this.sparks.splice(i, 1);
    }
  }
  get active() { return this.rockets.length + this.sparks.length > 0; }
  draw(c) {
    c.globalCompositeOperation = 'lighter';
    for (const k of this.rockets) {
      if (k.delay > 0) continue;
      c.globalAlpha = 0.9;
      c.drawImage(this.img(k.col), k.x - 8, k.y - 8, 16, 16);
    }
    for (const s of this.sparks) {
      const a = 1 - s.t / s.life;
      c.globalAlpha = a * (0.7 + 0.3 * Math.sin(s.t * 40));
      const sz = 10 * (0.5 + a);
      c.drawImage(this.img(s.col), s.x - sz / 2, s.y - sz / 2, sz, sz);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }
}

/** Expanding elliptical water ripples. */
export class Ripples {
  constructor(color = 'rgba(255,255,255,', flat = 0.32) { this.rs = []; this.color = color; this.flat = flat; }
  add(x, y, max = 60, life = 2.6, rings = 3) {
    for (let i = 0; i < rings; i++) this.rs.push({ x, y, max, life, t: -i * 0.35 });
  }
  update(dt) {
    for (let i = this.rs.length - 1; i >= 0; i--) {
      const r = this.rs[i];
      r.t += dt;
      if (r.t > r.life) this.rs.splice(i, 1);
    }
  }
  draw(c) {
    c.lineWidth = 1.4;
    for (const r of this.rs) {
      if (r.t < 0) continue;
      const u = r.t / r.life;
      const rad = r.max * (0.1 + 0.9 * Math.sqrt(u));
      c.strokeStyle = this.color + (0.55 * (1 - u)).toFixed(3) + ')';
      c.beginPath();
      c.ellipse(r.x, r.y, rad, rad * this.flat, 0, 0, Math.PI * 2);
      c.stroke();
    }
  }
}

/** Birds flying in loose V / scattered formation (silhouettes with flapping wings). */
export class Birds {
  constructor({ count = 7, color = '#2b1d2a', y = [120, 380], size = [10, 18], speed = [50, 90], dir = 1, seed = 3, kind = 'bird' } = {}) {
    this.r = rng(seed);
    this.o = { count, color, y, size, speed, dir, kind };
    this.bs = [];
    this.timer = 0;
  }
  flock(n = this.o.count, x = null, y = null) {
    const r = this.r, o = this.o;
    const x0 = x ?? (o.dir > 0 ? -60 : W + 60);
    const y0 = y ?? r.range(o.y[0], o.y[1]);
    const sp = r.range(o.speed[0], o.speed[1]);
    for (let i = 0; i < n; i++) {
      const row = Math.ceil(i / 2), side = i % 2 ? 1 : -1;
      this.bs.push({ x: x0 - o.dir * row * 34 + r.gauss() * 6, y: y0 + side * row * 16 + r.gauss() * 5, vx: o.dir * sp * r.range(0.95, 1.05), vy: r.gauss() * 4, s: r.range(o.size[0], o.size[1]), ph: r.range(0, 6), f: r.range(5, 7) });
    }
  }
  update(dt, t) {
    this.timer -= dt;
    if (this.timer <= 0 && this.bs.length < 2) { this.flock(); this.timer = this.r.range(14, 28); }
    for (let i = this.bs.length - 1; i >= 0; i--) {
      const b = this.bs[i];
      b.x += b.vx * dt;
      b.y += (b.vy + Math.sin(t * 0.7 + b.ph) * 6) * dt;
      if (b.x < -200 || b.x > W + 200) this.bs.splice(i, 1);
    }
  }
  draw(c, t) {
    c.fillStyle = this.o.color;
    for (const b of this.bs) {
      const flap = Math.sin(t * b.f + b.ph);
      const s = b.s;
      c.save();
      c.translate(b.x, b.y);
      c.scale(this.o.dir, 1);
      c.beginPath();
      if (this.o.kind === 'crane') {
        // body, long neck & trailing legs, broad wings with fingered tips
        c.strokeStyle = this.o.color;
        c.lineCap = 'round';
        c.lineWidth = s * 0.08;
        c.beginPath();
        c.moveTo(s * 0.3, 0);
        c.quadraticCurveTo(s * 0.9, -s * 0.05, s * 1.5, -s * 0.02);
        c.moveTo(-s * 0.4, s * 0.04);
        c.lineTo(-s * 1.6, s * 0.12);
        c.stroke();
        c.beginPath();
        c.ellipse(0, 0, s * 0.5, s * 0.16, 0, 0, Math.PI * 2);
        c.arc(s * 1.52, -s * 0.03, s * 0.09, 0, Math.PI * 2);
        c.fill();
        const wy = -s * 1.3 * flap;
        c.beginPath();
        c.moveTo(-s * 0.3, -s * 0.05);
        c.quadraticCurveTo(-s * 0.1, wy * 0.6, -s * 0.5, wy);
        c.lineTo(-s * 0.75, wy * 0.95);
        c.quadraticCurveTo(-s * 0.55, wy * 0.4, -s * 0.6, 0);
        c.closePath();
        c.moveTo(s * 0.25, -s * 0.05);
        c.quadraticCurveTo(s * 0.1, wy * 0.7, -s * 0.2, wy * 1.05);
        c.lineTo(-s * 0.45, wy);
        c.quadraticCurveTo(-s * 0.2, wy * 0.4, -s * 0.2, 0);
        c.closePath();
      } else {
        c.moveTo(-s, -s * 0.6 * flap);
        c.quadraticCurveTo(-s * 0.45, -s * 0.25 * flap - s * 0.1, 0, s * 0.12);
        c.quadraticCurveTo(s * 0.45, -s * 0.25 * flap - s * 0.1, s, -s * 0.6 * flap);
        c.quadraticCurveTo(s * 0.45, -s * 0.15 * flap + s * 0.05, 0, s * 0.3);
        c.quadraticCurveTo(-s * 0.45, -s * 0.15 * flap + s * 0.05, -s, -s * 0.6 * flap);
      }
      c.fill();
      c.restore();
    }
  }
}

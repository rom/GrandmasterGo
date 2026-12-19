// Grandmaster Go – 3D board renderer (three.js r170).
//
// A floor goban (thick kaya block on four carved kuchinashi legs) standing
// on tatami that fades into transparency, two go-ke bowls with stones and
// upturned lids that collect prisoners. Stones are biconvex lenses rendered
// with MeshPhysicalMaterial via InstancedMesh; grid and markers are drawn
// into high resolution canvas textures. Placed stones fly in an arc from
// the player's bowl, captured stones arc into the capturer's lid.
//
// The public API is identical to Board2D.

import * as THREE from '../vendor/three/three.module.min.js';
import {
  boardLayout, boardSurface, drawGrid, defaultLineColor, boardIsDark, sideGrain, bowlWood,
  tatamiTexture, striationTexture, hash2, rng, makeCanvas, GOBAN,
} from './boardart.js';
import { normalizeView, DEFAULT_THEME, prefersReducedMotion, drawMark } from './board2d.js';

const MM = 0.1;                  // world units are centimetres
const SR = GOBAN.stone * MM / 2; // stone radius
const SH = 0.45;                 // stone half-thickness
const MAXN = 25;
const PLACE_MS = 560;
const CAPTURE_MS = 720;
const BOWL_STONES = 84;
const LID_MAX = 160;

const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpE = new THREE.Euler();
const tmpV = new THREE.Vector3();
const tmpS = new THREE.Vector3();

export class Board3D {
  /**
   * @param {HTMLElement} container positioned element; the renderer fills it
   * @param {{size?:number, theme?:object, coords?:boolean, animations?:boolean,
   *          moveNumbers?:boolean, hover?:boolean,
   *          onPoint?:(x:number,y:number,kind:'hover'|'click'|'leave')=>void}} [opts]
   */
  constructor(container, opts = {}) {
    this.container = container;
    this.n = clampSize(opts.size || 19);
    this.theme = { ...DEFAULT_THEME, ...(opts.theme || {}) };
    this.opts = {
      coords: opts.coords !== false,
      animations: opts.animations !== false,
      moveNumbers: !!opts.moveNumbers,
      hover: opts.hover !== false,
    };
    this.onPoint = opts.onPoint || (() => {});
    this.view = normalizeView(null, this.n);
    this.anims = [];
    this.paused = false;
    this.destroyed = false;
    this.raf = 0;
    this.dirty = true;
    this.autoRotate = false;
    this.cam = { theta: 0, phi: 0.74, zoom: 1 };
    this.hoverPt = null;
    this.pointers = new Map();
    this.frameTimes = [];
    this.lastT = 0;
    this.overlaySig = ['', ''];

    const canvas = document.createElement('canvas');
    canvas.className = 'gmgo-board-canvas gmgo-board-3d';
    container.appendChild(canvas);
    this.canvas = canvas;

    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    r.setClearColor(0x000000, 0);
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer = r;
    this.maxPR = Math.min(window.devicePixelRatio || 1, 2);
    this.pr = this.maxPR;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 2, 3000);
    this.target = new THREE.Vector3();
    this.disposables = [];

    this.buildEnvironment();
    this.buildLights();
    this.buildFloor();
    this.buildStoneAssets();
    this.buildBowls();
    this.buildBoard();
    this.applyTheme();

    this._onDown = (e) => this.pointerDown(e);
    this._onMove = (e) => this.pointerMove(e);
    this._onUp = (e) => this.pointerUp(e);
    this._onLeave = (e) => { if (e.pointerType !== 'touch') this.emitLeave(); };
    this._onCancel = (e) => { this.pointers.delete(e.pointerId); };
    this._onWheel = (e) => { e.preventDefault(); this.zoom(Math.exp(e.deltaY * 0.0012)); };
    this._onVis = () => { if (!document.hidden) this.request(); };
    this._onCtx = (e) => e.preventDefault();
    canvas.addEventListener('pointerdown', this._onDown);
    canvas.addEventListener('pointermove', this._onMove);
    canvas.addEventListener('pointerup', this._onUp);
    canvas.addEventListener('pointerleave', this._onLeave);
    canvas.addEventListener('pointercancel', this._onCancel);
    canvas.addEventListener('wheel', this._onWheel, { passive: false });
    canvas.addEventListener('contextmenu', this._onCtx);
    document.addEventListener('visibilitychange', this._onVis);
    // Debounced: CSS transitions of the container would otherwise reallocate
    // the drawing buffer (and re-render) on every animation frame.
    this.ro = new ResizeObserver(() => {
      clearTimeout(this._roTimer);
      this._roTimer = setTimeout(() => this.resize(), 120);
    });
    this.ro.observe(container);
    if (document.fonts && document.fonts.load) {
      document.fonts.load('600 20px Cinzel').then(() => { if (!this.destroyed) { this.redrawTop(); this.overlaySig = ['', '']; this.refreshOverlays(); this.request(); } }).catch(() => {});
    }
    this.resize();
  }

  /* ================= public API ================= */

  /** Changes the board size (5..25). */
  setSize(n) {
    n = clampSize(n);
    if (n === this.n) return;
    this.n = n;
    this.view = normalizeView(null, n);
    this.anims = [];
    this.buildBoard();
    this.applyTheme();
    this.fitCamera();
    this.request();
  }

  /** Changes board wood / stone style / line colour. */
  setTheme(theme) {
    this.theme = { ...DEFAULT_THEME, ...(theme || {}) };
    this.applyTheme();
    this.request();
  }

  /** Updates display options. */
  setOptions(o = {}) {
    for (const k of ['coords', 'animations', 'moveNumbers', 'hover']) if (k in o) this.opts[k] = !!o[k];
    if ('coords' in o) this.redrawTop();
    if (!this.opts.animations) this.finishAnims();
    this.overlaySig = ['', ''];
    this.syncStones();
    this.request();
  }

  /** Replaces the visible state; events describe what just happened. */
  update(view, events) {
    const n = this.n;
    this.view = normalizeView(view, n);
    const b = this.view.board;
    const now = performance.now();
    // drop animations that no longer match the position
    this.anims = this.anims.filter((a) => {
      if (now - a.t0 >= a.dur) return false;
      if (a.type === 'place') return b[a.y * n + a.x] === a.color;
      return b[a.y * n + a.x] === 0;
    });
    if (events && this.animating()) {
      const p = events.placed;
      if (p && inBounds(p.x, p.y, n) && b[p.y * n + p.x] === p.color) {
        this.anims = this.anims.filter((a) => !(a.type === 'place' && a.x === p.x && a.y === p.y));
        this.anims.push(this.makeAnim('place', p, now));
      }
      if (Array.isArray(events.captured)) {
        for (const s of events.captured.slice(0, 60)) if (inBounds(s.x, s.y, n)) this.anims.push(this.makeAnim('capture', s, now + 90 + Math.random() * 120));
      }
      const fl = this.anims.length;
      if (fl > 48) this.anims.splice(0, fl - 48);
    }
    this.syncStones();
    this.refreshOverlays();
    this.request();
  }

  /** Re-measures the container (called by a ResizeObserver). */
  resize() {
    if (this.destroyed) return;
    const rc = this.container.getBoundingClientRect();
    const w = Math.max(1, Math.round(rc.width)), h = Math.max(1, Math.round(rc.height));
    const wasPortrait = this.cssW ? this.cssW / this.cssH < 0.8 : null;
    this.cssW = w; this.cssH = h;
    if (wasPortrait !== (w / h < 0.8) && this.cam.zoom === 1 && this.cam.theta === 0) this.cam.phi = this.defaultPhi();
    // keep the drawing buffer within ~4K worth of pixels
    const maxPx = 3840 * 2160 * 1.05;
    let pr = this.pr;
    if (w * h * pr * pr > maxPx) pr = Math.max(1, Math.sqrt(maxPx / (w * h)));
    this.renderer.setPixelRatio(pr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    const wantTop = Math.max(w, h) * pr > 2600 ? 4096 : 2048;
    if (wantTop !== this.topRes) { this.topRes = wantTop; this.redrawTop(); this.overlaySig = ['', '']; this.refreshOverlays(); }
    this.fitCamera();
    this.request();
  }

  /** Pauses / resumes rendering. */
  setPaused(p) {
    this.paused = !!p;
    if (this.paused) { cancelAnimationFrame(this.raf); this.raf = 0; } else { this.lastT = 0; this.request(); }
  }

  /** Releases WebGL resources and removes the canvas. */
  destroy() {
    clearTimeout(this._roTimer);
    this.destroyed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    document.removeEventListener('visibilitychange', this._onVis);
    this.scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => disposeMaterial(m));
    });
    for (const d of this.disposables) d.dispose?.();
    this.renderer.dispose();
    this.renderer.forceContextLoss?.();
    this.canvas.remove();
  }

  /** Orbits the camera (radians). */
  orbit(dTheta, dPhi) {
    this.cam.theta += dTheta || 0;
    this.cam.phi = Math.max(0.06, Math.min(1.32, this.cam.phi + (dPhi || 0)));
    this.fitCamera();
    this.request();
  }

  /** Zooms; factor > 1 moves away. */
  zoom(f) {
    this.cam.zoom = Math.max(0.42, Math.min(2.4, this.cam.zoom * (f || 1)));
    this.fitCamera();
    this.request();
  }

  /** Back to the default 3/4 view from black's side. */
  resetCamera() {
    this.cam = { theta: 0, phi: this.defaultPhi(), zoom: 1 };
    this.fitCamera();
    this.request();
  }

  defaultPhi() { return this.cssW && this.cssW / this.cssH < 0.8 ? 0.56 : 0.74; }

  /** Slow cinematic orbit (demo mode). */
  setAutoRotate(on) {
    this.autoRotate = !!on;
    if (on) this.autoT0 = performance.now();
    this.request();
  }

  /** PNG data URL of the current frame. */
  snapshot() {
    this.render(performance.now());
    return this.canvas.toDataURL('image/png');
  }

  /* ================= scene building ================= */

  buildEnvironment() {
    // A small procedural "room": warm overhead softbox, cool window strip,
    // gradient walls. Prefiltered with PMREM for reflections.
    const env = new THREE.Scene();
    const geo = new THREE.SphereGeometry(50, 32, 16);
    const cols = [];
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / 50;
      const c = new THREE.Color();
      if (y > 0) c.setRGB(0.55 + 0.25 * y, 0.5 + 0.22 * y, 0.44 + 0.2 * y);
      else c.setRGB(0.16 + 0.1 * (1 + y), 0.11 + 0.07 * (1 + y), 0.07 + 0.05 * (1 + y));
      cols.push(c.r, c.g, c.b);
    }
    geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    env.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
    const panel = (w, h, color, k, p, look) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
      m.position.set(...p); m.lookAt(...look); env.add(m);
    };
    panel(40, 22, 0xfff0dc, 5, [-14, 38, 18], [0, 0, 0]);
    panel(60, 10, 0xcfe0ff, 2.2, [10, 14, -44], [0, 8, 0]);
    panel(12, 40, 0xffe6c4, 1.6, [46, 12, 6], [0, 8, 0]);
    const pm = new THREE.PMREMGenerator(this.renderer);
    const rt = pm.fromScene(env, 0.035);
    this.scene.environment = rt.texture;
    this.scene.environmentIntensity = 0.7;
    this.disposables.push(rt, pm);
    env.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  }

  buildLights() {
    const s = this.scene;
    s.add(new THREE.HemisphereLight(0xe6ecff, 0x3b2a1a, 0.55));
    const key = new THREE.DirectionalLight(0xffe0b8, 2.6);
    key.position.set(-38, 110, 62);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    const sc = key.shadow.camera;
    sc.left = -62; sc.right = 62; sc.top = 62; sc.bottom = -62; sc.near = 20; sc.far = 260;
    key.shadow.bias = -0.0008;
    key.shadow.normalBias = 0.05;
    key.shadow.radius = 3;
    s.add(key); s.add(key.target);
    this.key = key;
    const rim = new THREE.DirectionalLight(0xa8c4ff, 1.1);
    rim.position.set(50, 45, -90);
    s.add(rim);
    const fill = new THREE.DirectionalLight(0xffd6a8, 0.35);
    fill.position.set(70, 30, 60);
    s.add(fill);
  }

  buildFloor() {
    const tex = new THREE.CanvasTexture(tatamiTexture());
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
    const size = 240;
    tex.repeat.set(size / 90, size / 180);
    tex.offset.set(0.5 - size / 180, 0.5 - size / 360);
    // radial alpha so the floor dissolves into the scenery behind
    const ac = makeCanvas(256, 256);
    const actx = ac.getContext('2d');
    const g = actx.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, '#fff'); g.addColorStop(0.2, '#fff'); g.addColorStop(0.3, '#999'); g.addColorStop(0.4, '#2a2a2a'); g.addColorStop(0.46, '#000'); g.addColorStop(1, '#000');
    actx.fillStyle = g; actx.fillRect(0, 0, 256, 256);
    const alpha = new THREE.CanvasTexture(ac);
    const mat = new THREE.MeshStandardMaterial({ map: tex, alphaMap: alpha, transparent: true, roughness: 0.88, metalness: 0, color: 0xb4ad98 });
    mat.depthWrite = false;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    floor.renderOrder = -1;
    this.scene.add(floor);
    this.disposables.push(tex, alpha);
  }

  buildStoneAssets() {
    // biconvex lens: y = h·cos(φ)^1.1, r = R·sin(φ)
    const pts = [];
    const N = 22;
    for (let i = 0; i <= N; i++) { const f = (i / N) * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(1e-4, SR * Math.sin(f)), -SH * Math.pow(Math.cos(f), 1.1))); }
    for (let i = N - 1; i >= 0; i--) { const f = (i / N) * Math.PI / 2; pts.push(new THREE.Vector2(Math.max(1e-4, SR * Math.sin(f)), SH * Math.pow(Math.cos(f), 1.1))); }
    const geo = new THREE.LatheGeometry(pts, 48);
    const p = geo.attributes.position, uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (2 * SR) + 0.5, p.getZ(i) / (2 * SR) + 0.5);
    geo.computeVertexNormals();
    this.stoneGeo = geo;

    // AO / contact shadow decal under each stone
    const ac = makeCanvas(128, 128);
    const actx = ac.getContext('2d');
    const g = actx.createRadialGradient(64, 64, 20, 64, 64, 64);
    g.addColorStop(0, 'rgba(0,0,0,0.75)'); g.addColorStop(0.55, 'rgba(0,0,0,0.38)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    actx.fillStyle = g; actx.fillRect(0, 0, 128, 128);
    this.aoTex = new THREE.CanvasTexture(ac);
    this.disposables.push(this.aoTex);
    const aoMat = new THREE.MeshBasicMaterial({ map: this.aoTex, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const aoGeo = new THREE.PlaneGeometry(SR * 2.5, SR * 2.5).rotateX(-Math.PI / 2);
    this.aoMesh = new THREE.InstancedMesh(aoGeo, aoMat, MAXN * MAXN);
    this.aoMesh.count = 0;
    this.aoMesh.renderOrder = 1;
    this.aoMesh.frustumCulled = false;
    this.scene.add(this.aoMesh);

    this.stoneMats = { 1: null, 2: null };
    this.mk = {}; // instanced meshes
    const mkInst = (cap) => { const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial(), cap); m.count = 0; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.scene.add(m); return m; };
    for (const c of [1, 2]) {
      this.mk[`b${c}`] = mkInst(MAXN * MAXN);        // live board stones
      this.mk[`d${c}`] = mkInst(MAXN * MAXN);        // dead (faded)
      this.mk[`d${c}`].castShadow = false;
      this.mk[`bowl${c}`] = mkInst(BOWL_STONES);
      this.mk[`lid${c}`] = mkInst(LID_MAX);
    }
    // flying stones (animations)
    this.flyPool = [];
    for (let i = 0; i < 48; i++) {
      const m = new THREE.Mesh(geo, null);
      m.visible = false; m.castShadow = true;
      this.scene.add(m);
      this.flyPool.push(m);
    }
    // ghost stone
    this.ghost = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ transparent: true, opacity: 0.5, depthWrite: false }));
    this.ghost.visible = false;
    this.ghost.renderOrder = 3;
    this.scene.add(this.ghost);
  }

  makeStoneMaterials(style) {
    const old = this.stoneMats;
    const tex = (kind) => {
      const t = new THREE.CanvasTexture(striationTexture(kind));
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
    let b, w;
    switch (style) {
      case 'yunzi':
        b = new THREE.MeshPhysicalMaterial({ color: 0x0b0e0b, roughness: 0.36, clearcoat: 0.25, clearcoatRoughness: 0.35, sheen: 1, sheenColor: new THREE.Color(0x1c5a2c), sheenRoughness: 0.45 });
        w = new THREE.MeshPhysicalMaterial({ color: 0xf0e4c8, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3, sheen: 0.3, sheenColor: new THREE.Color(0xfff2d0) });
        break;
      case 'jade':
        b = new THREE.MeshPhysicalMaterial({ color: 0x0e4a2a, map: tex('jade'), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.05, emissive: new THREE.Color(0x021a0c), sheen: 0.6, sheenColor: new THREE.Color(0x3fd08a) });
        w = new THREE.MeshPhysicalMaterial({ color: 0xc9e2c2, map: tex('jade'), roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05, emissive: new THREE.Color(0x203826), sheen: 0.5, sheenColor: new THREE.Color(0xe8fff0) });
        break;
      case 'glass':
        b = new THREE.MeshPhysicalMaterial({ color: 0x080a10, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, ior: 1.5, specularIntensity: 1, transparent: true, opacity: 0.93, iridescence: 0.15 });
        w = new THREE.MeshPhysicalMaterial({ color: 0xe2ecf2, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, ior: 1.5, transparent: true, opacity: 0.72, iridescence: 0.25 });
        break;
      case 'ink':
        b = new THREE.MeshStandardMaterial({ color: 0x15130f, map: tex('ink'), roughness: 0.95 });
        w = new THREE.MeshStandardMaterial({ color: 0xf3ecdc, roughness: 0.9 });
        break;
      default:
        b = new THREE.MeshPhysicalMaterial({ color: 0x101113, map: tex('slate'), roughness: 0.58, clearcoat: 0.3, clearcoatRoughness: 0.55, sheen: 0.7, sheenColor: new THREE.Color(0x52627a), sheenRoughness: 0.5 });
        w = new THREE.MeshPhysicalMaterial({ color: 0xf6f2ea, map: tex('classic'), roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.1, sheen: 0.35, sheenColor: new THREE.Color(0xffeef4), sheenRoughness: 0.3 });
    }
    const dead = (m) => { const d = m.clone(); d.transparent = true; d.opacity = 0.42; d.depthWrite = false; return d; };
    this.stoneMats = { 1: b, 2: w, d1: dead(b), d2: dead(w) };
    for (const c of [1, 2]) {
      this.mk[`b${c}`].material = this.stoneMats[c];
      this.mk[`bowl${c}`].material = this.stoneMats[c];
      this.mk[`lid${c}`].material = this.stoneMats[c];
      this.mk[`d${c}`].material = this.stoneMats[`d${c}`];
    }
    if (old && old[1]) for (const k of Object.keys(old)) disposeMaterial(old[k], true);
  }

  buildBowls() {
    const wood = new THREE.CanvasTexture(bowlWood());
    wood.colorSpace = THREE.SRGBColorSpace;
    wood.wrapS = wood.wrapT = THREE.RepeatWrapping;
    wood.repeat.set(3, 1);
    wood.anisotropy = 8;
    this.disposables.push(wood);
    const mat = new THREE.MeshPhysicalMaterial({ map: wood, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.18 });
    // go-ke: squat rounded bowl with a thin lip
    const bowlPts = [
      [0, 0], [3.6, 0], [4.3, 0.25], [5.6, 1.4], [6.5, 3.2], [6.7, 4.6], [6.3, 6.0], [5.5, 6.9], [4.9, 7.25], [4.55, 7.3],
      [4.35, 7.15], [4.6, 6.7], [5.6, 5.4], [5.95, 4.2], [5.7, 2.8], [4.7, 1.6], [3.0, 1.15], [0, 1.0],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const bowlGeo = new THREE.LatheGeometry(bowlPts, 72);
    const lidPts = [
      [0, 0], [4.4, 0.1], [5.6, 0.45], [6.5, 1.25], [6.85, 2.0], [6.75, 2.25], [6.4, 2.1], [5.9, 1.45], [4.8, 0.9], [2.5, 0.7], [0, 0.66],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const lidGeo = new THREE.LatheGeometry(lidPts, 72);
    this.bowls = {};
    for (const c of [1, 2]) {
      const bowl = new THREE.Mesh(bowlGeo, mat);
      bowl.castShadow = bowl.receiveShadow = true;
      const lid = new THREE.Mesh(lidGeo, mat);
      lid.castShadow = lid.receiveShadow = true;
      this.scene.add(bowl, lid);
      this.bowls[c] = { bowl, lid };
    }
  }

  buildBoard() {
    // remove the previous board group
    if (this.boardGroup) {
      this.scene.remove(this.boardGroup);
      this.boardGroup.traverse((o) => { if (o.geometry) o.geometry.dispose(); });
    }
    const n = this.n;
    const L = boardLayout(n);
    this.L = L;
    const BW = L.W * MM, BD = L.H * MM;
    const T = Math.max(5.5, Math.min(13.5, BW * 0.31));
    const legH = Math.max(4, Math.min(9, BW * 0.2));
    this.BW = BW; this.BD = BD; this.T = T; this.legH = legH;
    const g = new THREE.Group();
    // block with bevelled edges
    const b = 0.32;
    const shape = new THREE.Shape();
    const hw = BW / 2 - b, hd = BD / 2 - b, cr = 0.5;
    shape.moveTo(-hw + cr, -hd);
    shape.lineTo(hw - cr, -hd); shape.quadraticCurveTo(hw, -hd, hw, -hd + cr);
    shape.lineTo(hw, hd - cr); shape.quadraticCurveTo(hw, hd, hw - cr, hd);
    shape.lineTo(-hw + cr, hd); shape.quadraticCurveTo(-hw, hd, -hw, hd - cr);
    shape.lineTo(-hw, -hd + cr); shape.quadraticCurveTo(-hw, -hd, -hw + cr, -hd);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: T - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 4 });
    geo.rotateX(-Math.PI / 2);
    geo.computeBoundingBox();
    geo.translate(0, legH - geo.boundingBox.min.y, 0);
    geo.computeBoundingBox();
    this.topY = geo.boundingBox.max.y;
    this.topMat = this.topMat || new THREE.MeshPhysicalMaterial({ roughness: 0.4, clearcoat: 0.45, clearcoatRoughness: 0.28 });
    this.sideMat = this.sideMat || new THREE.MeshPhysicalMaterial({ roughness: 0.45, clearcoat: 0.4, clearcoatRoughness: 0.3, color: 0xc9b7a2 });
    const block = new THREE.Mesh(geo, [this.topMat, this.sideMat]);
    block.castShadow = block.receiveShadow = true;
    g.add(block);
    // kuchinashi legs (gardenia fruit with six ridges)
    const prof = [[0, 0], [0.9, 0.05], [1.9, 0.5], [2.5, 1.4], [2.75, 2.6], [2.6, 3.8], [2.1, 4.9], [1.5, 5.7], [1.25, 6.2], [1.6, 6.6], [1.9, 7.0], [1.95, 7.6], [0, 7.6]];
    const ls = legH / 7.6, lr = Math.max(0.55, Math.min(1.15, BW / 44));
    const legGeo = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(Math.max(1e-3, x * lr), y * ls)), 60, 0, Math.PI * 2);
    const lp = legGeo.attributes.position;
    for (let i = 0; i < lp.count; i++) {
      const x = lp.getX(i), y = lp.getY(i), z = lp.getZ(i);
      const th = Math.atan2(z, x);
      const k = 1 + 0.085 * Math.cos(6 * th) * Math.sin(Math.min(1, y / (legH * 0.82)) * Math.PI);
      lp.setX(i, x * k); lp.setZ(i, z * k);
    }
    legGeo.computeVertexNormals();
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(legGeo, this.sideMat);
      leg.position.set(sx * BW * 0.32, 0, sz * BD * 0.32);
      leg.castShadow = leg.receiveShadow = true;
      g.add(leg);
    }
    // overlay planes: lower (on the wood) and upper (on top of stones)
    const mkOverlay = (y, order) => {
      const c = makeCanvas(4, 4);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      const m = new THREE.Mesh(new THREE.PlaneGeometry(BW, BD).rotateX(-Math.PI / 2),
        new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
      m.position.y = y;
      m.renderOrder = order;
      m.visible = false;
      g.add(m);
      return { mesh: m, canvas: c, tex };
    };
    if (this.overlays) for (const o of this.overlays) { o.tex.dispose(); o.mesh.material.dispose(); }
    this.overlays = [mkOverlay(this.topY + 0.012, 2), mkOverlay(this.topY + 2 * SH + 0.03, 4)];
    this.scene.add(g);
    this.boardGroup = g;
    this.overlaySig = ['', ''];

    // bowls & lids beside the board, on the tatami
    const bx = BW / 2 + 10.5;
    this.bowls[1].bowl.position.set(bx, 0, BD * 0.5 - 7);
    this.bowls[1].lid.position.set(bx + 1.5, 0, BD * 0.5 - 23);
    this.bowls[2].bowl.position.set(-bx, 0, -BD * 0.5 + 7);
    this.bowls[2].lid.position.set(-bx - 1.5, 0, -BD * 0.5 + 23);
    this.fillBowls();
    this.key.target.position.set(0, this.topY, 0);
    this.fitCamera();
  }

  /** Grid coordinates → world position of the intersection. */
  world(x, y, out = new THREE.Vector3()) {
    const L = this.L;
    return out.set(-this.BW / 2 + (L.mx + x * L.cw) * MM, this.topY, -this.BD / 2 + (L.my + y * L.ch) * MM);
  }

  jitter(x, y) {
    const L = this.L;
    return [(hash2(x, y, 11) - 0.5) * 0.045 * L.cw * MM, (hash2(x, y, 23) - 0.5) * 0.04 * L.ch * MM, hash2(x, y, 37) * Math.PI * 2];
  }

  fillBowls() {
    const r = rng(99);
    for (const c of [1, 2]) {
      const m = this.mk[`bowl${c}`];
      const base = this.bowls[c].bowl.position;
      for (let i = 0; i < BOWL_STONES; i++) {
        const a = r() * Math.PI * 2, rad = 4.6 * Math.sqrt(r());
        const layer = i / BOWL_STONES;
        const y = 2.4 + layer * 3.6 + (1 - (rad / 4.6) ** 2) * 0.6 * layer;
        tmpE.set((r() - 0.5) * 0.7, r() * Math.PI * 2, (r() - 0.5) * 0.7);
        tmpQ.setFromEuler(tmpE);
        tmpM.compose(tmpV.set(base.x + Math.cos(a) * rad, y, base.z + Math.sin(a) * rad), tmpQ, tmpS.set(1, 1, 1));
        m.setMatrixAt(i, tmpM);
      }
      m.count = BOWL_STONES;
      m.instanceMatrix.needsUpdate = true;
    }
  }

  /** Position of the k-th prisoner in a lid. */
  lidSlot(c, k, out = new THREE.Vector3()) {
    const base = this.bowls[c].lid.position;
    const perLayer = 26;
    const layer = Math.floor(k / perLayer), j = k % perLayer;
    const a = j * 2.399963 + layer * 0.9;
    const rad = Math.min(5.2, 0.95 * Math.sqrt(j + 0.5));
    return out.set(base.x + Math.cos(a) * rad, 0.66 + SH + layer * 0.55 + (rad / 5.2) ** 2 * 1.0, base.z + Math.sin(a) * rad);
  }

  applyTheme() {
    this.makeStoneMaterials(this.theme.stones || 'classic');
    const kind = this.theme.board || 'kaya';
    // side grain
    const side = new THREE.CanvasTexture(sideGrain(kind, this.theme.boardColor));
    side.colorSpace = THREE.SRGBColorSpace;
    side.wrapS = side.wrapT = THREE.RepeatWrapping;
    side.repeat.set(1 / (Math.max(this.BW, this.BD) + 0.5), 1 / 30);
    side.offset.set(0.5, 0.5);
    side.anisotropy = 8;
    if (this.sideMat.map) this.sideMat.map.dispose();
    this.sideMat.map = side;
    this.sideMat.color.set(kind === 'jade' ? 0xa0b8a8 : 0xa8927a);
    const glossy = kind === 'jade' || kind === 'ebony';
    this.topMat.roughness = kind === 'jade' ? 0.16 : glossy ? 0.3 : 0.42;
    this.topMat.clearcoat = glossy ? 0.9 : 0.45;
    this.sideMat.needsUpdate = true;
    this.redrawTop();
    this.overlaySig = ['', ''];
    this.syncStones();
    this.refreshOverlays();
  }

  redrawTop() {
    if (!this.L || !this.topMat) return;
    const L = this.L, res = this.topRes || 2048;
    const W = res, H = Math.round(res * L.H / L.W);
    const c = this.topCanvas && this.topCanvas.width === W && this.topCanvas.height === H ? this.topCanvas : makeCanvas(W, H);
    this.topCanvas = c;
    const ctx = c.getContext('2d');
    const kind = this.theme.board || 'kaya';
    const wres = 2048;
    const surf = boardSurface(kind, wres, wres * L.H / L.W, wres / L.W, this.theme.boardColor);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(surf, 0, 0, W, H);
    // gentle edge darkening (handling patina)
    const vg = ctx.createRadialGradient(W / 2, H / 2, W * 0.42, W / 2, H / 2, W * 0.8);
    vg.addColorStop(0, 'rgba(40,20,5,0)'); vg.addColorStop(1, 'rgba(40,20,5,0.18)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    drawGrid(ctx, L, 0, 0, W / L.W, { lineColor: this.theme.lineColor || defaultLineColor(kind), coords: this.opts.coords, dark: boardIsDark(this.theme) });
    if (!this.topTex || this.topTex.image !== c) {
      this.topTex?.dispose();
      this.topTex = new THREE.CanvasTexture(c);
      this.topTex.colorSpace = THREE.SRGBColorSpace;
      this.topTex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
      this.topTex.wrapS = this.topTex.wrapT = THREE.ClampToEdgeWrapping;
      this.topMat.map = this.topTex;
      this.topMat.needsUpdate = true;
    }
    this.topTex.repeat.set(1 / this.BW, 1 / this.BD);
    this.topTex.offset.set(0.5, 0.5);
    this.topTex.needsUpdate = true;
    this.request();
  }

  /* ================= state → meshes ================= */

  animating() { return this.opts.animations && !prefersReducedMotion(); }

  makeAnim(type, s, t0) {
    const a = { type, x: s.x, y: s.y, color: s.color, t0, dur: type === 'place' ? PLACE_MS : CAPTURE_MS, mesh: null };
    a.to = new THREE.Vector3();
    a.from = new THREE.Vector3();
    const [jx, jz, rot] = this.jitter(s.x, s.y);
    a.rot = rot;
    const p = this.world(s.x, s.y).add(tmpV.set(jx, SH, jz));
    if (type === 'place') {
      const bp = this.bowls[s.color].bowl.position;
      a.from.set(bp.x, 8.5, bp.z);
      a.to.copy(p);
    } else {
      a.from.copy(p);
      const capt = 3 - s.color;
      const inflight = this.anims.filter((o) => o.type === 'capture' && o.color === s.color).length;
      const pris = this.prisonerCount(capt);
      this.lidSlot(capt, Math.min(LID_MAX - 1, Math.max(0, pris - 1 - inflight)), a.to);
    }
    return a;
  }

  prisonerCount(c) {
    const p = this.view.prisoners || {};
    return Math.max(0, Math.floor((c === 1 ? p.black : p.white) || 0));
  }

  finishAnims() { this.anims = []; for (const m of this.flyPool) m.visible = false; }

  /** Rebuilds instance matrices for board stones, AO decals, lids, ghost. */
  syncStones(now = performance.now()) {
    const n = this.n, v = this.view, b = v.board;
    const placing = new Set();
    for (const a of this.anims) if (a.type === 'place' && now < a.t0 + a.dur) placing.add(a.y * n + a.x);
    const cnt = { b1: 0, b2: 0, d1: 0, d2: 0 };
    let ao = 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = y * n + x, c = b[i];
      if (c !== 1 && c !== 2) continue;
      if (placing.has(i)) continue;
      const [jx, jz, rot] = this.jitter(x, y);
      this.world(x, y, tmpV).add(tmpS.set(jx, SH, jz));
      tmpQ.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, rot);
      tmpM.compose(tmpV, tmpQ, tmpS.set(1, 1, 1));
      const dead = v.dead && v.dead[i];
      const key = (dead ? 'd' : 'b') + c;
      this.mk[key].setMatrixAt(cnt[key]++, tmpM);
      if (!dead) {
        tmpV.y = this.topY + 0.004;
        tmpV.x += 0.12; tmpV.z += 0.16;
        tmpM.compose(tmpV, tmpQ.identity(), tmpS.set(1, 1, 1));
        this.aoMesh.setMatrixAt(ao++, tmpM);
      }
    }
    for (const k of Object.keys(cnt)) { this.mk[k].count = cnt[k]; this.mk[k].instanceMatrix.needsUpdate = true; }
    this.aoMesh.count = ao;
    this.aoMesh.instanceMatrix.needsUpdate = true;
    // lids: prisoners minus those still flying
    for (const c of [1, 2]) {
      const flying = this.anims.filter((a) => a.type === 'capture' && a.color === 3 - c && now < a.t0 + a.dur).length;
      const k = Math.min(LID_MAX, Math.max(0, this.prisonerCount(c) - flying));
      const m = this.mk[`lid${3 - c}`];
      // black's lid (c=1) holds white stones: mesh lid2 instances positioned in lid 1
      for (let j = 0; j < k; j++) {
        this.lidSlot(c, j, tmpV);
        tmpE.set((hash2(j, c, 5) - 0.5) * 0.25, hash2(j, c, 6) * 6.28, (hash2(j, c, 7) - 0.5) * 0.25);
        tmpM.compose(tmpV, tmpQ.setFromEuler(tmpE), tmpS.set(1, 1, 1));
        m.setMatrixAt(j, tmpM);
      }
      m.count = k;
      m.instanceMatrix.needsUpdate = true;
    }
    // ghost
    const gh = v.ghost;
    if (gh && inBounds(gh.x, gh.y, n) && !b[gh.y * n + gh.x]) {
      const src = this.stoneMats[gh.color === 2 ? 2 : 1];
      const gm = this.ghost.material;
      if (gm.userData.src !== src) {
        gm.dispose();
        this.ghost.material = src.clone();
        this.ghost.material.transparent = true;
        this.ghost.material.opacity = 0.5;
        this.ghost.material.depthWrite = false;
        this.ghost.material.userData.src = src;
      }
      this.world(gh.x, gh.y, this.ghost.position).y += SH;
      this.ghost.visible = true;
    } else this.ghost.visible = false;
    this.dirty = true;
  }

  /** Draws the marker overlays when their content changed. */
  refreshOverlays() {
    if (!this.overlays) return;
    const n = this.n, v = this.view, L = this.L;
    const res = Math.min(this.topRes || 2048, 4096);
    const W = res, H = Math.round(res * L.H / L.W), s = W / L.W;
    const px = (x) => (L.mx + x * L.cw) * s, py = (y) => (L.my + y * L.ch) * s;
    const cw = L.cw * s, ch = L.ch * s, R = Math.min(L.cw, L.ch) * 0.995 * s / 2;
    const now = performance.now();
    const placing = new Set(this.anims.filter((a) => a.type === 'place' && now < a.t0 + a.dur).map((a) => a.y * n + a.x));
    const b = new Uint8Array(v.board);
    for (const i of placing) b[i] = 0; // markers wait until the stone has landed
    const lowItems = [], highItems = [`p${[...placing].join(',')}`];
    if (v.heat) lowItems.push('h' + Array.from(v.heat, (h) => Math.round(h * 20)).join(','));
    if (v.territory) {
      for (let i = 0; i < n * n; i++) if (v.territory[i]) (b[i] ? highItems : lowItems).push(`t${i}:${v.territory[i]}`);
    }
    for (const m of v.marks) if (inBounds(m.x, m.y, n)) (b[m.y * n + m.x] ? highItems : lowItems).push(`m${m.x},${m.y},${m.type},${m.text || ''},${m.color || ''},${b[m.y * n + m.x]}`);
    const curHigh = !!(v.cursor && inBounds(v.cursor.x, v.cursor.y, n) && b[v.cursor.y * n + v.cursor.x]);
    if (v.cursor && inBounds(v.cursor.x, v.cursor.y, n)) (curHigh ? highItems : lowItems).push(`c${v.cursor.x},${v.cursor.y}`);
    const marked = new Set(v.marks.map((m) => m.y * n + m.x));
    if (v.last && inBounds(v.last.x, v.last.y, n) && b[v.last.y * n + v.last.x]) highItems.push(`l${v.last.x},${v.last.y},${b[v.last.y * n + v.last.x]}`);
    if (this.opts.moveNumbers && v.numbers) for (let i = 0; i < n * n; i++) if (v.numbers[i] && b[i]) highItems.push(`n${i}:${v.numbers[i]}:${b[i]}:${v.dead && v.dead[i] ? 1 : 0}`);
    const sigs = [`${W}|${lowItems.join(';')}`, `${W}|${highItems.join(';')}|${this.theme.board}`];
    const dark = boardIsDark(this.theme);
    const contrast = (c) => (c === 1 ? '#f6efe0' : '#16110d');
    const emptyInk = dark ? '#f3ead6' : '#1a120b';
    for (let k = 0; k < 2; k++) {
      if (sigs[k] === this.overlaySig[k]) continue;
      this.overlaySig[k] = sigs[k];
      const o = this.overlays[k];
      const items = k ? highItems : lowItems;
      o.mesh.visible = items.length > k;
      if (items.length <= k) continue;
      if (o.canvas.width !== W || o.canvas.height !== H) {
        o.canvas = makeCanvas(W, H);
        o.tex.dispose();
        o.tex = new THREE.CanvasTexture(o.canvas);
        o.tex.colorSpace = THREE.SRGBColorSpace;
        o.tex.anisotropy = this.renderer.capabilities.getMaxAnisotropy();
        o.mesh.material.map = o.tex;
        o.mesh.material.needsUpdate = true;
      }
      const ctx = o.canvas.getContext('2d');
      ctx.clearRect(0, 0, W, H);
      const jit = (x, y) => { if (!b[y * n + x]) return [0, 0]; const [jx, jz] = this.jitter(x, y); return [jx / MM * s, jz / MM * s]; };
      if (k === 0) {
        if (v.heat) {
          for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
            const h = v.heat[y * n + x];
            if (!h || Math.abs(h) < 0.06) continue;
            ctx.fillStyle = h > 0 ? `rgba(10,8,6,${Math.min(0.5, Math.abs(h) * 0.5)})` : `rgba(255,252,244,${Math.min(0.6, Math.abs(h) * 0.6)})`;
            ctx.fillRect(px(x) - cw / 2, py(y) - ch / 2, cw, ch);
          }
        }
      }
      if (v.territory) {
        const q = Math.min(cw, ch) * 0.34;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          const i = y * n + x, t = v.territory[i];
          if ((t !== 1 && t !== 2) || (!!b[i]) !== (k === 1)) continue;
          const [jx, jy] = jit(x, y);
          const cx = px(x) + jx, cy = py(y) + jy;
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          ctx.fillRect(cx - q / 2 + q * 0.08, cy - q / 2 + q * 0.12, q, q);
          ctx.fillStyle = t === 1 ? '#14110f' : '#f7f2e6';
          ctx.fillRect(cx - q / 2, cy - q / 2, q, q);
        }
      }
      for (const m of v.marks) {
        if (!inBounds(m.x, m.y, n)) continue;
        const c = b[m.y * n + m.x];
        if ((!!c) !== (k === 1)) continue;
        const [jx, jy] = jit(m.x, m.y);
        drawMark(ctx, m, px(m.x) + jx, py(m.y) + jy, R, c, m.color || (c ? contrast(c) : emptyInk), this.theme);
      }
      if ((k === 1) === curHigh && v.cursor && inBounds(v.cursor.x, v.cursor.y, n)) {
        const cx = px(v.cursor.x), cy = py(v.cursor.y);
        const hw = cw * 0.52, hh = ch * 0.52, kk = Math.min(cw, ch) * 0.22;
        const path = () => {
          ctx.beginPath();
          for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
            ctx.moveTo(cx + sx * hw, cy + sy * hh - sy * kk); ctx.lineTo(cx + sx * hw, cy + sy * hh); ctx.lineTo(cx + sx * hw - sx * kk, cy + sy * hh);
          }
        };
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        ctx.fillStyle = 'rgba(240,205,124,0.2)';
        ctx.fillRect(cx - hw, cy - hh, hw * 2, hh * 2);
        path(); ctx.lineWidth = cw * 0.12; ctx.strokeStyle = 'rgba(20,12,6,0.75)'; ctx.stroke();
        path(); ctx.lineWidth = cw * 0.06; ctx.strokeStyle = '#f0cd7c'; ctx.stroke();
      }
      if (k === 1) {
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        const isLast = (x, y) => v.last && v.last.x === x && v.last.y === y;
        if (this.opts.moveNumbers && v.numbers) {
          for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
            const i = y * n + x, num = v.numbers[i], c = b[i];
            if (!num || !c || marked.has(i)) continue;
            const str = String(num);
            const fs = R * (str.length >= 3 ? 0.62 : 0.8);
            ctx.font = `700 ${fs}px Cinzel, 'Times New Roman', serif`;
            ctx.fillStyle = isLast(x, y) ? '#e04a36' : contrast(c);
            ctx.globalAlpha = v.dead && v.dead[i] ? 0.5 : 0.95;
            const [jx, jy] = jit(x, y);
            ctx.fillText(str, px(x) + jx, py(y) + jy + fs * 0.06);
          }
          ctx.globalAlpha = 1;
        }
        if (v.last && inBounds(v.last.x, v.last.y, n) && !(this.opts.moveNumbers && v.numbers && v.numbers[v.last.y * n + v.last.x])) {
          const c = b[v.last.y * n + v.last.x];
          if (c) {
            const [jx, jy] = jit(v.last.x, v.last.y);
            ctx.lineWidth = R * 0.14;
            ctx.strokeStyle = c === 1 ? 'rgba(246,239,224,0.95)' : 'rgba(22,17,13,0.9)';
            ctx.beginPath(); ctx.arc(px(v.last.x) + jx, py(v.last.y) + jy, R * 0.42, 0, Math.PI * 2); ctx.stroke();
          }
        }
      }
      o.tex.needsUpdate = true;
    }
    this.dirty = true;
  }

  /* ================= camera ================= */

  camPos(theta, phi, d, out) {
    return out.set(
      this.target.x + d * Math.sin(phi) * Math.sin(theta),
      this.target.y + d * Math.cos(phi),
      this.target.z + d * Math.sin(phi) * Math.cos(theta),
    );
  }

  /** Places the camera so the whole board is visible and as large as possible. */
  fitCamera() {
    if (!this.L || !this.cssW) return;
    const cam = this.camera;
    const { BW, BD, topY, legH } = this;
    const pts = [];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pts.push(new THREE.Vector3(sx * BW / 2, topY + 0.9, sz * BD / 2));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) pts.push(new THREE.Vector3(sx * BW / 2, legH * 0.7, sz * BD / 2));
    const aspect = this.cssW / this.cssH;
    cam.aspect = aspect;
    // wider field of view in portrait so the board stays big
    cam.fov = aspect < 0.8 ? 38 : 30;
    cam.near = 1; cam.far = 5000;
    cam.updateProjectionMatrix();
    const { theta, phi } = this.cam;
    const margin = aspect < 0.8 ? 0.94 : 0.9;
    this.target.set(0, topY * 0.85, 0);
    let d = 100;
    for (let iter = 0; iter < 3; iter++) {
      let lo = 5, hi = 2000;
      for (let k = 0; k < 28; k++) {
        const mid = (lo + hi) / 2;
        this.camPos(theta, phi, mid, cam.position);
        cam.lookAt(this.target);
        cam.updateMatrixWorld();
        let ok = true;
        for (const p of pts) {
          tmpV.copy(p).project(cam);
          if (Math.abs(tmpV.x) > margin || Math.abs(tmpV.y) > margin || tmpV.z > 1) { ok = false; break; }
        }
        if (ok) hi = mid; else lo = mid;
      }
      d = hi;
      // re-centre: shift target so the projected bounds are centred
      this.camPos(theta, phi, d, cam.position);
      cam.lookAt(this.target);
      cam.updateMatrixWorld();
      let minX = 9, maxX = -9, minY = 9, maxY = -9;
      for (const p of pts) { tmpV.copy(p).project(cam); minX = Math.min(minX, tmpV.x); maxX = Math.max(maxX, tmpV.x); minY = Math.min(minY, tmpV.y); maxY = Math.max(maxY, tmpV.y); }
      const cy = (minY + maxY) / 2, cx = (minX + maxX) / 2;
      if (Math.abs(cy) < 0.005 && Math.abs(cx) < 0.005) break;
      // move target in camera space
      const right = tmpS.setFromMatrixColumn(cam.matrixWorld, 0);
      const up = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
      const hh = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2)) * d;
      this.target.addScaledVector(up, cy * hh).addScaledVector(right, cx * hh * aspect);
    }
    this.camPos(theta, phi, d * this.cam.zoom, cam.position);
    cam.lookAt(this.target);
    cam.near = Math.max(1, d * this.cam.zoom * 0.2);
    cam.far = d * this.cam.zoom + 600;
    cam.updateProjectionMatrix();
    this.dirty = true;
  }

  /* ================= loop ================= */

  request() {
    this.dirty = true;
    if (this.raf || this.paused || this.destroyed || document.hidden) return;
    this.raf = requestAnimationFrame(() => { this.raf = 0; this.tick(); });
  }

  tick() {
    if (this.paused || this.destroyed) return;
    const now = performance.now();
    const dt = this.lastT ? Math.min(0.1, (now - this.lastT) / 1000) : 0.016;
    this.lastT = now;
    if (this.autoRotate) {
      const t = (now - (this.autoT0 || now)) / 1000;
      this.cam.theta += dt * 0.1;
      this.cam.phi = 0.78 + Math.sin(t * 0.13) * 0.16;
      this.fitCamera();
    }
    const active = this.anims.length > 0 || this.autoRotate;
    this.stepAnims(now);
    this.render(now);
    if (active) {
      this.trackPerf(now);
      this.raf = requestAnimationFrame(() => { this.raf = 0; this.tick(); });
    } else this.lastT = 0;
  }

  trackPerf(now) {
    const ft = this.frameTimes;
    ft.push(now);
    if (ft.length > 50) ft.shift();
    if (ft.length === 50) {
      const avg = (ft[49] - ft[0]) / 49;
      if (avg > 30 && this.pr > 1) {
        this.pr = Math.max(1, this.pr - 0.25);
        this.frameTimes = [];
        this.resize();
      }
    }
  }

  stepAnims(now) {
    let changed = false;
    let used = 0;
    for (const m of this.flyPool) m.visible = false;
    const keep = [];
    for (const a of this.anims) {
      const t = (now - a.t0) / a.dur;
      if (t >= 1) { changed = true; continue; }
      keep.push(a);
      const m = this.flyPool[used++];
      if (!m) continue;
      m.material = this.stoneMats[a.color];
      if (t < 0) {
        if (a.type === 'capture') { m.visible = true; m.position.copy(a.from); m.rotation.set(0, a.rot, 0); }
        continue;
      }
      m.visible = true;
      if (a.type === 'place') {
        const ft = 0.8;
        if (t < ft) {
          const u = t / ft;
          const e = u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
          m.position.lerpVectors(a.from, a.to, e);
          m.position.y += Math.sin(u * Math.PI) * 9 * (1 - u * 0.4);
          m.rotation.set((1 - e) * 0.9, a.rot + (1 - e) * 2.5, (1 - e) * 0.4);
        } else {
          const u = (t - ft) / (1 - ft);
          m.position.copy(a.to);
          m.position.y += Math.sin(u * Math.PI) * 0.22 * (1 - u);
          m.rotation.set(Math.sin(u * Math.PI * 2) * 0.03 * (1 - u), a.rot, 0);
        }
      } else {
        const e = t * t * (3 - 2 * t);
        m.position.lerpVectors(a.from, a.to, e);
        m.position.y += Math.sin(t * Math.PI) * 12;
        m.rotation.set(t * 4, a.rot + t * 3, t * 2);
      }
    }
    if (changed) { this.anims = keep; this.syncStones(now); this.refreshOverlays(); }
    else {
      // stones that just started landing need their instance removed
      if (!this._lastAnimCount || this._lastAnimCount !== this.anims.length) this.syncStones(now);
    }
    this._lastAnimCount = this.anims.length;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
    this.dirty = false;
  }

  /* ================= pointer ================= */

  rayPoint(e) {
    const r = this.canvas.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = -((e.clientY - r.top) / r.height) * 2 + 1;
    const ray = this.raycaster || (this.raycaster = new THREE.Raycaster());
    ray.setFromCamera({ x: nx, y: ny }, this.camera);
    const o = ray.ray.origin, d = ray.ray.direction;
    const planeY = this.topY + SH;
    if (Math.abs(d.y) < 1e-6) return null;
    const t = (planeY - o.y) / d.y;
    if (t < 0) return null;
    const X = o.x + d.x * t, Z = o.z + d.z * t;
    const L = this.L;
    const fx = (X + this.BW / 2 - L.mx * MM) / (L.cw * MM), fy = (Z + this.BD / 2 - L.my * MM) / (L.ch * MM);
    const x = Math.round(fx), y = Math.round(fy);
    if (!inBounds(x, y, this.n) || Math.abs(fx - x) > 0.5 || Math.abs(fy - y) > 0.5) return null;
    return { x, y };
  }

  pointerDown(e) {
    this.canvas.setPointerCapture?.(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, button: e.button, type: e.pointerType, moved: false });
    if (this.pointers.size > 1) this.multi = true;
    if (e.pointerType === 'touch' && this.pointers.size === 1) { this.multi = false; this.hoverAt(e); }
  }

  pointerMove(e) {
    const p = this.pointers.get(e.pointerId);
    if (p) {
      const dx = e.clientX - p.x, dy = e.clientY - p.y;
      if (Math.hypot(e.clientX - p.sx, e.clientY - p.sy) > 6) p.moved = true;
      if (this.pointers.size >= 2) {
        // two-finger: orbit by centroid motion, zoom by pinch
        const pts = [...this.pointers.values()];
        const before = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        p.x = e.clientX; p.y = e.clientY;
        const after = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        if (before > 0 && after > 0) this.zoom(before / after);
        this.orbit(-dx / this.cssW * 1.6, -dy / this.cssH * 1.2);
        return;
      }
      p.x = e.clientX; p.y = e.clientY;
      if ((e.buttons & 2) || (e.buttons & 4)) {
        this.canvas.classList.add('is-orbiting');
        this.orbit(-dx / this.cssW * 3.2, -dy / this.cssH * 2.2);
        return;
      }
    }
    if (!this.multi) this.hoverAt(e);
  }

  hoverAt(e) {
    if (!this.opts.hover) return;
    const pt = this.rayPoint(e);
    if (!pt) { this.emitLeave(); return; }
    if (!this.hoverPt || this.hoverPt.x !== pt.x || this.hoverPt.y !== pt.y) {
      this.hoverPt = pt;
      this.onPoint(pt.x, pt.y, 'hover');
    }
  }

  pointerUp(e) {
    const p = this.pointers.get(e.pointerId);
    this.pointers.delete(e.pointerId);
    this.canvas.classList.remove('is-orbiting');
    if (!p) return;
    const wasMulti = this.multi;
    if (this.pointers.size === 0) this.multi = false;
    if (p.moved || wasMulti || p.button !== 0) return;
    const pt = this.rayPoint(e);
    if (pt) this.onPoint(pt.x, pt.y, 'click');
  }

  emitLeave() {
    if (this.hoverPt) { this.hoverPt = null; this.onPoint(-1, -1, 'leave'); }
  }
}

function clampSize(n) { return Math.max(5, Math.min(25, Math.round(Number(n) || 19))); }
function inBounds(x, y, n) { return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && y >= 0 && x < n && y < n; }
function disposeMaterial(m, withMaps = false) {
  if (!m) return;
  if (withMaps) for (const k of ['map', 'roughnessMap', 'alphaMap']) if (m[k] && m[k].dispose) m[k].dispose();
  m.dispose();
}

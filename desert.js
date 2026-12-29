/* Life OS, the desert. Everything is sand, and only the doorways have colour.
   The moon holds one grain for every second left today. Hold it, and it becomes the compass. */
{
  const DOORS = [
    { id: 'tasks', name: 'Tasks', hot: [1.0, 0.36, 0.12], cool: [1.0, 0.27, 0.48] },
    { id: 'macros', name: 'Macros', hot: [0.74, 0.95, 1.0], cool: [0.34, 0.62, 1.0] },
  ];
  const DAY = 86400, WIND = 2600, D = 12, ROOM = 2; // D: how far back the eye stands
  const { clamp, ptr } = Kit, mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), near = (v, to, k) => v + (to - v) * Math.min(1, k);
  const cv = document.getElementById('c'), nav = document.getElementById('doors');
  const btn = DOORS.map(d => { const b = document.createElement('button'); b.type = 'button'; b.textContent = d.name; nav.append(b); return b; });
  const gl = cv.getContext('webgl2', { antialias: false, alpha: false, depth: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!parent.STILL });
  const live = DOORS.map(() => ({ n: '', part: 0.4 }));

  /* ---------- where things stand, for a wide window or a phone ---------- */
  const v = { w: 1, h: 1, S: 1, shift: 0, tall: false, hw: 1, dw: 1, dh: 1, sh: 1, cx: 1, moon: [0, 0, 0.2], dial: 0.2,
    sx: 0, sy: 0, fly: 0, to: 0, flood: 0, wake: 0, gather: 0, form: 0, holding: false, found: false, needle: 0, spin: 0, glow: [1, 1], pick: -1 };
  function lay(w, h) {
    v.w = w; v.h = h; const a = w / h; v.tall = a < 0.95;
    // a phone with little height gets smaller stones, so the moon keeps its sky
    const wide = v.tall ? Math.max(4.78, 9.4 * a) : Math.max(9.4 * a, 11.4), high = wide / a;
    v.S = high / D; v.shift = v.S * (v.tall ? 0.165 : 0.075);
    v.hw = v.tall ? 1.10 : 1.34; v.dw = v.tall ? 0.80 : 0.98; v.dh = v.tall ? 3.5 : 3.5; v.sh = v.dh + v.hw + 0.02;
    v.cx = v.tall ? 1.19 : 3.75;
    const top = (v.sh - 1.3) / high - 0.165, R = Math.min(0.40 * a, (0.5 - top) / 2 + 0.018); v.moon = v.tall ? [0, 0.487 - R, R] : [0, 0.215, 0.235];
    v.dial = Math.min(0.24, a * 0.37);
  }
  const door = k => [(k ? 1 : -1) * v.cx, v.dw, v.dh];

  /* ---------- the dunes, worked out once ---------- */
  const fr = x => x - Math.floor(x), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
  const hash = (x, y) => { x = fr(x * 123.34); y = fr(y * 456.21); const d = x * (x + 45.32) + y * (y + 45.32); return fr((x + d) * (y + d)); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mix(mix(hash(i, j), hash(i + 1, j), f), mix(hash(i, j + 1), hash(i + 1, j + 1), f), g); };
  function dune(x, z) {
    const w = x * 0.085 + z * 0.150 + 1.25 * noise(x * 0.115 + 4, z * 0.115 + 4), c = 1 - Math.abs(fr(w) * 2 - 1);
    const side = sm(2.8, 9.5, Math.abs(x + 0.4) - z * 0.05), a = 0.11 + 0.95 * side * sm(-6, 2, z) + 0.62 * sm(-6, -30, z);
    const m = 0.35 + 0.95 * noise(x * 0.075 + 21, z * 0.075 + 21);
    const w2 = x * -0.23 + z * 0.31 + 0.9 * noise(x * 0.21 + 17, z * 0.21 + 17), c2 = 1 - Math.abs(fr(w2) * 2 - 1);
    return c * c * a * m + c2 * c2 * a * 0.30 - 0.10;
  }
  const landAt = (x, z) => dune(x, z) - brushAt(x, z);

  /* ---------- what fingers and feet leave in the sand ---------- */
  const BW = 360, BH = 320, brush = new Float32Array(BW * BH); let brushed = false, stale = 0;
  const brushAt = (x, z) => { const i = Math.floor((x + 7) / 14 * BW), j = Math.floor(z / 12.5 * BH); return i < 0 || j < 0 || i >= BW || j >= BH ? 0 : brush[j * BW + i]; };
  function press(x, z, rx, rz, depth, turn = 0) {
    const c = Math.cos(turn), s = Math.sin(turn), R = Math.max(rx, rz) * 2.6, i0 = Math.max(0, Math.floor((x - R + 7) / 14 * BW)), i1 = Math.min(BW - 1, Math.ceil((x + R + 7) / 14 * BW)), j0 = Math.max(0, Math.floor((z - R) / 12.5 * BH)), j1 = Math.min(BH - 1, Math.ceil((z + R) / 12.5 * BH));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const dx = (i + 0.5) / BW * 14 - 7 - x, dz = (j + 0.5) / BH * 12.5 - z, u = (c * dx + s * dz) / rx, w = (c * dz - s * dx) / rz, r = Math.sqrt(u * u + w * w);
      const h = depth * Math.exp(-r * r * r * 0.9) - depth * 0.42 * Math.exp(-((r - 1.65) ** 2) * 5), n = j * BW + i, b = brush[n];
      if (h > 0.0006 ? h > b : b <= 0.0006 && h < b) brush[n] = h;
    }
    brushed = true; stale = 0;
  }
  function settle(dt) {        // the wind fills everything in again
    if (!brushed) return; const k = Math.exp(-dt / 26); let top = 0;
    for (let i = 0; i < brush.length; i++) { const b = brush[i] *= k; if (b > top) top = b; }
    if (top < 0.0008) { brush.fill(0); brushed = false; }
    stale = 0;
  }

  /* ---------- the person ---------- */
  const man = { x: 0, z: 3.5, y: 0, yaw: 0, ph: 0, st: 0, at: 0, half: 0, there: true };
  const J = new Float32Array(57);
  function pose(t) {
    const s = Math.sin(man.ph), c = Math.cos(man.ph), a = man.st, H = 0.86, b = Math.sin(t * 1.5) * 0.004 * (1 - a);
    const fx = Math.sin(man.yaw), fz = -Math.cos(man.yaw), rx = Math.cos(man.yaw), rz = Math.sin(man.yaw);
    const leg = (sg, sn, cs) => {
      const th = a * 0.46 * sn + 0.02, kn = a * 0.98 * Math.max(0, cs) ** 1.4 + 0.05 + a * 0.10 * Math.max(0, sn);
      const hip = [sg * 0.085, 0, 0], k = [sg * 0.088, -0.43 * Math.cos(th), 0.43 * Math.sin(th)], f = th - kn;
      const an = [sg * 0.092, k[1] - 0.42 * Math.cos(f), k[2] + 0.42 * Math.sin(f)], fl = a * (sn > 0 ? 0.22 * sn : 0.55 * sn * (1 - Math.max(0, cs)));
      return [hip, k, an, [sg * (0.105 + 0.02 * (1 - a)), an[1] - 0.035 + 0.13 * Math.sin(fl), an[2] + 0.135 * Math.cos(fl)]];
    };
    const L = leg(-1, s, c), R = leg(1, -s, -c), low = Math.min(L[2][1], R[2][1], L[3][1] + 0.03, R[3][1] + 0.03), hipY = 0.055 - low, lean = a * 0.05;
    const arm = (sg, sn) => { const u = sn * a * 0.42, e = u + 0.10 + a * 0.30; const sh = [sg * 0.165, hipY + 0.445 + b, lean + sn * a * 0.02], el = [sg * (0.205 + 0.01 * a), sh[1] - 0.27 * Math.cos(u), sh[2] + 0.27 * Math.sin(u)]; return [sh, el, [sg * 0.195, el[1] - 0.24 * Math.cos(e), el[2] + 0.24 * Math.sin(e)]]; };
    for (const l of [L, R]) for (const q of l) q[1] += hipY;
    const A = arm(-1, -s), B = arm(1, s), up = v.look || 0;
    const pts = [[0, hipY + 0.70 + b, lean + 0.035 - up * 0.04], [0, hipY + 0.60 + b, lean], [0, hipY + 0.40 + b, lean], [0, hipY + 0.05, 0], [0, hipY - 0.27, -a * 0.05 + s * s * a * 0.03], ...A, ...B, ...L, ...R];
    pts.forEach((p, i) => { J[i * 3] = man.x + H * (rx * p[0] + fx * p[2]); J[i * 3 + 1] = man.y + H * p[1]; J[i * 3 + 2] = man.z + H * (rz * p[0] + fz * p[2]); });
  }
  function walk(dt, gx, gz, speed) {
    const dx = gx - man.x, dz = gz - man.z, far = Math.hypot(dx, dz), go = far > (man.there ? 0.22 : 0.05); man.there = !go;
    const sp = go ? Math.min(speed, far * 2.6 + 0.15) : 0, face = go ? Math.atan2(dx, -dz) : 0;
    let turn = face - man.yaw; turn = Math.atan2(Math.sin(turn), Math.cos(turn)); man.yaw += turn * Math.min(1, dt * (go ? 8 : 4));
    if (go) { man.x += dx / far * sp * dt; man.z += dz / far * sp * dt; }
    man.st = near(man.st, Math.min(1, sp / 0.9), dt * 9); man.ph += dt * sp * 5.6;
    const n = Math.floor(man.ph / Math.PI + 0.5);
    if (n !== man.half) { man.half = n; if (man.st > 0.3) print(man.x + Math.sin(man.yaw) * 0.16, man.z - Math.cos(man.yaw) * 0.16, man.yaw, n % 2 ? 1 : -1); }
    man.y = near(man.y, landAt(man.x, man.z) + brushAt(man.x, man.z) - 0.012, dt * 14);
  }
  const print = (x, z, yaw, sg) => press(x + Math.cos(yaw) * 0.095 * sg, z + Math.sin(yaw) * 0.095 * sg, 0.062, 0.135, 0.040, yaw);
  function arrive() {          // the way they came
    man.x = standAt(man.at); man.y = dune(man.x, man.z);
    for (let i = 1; i < 17; i++) { const z = man.z + i * 0.47; print(man.x + 0.55 * Math.sin(i * 0.2) * Math.min(1, i / 5), z, 0.22 * Math.cos(i * 0.2), i % 2 ? 1 : -1); }
  }
  const eyeX = () => v.sx * (v.tall ? 0.22 : 0.62);
  const standAt = k => { const x = door(k)[0]; return eyeX() * 0.2 + (x - eyeX() * 0.2) * (D - man.z) / D + (k ? -1 : 1) * (v.tall ? 0.0 : 0.06); };

  /* ---------- the day ---------- */
  let shiftDay = 0;            // only hour() moves the clock, to look at another time of day
  const secs = () => { const d = new Date(); let s = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds() + d.getMilliseconds() / 1000 + shiftDay; return ((s % DAY) + DAY) % DAY; };
  let left = DAY - secs();

  /* ---------- graphics ---------- */
  if (!gl) document.body.classList.add('plain');
  const G = gl && setup();
  function setup() {
    const scene = Kit.program(gl, Kit.QUAD, SHADERS.scene), step = Kit.program(gl, SHADERS.grainStep, 'out vec4 o;void main(){o=vec4(0);}', ['op', 'ov']);
    const grain = Kit.program(gl, SHADERS.grainDraw, SHADERS.grainDot), wind = Kit.program(gl, SHADERS.windDraw, SHADERS.grainDot), none = gl.createVertexArray();
    const tex = (unit, min) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); for (const p of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, p, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, min); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); return t; };
    // height and slope of the dunes, finer near you
    const N = 1024, M = 768, px = new Float32Array(N * M * 4);
    for (let j = 0; j < M; j++) { const vv = (j + 0.5) / M, d = 7 * vv / (1 - vv), z = 14 - d, e = 0.012 + d * 0.0022;
      for (let i = 0; i < N; i++) { const x = ((i + 0.5) / N - 0.5) * 2 * (d * 0.9 + 6), h = dune(x, z), n = (j * N + i) * 4; px[n] = h; px[n + 1] = (dune(x + e, z) - h) / e; px[n + 2] = (dune(x, z + e) - h) / e; px[n + 3] = 1; } }
    tex(0, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, N, M, 0, gl.RGBA, gl.FLOAT, px);
    tex(1, gl.LINEAR); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, BW, BH, 0, gl.RED, gl.FLOAT, brush);
    const names = tex(2, gl.LINEAR_MIPMAP_LINEAR);
    // the grains start asleep in the dunes and rise to make the moon
    const at = new Float32Array(DAY * 3); for (let i = 0; i < DAY; i++) { at[i * 3] = (Math.random() - 0.5) * 2.2; at[i * 3 + 1] = -0.62 - Math.random() * 0.05; at[i * 3 + 2] = 0; }
    const zero = new Float32Array(DAY * 3), side = [0, 1].map(() => {
      const p = gl.createBuffer(), s = gl.createBuffer(), a = gl.createVertexArray(), f = gl.createTransformFeedback();
      gl.bindVertexArray(a); [[p, at], [s, zero]].forEach(([b, d], i) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.DYNAMIC_COPY); for (const q of [step, grain]) { const l = gl.getAttribLocation(q.p, i ? 'v' : 'p'); if (l >= 0) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 0, 0); } } });
      gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
      gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, f); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, p); gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 1, s); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
      return { a, f };
    });
    return { scene, step, grain, wind, none, names, side, now: 0 };
  }
  /* The names and numbers, cut into the stones. */
  const art = document.createElement('canvas'); art.width = 2048; art.height = 512;
  function carve() {
    if (!G) return; const c = art.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, 2048, 512); c.fillStyle = '#fff'; c.textBaseline = 'alphabetic';
    const x = (0.5 - v.dw / v.hw / 2) * 1024, room = v.dw / v.hw * 1024;
    c.font = '700 200px Geist,-apple-system,sans-serif'; if ('letterSpacing' in c) c.letterSpacing = '-7px';
    const size = 200 * room / c.measureText('Macros').width;
    DOORS.forEach((d, k) => {
      c.font = `700 ${size}px Geist,-apple-system,sans-serif`; if ('letterSpacing' in c) c.letterSpacing = `${-size * 0.035}px`; c.fillText(d.name, k * 1024 + x - size * 0.045, 232 + size * 0.06);
      const small = v.tall ? 98 : 88; c.font = `600 ${small}px Geist,-apple-system,sans-serif`; if ('letterSpacing' in c) c.letterSpacing = '0px'; c.fillText(live[k].n, k * 1024 + x, 262 + small * 1.16);
    });
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, G.names); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, gl.RED, gl.UNSIGNED_BYTE, art); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D);
  }

  /* ---------- fingers ---------- */
  const stir = Array.from({ length: 6 }, () => [0, 0, 0, 0]); let next = 0, was = null, mv = [0, 0], quiet = 9;
  const screen = (x, y) => [(x - v.w / 2) / v.h, (v.h / 2 - y) / v.h];
  const ray = (cam, sh, [a, b]) => [a * v.S, b * v.S + sh];
  let cam = [0, 1.3, D], sh = 0;
  function touch(dt) {
    quiet += dt; mv = [mv[0] * Math.exp(-dt * 9), mv[1] * Math.exp(-dt * 9)];
    if (!ptr.seen || v.fly > 0) { was = null; return; }
    const q = screen(ptr.px, ptr.py), r = ray(cam, sh, q), on = [cam[0] + r[0] * cam[2], cam[1] + r[1] * cam[2]]; let g = null;
    if (r[1] < -0.015) { const t = cam[1] / -r[1]; g = [cam[0] + r[0] * t, cam[2] - t]; }
    if (was) {
      const d = [q[0] - was.q[0], q[1] - was.q[1]], far = Math.hypot(...d); if (far > 0.0004) quiet = 0;
      mv = [mix(mv[0], d[0] / Math.max(dt, 0.008), 0.35), mix(mv[1], d[1] / Math.max(dt, 0.008), 0.35)];
      // stir the light in a doorway
      const k = DOORS.findIndex((_, i) => Math.abs(on[0] - door(i)[0]) < v.dw + 0.3 && on[1] < v.sh);
      if (k >= 0 && Math.hypot(on[0] - was.ink[0], on[1] - was.ink[1]) > 0.32) { const e = stir[next = (next + 1) % 6]; e[0] = on[0]; e[1] = on[1]; e[2] = 0; e[3] = (next % 2 ? 1 : -1) * 2.3; was.ink = on; }
      // draw in the sand
      const stones = k >= 0 && (!g || g[1] < 0.35);
      if (g && was.g && !stones && g[1] > 0.3 && g[1] < 12) {
        const n = Math.min(24, Math.ceil(Math.hypot(g[0] - was.g[0], g[1] - was.g[1]) / 0.06)), wide = 0.055 + 0.012 * (D - g[1]), deep = ptr.down ? 0.075 : 0.030;
        for (let i = 1; i <= n; i++) press(mix(was.g[0], g[0], i / n), mix(was.g[1], g[1], i / n), wide, wide, deep);
      }
      was.q = q; was.g = g;
    } else was = { q, g, ink: on };
  }

  /* ---------- hold the moon ---------- */
  const onMoon = (x, y) => { const q = screen(x, y), m = v.moon; return Math.hypot(q[0] - m[0], q[1] - m[1]) < Math.max(size() * 1.12, 0.07); };
  const size = () => v.moon[2] * Math.cbrt(Math.max(left, 1) / DAY);
  addEventListener('pointerdown', e => { if (!busy && e.target.tagName !== 'BUTTON' && onMoon(e.clientX, e.clientY)) v.holding = true; });
  for (const k of ['pointerup', 'pointercancel', 'blur']) addEventListener(k, () => { v.holding = false; });
  addEventListener('contextmenu', e => e.preventDefault());
  function compass(dt, t) {
    if (v.found) { v.form = Math.min(1, v.form + dt); v.spin += (-v.needle * 26 - v.spin * 3.4) * dt; v.needle += v.spin * dt; return; }
    v.form = clamp(v.form + dt * (v.holding ? 0.62 : -1.5), 0, 1); v.needle = 2.4 + t * 2.2 % 6.283; v.spin = 2.2;
    if (v.form >= 1 && v.holding) {
      v.found = true; busy = true; v.needle = ((v.needle + Math.PI) % (Math.PI * 2)) - Math.PI;
      setTimeout(() => Kit.tween(420, k => { v.flood = ease(k); }, () => { Kit.enter('compass'); busy = false; }), 2100);
    }
  }

  /* ---------- one frame ---------- */
  let frame = 0, busy = false, lastSettle = 0;
  function draw(dt, t) {
    frame++; const f = v.fly, form = ease(v.form);
    const ax = ptr.seen ? ptr.x : Math.sin(t * 0.21) * 0.55, ay = ptr.seen ? ptr.y : Math.sin(t * 0.16) * 0.5;
    v.sx = near(v.sx, ax, dt * 2.2); v.sy = near(v.sy, ay, dt * 2.2); left = DAY - secs();
    const d = door(v.to), g = Math.min(1, f * 1.3);
    cam = [mix(eyeX(), d[0], ease(g)), mix(1.3 + v.sy * 0.10, 1.55, f), mix(D, 0.1, f)]; sh = v.shift * (1 - f);
    touch(dt); compass(dt, t); for (const e of stir) { e[2] = near(e[2], e[3], dt * 5); e[3] *= Math.exp(-dt * 0.55); }
    walk(dt, f > 0 ? d[0] * (D - 1) / D : standAt(man.at), f > 0 ? 0.7 : 3.5, f > 0 ? 2.1 : 1.35); pose(t);
    if (t - lastSettle > 0.12 || t < lastSettle) { settle(clamp(t - lastSettle, 0, 0.3)); lastSettle = t; }
    DOORS.forEach((_, k) => { v.glow[k] = near(v.glow[k], v.pick < 0 ? 1 : v.pick === k ? 1.28 : 0.62, dt * 5); });
    const glow = v.glow.map(x => x * (1 - 0.965 * form));
    if (G) paint(dt, t, f, form, glow);
    // the buttons stay where the stones stand at home, also while the camera flies
    if (!f) DOORS.forEach((_, k) => {
      const c = door(k), m = v.h / (cam[2] * v.S), x = v.w / 2 + (c[0] - v.hw - cam[0]) * m, y = v.h / 2 - (v.sh - cam[1] - sh * cam[2]) * m, s = btn[k].style;
      s.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`; s.width = 2 * v.hw * m + 'px'; s.height = v.sh * m + 'px';
    });
  }
  function paint(dt, t, f, form, glow) {
    const W = cv.width, H = cv.height, a = W / H, R = size(), wake = v.wake, zoom = (1 + f * 1.4) * (1 + form * (v.tall ? 0.0 : 0.12));
    const mo = [v.moon[0] - v.sx * 0.012 - (f ? door(v.to)[0] * f * 0.09 : 0), mix(v.moon[1] - v.sy * 0.006, v.tall ? 0.14 : 0.10, form)], ground = -v.shift / v.S + 0.006 - mo[1];
    const lit = DOORS.map((_, k) => ease(clamp(wake * 1.7 - 0.25 - k * 0.3, 0, 1)) * (1 - 0.86 * form)), open = DOORS.map((_, k) => ease(clamp(wake * 1.5 - k * 0.3, 0, 1)));
    const hot = DOORS.flatMap(d => d.hot), cool = DOORS.flatMap(d => d.cool), doors = DOORS.flatMap((_, k) => { const c = door(k); return [c[0], c[1] * open[k], c[2], 0.10 + 0.74 * live[k].part]; });
    gl.activeTexture(gl.TEXTURE1); if (brushed || stale < 2) { stale++; gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, BW, BH, gl.RED, gl.FLOAT, brush); }

    // move the grains
    const s = G.step.u, A = G.side[G.now], B = G.side[1 - G.now], q = screen(ptr.px, ptr.py);
    gl.useProgram(G.step.p); gl.bindVertexArray(A.a); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, B.f); gl.enable(gl.RASTERIZER_DISCARD);
    gl.uniform1f(s.dt, Math.min(dt, 0.034)); gl.uniform1f(s.time, t); gl.uniform1f(s.left, left); gl.uniform1f(s.R, R); gl.uniform1f(s.ground, ground); gl.uniform1f(s.gather, v.gather); gl.uniform1f(s.form, form); gl.uniform1f(s.needle, v.needle); gl.uniform1f(s.wide, a * 1.1); gl.uniform1f(s.dial, v.dial);
    gl.uniform4f(s.ptr, (q[0] - mo[0]) / zoom, (q[1] - mo[1]) / zoom, clamp(mv[0], -2, 2), clamp(mv[1], -2, 2)); gl.uniform1f(s.ptrOn, ptr.seen && !v.holding && !v.found && quiet < 0.25 ? 1 : 0); gl.uniform2f(s.tip, v.sx * 0.38, -0.18 - v.sy * 0.30);
    gl.beginTransformFeedback(gl.POINTS); gl.drawArrays(gl.POINTS, 0, DAY); gl.endTransformFeedback(); gl.disable(gl.RASTERIZER_DISCARD); gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null); G.now = 1 - G.now;

    // the desert
    const u = G.scene.u; gl.useProgram(G.scene.p); gl.bindVertexArray(G.none); gl.viewport(0, 0, W, H); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.ALWAYS); gl.disable(gl.BLEND);
    gl.uniform1i(u.dunes, 0); gl.uniform1i(u.brush, 1); gl.uniform1i(u.names, 2);
    gl.uniform2f(u.res, W, H); gl.uniform3fv(u.cam, cam); gl.uniform1f(u.S, v.S); gl.uniform1f(u.shift, sh); gl.uniform1f(u.time, t); gl.uniform1f(u.flood, v.flood); gl.uniform1f(u.frame, frame % 4096); gl.uniform3fv(u.paper, Kit.paper()); gl.uniform1f(u.night, ease(clamp(wake * 3, 0, 1)));
    gl.uniform4fv(u.door, doors); gl.uniform4f(u.slab, v.hw, v.sh, v.dh, v.hw); gl.uniform3fv(u.hot, hot); gl.uniform3fv(u.cool, cool); gl.uniform1fv(u.glow, glow); gl.uniform1fv(u.lit, lit);
    gl.uniform4f(u.man, man.x, man.y, man.z, cam[2] > man.z + 0.35 ? 1 : 0); gl.uniform3fv(u.J, J); gl.uniform4f(u.moon, mo[0], mo[1], R * zoom, v.gather * Math.cbrt(left / DAY) * 1.25 * (1 - form * 0.5)); gl.uniform4fv(u.ink, stir.flat());
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // the grains, and sand on the wind
    if (v.flood < 1) {
      const m = G.grain.u, w = G.wind.u, dot = W / v.w * (v.tall ? 1.25 : 1.5) * clamp(v.h / 900, 0.8, 1.5);
      gl.depthFunc(form > 0.02 ? gl.ALWAYS : gl.LEQUAL); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_COLOR);
      gl.useProgram(G.grain.p); gl.bindVertexArray(G.side[G.now].a); gl.uniform4f(m.moon, mo[0], mo[1], R, 0); gl.uniform1f(m.aspect, a); gl.uniform1f(m.left, left); gl.uniform1f(m.R, R); gl.uniform1f(m.dotpx, dot); gl.uniform1f(m.ground, ground); gl.uniform1f(m.form, form); gl.uniform1f(m.zoom, zoom); gl.uniform1f(m.lum, 1 - v.flood);
      gl.uniform3fv(m.tintL, DOORS[0].hot.map((c, i) => (c + DOORS[0].cool[i]) / 2 * lit[0])); gl.uniform3fv(m.tintR, DOORS[1].cool.map(c => c * lit[1])); gl.drawArrays(gl.POINTS, 0, DAY);
      if (!Kit.calm.matches) { gl.depthFunc(gl.LEQUAL); gl.useProgram(G.wind.p); gl.bindVertexArray(G.none); gl.uniform1i(w.dunes, 0); gl.uniform1i(w.brush, 1); gl.uniform3fv(w.cam, cam); gl.uniform1f(w.S, v.S); gl.uniform1f(w.shift, sh); gl.uniform1f(w.time, t); gl.uniform1f(w.aspect, a); gl.uniform1f(w.dotpx, dot * 0.8); gl.uniform1f(w.night, wake * (1 - v.flood)); gl.uniform4fv(w.door, doors); gl.uniform3fv(w.hot, hot); gl.uniform3fv(w.cool, cool); gl.uniform1fv(w.lit, lit); gl.uniform1fv(w.glow, glow); gl.drawArrays(gl.POINTS, 0, WIND); }
    }
  }

  /* ---------- in, out, and the keys ---------- */
  const run = gl ? Kit.loop(cv, { resize(w, h) { const was = v.tall; lay(w, h); if (was !== v.tall || !frame) { carve(); man.x = standAt(man.at); } }, draw, max: 1.75, min: 0.75 }) : { run() {} };
  const open = k => {
    if (busy || v.holding || v.found) return; busy = true; v.to = man.at = k; v.pick = k;
    Kit.tween(gl ? 1050 : 1, x => { v.fly = x * x * (1.55 - 0.55 * x); v.flood = clamp((x - 0.76) / 0.24, 0, 1); }, () => { Kit.enter(DOORS[k].id); busy = false; });
  };
  btn.forEach((b, k) => { b.onclick = () => open(k); b.onfocus = () => { if (!busy && b.matches(':focus-visible')) v.pick = man.at = k; }; b.onpointerenter = e => { if (!busy && e.pointerType !== 'touch') { man.at = k; v.pick = k; } }; b.onpointerleave = () => { if (!busy) v.pick = -1; }; b.onpointerdown = () => { if (!busy) { man.at = k; v.pick = k; } }; });
  Kit.keys(DOORS.map(d => d.id), id => { v.pick = man.at = DOORS.findIndex(d => d.id === id); }, id => open(DOORS.findIndex(d => d.id === id)), () => man.at);
  addEventListener('keydown', e => { if (e.key.toLowerCase() === 'c' && !e.metaKey && !e.ctrlKey && !busy) v.holding = true; });
  addEventListener('keyup', e => { if (e.key.toLowerCase() === 'c') v.holding = false; });
  cv.addEventListener('webglcontextlost', e => { e.preventDefault(); run.run(false); }); cv.addEventListener('webglcontextrestored', () => location.reload());
  if (document.fonts) Promise.all([document.fonts.load('700 100px Geist'), document.fonts.load('600 100px Geist')]).then(carve, () => {});

  window.Idea = {
    v, man, get stats() { return run.stats; },
    run: on => run.run(on), sharp: x => run.sharp(x),
    live(l) { DOORS.forEach((d, k) => { if (l[d.id]) live[k] = { ...l[d.id] }; btn[k].setAttribute('aria-label', `${d.name}, ${live[k].n}`); }); carve(); },
    hour(h) { const d = new Date(); shiftDay = h == null ? 0 : h * 3600 - (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()); },
    intro() { arrive(); Kit.tween(3000, k => { v.wake = k; v.gather = clamp(k * 1.35 - 0.1, 0, 1); }); },
    back(id) { const k = DOORS.findIndex(d => d.id === id); if (k >= 0) { v.to = man.at = k; v.fly = 1; man.x = door(k)[0] * (D - 1) / D; } v.wake = v.gather = v.flood = 1; v.pick = -1; v.found = v.holding = false; const f = v.fly; Kit.tween(850, k => { const e = 1 - (1 - k) ** 3; v.fly = f * (1 - e); v.flood = clamp(1 - k * 3, 0, 1); }); },
    /* for checking pictures: settle everything, then draw one frame at a chosen sharpness */
    still(o = {}) {
      run.run(false); cv.width = innerWidth * (o.k || 1); cv.height = innerHeight * (o.k || 1); lay(innerWidth, innerHeight); carve(); brush.fill(0); if (o.hour != null) this.hour(o.hour);
      Object.assign(v, { wake: 1, gather: 1, flood: 0, fly: 0, form: 0, sx: 0.1, sy: 0 }, o.v); man.at = o.at || 0; man.z = 3.5; arrive(); Object.assign(man, o.man); if (o.sand) o.sand.forEach(p => press(...p));
      const G2 = G.scene; const keep = gl.drawArrays; const seen = ptr.seen; ptr.seen = false;
      for (let i = 0; i < (o.steps ?? 150); i++) { gl.drawArrays = function (m, a, n) { if (n === DAY && gl.isEnabled(gl.RASTERIZER_DISCARD)) keep.call(gl, m, a, n); }; const m = { ...man }, w = { form: v.form }; if (o.v && o.v.form) { v.found = true; v.needle = 0; v.spin = 0; } draw(1 / 45, 3 + i / 45); if (o.man) Object.assign(man, m); if (o.v && o.v.form != null) v.form = w.form; if (o.v && o.v.fly) v.fly = o.v.fly; }
      delete gl.drawArrays; draw(0, 3 + (o.steps ?? 150) / 45); ptr.seen = seen; gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    },
  };
  parent.Host.ready(window);
}

/* Shared by the three home screens: WebGL helpers, the clock, the pointer, and the way in and out of a tab. */
const Kit = (() => {
  const calm = matchMedia('(prefers-reduced-motion:reduce)');
  const night = matchMedia('(prefers-color-scheme:dark)');
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const isDark = () => { const t = parent.document.documentElement.dataset.theme; return t ? t === 'dark' : night.matches; };
  const paper = () => isDark() ? [11 / 255, 11 / 255, 12 / 255] : [247 / 255, 247 / 255, 245 / 255];

  function program(gl, vs, fs, feedback) {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, '#version 300 es\nprecision highp float;precision highp int;\n' + src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    if (feedback) gl.transformFeedbackVaryings(p, feedback, gl.SEPARATE_ATTRIBS);
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}, n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const name = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[name] = gl.getUniformLocation(p, name); }
    return { p, u };
  }
  const QUAD = 'out vec2 uv;void main(){vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2);uv=q;gl_Position=vec4(q*2.-1.,0,1);}';

  /* Runs draw(dt, t) every frame while shown. The picture gets coarser by itself if the device can't keep up; the words are page text and stay sharp. */
  function loop(canvas, { resize, draw, max = 1.5, min = 0.6 }) {
    let fps = 0, on = false, id = 0, last = 0, t = 0, scale = Math.min(devicePixelRatio || 1, max), slow = 0, n = 0;
    const fit = () => {
      const w = innerWidth, h = innerHeight; if (!w || !h) return;
      canvas.width = Math.max(2, Math.round(w * scale)); canvas.height = Math.max(2, Math.round(h * scale)); resize(w, h, scale);
    };
    /* How often this device lets a page draw. An iPhone holds a framed page to 30 a second until it is tapped, and always in Low Power Mode.
       Measured over a few frames without drawing, so that is never mistaken for being too slow. */
    const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches; let cap = 0, probe = [], asked = performance.now(), odd = false;
    const measure = () => { cap = 0; probe = []; };
    for (const k of ['pointermove', 'pointerdown', 'keydown']) addEventListener(k, () => { asked = performance.now(); }, { passive: true });
    addEventListener('click', e => { if (cap > 26 && e.target.tagName !== 'BUTTON') measure(); });
    /* Too slow: go coarser step by step. If even the coarsest picture is no faster, sharpness was not the cause, so go back to sharp. */
    const best = scale; let first = 0, done = false;
    const judge = ms => {
      fps = 1000 / ms; if (done || ms <= Math.max(cap, 16.7) * 1.42) return;
      if (scale > min) { first = first || ms; scale = Math.max(min, scale * (ms > 60 ? 0.6 : 0.8)); fit(); }
      else { done = true; if (first && ms > first * 0.85 && ms < 45) { scale = best; fit(); } }
    };
    const tick = now => {
      if (!on) return;
      id = requestAnimationFrame(tick);
      if (!cap) { if (last) probe.push(now - last); last = now; if (probe.length === 7) { cap = probe.sort((a, b) => a - b)[1]; slow = n = 0; } return; }
      // nobody is here: half as many frames are plenty, and kinder to the battery
      const wait = performance.now() - asked, idle = cap < 26 && (wait > 40000 || (mouse && wait > 4000 && !document.hasFocus()));
      if (idle && (odd = !odd)) return;
      const ms = last ? now - last : 16; last = now;
      if (!idle && ms < 1500) { slow += ms; n++; if (n >= 24 || (n >= 4 && slow > 1200)) { judge(slow / n); slow = n = 0; } }
      const dt = Math.min(ms, 40) / 1000; t += dt; draw(dt, t);
    };
    addEventListener('resize', fit); fit();
    return { fit, sharp(x) { scale = x; done = true; fit(); }, run(v) { if (v === on) return; on = v; last = slow = n = 0; asked = performance.now(); if (cap > 26) measure(); if (v) id = requestAnimationFrame(tick); else cancelAnimationFrame(id); }, get on() { return on; }, get stats() { return { fps: Math.round(fps), sharp: +scale.toFixed(2) }; } };
  }

  /* Pointer in -1..1, with y up, eased by whoever reads it. */
  const ptr = { x: 0, y: 0, px: 0, py: 0, down: false, seen: false, touch: false };
  const track = e => { ptr.px = e.clientX; ptr.py = e.clientY; ptr.x = e.clientX / innerWidth * 2 - 1; ptr.y = 1 - e.clientY / innerHeight * 2; ptr.seen = true; ptr.touch = e.pointerType === 'touch'; };
  addEventListener('pointermove', track, { passive: true });
  addEventListener('pointerdown', e => { track(e); ptr.down = true; }, { passive: true });
  for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { ptr.down = false; if (ptr.touch) ptr.seen = false; }, { passive: true });
  document.addEventListener('pointerleave', () => { ptr.seen = false; });

  /* Keys: arrows pick a tab, Enter opens the one the figure stands at, a first letter opens one directly. */
  function keys(ids, pick, open, now) {
    addEventListener('keydown', e => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (/^Arrow/.test(e.key)) { const d = /Right|Down/.test(e.key) ? 1 : -1; pick(ids[clamp(now() + d, 0, ids.length - 1)]); e.preventDefault(); }
      else if (e.key === 'Enter' || e.key === ' ') { if (!e.repeat) open(ids[now()]); e.preventDefault(); }
      else { const id = ids.find(i => i[0] === e.key.toLowerCase()); if (id) open(id); }
    });
  }
  const tween = (ms, f, done) => { const t0 = performance.now(); const step = () => { const k = clamp((performance.now() - t0) / (calm.matches ? 1 : ms), 0, 1); f(k); k < 1 ? setTimeout(step, 8) : done && done(); }; step(); };
  return { clamp, program, QUAD, loop, ptr, keys, tween, calm, isDark, paper, enter: id => parent.Host.enter(id) };
})();

{
  const $ = i => document.getElementById(i), cv = $('gl'), gl = cv.getContext('webgl2', { antialias: true });
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, hint = t => { if ($('hint').textContent !== t) $('hint').textContent = t };
  const B = SIM.brain(BRAIN, s => { const a = atob(s), u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++)u[i] = a.charCodeAt(i); return u });
  const S = SIM.build(B.pos, B.use, 10242, 8000, 7), N = S.N, V = B.V;

  // ---- shape: normals, and the three neurons nearest each point of the surface
  const nor = new Float32Array(V * 3), F = B.F, P = B.pos;
  for (let i = 0; i < F.length; i += 3) { const a = F[i] * 3, b = F[i + 1] * 3, c = F[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (const k of [a, b, c]) for (let q = 0; q < 3; q++)nor[k + q] += n[q] }
  for (const h of [0, 1]) { const o = h * 10242, c = [0, 0, 0]; for (let i = o; i < o + 10242; i++)for (let q = 0; q < 3; q++)c[q] += P[i * 3 + q] / 10242; let d = 0; for (let i = o; i < o + 10242; i++)for (let q = 0; q < 3; q++)d += nor[i * 3 + q] * (P[i * 3 + q] - c[q]); const s = d < 0 ? -1 : 1; for (let i = o; i < o + 10242; i++) { const l = s * Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; for (let q = 0; q < 3; q++)nor[i * 3 + q] /= l } }
  const ni = new Uint16Array(V * 3), nw = new Float32Array(V * 3), H = S.H;
  for (let i = 0; i < V; i++) if (B.use[i]) {
    const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], l = S.near(x, y, z, i < 10242 ? 0 : 1, .13).map(j => [j, Math.hypot(S.P[j * 3] - x, S.P[j * 3 + 1] - y, S.P[j * 3 + 2] - z)]).sort((a, b) => a[1] - b[1]).slice(0, 3);
    let w = 0; l.forEach(([j, d], k) => { ni[i * 3 + k] = j; w += nw[i * 3 + k] = 1 / (d + .012) }); for (let k = 0; k < 3; k++)nw[i * 3 + k] /= w || 1
  }

  // ---- colours follow the site's theme: base, deep, rim, blue, hot, dot
  let C, ink; const paint = () => { const dk = document.documentElement.dataset.theme === 'dark'; C = dk ? [[.40, .42, .48], [.035, .042, .058], [.34, .39, .53], [.435, .565, 1], [1, .56, .65], [.93, .95, 1]] : [[.90, .915, .945], [.30, .33, .40], [.45, .48, .54], [.184, .357, .878], [.80, .16, .34], [.05, .13, .50]]; ink = dk ? ['#7c9aff', '#ff9db0'] : ['#2f5be0', '#c2284f'] };
  paint(); new MutationObserver(paint).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });

  // ---- drawing
  let draw = () => { };
  const glow = new Float32Array(N), vg = new Float32Array(V * 3), dots = new Float32Array(N), cam = { a: 1.05, e: .16, d: 4.3, ta: null, z: 1 }, M = new Float32Array(16); let W = 1, HH = 1, dpr = 1, top0 = 0; // top0: where the words end, so the brain starts below them
  const camera = () => {
    const asp = W / HH, f = 1 / Math.tan(.32), sc = Math.min((W - 28) / 2.14, (HH - top0 - 20) / 1.62) * (innerWidth < 901 ? 1 : .82), dist = f * HH / 2 / sc / cam.z, ca = Math.cos(cam.a), sa = Math.sin(cam.a), ce = Math.cos(cam.e), se = Math.sin(cam.e);
    const r = [ca, 0, -sa], u = [-sa * se, ce, -ca * se], b = [sa * ce, se, ca * ce], n = .3, fa = 14, A = (fa + n) / (n - fa), C = 2 * fa * n / (n - fa);
    const lift = -top0 / HH;
    for (let i = 0; i < 3; i++) { M[i * 4] = r[i] * f / asp; M[i * 4 + 1] = u[i] * f; M[i * 4 + 2] = b[i] * A; M[i * 4 + 3] = -b[i] }
    for (let i = 0; i < 3; i++) M[i * 4 + 1] += lift * M[i * 4 + 3];
    M[12] = 0; M[13] = lift * dist; M[14] = -dist * A + C; M[15] = dist; cam.b = b;
  };
  if (!gl) { $('err').hidden = false; $('err').textContent = 'This browser can’t draw the 3D brain. Try a newer version of Chrome or Safari.' }
  else {
    const prog = (v, f) => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const h = gl.createShader(t); gl.shaderSource(h, '#version 300 es\nprecision highp float;\n' + s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(h)); gl.attachShader(p, h) } gl.linkProgram(p); return p };
    const pm = prog(`layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in float s;layout(location=3)in vec3 g;uniform mat4 m;out vec3 N;out float S;out vec3 G;out vec3 Q;void main(){N=n;S=s;G=g;Q=p;gl_Position=m*vec4(p,1);}`,
      `in vec3 N;in float S;in vec3 G;in vec3 Q;uniform vec3 b,base,deep,rim,blue,hot;out vec4 o;void main(){vec3 n=normalize(N);float k=max(dot(n,normalize(b+vec3(-.25,.7,.1))),0.),f=.5+.5*n.y,ao=mix(1.,.3,smoothstep(.36,.78,S)),l=(k*.78+f*.26)*ao,fr=pow(1.-max(dot(n,b),0.),3.);
      vec3 c=mix(deep,base,clamp(l,0.,1.))+rim*fr*.4*ao;float g=G.x;c=mix(c,blue*(.5+.62*l),clamp(g*1.5,0.,.93));c+=blue*g*g*.35;c=mix(c,hot*(.45+.6*l),G.z*.5*(1.-g*.7));c=mix(c,deep*.6,G.y*.8);o=vec4(c,1);}`);
    const pp = prog(`layout(location=0)in vec3 p;layout(location=1)in float g;layout(location=2)in float i;uniform mat4 m;uniform float z;out float G;out float I;void main(){G=g;I=i;gl_Position=m*vec4(p*1.006,1);gl_Position.z-=.0035*gl_Position.w;gl_PointSize=z*(1.1+2.6*g)*4./gl_Position.w;}`,
      `in float G;in float I;uniform vec3 dot0,hot;out vec4 o;void main(){if(G<0.)discard;float r=length(gl_PointCoord-.5)*2.,a=smoothstep(1.,.15,r)*(.1+G*.9);o=vec4(mix(dot0,hot,I)*a,a);}`);
    const buf = (d, u) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, u || gl.STATIC_DRAW); return b }, at = (l, n) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, n, gl.FLOAT, false, 0, 0) };
    const va = gl.createVertexArray(); gl.bindVertexArray(va); buf(P); at(0, 3); buf(nor); at(1, 3); buf(B.sul); at(2, 1); const gb = buf(vg, gl.DYNAMIC_DRAW); at(3, 3);
    const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, F, gl.STATIC_DRAW);
    const vb = gl.createVertexArray(); gl.bindVertexArray(vb); buf(S.P); at(0, 3); const db = buf(dots, gl.DYNAMIC_DRAW); at(1, 1); buf(Float32Array.from(S.inh)); at(2, 1);
    const U = (p, n) => gl.getUniformLocation(p, n), u = [U(pm, 'm'), U(pm, 'b'), U(pp, 'm'), U(pp, 'z')], col = ['base', 'deep', 'rim', 'blue', 'hot'].map(n => U(pm, n)), pc = [U(pp, 'dot0'), U(pp, 'hot')];
    draw = () => {
      gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.BLEND);
      gl.useProgram(pm); gl.uniformMatrix4fv(u[0], false, M); gl.uniform3fv(u[1], cam.b); col.forEach((l, i) => gl.uniform3fv(l, C[i])); gl.bindBuffer(gl.ARRAY_BUFFER, gb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, vg); gl.bindVertexArray(va); gl.drawElements(gl.TRIANGLES, F.length, gl.UNSIGNED_SHORT, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.useProgram(pp); gl.uniformMatrix4fv(u[2], false, M); gl.uniform3fv(pc[0], C[5]); gl.uniform3fv(pc[1], C[4]); gl.uniform1f(u[3], dpr * cam.z * Math.min(1.5, Math.max(.95, HH / 480))); gl.bindBuffer(gl.ARRAY_BUFFER, db); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dots); gl.bindVertexArray(vb); gl.drawArrays(gl.POINTS, 0, N);
    };
  }

  // ---- traces: smoothed firing in each half
  const T = 420, tr = [new Float32Array(T), new Float32Array(T)], cx = ['L', 'R'].map(i => $(i).querySelector('canvas')); let tp = 0, acc = [0, 0], ac = 0, sm = [0, 0], lv = [3, 3], state = ['', ''];
  const size = () => { const r = $('view').getBoundingClientRect(); W = r.width; HH = r.height; top0 = innerWidth < 901 ? $('hint').getBoundingClientRect().bottom - r.top + 4 : HH * .23; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = HH * dpr; for (const c of cx) { const q = c.parentNode.getBoundingClientRect(); c.width = q.width * dpr; c.height = q.height * dpr } };
  new ResizeObserver(size).observe($('view')); size();
  const traces = () => cx.forEach((c, h) => { const g = c.getContext('2d'), w = c.width, y = c.height; g.clearRect(0, 0, w, y); g.beginPath(); for (let i = 0; i < T; i++) { const v = tr[h][(tp + i) % T], q = y - 2 * dpr - Math.sqrt(Math.min(v, 300) / 300) * (y - 4 * dpr); i ? g.lineTo(i / T * w, q) : g.moveTo(0, q) } g.strokeStyle = state[h] === 'Seizure' ? ink[1] : ink[0]; g.lineWidth = 1.6 * dpr; g.lineJoin = 'round'; g.stroke() });
  const label = () => ['L', 'R'].forEach((id, h) => { lv[h] += (sm[h] - lv[h]) * .08; const s = lv[h] > 9 ? 'Seizure' : lv[h] > 5 ? 'Rippling' : 'Calm'; if (s !== state[h]) { state[h] = s; $(id).querySelector('span').textContent = s; $(id).classList.toggle('hot', s === 'Seizure') } });

  function tick() {
    S.step(); const l = S.spikes;
    for (let q = 0; q < S.n; q++) { glow[l[q]] = 1; acc[l[q] < H ? 0 : 1]++ }
    if (++ac === 6) { for (let h = 0; h < 2; h++) { const hz = acc[h] / H / .006; tr[h][tp] = tr[h][(tp + T - 1) % T] * .45 + hz * .55; sm[h] += (hz - sm[h]) * .014 } tp = (tp + 1) % T; acc = [0, 0]; ac = 0 }
  }
  for (let i = 0; i < 400; i++)S.step();
  for (let i = 0; i < 1500; i++)tick(); lv = [0, 0];

  // ---- loop. RATE is simulated milliseconds per real second.
  const RATE = 240, vis = new Float32Array(N); let last = 0, owe = 0, run = true, spin = !still, budget = 9;
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000 || 0); last = now;
    if (run) { owe = Math.min(owe + dt * RATE, 14); const t0 = performance.now(); while (owe >= 1) { tick(); owe--; if (performance.now() - t0 > budget) { owe = 0; break } } label() }
    const k = Math.exp(-dt / .3), up = 1 - Math.exp(-dt / .05);
    if (run) for (let i = 0; i < N; i++) { vis[i] += (glow[i] - vis[i]) * (glow[i] > vis[i] ? up : 1); glow[i] *= k; dots[i] = S.on[i] ? vis[i] : -1 }
    for (let i = 0; i < V; i++) { const a = i * 3; vg[a] = vis[ni[a]] * nw[a] + vis[ni[a + 1]] * nw[a + 1] + vis[ni[a + 2]] * nw[a + 2]; vg[a + 1] = 1 - (S.on[ni[a]] * nw[a] + S.on[ni[a + 1]] * nw[a + 1] + S.on[ni[a + 2]] * nw[a + 2]); vg[a + 2] = S.foc[ni[a]] * nw[a] + S.foc[ni[a + 1]] * nw[a + 1] + S.foc[ni[a + 2]] * nw[a + 2]; if (!B.use[i]) vg[a + 1] = vg[a + 2] = 0 }
    if (cam.ta !== null) { let d = Math.atan2(Math.sin(cam.ta - cam.a), Math.cos(cam.ta - cam.a)); cam.a += d * (still ? 1 : 1 - Math.exp(-dt * 4)); cam.e += (.05 - cam.e) * (1 - Math.exp(-dt * 4)); if (Math.abs(d) < .01) cam.ta = null } else if (spin && run) cam.a += dt * .09;
    camera(); draw(); traces(); requestAnimationFrame(frame);
  }

  // ---- touch
  let mode = 'spark'; const pts = new Map(); let moved = 0, pinch = 0;
  function pick(x, y) { let b = -1, bw = 1e9; for (let i = 0; i < N; i++) { const a = S.P[i * 3], c = S.P[i * 3 + 1], d = S.P[i * 3 + 2], w = M[3] * a + M[7] * c + M[11] * d + M[15], sx = ((M[0] * a + M[4] * c + M[8] * d + M[12]) / w + 1) / 2 * W, sy = (1 - (M[1] * a + M[5] * c + M[9] * d + M[13]) / w) / 2 * HH; if (Math.hypot(sx - x, sy - y) < 16 && w < bw) { bw = w; b = i } } return b }
  cv.onpointerdown = e => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.offsetX, e.offsetY]); if (pts.size === 1) moved = 0; else { moved = 99; pinch = 0 } };
  cv.onpointermove = e => { const p = pts.get(e.pointerId); if (!p) return; const dx = e.offsetX - p[0], dy = e.offsetY - p[1]; pts.set(e.pointerId, [e.offsetX, e.offsetY]); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) zoom(d / pinch); pinch = d; return } moved += Math.hypot(dx, dy); if (moved > 7) { spin = false; cam.ta = null; cam.a -= dx * .008; cam.e = Math.max(-1.4, Math.min(1.4, cam.e + dy * .008)) } };
  cv.onpointerup = cv.onpointercancel = e => { const had = pts.delete(e.pointerId); if (!had || moved > 7 || e.type === 'pointercancel') return; const i = pick(e.offsetX, e.offsetY); if (i < 0) return; spin = false; const q = [S.P[i * 3], S.P[i * 3 + 1], S.P[i * 3 + 2]]; if (mode === 'spark') S.touch(...q, .17, 22); else { S.kill(...q, .36); hint('That patch is silent now. Calm it brings it back.') } };
  const zoom = k => cam.z = Math.max(.8, Math.min(2.6, cam.z * k));
  cv.addEventListener('wheel', e => { if (!e.ctrlKey) return; e.preventDefault(); zoom(Math.exp(-e.deltaY * .01)) }, { passive: false });

  // ---- controls
  const words = v => v < .05 ? 'Off' : v < .5 ? 'Weak' : v < .85 ? 'Low' : v <= 1.1 ? 'Normal' : 'Strong';
  const setB = v => { S.p.brake = +v; $('brake').value = v; $('brake').nextElementSibling.value = words(+v) }, press = (i, on) => $(i).setAttribute('aria-pressed', on);
  let spot = H; { let m = 9; for (let i = H; i < N; i++) { const d = Math.hypot(S.P[i * 3] - .62, S.P[i * 3 + 1] + .2, S.P[i * 3 + 2]); if (d < m) { m = d; spot = i } } }
  $('brake').oninput = e => setB(e.target.value);
  $('long').oninput = e => { S.p.long = +e.target.value; e.target.nextElementSibling.value = Math.round(e.target.value * 100) + '%' };
  $('go').onclick = () => { setB(.25); S.focus(S.P[spot * 3], S.P[spot * 3 + 1], S.P[spot * 3 + 2], .17); spin = false; cam.ta = Math.PI / 2 - .25; play(true); hint(S.p.bridge ? 'The pink patch on the right is setting off its neighbours.' : 'Same bad patch, but the bridge is cut. Watch the left half.') };
  $('calm').onclick = () => { S.focus(0, 0, 0, 0); setB(1); S.on.fill(1); spin = !still; play(true); hint('Brakes back to normal. It should die down.') };
  $('cut').onclick = () => { S.p.bridge = !S.p.bridge; press('cut', !S.p.bridge); hint(S.p.bridge ? 'The two halves can talk again.' : 'The two halves can’t talk to each other now.') };
  const play = v => { run = v; $('pause').textContent = v ? 'Pause' : 'Play' }; $('pause').onclick = () => play(!run);
  for (const m of ['spark', 'mute']) $(m).onclick = () => { mode = m; press('spark', m === 'spark'); press('mute', m === 'mute'); hint(m === 'spark' ? 'Tap the brain to make a patch fire.' : 'Tap the brain to switch a patch off.') };
  window.BS = { S, cam, state, get lv() { return lv }, tick, spot, M, get size() { return [W, HH] } };
  requestAnimationFrame(frame);
}

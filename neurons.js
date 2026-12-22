/* A spiking network laid out on a real human cortical surface.
   Neurons: Izhikevich 2003 model. Synapses: conductances with conduction delay and short-term fatigue. */
(function (root) {
  /* which surface points are true cortex, one bit each */
  const CORTEX = '//5//6//////N//5///9////oP/8////H///////////////////Ix78//+j/////////38P73/+//////9//P///////////w8w+P///wP+////H///////////////////4x/8///j//////////////////8HP////P////////////////9/7////////////////////////////////wAA/AsA+P//////////BwDg//////////8P/////////////////////////////////z8I/AD8/////w/6////////////////////////9/8A//v//8H///////////////////////8g/P////9/////////////////////////////////AAAA/xDg/v////////////8AAOD/////H///////////////////4x/8///j//////////////////8Hf///+P///////////////////////////////////////////////////wAA/AMA+P//////////BwDg//////////////////8A/////////////////////////////////////////////////////////wAH/B8AwP//////////B/j/////////////////////////////////////////////////////////PwAA//+D//////8f8P////////////////////////////////////////////////////////8HOCD+//////////////////3/////////////////////////////////////////////////////////////////////////////AwAAAAAAANT//xXgAACAx///////////////////////////////////PwAAAAAAAPj///////////8H/////////////////////////////////z94/gH8/////w/+/////////////////////////////////38A/8/////D///////////////////////////////////v8f////////////////////////////////////////////////////////8PAAAAwP8PAAAA/////////////////////wEAAAD+//////////////////////////8A////////////////////////////////////////////////////////////////////////////////AyAAgP8HAAD8//////////////8DoAz+/////////////////////////////////////////////////////////////////3/Y////wwAA/////////////38A/P////////////////////////////////////////////////////////////////////8/ABYA+P///////////////////3/8/////////////////////////////////////////////////////////////////////////////////////////////w8AAAAAAAAAAPD//z8ABwAAuA///////////////////////////////////////////wMAAAAAAAAAsP//7/+ff///n///4/////8f+v/f/f//////4/////////9/8MP//////w/8////////H/7///+D//////////////8fwJ///////3/4wf//////////d/////////9/9MP//////w/8////////////H/3z//////8D/P///////////////////////////////wcA4P8fAf//////////////////D/7/AMD///////////////////////+D//////////////////9/APwL/P//////////+w/A////////////////////H8D//P////////8D4P////////////////////////////////////////8fAACA//8f+P////////////////////8/wIL/gQP+////////////////////f/////////9//MP//////w/w////////////H//z//////8D/P///////////////////////////////wcA4P8fAP//////////////////D/7/AMD///////////////////////////////8D/P///////////////////////////////wcA8P8DAP//////////////////////AAD/////////////////////////////////////////HyCA//8P/P////////////////////8DAAD+//////////////////////////////////////////////////////////////////////////////////////////////////9/AAAAAAAAgPv/////2/9XAMD///////////////////////////////////////////////////////8/A4CfH+///w8AAAcA4P/////////////////////////////////////////////////3//////////////////9/gP8D/P///////////w8A////////////////////////Hzz/D/////////////8DAP///////////////////////////////////////////////////////////wcAAAD4//9/EADw/////////////////////////////////w/g/f//AAAA/P////////////////////////////////////////////////8D4P////////////////////////////////////////////9/AAAA//8fAMD//////////////////////////4///w8AAPz/////////////////////////////////////////////////////HwAAgP//f8D///////////////////////////8DAACA//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////8fAAAAAAAAAAAA/v////////8/QID///////////////////////////////////////////////////////////////////8PAwD82IDA////AQC8DwAA+P///////////////////////////////////////////w8=';
  const K = 44, KC = 5, D = 32;                       // synapses per cell, how many cross the midline, delay slots (ms)
  function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } }

  // pos: xyz of every surface vertex. use: which vertices may hold a neuron. half: first vertex of the right side.
  function build(pos, use, half, N, seed) {
    const R = rng(seed || 7), pick = [[], []];
    for (let i = 0; i < use.length; i++) if (use[i]) pick[i < half ? 0 : 1].push(i);
    const cells = [];
    for (const p of pick) { for (let i = p.length - 1; i > 0; i--) { const j = R() * (i + 1) | 0;[p[i], p[j]] = [p[j], p[i]] } cells.push(...p.slice(0, N / 2)) }
    N = cells.length; const H = N / 2;
    const P = new Float32Array(N * 3), inh = new Uint8Array(N);
    cells.forEach((v, i) => { P[i * 3] = pos[v * 3]; P[i * 3 + 1] = pos[v * 3 + 1]; P[i * 3 + 2] = pos[v * 3 + 2]; inh[i] = R() < .2 ? 1 : 0 });
    // grid for quick neighbour search
    const c = .12, key = (x, y, z) => ((x + 2) / c | 0) * 10000 + ((y + 2) / c | 0) * 100 + ((z + 2) / c | 0), G = new Map();
    for (let i = 0; i < N; i++) { const k = key(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); G.has(k) ? G.get(k).push(i) : G.set(k, [i]) }
    const near = (x, y, z, side, r) => { const o = []; for (let a = -1; a < 2; a++)for (let b = -1; b < 2; b++)for (let d = -1; d < 2; d++) { const l = G.get(key(x + a * c, y + b * c, z + d * c)); if (l) for (const j of l) { if ((j < H ? 0 : 1) !== side) continue; const q = Math.hypot(P[j * 3] - x, P[j * 3 + 1] - y, P[j * 3 + 2] - z); if (q < r) o.push(j) } } return o };
    const loc = new Uint16Array(N * K), far = new Uint16Array(N * K), dl = new Uint8Array(N * K), df = new Uint8Array(N * K), th = new Float32Array(N * K);
    const lag = (i, j) => Math.min(D - 1, 1 + Math.hypot(P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]) * 20 | 0);
    for (let i = 0; i < N; i++) {
      const side = i < H ? 0 : 1, x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
      let me = near(x, y, z, side, .115); if (me.length < 4) me = near(x, y, z, side, .24);
      let mir = near(-x, y, z, 1 - side, .1); if (!mir.length) mir = [((R() * H) | 0) + (side ? 0 : H)];
      for (let k = 0; k < K; k++) {
        const s = i * K + k, cross = !inh[i] && k < KC;
        const a = cross ? mir[R() * mir.length | 0] : me[R() * me.length | 0], b = cross ? a : (R() * H | 0) + (side ? H : 0);
        loc[s] = a; far[s] = b; dl[s] = cross ? 14 : lag(i, a); df[s] = Math.max(6, lag(i, b)); th[s] = R();
      }
    }
    const S = { N, H, P, inh, cells, near, t: 0, spikes: new Uint16Array(N), n: 0, on: new Uint8Array(N).fill(1),
      p: { exc: 1, brake: 1, long: .06, bridge: true, noise: 1 }, wE: .036, wI: .198, nz: 8.3, dc: .05, field: [0, 0] };
    const v = S.v = new Float32Array(N), u = new Float32Array(N), gE = new Float32Array(N), gI = new Float32Array(N), res = S.res = new Float32Array(N).fill(1), slow = new Float32Array(N), zap = S.zap = new Float32Array(N), foc = S.foc = new Uint8Array(N);
    const A = new Float32Array(N), Bb = new Float32Array(N), C = new Float32Array(N), Dd = new Float32Array(N);
    for (let i = 0; i < N; i++) { const r = R(), q = r * r; if (inh[i]) { A[i] = .02 + .08 * r; Bb[i] = .25 - .05 * r; C[i] = -65; Dd[i] = 2 } else { A[i] = .02; Bb[i] = .2; C[i] = -65 + 15 * q; Dd[i] = 8 - 6 * q } v[i] = -65 + R() * 10; u[i] = Bb[i] * v[i] }
    const bE = new Float32Array(N * D), bI = new Float32Array(N * D);
    S.step = function () {                                // one millisecond
      const p = S.p, t = S.t % D, o = t * N, wE = S.wE * p.exc, wI = S.wI * p.brake, on = S.on; let n = 0, f0 = 0, f1 = 0;
      for (let i = 0; i < N; i++) {
        gE[i] = gE[i] * .8187 + bE[o + i]; gI[i] = gI[i] * .8825 + bI[o + i]; bE[o + i] = bI[o + i] = 0;
        res[i] += (1 - res[i]) * .0035; slow[i] *= .9985;
        if (!on[i]) { v[i] = -70; continue }
        let V = v[i]; const I = gE[i] * (0 - V) + gI[i] * (-78 - V) + (R() - .5) * S.nz * p.noise + S.dc * p.noise + zap[i] + foc[i] * 9 - slow[i]; if (zap[i]) zap[i] = zap[i] > .5 ? zap[i] * .97 : 0;
        V += .5 * (.04 * V * V + 5 * V + 140 - u[i] + I); if (V < 30) V += .5 * (.04 * V * V + 5 * V + 140 - u[i] + I);
        u[i] += A[i] * (Bb[i] * V - u[i]);
        const f = gE[i] - gI[i] * .4; if (i < H) f0 += f; else f1 += f;
        if (V >= 30) { V = C[i]; u[i] += Dd[i]; S.spikes[n++] = i } else if (V < -95) V = -95;
        v[i] = V;
      }
      S.n = n; S.field[0] = f0 / H; S.field[1] = f1 / H;
      for (let q = 0; q < n; q++) {
        const i = S.spikes[q], b = inh[i] ? bI : bE, r = res[i], w = (inh[i] ? wI : wE) * r; res[i] = r * (inh[i] ? .97 : .9); if (!inh[i]) slow[i] += .35;
        for (let s = i * K, e = s + K, k = 0; s < e; s++, k++) { if (k < KC && !inh[i] && !p.bridge) continue; const l = !inh[i] && th[s] < p.long; b[((t + (l ? df : dl)[s]) % D) * N + (l ? far : loc)[s]] += w }
      }
      S.t++;
    };
    S.touch = function (x, y, z, r, amp) { let k = 0; for (let i = 0; i < N; i++)if (Math.hypot(P[i * 3] - x, P[i * 3 + 1] - y, P[i * 3 + 2] - z) < r) { zap[i] = amp; k++ } return k };
    S.focus = function (x, y, z, r) { let k = 0; for (let i = 0; i < N; i++) { foc[i] = r && Math.hypot(P[i * 3] - x, P[i * 3 + 1] - y, P[i * 3 + 2] - z) < r ? 1 : 0; k += foc[i] } return k };
    S.kill = function (x, y, z, r) { let k = 0; for (let i = 0; i < N; i++)if (on(i) && Math.hypot(P[i * 3] - x, P[i * 3 + 1] - y, P[i * 3 + 2] - z) < r) { S.on[i] = 0; k++ } function on(i) { return S.on[i] } return k };
    return S;
  }
  function brain(b64, dec) {
    const b = dec(b64), m = dec(CORTEX), V = 20484, r = new Int16Array(b.buffer, b.byteOffset, V * 4), F = new Uint16Array(b.buffer, b.byteOffset + V * 8), pos = new Float32Array(V * 3), sul = new Float32Array(V), use = new Uint8Array(V);
    for (let i = 0; i < V; i++) { pos[i * 3] = r[i * 4] / 20000; pos[i * 3 + 1] = r[i * 4 + 1] / 20000; pos[i * 3 + 2] = r[i * 4 + 2] / 20000; sul[i] = (r[i * 4 + 3] >> 3 & 255) / 255; use[i] = m[i >> 3] >> (i & 7) & 1 }
    return { V, pos, sul, use, F };
  }
  root.SIM = { build, brain };
})(typeof window == 'undefined' ? globalThis : window);

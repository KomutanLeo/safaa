// Ses modelleri ve parça parça akış (MdxSeparator.kt, Stft.kt, Roformer.kt karşılığı).
import { SR, RealFFT, CenteredStft } from './dsp.js';
export const OVERLAP = 0.04;

/** n örnekten sonrasını sesin aynadaki görüntüsüyle doldurur. */
export function mirror(x, n) { if (n > 0) for (let i = n; i < x.length; i++) { const j = i % (2 * n); x[i] = x[j < n ? j : 2 * n - 1 - j]; } }

/** Hafif model (UVR_MDXNET_9482): STFT → model → ters STFT. */
export class LightVoice {
  constructor(ort, session, T = 256) {
    Object.assign(this, { ort, session, T, chunk: 1024 * (T - 1), trim: 3072 }); this.f = new RealFFT(6144);
    this.win = Float64Array.from({ length: 6144 }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / 6144)); const w = new Float64Array(6144 + this.chunk);
    for (let t = 0; t < T; t++) for (let i = 0; i < 6144; i++) w[t * 1024 + i] += this.win[i] ** 2;
    this.norm = w.subarray(3072, 3072 + this.chunk).map(v => 1 / Math.max(v, 1e-11));
  }
  async process(inL, inR) {
    const N = 6144, h = N / 2, F = 2048, { f, win, chunk, T } = this, P = F * T, spec = new Float32Array(4 * P), pad = new Float64Array(chunk + N);
    [inL, inR].forEach((x, c) => {
      for (let i = 0; i < h; i++) { pad[i] = x[h - i]; pad[h + chunk + i] = x[chunk - 2 - i]; } pad.set(x, h);
      for (let t = 0; t < T; t++) {
        for (let i = 0, o = t * 1024; i < N; i++) f.x[i] = pad[o + i] * win[i];
        f.forward(); // en alt 3 frekans bölmesi sıfır kalır (UVR ile aynı)
        for (let k = 3, a = 2 * c * P + 3 * T + t; k < F; k++, a += T) { spec[a] = f.re[k]; spec[a + P] = f.im[k]; }
      }
    });
    const res = await this.session.run({ [this.session.inputNames[0]]: new this.ort.Tensor('float32', spec, [1, 4, F, T]) }), y = res[this.session.outputNames[0]], s = y.data;
    const out = [0, 1].map(c => {
      const acc = new Float64Array(chunk + N);
      for (let t = 0; t < T; t++) {
        f.re.fill(0, F); f.im.fill(0, F);
        for (let k = 0, a = 2 * c * P + t; k < F; k++, a += T) { f.re[k] = s[a]; f.im[k] = s[a + P]; }
        f.inverse(); for (let i = 0, o = t * 1024; i < N; i++) acc[o + i] += f.x[i] * win[i];
      }
      const r = new Float32Array(chunk); for (let i = 0; i < chunk; i++) r[i] = acc[h + i] * this.norm[i]; return r;
    });
    y.dispose?.(); return out;
  }
}

/** Ses modelini akış olarak çalıştırır; müziksiz parçalar modele girmez (guide.free). */
export class VoiceStream {
  constructor(engine, src, overlap, check) {
    const chunk = engine.chunk, ov = Math.trunc(overlap * chunk); Object.assign(this, { engine, src, check, chunk, ov, trim: engine.trim, step: chunk - ov });
    this.win = new Float32Array(chunk).fill(1); for (let i = 0; i < ov; i++) this.win[i] = this.win[chunk - 1 - i] = 0.5 - 0.5 * Math.cos(Math.PI * (i + 0.5) / ov);
    this.acc = [new Float32Array(chunk), new Float32Array(chunk)]; this.div = new Float32Array(chunk); this.out = [new Float32Array(2 * chunk), new Float32Array(2 * chunk)];
    this.base = 0; this.avail = 0; this.k = 0; this.n = -1; this.ended = false; this.ran = 0; this.seconds = 0;
  }
  #padded(n) { const gen = this.chunk - 2 * this.trim; return this.trim + n + gen + this.trim - n % gen; }
  async read(pos, l, r, n) {
    while (!this.ended && this.avail < pos + n) await this.#next(pos);
    for (let i = 0; i < n; i++) { const g = pos + i, ok = g >= this.base && g < this.avail; l[i] = ok ? this.out[0][g - this.base] : 0; r[i] = ok ? this.out[1][g - this.base] : 0; }
  }
  /** Sıradaki parçanın çıktısı; akış bittiyse null. */
  async #part() {
    const { chunk, trim, src } = this, start = this.k * this.step;
    if (this.n === 0 || this.n > 0 && start >= this.#padded(this.n)) return null;
    const l = new Float32Array(chunk), r = new Float32Array(chunk), got = await src.read(start - trim, l, r, chunk);
    if (this.n < 0 && got < chunk) this.n = Math.max(0, start - trim + got);
    if (this.n === 0) return null;
    const n = this.n, len = Math.min(chunk, (n >= 0 ? this.#padded(n) : Infinity) - start), free = await this.check.free(start - trim, chunk); let shift = 0;
    if (!free && trim === 0 && n >= 0 && start + chunk > n) { // sondaki kısa parça: boşluk yerine sesin aynadaki görüntüsü
      const from = Math.min(start, Math.max(0, n - Math.floor(chunk / 2))); shift = Math.min(chunk, start - from);
      if (shift > 0) await src.read(from, l, r, chunk); mirror(l, n - from); mirror(r, n - from);
    } else { l.fill(0, len); r.fill(0, len); }
    if (free) return { len, y: [l, r] };
    const t0 = performance.now(), y = await this.engine.process(l, r); this.seconds += (performance.now() - t0) / 1000; this.ran++;
    if (shift > 0) for (const o of y) { o.copyWithin(0, shift); o.fill(0, chunk - shift); }
    return { len, y };
  }
  async #next(keepFrom) {
    const p = await this.#part(); if (!p) { this.ended = true; return; }
    const { chunk, step, ov, win, acc, div, trim, n } = this, start = this.k * step;
    for (let i = 0; i < p.len; i++) { const w = this.k === 0 && i < ov ? 1 : win[i]; acc[0][i] += p.y[0][i] * w; acc[1][i] += p.y[1][i] * w; div[i] += w; }
    const count = start + step >= (n >= 0 ? this.#padded(n) : Infinity) ? p.len : step;
    const drop = Math.min(this.avail, Math.max(this.base, keepFrom)) - this.base, have = this.avail - this.base - drop; this.base += drop; let m = have;
    for (let c = 0; c < 2; c++) {
      let o = this.out[c]; o.copyWithin(0, drop, drop + have); if (have + count > o.length) { const b = new Float32Array(Math.ceil((have + count) * 1.5)); b.set(o.subarray(0, have)); o = this.out[c] = b; }
      m = have; for (let j = 0; j < count; j++) { const g = start + j - trim; if (g < 0 || n >= 0 && g >= n) continue; o[m++] = acc[c][j] / Math.max(div[j], 1e-8); }
    }
    this.avail += m - have; for (const a of [...acc, div]) { a.copyWithin(0, count); a.fill(0, chunk - count); } this.k++; this.onstep?.();
  }
}

/** Güçlü model (Mel-Band RoFormer): art arda çalışan parçalar; bir daha gerekmeyen ara sonuç hemen bırakılır. */
export class StrongVoice {
  constructor(ort, stages) {
    const T = 552; Object.assign(this, { ort, stages, T, chunk: 441 * (T - 1), trim: 0 }); this.s = new CenteredStft(2048, 441); this.w = this.s.weights(T, this.chunk);
    this.last = {}; stages.forEach((s, i) => { for (const k of s.inputNames) this.last[k] = i; });
  }
  async process(inL, inR) {
    const { s, T, chunk, stages, last } = this, B = s.bins, { re, im } = s.f, spec = new Float32Array(4 * B * T);
    [inL, inR].forEach((x, c) => { for (let t = 0; t < T; t++) { s.frame(x, chunk, t); for (let k = 0; k < B; k++) { const a = 2 * ((2 * k + c) * T + t); spec[a] = re[k]; spec[a + 1] = im[k]; } } });
    const live = { [stages[0].inputNames[0]]: new this.ort.Tensor('float32', spec, [1, 2 * B, T, 2]) };
    for (let i = 0; i < stages.length; i++) {
      Object.assign(live, await stages[i].run(Object.fromEntries(stages[i].inputNames.map(k => [k, live[k]]))));
      if (i < stages.length - 1) for (const k of Object.keys(live)) if ((last[k] ?? -1) <= i) { live[k].dispose?.(); delete live[k]; }
    }
    const mask = live[stages.at(-1).outputNames[0]].data;
    return [0, 1].map(c => {
      const o = new Float32Array(chunk);
      for (let t = 0; t < T; t++) {
        for (let k = 0; k < B; k++) { const a = 2 * ((2 * k + c) * T + t), x = spec[a], y = spec[a + 1]; re[k] = x * mask[a] - y * mask[a + 1]; im[k] = x * mask[a + 1] + y * mask[a]; }
        s.add(t, o, chunk);
      }
      for (let i = 0; i < chunk; i++) o[i] *= this.w[i]; return o;
    });
  }
}

const HOP = 1102, FULL = 256, QUICK = 64, STEPS = Math.floor(1024 * (QUICK - 1) / HOP), SPAN = STEPS - 8, LOUD = 2.5e-4, QUIET = 1e-5, GAP = 0.0631, VOICE = 0.126, EDGE = 0.0398;

/** İkinci kulak (Completed.kt): güçlü modelin sustuğu yerde hafif model açıkça insan sesi buluyorsa oradan tamamlar. */
export class Completed {
  constructor(strong, light) { Object.assign(this, { strong, light, chunk: strong.chunk, trim: strong.trim, peeks: 0, runs: 0, filled: 0 }); }
  async process(l, r) {
    const { chunk } = this, out = await this.strong.process(l, r), m = Math.floor(chunk / HOP), x = this.#levels(l, r, 0, m), s = this.#levels(out[0], out[1], 0, m);
    const empty = Array.from(x, (v, i) => v > LOUD && s[i] < v * GAP); if (!this.#lasting(empty) || !await this.#heard(l, r, x, s, empty)) return out;
    const e = await this.light(FULL), off = Math.floor((e.chunk - chunk) / 2), a = new Float32Array(e.chunk), b = new Float32Array(e.chunk); a.set(l, off); b.set(r, off);
    const y = await e.process(a, b), v = this.#levels(y[0], y[1], off, m); await e.close?.(); this.runs++;
    const gone = Array.from(v, (p, i) => p > LOUD && s[i] < p * GAP && p > x[i] * VOICE); if (!this.#lasting(gone)) return out;
    const near = h => v[h] > QUIET && s[h] < v[h] * GAP && v[h] > x[h] * EDGE, on = new Uint8Array(m);
    for (let h = 0; h < m;) {
      if (!gone[h]) { h++; continue }
      let p = h, q = h; while (p > 0 && near(p - 1)) p--; while (q < m - 1 && (near(q + 1) || gone[q + 1])) q++;
      on.fill(1, Math.max(0, p - 2), Math.min(m - 1, q + 2) + 1); h = q + 1;
    }
    const g = Float32Array.from(on, (_, i) => { let c = 0; for (let j = i - 2; j <= i + 2; j++) c += on[Math.max(0, Math.min(m - 1, j))]; return c / 5; });
    for (let i = 0; i < chunk; i++) { const p = Math.max(0, Math.min(m - 1, i / HOP - 0.5)), k = Math.min(Math.trunc(p), m - 2), q = g[k] + (g[k + 1] - g[k]) * (p - k); if (q > 0) for (let c = 0; c < 2; c++) out[c][i] += q * (y[c][off + i] - out[c][i]); }
    this.filled += on.reduce((p, q) => p + q, 0) * HOP / SR; return out;
  }
  /** Kısa dinleme: boş yerlerin birinde insan sesi olabilir mi? */
  async #heard(l, r, x, s, empty) {
    const m = empty.length, at = [];
    for (let h = 0; h < m;) { if (!empty[h]) { h++; continue } let last = h; for (let i = h; i < Math.min(m, h + SPAN); i++) if (empty[i]) last = i; at.push(Math.floor((h + last + 1) / 2) - Math.floor(STEPS / 2)); h += SPAN; }
    if (at.length * QUICK >= FULL) return true;
    const e = await this.light(QUICK); try { return await this.#ask(e, at, l, r, x, s, empty); } finally { await e.close?.(); }
  }
  async #ask(e, at, l, r, x, s, empty) {
    const m = empty.length, n = e.chunk, steps = Math.floor(n / HOP), edge = Math.floor((e.trim + HOP - 1) / HOP);
    for (const w of at) {
      const q = w * HOP, from = Math.max(0, -q), to = Math.min(n, this.chunk - q), a = new Float32Array(n), b = new Float32Array(n);
      a.set(l.subarray(q + from, q + to), from); b.set(r.subarray(q + from, q + to), from); const y = await e.process(a, b), v = this.#levels(y[0], y[1], 0, steps); this.peeks++;
      const g = Array.from(v, (p, i) => { const j = w + i; return i >= edge && i < steps - edge && j >= 0 && j < m && empty[j] && p > LOUD && s[j] < p * GAP && p > x[j] * VOICE; });
      if (this.#lasting(g, 8)) return true;
    }
    return false;
  }
  #lasting(b, least = 12) {
    let any = false;
    for (let i = 0; i < b.length;) { if (!b[i]) { i++; continue } let last = i; for (let j = i; j < b.length && j - last <= 6; j++) if (b[j]) last = j; const ok = last - i + 1 >= least; b.fill(ok, i, last + 1); any ||= ok; i = last + 1; }
    return any;
  }
  #levels(l, r, off, m) {
    const e = new Float32Array(m), o = new Float32Array(m);
    for (let h = 0; h < m; h++) { let p = 0; for (let i = off + h * HOP, z = i + HOP; i < z; i++) p += l[i] * l[i] + r[i] * r[i]; e[h] = p / (2 * HOP); }
    for (let h = 0; h < m; h++) { let p = 0; const a = Math.max(0, h - 4), b = Math.min(m - 1, h + 3); for (let i = a; i <= b; i++) p += e[i]; o[h] = p / (b - a + 1); }
    return o;
  }
}

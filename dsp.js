// Android çekirdeğinin (kalam/android/core) tarayıcı karşılığı: FFT, STFT, örnekleme dönüştürücü, tepe sınırlayıcı.
export const SR = 44100;

/** Karmaşık FFT (Stockham; 4, 2 ve 3 tabanlı). */
class Complex {
  constructor(n) {
    this.n = n; this.stages = []; this.r2 = new Float64Array(n); this.i2 = new Float64Array(n);
    let len = n, s = 1;
    while (len > 1) {
      const p = len % 4 === 0 ? 4 : len % 2 === 0 ? 2 : 3;
      if (len % p) throw new Error('fft ' + n);
      const m = len / p, w = new Float64Array(2 * (p - 1) * m);
      for (let i = 0; i < m; i++) for (let j = 1; j < p; j++) { const a = -2 * Math.PI * i * j / len; w[2 * ((p - 1) * i + j - 1)] = Math.cos(a); w[2 * ((p - 1) * i + j - 1) + 1] = Math.sin(a); }
      this.stages.push({ p, m, s, w }); len = m; s *= p;
    }
  }
  /** re/im yerinde dönüşür (e^{-iωt}). Tersi için re ile im yer değiştirerek çağrılır. */
  run(re, im) {
    let xr = re, xi = im, yr = this.r2, yi = this.i2;
    for (const { p, m, s, w } of this.stages) {
      if (p === 4) for (let i = 0; i < m; i++) {
        const o = 6 * i, w1r = w[o], w1i = w[o + 1], w2r = w[o + 2], w2i = w[o + 3], w3r = w[o + 4], w3i = w[o + 5];
        let a = s * i, b = a + s * m, c = b + s * m, d = c + s * m, y = 4 * s * i;
        for (let q = 0; q < s; q++, a++, b++, c++, d++, y++) {
          const apr = xr[a] + xr[c], api = xi[a] + xi[c], amr = xr[a] - xr[c], ami = xi[a] - xi[c];
          const bpr = xr[b] + xr[d], bpi = xi[b] + xi[d], bmr = xr[b] - xr[d], bmi = xi[b] - xi[d];
          yr[y] = apr + bpr; yi[y] = api + bpi;
          let r = amr + bmi, t = ami - bmr; yr[y + s] = r * w1r - t * w1i; yi[y + s] = r * w1i + t * w1r;
          r = apr - bpr; t = api - bpi; yr[y + 2 * s] = r * w2r - t * w2i; yi[y + 2 * s] = r * w2i + t * w2r;
          r = amr - bmi; t = ami + bmr; yr[y + 3 * s] = r * w3r - t * w3i; yi[y + 3 * s] = r * w3i + t * w3r;
        }
      } else if (p === 2) for (let i = 0; i < m; i++) {
        const wr = w[2 * i], wi = w[2 * i + 1]; let a = s * i, b = a + s * m, y = 2 * s * i;
        for (let q = 0; q < s; q++, a++, b++, y++) {
          const r = xr[a] - xr[b], t = xi[a] - xi[b];
          yr[y] = xr[a] + xr[b]; yi[y] = xi[a] + xi[b]; yr[y + s] = r * wr - t * wi; yi[y + s] = r * wi + t * wr;
        }
      } else for (let i = 0; i < m; i++) {
        const H = Math.sqrt(3) / 2, w1r = w[4 * i], w1i = w[4 * i + 1], w2r = w[4 * i + 2], w2i = w[4 * i + 3];
        let a = s * i, b = a + s * m, c = b + s * m, y = 3 * s * i;
        for (let q = 0; q < s; q++, a++, b++, c++, y++) {
          const pr = xr[b] + xr[c], pi = xi[b] + xi[c], mr = H * (xr[b] - xr[c]), mi = H * (xi[b] - xi[c]);
          yr[y] = xr[a] + pr; yi[y] = xi[a] + pi;
          const hr = xr[a] - pr / 2, hi = xi[a] - pi / 2;
          let r = hr + mi, t = hi - mr; yr[y + s] = r * w1r - t * w1i; yi[y + s] = r * w1i + t * w1r;
          r = hr - mi; t = hi + mr; yr[y + 2 * s] = r * w2r - t * w2i; yi[y + 2 * s] = r * w2i + t * w2r;
        }
      }
      let t = xr; xr = yr; yr = t; t = xi; xi = yi; yi = t;
    }
    if (xr !== re) { re.set(xr); im.set(xi); }
  }
}

/** Gerçel FFT: x[n] ↔ re/im[n/2 + 1]. */
export class RealFFT {
  constructor(n) {
    const m = n / 2; this.n = n; this.m = m; this.c = new Complex(m); this.x = new Float64Array(n);
    this.re = new Float64Array(m + 1); this.im = new Float64Array(m + 1); this.zr = new Float64Array(m); this.zi = new Float64Array(m);
    this.cos = new Float64Array(m + 1); this.sin = new Float64Array(m + 1);
    for (let k = 0; k <= m; k++) { this.cos[k] = Math.cos(2 * Math.PI * k / n); this.sin[k] = Math.sin(2 * Math.PI * k / n); }
  }
  forward() {
    const { m, x, re, im, zr, zi, cos, sin } = this;
    for (let i = 0; i < m; i++) { zr[i] = x[2 * i]; zi[i] = x[2 * i + 1]; }
    this.c.run(zr, zi);
    for (let k = 0; k <= m; k++) {
      const a = k === m ? 0 : k, b = k === 0 ? 0 : m - k;
      const er = (zr[a] + zr[b]) / 2, ei = (zi[a] - zi[b]) / 2, or = (zi[a] + zi[b]) / 2, oi = (zr[b] - zr[a]) / 2;
      re[k] = er + or * cos[k] + oi * sin[k]; im[k] = ei + oi * cos[k] - or * sin[k];
    }
  }
  /** re/im → x (1/n ölçekli). DC ve Nyquist'in sanal kısmı yok sayılır. */
  inverse() {
    const { m, x, re, im, zr, zi, cos, sin } = this; im[0] = 0; im[m] = 0;
    for (let k = 0; k < m; k++) {
      const b = m - k, er = re[k] + re[b], ei = im[k] - im[b], dr = re[k] - re[b], di = im[k] + im[b];
      const or = dr * cos[k] - di * sin[k], oi = dr * sin[k] + di * cos[k];
      zr[k] = er - oi; zi[k] = ei + or;
    }
    this.c.run(zi, zr); const g = 1 / this.n;
    for (let i = 0; i < m; i++) { x[2 * i] = zr[i] * g; x[2 * i + 1] = zi[i] * g; }
  }
}

const hann = n => Float64Array.from({ length: n }, (_, i) => 0.5 - 0.5 * Math.cos(2 * Math.PI * i / n));

/** Ortalanmış STFT; kenarlar yansıtılır. */
export class CenteredStft {
  constructor(n, hop) { this.n = n; this.hop = hop; this.bins = n / 2 + 1; this.f = new RealFFT(n); this.win = hann(n); }
  frames(samples) { return 1 + Math.floor(samples / this.hop); }
  /** t. kare → this.f.re / this.f.im */
  frame(x, len, t) {
    const { n, win } = this, b = this.f.x, a = t * this.hop - n / 2;
    if (a >= 0 && a + n <= len) for (let i = 0; i < n; i++) b[i] = x[a + i] * win[i];
    else for (let i = 0; i < n; i++) { let j = a + i; if (j < 0) j = -j; if (j >= len) j = 2 * (len - 1) - j; b[i] = j >= 0 && j < len ? x[j] * win[i] : 0; }
    this.f.forward();
  }
  /** this.f.re/im → acc'a eklenir. */
  add(t, acc, len) {
    const { n, win } = this, b = this.f.x, a = t * this.hop - n / 2; this.f.inverse();
    for (let i = Math.max(0, -a), e = Math.min(n, len - a); i < e; i++) acc[a + i] += b[i] * win[i];
  }
  weights(frames, len) {
    const w = new Float32Array(len), { n, win, hop } = this;
    for (let t = 0; t < frames; t++) { const a = t * hop - n / 2; for (let i = Math.max(0, -a), e = Math.min(n, len - a); i < e; i++) w[a + i] += win[i] * win[i]; }
    for (let i = 0; i < len; i++) w[i] = w[i] > 1e-8 ? 1 / w[i] : 0;
    return w;
  }
}

function besselI0(x) { let sum = 1, term = 1, k = 1; while (term > 1e-12 * sum) { const h = x / (2 * k); term *= h * h; sum += term; k++; } return sum; }
const gcd = (a, b) => b === 0 ? a : gcd(b, a % b);

/** Akışlı örnekleme hızı dönüştürücü (Kaiser pencereli sinc). Tek kanal. */
export class Resampler {
  constructor(inRate, outRate, zero = 32, beta = 8) {
    const g = gcd(inRate, outRate), l = this.l = outRate / g, m = this.m = inRate / g; this.same = inRate === outRate;
    const fc = Math.min(1, l / m) * 0.95, half = this.half = Math.ceil(zero / fc), taps = this.taps = 2 * half;
    if (!this.same) {
      this.table = new Float32Array(l * taps); const i0b = besselI0(beta), row = new Float64Array(taps);
      for (let ph = 0; ph < l; ph++) {
        let sum = 0;
        for (let j = 0; j < taps; j++) {
          const t = j - half + 1 - ph / l, x = fc * t, sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x), r = t / half;
          row[j] = fc * sinc * (r <= -1 || r >= 1 ? 0 : besselI0(beta * Math.sqrt(1 - r * r)) / i0b); sum += row[j];
        }
        for (let j = 0; j < taps; j++) this.table[ph * taps + j] = row[j] / sum;
      }
    }
    this.buf = new Float32Array(1 << 16); this.len = half - 1; this.start = -(half - 1); this.total = 0; this.k = 0; this.out = new Float32Array(4096);
  }
  process(x, n, emit) { if (this.same) { emit(x, n); return; } this.#ensure(this.len + n); this.buf.set(x.subarray(0, n), this.len); this.len += n; this.total += n; this.#drain(false, emit); }
  /** Girişin sonu: toplam çıktı = ⌈giriş·L/M⌉. */
  flush(emit) { if (this.same) return; this.#ensure(this.len + this.taps); this.buf.fill(0, this.len, this.len + this.taps); this.len += this.taps; this.#drain(true, emit); }
  #ensure(n) { if (n > this.buf.length) { const b = new Float32Array(Math.max(n, 2 * this.buf.length)); b.set(this.buf); this.buf = b; } }
  #drain(final, emit) {
    const { l, m, half, taps, table, buf, out } = this, end = final ? Math.ceil(this.total * l / m) : Infinity; let o = 0;
    while (this.k < end) {
      const pos = this.k * m, n0 = Math.floor(pos / l), base = (pos - n0 * l) * taps, bi = n0 - half + 1 - this.start;
      if (n0 + half - this.start >= this.len) break;
      let acc = 0; for (let j = 0; j < taps; j++) acc += buf[bi + j] * table[base + j];
      out[o++] = acc; this.k++;
      if (o === out.length) { emit(out, o); o = 0; }
    }
    if (o > 0) emit(out, o);
    const drop = Math.min(this.len, Math.max(0, Math.floor(this.k * m / l) - half + 1 - this.start));
    if (drop > 0) { buf.copyWithin(0, drop, this.len); this.len -= drop; this.start += drop; }
  }
}

/** Tavanı aşan tepeleri 10 ms'lik yumuşak geçişle kısar; altındaki ses bit bit aynı geçer. */
export class Limiter {
  constructor(sink, ceil = 0.98) { this.sink = sink; this.ceil = ceil; this.l = new Float32Array(4 * SR); this.r = new Float32Array(4 * SR); this.n = 0; this.hist = new Float32Array(Limiter.W).fill(1); this.idle = true; }
  async write(l, r, off, n) {
    if (this.n + n > this.l.length) for (const c of ['l', 'r']) { const b = new Float32Array(2 * (this.n + n)); b.set(this[c]); this[c] = b; }
    this.l.set(l.subarray(off, off + n), this.n); this.r.set(r.subarray(off, off + n), this.n); this.n += n;
    await this.#emit(this.n - Limiter.W);
  }
  finish() { return this.#emit(this.n); }
  async #emit(k) {
    if (k <= 0) return; const { l, r } = this; this.#guard(k);
    await this.sink(l.slice(0, k), r.slice(0, k));
    l.copyWithin(0, k, this.n); r.copyWithin(0, k, this.n); this.n -= k;
  }
  #guard(n) {
    const { l, r, ceil, hist } = this, W = Limiter.W, end = Math.min(this.n, n + W); let peak = 0;
    for (let i = 0; i < end; i++) { const a = Math.max(Math.abs(l[i]), Math.abs(r[i])); if (a > peak) peak = a; }
    if (peak <= ceil && this.idle) return;
    const need = new Float32Array(end), m = new Float32Array(n + W), q = new Int32Array(end); m.set(hist);
    for (let i = 0; i < end; i++) { const a = Math.max(Math.abs(l[i]), Math.abs(r[i])); need[i] = a > ceil ? ceil / a : 1; }
    let head = 0, tail = 0, next = 0;
    for (let i = 0; i < n; i++) {
      const hi = Math.min(end - 1, i + W);
      while (next <= hi) { while (tail > head && need[q[tail - 1]] >= need[next]) tail--; q[tail++] = next++; }
      while (q[head] < i) head++;
      m[W + i] = need[q[head]];
    }
    let sum = 0; for (let i = 0; i < W; i++) sum += m[i];
    for (let i = 0; i < n; i++) { sum += m[W + i]; const g = sum / (W + 1); if (g < 0.999999) { l[i] *= g; r[i] *= g; } sum -= m[i]; }
    this.hist = m.slice(n, n + W); this.idle = this.hist.every(v => v === 1);
  }
  static W = 441;
}

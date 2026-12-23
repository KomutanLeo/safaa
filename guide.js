// Rehber (Guide.kt'nin karşılığı): her an için "müzik var mı, hangi ses kalacak" kararı.
import { SR, CenteredStft, Resampler } from './dsp.js';
import { OVERLAP, mirror } from './voice.js';

/** Hız ayarları (Level.kt). strong: güçlü model her müzikli yerde; değilse hafif model, yalnız sesin müziğe karıştığı yerde. */
export const LEVELS = {
  fast: { strong: false, overlap: OVERLAP, ratio: 1, around: 2, above: 0, silent: -60, floor: 0.1 },
  slow: { strong: true, overlap: 0.25, ratio: 3, around: 4, above: 3, silent: -70, floor: 0.03 },
};

/** MRX: konuşma, efekt ve (geri kalan) müzik maskeleri. */
export class Mrx {
  static CHUNK = 10 * SR;
  constructor(ort, session) {
    const S = Mrx.CHUNK; this.ort = ort; this.session = session; this.mono = new Float32Array(S);
    this.res = [[1024, 1], [2048, 2], [8192, 4]].map(([n, stride]) => {
      const a = new CenteredStft(n, 256), s = new CenteredStft(n, 256 * stride), outFrames = s.frames(S);
      return { n, stride, a, s, bins: a.bins, frames: a.frames(S), outFrames, weights: s.weights(outFrames, S) };
    });
  }
  /** out: [konuşma sol, sağ, efekt sol, sağ] */
  async split(l, r, out) {
    const S = Mrx.CHUNK, mono = this.mono; let p = 0;
    for (let i = 0; i < S; i++) { mono[i] = (l[i] + r[i]) / 2; p += mono[i] * mono[i]; }
    for (const o of out) o.fill(0);
    if (p / S < 1e-11) return;
    const gain = 10 ** (Math.min(-27 - (10 * Math.log10(p / S) - 0.7), 30) / 20), feeds = {};
    for (const q of this.res) {
      const g = gain / Math.sqrt(q.n), { bins, frames } = q, mag = new Float32Array(bins * frames), { re, im } = q.a.f;
      for (let t = 0; t < frames; t++) { q.a.frame(mono, S, t); for (let k = 0, at = t; k < bins; k++, at += frames) mag[at] = g * Math.sqrt(re[k] * re[k] + im[k] * im[k]); }
      feeds['mag_' + q.n] = new this.ort.Tensor('float32', mag, [1, bins, frames]);
    }
    const res = await this.session.run(feeds);
    for (const q of this.res) {
      const { bins, frames, weights } = q, mask = res['mask_' + q.n].data, { re, im } = q.s.f, ar = new Float64Array(bins), ai = new Float64Array(bins);
      const acc = [0, 1, 2, 3].map(() => new Float32Array(S));
      for (let t = 0; t < q.outFrames; t++) for (let c = 0; c < 2; c++) {
        q.s.frame(c ? r : l, S, t); ar.set(re); ai.set(im);
        for (let s = 0; s < 2; s++) {
          for (let k = 0, at = (s + 1) * bins * frames + t * q.stride; k < bins; k++, at += frames) { re[k] = ar[k] * mask[at]; im[k] = ai[k] * mask[at]; }
          q.s.add(t, acc[2 * s + c], S);
        }
      }
      for (let c = 0; c < 4; c++) { const o = out[c], y = acc[c]; for (let i = 0; i < S; i++) o[i] += y[i] * weights[i]; }
      res['mask_' + q.n].dispose?.();
    }
  }
}

/** YAMNet → [müzik/çalgı puanı, efekt puanı] */
export function yamnet(ort, session) {
  const name = session.inputNames[0], out = session.outputNames[0];
  return async x => {
    const b = (await session.run({ [name]: new ort.Tensor('float32', x, [x.length]) }))[out].data; let m = 0, e = 0;
    for (let c = 132; c <= 276; c++) if (b[c] > m) m = b[c];
    for (let c = 277; c < 521; c++) if (b[c] > e) e = b[c];
    return [m, e];
  };
}

const WIN = 15600, WIN_HOP = 7680, HOP_SEC = 0.48, EFFECT = 0.1, SURE = 0.12, WEAK = 0.06, GAP = 6, LOOK = 9, H = 220, SONG = Math.floor(4 * SR / H);
export const EDGE = 40 * H, BLOCK = 200 * H;

class Floats { constructor() { this.a = new Float32Array(4096); this.n = 0; } add(v) { if (this.n === this.a.length) { const b = new Float32Array(2 * this.n); b.set(this.a); this.a = b; } this.a[this.n++] = v; } }

class Tags {
  constructor(tagger, floor) {
    this.tagger = tagger; this.floor = floor; this.music = new Floats(); this.fx = new Floats(); this.rs = new Resampler(SR, 16000, 16); this.b = new Float32Array(4 * WIN); this.n = 0;
    this.add = (x, k) => { if (this.n + k > this.b.length) { const b = new Float32Array(2 * (this.n + k)); b.set(this.b); this.b = b; } this.b.set(x.subarray(0, k), this.n); this.n += k; };
  }
  async feed(x, k) { this.rs.process(x, k, this.add); while (this.n >= WIN) await this.#one(); }
  async finish() { this.rs.flush(this.add); while (this.n > WIN / 2 || this.music.n === 0) await this.#one(); }
  async #one() {
    const { b } = this, k = Math.min(this.n, WIN), w = new Float32Array(WIN); let s = 0;
    for (let i = 0; i < k; i++) s += b[i] * b[i];
    const g = Math.min(0.07 / (Math.sqrt(s / WIN) + 1e-9), 100);
    for (let i = 0; i < k; i++) w[i] = Math.max(-1, Math.min(1, b[i] * g));
    const [m, e] = await this.tagger(w); this.music.add(10 * Math.log10(s / WIN + 1e-12) < this.floor ? 0 : m); this.fx.add(e);
    const d = Math.min(this.n, WIN_HOP); b.copyWithin(0, d, this.n); this.n -= d;
  }
}

const db = v => 10 * Math.log10(v + 1e-12);
/** Kayan ortalama: h çevresindeki 2·half ölçüm. */
const mean = (e, h, half) => { let s = 0; for (let i = Math.max(0, h - half), z = Math.min(e.n, h + half); i < z; i++) s += e.a[i]; return s / (2 * half); };

export class Guide {
  constructor(model, tagger, src, level) {
    const size = this.size = Mrx.CHUNK, ov = this.ov = SR / 2; Object.assign(this, { model, src, level }); this.step = size - ov;
    this.ramp = Float32Array.from({ length: ov }, (_, i) => 0.5 - 0.5 * Math.cos(Math.PI * (i + 0.5) / ov));
    const four = n => [0, 1, 2, 3].map(() => new Float32Array(n));
    this.xl = new Float32Array(size); this.xr = new Float32Array(size); this.part = four(size); this.tail = four(ov); this.tailed = false;
    this.keep = level.strong ? [2, 3] : [0, 1, 2, 3]; this.buf = [0, 1, 2, 3].map(c => new Float32Array(this.keep.includes(c) ? 2 * size : 0));
    this.base = 0; this.avail = 0; this.chunk = 0; this.length = -1;
    this.eSpeech = new Floats(); this.eEffect = new Floats(); this.eRest = new Floats(); this.h = [0, 0, 0, 0];
    this.rest = new Tags(tagger, level.silent); this.effect = new Tags(tagger, -200);
  }
  get #done() { return this.length >= 0 && this.avail >= this.length; }
  get #decided() {
    return this.#done ? this.length : Math.max(0, Math.min(Math.trunc(((this.rest.music.n - LOOK - 1) * HOP_SEC - 0.5) * SR), Math.trunc((this.effect.music.n - 1) * HOP_SEC * SR), this.avail - (4 * SR + SR / 2)));
  }
  async upTo(end) { while (this.#decided < end && !this.#done) await this.#advance(); }

  async #advance() {
    const { size, ov, step, xl, xr, part, tail, ramp, keep, buf } = this, at = this.chunk * step, got = await this.src.read(at, xl, xr, size);
    if (got < size) {
      if (this.length < 0) this.length = at + got;
      xl.fill(0, got); xr.fill(0, got); const k = this.rest.music.n;
      if (got > 0 && this.#music(Math.max(0, k - 2), k).some(v => v)) { mirror(xl, got); mirror(xr, got); }
    }
    const last = this.length >= 0;
    if (got > 0) await this.model.split(xl, xr, part); else for (const p of part) p.fill(0);
    for (let c = 0; c < 4; c++) { const p = part[c]; if (this.tailed) for (let i = 0; i < ov; i++) p[i] = p[i] * ramp[i] + tail[c][i] * (1 - ramp[i]); tail[c].set(p.subarray(step)); }
    this.tailed = true; this.chunk++;
    const n = last ? got : step, have = this.avail - this.base;
    for (const c of keep) { if (have + n > buf[c].length) { const b = new Float32Array(Math.ceil((have + n) * 1.5)); b.set(buf[c].subarray(0, have)); buf[c] = b; } buf[c].set(part[c].subarray(0, n), have); }
    this.avail += n; const r = new Float32Array(n), e = new Float32Array(n), h = this.h, [sl, sr, fl, fr] = part;
    for (let i = 0; i < n; i++) {
      e[i] = (fl[i] + fr[i]) / 2; r[i] = (xl[i] + xr[i] - sl[i] - sr[i]) / 2 - e[i];
      h[0] += sl[i] * sl[i] + sr[i] * sr[i]; h[1] += fl[i] * fl[i] + fr[i] * fr[i]; h[2] += r[i] * r[i];
      if (++h[3] === H) { this.eSpeech.add(h[0] / (2 * H)); this.eEffect.add(h[1] / (2 * H)); this.eRest.add(h[2] / H); h.fill(0); }
    }
    await this.rest.feed(r, n); await this.effect.feed(e, n);
    if (last) { await this.rest.finish(); await this.effect.finish(); }
    this.onstep?.();
  }

  /** a..b pencerelerinde müzik var mı (b hariç). */
  #music(a, b) {
    const from = Math.max(0, a - LOOK - 3), to = Math.min(this.rest.music.n, b + LOOK + 3), p = this.rest.music.a, n = Math.max(0, to - from);
    let m = Array.from({ length: n }, (_, i) => p[from + i] >= SURE);
    for (let z = 0; z < 3; z++) { const q = m; m = q.map((v, i) => v || p[from + i] >= WEAK && (i > 0 && q[i - 1] || i + 1 < n && q[i + 1])); }
    let prev = -1; for (let i = 0; i < n; i++) if (m[i]) { if (prev >= 0 && i - prev >= 2 && i - prev <= GAP) for (let j = prev + 1; j < i; j++) m[j] = true; prev = i; }
    return Array.from({ length: b - a }, (_, i) => !!m[a + i - from]);
  }
  #stamp(x, n, pos, from, to, fade) {
    const a = (from - fade) * SR - pos, b = (to + fade) * SR - pos, f = fade * SR;
    for (let i = Math.max(0, Math.ceil(a)), z = Math.min(n, Math.ceil(b)); i < z; i++) x[i] = Math.max(x[i], Math.min((i - a) / f, (b - i) / f, 1));
  }
  #wet(pos, n) {
    const x = new Float32Array(n), a = Math.max(0, Math.trunc((pos / SR - 1.46) / HOP_SEC) - 1), b = Math.trunc(((pos + n) / SR + 0.5) / HOP_SEC) + 1, m = this.#music(a, b);
    for (let k = a; k < b; k++) if (m[k - a]) this.#stamp(x, n, pos, k * HOP_SEC - 0.25, k * HOP_SEC + 1.21, 0.25);
    return x;
  }
  /** Ölçüm başına değer → en büyük (±top) → ortalama (±avg) → örnek başına. */
  #curve(pos, n, top, avg, value) {
    const h0 = Math.floor(pos / H) - 1, h1 = Math.floor((pos + n) / H) + 2, m = top + avg, v = new Float32Array(h1 - h0 + 2 * m), w = new Float32Array(v.length), y = new Float32Array(h1 - h0), out = new Float32Array(n);
    for (let i = 0; i < v.length; i++) { const h = h0 - m + i; v[i] = h < 0 ? 0 : value(h); }
    for (let i = 0; i < v.length; i++) { let x = 0; for (let j = Math.max(0, i - top), z = Math.min(v.length - 1, i + top); j <= z; j++) if (v[j] > x) x = v[j]; w[i] = x; }
    for (let i = 0; i < y.length; i++) { let s = 0; for (let j = i + m - avg; j < i + m + avg; j++) s += w[j]; y[i] = s / (2 * avg); }
    for (let i = 0; i < n; i++) { const t = (pos + i) / H - 0.5 - h0, k = Math.trunc(t), f = t - k; out[i] = y[k] * (1 - f) + y[k + 1] * f; }
    return out;
  }
  #effects(pos, n) {
    const s = new Float32Array(n), { effect, level, eRest, eEffect, eSpeech } = this; let any = false;
    for (let k = Math.max(0, Math.trunc((pos / SR - 0.95) / HOP_SEC)), z = Math.min(effect.fx.n, Math.trunc((pos + n) / SR / HOP_SEC) + 1); k < z; k++)
      if (effect.fx.a[k] >= EFFECT && effect.fx.a[k] >= level.ratio * effect.music.a[k]) { this.#stamp(s, n, pos, k * HOP_SEC + 0.085, k * HOP_SEC + 0.885, 0.05); any = true; }
    if (!any) return s;
    const far = Math.floor(level.around * SR / H), h0 = Math.floor(pos / H) - far - 40, loud = new Float32Array(Math.floor(n / H) + 2 * far + 80);
    for (let i = 0; i < loud.length; i++) loud[i] = h0 + i < 0 ? 0 : mean(eRest, h0 + i, 10);
    const g = this.#curve(pos, n, 12, 5, h => {
      let top = 0; for (let j = Math.max(0, h - far - h0), z = Math.min(loud.length - 1, h + far - h0); j <= z; j++) if (loud[j] > top) top = loud[j];
      const e = db(mean(eEffect, h, 3)), near = Math.min((e - db(mean(eRest, h, 40))) / 6, (e - db(top) - level.above + 3) / 6);
      return near <= 0 ? 0 : Math.max(0, Math.min(1, near, (db(mean(eSpeech, h, SONG)) - db(mean(eRest, h, SONG))) / 3));
    });
    for (let i = 0; i < n; i++) s[i] *= g[i];
    return s;
  }
  /** Hafif ayarda ses modelinin payı: kalan ses konuşmadan güçlüyse şarkı sesi oraya kaçmış olabilir. */
  #sung(pos, n) { return this.#curve(pos, n, 100, 25, h => { const r = db(mean(this.eRest, h, 200)); return r > -55 && db(mean(this.eSpeech, h, 200)) < r ? 1 : 0; }); }

  /** Bu parçada ses modelinin çıktısı hiç kullanılmayacak mı? */
  async free(start, n) {
    const a = Math.max(0, start); await this.upTo(start + n);
    const m = Math.min(start + n, this.length >= 0 ? this.length : Infinity) - a; if (m <= 0) return true;
    const w = this.#wet(a, m); if (!w.some(v => v > 0)) return true;
    if (this.level.strong) return false;
    const u = this.#sung(a, m); return !w.some((v, i) => v > 0 && u[i] > 0);
  }
  /** İnsan sesinin olmadığı yerde kalan izi yumuşakça kısar. */
  #hush(v, x, n) {
    const m = Math.floor(n / H), ev = new Float32Array(m), ex = new Float32Array(m), fl = this.level.floor, r = new Float32Array(m), t = new Float32Array(m), g = new Float32Array(m), out = new Float32Array(n);
    for (let h = 0; h < m; h++) { let a = 0, b = 0; for (let c = 0; c < 2; c++) for (let i = h * H; i < (h + 1) * H; i++) { a += v[c][i] * v[c][i]; b += x[c][i] * x[c][i]; } ev[h] = a; ex[h] = b; }
    for (let h = 0; h < m; h++) { let a = 1e-9, b = 1e-9; for (let j = Math.max(0, h - 4); j <= Math.min(m - 1, h + 4); j++) { a += ev[j]; b += ex[j]; } r[h] = Math.max(0, Math.min(1, (10 * Math.log10(a / b) + 38) / 10)); }
    for (let h = 0; h < m; h++) { let y = 0; for (let j = Math.max(0, h - 20); j <= Math.min(m - 1, h + 20); j++) if (r[j] > y) y = r[j]; t[h] = y; }
    for (let h = 0; h < m; h++) { let y = 0, k = 0; for (let j = Math.max(0, h - 10); j <= Math.min(m - 1, h + 10); j++) { y += t[j]; k++; } g[h] = fl + (1 - fl) * y / k; }
    for (let i = 0; i < n; i++) { const p = Math.max(0, Math.min(m - 1, i / H - 0.5)), k = Math.min(Math.trunc(p), m - 2), f = p - k; out[i] = g[k] * (1 - f) + g[k + 1] * f; }
    return out;
  }
  /** pos'tan n örneği karıştırır; x (orijinal) ve v (ses modeli) EDGE örnek önce başlar, sonuç x'in ortasına yazılır. */
  async mix(pos, n, x, v) {
    await this.upTo(pos + n + EDGE); const from = pos - EDGE, m = n + 2 * EDGE, { buf, keep } = this;
    const drop = Math.min(this.avail, Math.max(this.base, from)) - this.base;
    if (drop > 0) { for (const c of keep) buf[c].copyWithin(0, drop, this.avail - this.base); this.base += drop; }
    const w = this.#wet(pos, n); if (!w.some(a => a > 0)) return false;
    const o = from - this.base, have = this.avail - this.base;
    if (!this.level.strong) { const u = this.#sung(from, m); for (let c = 0; c < 2; c++) for (let i = 0; i < m; i++) { const j = o + i, s = j >= 0 && j < have ? buf[c][j] : 0; v[c][i] = u[i] * v[c][i] + (1 - u[i]) * s; } }
    const g = this.#effects(pos, n), q = this.#hush(v, x, m);
    for (let c = 0; c < 2; c++) for (let i = 0; i < n; i++) if (w[i] > 0) { const k = i + EDGE; x[c][k] = (1 - w[i]) * x[c][k] + w[i] * (q[k] * v[c][k] + g[i] * buf[2 + c][o + k]); }
    return true;
  }
}

/** Bütün zincir. sink(l, r) sırayla çağrılır. Dönen: kaydın uzunluğu. */
export async function clean(src, guide, voice, limiter) {
  const e = EDGE, b = BLOCK, m = b + 2 * e; let pos = 0;
  for (;;) {
    const x = [new Float32Array(m), new Float32Array(m)], v = [new Float32Array(m), new Float32Array(m)];
    const n = Math.max(0, Math.min(b, await src.read(pos - e, x[0], x[1], m) - e)); if (n === 0) break;
    await voice.read(pos - e, v[0], v[1], m); await guide.mix(pos, n, x, v);
    await limiter.write(x[0], x[1], e, n); pos += n; src.drop?.(pos - 12 * SR);
    if (n < b) break;
  }
  await limiter.finish(); return pos;
}

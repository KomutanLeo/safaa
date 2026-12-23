// Bir videoyu baştan sona temizler: oku → çöz → müziği sil → yaz. Her iş kendi işçisinde çalışır; iş bitince bellek geri verilir.
import * as MB from './vendor/mediabunny.min.mjs';
import { SR, Limiter, Resampler } from './dsp.js';
import { Completed, LightVoice, StrongVoice, VoiceStream } from './voice.js';
import { Guide, LEVELS, Mrx, clean, yamnet } from './guide.js';
import { MODELS } from './models.js';

// Safari bazen 4 GB'lik adres alanını vermez: sığana kadar küçült
const Memory0 = WebAssembly.Memory;
WebAssembly.Memory = function (o) { for (let max = o.maximum; ; max >>= 1) { try { return new Memory0({ ...o, maximum: max }); } catch (e) { if (!max || max <= 16384) throw e; } } };
WebAssembly.Memory.prototype = Memory0.prototype;

class Fail extends Error { constructor(code, detail) { super(detail || code); this.code = code; } }
const post = (type, x = {}) => postMessage({ type, ...x });
let answer; // ana sayfadan beklenen ses (eski Safari)

const address = name => new URL(`./models/${name}?h=${MODELS[name].hash}`, import.meta.url).href;
async function model(name, onBytes) {
  let r; try { r = await fetch(address(name)); } catch (e) { throw new Fail('net', e.message); }
  if (!r.ok) throw new Fail('net', `${name} ${r.status}`);
  const out = new Uint8Array(MODELS[name].size), rd = r.body.getReader(); let n = 0;
  for (;;) { let c; try { c = await rd.read(); } catch (e) { throw new Fail('net', e.message); } if (c.done) break; if (n + c.value.length > out.length) throw new Fail('net', name); out.set(c.value, n); n += c.value.length; onBytes(c.value.length); }
  if (n !== out.length) throw new Fail('net', name); return out;
}

async function engines(level, single) {
  const ort = await import('./vendor/ort.wasm.min.mjs'), L = LEVELS[level];
  ort.env.wasm.wasmPaths = new URL('./vendor/', import.meta.url).href; ort.env.logLevel = 'error';
  ort.env.wasm.initTimeout = 20000; ort.env.wasm.numThreads = self.crossOriginIsolated && !single ? Math.max(1, Math.min(4, navigator.hardwareConcurrency || 2)) : 1;
  const names = ['guide.onnx', 'yamnet.onnx', 'light.onnx', ...(L.strong ? [0, 1, 2, 3, 4, 5].map(i => `voice${i}.onnx`) : [])], total = names.reduce((a, k) => a + MODELS[k].size, 0); let got = 0, last = 0, missing = 0;
  for (const k of names) if (!await self.caches?.match(address(k)).catch(() => null)) missing += MODELS[k].size; // telefonda olan yeniden inmez
  const tick = k => { got += k; const now = performance.now(); if (now - last > 150 || got === total) { last = now; post('progress', { stage: 'models', value: got / total, mb: Math.round(missing / 1e6) }); } };
  const opt = { executionProviders: ['wasm'], enableCpuMemArena: false, enableMemPattern: false, extra: { session: { intra_op: { allow_spinning: '0' }, dynamic_block_base: '4' } } };
  let opened = false; const session = async b => { try { const s = await ort.InferenceSession.create(b, opt); opened = true; return s; } catch (e) { throw new Fail(!opened && ort.env.wasm.numThreads > 1 ? 'threads' : 'memory', e.message); } }, open = async k => session(await model(k, tick));
  const guide = new Mrx(ort, await open('guide.onnx')), tagger = yamnet(ort, await open('yamnet.onnx')), bytes = await model('light.onnx', tick);
  if (!L.strong) return { L, guide, tagger, voice: new LightVoice(ort, await session(bytes)), threads: ort.env.wasm.numThreads };
  const stages = []; for (let i = 0; i < 6; i++) stages.push(await open(`voice${i}.onnx`));
  // hafif model yalnız gereken parçada açılır, hemen kapanır
  const voice = new Completed(new StrongVoice(ort, stages), async T => { const s = await session(bytes), e = new LightVoice(ort, s, T), run = e.process.bind(e); return Object.assign(e, { process: run, close: () => s.release() }); });
  return { L, guide, tagger, voice, threads: ort.env.wasm.numThreads };
}

/** Çözülen sesin kayan penceresi: istenen yere kadar çözer, gerekmeyeni bırakır. */
class Pcm {
  constructor(feed) { this.feed = feed; this.l = new Float32Array(30 * SR); this.r = new Float32Array(30 * SR); this.base = 0; this.avail = 0; this.end = false; }
  push(l, r, n) {
    const have = this.avail - this.base;
    if (have + n > this.l.length) for (const c of ['l', 'r']) { const b = new Float32Array(Math.ceil(1.5 * (have + n))); b.set(this[c].subarray(0, have)); this[c] = b; }
    this.l.set(l.subarray(0, n), have); this.r.set(r.subarray(0, n), have); this.avail += n;
  }
  async read(pos, x, y, n) {
    while (!this.end && this.avail < pos + n) if (!await this.feed(this)) this.end = true;
    const a = Math.max(0, this.base - pos), b = Math.min(n, this.avail - pos); x.fill(0, 0, n); y.fill(0, 0, n);
    if (b > a) { const o = pos + a - this.base; x.set(this.l.subarray(o, o + b - a), a); y.set(this.r.subarray(o, o + b - a), a); }
    return Math.max(0, b);
  }
  drop(pos) { const d = Math.min(this.avail, Math.max(this.base, pos)) - this.base; if (d > 5 * SR) { this.l.copyWithin(0, d, this.avail - this.base); this.r.copyWithin(0, d, this.avail - this.base); this.base += d; } }
}

/** Çok kanallı ses → sol/sağ */
function stereo(ch, n) {
  if (ch.length === 1) return [ch[0], ch[0]]; if (ch.length === 2) return ch;
  const l = ch[0].slice(0, n), r = ch[1].slice(0, n), g = Math.SQRT1_2; // L R C LFE Ls Rs
  for (let i = 0; i < n; i++) { const c = g * ch[2][i]; l[i] += c + g * (ch[4]?.[i] ?? 0); r[i] += c + g * (ch[5]?.[i] ?? ch[4]?.[i] ?? 0); }
  return [l, r];
}

/** Sesi parça parça çözen kaynak. 0. örnek videonun 0. saniyesidir; eksik yer sessizlikle doldurulur. */
async function decoder(track, input, shift) {
  if (await track.canDecode().catch(() => false)) {
    const it = new MB.AudioSampleSink(track).samples()[Symbol.asyncIterator](); let rs, at = 0, rate = 0, done = false;
    return new Pcm(async p => {
      if (done) return false;
      const { value: s, done: d } = await it.next(), out = [[], []];
      const emit = c => (b, n) => out[c].push(b.slice(0, n));
      if (d) { done = true; if (!rs) return false; rs[0].flush(emit(0)); rs[1].flush(emit(1)); }
      else {
        const n = s.numberOfFrames; if (!rs) { rate = s.sampleRate; rs = [new Resampler(rate, SR), new Resampler(rate, SR)]; }
        if (s.sampleRate !== rate) { s.close(); throw new Fail('format', 'rate'); }
        const ch = Array.from({ length: s.numberOfChannels }, (_, i) => { const b = new Float32Array(n); s.copyTo(b, { planeIndex: i, format: 'f32-planar' }); return b; }), start = Math.round((s.timestamp + shift) * rate); s.close();
        let [l, r] = stereo(ch, n), k = n;
        if (start - at > rate / 20) { const z = new Float32Array(rate); for (let g = start - at; g > 0; g -= rate) { const m = Math.min(g, rate); rs[0].process(z, m, emit(0)); rs[1].process(z, m, emit(1)); at += m; } }
        const cut = at === 0 && start < 0 ? Math.min(n, -start) : 0; if (cut) { l = l.subarray(cut); r = r.subarray(cut); k -= cut; } // kodlayıcı dolgusu
        rs[0].process(l, k, emit(0)); rs[1].process(r, k, emit(1)); at += k;
      }
      for (let i = 0; i < out[0].length; i++) p.push(out[0][i], out[1][i], out[0][i].length);
      return true;
    });
  }
  // Safari 26 öncesi: sesi videodan ayır, tarayıcının kendi çözücüsüne ver (yalnız sayfada çalışır)
  const codec = await track.getCodec(), t = new MB.BufferTarget(), o = new MB.Output({ format: codec === 'mp3' ? new MB.Mp3OutputFormat() : new MB.Mp4OutputFormat({ fastStart: 'in-memory' }), target: t }), a = new MB.EncodedAudioPacketSource(codec), config = await track.getDecoderConfig();
  o.addAudioTrack(a); await o.start(); const first = await track.getFirstTimestamp();
  for await (const p of new MB.EncodedPacketSink(track).packets()) await a.add(p.clone({ timestamp: Math.max(0, p.timestamp - first) }), { decoderConfig: config });
  const rate = await track.getSampleRate(), rs = [new Resampler(rate, SR), new Resampler(rate, SR)]; await o.finalize(); post('decode', { data: t.buffer, rate }); const pcm = await new Promise(r => { answer = r; });
  if (!pcm.l) throw new Fail('format', pcm.error); let i = -Math.round((first + shift) * rate), done = false; const z = new Float32Array(rate); // eksi: başta sessizlik, artı: kodlayıcı dolgusu atlanır
  return new Pcm(async p => {
    if (done) return false; const out = [[], []], emit = c => (b, n) => out[c].push(b.slice(0, n)), n = Math.min(rate, i < 0 ? -i : pcm.l.length - i);
    if (n <= 0) { done = true; rs.forEach((q, c) => q.flush(emit(c))); } else { rs.forEach((q, c) => q.process(i < 0 ? z : pcm[c ? 'r' : 'l'].subarray(i, i + n), n, emit(c))); i += n; }
    for (let k = 0; k < out[0].length; k++) p.push(out[0][k], out[1][k], out[0][k].length); return true;
  });
}

/** Çıktı doğrudan telefonun deposuna yazılır; depo kapalıysa (gizli sekme) bellekte kalır. */
async function target(name) {
  try {
    const dir = await (await navigator.storage.getDirectory()).getDirectoryHandle('temiz', { create: true }), h = await (await dir.getFileHandle(name, { create: true })).createSyncAccessHandle(); await h.truncate(0);
    const w = new WritableStream({ write(c) { try { h.write(c.data, { at: c.position }); } catch (e) { throw new Fail('space', e.message); } } });
    return { t: new MB.StreamTarget(w, { chunked: true, chunkSize: 4 << 20 }), stored: true, dir, close: async () => { await h.flush(); await h.close(); } };
  } catch (e) { if (e.code === 'space') throw e; return { t: new MB.BufferTarget(), stored: false, close() {} }; }
}
async function note(dir, name, info) { const h = await (await dir.getFileHandle(name, { create: true })).createSyncAccessHandle(); await h.truncate(0); h.write(new TextEncoder().encode(JSON.stringify(info))); await h.flush(); await h.close(); }

async function run({ file, level, id, single }) {
  const input = new MB.Input({ source: new MB.BlobSource(file), formats: MB.ALL_FORMATS }); let audio, video, seconds;
  try { audio = await input.getPrimaryAudioTrack(); video = await input.getPrimaryVideoTrack(); if (audio) seconds = await input.computeDuration(); } catch (e) { throw new Fail('format', e.message); }
  if (!audio) throw new Fail(video ? 'silent' : 'format');
  const vcodec = video && await video.getCodec(), vconf = vcodec && await video.getDecoderConfig(); if (video && !vconf) throw new Fail('format', 'video');
  const firstV = video ? await video.getFirstTimestamp() : 0, shift = Math.max(0, -firstV);
  const { L, guide: mrx, tagger, voice, threads } = await engines(level, single); post('progress', { stage: 'start', value: 0 });
  const pcm = await decoder(audio, input, shift), ext = video ? 'mp4' : 'm4a', name = `${id}.${ext}`, out = await target(name), output = new MB.Output({ format: new MB.Mp4OutputFormat({ fastStart: false }), target: out.t });
  try {
    if (!await MB.canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: SR, bitrate: 192000 }).catch(() => false)) {
      globalThis[Symbol.for('@mediabunny/aac-encoder:workerUrl')] = new URL('./vendor/mediabunny-aac-encoder.worker.js', import.meta.url).href;
      (await import('./vendor/mediabunny-aac-encoder.min.mjs')).registerAacEncoder();
    }
    const vs = video && new MB.EncodedVideoPacketSource(vcodec), as = new MB.AudioSampleSource({ codec: 'aac', bitrate: 192000 });
    if (vs) output.addVideoTrack(vs, { rotation: await video.getRotation() }); output.addAudioTrack(as); await output.start();
    const packets = video && new MB.EncodedPacketSink(video).packets()[Symbol.asyncIterator](); let next = packets && await packets.next();
    const pictures = async until => { while (next && !next.done && next.value.timestamp + shift <= until) { const p = next.value; await vs.add(shift ? p.clone({ timestamp: p.timestamp + shift }) : p, { decoderConfig: vconf }); next = await packets.next(); } };
    let n = 0; const t0 = performance.now(), guide = new Guide(mrx, tagger, pcm, L), stream = new VoiceStream(voice, pcm, L.overlap, guide);
    const limiter = new Limiter(async (l, r) => {
      const data = new Float32Array(2 * l.length); data.set(l); data.set(r, l.length); await pictures(n / SR + 0.5);
      const s = new MB.AudioSample({ data, format: 'f32-planar', numberOfChannels: 2, sampleRate: SR, timestamp: n / SR }); await as.add(s); s.close(); n += l.length;
    });
    const share = L.strong ? 0.25 : 0.4, whole = seconds * SR; // rehberin işteki payı
    guide.onstep = stream.onstep = () => { const v = Math.min(0.99, share * Math.min(1, guide.avail / whole) + (1 - share) * Math.min(1, stream.avail / whole)), el = (performance.now() - t0) / 1000; post('progress', { stage: 'clean', value: v, left: stream.k > 1 ? el * (1 - v) / v : null }); };
    post('progress', { stage: 'clean', value: 0 }); const total = await clean(pcm, guide, stream, limiter);
    if (!total) throw new Fail('silent');
    as.close(); await pictures(Infinity); vs?.close(); await output.finalize(); await out.close();
    const info = { id, title: file.name.replace(/\.[^.]+$/, ''), ext, seconds: total / SR, video: !!video, level, took: (performance.now() - t0) / 1000, threads, voice: `${stream.ran}/${stream.k}`, filled: voice.filled ?? 0 };
    if (out.stored) await note(out.dir, `${id}.json`, info);
    post('done', { info, blob: out.stored ? null : new Blob([out.t.buffer], { type: video ? 'video/mp4' : 'audio/mp4' }) });
  } catch (e) { try { await out.close(); if (out.stored) await out.dir.removeEntry(name); } catch { /* zaten kapalı */ } throw e; }
}

onmessage = ({ data: m }) => {
  if (m.type === 'pcm') { answer?.(m); return; }
  run(m).catch(e => post('error', { code: e.code && isNaN(e.code) ? e.code : /memory|allocat|bad_alloc/i.test(e.message) ? 'memory' : /quota|space/i.test(`${e.name} ${e.message}`) ? 'space' : 'other', detail: String(e.message || e).slice(0, 300) }));
};

const T = {
  tr: { name: 'Türkçe', tagline: 'Müziği kaldırır, konuşmayı korur', how: 'Temizleme şekli', slow: 'Çok yavaş', best: 'Öneriliyor', slow_hint: 'Şarkılar ve müziği çok olan videolar için. Müziği en iyi bu temizler.', fast: 'Çok hızlı', fast_hint: 'Müziğin az olduğu videolar için.', prep: 'Hazırlanıyor…', pick: 'Telefondan video / ses seç',
    private: 'Videon telefonundan çıkmaz. Müziği telefonun kendisi siler.', yt: 'YouTube bağlantısı bu sayfada yok: videoyu önce telefona kaydet, sonra buradan seç.', add: 'Ana ekrana uygulama olarak ekle', install: 'Uygulama gibi kullanmak için: Safari’de Paylaş → Ana Ekrana Ekle.', mine: 'Temizlenen videolar', models: 'Hazırlanıyor… {mb} MB yalnız ilk seferde iner', start: 'Video okunuyor…', clean: 'Müzik ayıklanıyor…', left: 'Yaklaşık {t} kaldı', stay: 'Bitene kadar bu ekran açık kalsın. Başka uygulamaya geçersen iş durur, dönünce sürer.', stop: 'Durdur',
    save: 'Telefona kaydet', savehint: 'Açılan listeden “Videoyu Kaydet”e dokun.', savehint_a: 'Açılan listeden “Dosyalar’a Kaydet”e dokun.', again: 'Yeni video', remove: 'Sil', sure: 'Silmek için bir daha dokun', min: '{n} dk', sec: '{n} sn',
    e_net: 'İnternet bağlantısı koptu. Bağlanıp bir daha dene.', e_format: 'Bu dosya açılamadı. Başka bir video dene.', e_silent: 'Bu videoda ses yok.', e_memory: 'Telefonun belleği yetmedi. Öbür sekmeleri kapat ve “Çok hızlı” ile dene.', e_space: 'Telefonda yer kalmadı. Biraz yer açıp bir daha dene.', e_other: 'Bir hata oldu, bir daha dene.', e_crash: 'Son iş yarıda kesildi. Öbür sekmeleri kapat; yine olursa “Çok hızlı” ile dene.' },
  ar: { name: 'العربية', tagline: 'يُزيل الموسيقى ويحفظ الكلام', how: 'طريقة التنظيف', slow: 'بطيء جدًا', best: 'موصى به', slow_hint: 'للأغاني والفيديوهات الكثيرة الموسيقى. أفضل تنظيف للموسيقى.', fast: 'سريع جدًا', fast_hint: 'للفيديوهات القليلة الموسيقى.', prep: 'جارٍ التحضير…', pick: 'اختر فيديو أو صوتًا من الهاتف',
    private: 'لا يخرج الفيديو من هاتفك؛ الهاتف نفسه يُزيل الموسيقى.', yt: 'لا يعمل رابط يوتيوب في هذه الصفحة: احفظ الفيديو في هاتفك أولًا ثم اختره من هنا.', add: 'أضِفه كتطبيق إلى الشاشة الرئيسية', install: 'لاستخدامه كتطبيق: في سفاري اضغط مشاركة ← إضافة إلى الشاشة الرئيسية.', mine: 'الفيديوهات المنظَّفة', models: 'جارٍ التجهيز… يُنزَّل {mb} م.ب في المرة الأولى فقط', start: 'جارٍ قراءة الفيديو…', clean: 'جارٍ فصل الموسيقى…', left: 'بقي نحو {t}', stay: 'أبقِ هذه الشاشة مفتوحة حتى ينتهي. إن انتقلت إلى تطبيق آخر توقف العمل ثم تابع عند عودتك.', stop: 'إيقاف',
    save: 'حفظ في الهاتف', savehint: 'اختر «حفظ الفيديو» من القائمة.', savehint_a: 'اختر «حفظ في الملفات» من القائمة.', again: 'فيديو جديد', remove: 'حذف', sure: 'اضغط مرة أخرى للحذف', min: '{n} د', sec: '{n} ث',
    e_net: 'انقطع الاتصال بالإنترنت. اتصل ثم حاول مرة أخرى.', e_format: 'تعذّر فتح هذا الملف. جرّب فيديو آخر.', e_silent: 'لا يوجد صوت في هذا الفيديو.', e_memory: 'ذاكرة الهاتف لا تكفي. أغلق علامات التبويب الأخرى وجرّب «سريع جدًا».', e_space: 'لا توجد مساحة كافية في الهاتف. وفّر مساحة ثم حاول مرة أخرى.', e_other: 'حدث خطأ، حاول مرة أخرى.', e_crash: 'انقطع العمل السابق. أغلق علامات التبويب الأخرى، وإن تكرر فجرّب «سريع جدًا».' },
  en: { name: 'English', tagline: 'Removes music, keeps speech', how: 'Cleaning method', slow: 'Very slow', best: 'Recommended', slow_hint: 'For songs and videos with a lot of music. Removes music best.', fast: 'Very fast', fast_hint: 'For videos with little music.', prep: 'Getting ready…', pick: 'Pick a video / audio from the phone',
    private: 'Your video never leaves your phone. The phone itself removes the music.', yt: 'YouTube links do not work on this page: save the video to your phone first, then pick it here.', add: 'Add to home screen as an app', install: 'To use it like an app: in Safari tap Share → Add to Home Screen.', mine: 'Cleaned videos', models: 'Getting ready… {mb} MB, first time only', start: 'Reading the video…', clean: 'Separating the music…', left: 'About {t} left', stay: 'Keep this screen open until it is done. If you switch apps it pauses and continues when you return.', stop: 'Stop',
    save: 'Save to phone', savehint: 'Choose “Save Video” from the list.', savehint_a: 'Choose “Save to Files” from the list.', again: 'New video', remove: 'Delete', sure: 'Tap again to delete', min: '{n} min', sec: '{n} s',
    e_net: 'The internet connection dropped. Reconnect and try again.', e_format: 'This file could not be opened. Try another video.', e_silent: 'This video has no sound.', e_memory: 'The phone ran out of memory. Close other tabs and try “Very fast”.', e_space: 'The phone is out of storage. Free some space and try again.', e_other: 'Something went wrong, please try again.', e_crash: 'The last job was cut off. Close other tabs; if it happens again try “Very fast”.' },
};
const $ = id => document.getElementById(id), LANGS = ['tr', 'ar', 'en'];
const mem = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch { /* gizli sekme */ } } };
let lang = mem.get('lang') || (navigator.languages || []).map(l => l.slice(0, 2)).find(l => LANGS.includes(l)) || 'ar', worker, lock, now, view = 'home';
const t = (k, v = {}) => T[lang][k].replace(/\{(\w+)\}/g, (_, n) => v[n]), num = n => n.toLocaleString(lang === 'ar' ? 'ar-EG' : lang), span = s => s < 60 ? t('sec', { n: num(Math.max(1, Math.round(s))) }) : t('min', { n: num(Math.round(s / 60)) });
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;

function show(v) { view = v; for (const s of ['home', 'work', 'result']) $(s).hidden = s !== v; if (v !== 'result') { $('player').pause(); } scrollTo(0, 0); }
function warn(code) { $('note').hidden = !code; $('note').textContent = code ? t('e_' + code) : ''; $('note').dataset.code = code || ''; }
function words() {
  document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  for (const e of document.querySelectorAll('[data-t]')) e.textContent = t(e.dataset.t);
  $('lang').textContent = T[LANGS[(LANGS.indexOf(lang) + 1) % 3]].name; if (!$('note').hidden) warn($('note').dataset.code); buttons(); list();
}

// ---- temizlenen dosyalar (yalnız müziksiz hâlleri saklanır)
const store = async () => (await navigator.storage.getDirectory()).getDirectoryHandle('temiz', { create: true });
async function saved() {
  try {
    const d = await store(), infos = [], files = new Map(); for await (const [n, h] of d.entries()) files.set(n, h);
    for (const [n, h] of files) if (n.endsWith('.json')) { try { const i = JSON.parse(await (await h.getFile()).text()); if (files.has(`${i.id}.${i.ext}`)) { infos.push(i); continue; } } catch { /* yarım kalmış */ } await d.removeEntry(n); }
    if (!worker) for (const n of files.keys()) if (!n.endsWith('.json') && !infos.some(i => n === `${i.id}.${i.ext}`)) await d.removeEntry(n).catch(() => {});
    return infos.sort((a, b) => b.id - a.id);
  } catch { return []; }
}
async function list() {
  const l = await saved(); $('mine').hidden = !l.length;
  $('list').replaceChildren(...l.map(i => { const li = document.createElement('li'), b = document.createElement('button'), s = document.createElement('small'); b.textContent = i.title; b.dir = 'auto'; s.textContent = `${span(i.seconds)} · ${new Date(i.id).toLocaleDateString(lang)}`; b.append(s); b.onclick = () => open(i); li.append(b); return li; }));
}
async function open(info, blob) {
  const type = info.video ? 'video/mp4' : 'audio/mp4'; if (!blob) { try { blob = await (await (await store()).getFileHandle(`${info.id}.${info.ext}`)).getFile(); } catch { warn('other'); return list(); } }
  if (now) URL.revokeObjectURL(now.url);
  const file = new File([blob], `${info.title.replace(/[\\/:*?"<>|\n]/g, ' ').slice(0, 80) || 'safaa'} - صفاء.${info.ext}`, { type });
  now = { info, file, url: URL.createObjectURL(new Blob([blob], { type })) }; $('title').textContent = info.title; $('player').src = now.url; warn(); buttons(); show('result');
}
function buttons() { $('save').textContent = t('save'); $('remove').textContent = t('remove'); $('remove').dataset.sure = ''; $('savehint').textContent = now && canShare() ? t(now.info.video ? 'savehint' : 'savehint_a') : ''; }
const canShare = () => ios && !!navigator.canShare?.({ files: [now.file] });
$('save').onclick = async () => {
  if (canShare()) { try { await navigator.share({ files: [now.file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  const a = document.createElement('a'); a.href = now.url; a.download = now.file.name; document.body.append(a); a.click(); a.remove();
};
$('again').onclick = () => { warn(); list(); show('home'); };
$('remove').onclick = async () => {
  if (!$('remove').dataset.sure) { $('remove').dataset.sure = '1'; $('remove').textContent = t('sure'); return; }
  try { const d = await store(); await d.removeEntry(`${now.info.id}.json`); await d.removeEntry(`${now.info.id}.${now.info.ext}`); } catch { /* bellekteydi */ }
  $('player').removeAttribute('src'); $('player').load(); await list(); show('home');
};

// ---- iş
const awake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* izin yok */ } };
document.addEventListener('visibilitychange', () => { if (worker && !document.hidden) awake(); });
function end() { worker?.terminate(); worker = null; lock?.release?.().catch(() => {}); lock = null; mem.set('running', null); }
function progress({ stage, value, mb, left }) {
  const p = Math.round(100 * value); $('arc').style.strokeDasharray = `${p} 100`; $('percent').textContent = lang === 'ar' ? `${num(p)}٪` : lang === 'tr' ? `%${p}` : `${p}%`;
  $('stage').textContent = t(stage === 'models' && !mb ? 'prep' : stage, { mb: mb && num(mb) }); $('left').textContent = left ? t('left', { t: span(left) }) : '';
}
async function decode({ data, rate }) { // Safari 26 öncesi: ses çözücü yalnız sayfada var
  try { const b = await new OfflineAudioContext(2, 1, rate).decodeAudioData(data), l = b.getChannelData(0).slice(), r = b.numberOfChannels > 1 ? b.getChannelData(1).slice() : l.slice(); worker?.postMessage({ type: 'pcm', l, r }, [l.buffer, r.buffer]); }
  catch (e) { worker?.postMessage({ type: 'pcm', error: String(e) }); }
}
async function start(file, single = mem.get('single') === '1') {
  const level = document.querySelector('[name=level]:checked').value; warn(); progress({ stage: 'start', value: 0 }); show('work'); mem.set('running', level); navigator.storage?.persist?.().catch(() => {}); awake();
  worker = new Worker('worker.js', { type: 'module' });
  const fail = (code, detail) => { console.error(code, detail); end(); warn(code); list(); show('home'); };
  worker.onerror = e => fail('other', e.message);
  worker.onmessage = ({ data: m }) => { if (m.type === 'progress') progress(m); else if (m.type === 'decode') decode(m); else if (m.type === 'error' && m.code === 'threads' && !single) { end(); mem.set('single', '1'); start(file, true); } /* çok çekirdek açılmadı: tekle sürer */ else if (m.type === 'error') fail(m.code in { net: 1, format: 1, silent: 1, memory: 1, space: 1 } ? m.code : 'other', m.detail); else if (m.type === 'done') { end(); list(); open(m.info, m.blob); } };
  worker.postMessage({ type: 'start', file, level, id: Date.now(), single });
}
$('file').onchange = e => { const f = e.target.files[0]; if (f) start(f); e.target.value = ''; };
$('pick').onkeydown = e => { if (!$('file').disabled && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); $('file').click(); } };
$('stop').onclick = () => { end(); list(); show('home'); };
$('lang').onclick = () => { lang = LANGS[(LANGS.indexOf(lang) + 1) % 3]; mem.set('lang', lang); words(); };

const level = mem.get('level') || 'slow'; for (const r of document.querySelectorAll('[name=level]')) { r.checked = r.value === level; r.onchange = () => mem.set('level', r.value); }
// Android: Chrome'un kendi "uygulama olarak ekle" penceresi düğmeyle açılır
let offer; addEventListener('beforeinstallprompt', e => { e.preventDefault(); offer = e; $('add').hidden = false; }); addEventListener('appinstalled', () => { $('add').hidden = true; });
$('add').onclick = async () => { const o = offer; offer = null; $('add').hidden = true; await o?.prompt(); };
$('install').hidden = !ios || navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
words(); if (mem.get('running')) { mem.set('running', null); warn('crash'); }

// Hızlı çalışma (çok çekirdek) için sayfa servis işçisinin arkasında olmalı: ilk açılışta bir kez kendiliğinden yenilenir.
// İşçi kurulamazsa (zayıf internet, kapalı servis işçisi) en çok 10 sn beklenir, sonra tek çekirdekle çalışılır.
const ready = on => { $('file').disabled = !on; $('pick').classList.toggle('off', !on); $('pick').querySelector('span').textContent = t(on ? 'pick' : 'prep'); };
if ('serviceWorker' in navigator && isSecureContext) (async () => {
  const first = !self.crossOriginIsolated && !sessionStorage.getItem('yenilendi'); if (first) ready(false);
  try {
    const up = (async () => { await navigator.serviceWorker.register('sw.js'); return navigator.serviceWorker.ready; })(); up.then(r => r?.active?.postMessage('rest')).catch(() => {});
    const r = await Promise.race([up, new Promise(ok => setTimeout(ok, 10000))]);
    if (first && r) { sessionStorage.setItem('yenilendi', '1'); location.reload(); return; }
  } catch (e) { console.warn('sw', e); }
  if (first) ready(true);
})();

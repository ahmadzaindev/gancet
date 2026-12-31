'use strict';
const U = window.GancetUtils;
const $ = (id) => document.getElementById(id);
const canvas = $('preview');
const ctx = canvas.getContext('2d');

const state = {
  media: [], clips: [], overlays: [], selectedId: null,
  time: 0, playing: false, lastTick: 0, ratio: '9:16',
  music: null, demo: false, exporting: false, zoom: 42,
};
let uid = 1;
const history = { undo: [], redo: [] };
const svgIcon = (n) => '<svg class="ic" aria-hidden="true"><use href="#i-' + n + '"/></svg>';
function snapshot() { return JSON.stringify({ clips: state.clips, overlays: state.overlays, selectedId: state.selectedId }); }
function pushHistory() { history.undo.push(snapshot()); if (history.undo.length > 60) history.undo.shift(); history.redo = []; syncHistoryButtons(); }
function restore(s) { const d = JSON.parse(s); state.clips = d.clips; state.overlays = d.overlays; state.selectedId = d.selectedId; renderTimeline(); renderOverlays(); syncProps(); draw(); }
function undo() { if (!history.undo.length) return; history.redo.push(snapshot()); restore(history.undo.pop()); syncHistoryButtons(); }
function redo() { if (!history.redo.length) return; history.undo.push(snapshot()); restore(history.redo.pop()); syncHistoryButtons(); }
function syncHistoryButtons() { const u = $('btnUndo'), r = $('btnRedo'); if (u) u.disabled = !history.undo.length; if (r) r.disabled = !history.redo.length; }
const filters = {
  none: 'none', vivid: 'saturate(1.45) contrast(1.12)', warm: 'sepia(.35) saturate(1.3) hue-rotate(-8deg)',
  cool: 'saturate(1.1) hue-rotate(12deg) brightness(1.03)', bw: 'grayscale(1) contrast(1.1)',
  vintage: 'sepia(.55) contrast(.95) brightness(1.05)', dramatic: 'contrast(1.35) saturate(1.15) brightness(.92)',
};
const stickers = ['★', '♥', '🔥', '✨', '👍', '🎬'];
let stickerIndex = 0;

function total() { return state.demo && !state.clips.length ? 6 : U.totalDuration(state.clips); }
function selected() { return state.clips.find(c => c.id === state.selectedId) || null; }
function setStatus(msg) { const el = $('exportStatus'); el.hidden = !msg; el.textContent = msg || ''; }

function makeMedia(file) {
  const url = URL.createObjectURL(file);
  const type = file.type.startsWith('video') ? 'video' : file.type.startsWith('image') ? 'image' : 'audio';
  const item = { id: uid++, name: file.name, type, url, duration: type === 'image' ? 3 : 0, el: null };
  if (type === 'video') {
    item.el = document.createElement('video');
    item.el.src = url; item.el.preload = 'auto'; item.el.playsInline = true; item.el.crossOrigin = 'anonymous';
    item.el.addEventListener('loadedmetadata', () => { item.duration = item.el.duration || 0; renderBin(); });
  } else if (type === 'image') {
    item.el = new Image(); item.el.addEventListener('load', () => draw()); item.el.src = url;
  } else {
    item.el = document.createElement('audio'); item.el.src = url; item.el.preload = 'auto';
    item.el.addEventListener('loadedmetadata', () => { item.duration = item.el.duration || 0; renderBin(); });
  }
  state.media.push(item);
  return item;
}

function addFiles(files) {
  let added = 0;
  for (const file of files) {
    if (!/^(video|image|audio)\//.test(file.type)) continue;
    makeMedia(file); added++;
  }
  renderBin();
  if (added) setStatus(added + ' media masuk. Tekan tombol + pada media untuk memasukkannya ke timeline.');
}

function renderBin() {
  const bin = $('mediaBin');
  if (!state.media.length) { bin.innerHTML = '<p class="empty">Belum ada media. Impor video pertamamu, lalu tekan tombol + untuk masuk timeline.</p>'; return; }
  bin.innerHTML = '';
  for (const item of state.media) {
    const div = document.createElement('div'); div.className = 'media-item';
    div.title = item.name;
    const thumb = item.type === 'video' ? '<video src="' + item.url + '" muted preload="metadata"></video>'
      : item.type === 'image' ? '<img src="' + item.url + '" alt="">' : '<div class="thumb-audio">' + svgIcon('music') + '</div>';
    div.innerHTML = thumb + '<div><p></p><small>' + item.type + (item.duration ? ' • ' + U.formatTime(item.duration) : '') + '</small></div>';
    div.querySelector('p').textContent = item.name;
    const btn = document.createElement('button');
    btn.innerHTML = svgIcon(item.type === 'audio' ? 'music' : 'plus');
    btn.title = item.type === 'audio' ? 'Jadikan musik latar' : 'Tambah ke timeline';
    btn.setAttribute('aria-label', btn.title + ': ' + item.name);
    btn.onclick = () => item.type === 'audio' ? setMusic(item) : addClip(item);
    div.appendChild(btn); bin.appendChild(div);
  }
}

function addClip(item) {
  pushHistory(); state.demo = false;
  const duration = item.type === 'image' ? 3 : (item.duration || 5);
  const clip = {
    id: uid++, mediaId: item.id, name: item.name, type: item.type, url: item.url,
    duration, trimIn: 0, trimOut: duration, speed: 1, volume: 1, filter: 'none',
  };
  state.clips.push(clip); state.selectedId = clip.id;
  renderTimeline(); syncProps(); draw();
}

function setMusic(item) {
  if (state.music) state.music.el.pause();
  state.music = { name: item.name, url: item.url, el: item.el };
  $('musicName').textContent = item.name;
  $('audioLane').innerHTML = svgIcon('music') + '<span></span>'; $('audioLane').querySelector('span').textContent = 'Musik latar: ' + item.name;
  setStatus('Musik latar dipasang: ' + item.name);
}

function renderRuler() {
  const box = $('rulerLabels'); if (!box) return; box.innerHTML = '';
  const dur = Math.max(total(), 1);
  const width = Math.max(120, $('ruler').clientWidth || 600);
  const base = dur <= 12 ? 1 : dur <= 60 ? 5 : dur <= 300 ? 30 : 60;
  const needed = dur * 76 / width;
  const step = [base, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1200, 3600].sort((a,b)=>a-b).find(v => v >= base && v >= needed) || Math.ceil(needed);
  let lastEnd = -Infinity;
  for (let t = 0; t <= dur; t += step) {
    const s = document.createElement('span');
    const left = U.clamp(t / dur * width + 8, 8, Math.max(8, width - 54));
    if (left < lastEnd + 8) continue;
    s.style.left = left + 'px'; s.style.transform = 'none';
    s.textContent = U.formatTime(t);
    box.appendChild(s);
    lastEnd = left + 46;
  }
}
window.addEventListener('resize', renderRuler);
function renderTimeline() {
  renderRuler(); renderTextLane();
  $('btnDeleteClip').disabled = !selected();
  const tl = $('timeline');
  $('timelineInfo').textContent = state.clips.length + ' klip • ' + U.formatTime(total());
  if (!state.clips.length) { tl.innerHTML = '<p class="empty">Timeline kosong — tambahkan media dari panel kiri.</p>'; return; }
  tl.innerHTML = '';
  const pxPerSec = state.zoom;
  for (const clip of state.clips) {
    const btn = document.createElement('button');
    btn.className = 'clip' + (clip.id === state.selectedId ? ' selected' : '');
    btn.style.width = Math.max(86, U.clipDuration(clip) * pxPerSec) + 'px';
    btn.innerHTML = (clip.type === 'video' ? '<video src="' + clip.url + '" muted preload="metadata"></video>' : '<img src="' + clip.url + '" alt="">')
      + '<em>' + U.formatTime(U.clipDuration(clip)) + '</em><span></span>';
    btn.querySelector('span').textContent = clip.name;
    btn.onclick = () => { state.selectedId = clip.id; renderTimeline(); syncProps(); };
    tl.appendChild(btn);
  }
  updateTransport();
}

function syncProps() {
  const clip = selected();
  $('noSelection').hidden = !!clip; $('clipProps').hidden = !clip;
  if (!clip) return;
  $('clipName').textContent = clip.name;
  $('trimIn').max = clip.duration; $('trimIn').value = clip.trimIn;
  $('trimOut').max = clip.duration; $('trimOut').value = clip.trimOut;
  $('trimInVal').textContent = U.formatTime(clip.trimIn);
  $('trimOutVal').textContent = U.formatTime(clip.trimOut);
  $('speed').value = String(clip.speed); document.querySelectorAll('[data-filter]').forEach(b => b.classList.toggle('active', b.dataset.filter === clip.filter));
  $('clipVolume').value = Math.round(clip.volume * 100); $('clipVolumeVal').textContent = Math.round(clip.volume * 100) + '%';
  $('imageDuration').value = clip.duration;
  $('imageDuration').disabled = clip.type !== 'image';
}

function drawCover(source, sw, sh) {
  if (!sw || !sh) return;
  const scale = Math.max(canvas.width / sw, canvas.height / sh);
  const w = sw * scale, h = sh * scale;
  ctx.drawImage(source, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
}

function drawDemo(t) {
  const g = ctx.createLinearGradient(0, 0, 0, canvas.height);
  g.addColorStop(0, '#123a6d'); g.addColorStop(.55, '#7a2d63'); g.addColorStop(1, '#ff8c42');
  ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(canvas.width * .72, canvas.height * .30 + Math.sin(t) * 8, canvas.width * .11, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0b2239';
  ctx.beginPath(); ctx.moveTo(0, canvas.height * .78);
  for (let x = 0; x <= canvas.width; x += 40) ctx.lineTo(x, canvas.height * .78 - Math.abs(Math.sin(x * .01 + t * .4)) * canvas.height * .12);
  ctx.lineTo(canvas.width, canvas.height); ctx.lineTo(0, canvas.height); ctx.fill();
  ctx.setTransform(1,0,0,1,0,0); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.font = '900 ' + Math.round(canvas.width * .11) + 'px system-ui';
  ctx.fillText('GANCET', canvas.width / 2, canvas.height * .52);
  ctx.font = '600 ' + Math.round(canvas.width * .045) + 'px system-ui';
  ctx.fillText('Edit video • ekspor tanpa watermark', canvas.width / 2, canvas.height * .59);
}

function draw() {
  ctx.save(); ctx.filter = 'none'; ctx.fillStyle = '#000'; ctx.fillRect(0, 0, canvas.width, canvas.height); ctx.restore();
  if (!state.clips.length) {
    if (state.demo) drawDemo(state.time);
    else {
      const g = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
      g.addColorStop(0, '#16283f'); g.addColorStop(1, '#0d3b2e');
      ctx.fillStyle = g; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.setTransform(1,0,0,1,0,0); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
      ctx.font = '900 ' + Math.round(canvas.width * .1) + 'px system-ui';
      ctx.fillText('GANCET', canvas.width / 2, canvas.height * .47);
      ctx.font = '500 ' + Math.round(canvas.width * .04) + 'px system-ui'; ctx.fillStyle = '#c9d6e8';
      ctx.fillText('Impor media untuk mulai mengedit', canvas.width / 2, canvas.height * .53);
    }
  } else {
    const loc = U.locate(state.clips, Math.min(state.time, Math.max(0, total() - 0.001)));
    if (loc) {
      const item = state.media.find(m => m.id === loc.clip.mediaId);
      ctx.save(); ctx.filter = filters[loc.clip.filter] || 'none';
      if (item && item.type === 'video' && item.el.readyState >= 2) drawCover(item.el, item.el.videoWidth, item.el.videoHeight);
      else if (item && item.type === 'image' && item.el.complete) drawCover(item.el, item.el.naturalWidth, item.el.naturalHeight);
      ctx.restore();
    }
  }
  for (const ov of state.overlays) {
    if (state.time < ov.start || state.time > ov.start + ov.duration) continue;
    ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 ' + ov.size + 'px system-ui';
    ctx.lineWidth = Math.max(4, ov.size / 10); ctx.strokeStyle = 'rgba(0,0,0,.75)';
    const y = canvas.height * ov.y / 100;
    ctx.strokeText(ov.text, canvas.width / 2, y);
    ctx.fillStyle = ov.color; ctx.fillText(ov.text, canvas.width / 2, y);
    ctx.restore();
  }
  updateTransport();
}

function updateTransport() {
  const dur = total();
  $('timeLabel').textContent = U.formatTime(state.time) + ' / ' + U.formatTime(dur);
  $('seek').value = dur ? Math.round(state.time / dur * 1000) : 0;
  $('playhead').style.left = (dur ? state.time / dur * 100 : 0) + '%';
  $('btnPlay').innerHTML = svgIcon(state.playing ? 'pause' : 'play');
}

function syncMediaPlayback() {
  const loc = state.clips.length ? U.locate(state.clips, Math.min(state.time, Math.max(0, total() - 0.001))) : null;
  for (const item of state.media) {
    if (item.type !== 'video') continue;
    const active = loc && item.id === loc.clip.mediaId;
    if (active) {
      const target = loc.clip.trimIn + loc.offset * loc.clip.speed;
      if (Math.abs(item.el.currentTime - target) > 0.35) item.el.currentTime = target;
      item.el.playbackRate = loc.clip.speed;
      item.el.volume = U.clamp(loc.clip.volume * ($('masterVolume').value / 100), 0, 1);
      item.el.muted = false;
      if (state.playing && item.el.paused) item.el.play().catch(() => {});
      if (!state.playing && !item.el.paused) item.el.pause();
    } else if (!item.el.paused) item.el.pause();
  }
  if (state.music) {
    state.music.el.volume = U.clamp($('musicVolume').value / 100 * ($('masterVolume').value / 100), 0, 1);
    if (state.playing) {
      if (Math.abs(state.music.el.currentTime - state.time) > 0.5) state.music.el.currentTime = state.time % (state.music.el.duration || state.time || 1);
      if (state.music.el.paused) state.music.el.play().catch(() => {});
    } else if (!state.music.el.paused) state.music.el.pause();
  }
}

function tick(ts) {
  if (!state.playing) return;
  const dt = Math.min(0.1, (ts - state.lastTick) / 1000 || 0);
  state.lastTick = ts; state.time += dt;
  if (state.time >= total()) {
    state.time = total(); state.playing = false;
    if (state.exporting) finishExport();
  }
  syncMediaPlayback(); draw();
  if (state.playing) requestAnimationFrame(tick);
}
function play() {
  if (!total()) { setStatus('Tambahkan media dulu, atau tekan Contoh.'); return; }
  if (state.time >= total() - 0.01) state.time = 0;
  const alreadyPlaying = state.playing;
  state.playing = true;
  if (!alreadyPlaying) state.lastTick = performance.now();
  syncMediaPlayback();
  if (!alreadyPlaying) requestAnimationFrame(tick);
  updateTransport();
}
function pause() { state.playing = false; syncMediaPlayback(); draw(); }

function splitAtPlayhead() {
  const loc = state.clips.length ? U.locate(state.clips, state.time) : null;
  if (!loc || loc.offset < 0.15 || loc.offset > loc.duration - 0.15) { setStatus('Geser playhead ke tengah klip dulu untuk membelah.'); return; }
  pushHistory();
  const clip = loc.clip;
  const cutSource = clip.trimIn + loc.offset * clip.speed;
  const right = { ...clip, id: uid++, trimIn: cutSource };
  clip.trimOut = cutSource;
  state.clips.splice(loc.index + 1, 0, right); state.selectedId = right.id;
  renderTimeline(); syncProps(); draw(); setStatus('Klip dibelah di ' + U.formatTime(state.time) + '.');
}

function renderTextLane() {
  const lane = $('textLane'); if (!lane) return; lane.innerHTML = '';
  if (!state.overlays.length) { lane.innerHTML = '<span class="lane-empty">Jalur teks kosong</span>'; return; }
  const dur = Math.max(total(), 1);
  for (const ov of state.overlays) {
    const b = document.createElement('div'); b.className = 'text-block';
    b.style.left = (ov.start / dur * 100) + '%';
    b.style.width = Math.max(4, ov.duration / dur * 100) + '%';
    b.textContent = ov.text; b.title = ov.text + ' • ' + U.formatTime(ov.start);
    lane.appendChild(b);
  }
}
function renderOverlays() {
  renderTextLane();
  const list = $('overlayList'); list.innerHTML = '';
  state.overlays.forEach((ov, i) => {
    const div = document.createElement('div'); div.className = 'overlay-item';
    div.innerHTML = '<span></span><button title="Hapus">✕</button>';
    div.querySelector('span').textContent = ov.text + ' • ' + U.formatTime(ov.start);
    div.querySelector('button').setAttribute('aria-label', 'Hapus ' + ov.text);
    div.querySelector('button').onclick = () => { pushHistory(); state.overlays.splice(i, 1); renderOverlays(); draw(); };
    list.appendChild(div);
  });
}
function addOverlay(text, size) {
  if (!text.trim()) { setStatus('Tulis teksnya dulu ya.'); return; }
  pushHistory();
  state.overlays.push({
    text: text.trim(), color: $('textColor').value, size: size || Number($('textSize').value),
    y: Number($('textY').value), start: state.time, duration: Math.max(2, Math.min(6, total() - state.time || 3)),
  });
  renderOverlays(); draw();
}

/* Ekspor: rekam canvas + audio secara realtime, tanpa watermark apa pun. */
let recorder = null, chunks = [], audioCtx = null, audioDest = null;
const connectedSources = new WeakSet();
function ensureAudioGraph() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    audioDest = audioCtx.createMediaStreamDestination();
  }
  const connect = (el) => {
    if (!el || connectedSources.has(el)) return;
    try { audioCtx.createMediaElementSource(el).connect(audioDest); connectedSources.add(el); } catch (e) { /* elemen sudah terhubung */ }
  };
  state.media.filter(m => m.type === 'video').forEach(m => connect(m.el));
  if (state.music) connect(state.music.el);
  return audioDest.stream;
}
async function exportVideo() {
  if (state.exporting) return;
  if (!total()) { setStatus('Belum ada yang bisa diekspor. Tambahkan media atau tekan Contoh.'); return; }
  if (!window.MediaRecorder || !canvas.captureStream) { setStatus('Browser ini belum mendukung ekspor. Coba Chrome/Edge terbaru.'); return; }
  pause(); state.time = 0; draw();
  const stream = canvas.captureStream(30);
  try { ensureAudioGraph().getAudioTracks().forEach(t => stream.addTrack(t)); } catch (e) { /* ekspor video saja */ }
  const mime = ['video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm']
    .find(m => MediaRecorder.isTypeSupported(m)) || '';
  chunks = [];
  recorder = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 8_000_000 } : undefined);
  recorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  recorder.onstop = saveExport;
  state.exporting = true;
  $('btnExport').disabled = true;
  setStatus('Mengekspor tanpa watermark… jangan tutup halaman ini (' + U.formatTime(total()) + ').');
  recorder.start(250);
  play();
}
function finishExport() { if (recorder && recorder.state !== 'inactive') recorder.stop(); }
function saveExport() {
  state.exporting = false; $('btnExport').disabled = false;
  const type = recorder.mimeType || 'video/webm';
  const ext = type.includes('mp4') ? 'mp4' : 'webm';
  const blob = new Blob(chunks, { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'gancet-tanpa-watermark.' + ext; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  setStatus('Selesai! Video terunduh tanpa watermark (' + (blob.size / 1048576).toFixed(1) + ' MB, .' + ext + ').');
}

/* Kejadian UI */
$('fileInput').addEventListener('change', (e) => { addFiles(e.target.files); e.target.value = ''; });
const dz = $('dropZone');
dz.addEventListener('click', () => $('fileInput').click());
dz.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.code === 'Space') { e.preventDefault(); e.stopPropagation(); $('fileInput').click(); }
});
['dragover', 'dragenter'].forEach(ev => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('over'); }));
['dragleave', 'drop'].forEach(ev => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('over'); }));
dz.addEventListener('drop', (e) => addFiles(e.dataTransfer.files));
document.addEventListener('dragover', (e) => e.preventDefault());
document.addEventListener('drop', (e) => e.preventDefault());

$('btnDemo').onclick = () => { state.demo = true; state.time = 0; renderTimeline(); draw(); play(); };
$('btnPlay').onclick = () => state.playing ? pause() : play();
$('btnStart').onclick = () => { state.time = 0; syncMediaPlayback(); draw(); };
$('seek').addEventListener('input', (e) => { state.time = total() * e.target.value / 1000; syncMediaPlayback(); draw(); });
$('ruler').addEventListener('click', (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  state.time = total() * U.clamp((e.clientX - r.left) / r.width, 0, 1);
  syncMediaPlayback(); draw();
});
document.querySelectorAll('[data-ratio]').forEach(btn => btn.onclick = () => {
  document.querySelectorAll('[data-ratio]').forEach(b => b.classList.remove('active'));
  btn.classList.add('active'); state.ratio = btn.dataset.ratio;
  const sizes = { '9:16': [720, 1280], '16:9': [1280, 720], '1:1': [960, 960], '4:5': [864, 1080] };
  [canvas.width, canvas.height] = sizes[state.ratio];
  canvas.classList.toggle('wide', state.ratio === '16:9');
  draw();
});
document.querySelectorAll('[data-tool]').forEach(btn => btn.onclick = () => {
  const tool = btn.dataset.tool;
  document.querySelectorAll('[data-tool]').forEach(b => { b.classList.toggle('active', b === btn); b.setAttribute('aria-pressed', String(b === btn)); });
  const reveal = (el) => { if (el) el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' }); };
  if (tool === 'media') { $('fileInput').click(); }
  else if (tool === 'text') { $('textInput').focus(); }
  else if (tool === 'sticker') addOverlay(stickers[stickerIndex++ % stickers.length], 92);
  else if (tool === 'filter') {
    if (selected()) { reveal(document.querySelector('.filter-field')); document.querySelector('[data-filter]').focus({ preventScroll: true }); setStatus('Pilih thumbnail filter di panel Properti klip.'); }
    else setStatus('Pilih klip di timeline dulu untuk memakai filter.');
  }
  else if (tool === 'music') { $('fileInput').click(); setStatus('Pilih file musik, lalu tekan tombol musik pada medianya.'); }
  else if (tool === 'split') splitAtPlayhead();
  else if (tool === 'ratio') { reveal(document.querySelector('.stage-head')); setStatus('Pilih rasio di atas pratinjau: 9:16, 16:9, 1:1, atau 4:5.'); }
});

$('trimIn').addEventListener('input', (e) => { const c = selected(); if (!c) return; c.trimIn = Math.min(Number(e.target.value), c.trimOut - 0.1); syncProps(); renderTimeline(); draw(); });
$('trimOut').addEventListener('input', (e) => { const c = selected(); if (!c) return; c.trimOut = Math.max(Number(e.target.value), c.trimIn + 0.1); syncProps(); renderTimeline(); draw(); });
$('speed').addEventListener('change', (e) => { const c = selected(); if (c) { pushHistory(); c.speed = Number(e.target.value); renderTimeline(); } });
document.querySelectorAll('[data-filter]').forEach(btn => btn.onclick = () => { const c = selected(); if (!c) { setStatus('Pilih klip dulu untuk memakai filter.'); return; } pushHistory(); c.filter = btn.dataset.filter; syncProps(); draw(); });
$('clipVolume').addEventListener('input', (e) => { $('clipVolumeVal').textContent = e.target.value + '%'; const c = selected(); if (c) { c.volume = e.target.value / 100; syncMediaPlayback(); } });
$('imageDuration').addEventListener('change', (e) => {
  const c = selected(); if (!c || c.type !== 'image') return;
  c.duration = U.clamp(Number(e.target.value) || 3, 1, 30); c.trimIn = 0; c.trimOut = c.duration;
  syncProps(); renderTimeline();
});
$('btnSplit').onclick = splitAtPlayhead;
$('btnDuplicate').onclick = () => {
  const c = selected(); if (!c) return; pushHistory();
  const copy = { ...c, id: uid++ };
  state.clips.splice(state.clips.indexOf(c) + 1, 0, copy); state.selectedId = copy.id;
  renderTimeline(); syncProps();
};
$('btnDelete').onclick = () => {
  const c = selected(); if (!c) return; pushHistory();
  state.clips = state.clips.filter(x => x.id !== c.id);
  state.selectedId = state.clips[0] ? state.clips[0].id : null;
  renderTimeline(); syncProps(); draw();
};
const move = (dir) => {
  const c = selected(); if (!c) return; pushHistory();
  const i = state.clips.indexOf(c), j = i + dir;
  if (j < 0 || j >= state.clips.length) return;
  [state.clips[i], state.clips[j]] = [state.clips[j], state.clips[i]];
  renderTimeline();
};
$('btnLeft').onclick = () => move(-1);
$('btnRight').onclick = () => move(1);
$('btnAddText').onclick = () => { addOverlay($('textInput').value); $('textInput').value = ''; };
$('btnAddSticker').onclick = () => addOverlay(stickers[stickerIndex++ % stickers.length], 92);
$('btnExport').onclick = exportVideo;
document.addEventListener('keydown', (e) => {
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  if (e.code === 'Space') { e.preventDefault(); state.playing ? pause() : play(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
  if (e.key === 'Delete' || e.key === 'Backspace') $('btnDelete').click();
});
$('year').textContent = new Date().getFullYear();
renderBin(); renderTimeline(); draw();

/* Nilai slider, zoom, undo/redo, hapus klip */
const syncSliderVals = () => {
  $('textSizeVal').textContent = $('textSize').value + ' px';
  $('textYVal').textContent = $('textY').value + '%';
  $('musicVolumeVal').textContent = $('musicVolume').value + '%';
};
['textSize','textY','musicVolume'].forEach(id => $(id).addEventListener('input', syncSliderVals));
syncSliderVals();
$('timelineZoom').addEventListener('input', (e) => { state.zoom = Number(e.target.value); $('zoomVal').textContent = state.zoom + ' px/dtk'; renderTimeline(); });
$('btnUndo').onclick = undo;
$('btnRedo').onclick = redo;
$('btnDeleteClip').onclick = () => $('btnDelete').click();
syncHistoryButtons();

document.querySelectorAll('[data-tool]').forEach(b => b.setAttribute('aria-pressed', String(b.classList.contains('active'))));

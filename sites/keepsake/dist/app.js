'use strict';
const scenes = window.SCENES || [];
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const icon = name => `<i data-lucide="${name}"></i>`;
const refreshIcons = () => window.lucide?.createIcons();
const formatTime = n => `${Math.floor((n || 0) / 60)}:${String(Math.floor((n || 0) % 60)).padStart(2, '0')}`;
const policyLabels = { unbounded: 'Unbounded', fifo: 'FIFO', keepsake: 'KEEPSAKE' };
const hostLabel = host => host === 'memcam' ? 'MemCam' : 'WorldMem';

class Comparison {
  constructor(root) { this.root = root; this.generation = 0; }
  setScene(scene) {
    this.pause(); this.videos?.forEach(v => { v.removeAttribute('src'); v.load(); });
    this.generation++; this.scene = scene; this.playing = false;
    this.root.innerHTML = `<div class="player-grid">${Object.keys(policyLabels).map(policy => `<figure class="player-frame ${policy === 'keepsake' ? 'ours' : ''}"><figcaption><strong>${policyLabels[policy]}</strong><small>${policy === 'unbounded' ? 'Full history' : '32-frame budget'}</small></figcaption><div class="video-wrap"><video muted playsinline preload="metadata" poster="${scene.posters[policy]}" src="${scene.videos[policy]}" aria-label="${scene.title}, ${policyLabels[policy]}"></video></div></figure>`).join('')}</div><div class="player-controls"><button class="icon-button play" title="Play comparison" aria-label="Play comparison">${icon('play')}</button><button class="icon-button restart" title="Restart comparison" aria-label="Restart comparison">${icon('rotate-ccw')}</button><input type="range" min="0" max="${scene.duration}" step="0.05" value="0" aria-label="Comparison playback position"><output>0:00 / ${formatTime(scene.duration)}</output><select aria-label="Playback speed"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option><option value="4">4×</option></select></div><div class="player-status" role="status" aria-live="polite"></div>`;
    this.videos = $$('video', this.root); this.master = this.videos[0]; this.slider = $('input', this.root); this.output = $('output', this.root); this.playButton = $('.play', this.root);
    this.playButton.onclick = () => this.playing ? this.pause() : this.play();
    $('.restart', this.root).onclick = () => this.seek(0);
    this.slider.oninput = () => this.seek(Number(this.slider.value));
    $('select', this.root).onchange = e => this.videos.forEach(v => { v.playbackRate = Number(e.target.value); });
    this.master.addEventListener('timeupdate', () => {
      this.slider.value = this.master.currentTime;
      this.output.textContent = `${formatTime(this.master.currentTime)} / ${formatTime(this.scene.duration)}`;
      if (this.playing) this.videos.slice(1).forEach(v => { if (!v.seeking && Math.abs(v.currentTime - this.master.currentTime) > .2) v.currentTime = this.master.currentTime; });
    });
    this.master.addEventListener('ended', () => { this.pause(); this.seek(0); });
    this.videos.forEach(v => v.addEventListener('error', () => {
      this.pause();
      if (!v.parentElement.querySelector('.video-error')) { const message = document.createElement('div'); message.className = 'video-error'; message.textContent = 'Video unavailable. Please reload this comparison.'; v.parentElement.append(message); }
      $('.player-status', this.root).textContent = 'One or more videos could not be loaded.';
    }));
    refreshIcons();
  }
  async play() {
    if (!this.master || this.playing) return;
    const generation = this.generation;
    this.playing = true; this.playButton.innerHTML = icon('pause'); this.playButton.setAttribute('aria-label', 'Pause comparison'); this.playButton.title = 'Pause comparison'; refreshIcons();
    try {
      await Promise.all(this.videos.map(v => v.play()));
      if (generation !== this.generation) return;
      this.videos.slice(1).forEach(v => { v.currentTime = this.master.currentTime; });
    } catch (error) {
      if (generation !== this.generation) return;
      this.pause();
      if (error.name !== 'AbortError') $('.player-status', this.root).textContent = 'Playback did not start. Press play to retry.';
    }
  }
  pause() {
    this.playing = false; this.videos?.forEach(v => v.pause());
    if (this.playButton) { this.playButton.innerHTML = icon('play'); this.playButton.setAttribute('aria-label','Play comparison'); this.playButton.title = 'Play comparison'; refreshIcons(); }
  }
  seek(time) { this.videos?.forEach(v => { if (v.readyState >= 1) v.currentTime = Math.min(time, v.duration || time); }); }
}

const mainPlayer = new Comparison($('#main-comparison'));
const modalPlayer = new Comparison($('#modal-comparison'));
let activeHost = 'memcam';
function chooseScene(id) {
  const scene = scenes.find(s => s.id === id); if (!scene) return;
  mainPlayer.setScene(scene); $('#scene-select').value = id;
}
function chooseHost(host) {
  activeHost = host;
  $$('#host-tabs button').forEach(b => { b.classList.toggle('active', b.dataset.host === host); b.setAttribute('aria-pressed', b.dataset.host === host); });
  const options = scenes.filter(s => s.host === host);
  $('#scene-select').innerHTML = options.map(s => `<option value="${s.id}">${s.title}</option>`).join('');
  chooseScene(host === 'memcam' ? 'memcam-12' : 'worldmem-00');
}
$$('#host-tabs button').forEach(b => b.onclick = () => chooseHost(b.dataset.host));
$('#scene-select').onchange = e => chooseScene(e.target.value);
function adjacentScene(delta) { const options = scenes.filter(s => s.host === activeHost); chooseScene(options[(options.findIndex(s => s.id === mainPlayer.scene.id) + delta + options.length) % options.length].id); }
$('#prev-scene').onclick = () => adjacentScene(-1); $('#next-scene').onclick = () => adjacentScene(1);
if (scenes.length) chooseHost('memcam');

let galleryFilter = 'all', galleryLimit = 12;
const featured = ['memcam-12','memcam-01','memcam-00','worldmem-00','worldmem-05','worldmem-07','memcam-08','memcam-13','memcam-02','worldmem-08','worldmem-10','worldmem-14'];
const orderedScenes = [...featured.map(id => scenes.find(s => s.id === id)).filter(Boolean), ...scenes.filter(s => !featured.includes(s.id))];
function renderGallery() {
  const query = $('#scene-search').value.trim().toLowerCase();
  const list = orderedScenes.filter(s => (galleryFilter === 'all' || s.host === galleryFilter) && `${s.title} ${s.sourceId} ${s.host}`.toLowerCase().includes(query));
  $('#gallery').innerHTML = list.slice(0, galleryLimit).map(s => `<button class="scene-card" data-scene="${s.id}" aria-label="Compare all three policies on ${hostLabel(s.host)}, ${s.title}"><div class="thumb"><img src="${s.posters.keepsake}" alt="${hostLabel(s.host)} generated view, ${s.title}" loading="lazy" width="640" height="352"><span class="host-label">${hostLabel(s.host)}</span><span class="thumb-play">${icon('play')}</span></div><span class="card-title">${s.title}</span><span class="card-meta"><span>3 policy comparisons</span><span>${formatTime(s.duration)} source</span></span></button>`).join('');
  $('#archive-count').textContent = `${list.length} trajectories / ${list.length * 3} videos`;
  $('#load-more').hidden = list.length <= galleryLimit; $('#load-more').innerHTML = `${icon('grid-2x2-plus')}Show all ${list.length} trajectories`;
  $('#empty-gallery').hidden = list.length !== 0;
  $$('.scene-card').forEach(b => b.onclick = () => openScene(b.dataset.scene)); refreshIcons();
}
$$('#gallery-tabs button').forEach(b => b.onclick = () => {
  galleryFilter = b.dataset.filter; galleryLimit = 12;
  $$('#gallery-tabs button').forEach(x => { x.classList.toggle('active',x === b); x.setAttribute('aria-pressed',x === b); }); renderGallery();
});
$('#scene-search').oninput = () => { galleryLimit = 30; renderGallery(); }; $('#load-more').onclick = () => { galleryLimit = 30; renderGallery(); };
const dialog = $('#scene-dialog');
function openScene(id) {
  const scene = scenes.find(s => s.id === id); if (!scene) return;
  mainPlayer.pause();
  $('#dialog-title').textContent = scene.title; $('#dialog-host').textContent = hostLabel(scene.host);
  modalPlayer.setScene(scene); dialog.showModal(); document.body.style.overflow = 'hidden';
}
$('#close-dialog').onclick = () => dialog.close();
dialog.addEventListener('click', e => { const r = dialog.getBoundingClientRect(); if (e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)) dialog.close(); });
dialog.addEventListener('close', () => { modalPlayer.pause(); document.body.style.overflow = ''; });
renderGallery();

const metrics = {
  combined50: [ ['Unbounded',50,344.3818099555,.5849309843], ['FIFO',50,420.965739,.6219698734], ['MCE',50,326.40439655,.5873402366], ['K-center',50,331.76102076,.5855613496], ['Surprise Forcing retention',50,439.26099203192643,.5916102040129955], ['KEEPSAKE',50,302.16847465,.5736213892] ],
  new35: [ ['Unbounded',35,402.58202654,.582063565], ['FIFO',35,495.56439396,.6218830577], ['MCE',35,384.63676569,.5825478494], ['K-center',35,407.28620004,.5827329838], ['Surprise Forcing',35,536.5919215614927,.5893636985181644], ['KEEPSAKE',35,370.53765645,.5687731182] ]
};
const worldmemMetrics = [
  ['Unbounded',50,2643.911294,.641694],
  ['FIFO',50,3091.083280,.685209],
  ['MCE',50,1113.754660,.576432],
  ['K-center',50,611.299277,.536992],
  ['Surprise Forcing*',50,699.0,.5426],
  ['KEEPSAKE',50,496.871597,.531531]
];
function metricRows(rows) {
  return rows.map(([policy, count, ...values]) => `<tr class="${policy === 'KEEPSAKE' ? 'highlight' : ''}"><th scope="row">${policy}</th><td>${count ?? '<span title="Video count not supplied" aria-label="Video count not supplied">&mdash;</span>'}</td>${values.map((value, i) => `<td>${value === null ? '&mdash;' : value.toFixed(i === 1 ? 4 : 1)}</td>`).join('')}</tr>`).join('');
}
function renderMetrics(cohort) {
  $('#metric-rows').innerHTML = metricRows(metrics[cohort]);
  $$('#cohort-tabs button').forEach(b => { b.classList.toggle('active',b.dataset.cohort === cohort); b.setAttribute('aria-pressed',b.dataset.cohort === cohort); });
}
$$('#cohort-tabs button').forEach(b => b.onclick = () => renderMetrics(b.dataset.cohort)); renderMetrics('combined50');
$('#worldmem-metric-rows').innerHTML = metricRows(worldmemMetrics);

new IntersectionObserver(entries => entries.forEach(e => { if (!e.isIntersecting) mainPlayer.pause(); }), {threshold:0}).observe($('#main-comparison'));
document.addEventListener('visibilitychange', () => { if (document.hidden) { mainPlayer.pause(); modalPlayer.pause(); } });
$('#copy-citation')?.addEventListener('click', async e => { const button = e.currentTarget; const text = $('#bibtex').textContent; try { await navigator.clipboard.writeText(text); button.innerHTML = `${icon('check')}Copied`; } catch { button.innerHTML = `${icon('download')}Download citation`; window.location.href = 'assets/keepsake.bib'; } refreshIcons(); setTimeout(() => { button.innerHTML = `${icon('copy')}Copy BibTeX`; refreshIcons(); }, 2500); });
refreshIcons();

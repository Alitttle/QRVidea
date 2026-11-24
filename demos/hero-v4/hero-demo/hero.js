import { assets, openPreview } from './media.js';

const stage = document.querySelector('#stage');
const labels = new Map([...stage.querySelectorAll('[data-label]')].map(node => [node.dataset.label, node]));
const types = ['video', 'photo', 'audio', 'pdf'];
const names = { video: 'Video', photo: 'Fotos', audio: 'Audio', pdf: 'PDF', qr: 'Código QR' };
const controls = [...document.querySelectorAll('[data-media]')];
const status = document.querySelector('#status');
const mode = document.querySelector('#view-mode');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const phone = matchMedia('(max-width: 760px)');
let scene = null;
let focus = '';
let hover = '';
let loadToken = 0;
let intro = 0;
let introFrame = 0;
let inView = false;
let hasFailed = false;
let introTime = 0;
let previousTime = 0;

stage.querySelector('[data-poster]').src = assets.videoPoster;
stage.querySelector('[data-photo]').src = assets.photo;
stage.getSceneStats = () => scene?.getStats() ?? null;

function paintSelection() {
  for (const [id, label] of labels) {
    const active = id === focus || id === hover;
    label.classList.toggle('hot', active);
    stage.querySelector('.flat.' + id).classList.toggle('hot', active);
  }
  for (const button of controls) button.classList.toggle('hot', [focus, hover].includes(button.dataset.media));
  stage.dataset.focus = focus;
  stage.dataset.hover = hover;
}
function setFocus(id = '') {
  if (focus === 'audio') labels.get('audio').textContent = 'Audio';
  focus = id;
  if (focus === 'audio' && phone.matches) labels.get('audio').textContent = 'Escuchar audio';
  scene?.setFocus(id || null);
  paintSelection();
}
function setHover(id = '') {
  if (hover === (id || '')) return;
  hover = id || '';
  scene?.setHover(hover || null);
  paintSelection();
}
function preview(id, trigger) {
  setFocus(id);
  openPreview(id, trigger || labels.get(id));
}
function activate(id, event, trigger) {
  const isTouch = event.pointerType === 'touch' || (phone.matches && event.detail !== 0);
  if (isTouch && focus !== id) {
    setFocus(id);
    status.textContent = names[id] + ' seleccionado. Toca otra vez para abrir.';
  } else {
    preview(id, trigger);
  }
}
for (const [id, label] of labels) {
  label.addEventListener('click', event => activate(id, event, label));
  label.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') setHover(id); });
  label.addEventListener('pointerleave', () => setHover());
  const model = stage.querySelector('.flat.' + id);
  model.addEventListener('click', event => activate(id, event, label));
  if (id !== 'qr') {
    model.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') setHover(id); });
    model.addEventListener('pointerleave', () => setHover());
  }
}
for (const button of controls) button.addEventListener('click', () => preview(button.dataset.media, button));
const example = document.querySelector('#example-btn');
example.addEventListener('click', () => preview('qr', example));
document.addEventListener('close', () => requestAnimationFrame(() => {
  if (!document.querySelector('dialog[open]')) { setFocus(); setHover(); }
}), true);

let start = null;
let suppressClickUntil = 0;
stage.addEventListener('pointerdown', event => {
  if (event.pointerType === 'touch' && event.isPrimary) start = { x: event.clientX, y: event.clientY, id: event.pointerId };
}, { passive: true });
stage.addEventListener('pointercancel', () => { start = null; });
stage.addEventListener('pointerup', event => {
  if (!start || event.pointerId !== start.id) return;
  const dx = event.clientX - start.x, dy = event.clientY - start.y;
  start = null;
  if (Math.abs(dx) < 34 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
  const index = types.indexOf(focus);
  const next = index < 0 ? (dx < 0 ? 0 : types.length - 1) : (index + (dx < 0 ? 1 : -1) + types.length) % types.length;
  setFocus(types[next]);
  status.textContent = names[types[next]] + ' seleccionado.';
  suppressClickUntil = performance.now() + 400;
}, { passive: true });
stage.addEventListener('click', event => {
  if (performance.now() < suppressClickUntil) event.stopImmediatePropagation();
}, true);

function updateProgress() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
  const travel = Math.min(maxScroll, phone.matches ? stage.clientHeight : innerHeight * .55);
  const scroll = Math.min(1, Math.max(0, scrollY / Math.max(travel, 1)));
  scene?.setProgress(reduced.matches ? 1 : intro + (1 - intro) * scroll);
}
function updateIntro(time) {
  introFrame = 0;
  if (!scene || !inView || document.hidden || reduced.matches) { previousTime = 0; return; }
  if (previousTime) introTime += Math.min(80, time - previousTime);
  previousTime = time;
  const t = Math.min(1, introTime / 2450);
  intro = .43 * t * t * (3 - 2 * t);
  updateProgress();
  if (t < 1) introFrame = requestAnimationFrame(updateIntro);
}
function resumeIntro() {
  cancelAnimationFrame(introFrame);
  previousTime = 0;
  updateProgress();
  if (scene && inView && !document.hidden && !reduced.matches && introTime < 2450) introFrame = requestAnimationFrame(updateIntro);
}
new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; resumeIntro(); }).observe(stage);
document.addEventListener('visibilitychange', resumeIntro);
reduced.addEventListener('change', resumeIntro);
addEventListener('scroll', updateProgress, { passive: true });
addEventListener('resize', updateProgress);

function positionLabels(positions) {
  const maxLabelY = stage.clientHeight - 27;
  for (const [id, { x, y, w, h }] of Object.entries(positions)) {
    const style = labels.get(id).style;
    style.setProperty('--x', x.toFixed(1) + 'px');
    style.setProperty('--y', (id === 'qr' ? y : Math.min(maxLabelY, y + h / 2 + 3)).toFixed(1) + 'px');
    if (id === 'qr') {
      style.setProperty('--w', (w * .76).toFixed(1) + 'px');
      style.setProperty('--h', (h * .76).toFixed(1) + 'px');
    }
  }
  // The module calls this after renderer.render(). Keep the interactive 2D
  // artwork on screen while a cold device is still compiling its shaders.
  if (stage.dataset.painted !== 'yes') {
    stage.dataset.painted = 'yes';
    performance.mark('hero-first-webgl-frame');
  }
}
function showFlat(reason = 'manual') {
  loadToken++;
  cancelAnimationFrame(introFrame);
  scene?.dispose();
  scene = null;
  stage.dataset.renderer = '2d';
  delete stage.dataset.painted;
  stage.dataset.modeReason = reason;
  for (const label of labels.values()) label.removeAttribute('style');
  if (reason === 'unavailable') hasFailed = true;
  if (reason === 'unavailable' || reason === 'low-fps') status.textContent = 'Vista 2D activa. Puedes abrir todos los contenidos.';
  mode.hidden = hasFailed;
  mode.textContent = 'Vista 3D';
}
async function showThree(manual = false) {
  const token = ++loadToken;
  mode.disabled = true;
  try {
    const qrImage = stage.querySelector('.flat.qr img');
    const [{ createScene }] = await Promise.all([import('./scene.js'), qrImage.decode()]);
    if (token !== loadToken) return;
    scene = createScene({ host: stage, qrImage, assets,
      onActivate: (id, event) => activate(id, event, labels.get(id)), onHover: setHover,
      onPositions: positionLabels, onFallback: () => showFlat('unavailable'),
      onSlow: manual ? undefined : () => showFlat('low-fps') });
    if (!scene) return;
    stage.dataset.renderer = 'webgl';
    stage.dataset.modeReason = manual ? 'requested' : 'default';
    mode.hidden = false;
    mode.textContent = 'Vista 2D';
    scene.setFocus(focus || null);
    resumeIntro();
  } catch { showFlat('unavailable'); }
  finally { mode.disabled = false; }
}
mode.addEventListener('click', () => { if (scene) showFlat(); else showThree(true); });
paintSelection();
const lowPower = navigator.connection?.saveData || (navigator.deviceMemory && navigator.deviceMemory <= 2);
const requestedMode = new URLSearchParams(location.search).get('mode');
if (requestedMode === '3d') showThree(true);
else if (lowPower || requestedMode === '2d') showFlat(lowPower ? 'low-power' : 'requested');
else showThree();

const menu = document.querySelector('#menu-btn');
const nav = document.querySelector('#navigation');
function setMenu(open) {
  menu.setAttribute('aria-expanded', String(open));
  menu.setAttribute('aria-label', open ? 'Cerrar menú' : 'Abrir menú');
  nav.classList.toggle('open', open);
}
menu.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
nav.addEventListener('click', () => setMenu(false));
phone.addEventListener('change', () => { setMenu(false); setFocus(); setHover(); });
document.addEventListener('keydown', event => {
  if (event.key !== 'Escape' || !nav.classList.contains('open')) return;
  setMenu(false);
  menu.focus();
});

const creator = document.querySelector('#creator');
let generator;
function loadGenerator() {
  if (!generator) generator = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = './vendor/qrcode.js';
    script.onload = () => resolve(window.qrcode);
    script.onerror = () => { generator = null; reject(new Error('QR generator unavailable')); };
    document.head.append(script);
  });
  return generator;
}
for (const button of document.querySelectorAll('[data-create]')) button.addEventListener('click', () => {
  creator.showModal();
  creator.querySelector('input').focus();
});
creator.querySelector('.close-create').addEventListener('click', () => creator.close());
creator.addEventListener('click', event => {
  if (event.target !== creator) return;
  const r = creator.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) creator.close();
});
const generated = creator.querySelector('.generated');
const error = document.querySelector('#creator-error');
const field = document.querySelector('#qr-url');
field.addEventListener('input', () => { generated.hidden = true; error.hidden = true; field.setCustomValidity(''); });
creator.querySelector('form').addEventListener('submit', async event => {
  event.preventDefault();
  generated.hidden = true;
  error.hidden = true;
  const url = new URL(field.value);
  if (!['https:', 'http:'].includes(url.protocol)) {
    field.setCustomValidity('Introduce un enlace que empiece con https:// o http://.');
    field.reportValidity();
    return;
  }
  try {
    const factory = await loadGenerator();
    if (new URL(field.value).href !== url.href) return;
    const qr = factory(0, 'M');
    qr.addData(url.href); qr.make();
    const n = qr.getModuleCount(), pixels = 12;
    const canvas = generated.querySelector('canvas');
    canvas.width = canvas.height = (n + 8) * pixels;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#093f30';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      if (qr.isDark(y, x)) ctx.fillRect((x + 4) * pixels, (y + 4) * pixels, pixels, pixels);
    }
    generated.querySelector('a').href = canvas.toDataURL('image/png');
    generated.hidden = false;
    status.textContent = 'Código QR listo para descargar.';
  } catch { error.textContent = 'No se pudo generar el QR. Prueba con un enlace más corto.'; error.hidden = false; }
});
function openHash() {
  if (location.hash === '#example' && !document.querySelector('dialog[open]')) preview('qr', example);
}
addEventListener('hashchange', openHash);
openHash();

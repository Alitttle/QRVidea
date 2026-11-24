// flor.mp4 is a local H.264 derivative of MDN's CC0 flower time-lapse.
// https://github.com/mdn/interactive-examples/tree/main/live-examples/media/cc0-videos
// The poster is frame 0.7 s of this MP4. The photo and PDF art are derived from
// the site's custom-page/media-manifest.json (pubu1.png and fj4.png).
// brisa.mp3 is an original ten-second synthesized instrumental.
const asset = (file) => new URL(`./assets/${file}`, import.meta.url).href;
export const assets = {
  videoPoster: asset('flor-poster.webp'),
  video: asset('flor.mp4'),
  photo: asset('sendero.webp'),
  audio: asset('brisa.mp3'),
  pdf: asset('cuaderno.pdf'),
  pdfPage: asset('cuaderno-page.webp'),
  qr: asset('demo-qr.png')
};

const entries = {
  video: { label: 'Video', title: 'Una flor se abre', detail: '5 s · MP4' },
  photo: { label: 'Fotos', title: 'Otoño junto al lago', detail: 'Fotografía' },
  audio: { label: 'Audio', title: 'Brisa', detail: '10 s · MP3' },
  pdf: { label: 'PDF', title: 'Guía de observación', detail: '1 página · PDF' }
};

const content = {
  video: () => `<video controls playsinline preload="none" poster="${assets.videoPoster}" src="${assets.video}" aria-label="Una flor se abre, video sin sonido"></video>
    <p class="media-caption">Una flor abre sus pétalos en cámara rápida. Video sin sonido de la colección CC0 de MDN.</p>`,
  photo: () => `<img class="media-photo" src="${assets.photo}" width="600" height="800" alt="Álamos dorados y un sendero curvo junto a un lago de agua verde." />`,
  audio: () => `<div class="media-audio-art" aria-hidden="true">${[7,15,24,14,8,20,37,25,13,18,42,67,92,70,40,21,12,28,55,73,53,34,18,11,23,40,30,16,8,17,26,16,7].map(height => `<i style="--bar:${height}%"></i>`).join('')}</div>
    <audio controls preload="none" src="${assets.audio}" aria-label="Brisa, pieza instrumental"></audio>
    <p class="media-caption">Una breve melodía instrumental compuesta para este cuaderno.</p>`,
  pdf: () => `<a class="media-open-pdf" href="${assets.pdf}" target="_blank" rel="noopener">Abrir PDF <span aria-hidden="true">↗</span></a>
    <img class="media-page" src="${assets.pdfPage}" width="750" height="1063" alt="Primera página de Guía de observación. El enlace Abrir PDF permite leer el documento completo." />`,
  qr: () => `<div class="media-collection">
    <img class="media-qr" src="${assets.qr}" width="152" height="152" alt="Código QR de la demostración local" />
    <div><p><strong>DEMO local</strong></p><p>Este QR apunta a localhost y no se puede usar para escanear desde otro dispositivo. Abre los contenidos aquí.</p></div>
    </div><ul class="media-entries">${Object.entries(entries).map(([id, entry]) => `<li><button type="button" data-preview="${id}"><span>${entry.label}</span><strong>${entry.title}</strong><span aria-hidden="true">→</span></button></li>`).join('')}</ul>`
};

let dialog;
let opener;
let frameTimer;

function stopPlayback() {
  clearInterval(frameTimer);
  dialog.querySelectorAll('video, audio').forEach(player => {
    player.pause();
    player.removeAttribute('src');
    player.load();
  });
}

// Forty frames sampled from flor.mp4 at 8 fps. Fetch them only after native
// decoding fails and the visitor explicitly starts the alternate preview.
function addFramePreview(panel) {
  const canvas = document.createElement('canvas');
  canvas.width = 320;
  canvas.height = 180;
  canvas.hidden = true;
  canvas.setAttribute('aria-label', 'Secuencia de la flor abriendo sus pétalos');
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = 'Reproducir fotogramas';
  let sheet;
  let frame = 0;
  let playing = false;
  const paint = index => canvas.getContext('2d').drawImage(sheet,
    (index % 8) * 320, Math.floor(index / 8) * 180, 320, 180, 0, 0, 320, 180);
  button.addEventListener('click', async () => {
    if (playing) {
      clearInterval(frameTimer);
      playing = false;
      button.textContent = 'Continuar';
      return;
    }
    if (!sheet) {
      button.disabled = true;
      sheet = new Image();
      sheet.src = asset('flor-frames.webp');
      try { await sheet.decode(); } catch {
        button.textContent = 'No se pudieron cargar los fotogramas';
        return;
      }
      button.disabled = false;
    }
    if (!canvas.isConnected || !dialog.open) return;
    if (frame === 39) frame = 0;
    const started = performance.now() - frame * 125;
    canvas.hidden = false;
    canvas.dataset.frame = String(frame);
    paint(frame);
    playing = true;
    button.textContent = 'Pausar';
    frameTimer = setInterval(() => {
      frame = Math.min(39, Math.floor((performance.now() - started) / 125));
      paint(frame);
      canvas.dataset.frame = String(frame);
      if (frame === 39) {
        clearInterval(frameTimer);
        playing = false;
        button.textContent = 'Volver a reproducir';
      }
    }, 125);
  });
  panel.append(canvas, button);
}

function showPlaybackFailure(player, id) {
  if (!dialog.open || !player.isConnected || player.hidden) return;
  player.hidden = true;
  const panel = document.createElement('div');
  panel.className = 'media-alternate';
  const reason = document.createElement('p');
  reason.setAttribute('role', 'status');
  reason.textContent = id === 'video'
    ? 'Este navegador no puede reproducir el MP4. Puedes ver una secuencia de fotogramas del video original.'
    : 'Este navegador no puede reproducir el audio. Descarga el archivo para escucharlo con tu reproductor.';
  panel.append(reason);
  if (id === 'video') addFramePreview(panel);
  const original = document.createElement('a');
  original.href = assets[id];
  original.download = id === 'video' ? 'flor.mp4' : 'brisa.mp3';
  original.textContent = id === 'video' ? 'Descargar MP4' : 'Descargar MP3';
  panel.append(original);
  player.after(panel);
}

function makeDialog() {
  const element = document.createElement('dialog');
  element.id = 'media-preview';
  element.setAttribute('aria-labelledby', 'media-preview-title');
  element.innerHTML = `<div class="media-inner">
    <div class="media-toolbar"><button type="button" data-collection hidden>← Volver al cuaderno</button>
    <button type="button" class="media-close" aria-label="Cerrar vista previa" autofocus>×</button></div>
    <header class="media-header"><p class="media-kind"></p><h2 id="media-preview-title" tabindex="-1"></h2></header>
    <div class="media-body"></div></div>`;
  element.querySelector('.media-close').addEventListener('click', () => element.close());
  element.querySelector('[data-collection]').addEventListener('click', () => {
    const previous = element.dataset.media;
    show('qr', false);
    element.querySelector(`[data-preview="${previous}"]`)?.focus();
  });
  element.addEventListener('click', event => {
    const button = event.target.closest('button[data-preview]');
    if (button) {
      show(button.dataset.preview, true);
      element.querySelector('h2').focus();
    }
    if (event.target === element) {
      const bounds = element.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) element.close();
    }
  });
  element.addEventListener('close', () => {
    stopPlayback();
    element.querySelector('.media-body').replaceChildren();
    if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = null;
  });
  document.body.append(element);
  return element;
}

function show(id, fromCollection) {
  stopPlayback();
  dialog.dataset.media = id;
  dialog.querySelector('[data-collection]').hidden = !fromCollection;
  dialog.querySelector('.media-kind').textContent = id === 'qr' ? 'Página de ejemplo' : `${entries[id].label} · ${entries[id].detail}`;
  dialog.querySelector('h2').textContent = id === 'qr' ? 'Cuaderno de la sierra' : entries[id].title;
  dialog.querySelector('.media-body').innerHTML = content[id]();
  const player = dialog.querySelector('video, audio');
  if (player) player.addEventListener('error', () => showPlaybackFailure(player, id), { once: true });
  dialog.scrollTop = 0;
}

export function openPreview(id, returnFocusElement) {
  if (!Object.hasOwn(content, id)) return;
  dialog ||= makeDialog();
  if (!dialog.open) opener = returnFocusElement || document.activeElement;
  show(id, false);
  if (!dialog.open) dialog.showModal();
}

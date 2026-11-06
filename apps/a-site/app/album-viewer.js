// Apply validated colors through the stylesheet API; the site blocks inline HTML styles.
const albumColors = document.body.dataset.albumStyle?.match(/^--album-accent:(#[0-9a-fA-F]{6});--album-accent-ink:(#[0-9a-fA-F]{6});$/);
if (albumColors) {
  document.body.style.setProperty('--album-accent', albumColors[1]);
  document.body.style.setProperty('--album-accent-ink', albumColors[2]);
}
document.addEventListener('play', event => {
  if (event.target.tagName !== 'VIDEO') return;
  document.querySelectorAll('video').forEach(video => { if (video !== event.target) video.pause(); });
}, true);

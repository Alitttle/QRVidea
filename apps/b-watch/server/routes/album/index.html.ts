import {
  createError,
  defineEventHandler,
  getQuery,
  setResponseHeader,
} from 'h3'

type ShareVideo = {
  videoPoolId?: string
  title?: string
  coverImage?: string
  coverImageBig?: string
  durationFormatted?: string
  playCount?: number
}

type ShareGroup = {
  id: number
  title: string
  videoCount?: number | null
  videos?: ShareVideo[]
}

type ShareAlbum = {
  albumId: string
  title: string
  ext?: {
    describ?: string
    coverContent?: string
    themeColor?: string
  }
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function renderAlbumPage(
  album: ShareAlbum,
  groups: ShareGroup[],
  apiBaseUrl: string,
): string {
  const title = escapeHtml(album.title || 'Álbum de videos')
  const description = escapeHtml(album.ext?.describ || '')
  const cover = escapeHtml(album.ext?.coverContent || '')
  const themeColor = escapeHtml(album.ext?.themeColor || '#0f766e')
  const payload = JSON.stringify({
    album: { ...album, title: album.title || 'Álbum de videos' },
    groups,
    apiBaseUrl,
  }).replace(/</g, '\\u003c')

  return `<!doctype html>
<html lang="es-MX">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${title}</title>
  <style>
    :root { --theme:${themeColor}; --ink:#12211d; --muted:#64748b; --line:#e5ece9; }
    * { box-sizing:border-box; }
    body { margin:0; min-height:100vh; color:var(--ink); background:#f3f7f5; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif; }
    .album-page { width:min(100%,960px); margin:0 auto; padding:clamp(18px,4vw,40px) clamp(12px,3vw,28px) 48px; }
    .album-head { position:relative; display:grid; grid-template-columns:minmax(0,1fr) minmax(120px,200px); gap:24px; overflow:hidden; min-height:230px; padding:clamp(22px,5vw,42px); border-radius:24px; color:#fff; background:linear-gradient(135deg,var(--theme),#102a24); box-shadow:0 18px 42px rgb(15 23 42 / 14%); }
    .album-head__content { position:relative; z-index:1; align-self:center; min-width:0; }
    .album-kicker { font-size:11px; letter-spacing:.15em; opacity:.72; }
    .album-head h1 { margin:12px 0 0; font-size:clamp(30px,5vw,54px); line-height:1.08; overflow-wrap:anywhere; }
    .album-head p { max-width:620px; margin:14px 0 0; font-size:14px; line-height:1.75; opacity:.82; }
    .album-cover { position:relative; z-index:1; align-self:center; width:100%; aspect-ratio:1; overflow:hidden; border:1px solid rgb(255 255 255 / 24%); border-radius:18px; background:rgb(255 255 255 / 10%); }
    .album-cover img { width:100%; height:100%; object-fit:cover; }
    .album-meta { display:flex; gap:10px; margin-top:24px; }
    .album-meta span { padding:7px 11px; border:1px solid rgb(255 255 255 / 20%); border-radius:999px; font-size:11px; background:rgb(255 255 255 / 10%); }
    .album-groups { display:grid; gap:18px; margin-top:22px; }
    .album-group { padding:clamp(16px,3vw,24px); border:1px solid var(--line); border-radius:18px; background:#fff; box-shadow:0 8px 26px rgb(15 23 42 / 5%); }
    .album-group__head { display:flex; align-items:center; justify-content:space-between; gap:12px; margin-bottom:15px; }
    .album-group h2 { margin:0; font-size:20px; }
    .album-group__count { color:var(--muted); font-size:11px; }
    .video-grid { display:grid; grid-template-columns:repeat(auto-fill,minmax(210px,1fr)); gap:14px; }
    .video-card { display:block; overflow:hidden; border:1px solid var(--line); border-radius:14px; color:inherit; background:#fbfdfc; text-decoration:none; transition:transform .18s ease,box-shadow .18s ease; }
    .video-card:hover { transform:translateY(-2px); box-shadow:0 10px 25px rgb(15 23 42 / 9%); }
    .video-cover { position:relative; aspect-ratio:16/9; overflow:hidden; background:linear-gradient(135deg,#d9e5df,#f5f8f6); }
    .video-cover img { width:100%; height:100%; object-fit:cover; }
    .video-duration { position:absolute; right:8px; bottom:8px; padding:3px 6px; border-radius:5px; color:#fff; background:rgb(15 23 42 / 72%); font-size:10px; }
    .video-copy { padding:12px 13px 14px; }
    .video-copy strong { display:-webkit-box; overflow:hidden; font-size:14px; line-height:1.45; -webkit-box-orient:vertical; -webkit-line-clamp:2; }
    .video-copy small { display:block; margin-top:7px; color:var(--muted); font-size:10px; }
    .empty { padding:42px 20px; border:1px dashed var(--line); border-radius:18px; color:var(--muted); background:#fff; text-align:center; }
    .album-footer { margin-top:28px; color:#94a3b8; font-size:11px; text-align:center; }
    @media (max-width:640px) {
      .album-head { grid-template-columns:1fr; min-height:0; padding:22px; border-radius:19px; }
      .album-cover { width:112px; grid-row:1; }
      .album-head h1 { font-size:32px; }
      .video-grid { grid-template-columns:1fr; }
    }
  </style>
</head>
<body>
  <main class="album-page">
    <header class="album-head">
      <div class="album-head__content">
        <span class="album-kicker">QRVidea · Álbum de videos</span>
        <h1>${title}</h1>
        <p>${description}</p>
        <div class="album-meta"><span id="group-count"></span><span id="video-count"></span></div>
      </div>
      ${cover ? `<div class="album-cover"><img src="${cover}" alt="${title}"></div>` : ''}
    </header>
    <section id="album-groups" class="album-groups" aria-live="polite"></section>
    <footer class="album-footer">Tecnología de QRVidea</footer>
  </main>
  <script id="album-data" type="application/json">${payload}</script>
  <script>
    (function () {
      var data = JSON.parse(document.getElementById('album-data').textContent || '{}');
      var groups = Array.isArray(data.groups) ? data.groups : [];
      var container = document.getElementById('album-groups');
      var totalVideos = 0;
      groups.forEach(function (group) {
        var videos = Array.isArray(group.videos) ? group.videos : [];
        totalVideos += videos.length;
        var section = document.createElement('section');
        section.className = 'album-group';
        var head = document.createElement('div');
        head.className = 'album-group__head';
        var heading = document.createElement('h2');
        heading.textContent = group.title || 'Grupo sin nombre';
        var count = document.createElement('span');
        count.className = 'album-group__count';
        count.textContent = videos.length + ' videos';
        head.append(heading, count);
        section.appendChild(head);
        if (!videos.length) {
          var empty = document.createElement('div');
          empty.className = 'empty';
          empty.textContent = 'Aún no hay videos en este grupo.';
          section.appendChild(empty);
        } else {
          var grid = document.createElement('div');
          grid.className = 'video-grid';
          videos.forEach(function (video) {
            var card = document.createElement('a');
            card.className = 'video-card';
            card.href = new URL('../front/video/view', window.location.href).pathname + '?vid=' + encodeURIComponent(video.videoPoolId || '');
            var cover = document.createElement('div');
            cover.className = 'video-cover';
            if (video.coverImageBig || video.coverImage) {
              var image = document.createElement('img');
              image.src = video.coverImageBig || video.coverImage;
              image.alt = '';
              image.loading = 'lazy';
              cover.appendChild(image);
            }
            if (video.durationFormatted) {
              var duration = document.createElement('span');
              duration.className = 'video-duration';
              duration.textContent = video.durationFormatted;
              cover.appendChild(duration);
            }
            var copy = document.createElement('div');
            copy.className = 'video-copy';
            var name = document.createElement('strong');
            name.textContent = video.title || 'Video sin título';
            var meta = document.createElement('small');
            meta.textContent = (video.playCount || 0) + ' reproducciones';
            copy.append(name, meta);
            card.append(cover, copy);
            grid.appendChild(card);
          });
          section.appendChild(grid);
        }
        container.appendChild(section);
      });
      if (!groups.length) {
        var empty = document.createElement('div');
        empty.className = 'empty';
        empty.textContent = 'Aún no hay contenido en este álbum.';
        container.appendChild(empty);
      }
      document.getElementById('group-count').textContent = groups.length + ' grupos';
      document.getElementById('video-count').textContent = totalVideos + ' videos';
    })();
  </script>
</body>
</html>`
}

export default defineEventHandler(async (event) => {
  const albumId = String(getQuery(event).albumId || '').trim()
  if (!albumId) {
    throw createError({ statusCode: 404, statusMessage: 'Álbum no disponible' })
  }
  const config = useRuntimeConfig()
  const apiBaseUrl = String(
    config.serviceApiDomain ||
      (config.public as { apiBaseUrl?: string }).apiBaseUrl ||
      ''
  ).replace(/\/$/, '')
  if (!apiBaseUrl) {
    throw createError({ statusCode: 503, statusMessage: 'API base URL is not configured' })
  }
  const response = await $fetch<{
    success: boolean
    data?: { album: ShareAlbum; groups: ShareGroup[] }
  }>(`${apiBaseUrl}/album/share/${encodeURIComponent(albumId)}`).catch(() => null)
  if (!response?.success || !response.data?.album) {
    throw createError({ statusCode: 404, statusMessage: 'Álbum no disponible' })
  }
  setResponseHeader(event, 'Content-Type', 'text/html; charset=utf-8')
  setResponseHeader(event, 'Cache-Control', 'no-store')
  return renderAlbumPage(
    response.data.album,
    response.data.groups || [],
    apiBaseUrl,
  )
})

// Cumulative reports: no viewer cookie, identity, IP or media error text is submitted.
(() => {
  const token = document.querySelector('meta[name="qrveo-playback"]')?.content;
  if (!token) return;
  const states = new Map();
  document.querySelectorAll('video').forEach(video => {
    const url = new URL(video.currentSrc || video.src, location.href);
    if (!url.pathname.startsWith('/api/media/') || !url.searchParams.has('v')) return;
    const key = url.pathname + '?' + url.searchParams.get('v');
    if (!states.has(key)) states.set(key, { asset_id: url.pathname.split('/').pop(), version_id: url.searchParams.get('v'), seq: 0, watched: 0, started: false, completed: false, error: false, sent: '', pending: null, stopped: false });
    const state = states.get(key);
    let advancing = false, lastTime = video.currentTime, lastWall = performance.now();
    function sample() {
      const now = performance.now(), position = video.currentTime;
      if (advancing && !video.seeking && !document.hidden) {
        const delta = (position - lastTime) * 1000;
        if (delta > 0 && delta <= (now - lastWall) * Math.max(1, video.playbackRate) + 350) state.watched += Math.min(delta, now - lastWall);
      }
      lastTime = position; lastWall = now;
    }
    video.addEventListener('playing', () => { sample(); state.started = true; advancing = true; flush(state); });
    video.addEventListener('timeupdate', sample);
    for (const event of ['pause', 'waiting', 'seeking', 'ended']) video.addEventListener(event, () => {
      sample(); advancing = false;
      if (event === 'ended' && Number.isFinite(video.duration) && state.watched >= video.duration * 900) state.completed = true;
      if (event !== 'seeking') flush(state);
    });
    video.addEventListener('seeked', () => { lastTime = video.currentTime; lastWall = performance.now(); advancing = !video.paused && video.readyState >= 3; });
    video.addEventListener('error', () => {
      sample(); advancing = false;
      if ([2, 3, 4].includes(video.error?.code)) { state.error = true; flush(state); }
    });
    document.addEventListener('visibilitychange', () => {
      lastTime = video.currentTime; lastWall = performance.now();
      if (document.hidden) flush(state);
    });
    state.sample = (previous => () => { previous?.(); sample(); })(state.sample);
  });
  function snapshot(state) {
    return { started: state.started, watched_ms: Math.floor(state.watched), completed: state.completed, error: state.error };
  }
  async function flush(state, leaving = false) {
    if (state.stopped || (!state.started && !state.error)) return;
    const values = snapshot(state), serialized = JSON.stringify(values);
    if (serialized === state.sent) return;
    if (!state.pending || state.pending.serialized !== serialized) state.pending = { serialized, body: JSON.stringify({ token, asset_id: state.asset_id, version_id: state.version_id, seq: ++state.seq, ...values }) };
    const pending = state.pending;
    const endpoint = '/api/public/' + encodeURIComponent(location.pathname.split('/').pop()) + '/playback';
    if (leaving) { navigator.sendBeacon?.(endpoint, new Blob([pending.body], { type: 'application/json' })); return; }
    try {
      const response = await fetch(endpoint, { method: 'POST', credentials: 'omit', headers: { 'Content-Type': 'application/json' }, body: pending.body, keepalive: true });
      if (response.ok) { state.sent = pending.serialized; if (state.pending === pending) state.pending = null; }
      else if ([400, 403, 404, 409].includes(response.status)) state.stopped = true;
    } catch (_) { /* Retry the cumulative snapshot on the next tick; viewing stays available. */ }
  }
  setInterval(() => { if (!document.hidden) states.forEach(state => { state.sample(); flush(state); }); }, 10000);
  window.addEventListener('pagehide', () => states.forEach(state => { state.sample(); flush(state, true); }));
})();

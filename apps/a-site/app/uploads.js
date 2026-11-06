(() => {
  const tasks = [];
  let onComplete = async () => {};
  let user = null;
  let running = false;
  let choosing = null;
  const t = (key, args) => I18n.t(key, args);
  const list = document.querySelector('#upload-tasks');
  const choose = document.querySelector('#resume-upload-file');
  function text(tag, value, className = '') {
    const el = document.createElement(tag); el.textContent = value; el.className = className; return el;
  }
  async function api(path, options = {}) {
    options.headers = { ...options.headers, ...(user ? { 'X-Workspace-ID': user.workspace.id } : {}) };
    const response = await fetch(path, options);
    const body = await response.json();
    if (!response.ok) { const error = new Error(body.code || 'errorGeneric'); error.code = body.code; error.status = response.status; throw error; }
    return body;
  }
  function progress(task, bytes) {
    task.progress = Math.min(task.size, bytes);
    const row = Array.from(list.children).find(row => row.dataset.task === task.id);
    if (row) {
      row.querySelector('progress').value = task.progress;
      row.querySelector('.upload-percent').textContent = `${Math.floor(100 * task.progress / task.size)}%`;
    }
  }
  function render() {
    const queue = document.querySelector('#upload-queue');
    const finished = tasks.filter(task => task.state === 'complete').length;
    queue.hidden = !tasks.length;
    queue.classList.toggle('is-complete', Boolean(tasks.length) && finished === tasks.length);
    document.querySelector('#upload-queue-title').textContent = t(finished === tasks.length && tasks.length ? 'uploadsFinished' : 'uploadQueue', { count: finished });
    list.replaceChildren();
    for (const task of tasks.filter(task => task.state !== 'complete')) {
      const row = text('article', '', 'upload-task'); row.dataset.task = task.id;
      const info = text('div', '', 'upload-task-info');
      info.append(text('strong', task.name));
      const status = text('p', t(task.state === 'failed' ? (task.error || 'errorUploadNetwork') : `upload_${task.state}`));
      status.setAttribute('role', 'status'); info.append(status);
      const meter = document.createElement('progress'); meter.max = task.size; meter.value = task.progress || 0; meter.setAttribute('aria-label', task.name);
      const bar = text('div', '', 'upload-meter'); bar.append(meter, text('span', `${Math.floor(100 * (task.progress || 0) / task.size)}%`, 'upload-percent')); info.append(bar);
      const actions = text('div', '', 'upload-task-actions');
      function button(key, fn) { const el = text('button', t(key), 'text-button'); el.type = 'button'; el.addEventListener('click', fn); actions.append(el); }
      if (task.state === 'uploading') button('pauseUpload', () => { task.paused = true; task.xhr?.abort(); });
      if (['paused', 'failed', 'needsFile'].includes(task.state)) button(task.file ? 'retryUpload' : 'chooseResumeFile', () => {
        if (!task.file) { choosing = task; choose.accept = task.mime; choose.click(); }
        else { task.paused = false; task.state = 'queued'; render(); pump(); }
      });
      if (!['preparing', 'finalizing'].includes(task.state)) button(task.state === 'complete' ? 'dismissUpload' : 'cancelUpload', async () => {
        task.paused = true; task.xhr?.abort();
        try {
          if (task.session && task.state !== 'complete') await api(`/api/uploads/${task.session}`, { method: 'DELETE' });
          tasks.splice(tasks.indexOf(task), 1); render();
        } catch (error) { task.state = 'failed'; task.error = error.code || 'errorUploadNetwork'; render(); }
      });
      row.append(info, actions); list.append(row);
    }
    if (finished) {
      const row = text('div', '', 'upload-completed');
      if (finished !== tasks.length) row.append(text('span', t('uploadsFinished', { count: finished })));
      const dismiss = text('button', t('clearCompletedUploads'), 'text-button'); dismiss.type = 'button';
      dismiss.addEventListener('click', () => {
        for (let index = tasks.length - 1; index >= 0; index--) if (tasks[index].state === 'complete') tasks.splice(index, 1);
        render();
      });
      row.append(dismiss); list.append(row);
    }
  }
  async function hash(file) {
    const digest = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
    return Array.from(new Uint8Array(digest), n => n.toString(16).padStart(2, '0')).join('');
  }
  function sendChunk(task, offset, blob) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest(); task.xhr = xhr;
      xhr.open('PUT', `/api/uploads/${task.session}`); xhr.timeout = 90_000;
      xhr.setRequestHeader('Upload-Offset', String(offset));
      xhr.setRequestHeader('X-Workspace-ID', user.workspace.id);
      xhr.setRequestHeader('Content-Type', 'application/octet-stream');
      xhr.upload.onprogress = event => { if (event.lengthComputable) progress(task, offset + event.loaded); };
      xhr.onload = () => {
        let body;
        try { body = JSON.parse(xhr.responseText); } catch (_) { body = {}; }
        if (xhr.status >= 200 && xhr.status < 300) resolve(body);
        else { const error = new Error(); error.status = xhr.status; error.code = body.code; reject(error); }
      };
      const fail = () => reject(Object.assign(new Error(), { code: task.paused ? 'upload_paused' : 'errorUploadNetwork' }));
      xhr.onerror = fail; xhr.ontimeout = fail; xhr.onabort = fail;
      xhr.send(blob);
    });
  }
  async function run(task) {
    try {
      if (!task.sha256) { task.state = 'preparing'; render(); task.sha256 = await hash(task.file); }
      if (!tasks.includes(task)) return;
      if (!task.session) {
        const session = await api('/api/uploads', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: task.name, mime: task.mime, size: task.size, sha256: task.sha256, ...task.target }) });
        task.session = session.id;
      }
      let session = await api(`/api/uploads/${task.session}`);
      if (session.state !== 'complete') {
        task.state = 'uploading'; progress(task, session.received); render();
        while (session.received < task.size) {
          if (task.paused) { task.state = 'paused'; render(); return; }
          const offset = session.received;
          const blob = task.file.slice(offset, Math.min(task.size, offset + session.chunk_size));
          for (let attempt = 0; ; attempt++) {
            try { session = await sendChunk(task, offset, blob); break; }
            catch (error) {
              if (task.paused || (error.status && error.status < 500) || attempt >= 2) throw error;
              await new Promise(resolve => setTimeout(resolve, 500 * (attempt + 1)));
            }
          }
          progress(task, session.received);
        }
        if (task.paused) { task.state = 'paused'; render(); return; }
      }
      task.state = 'finalizing'; render();
      const asset = session.state === 'complete' ? session.asset : await api(`/api/uploads/${task.session}/complete`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
      task.state = 'complete'; task.progress = task.size; task.file = null; render();
      try { await onComplete(asset, task.target); } catch (_) { /* The upload succeeded even if refreshing the view failed. */ }
    } catch (error) {
      if (!tasks.includes(task)) return;
      if (['errorUploadChecksum', 'errorFileInvalid'].includes(error.code)) {
        task.session = null; task.progress = 0; // The server discarded this terminally invalid upload.
      }
      task.state = task.paused ? 'paused' : 'failed'; task.error = error.code || 'errorUploadNetwork'; render();
    } finally { task.xhr = null; }
  }
  async function pump() {
    if (running) return;
    running = true;
    try {
      let task;
      while ((task = tasks.find(task => task.state === 'queued'))) await run(task);
    } finally { running = false; }
  }
  choose.addEventListener('change', async () => {
    const task = choosing, file = choose.files[0]; choose.value = ''; choosing = null;
    if (!task || !file) return;
    task.state = 'preparing'; render();
    try {
      if (file.size !== task.size || await hash(file) !== task.sha256) throw Object.assign(new Error(), { code: 'errorResumeFile' });
      task.file = file; task.paused = false; task.state = 'queued'; render(); pump();
    } catch (error) { task.state = 'failed'; task.error = error.code || 'errorUploadNetwork'; render(); }
  });
  I18n.subscribe(render);
  window.UploadQueue = {
    async configure(options) {
      user = options.user; onComplete = options.onComplete;
      const sessions = await api('/api/uploads');
      for (const session of sessions) tasks.push({ id: session.id, session: session.id, name: session.name, mime: session.mime, size: session.size, sha256: session.sha256, progress: session.received, state: 'needsFile', target: { page_id: session.page_id, replace_id: session.replace_id, folder_id: session.folder_id } });
      render();
    },
    add(files, target = {}) {
      for (const file of files) tasks.push({ id: crypto.randomUUID(), file, name: file.name.slice(0, 160), mime: file.type, size: file.size, progress: 0, state: file.size > 100 * 1024 * 1024 ? 'failed' : 'queued', error: 'errorTooLarge', target });
      render(); pump();
    }
  };
})();

(() => {
  const form = document.querySelector('#column-contact-form');
  if (!form) return;
  let busy = false, requestId = crypto.randomUUID(), sent = false, previous = null;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (busy || sent) return;
    const answers = Object.fromEntries([...new FormData(form)].filter(([key]) => key !== 'consent'));
    const signature = JSON.stringify(answers);
    if (previous !== null && previous !== signature) requestId = crypto.randomUUID();
    previous = signature; busy = true;
    const button = form.querySelector('button[type=submit]'), status = document.querySelector('#column-contact-status');
    button.disabled = true; status.textContent = I18n.t('columnSending'); status.classList.remove('is-error');
    try {
      const response = await fetch(`/api/public/${encodeURIComponent(form.dataset.slug)}/responses`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers, consent: form.elements.consent.checked, revision_id: form.dataset.revision, request_id: requestId })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.code ? I18n.t(data.code) : I18n.t('errorGeneric'));
      sent = true; form.reset();
      form.querySelectorAll('input,textarea,select,button').forEach(element => { element.disabled = true; });
      status.dataset.i18n = 'columnSent'; status.textContent = I18n.t('columnSent');
    } catch (error) { delete status.dataset.i18n; status.textContent = error instanceof TypeError ? I18n.t('errorConnection') : error.message; status.classList.add('is-error'); }
    finally { busy = false; if (!sent) button.disabled = false; }
  });
})();

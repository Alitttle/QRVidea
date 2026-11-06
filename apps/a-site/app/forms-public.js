/* The server supplies only validated, version-pinned form definitions. */
window.PublicForms = {
  render(container, form, answers = {}) {
    container.replaceChildren(); if (!form?.enabled) return;
    const heading = document.createElement('h3'); heading.textContent = form.title; container.append(heading);
    for (const field of form.fields) {
      const label = document.createElement('label'), control = document.createElement(field.type === 'textarea' ? 'textarea' : field.type === 'select' ? 'select' : 'input');
      control.id = 'application-' + field.key; control.dataset.answerKey = field.key;
      label.htmlFor = control.id; label.textContent = field.label + (field.required ? ' *' : '');
      control.required = field.required;
      if (field.type === 'select') {
        const empty = document.createElement('option'); empty.value = ''; empty.dataset.i18n = 'formChoose'; empty.textContent = I18n.t('formChoose'); control.append(empty);
        for (const text of field.options) { const option = document.createElement('option'); option.value = text; option.textContent = text; control.append(option); }
      } else if (field.type !== 'textarea') { control.type = field.type; if (field.type === 'number') control.step = 'any'; }
      control.maxLength = {text:160,textarea:2000,email:254,tel:40,number:40}[field.type] || 120;
      control.value = answers[field.key] || ''; container.append(label, control);
    }
  },
  values(container) { return Object.fromEntries([...container.querySelectorAll('[data-answer-key]')].map(control => [control.dataset.answerKey, control.value])); },
  details(form, answers) {
    const list = document.createElement('dl');
    for (const field of form?.fields || []) {
      const label = document.createElement('dt'), value = document.createElement('dd');
      label.textContent = field.label; value.textContent = answers?.[field.key] || '—'; list.append(label,value);
    }
    return list;
  }
};

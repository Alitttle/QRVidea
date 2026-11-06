(() => {
  let templates = [], versions = [], older = null, selected = '', serial = 0, loaded = false;
  let editing = null, dirty = false, expected = null, items = [], controlsOff = false;
  const status = (id, key, error = null) => { const n = $(id); n.textContent = error || t(key); if (error) delete n.dataset.i18n; else n.dataset.i18n = key; };
  const button = (key, run) => { const b = action(t(key), run); b.className = 'text-button'; return b; };
  function collect() { items.forEach((item,i) => { item.name = $(`#learning-label-${i}`)?.value ?? item.name; }); }
  function learningRows() {
    const list = $('#learning-items'); list.replaceChildren();
    items.forEach((item,i) => {
      const row = node('div','','learning-item'), label = node('label',t('learningLabel')), input = document.createElement('input');
      input.id = `learning-label-${i}`; label.htmlFor = input.id; input.value = item.name; input.maxLength = 160; input.required = true;
      const controls = node('div','','column-extra-actions');
      const move = direction => { collect(); const target = i + direction; [items[i],items[target]] = [items[target],items[i]]; dirty = true; learningRows(); };
      const up = button('moveEarlier',()=>move(-1)), down = button('moveLater',()=>move(1)); up.disabled = i === 0; down.disabled = i === items.length-1;
      const remove = button('remove',()=>{collect();items.splice(i,1);dirty=true;learningRows();});
      controls.append(up,down,remove);
      const latest = libraryData.items.find(a=>a.id===item.id && !a.deleted_at);
      if (latest && latest.current_version !== item.version_id) controls.append(button('learningLatest',()=>{collect();items[i].version_id=latest.current_version;dirty=true;learningRows();}));
      row.append(label,input,node('p',`${fileKind(item.kind)} · ${fileSize(item.size)}`,'library-note'),controls); list.append(row);
    });
    if (!items.length) list.append(node('p',t('learningEmpty'),'library-note'));
    const pick = $('#learning-pick'), previous = pick.value; pick.replaceChildren();
    for (const asset of libraryData.items.filter(a=>!a.deleted_at&&!items.some(i=>i.id===a.id))) { const option = document.createElement('option'); option.value=asset.id; option.textContent=`${asset.name} · ${fileSize(asset.size)}`;pick.append(option); }
    if ([...pick.options].some(o=>o.value===previous)) pick.value=previous;
    $('#learning-add').disabled = !can('edit') || !pick.options.length || items.length>=20;
  }
  function renderBinding() {
    if (!activePage || activePage.content_type!=='column') return;
    const current = [ ['formContact',activePage.column_settings],['formApplication',activePage.application_form] ];
    $('#form-binding-form').querySelectorAll('input,select,button').forEach(n=>{n.disabled=!can('edit')||PageEditorUI.isBusy();});
    $('#form-binding-current').textContent = current.map(([key,form])=>t(key)+': '+(form?.template_id ? `${form.name} · v${form.template_version}` : t('formStandard'))).join(' / ');
    $('#form-binding-form button[type=submit]').disabled = !can('edit') || !$('#form-binding-version').value || PageEditorUI.isBusy();
    $('#form-binding-reset').disabled = !can('edit') || PageEditorUI.isBusy();
    $('#manage-form-templates').disabled = !can('edit');
  }
  function editor(page) {
    if (editing!==page.id || !dirty) {
      if (editing!==page.id) { $('#learning-status').textContent=''; $('#form-binding-status').textContent=''; }
      editing=page.id; expected=structuredClone(page.learning_materials || {enabled:false,items:[]}); items=structuredClone(expected.items); $('#learning-enabled').checked=expected.enabled; dirty=false;
      learningRows();
    }
    renderBinding();
    const off=!can('edit')||PageEditorUI.isBusy();
    if(controlsOff&&!off){collect();learningRows();}
    controlsOff=off;
    $('#learning-enabled').disabled=$('#learning-pick').disabled=$('#learning-reload').disabled=$('#learning-form button[type=submit]').disabled=off;
    if(off)$('#learning-form').querySelectorAll('input,select,button').forEach(n=>n.disabled=true);
    if (!loaded) { loaded=true; refreshTemplates().catch(e=>status('#form-binding-status','',e.message)); }
  }
  async function loadVersions(more=false) {
    const id=$('#form-binding-select').value, current=++serial; selected=id;
    if(!id) {versions=[];older=null;showVersions();return;}
    const data=await request(`/api/form-templates/${id}/versions${more&&older?'?before='+older:''}`);
    if(current!==serial||selected!==id)return;
    versions=more?[...versions,...data.items]:data.items;older=data.next_before;showVersions();
  }
  function showVersions() {
    const select=$('#form-binding-version'),previous=select.value;select.replaceChildren();
    for(const version of versions){const o=document.createElement('option');o.value=version.template_version;o.textContent=`v${version.template_version} · ${version.title}`;select.append(o);}
    if([...select.options].some(o=>o.value===previous))select.value=previous;
    $('#form-binding-older').hidden=!older; renderBinding();
  }
  async function refreshTemplates() {
    templates=await request('/api/form-templates'); const select=$('#form-binding-select'),previous=select.value;select.replaceChildren();
    for(const template of templates){const o=document.createElement('option');o.value=template.template_id;o.textContent=template.name;select.append(o);}
    if([...select.options].some(o=>o.value===previous))select.value=previous;
    versions=[];await loadVersions();return templates;
  }
  $('#form-binding-refresh').addEventListener('click',()=>refreshTemplates().catch(e=>status('#form-binding-status','',e.message)));
  $('#form-binding-select').addEventListener('change',()=>{versions=[];$('#form-binding-version').replaceChildren();loadVersions().catch(e=>status('#form-binding-status','',e.message));});
  $('#form-binding-older').addEventListener('click',()=>loadVersions(true).catch(e=>status('#form-binding-status','',e.message)));
  $('#form-binding-form').addEventListener('submit',async e=>{
    e.preventDefault();const saved=await PageEditorUI.save(activePage,'form-template',{purpose:$('#form-binding-purpose').value,template_id:$('#form-binding-select').value,version:Number($('#form-binding-version').value),enabled:$('#form-binding-enabled').checked});
    status('#form-binding-status','pageSettingsSaved',saved?null:$('#page-edit-status').textContent);
  });
  $('#form-binding-reset').addEventListener('click',async()=>{
    if(!confirm(t('formResetConfirm')))return;
    const saved=await PageEditorUI.save(activePage,'form-reset',{purpose:$('#form-binding-purpose').value});status('#form-binding-status','pageSettingsSaved',saved?null:$('#page-edit-status').textContent);
  });
  $('#learning-form').addEventListener('input',()=>{dirty=true;status('#learning-status','columnUnsaved');});
  $('#learning-add').addEventListener('click',()=>{const asset=libraryData.items.find(a=>a.id===$('#learning-pick').value);if(!asset)return;collect();items.push({id:asset.id,version_id:asset.current_version,name:asset.name,kind:asset.kind,size:asset.size});dirty=true;learningRows();});
  $('#learning-form').addEventListener('submit',async e=>{
    e.preventDefault();collect();const saved=await PageEditorUI.save(activePage,'learning-materials',{expected,enabled:$('#learning-enabled').checked,items:items.map(({id,version_id,name})=>({id,version_id,name}))});
    if(saved){dirty=false;editor(activePage);}status('#learning-status','pageSettingsSaved',saved?null:$('#page-edit-status').textContent);
  });
  $('#learning-reload').addEventListener('click',async()=>{if(dirty&&!confirm(t('formDiscard')))return;try{await refresh();dirty=false;activePage=pages.find(p=>p.id===editing);editor(activePage);}catch(e){status('#learning-status','',e.message);}});
  I18n.subscribe(()=>{if(activePage?.content_type==='column'){collect();learningRows();renderBinding();}});
  window.ColumnExtras={editor,refreshTemplates};
})();

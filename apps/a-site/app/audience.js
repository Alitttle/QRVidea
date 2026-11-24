(() => {
  let rows=[],next=null,total=0,busy=false,selected=null,dirty=false,detailBusy=false;
  let filters=new URLSearchParams(),requestRows=[],eventRows=[],requestNext=null,eventNext=null,generation=0;
  const query=new URLSearchParams(location.search),tagPage=query.get('pane')==='tags',checked=new Map();
  let tagRows=[],editingTag=null,tagBusy=false,creating=false,batchBusy=false,batchDraft=null;
  const batchKeys={'block':'aoBatchBlock','unblock':'aoBatchUnblock','add-tags':'aoBatchAdd','remove-tags':'aoBatchRemove'};
  if(query.has('tag')){filters.set('tag',query.get('tag'));$('#audience-tag-filter').value=query.get('tag');}
  $('#audience-tag-panel').hidden=!tagPage;
  $('#audience-filter-disclosure').open=!matchMedia('(max-width:600px)').matches||query.has('tag');
  if(view==='audience')$('#view-audience').classList.add('audience-workspace');
  if(tagPage){const title=$('#view-audience .page-head h1'),intro=$('#view-audience .page-head p');title.dataset.i18n='aoTagManager';title.textContent=t('aoTagManager');intro.dataset.i18n='aoTagHint';intro.textContent=t('aoTagHint');$('#audience-tag-panel>h2').hidden=true;$('#audience-tag-panel>p').hidden=true;}
  const date=n=>new Intl.DateTimeFormat(I18n.locale,{dateStyle:'medium',timeStyle:'short'}).format(new Date(n*1000));
  const path=()=>'/api/audience/'+encodeURIComponent(selected.viewer_id);
  function status(selector,key='',error=null){const n=$(selector);n.textContent=error||t(key);if(error||!key)delete n.dataset.i18n;else n.dataset.i18n=key;}
  function render(){
    const list=$('#audience-list');list.replaceChildren();
    for(const row of rows){
      const item=node('article','','audience-row audience-managed-row'),identity=node('div');identity.append(node('h2',row.name||row.email));if(row.name)identity.append(node('p',row.email));identity.append(node('p',row.tags.join(' · ')||t('audienceNoTags')));
      const label=node('label','','audience-check'),checkbox=document.createElement('input');checkbox.type='checkbox';checkbox.checked=checked.has(row.viewer_id);checkbox.disabled=busy;checkbox.setAttribute('aria-label',t('aoSelect',{name:row.name||row.email}));label.append(checkbox);
      checkbox.addEventListener('change',()=>{if(checkbox.checked){if(checked.size>=50){checkbox.checked=false;status('#audience-status','errorAudienceBatchLimit');return;}checked.set(row.viewer_id,row);}else checked.delete(row.viewer_id);selection();});
      const facts=node('div');facts.append(node('p',t(row.blocked?'audienceBlocked':'audienceActive')),node('p',t('audienceRequests',{count:row.requests_count,pending:row.pending_count}), 'audience-count'));
      const open=action(t('audienceManage'),()=>openDetail(row.viewer_id));open.className='text-button';open.disabled=busy;
      item.append(label,identity,facts,open);list.append(item);
    }
    if(!rows.length)list.append(node('p',t('audienceEmpty'),'library-note'));
    $('#audience-count').textContent=t('audienceCount',{count:total});$('#audience-more').hidden=!next;
    $('#audience-filters').querySelectorAll('input,select,button').forEach(n=>n.disabled=busy);
    $('#audience-refresh').disabled=$('#audience-more').disabled=busy;$('#audience-export').disabled=busy||!total;
    $('#audience-create').disabled=busy;selection();
  }
  async function load(more=false){
    if(view!=='audience'||!me)return;
    const permitted=me.kind==='registered'&&can('manage_content');$('#audience-content').hidden=!permitted;$('#audience-denied').hidden=permitted;
    if(!permitted)return;
    if(tagPage){await loadTags();return;}
    busy=true;render();status('#audience-status','columnLoading');const current=++generation;
    try{const q=new URLSearchParams(filters);if(more&&next)q.set('before',next);const value=await request('/api/audience?'+q);if(current!==generation)return false;rows=more?[...rows,...value.items]:value.items;next=value.next_before;total=value.total;status('#audience-status');return true;}
    catch(e){if(current===generation)status('#audience-status','',e.message);return false;}finally{if(current===generation){busy=false;render();}}
  }
  function detail(){
    $('#audience-detail-name').textContent=selected.email;
    $('#audience-detail-state').textContent=t(selected.blocked?'audienceBlocked':'audienceActive');
    $('#audience-last-reason').textContent=selected.reason;
    $('#audience-access-action').textContent=t(selected.blocked?'audienceUnblock':'audienceBlock');
    $('#audience-detail-reload').disabled=detailBusy;
    $('#audience-remove').disabled=detailBusy||!selected.version;
    $('#audience-detail-dialog').querySelectorAll('form input,form textarea,form button').forEach(n=>n.disabled=detailBusy||!selected.version);
    $('#audience-request-list').replaceChildren(...requestRows.map(row=>{
      const li=node('li');li.append(node('strong',row.title),node('p',t('viewerState_'+row.state)+' · '+date(row.updated_at)));
      if(row.archived_at)li.append(node('p',t('audienceArchived')));
      else {const link=node('a',t('audienceReview'));link.href='/columns?edit='+encodeURIComponent(row.page_id)+'&review=1';li.append(link);}return li;
    }));
    if(!requestRows.length)$('#audience-request-list').append(node('li',t('viewerNoRequests')));
    $('#audience-event-list').replaceChildren(...eventRows.map(row=>{
      const li=node('li');li.append(node('strong',t('audienceEvent_'+row.action)),node('p',date(row.created_at)+' · '+row.actor));
      li.append(node('p',row.action==='tags'?t('audienceTagChange',{before:row.details.before.join(' · ')||'—',after:row.details.after.join(' · ')||'—'}):row.action==='name'?t('aoNameChange',{before:row.details.before||'—',after:row.details.after||'—'}):row.details.reason||row.details.name||''));return li;
    }));
    if(!eventRows.length)$('#audience-event-list').append(node('li',t('audienceNoEvents')));
    $('#audience-requests-more').hidden=!requestNext;$('#audience-events-more').hidden=!eventNext;
    $('#audience-requests-more').disabled=$('#audience-events-more').disabled=detailBusy;
  }
  async function history(kind,more=false){
    const before=kind==='requests'?requestNext:eventNext,value=await request(path()+'/'+kind+(more&&before?'?before='+before:''));
    if(kind==='requests'){requestRows=more?[...requestRows,...value.items]:value.items;requestNext=value.next_before;}
    else {eventRows=more?[...eventRows,...value.items]:value.items;eventNext=value.next_before;}
  }
  async function openDetail(id){
    selected={viewer_id:id,email:'',blocked:false,reason:''};requestRows=[];eventRows=[];requestNext=eventNext=null;dirty=false;detailBusy=true;
    $('#audience-name').value=$('#audience-tags').value=$('#audience-access-reason').value='';$('#audience-detail-dialog').showModal();detail();status('#audience-detail-status','columnLoading');
    try{selected=await request(path());$('#audience-name').value=selected.name;$('#audience-tags').value=selected.tags.join(', ');await Promise.all([history('requests'),history('events')]);status('#audience-detail-status');}
    catch(e){status('#audience-detail-status','',e.message);}finally{detailBusy=false;detail();$('#audience-detail-dialog').querySelectorAll('form input,form textarea,form button').forEach(n=>n.disabled=!selected.version);}
  }
  async function save(actionName,body){
    if(detailBusy||!selected.version)return;detailBusy=true;detail();status('#audience-detail-status','savingPageSettings');
    try{
      selected=await request(path()+'/'+actionName,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:selected.version,...body})});
      if(actionName==='tags')$('#audience-tags').value=selected.tags.join(', ');if(actionName==='access')$('#audience-access-reason').value='';
      if(actionName==='name')$('#audience-name').value=selected.name;
      dirty=$('#audience-name').value!==selected.name||$('#audience-tags').value!==selected.tags.join(', ')||Boolean($('#audience-access-reason').value);checked.delete(selected.viewer_id);status('#audience-detail-status','audienceSaved');
      try{await history('events');if(!await load())status('#audience-detail-status','aoSavedStale');}catch(e){status('#audience-detail-status','aoSavedStale');}
    }catch(e){status('#audience-detail-status','',e.message);}finally{detailBusy=false;detail();}
  }
  $('#audience-filters').addEventListener('submit',e=>{e.preventDefault();checked.clear();filters=new URLSearchParams({search:$('#audience-search').value,tag:$('#audience-tag-filter').value,access:$('#audience-access-filter').value});load();});
  $('#audience-name-form').addEventListener('submit',e=>{e.preventDefault();save('name',{name:$('#audience-name').value});});
  $('#audience-refresh').addEventListener('click',()=>load());$('#audience-more').addEventListener('click',()=>load(true));
  $('#audience-tags-form').addEventListener('submit',e=>{e.preventDefault();save('tags',{tags:$('#audience-tags').value.split(',').map(v=>v.trim()).filter(Boolean)});});
  $('#audience-access-form').addEventListener('submit',e=>{e.preventDefault();if(!confirm(t(selected.blocked?'audienceUnblockConfirm':'audienceBlockConfirm')))return;save('access',{blocked:!selected.blocked,reason:$('#audience-access-reason').value});});
  for(const kind of ['requests','events'])$('#audience-'+kind+'-more').addEventListener('click',async()=>{if(detailBusy)return;detailBusy=true;detail();try{await history(kind,true);}catch(e){status('#audience-detail-status','',e.message);}finally{detailBusy=false;detail();}});
  $('#audience-detail-reload').addEventListener('click',()=>{if(dirty&&!confirm(t('formDiscard')))return;const id=selected.viewer_id;$('#audience-detail-dialog').close();openDetail(id);});
  $('#audience-detail-dialog').addEventListener('input',()=>{dirty=true;});
  $('#audience-detail-dialog').addEventListener('cancel',e=>{if(detailBusy||dirty&&!confirm(t('formDiscard')))e.preventDefault();});
  $('#audience-detail-dialog').addEventListener('click',e=>{if(e.target.closest('[data-close-dialog]')&&(detailBusy||dirty&&!confirm(t('formDiscard')))){e.preventDefault();e.stopImmediatePropagation();}},true);
  $('#audience-export').addEventListener('click',async()=>{
    busy=true;render();try{const result=await fetch('/api/audience.csv?'+filters,{headers:{'X-Workspace-ID':me.workspace.id}});if(!result.ok){const err=await result.json();throw new Error(t(err.code||'errorGeneric'));}
      const url=URL.createObjectURL(await result.blob()),link=document.createElement('a');link.href=url;link.download='qrvidea-audience.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);status('#audience-status','columnExported');
    }catch(e){status('#audience-status','',e.message);}finally{busy=false;render();}
  });
  function selection(){
    $('#audience-selected-count').textContent=t('aoSelected',{count:checked.size});
    $('#audience-select-visible').checked=Boolean(rows.length)&&rows.every(r=>checked.has(r.viewer_id));
    $('#audience-select-visible').indeterminate=rows.some(r=>checked.has(r.viewer_id))&&!$('#audience-select-visible').checked;
    $('#audience-select-visible').disabled=busy||!rows.length;
    $('#audience-selection-clear').disabled=busy||!checked.size;
    document.querySelectorAll('[data-audience-batch]').forEach(b=>b.disabled=busy||!checked.size);
    document.querySelectorAll('[data-audience-batch],#audience-selection-clear').forEach(b=>b.hidden=!checked.size);
  }
  $('#audience-select-visible').addEventListener('change',e=>{if(e.target.checked){if(new Set([...checked.keys(),...rows.map(r=>r.viewer_id)]).size>50){e.target.checked=false;status('#audience-status','errorAudienceBatchLimit');return;}rows.forEach(r=>checked.set(r.viewer_id,r));}else rows.forEach(r=>checked.delete(r.viewer_id));render();});
  $('#audience-selection-clear').addEventListener('click',()=>{checked.clear();render();});
  function pending(dialog,isBusy,isDirty){
    const guard=e=>{if(isBusy()||isDirty()&&!confirm(t('formDiscard'))){e.preventDefault();e.stopImmediatePropagation();}};
    dialog.addEventListener('cancel',guard);dialog.addEventListener('click',e=>{if(e.target.closest('[data-close-dialog]'))guard(e);},true);
  }
  function lock(selector,value){$(selector).setAttribute('aria-busy',String(value));$(selector).querySelectorAll('input,textarea,button').forEach(n=>n.disabled=value);}
  pending($('#audience-create-dialog'),()=>creating,()=>Boolean($('#audience-create-email').value||$('#audience-create-name').value));
  pending($('#audience-batch-dialog'),()=>batchBusy,()=>Boolean($('#audience-batch-reason').value||$('#audience-batch-tags').value));
  pending($('#audience-tag-dialog'),()=>tagBusy,()=>Boolean(editingTag&&$('#audience-tag-name').value!==editingTag.name));
  $('#audience-create').addEventListener('click',()=>{$('#audience-create-form').reset();status('#audience-create-status');$('#audience-create-dialog').showModal();$('#audience-create-email').focus();});
  $('#audience-create-form').addEventListener('submit',async e=>{
    e.preventDefault();if(creating)return;creating=true;lock('#audience-create-dialog',true);status('#audience-create-status','savingPageSettings');
    try{const row=await request('/api/audience/create',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:$('#audience-create-email').value,name:$('#audience-create-name').value})});$('#audience-create-dialog').close();const fresh=await load();status('#audience-status',fresh?'audienceSaved':'aoSavedStale');await openDetail(row.viewer_id);}
    catch(e){status('#audience-create-status','',e.message);}finally{creating=false;lock('#audience-create-dialog',false);}
  });
  $('#audience-remove').addEventListener('click',async()=>{
    if(detailBusy||!selected.version||!confirm(t('aoRemoveHint')))return;detailBusy=true;detail();
    try{await request(path()+'/remove',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:selected.version})});checked.delete(selected.viewer_id);dirty=false;$('#audience-detail-dialog').close();const fresh=await load();status('#audience-status',fresh?'aoRemoved':'aoSavedStale');}
    catch(e){status('#audience-detail-status','',e.message);}finally{detailBusy=false;if($('#audience-detail-dialog').open)detail();}
  });
  document.querySelectorAll('[data-audience-batch]').forEach(b=>b.addEventListener('click',()=>{
    if(!checked.size)return;batchDraft={action:b.dataset.audienceBatch,items:[...checked.values()].map(r=>({viewer_id:r.viewer_id,version:r.version})),names:[...checked.values()].map(r=>r.name||r.email)};
    $('#audience-batch-title').textContent=t(batchKeys[batchDraft.action]);$('#audience-batch-list').replaceChildren(...batchDraft.names.map(n=>node('li',n)));$('#audience-batch-form').reset();status('#audience-batch-status');
    const access=['block','unblock'].includes(batchDraft.action);for(const id of ['reason','tags']){const input=$('#audience-batch-'+id);input.hidden=id==='reason'?!access:access;input.previousElementSibling.hidden=input.hidden;input.required=!input.hidden;}
    $('#audience-batch-dialog').showModal();$(access?'#audience-batch-reason':'#audience-batch-tags').focus();
  }));
  $('#audience-batch-form').addEventListener('submit',async e=>{
    e.preventDefault();if(batchBusy||!batchDraft)return;batchBusy=true;lock('#audience-batch-dialog',true);status('#audience-batch-status','savingPageSettings');
    const access=['block','unblock'].includes(batchDraft.action);
    try{await request('/api/audience/batch',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:batchDraft.action,items:batchDraft.items,reason:access?$('#audience-batch-reason').value:'',tags:access?[]:$('#audience-batch-tags').value.split(',').map(t=>t.trim()).filter(Boolean)})});checked.clear();$('#audience-batch-dialog').close();const fresh=await load();status('#audience-status',fresh?'audienceSaved':'aoSavedStale');}
    catch(e){status('#audience-batch-status','',e.message);}finally{batchBusy=false;lock('#audience-batch-dialog',false);}
  });
  function renderTags(){
    $('#audience-tag-list').replaceChildren(...tagRows.map(tag=>{
      const row=node('article','','audience-row'),text=node('div');text.append(node('h3',tag.name),node('p',t('aoTagCount',{count:tag.count})));
      const list=node('a',t('aoViewPeople'),'text-button');list.href='/audience?tag='+encodeURIComponent(tag.name);
      const actions=node('div','','audience-actions'),rename=action(t('aoTagRename'),()=>{editingTag=tag;$('#audience-tag-name').value=tag.name;status('#audience-tag-edit-status');$('#audience-tag-dialog').showModal();$('#audience-tag-name').focus();});
      const remove=action(t('aoTagDelete'),async()=>{if(tagBusy||!confirm(t('aoTagDeleteConfirm',{name:tag.name})))return;try{tagBusy=true;renderTags();const value=await request('/api/audience/tags/delete',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:tag.id,version:tag.version})});tagRows=value.items;status('#audience-tag-status','audienceSaved');}catch(e){status('#audience-tag-status','',e.message);}finally{tagBusy=false;renderTags();}});
      rename.className=remove.className='text-button';rename.disabled=remove.disabled=tagBusy;actions.append(rename,remove);row.append(text,list,actions);return row;
    }));if(!tagRows.length)$('#audience-tag-list').append(node('p',t('aoNoTags'),'empty'));
    $('#audience-tag-create').querySelectorAll('input,button').forEach(n=>n.disabled=tagBusy);
  }
  async function loadTags(){if(tagBusy)return;tagBusy=true;renderTags();status('#audience-tag-status','columnLoading');try{tagRows=(await request('/api/audience/tags')).items;status('#audience-tag-status');}catch(e){status('#audience-tag-status','',e.message);}finally{tagBusy=false;renderTags();}}
  $('#audience-tag-refresh').addEventListener('click',loadTags);
  $('#audience-tag-create').addEventListener('submit',async e=>{
    e.preventDefault();if(tagBusy)return;tagBusy=true;const input=e.target.elements.name,name=input.value;renderTags();try{tagRows=(await request('/api/audience/tags/create',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name})})).items;input.value='';status('#audience-tag-status','audienceSaved');}catch(e){status('#audience-tag-status','',e.message);}finally{tagBusy=false;renderTags();}
  });
  $('#audience-tag-form').addEventListener('submit',async e=>{
    e.preventDefault();if(tagBusy||!editingTag)return;tagBusy=true;lock('#audience-tag-dialog',true);try{tagRows=(await request('/api/audience/tags/rename',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id:editingTag.id,version:editingTag.version,name:$('#audience-tag-name').value})})).items;editingTag=null;$('#audience-tag-dialog').close();status('#audience-tag-status','audienceSaved');}catch(e){status('#audience-tag-edit-status','',e.message);}finally{tagBusy=false;lock('#audience-tag-dialog',false);renderTags();}
  });
  window.addEventListener('qrveo-ready',()=>load());I18n.subscribe(()=>{if(view==='audience'){render();renderTags();if($('#audience-detail-dialog').open)detail();if(batchDraft)$('#audience-batch-title').textContent=t(batchKeys[batchDraft.action]);}});
})();

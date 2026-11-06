(() => {
  let rows=[], next=null, total=0, pending=0, loaded=false, busy=false, selected=new Map(), filters=new URLSearchParams();
  let current=null, detailId=null, detailBusy=false, decision=null, saving=false;
  const reviewing=new URLSearchParams(location.search).get('pane')==='review';
  const date=n=>new Intl.DateTimeFormat(I18n.locale,{dateStyle:'medium',timeStyle:'short'}).format(new Date(n*1000));
  const permitted=()=>view==='audience'&&reviewing&&me?.kind==='registered'&&can('manage_content');
  const canApprove=row=>row.state==='pending'&&!row.blocked&&!row.archived&&row.page_state==='published'&&row.mode==='approval';
  const message=(selector,key='',error='',args={})=>{const el=$(selector);el.textContent=error||(key?t(key,args):'');if(key&&!error){el.dataset.i18n=key;for(const [name,value] of Object.entries(args))el.dataset['i18nArg'+name[0].toUpperCase()+name.slice(1)]=String(value);}else delete el.dataset.i18n;};
  if(view==='audience'){
    const tagging=new URLSearchParams(location.search).get('pane')==='tags';
    $('#audience-people-panel').hidden=reviewing||tagging;$('#request-queue-panel').hidden=!reviewing;
    $(reviewing?'#audience-review-tab':tagging?'#audience-tags-tab':'#audience-people-tab').setAttribute('aria-current','page');
    if(reviewing){$('#view-audience').classList.add('queue-active');$('#view-audience .page-head h1').dataset.i18n='queueTitle';$('#view-audience .page-head p').dataset.i18n='queueIntro';I18n.apply();}
    $('#queue-filter-disclosure').open=false;
  }
  function render(){
    const state=filters.get('state')||'pending',extra=[...filters].filter(([key,value])=>key!=='state'&&value.trim()).length;
    $('#queue-filter-disclosure summary').textContent=t('queueFilters')+' · '+t(state==='all'?'viewerAllStates':'viewerState_'+state)+(extra?' · '+t('queueFilterCount',{count:extra}):'');
    $('#queue-count').textContent=loaded?t('queueCount',{count:total,pending}):'—';
    $('#queue-selected').textContent=t('queueSelected',{count:selected.size});
    $('#queue-selected').hidden=!selected.size;
    $('#queue-list').setAttribute('aria-busy',String(busy));$('#queue-list').replaceChildren();
    for(const row of rows){
      const item=node('article','','audience-row queue-row'),check=node('label','','queue-check'),input=document.createElement('input');
      input.type='checkbox';input.checked=selected.has(row.id);input.disabled=busy||saving||row.state!=='pending'||selected.size>=50&&!input.checked;
      input.setAttribute('aria-label',t('queueSelect',{email:row.email,column:row.title}));
      input.addEventListener('change',()=>{if(input.checked)selected.set(row.id,row);else selected.delete(row.id);render();});check.append(input);
      const identity=node('div');identity.append(node('h3',row.email),node('p',row.title),node('p',row.template_title?`${row.template_title} · v${row.template_version}`:t('queueNoTemplate')));
      const facts=node('div');facts.append(node('p',t('viewerState_'+row.state)),node('p',date(row.updated_at)));
      if(row.blocked)facts.append(node('p',t('audienceBlocked')));
      if(row.archived||row.page_state!=='published'||row.mode!=='approval')facts.append(node('p',t('queueUnavailable')));
      const open=action(t('queueDetail'),()=>openDetail(row.id));open.className='text-button';open.disabled=busy||saving;
      item.append(check,identity,facts,open);$('#queue-list').append(item);
    }
    if(!rows.length)$('#queue-list').append(node('p',t(busy?'queueLoading':loaded?'queueEmpty':'queueLoadHint'),'library-note'));
    $('#queue-filters').querySelectorAll('input,select,button').forEach(n=>n.disabled=busy||saving);
    $('#queue-refresh').disabled=$('#queue-more').disabled=busy||saving;$('#queue-more').hidden=!next;
    $('#queue-clear').disabled=busy||saving||!selected.size;
    for(const id of ['queue-clear','queue-approve','queue-reject'])$('#'+id).hidden=!selected.size;
    $('#queue-approve').disabled=busy||saving||!selected.size||[...selected.values()].some(r=>!canApprove(r));
    $('#queue-reject').disabled=busy||saving||!selected.size;
    const candidates=rows.filter(r=>r.state==='pending').slice(0,50),all=candidates.length&&candidates.every(r=>selected.has(r.id));
    $('#queue-select-visible').checked=Boolean(all);$('#queue-select-visible').indeterminate=!all&&candidates.some(r=>selected.has(r.id));
    $('#queue-select-visible').disabled=busy||saving||!candidates.length;
  }
  async function load(more=false){
    if(!permitted()||busy)return;busy=true;render();message('#queue-status','queueLoading');
    try{const q=new URLSearchParams(filters);if(more&&next)q.set('before',next);const result=await request('/api/viewer-requests?'+q);
      rows=more?[...rows,...result.items]:result.items;next=result.next_before;total=result.total;pending=result.pending;loaded=true;message('#queue-status');return true;
    }catch(e){message('#queue-status','',e.message);return false;}finally{busy=false;render();}
  }
  function detail(){
    const body=$('#queue-detail-body');body.replaceChildren();$('#queue-detail-actions').replaceChildren();$('#queue-detail-reload').disabled=detailBusy||saving;
    if(!current)return;
    body.append(node('h3',current.email),node('p',current.title),node('p',t('viewerState_'+current.state)+' · '+date(current.updated_at)));
    const values=node('dl');for(const [label,value] of [['viewerApplicationMessage',current.message||'—'],['viewerReviewReason',current.reason||'—'],['viewerConsentAt',date(current.consent_at)]])values.append(node('dt',t(label)),node('dd',value));body.append(values);
    if(current.form?.template_id)body.append(node('p',`${current.form.title} · v${current.form.template_version}`),PublicForms.details(current.form,current.answers));
    if(current.blocked)body.append(node('p',t('audienceBlocked')));
    if(current.archived||current.page_state!=='published'||current.mode!=='approval')body.append(node('p',t('queueUnavailable')));
    if(!current.archived){const link=node('a',t('audienceReview'));link.href='/columns?edit='+encodeURIComponent(current.page_id)+'&review=1';body.append(link);}
    for(const name of current.state==='pending'?['approve','reject']:current.state==='approved'?['revoke']:[]){const button=action(t('viewerAction_'+name),()=>confirmReview(name,[current]));button.className='text-button';button.disabled=detailBusy||saving||name==='approve'&&!canApprove(current);$('#queue-detail-actions').append(button);}
    body.append(node('h3',t('viewerRecentEvents')));
    for(const event of current.events){const li=node('div','','viewer-event');li.append(node('strong',t('viewerState_'+event.action)),node('p',date(event.created_at)+' · '+(event.actor||t('viewerActorSelf'))));if(event.note)li.append(node('p',event.note));
      if(event.details?.form?.template_id)li.append(node('p',`${event.details.form.title} · v${event.details.form.template_version}`),PublicForms.details(event.details.form,event.details.answers));body.append(li);}
  }
  async function openDetail(id){
    current=null;detailId=id;detailBusy=true;if(!$('#queue-detail-dialog').open)$('#queue-detail-dialog').showModal();detail();message('#queue-detail-status','queueLoading');
    try{current=await request('/api/viewer-requests/'+id);message('#queue-detail-status');}
    catch(e){message('#queue-detail-status','',e.message);}finally{detailBusy=false;detail();}
  }
  function renderDecision(){
    if(!decision)return;$('#queue-confirm-title').textContent=t('viewerAction_'+decision.action)+' · '+decision.rows.length;
    $('#queue-confirm-list').replaceChildren(...decision.rows.map(r=>node('li',r.email+' · '+r.title)));
  }
  function confirmReview(actionName,items){
    decision={action:actionName,rows:items};$('#queue-reason').value='';$('#queue-reason').required=actionName!=='approve';message('#queue-confirm-status');renderDecision();$('#queue-confirm-dialog').showModal();
  }
  function discardSelection(){if(selected.size&&!confirm(t('queueDiscardSelection')))return false;selected.clear();return true;}
  $('#queue-filters').addEventListener('submit',e=>{e.preventDefault();if(!discardSelection())return;filters=new URLSearchParams(new FormData(e.target));if(matchMedia('(max-width:600px)').matches)$('#queue-filter-disclosure').open=false;load();});
  $('#queue-refresh').addEventListener('click',()=>{if(discardSelection())load();});$('#queue-more').addEventListener('click',()=>load(true));
  $('#queue-clear').addEventListener('click',()=>{selected.clear();render();});
  $('#queue-select-visible').addEventListener('change',e=>{if(e.target.checked){for(const row of rows.filter(r=>r.state==='pending')){if(selected.size>=50)break;selected.set(row.id,row);}}else rows.forEach(r=>selected.delete(r.id));render();});
  for(const name of ['approve','reject'])$('#queue-'+name).addEventListener('click',()=>confirmReview(name,[...selected.values()]));
  $('#queue-detail-reload').addEventListener('click',()=>{if(detailId)openDetail(detailId);});
  $('#queue-confirm-form').addEventListener('submit',async e=>{
    e.preventDefault();if(saving||!decision)return;saving=true;$('#queue-confirm-form').querySelectorAll('button,textarea').forEach(n=>n.disabled=true);render();detail();message('#queue-confirm-status','savingPageSettings');
    try{const value=await request('/api/viewer-requests/review',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({items:decision.rows.map(r=>({id:r.id,version:r.version})),action:decision.action,reason:$('#queue-reason').value})});
      $('#queue-reason').value='';$('#queue-confirm-dialog').close();if($('#queue-detail-dialog').open)$('#queue-detail-dialog').close();selected.clear();rows=[];next=null;loaded=false;const refreshed=await load();message('#queue-status',refreshed?'queueSaved':'queueSavedStale','',{count:value.updated});
    }catch(err){message('#queue-confirm-status','',err.message);}finally{saving=false;$('#queue-confirm-form').querySelectorAll('button,textarea').forEach(n=>n.disabled=false);render();detail();}
  });
  for(const id of ['queue-confirm-dialog','queue-detail-dialog']){
    const blocked=()=>saving||detailBusy||id==='queue-confirm-dialog'&&$('#queue-reason').value&&!confirm(t('formDiscard'));
    $('#'+id).addEventListener('cancel',e=>{if(blocked())e.preventDefault();});
    $('#'+id).addEventListener('click',e=>{if(e.target.closest('[data-close-dialog]')&&blocked()){e.preventDefault();e.stopImmediatePropagation();}},true);
  }
  $('#queue-clear-filters').onclick=()=>{if(busy||!discardSelection())return;$('#queue-filters').reset();$('#queue-filters [name=page_id]').value='';filters=new URLSearchParams();load();};
  window.addEventListener('qrveo-ready',async()=>{if(!permitted())return;
    const params=new URLSearchParams(location.search);for(const key of ['template_id','page_id','template_version','state'])if(params.has(key)){filters.set(key,params.get(key));const field=$('#queue-filters [name='+key+']');if(field)field.value=params.get(key);}
    try{const templates=await request('/api/form-templates'),select=$('#queue-filters [name=template_id]');for(const r of templates){const o=node('option',r.name+' · '+r.title);o.value=r.template_id;select.append(o);}const wanted=filters.get('template_id');if(wanted&&!templates.some(r=>r.template_id===wanted)){const o=node('option',t('errorTemplateMissing'));o.value=wanted;select.append(o);}select.value=wanted||'';}catch(e){message('#queue-status','',e.message);return;}load();
  });I18n.subscribe(()=>{if(view==='audience'){render();detail();renderDecision();}});
})();

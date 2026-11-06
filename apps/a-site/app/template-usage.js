(() => {
  if(view!=='templates')return;
  let templates=[],columns=[],records=[],columnNext=null,recordNext=null,columnTotal=null,recordTotal=null,busy=false,filters=new URLSearchParams({purpose:'application',state:'all'}),loaded=false;
  const id=()=>$('#tu-template').value;
  const date=value=>{if(!value)return '—';const d=new Date(typeof value==='number'?value*1000:value.replace(' ','T')+'Z');return Number.isNaN(d.valueOf())?'—':new Intl.DateTimeFormat(I18n.locale,{dateStyle:'medium',timeStyle:'short'}).format(d);};
  const queueLink=page=>'/audience?'+new URLSearchParams({pane:'review',state:'all',template_id:id(),...(page?{page_id:page}:{})});
  function link(href,key){const a=node('a',t(key));a.href=href;return a;}
  function controls(){
    $('#tu-content').querySelectorAll('input,select,button').forEach(n=>n.disabled=busy||!templates.length);
    $('#tu-refresh').disabled=busy; // Retry is available even if the initial template request failed.
    $('#tu-columns-more').hidden=!columnNext;$('#tu-records-more').hidden=!recordNext;
  }
  function render(){
    const current=templates.find(r=>r.template_id===id());$('#tu-current').textContent=current?current.title+' · v'+current.template_version:loaded?t('tuEmpty'):'';
    $('#tu-column-count').textContent=columnTotal===null?'—':t('cmCount',{count:columnTotal});$('#tu-record-count').textContent=recordTotal===null?'—':t('tuCount',{count:recordTotal});
    const list=$('#tu-columns');list.replaceChildren();
    if(columnTotal===0)list.append(node('p',t('tuNoColumns')));
    for(const r of columns){const row=node('article','','management-row');row.append(node('span','↳'));const info=node('div');info.append(node('h3',r.title),node('p',r.archived_at?t('tuArchived'):t(r.state)));
      for(const [key,b] of Object.entries(r.bindings))info.append(node('p',t('tu_'+key)+' · v'+b.version+' · '+t(b.enabled?'tuEnabled':'tuDisabled')));
      if(!Object.keys(r.bindings).length)info.append(node('p',t('tuHistorical')));
      info.append(node('p',t('tuAssociationCounts',{applications:r.applications,contacts:r.contacts,attempts:r.attempts})));
      const actions=node('div','','management-actions');if(!r.archived_at)actions.append(link('/columns?edit='+encodeURIComponent(r.id),'edit'));if(r.applications)actions.append(link(queueLink(r.id),'tuReview'));row.append(info,actions);list.append(row);
    }
    const target=$('#tu-records');target.replaceChildren();if(recordTotal===0)target.append(node('p',t('tuNoRecords')));
    for(const r of records){const el=node('details','','management-record'),purpose=filters.get('purpose');el.append(node('summary',(r.email||r.name||t('tuContact'))+' · '+(r.current_title||r.title)+' · '+(purpose==='application'?t('viewerState_'+r.state):purpose==='contact'?t('columnResponse_'+r.status):t('tuAttempt'))));
      el.append(node('p',date(r.consent_at||r.created_at||r.updated_at)));
      if(r.form?.template_id)el.append(node('p',r.form.title+' · v'+r.form.template_version),PublicForms.details(r.form,r.answers||{}));
      else if(r.template_title)el.append(node('p',r.template_title+' · v'+r.template_version));
      if(r.message)el.append(node('p',r.message));
      if(purpose==='application')el.append(link(queueLink(r.page_id),'tuReview'));
      else if(purpose==='contact'&&!r.archived_at)el.append(link('/columns?edit='+encodeURIComponent(r.page_id)+'&responses=1','tuOpenContact'));
      target.append(el);
    }controls();
  }
  function states(reset=false){
    const select=$('#tu-record-filters [name=state]'),purpose=$('#tu-record-filters [name=purpose]').value,old=reset?'all':select.value||'all';select.replaceChildren();
    for(const s of purpose==='application'?['all','pending','approved','rejected','revoked','withdrawn']:purpose==='contact'?['all','new','contacted']:['all']){const o=node('option',t(s==='all'?'viewerAllStates':purpose==='application'?'viewerState_'+s:'columnResponse_'+s));o.value=s;select.append(o);}select.value=[...select.options].some(o=>o.value===old)?old:'all';
  }
  async function load(kind='all',more=false){
    if(busy||!id())return;busy=true;controls();$('#tu-status').textContent=t('queueLoading');
    const jobs=[];
    if(kind==='all'||kind==='columns')jobs.push(['columns',request('/api/form-templates/'+encodeURIComponent(id())+'/columns'+(more&&columnNext?'?before='+encodeURIComponent(columnNext):''))]);
    if(kind==='all'||kind==='records'){const q=new URLSearchParams(filters);if(more&&recordNext)q.set('before',recordNext);jobs.push(['records',request('/api/form-templates/'+encodeURIComponent(id())+'/records?'+q)]);}
    const results=await Promise.allSettled(jobs.map(([,job])=>job)),errors=[];
    results.forEach((result,i)=>{if(result.status==='rejected'){errors.push(result.reason.message);return;}const d=result.value;if(jobs[i][0]==='columns'){columns=more?[...columns,...d.items]:d.items;columnTotal=d.total;columnNext=d.next_before;}else{records=more?[...records,...d.items]:d.items;recordTotal=d.total;recordNext=d.next_before;}});
    busy=false;$('#tu-status').textContent=errors.join(' · ');render();
  }
  function reset(){columns=[];records=[];columnNext=null;recordNext=null;columnTotal=null;recordTotal=null;render();}
  async function initialize(){
    if(busy)return;busy=true;controls();$('#tu-status').textContent=t('queueLoading');const previous=id();
    try{templates=await request('/api/form-templates');loaded=true;const select=$('#tu-template');select.replaceChildren(...templates.map(r=>{const o=node('option',r.name+' · '+r.title+' · v'+r.template_version);o.value=r.template_id;return o;}));
      const wanted=previous||new URLSearchParams(location.search).get('template');if(wanted&&templates.some(r=>r.template_id===wanted))select.value=wanted;
      else if(wanted){select.value='';$('#tu-status').textContent=t('errorTemplateMissing');busy=false;reset();return;}
      reset();$('#tu-status').textContent='';busy=false;if(id())await load();else render();
    }catch(e){$('#tu-status').textContent=e.message;busy=false;controls();}
  }
  $('#tu-template').onchange=()=>{reset();load();};$('#tu-refresh').onclick=initialize;
  $('#tu-record-filters [name=purpose]').onchange=()=>states(true);
  $('#tu-record-filters').onsubmit=e=>{e.preventDefault();filters=new URLSearchParams(new FormData(e.target));records=[];recordNext=null;recordTotal=null;render();load('records');};
  $('#tu-columns-more').onclick=()=>load('columns',true);$('#tu-records-more').onclick=()=>load('records',true);
  window.addEventListener('qrveo-ready',()=>{const permitted=me?.kind==='registered'&&can('manage_content');$('#tu-denied').hidden=permitted;$('#tu-content').hidden=!permitted;if(permitted){states();initialize();}});
  I18n.subscribe(()=>{states();render();});
})();

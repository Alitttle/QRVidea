(() => {
  // Extend the column workspace without adding another main navigation item.
  if(view==='columns'){
    const nav=node('nav','','management-links');
    for(const [href,key] of [['/column-manager','cmTitle'],['/templates','tuTitle']]){const a=node('a');a.href=href;a.dataset.i18n=key;nav.append(a);}
    $('#view-pages .page-head').after(nav);I18n.apply();
  }
  if(view!=='column-manager')return;
  let rows=[],next=null,total=0,loaded=false,busy=false,saving=false,preview=null,filters=new URLSearchParams(),selected=new Map();
  const edit=()=>can('edit'),publish=()=>can('publish');
  const post=body=>request('/api/columns/batch',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const message=(key='',error='',args={})=>{$('#cm-status').textContent=error||(key?t(key,args):'');};
  const state=s=>t(s);
  function controls(){
    $('#cm-bulk').hidden=!edit()&&!publish();
    $('#cm-selected').textContent=t('queueSelected',{count:selected.size});
    $('#cm-clear').disabled=!selected.size||busy;$('#cm-preview').disabled=!selected.size||busy;
    $('#cm-refresh').disabled=busy;$('#cm-more').disabled=busy;
    $('#cm-filters').querySelectorAll('input,select,button').forEach(n=>n.disabled=busy);
    for(const id of ['cm-action','cm-category','cm-select-visible'])$('#'+id).disabled=busy;
    $('#cm-select-visible').checked=rows.length>0&&rows.every(r=>selected.has(r.id));
    $('#cm-select-visible').indeterminate=rows.some(r=>selected.has(r.id))&&!$('#cm-select-visible').checked;
    $('#cm-category-label').hidden=$('#cm-action').value!=='category';
  }
  function render(){
    $('#cm-count').textContent=loaded?t('cmCount',{count:total}):'—';
    $('#cm-filter-disclosure summary').textContent=t('queueFilters')+([...filters].some(([,v])=>v&&v!=='all')?' · '+t('cmFiltered'):'');
    const list=$('#cm-list');list.replaceChildren();
    if(loaded&&!rows.length)list.append(node('p',t('cmEmpty')));
    for(const row of rows){
      const item=node('article','','management-row'),check=document.createElement('input');check.type='checkbox';check.checked=selected.has(row.id);check.disabled=busy||!edit()&&!publish();check.setAttribute('aria-label',t('cmSelect',{title:row.title}));
      check.onchange=()=>{if(check.checked){if(selected.size>=50){check.checked=false;message('errorQueueSelection');return;}selected.set(row.id,row);}else selected.delete(row.id);controls();};
      const info=node('div');info.append(node('h3',row.title),node('p',state(row.state)+' · '+t('cmVideos',{count:row.videos})),node('p',t('cmCategory')+': '+(row.column_category||t('cmUncategorized'))));
      const actions=node('div','','management-actions');if(edit()){const a=node('a',t('edit'));a.href='/columns?edit='+encodeURIComponent(row.id);actions.append(a);}
      const target=node('label','','management-select');target.append(check);item.append(target,info,actions);list.append(item);
    }
    $('#cm-more').hidden=!next;controls();
  }
  function facets(selector,values,value){
    const select=$(selector);select.replaceChildren();for(const v of ['',...new Set([...values,...(value?[value]:[])])]){const o=node('option',v||t('viewerAllStates'));o.value=v;select.append(o);}select.value=value||'';
  }
  async function load(more=false){
    if(busy)return false;busy=true;render();message('queueLoading');
    try{const query=new URLSearchParams(filters);if(more&&next)query.set('before',next);const data=await request('/api/columns?'+query);rows=more?[...rows,...data.items]:data.items;next=data.next_before;total=data.total;loaded=true;
      facets('#cm-filters [name=category]',data.categories,filters.get('category'));facets('#cm-filters [name=video_category]',data.video_categories,filters.get('video_category'));
      $('#cm-categories').replaceChildren(...data.categories.map(v=>{const o=node('option');o.value=v;return o;}));message();return true;
    }catch(e){message('',e.message);return false;}finally{busy=false;render();}
  }
  function discard(){if(selected.size&&!confirm(t('queueDiscardSelection')))return false;selected.clear();return true;}
  function previewList(){
    if(!preview)return;$('#cm-confirm-title').textContent=t('cmAction_'+preview.body.action)+' · '+preview.items.length;
    $('#cm-publish-note').hidden=preview.body.action!=='publish';$('#cm-confirm-list').replaceChildren(...preview.items.map(row=>{
      const el=node('article','','management-record');el.append(node('strong',row.title));
      el.append(node('p',preview.body.action==='category'?(row.from_category||t('cmUncategorized'))+' → '+(row.to_category||t('cmUncategorized')):state(row.from_state)+' → '+state(row.to_state)));
      if(preview.body.action==='publish')el.append(node('p',t('cmVideos',{count:row.videos})),node('p',t('viewerMode_'+row.old_mode)+' → '+t('viewerMode_'+row.new_mode)));
      if(preview.body.action==='resume')el.append(node('p',t('cmResumeNote')));return el;
    }));
  }
  $('#cm-filters').onsubmit=e=>{e.preventDefault();if(busy||!discard())return;filters=new URLSearchParams(new FormData(e.target));if(matchMedia('(max-width:600px)').matches)$('#cm-filter-disclosure').open=false;load();};
  $('#cm-refresh').onclick=()=>{if(!busy&&discard())load();};$('#cm-more').onclick=()=>load(true);
  $('#cm-clear').onclick=()=>{selected.clear();render();};$('#cm-action').onchange=controls;
  $('#cm-select-visible').onchange=e=>{if(e.target.checked){for(const r of rows){if(selected.size>=50)break;selected.set(r.id,r);}}else rows.forEach(r=>selected.delete(r.id));render();};
  $('#cm-preview').onclick=async()=>{
    if(busy||!selected.size)return;busy=true;render();message('queueLoading');
    const body={phase:'preview',action:$('#cm-action').value,category:$('#cm-action').value==='category'?$('#cm-category').value:'',items:[...selected.values()].map(({id,token})=>({id,token}))};
    try{const result=await post(body);preview={body,items:result.items};previewList();$('#cm-confirm-status').textContent='';$('#cm-confirm-dialog').showModal();message();}catch(e){message('',e.message);}finally{busy=false;render();}
  };
  $('#cm-apply').onclick=async()=>{
    if(saving||!preview)return;saving=true;busy=true;$('#cm-confirm-dialog').querySelectorAll('button').forEach(b=>b.disabled=true);controls();$('#cm-confirm-status').textContent=t('savingPageSettings');
    try{const result=await post({...preview.body,phase:'apply'});$('#cm-confirm-dialog').close();preview=null;selected.clear();rows=[];next=null;loaded=false;busy=false;const ok=await load();message(ok?'cmSaved':'cmSavedStale','',{count:result.updated});}
    catch(e){$('#cm-confirm-status').textContent=e.message;}finally{saving=false;busy=false;$('#cm-confirm-dialog').querySelectorAll('button').forEach(b=>b.disabled=false);render();}
  };
  $('#cm-confirm-dialog').addEventListener('cancel',e=>{if(saving)e.preventDefault();});
  $('#cm-confirm-dialog').addEventListener('click',e=>{if(saving&&e.target.closest('[data-close-dialog]')){e.preventDefault();e.stopImmediatePropagation();}},true);
  window.addEventListener('qrveo-ready',()=>{
    const allowed=me?.kind==='registered';$('#cm-denied').hidden=allowed;$('#cm-content').hidden=!allowed;if(!allowed)return;
    for(const name of ['category','publish','pause','resume'])if(name==='category'?edit():publish()){const o=node('option',t('cmAction_'+name));o.value=name;$('#cm-action').append(o);}
    load();
  });
  I18n.subscribe(()=>{for(const o of $('#cm-action').options)o.textContent=t('cmAction_'+o.value);render();previewList();for(const s of $('#cm-filters').querySelectorAll('select[name=category],select[name=video_category]'))if(s.options.length)s.options[0].textContent=t('viewerAllStates');});
})();

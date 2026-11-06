(() => {
  let templates=[], current=null, fields=[], dirty=false, busy=false, history=[], older=null;
  const status=(key,error=null)=>{const n=$('#form-template-status');n.textContent=error||t(key);if(error)delete n.dataset.i18n;else n.dataset.i18n=key;};
  const post=(url,body)=>request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  const button=(key,run)=>{const n=action(t(key),run);n.className='text-button';return n;};
  function collect() {
    fields=fields.map((field,i)=>({key:field.key,label:$(`#template-label-${i}`).value,type:$(`#template-type-${i}`).value,required:$(`#template-required-${i}`).checked,options:$(`#template-type-${i}`).value==='select'?$(`#template-options-${i}`).value.split('\n').map(s=>s.trim()).filter(Boolean):[]}));
  }
  function rows() {
    const list=$('#form-template-fields');list.replaceChildren();
    fields.forEach((field,i)=>{
      const row=node('fieldset','','template-field'),legend=node('legend',t('formFieldNumber',{number:i+1}));row.append(legend);
      const labeled=(key,id,control)=>{const label=node('label',t(key));label.htmlFor=id;control.id=id;row.append(label,control);};
      const label=document.createElement('input');label.value=field.label;label.maxLength=80;label.required=true;labeled('formFieldLabel',`template-label-${i}`,label);
      const type=document.createElement('select');
      for(const kind of ['text','textarea','email','tel','number','select']){const o=document.createElement('option');o.value=kind;o.textContent=t('formType_'+kind);type.append(o);}type.value=field.type;labeled('formFieldType',`template-type-${i}`,type);
      const requiredLabel=node('label','','column-check'),required=document.createElement('input');required.type='checkbox';required.id=`template-required-${i}`;required.checked=field.required;requiredLabel.append(required,node('span',t('columnRequired')));row.append(requiredLabel);
      const options=document.createElement('textarea');options.rows=3;options.maxLength=2500;options.value=field.options.join('\n');labeled('formOptions',`template-options-${i}`,options);options.hidden=field.type!=='select';options.previousElementSibling.hidden=options.hidden;options.required=!options.hidden;
      type.addEventListener('change',()=>{options.hidden=type.value!=='select';options.previousElementSibling.hidden=options.hidden;options.required=!options.hidden;});
      const controls=node('div','','column-extra-actions');
      const move=direction=>{collect();const j=i+direction;[fields[i],fields[j]]=[fields[j],fields[i]];dirty=true;rows();};
      const up=button('moveEarlier',()=>move(-1)),down=button('moveLater',()=>move(1)),remove=button('remove',()=>{collect();fields.splice(i,1);dirty=true;rows();});
      up.disabled=i===0;down.disabled=i===fields.length-1;remove.disabled=fields.length===1;controls.append(up,down,remove);row.append(controls);list.append(row);
    });$('#form-field-add').disabled=fields.length>=12;
  }
  function definition(value=null) {
    $('#form-template-name').value=value?.name||'';$('#form-template-title').value=value?.title||'';$('#form-template-notice').value=value?.notice||'';
    fields=structuredClone(value?.fields||[{key:'name',label:t('columnField_name'),type:'text',required:true,options:[]}]);dirty=false;rows();
  }
  function options() {
    const select=$('#form-template-select');select.replaceChildren();const blank=document.createElement('option');blank.value='';blank.textContent=t('formNew');select.append(blank);
    for(const template of templates){const o=document.createElement('option');o.value=template.template_id;o.textContent=`${template.name} · v${template.template_version}`;select.append(o);}select.value=current?.template_id||'';
    let usage=$('#template-usage-open');if(!usage){usage=node('a','','text-button');usage.id='template-usage-open';select.after(usage);}usage.textContent=t('tuTitle');usage.hidden=!current?.template_id;usage.href='/templates?template='+encodeURIComponent(current?.template_id||'');
  }
  function historyPreview() {
    const entry=history.find(h=>String(h.template_version)===$('#form-history-select').value),container=$('#form-history-preview');container.replaceChildren();if(!entry)return;
    PublicForms.render(container,{...entry,enabled:true});container.append(node('p',entry.notice,'library-note'));container.querySelectorAll('input,textarea,select').forEach(n=>n.disabled=true);
  }
  async function loadHistory(more=false) {
    if(!current)return;
    const id=current.template_id,data=await request(`/api/form-templates/${id}/versions${more&&older?'?before='+older:''}`);if(id!==current?.template_id)return;
    history=more?[...history,...data.items]:data.items;older=data.next_before;const select=$('#form-history-select'),previous=select.value;select.replaceChildren();
    for(const row of history){const o=document.createElement('option');o.value=row.template_version;o.textContent=`v${row.template_version} · ${new Intl.DateTimeFormat(I18n.locale,{dateStyle:'medium'}).format(new Date(row.created_at*1000))}`;select.append(o);}
    if(more)select.value=previous;$('#form-history-more').hidden=!older;historyPreview();
  }
  function setBusy(value) {busy=value;$('#form-template-dialog').querySelectorAll('input,textarea,select,button').forEach(n=>n.disabled=value);if(!value){rows();historyPreview();}}
  $('#manage-form-templates').addEventListener('click',async()=>{
    $('#form-template-dialog').showModal();setBusy(true);status('columnLoading');
    try{templates=await ColumnExtras.refreshTemplates();current=null;options();definition();$('#form-template-history').hidden=true;status('formStart');}
    catch(e){status('',e.message);}finally{setBusy(false);}
  });
  $('#form-template-editor').addEventListener('input',()=>{dirty=true;status('columnUnsaved');});
  $('#form-template-select').addEventListener('change',async()=>{
    const id=$('#form-template-select').value;if(dirty&&!confirm(t('formDiscard'))){$('#form-template-select').value=current?.template_id||'';return;}
    current=templates.find(t=>t.template_id===id)||null;definition(current);$('#form-template-history').hidden=!current;
    status('formStart');try{await loadHistory();}catch(e){status('',e.message);}
  });
  $('#form-template-new').addEventListener('click',()=>{if(dirty&&!confirm(t('formDiscard')))return;current=null;options();definition();$('#form-template-history').hidden=true;status('formStart');});
  $('#form-field-add').addEventListener('click',()=>{collect();fields.push({key:'f'+crypto.randomUUID().replaceAll('-',''),label:'',type:'text',required:false,options:[]});dirty=true;rows();});
  $('#form-template-editor').addEventListener('submit',async e=>{
    e.preventDefault();if(busy)return;collect();
    const body={name:$('#form-template-name').value,title:$('#form-template-title').value,notice:$('#form-template-notice').value,fields};if(current)body.expected_version=current.template_version;
    setBusy(true);status('savingPageSettings');
    try{
      const saved=await post('/api/form-templates'+(current?`/${current.template_id}/versions`:''),body);
      templates=await ColumnExtras.refreshTemplates();current=saved;options();definition(saved);$('#form-template-history').hidden=false;await loadHistory();status('formVersionSaved');
    }catch(e){status('',e.message);}finally{setBusy(false);}
  });
  $('#form-history-select').addEventListener('change',historyPreview);
  $('#form-history-more').addEventListener('click',()=>loadHistory(true).catch(e=>status('',e.message)));
  $('#form-template-dialog').addEventListener('cancel',e=>{if(busy||dirty&&!confirm(t('formDiscard')))e.preventDefault();});
  $('#form-template-dialog').addEventListener('click',e=>{if(e.target.closest('[data-close-dialog]')&&(busy||dirty&&!confirm(t('formDiscard')))){e.preventDefault();e.stopImmediatePropagation();}},true);
  I18n.subscribe(()=>{if($('#form-template-dialog').open){collect();rows();options();historyPreview();}});
})();

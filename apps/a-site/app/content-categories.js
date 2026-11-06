(() => {
  const copy = {
    catTitle: ['Categorías de contenido', 'Content categories', '内容分类'],
    catIntro: ['Organiza videos y columnas en hasta cuatro niveles.', 'Organize videos and channels in up to four levels.', '用最多四级分类组织视频和专栏。'],
    catNote: ['Los cambios se muestran al guardar y volver a publicar la página vinculada. Los videos añadidos serán públicos en esa página; las columnas conservan sus condiciones de acceso.', 'Save and republish the linked page to show changes. Added videos become public on that page; channels retain their access conditions.', '分类变更需在关联聚合页保存并重新发布后生效。分类中的视频将随聚合页公开，专栏保留自身观看条件。'],
    catEmpty: ['Aún no hay categorías. Crea la primera.', 'No categories yet. Create your first one.', '还没有分类，先创建第一个。'],
    catNew: ['Nueva categoría', 'New category', '新建分类'],
    catChild: ['Añadir subcategoría', 'Add subcategory', '添加子分类'],
    catName: ['Nombre de categoría', 'Category name', '分类名称'],
    catParent: ['Categoría superior', 'Parent category', '上级分类'],
    catRoot: ['Primer nivel', 'Top level', '一级分类'],
    catDescription: ['Descripción', 'Description', '分类说明'],
    catNone: ['Sin portada', 'No cover', '不使用封面'],
    catSave: ['Guardar categoría', 'Save category', '保存分类'],
    catDelete: ['Eliminar categoría', 'Delete category', '删除分类'],
    catDeleteConfirm: ['¿Eliminar “{name}” y sus relaciones? Los archivos y las publicaciones existentes se conservan.', 'Delete “{name}” and its relations? Files and existing publications are preserved.', '删除“{name}”及其分类关联？文件和已有发布版本会保留。'],
    catContents: ['Contenido de esta categoría', 'Content in this category', '本级分类内容'],
    catChoose: ['Seleccionar video o columna', 'Choose video or channel', '选择视频或专栏'],
    catAdd: ['Añadir contenido', 'Add content', '关联内容'],
    catNoContents: ['Sin contenido directo. Añade un video o una columna.', 'No direct content. Add a video or channel.', '本级还没有内容，可关联视频或专栏。'],
    catUp: ['Subir', 'Move up', '上移'], catDown: ['Bajar', 'Move down', '下移'],
    catRemove: ['Quitar relación', 'Remove relation', '解除关联'],
    catUnavailableLabel: ['No disponible', 'Unavailable', '已不可用'],
    catVideo: ['Video', 'Video', '视频'], catColumn: ['Columna', 'Channel', '专栏'], catReady: ['Disponible', 'Available', '可用'],
    catSaved: ['Guardado. Vuelve a publicar las páginas vinculadas para aplicar los cambios.', 'Saved. Republish linked pages to apply changes.', '已保存。关联的聚合页需重新发布后才会更新。'],
    catDiscard: ['¿Descartar los cambios de esta categoría?', 'Discard unsaved category changes?', '放弃当前分类尚未保存的修改？'],
    catMissing: ['La categoría o relación no existe.', 'Category or relation not found.', '分类或关联不存在。'],
    catInvalid: ['Revisa el nombre, los datos y el orden.', 'Check the name, fields and order.', '请检查名称、填写内容和排序。'],
    catConflict: ['Alguien modificó las categorías. Actualiza y revisa antes de guardar de nuevo.', 'Categories changed elsewhere. Refresh and review before saving again.', '分类已在其他窗口变更。请刷新核对后重新保存，当前输入已保留。'],
    catDepth: ['Se permiten hasta cuatro niveles, incluidos los descendientes.', 'Maximum four levels, including descendants.', '分类最多四级，移动时也不能使子分类超过四级。'],
    catCycle: ['Una categoría no puede estar dentro de sí misma o de sus descendientes.', 'A category cannot be placed inside itself or its descendants.', '不能移动到自身或自己的子分类下。'],
    catDuplicate: ['Ya existe ese nombre en el mismo nivel.', 'This name already exists under this parent.', '同一上级下已有同名分类。'],
    catChildren: ['Mueve o elimina primero las subcategorías.', 'Move or delete child categories first.', '请先移动或删除下级分类，再删除本分类。'],
    catCoverError: ['Elige una imagen de tu biblioteca.', 'Choose an image from your library.', '请选择本工作区素材库中的图片。'],
    catCover: ['Portada de la biblioteca', 'Library cover image', '素材库封面'],
    catVideoOnly: ['Solo se admiten videos y columnas.', 'Only videos and channels are supported.', '目前支持关联视频和专栏。'],
    catLimit: ['Se alcanzó el límite local de categorías o contenido.', 'The local category or content limit was reached.', '已达到本地分类或关联内容数量上限。'],
    catUnavailable: ['Hay contenido no disponible. Revisa las relaciones.', 'Some content is unavailable. Review the relations.', '分类中有已不可用的素材，请先修正关联。'],
    catUnpublished: ['Publica las columnas vinculadas antes de guardar la página.', 'Publish linked channels before saving the page.', '请先发布分类中关联的专栏，再保存聚合页。'],
    catRefresh: ['Las categorías cambiaron. Abre el editor, guarda y vuelve a publicar.', 'Categories changed. Open the editor, save and republish.', '分类已有变更，请打开聚合页编辑器，保存后重新发布。'],
    catExpand: ['Abrir subcategorías','Expand subcategories','展开子分类'],
    catCollapse: ['Cerrar subcategorías','Collapse subcategories','收起子分类'],
    catPrevious: ['Anterior','Previous','上一页'], catNext: ['Siguiente','Next','下一页'],
    catPage: ['Página {page} de {pages} · {total} contenidos','Page {page} of {pages} · {total} items','第 {page} / {pages} 页 · 共 {total} 项内容'],
  };
  const locales=['es-MX','en','zh-CN'];
  I18n.extend(Object.fromEntries(locales.map((locale,i)=>[locale,Object.fromEntries(Object.entries(copy).map(([key,value])=>[key,value[i]]))])));
  if (typeof view === 'undefined' || view !== 'categories') return;
  let data={items:[],revision:0}, selected=null, busy=false, dirty=false, creating=true;
  let availableAssets=[], availablePages=[];
  let relations={items:[],total:0,page:1,categoryId:null,revision:0}, expanded=new Set();
  const form=$('#cat-form'), status=$('#cat-status');
  const message=(value='')=>status.textContent=value;
  const discard=()=>!dirty || confirm(t('catDiscard'));
  function optionList(select, entries, fallback) {
    const value=select.value;select.replaceChildren(new Option(fallback,''),...entries.map(([id,name])=>new Option(name,id)));select.value=value;
  }
  function ordered(parent=null, visible=false) {return data.items.filter(row=>row.parent_id===parent).flatMap(row=>[row,...(visible&&!expanded.has(row.id)?[]:ordered(row.id,visible))]);}
  async function relationPage(id, page=1, revision=data.revision) {
    return id?{...await request(`/api/categories/${id}/items?page=${page}&page_size=20&revision=${revision}`),categoryId:id}:{items:[],total:0,page:1,categoryId:null,revision};
  }
  async function select(id, parent=null) {
    if(busy || !discard())return;
    busy=true;render();message(t('loading'));
    try{const result=await relationPage(id);selected=id;relations=result;creating=!id;dirty=false;render(true,parent);message();}
    catch(error){message(error.message);}finally{busy=false;render();$('#cat-name').focus();}
  }
  function render(reset=false,parent=null) {
    const registered=me?.kind==='registered',editable=registered && can('edit');
    $('#cat-content').hidden=!registered;$('#cat-denied').hidden=registered;
    const current=data.items.find(row=>row.id===selected);
    const rows=ordered();
    $('#cat-tree').replaceChildren(...(rows.length?ordered(null,true).map(row=>{
      const entry=node('div','','cat-tree-row');entry.style.setProperty('--cat-level',row.level-1);
      const branch=data.items.some(child=>child.parent_id===row.id);
      if(branch){const toggle=node('button',expanded.has(row.id)?'−':'+','cat-tree-toggle');toggle.type='button';toggle.disabled=busy;toggle.setAttribute('aria-expanded',String(expanded.has(row.id)));toggle.setAttribute('aria-label',t(expanded.has(row.id)?'catCollapse':'catExpand')+' · '+row.name);toggle.onclick=()=>{expanded.has(row.id)?expanded.delete(row.id):expanded.add(row.id);render();};entry.append(toggle);}
      const button=node('button',row.name);button.type='button';button.className='cat-tree-entry';
      button.dataset.categoryId=row.id;button.setAttribute('aria-pressed',String(row.id===selected));button.setAttribute('aria-label',row.path);button.disabled=busy;
      const count=node('span',String(row.item_count),'library-note');button.append(count);button.title=row.path;button.onclick=()=>select(row.id);entry.append(button);return entry;
    }):[node('p',t('catEmpty'),'library-note')]));
    $('#cat-new').disabled=busy||!editable;
    $('#cat-child').hidden=!current||current.level>=4||!editable;$('#cat-child').disabled=busy;
    $('#cat-editor-title').textContent=creating?t('catNew'):current?.path||'';
    optionList($('#cat-parent'),rows.filter(row=>row.id!==selected).map(row=>[row.id,row.path]),t('catRoot'));
    const covers=availableAssets.filter(row=>row.kind==='image'&&!row.deleted_at).map(row=>[row.id,row.name]);
    if(current?.cover_id&&!covers.some(([id])=>id===current.cover_id))covers.push([current.cover_id,t('catUnavailableLabel')]);
    optionList($('#cat-cover'),covers,t('catNone'));
    if(reset){form.reset();$('#cat-name').value=current?.name||'';$('#cat-description').value=current?.description||'';$('#cat-parent').value=current?.parent_id||parent||'';$('#cat-cover').value=current?.cover_id||'';}
    form.querySelectorAll('input,select,textarea,button').forEach(control=>control.disabled=busy||!editable);
    $('#cat-delete').hidden=!current||!can('manage_content');$('#cat-delete').disabled=busy;
    const siblings=data.items.filter(row=>row.parent_id===current?.parent_id),index=siblings.findIndex(row=>row.id===selected);
    $('#cat-up').disabled=busy||!editable||index<=0;$('#cat-down').disabled=busy||!editable||index<0||index===siblings.length-1;
    $('#cat-up').hidden=$('#cat-down').hidden=!current;
    $('#cat-relations').hidden=!current;
    const visibleItems=relations.categoryId===selected?relations.items:[];
    const fresh=relations.categoryId===selected&&relations.revision===data.revision;
    const candidates=[...availableAssets.filter(row=>row.kind==='video'&&!row.deleted_at).map(row=>({kind:'video',id:row.id,title:row.name})),...availablePages.filter(row=>row.content_type==='column'&&!row.archived_at).map(row=>({kind:'column',id:row.id,title:row.title}))].filter(row=>!relations.linked_targets?.includes(row.kind+':'+row.id));
    optionList($('#cat-target'),candidates.map(row=>[row.kind+':'+row.id,t(row.kind==='video'?'catVideo':'catColumn')+' · '+row.title]),t('catChoose'));
    $('#cat-add').disabled=busy||!editable||!fresh||!$('#cat-target').value;$('#cat-target').disabled=busy||!editable||!fresh;
    $('#cat-items').replaceChildren(...(visibleItems.length?visibleItems.map((item,i)=>{
      const row=node('div','','cat-item');const title=node('div');title.append(node('strong',item.title),node('p',t(item.kind==='video'?'catVideo':'catColumn')+' · '+t(!item.available?'catUnavailableLabel':item.kind==='column'?item.state:'catReady'),'library-note'));row.append(title);
      const actions=node('div','','cat-actions');
      for(const [label,action,direction,disabled] of [['catUp','item-order','up',(relations.page-1)*20+i===0],['catDown','item-order','down',(relations.page-1)*20+i===relations.total-1],['catRemove','remove',null,false]]){
        const b=node('button',t(label),'text-button');b.type='button';b.disabled=busy||!editable||!fresh||disabled;b.setAttribute('aria-label',t(label)+' · '+item.title);b.onclick=()=>mutate(action,{id:selected,item_id:item.id,...(direction?{direction}:{})},false);actions.append(b);
      }
      row.append(actions);return row;
    }):[node('p',t('catNoContents'),'library-note')]));
    $('#cat-pagination').hidden=!current || relations.total<=20;
    $('#cat-page-status').textContent=t('catPage',{page:relations.page,pages:Math.max(1,Math.ceil(relations.total/20)),total:relations.total});
    $('#cat-previous').disabled=busy||!fresh||relations.page<=1;$('#cat-next').disabled=busy||!fresh||relations.page*20>=relations.total;
    $('#cat-refresh').disabled=busy;
  }
  async function load() {
    if(busy||!discard())return;busy=true;render();message(t('loading'));
    try{const [tree,assets,content]=await Promise.all([request('/api/categories?summary=1'),request('/api/assets?trash=all'),request('/api/pages')]);const next=tree.items.some(row=>row.id===selected)?selected:tree.items[0]?.id||null;const result=await relationPage(next,1,tree.revision);data=tree;relations=result;availableAssets=assets.items;availablePages=content;selected=next;creating=!selected;dirty=false;render(true);message();}
    catch(error){message(error.message);}finally{busy=false;render();}
  }
  async function mutate(action, fields, reset=true) {
    if(busy)return;
    if(action==='delete'&&!confirm(t('catDeleteConfirm',{name:data.items.find(row=>row.id===selected)?.name})))return;
    busy=true;render();message(t('loading'));
    try{const old=new Set(data.items.map(row=>row.id));data=await request('/api/categories?summary=1',{method:'POST',body:JSON.stringify({action,revision:data.revision,...fields})});
      if(action==='create')selected=data.items.find(row=>!old.has(row.id))?.id||null;
      if(action==='delete')selected=data.items[0]?.id||null;
      const current=data.items.find(row=>row.id===selected);
      relations=await relationPage(selected,Math.max(1,Math.min(relations.page,Math.ceil((current?.item_count||0)/20))));
      if(current?.parent_id)expanded.add(current.parent_id);
      creating=!selected;if(reset)dirty=false;render(reset);message(t('catSaved'));
    }catch(error){message(error.message);}finally{busy=false;render();}
  }
  form.oninput=()=>{dirty=true;};
  form.onsubmit=event=>{event.preventDefault();if(form.reportValidity())mutate(creating?'create':'update',{...(!creating?{id:selected}:{}),name:$('#cat-name').value,description:$('#cat-description').value,parent_id:$('#cat-parent').value||null,cover_id:$('#cat-cover').value||null});};
  $('#cat-new').onclick=()=>select(null);$('#cat-child').onclick=()=>select(null,selected);
  $('#cat-delete').onclick=()=>mutate('delete',{id:selected});
  $('#cat-up').onclick=()=>mutate('order',{id:selected,direction:'up'},false);
  $('#cat-down').onclick=()=>mutate('order',{id:selected,direction:'down'},false);
  $('#cat-target').onchange=()=>{$('#cat-add').disabled=busy||!can('edit')||!$('#cat-target').value;};
  $('#cat-add').onclick=()=>{const [kind,target_id]=$('#cat-target').value.split(':');if(target_id)mutate('add',{id:selected,items:[{kind,target_id}]},false);};
  $('#cat-refresh').onclick=load;
  async function flip(step){if(busy)return;busy=true;render();message(t('loading'));try{relations=await relationPage(selected,relations.page+step);message();}catch(error){message(error.message);}finally{busy=false;render();$('#cat-page-status').focus();}}
  $('#cat-previous').onclick=()=>flip(-1);$('#cat-next').onclick=()=>flip(1);
  window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
  window.addEventListener('qrveo-ready',()=>{if(me?.kind==='registered')load();else render();});
  I18n.subscribe(()=>render());
})();

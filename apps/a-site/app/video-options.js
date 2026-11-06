(() => {
  const words={
    title:['Opciones de video','Video options','视频设置'],close:['Cerrar','Close','关闭'],save:['Guardar opciones','Save options','保存设置'],
    hint:['Los cambios son borradores. Vuelve a publicar la página para aplicarlos.','Changes stay in draft until you republish this page.','修改先保存为草稿，重新发布此页面后才会生效。'],
    autoplay:['Reproducción automática (sin sonido)','Autoplay (muted)','静音自动播放'],muted:['Iniciar sin sonido','Start muted','开始时静音'],loop:['Repetir video','Loop video','循环播放'],allow_speed:['Mostrar selector de velocidad','Show playback speed selector','显示倍速选项'],allow_download:['Mostrar descarga','Show download option','显示下载入口'],
    cover:['Portada','Cover','视频封面'],automatic:['Portada automática','Automatic cover','自动封面'],capture:['Usar este fotograma como portada','Use current frame as cover','将当前画面设为封面'],coverHint:['Reproduce o busca el momento y pausa antes de capturar. La portada se guarda como borrador.','Play or seek to a frame, then pause to capture. Covers are saved as drafts.','播放或拖动到所需画面后暂停截取。封面会单独保存为草稿。'],
    tracks:['Subtítulos','Subtitles','字幕'],trackHint:['SRT o WebVTT UTF-8, hasta 32 KB por idioma. No se traducen automáticamente.','UTF-8 SRT or WebVTT, up to 32 KB per language. No automatic translation.','支持 UTF-8 编码 SRT / WebVTT，每种语言最多 32 KB，不自动翻译。'],remove:['Quitar','Remove','移除'],loaded:['Archivo listo','File ready','已载入'],none:['Sin selección predeterminada','No default track','默认不显示字幕'],defaultTrack:['Subtítulo predeterminado','Default subtitle track','默认字幕'],
    saved:['Borrador guardado. Vuelve a publicar la página.','Draft saved. Republish the page to apply it.','草稿已保存，请重新发布页面使其生效。'],wait:['Guardando…','Saving…','正在保存…'],captureWait:['Espera a que el video muestre un fotograma.','Wait for a decoded video frame.','请等待视频解码并显示画面后再截取。'],
    videoOptionsMissing:['El video ya no está en esta página.','The video is no longer attached to this page.','此视频已不在当前页面中。'],videoOptionsConflict:['El video o sus opciones cambiaron. Cierra y vuelve a abrir antes de guardar.','The video or options changed. Close and reopen before saving.','视频或设置已被修改，请关闭后重新打开，再保存。'],videoOptionsInvalid:['Revisa las opciones del video.','Check the video options.','请检查视频设置。'],videoCaptionInvalid:['Subtítulos no válidos. Usa SRT/WebVTT UTF-8 con tiempos ordenados y hasta 32 KB.','Invalid subtitles. Use UTF-8 SRT/WebVTT with ordered timestamps, up to 32 KB.','字幕格式无效，请使用时间顺序正确、不超过 32 KB 的 UTF-8 SRT/WebVTT。'],videoAutoplayMuted:['La reproducción automática requiere silencio inicial.','Autoplay requires starting muted.','自动播放需要开启初始静音。'],failed:['No se pudo guardar. Inténtalo de nuevo.','Could not save. Please retry.','保存失败，请重试。'],
  };
  const languages={'es-MX':'Español',en:'English','zh-CN':'简体中文'};
  const t=key=>words[key]?.[window.I18n?.locale==='zh-CN'?2:window.I18n?.locale==='en'?1:0] || window.I18n?.t(key) || key;
  const make=(tag,text='',className='')=>{const node=document.createElement(tag);node.textContent=text;node.className=className;return node;};
  let opening=false;
  async function open({pageId,assetId,workspaceId,onSaved}) {
    if(opening || document.querySelector('#video-options-dialog')?.open)return;
    opening=true;
    const api=async(path,options={})=>{
      const headers={'X-Workspace-ID':workspaceId,...options.headers};
      let body=options.body;
      if(body && !(body instanceof Blob)){headers['Content-Type']='application/json';body=JSON.stringify(body);}
      const response=await fetch(path,{...options,headers,body});const result=await response.json();
      if(!response.ok)throw Error(t(result.code || 'failed'));
      return result;
    };
    let data;
    try {data=await api(`/api/pages/${pageId}/video-options?asset_id=${assetId}`);} finally {opening=false;}
    const dialog=make('dialog','','video-options-dialog');dialog.id='video-options-dialog';
    const header=make('header'),title=make('h2',t('title')+' · '+data.name);title.id='video-options-title';dialog.setAttribute('aria-labelledby',title.id);
    const close=make('button',t('close'));close.type='button';close.onclick=()=>dialog.close();header.append(title,close);
    const status=make('p');status.setAttribute('role','status');status.setAttribute('aria-live','polite');
    const hint=make('p',t('hint'),'video-options-note');
    const grid=make('div','','video-options-grid'),left=make('section'),form=make('form');
    const video=make('video');video.controls=true;video.playsInline=true;video.preload='metadata';video.src=data.preview_url;
    if(data.cover_url)video.poster=data.cover_url;
    left.append(video,make('h3',t('cover')),make('p',t('coverHint'),'video-options-note'));
    const covers=make('select');covers.setAttribute('aria-label',t('cover'));covers.append(new Option(t('automatic'),''));
    try {const images=await api('/api/assets?kind=image');images.items.forEach(image=>covers.append(new Option(image.name,image.id)));covers.value=data.cover_asset_id || '';} catch(error){status.textContent=error.message;}
    const capture=make('button',t('capture'));capture.type='button';left.append(covers,capture);
    const flags=make('fieldset');flags.append(make('legend',t('title')));
    const inputs={};
    for(const key of ['autoplay','muted','loop','allow_speed','allow_download']){
      const label=make('label','','video-options-check'),input=make('input');input.type='checkbox';input.checked=data.settings[key];inputs[key]=input;label.append(input,make('span',t(key)));flags.append(label);
    }
    inputs.autoplay.onchange=()=>{if(inputs.autoplay.checked)inputs.muted.checked=true;};
    const captionFields=make('fieldset');captionFields.append(make('legend',t('tracks')),make('p',t('trackHint'),'video-options-note'));
    let tracks={...data.settings.captions};
    const defaultLabel=make('label',t('defaultTrack')),defaultTrack=make('select');defaultTrack.setAttribute('aria-label',t('defaultTrack'));defaultLabel.append(defaultTrack);
    const defaults=()=>{const selected=defaultTrack.value || data.settings.default_caption || '';defaultTrack.replaceChildren(new Option(t('none'),''));Object.keys(tracks).forEach(lang=>defaultTrack.append(new Option(languages[lang],lang)));defaultTrack.value=tracks[selected]?selected:'';};defaults();
    const files=[];
    for(const [lang,name] of Object.entries(languages)){
      const row=make('div','','video-caption-row'),label=make('label',name),input=make('input');input.type='file';input.accept='.srt,.vtt';input.setAttribute('aria-label',name+' SRT / WebVTT');files.push(input);label.append(input);
      const state=make('span',tracks[lang]?t('loaded'):''),remove=make('button',t('remove'));remove.type='button';remove.disabled=!tracks[lang];
      remove.onclick=()=>{delete tracks[lang];state.textContent='';input.value='';remove.disabled=true;defaults();};
      input.onchange=async()=>{const file=input.files[0];if(!file)return;try{if(file.size>32768)throw Error(t('videoCaptionInvalid'));tracks[lang]=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer());state.textContent=file.name;remove.disabled=false;defaults();status.textContent='';}catch(error){input.value='';status.textContent=t('videoCaptionInvalid');}};
      row.append(label,state,remove);captionFields.append(row);
    }
    captionFields.append(defaultLabel);
    const submit=make('button',t('save'),'video-options-save');submit.type='submit';form.append(flags,captionFields,submit);grid.append(left,form);dialog.append(header,hint,grid,status);
    const busy=value=>dialog.querySelectorAll('button,input,select').forEach(element=>element.disabled=value);
    const cover=async(id)=>{await api(`/api/pages/${pageId}/cover`,{method:'POST',body:{asset_id:assetId,cover_asset_id:id}});data=await api(`/api/pages/${pageId}/video-options?asset_id=${assetId}`);video.poster=data.cover_url || '';covers.value=data.cover_asset_id || '';await onSaved?.();status.textContent=t('saved');};
    covers.onchange=async()=>{busy(true);try{await cover(covers.value || null);}catch(error){status.textContent=error.message;}finally{busy(false);}};
    capture.onclick=async()=>{
      if(video.readyState<2 || !video.videoWidth){status.textContent=t('captureWait');return;}
      busy(true);status.textContent=t('wait');
      try {
        video.pause();const canvas=document.createElement('canvas'),ratio=Math.min(1,1280/video.videoWidth);canvas.width=Math.round(video.videoWidth*ratio);canvas.height=Math.round(video.videoHeight*ratio);canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);
        const blob=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.9));if(!blob)throw Error(t('failed'));
        const image=await api('/api/assets',{method:'POST',headers:{'Content-Type':'image/jpeg','X-File-Name':encodeURIComponent('Video cover '+Math.round(video.currentTime*1000)+'.jpg')},body:blob});
        covers.append(new Option(image.name,image.id));await cover(image.id);
      }catch(error){status.textContent=error.message;}finally{busy(false);}
    };
    form.onsubmit=async event=>{
      event.preventDefault();busy(true);status.textContent=t('wait');
      try {
        const settings={...Object.fromEntries(Object.entries(inputs).map(([key,input])=>[key,input.checked])),captions:tracks,default_caption:defaultTrack.value || null};
        data=await api(`/api/pages/${pageId}/video-options`,{method:'POST',body:{asset_id:assetId,source_version:data.source_version,expected_revision:data.expected_revision,settings}});
        tracks={...data.settings.captions};await onSaved?.();status.textContent=t('saved');
      }catch(error){status.textContent=error.message;}finally{busy(false);}
    };
    dialog.addEventListener('close',()=>{video.pause();video.removeAttribute('src');video.load();dialog.remove();},{once:true});
    document.body.append(dialog);dialog.showModal();
  }
  window.VideoOptions={open};
})();

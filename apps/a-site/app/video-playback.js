(() => {
  const initialized=new WeakMap(),started=new WeakSet();
  function activate(video) {
    let value;try{value=JSON.parse(video.dataset.qrveoVideoOptions || '{}');}catch{return;}
    if(value.autoplay && !started.has(video) && video.getClientRects().length && !video.closest('.cp-vw__clip')){started.add(video);video.play().catch(()=>{});}
  }
  function initialize(video) {
    const signature=video.dataset.qrveoVideoOptions+'|'+video.src;
    if(initialized.get(video)?.signature===signature)return;
    initialized.get(video)?.tools?.remove();
    let value;try{value=JSON.parse(video.dataset.qrveoVideoOptions || '{}');}catch{return;}
    video.muted=!!value.muted;video.loop=!!value.loop;
    const index=document.documentElement.lang==='zh-CN'?2:document.documentElement.lang==='en'?1:0;
    const tools=document.createElement('div');tools.className='qrveo-video-tools';
    if(value.allow_speed && !video.closest('.cp-vw__clip')){
      const label=document.createElement('label');label.textContent=['Velocidad ','Speed ','播放速度 '][index];
      const select=document.createElement('select');select.setAttribute('aria-label',label.textContent.trim());
      [.75,1,1.25,1.5,2].forEach(rate=>select.append(new Option(rate+'×',rate)));select.value='1';select.onchange=()=>{video.playbackRate=Number(select.value);};label.append(select);tools.append(label);
    }
    if(value.allow_download && !video.closest('.cp-vw__clip')){const link=document.createElement('a');link.textContent=['Descargar video','Download video','下载视频'][index];const url=new URL(video.src,location.href);url.searchParams.set('download','1');link.href=url;link.download='';tools.append(link);}
    if(tools.childElementCount)video.after(tools);
    initialized.set(video,{signature,tools});
    activate(video);
  }
  const scan=()=>{document.querySelectorAll('video[data-qrveo-video-options]').forEach(video=>{initialize(video);activate(video);});};
  new MutationObserver(scan).observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['hidden','src','data-qrveo-video-options']});
  scan();
})();

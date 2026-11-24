'use strict';
(() => {
  const translations = {
    scope:['Operación de plataforma','Platform operations','平台运营后台'],title:['Consultas del sitio web','Website inquiries','官网咨询线索'],
    subtitle:['Contactos enviados a QRVidea. Estos datos pertenecen a la plataforma, no a los espacios de clientes.','Contacts submitted to QRVidea. This data belongs to the platform, not customer workspaces.','访客提交给 QRVidea 的咨询，属于平台运营数据，不属于客户工作区。'],
    email:['Correo electrónico','Email','电子邮箱'],password:['Contraseña de plataforma','Platform password','平台运营密码'],signin:['Entrar a operación','Sign in to operations','登录平台运营'],logout:['Cerrar sesión','Sign out','退出登录'],
    bootstrap:['Solo personal autorizado. El primer propietario se crea localmente con python -m marketing_leads owner; la cuenta SaaS no concede acceso.','Authorized staff only. Bootstrap the first owner locally with python -m marketing_leads owner; a SaaS account does not grant access.','仅授权运营人员可用。首个平台所有者通过本地 python -m marketing_leads owner 创建；SaaS 账号不授予访问权限。'],
    filter:['Estado','Status','跟进状态'],all:['Todas','All','全部'],new:['Nueva','New','待跟进'],contacted:['Contactada','Contacted','已联系'],resolved:['Resuelta','Resolved','已解决'],refresh:['Actualizar','Refresh','刷新'],previous:['Anterior','Previous','上一页'],next:['Siguiente','Next','下一页'],
    contactSearch:['Email o WhatsApp','Email or WhatsApp','Email 或 WhatsApp'],startDate:['Desde','From','开始日期'],endDate:['Hasta','Through','结束日期'],search:['Buscar','Search','查询'],reset:['Limpiar','Clear filters','清空筛选'],exportCsv:['Exportar CSV','Export CSV','导出 CSV'],dateNote:['Fechas en la zona horaria de tu dispositivo; incluye el día final. El CSV exporta todos los resultados filtrados, hasta 10,000; sus fechas están en UTC.','Dates use your device time zone and include the end date. CSV exports all filtered results, up to 10,000; timestamps use UTC.','日期按当前设备时区，包含结束日期当天。CSV 导出全部筛选结果（最多 10,000 条），其中时间使用 UTC。'],dateError:['La fecha final debe ser igual o posterior a la inicial.','End date must be on or after the start date.','结束日期不能早于开始日期。'],exportLimit:['Hay más de 10,000 resultados. Acota las fechas o los contactos antes de exportar.','More than 10,000 results. Narrow the date or contact filters before exporting.','结果超过 10,000 条，请缩小日期或联系方式筛选范围后导出。'],exported:['CSV descargado.','CSV downloaded.','CSV 已下载。'],
    empty:['Aún no hay consultas con este filtro.','No inquiries match this filter.','当前筛选下暂无咨询。'],save:['Guardar estado','Save status','保存状态'],retry:['Reintentar aviso','Retry notification','重试通知'],sent:['Aviso enviado','Notification sent','通知已发送'],pending:['Aviso pendiente','Notification pending','通知待发送'],retryStatus:['Aviso pendiente de reintento','Notification awaiting retry','通知等待重试'],
    operators:['Acceso de operadores','Operator access','运营人员授权'],authorization:['El propietario puede autorizar y revocar operadores. Ninguna cuenta de cliente se convierte en operador automáticamente.','The owner can authorize and revoke operators. Customer accounts never become operators automatically.','所有者可显式授予或撤销运营权限，客户账号不会自动成为运营人员。'],grant:['Autorizar operador','Authorize operator','授权运营人员'],revoke:['Revocar acceso','Revoke access','撤销权限'],revoked:['Acceso revocado','Access revoked','已撤销'],owner:['Propietario de plataforma','Platform owner','平台所有者'],marketing_operator:['Operador de marketing','Marketing operator','营销运营人员'],
    credentials:['Correo o contraseña incorrectos, o acceso revocado.','Incorrect credentials or revoked access.','邮箱或密码不正确，或权限已撤销。'],failed:['No se pudo completar la solicitud. Revisa la conexión y los datos.','Request could not be completed. Check the connection and submitted details.','请求未完成，请检查连接和填写信息。'],rate:['Demasiadas solicitudes. Inténtalo en 15 minutos.','Too many requests. Try again in 15 minutes.','请求较多，请 15 分钟后重试。'],saved:['Cambios guardados.','Changes saved.','修改已保存。'],loading:['Cargando…','Loading…','正在加载…'],items:['consultas','inquiries','条咨询'],consent:['Uso autorizado: seguimiento de esta consulta','Authorized use: follow up on this inquiry','授权用途：跟进本次咨询'],source:['Origen','Source','来源'],confirm:['¿Revocar el acceso de este operador?','Revoke this operator’s access?','确认撤销此运营人员的访问权限？'],forbidden:['No tienes permiso para esta acción.','You do not have permission for this action.','没有此操作权限。'],exists:['Este correo ya está registrado en operación.','This email is already registered in operations.','此邮箱已存在于平台运营账号中。'],passwordError:['Usa entre 8 y 128 caracteres.','Use 8–128 characters.','密码需为 8–128 个字符。']
  };
  const $ = id => document.getElementById(id);
  let locale = localStorage.getItem('qrveo-platform-locale') || 'es-MX', actor = null, offset = 0, generation = 0, messageKey = '', filters = {};
  if (!['es-MX','en','zh-CN'].includes(locale)) locale='es-MX';
  const t = key => translations[key]?.[['es-MX','en','zh-CN'].indexOf(locale)] || key;
  const status = (key, error=false) => { messageKey=key; $('message').textContent=t(key); $('message').classList.toggle('error',error); };
  function clearSession(){actor=null;generation++;filters={};offset=0;$('filters').reset();$('leads').replaceChildren();$('operators').replaceChildren();$('count').textContent='';$('grant').reset();show();}
  async function api(path, body) {
    const response = await fetch('/platform-ops/api/'+path,{method:body===undefined?'GET':'POST',credentials:'same-origin',headers:body===undefined?{}:{'Content-Type':'application/json','X-Platform-CSRF':actor?.csrf||''},body:body===undefined?undefined:JSON.stringify(body)});
    const value=await response.json();
    if(!response.ok){if(response.status===401&&path!=='login')clearSession(); const error=new Error(value.code);error.status=response.status;throw error;}
    return value;
  }
  function failure(error){status(error.status===429?'rate':error.message==='export_limit'?'exportLimit':error.message==='credentials'?'credentials':error.message==='forbidden'?'forbidden':error.message==='exists'?'exists':error.message==='password'?'passwordError':'failed',true);}
  function show(){
    $('login-panel').hidden=!!actor;$('inbox').hidden=!actor;$('logout').hidden=!actor;$('operators-panel').hidden=actor?.role!=='owner';
    $('scope').textContent=t('scope');$('title').textContent=t('title');$('subtitle').textContent=t('subtitle');$('logout').textContent=t('logout');
    document.documentElement.lang=locale;document.title='QRVidea · '+t('scope');
    $('message').textContent=messageKey?t(messageKey):'';
    document.querySelectorAll('[data-word]').forEach(node=>node.textContent=t(node.dataset.word));
  }
  function element(tag,text,className){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(className)node.className=className;return node;}
  async function action(button,job){button.disabled=true;try{await job();status('saved');await load();}catch(error){failure(error);}finally{button.disabled=false;}}
  async function load(){
    const ticket=++generation;
    try{
      const result=await api('leads?'+new URLSearchParams({...filters,offset:String(offset)}));
      if(ticket!==generation||!actor)return;
      if(offset>0&&offset>=result.total){offset=Math.max(0,Math.ceil(result.total/50)-1)*50;return load();}
      $('count').textContent=result.total+' '+t('items');$('previous').disabled=offset===0;$('next').disabled=offset+50>=result.total;
      const list=$('leads');list.replaceChildren();
      if(!result.rows.length)list.append(element('p',t('empty'),'empty'));
      for(const row of result.rows){
        const card=element('article',undefined,'lead');const head=element('div',undefined,'lead-head');
        head.append(element('h2',row.name||row.email||row.whatsapp),element('time',new Date(row.created_at*1000).toLocaleString(locale)));card.append(head);
        const contacts=element('p',undefined,'contacts');if(row.email)contacts.append(element('span',row.email));if(row.whatsapp)contacts.append(element('span',row.whatsapp));card.append(contacts);
        card.append(element('p',row.question,'question'),element('p',t('consent')+' · '+row.consent_version+' · '+t('source')+': '+row.source_path+' · '+row.locale,'muted metadata'));
        const controls=element('div',undefined,'lead-actions');const label=element('label',t('filter'));const select=element('select');select.setAttribute('aria-label',t('filter'));
        for(const key of ['new','contacted','resolved']){const option=element('option',t(key));option.value=key;select.append(option);}select.value=row.status;label.append(select);
        const save=element('button',t('save'));save.onclick=()=>action(save,()=>api('leads/'+row.id+'/status',{status:select.value}));controls.append(label,save);
        const notice=element('span',t(row.notification==='retry'?'retryStatus':row.notification),'notification '+row.notification);controls.append(notice);
        if(row.notification!=='sent'){const retry=element('button',t('retry'));retry.onclick=()=>action(retry,()=>api('leads/'+row.id+'/retry',{}));controls.append(retry);}card.append(controls);list.append(card);
      }
      if(actor.role==='owner'){
        const operators=await api('operators');if(ticket!==generation||!actor)return;$('operators').replaceChildren();
        for(const item of operators){const row=element('div',undefined,'operator');row.append(element('span',item.email),element('span',t(item.role),'muted'));if(item.role!=='owner'&&item.active){const revoke=element('button',t('revoke'));revoke.onclick=()=>{if(confirm(t('confirm')))action(revoke,()=>api('operators/'+item.id+'/revoke',{}));};row.append(revoke);}else if(!item.active)row.append(element('span',t('revoked'),'muted'));$('operators').append(row);}
      }
    }catch(error){if(ticket===generation)failure(error);}
  }
  $('language').value=locale;$('language').onchange=()=>{locale=$('language').value;localStorage.setItem('qrveo-platform-locale',locale);show();if(actor)load();};
  $('login').onsubmit=async event=>{event.preventDefault();const form=event.currentTarget;const button=form.querySelector('button');button.disabled=true;status('loading');try{await api('login',Object.fromEntries(new FormData(form)));form.reset();actor=await api('me');show();status('saved');await load();}catch(error){failure(error);}finally{button.disabled=false;}};
  $('grant').onsubmit=event=>{event.preventDefault();const form=event.currentTarget;action(form.querySelector('button'),async()=>{await api('operators',Object.fromEntries(new FormData(form)));form.reset();});};
  $('logout').onclick=async()=>{try{await api('logout',{});messageKey='';clearSession();}catch(error){failure(error);}};
  $('filters').onsubmit=event=>{
    event.preventDefault();const start=$('start-date').value,end=$('end-date').value;
    if(start&&end&&end<start){status('dateError',true);$('end-date').focus();return;}
    const next={status:$('status').value,contact:$('contact-search').value.trim()};
    if(start)next.since=String(new Date(start+'T00:00:00').getTime()/1000);
    if(end){const exclusive=new Date(end+'T00:00:00');exclusive.setDate(exclusive.getDate()+1);next.until=String(exclusive.getTime()/1000);}
    filters=next;offset=0;status('');load();
  };
  $('reset-filters').onclick=()=>{$('filters').reset();filters={};offset=0;status('');load();};
  $('export-csv').onclick=async()=>{
    const button=$('export-csv'),identity=actor?.id;button.disabled=true;
    try{
      const response=await fetch('/platform-ops/api/leads/export',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Platform-CSRF':actor?.csrf||''},body:JSON.stringify(filters)});
      if(!response.ok){if(response.status===401)clearSession();const value=await response.json();const error=new Error(value.code);error.status=response.status;throw error;}
      const blob=await response.blob();if(!actor||actor.id!==identity)return;
      const url=URL.createObjectURL(blob),link=element('a');link.href=url;link.download='qrvidea-marketing-leads.csv';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);status('exported');
    }catch(error){failure(error);}finally{button.disabled=false;}
  };
  $('refresh').onclick=load;$('previous').onclick=()=>{offset=Math.max(0,offset-50);load();};$('next').onclick=()=>{offset+=50;load();};
  show();api('me').then(value=>{actor=value;show();load();}).catch(error=>{if(error.status!==401)failure(error);});
})();

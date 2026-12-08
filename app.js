import { areas, statuses, priorities, initialState, readState, today, demoLawyer } from './data.js';
import { answer as assistantAnswer, greeting as assistantGreeting, suggestions as assistantSuggestions } from './assistant.js';
import { afterRender } from './motion.js';
import { storeAttachments, removeAttachment, clearAttachments, deliverAttachment, acceptedFile, canPreview, fileSize } from './demo-files.js';

// Demo comercial exclusivamente local. No usar como autenticación o gestor real.
const key = 'mi-estudio-digital:demo-comercial:v2';
let state;
try { state=readState(window.localStorage,key); }
catch { state=initialState(); }
// Guarda el día de referencia de las fechas de ejemplo (ver data.js).
try { localStorage.setItem(key,JSON.stringify(state)); } catch {}
// Sesión simulada del abogado: dura mientras la pestaña esté abierta.
const lawyerKey = 'mi-estudio-digital:sesion-abogado';
let lawyerSignedIn = false;
try { lawyerSignedIn = sessionStorage.getItem(lawyerKey) === demoLawyer.username; } catch {}
let lawyerLoginError = '';
function setLawyerSession(active) {
  lawyerSignedIn = active;
  lawyerLoginError = '';
  try { active ? sessionStorage.setItem(lawyerKey, demoLawyer.username) : sessionStorage.removeItem(lawyerKey); } catch {}
}
let lookup = '';
let activeClientId = null;
let preferredClientName = '';
let clientLoginError = '';
let guideStep = -1;
// Asistente del estudio (demostración, respuestas preparadas): ver assistant.js.
let assistantOpen = false;
let assistantLog = [];
let assistantKey = '';
let assistantPrefill = '';
// Chat con IA de un servicio externo (opcional): se activa al pegar su código en <template id="ia-chat"> de index.html.
// Los <script> de un <template> no se ejecutan solos: acá se copian a la página para que carguen.
const aiChatEnabled = (() => {
  const holder=document.getElementById('ia-chat');
  if(!holder||!(holder.content.querySelector('script')||holder.content.textContent.trim()))return false;
  for(const node of [...holder.content.childNodes]){
    if(node.nodeName==='SCRIPT'){
      const script=document.createElement('script');
      for(const attribute of node.attributes)script.setAttribute(attribute.name,attribute.value);
      script.textContent=node.textContent;
      document.body.appendChild(script);
    } else if(node.nodeType===1) document.body.appendChild(node.cloneNode(true));
  }
  document.body.classList.add('ia-chat-activo');
  return true;
})();
const sampleClientId = 'client-olmedo';
const COMMERCIAL_WHATSAPP = '5491168452791';
const commercialWhatsAppLink = message => 'https://api.whatsapp.com/send?phone=' + COMMERCIAL_WHATSAPP + '&text=' + encodeURIComponent(message);
let toastTimer;
const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const date = value => value ? new Intl.DateTimeFormat('es-AR', {day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value + 'T12:00:00Z')) : 'Sin fecha';
const month = value => new Intl.DateTimeFormat('es-AR', {month:'short',timeZone:'UTC'}).format(new Date(value + 'T12:00:00Z'));
const publicAnchors = ['areas','enfoque','equipo','consulta'];
const appPages = ['panel','expedientes','clientes','agenda','documentos'];
function currentRoute() {
  try { return location.hash.slice(1) ? location.hash.slice(1).split('/').map(decodeURIComponent) : ['inicio']; }
  catch { return ['inicio']; }
}
// Direcciones de versiones anteriores (portada comercial, #web-muestra, #recorrido, #configuracion).
const legacyRoutes = {'web-muestra':'inicio',experiencias:'inicio',funciones:'inicio',prueba:'inicio',faq:'inicio',recorrido:'inicio',contacto:'consulta',configuracion:'inicio'};
function fixLegacyRoute() {
  const [page,section]=currentRoute();
  if(!Object.hasOwn(legacyRoutes,page))return false;
  const target=page==='web-muestra'&&['areas','enfoque','consulta'].includes(section)?section:legacyRoutes[page];
  history.replaceState(null,'','#'+target);
  return page==='configuracion';
}
const choices = (values, chosen) => values.map(v => `<option value="${esc(v)}" ${v===chosen?'selected':''}>${esc(v)}</option>`).join('');
const button = (text, act, attrs='', css='outline') => `<button type="button" class="button ${css} small" data-action="${act}" ${attrs}>${text}</button>`;
const field = (label,name,value='',type='text',attrs='') => `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${attrs}></label>`;
const badge = status => `<span class="pill ${status==='Archivado'?'gray':status==='En revisión'?'amber':'teal'}">${esc(status)}</span>`;
const priority = label => `<span class="priority ${label==='Urgente'?'urgent':label==='Importante'?'important':''}">${esc(label || 'Normal')}</span>`;
const noData = text => `<div class="empty-state"><span aria-hidden="true">◇</span><p>${esc(text)}</p></div>`;
const ID = () => (crypto?.randomUUID?.() || String(Date.now())+Math.random().toString(36).slice(2)).replaceAll('-','').slice(0,9);
const createdDocs = () => state.cases.flatMap(c => c.docs.map((doc,i) => ({...doc,case:c,index:i})));
const docLabel = d => d.uploaded ? (`Archivo adjunto · ${fileSize(d.size)} · ${d.category||'Documento'}`) : 'Documento ficticio de texto';
function docActions(c,d,index,portal=false) {
  const attrs=`data-id="${esc(c.id)}" data-index="${index}"`;
  return `<div class="file-actions">
    ${d.uploaded&&canPreview(d)?button('Vista previa','preview-file',attrs):''}
    ${button(d.uploaded?'Descargar archivo':'Descargar muestra TXT','download',attrs,portal?'outline':'dark')}
    ${portal?'':button(d.shared?'Quitar del portal':'Compartir con cliente','toggle-document',attrs)}
    ${!portal&&d.uploaded?button('Eliminar','remove-document',attrs):''}
  </div>`;
}
const clients = () => [...new Map(state.cases.map(c=>[c.client,c.client])).values()].map(name=>({name,files:state.cases.filter(c=>c.client===name)}));
const deadlines = () => state.cases.filter(c=>c.status!=='Archivado'&&c.deadline).sort((a,b)=>a.deadline.localeCompare(b.deadline));
function scheduledCases() {
  const day=today();
  const list=deadlines();
  return {
    upcoming:list.filter(c=>c.deadline>=day),
    overdue:list.filter(c=>c.deadline<day)
  };
}
const pendingTasks = () => state.cases.flatMap(c=>c.checklist.filter(t=>!t.done).map(t=>({...t,case:c})));
const tourSteps = [
  {title:'La web del estudio',description:'Así se vería la web de tu estudio: presentación, áreas de práctica, equipo y contacto. Desde acá tus clientes entran a su portal.',hash:'#inicio'},
  {title:'Esta es la app que vas a instalar',description:'La app del abogado no forma parte de la web: en el servicio se instala en tu celular o computadora con un link que te enviamos. Es la misma para todos los estudios y cada abogado entra con su usuario. Usá el acceso de muestra o tocá «Siguiente».',hash:'#panel',login:true},
  {title:'Conocé el panel',description:'Resumen de expedientes, vencimientos y tareas del estudio.',hash:'#panel'},
  {title:'Novedades y archivos',description:'Entrá al expediente de Valentina: registrá una actuación o adjuntá PDF, Word e imágenes ficticias, y elegí si las ve el cliente.',hash:'#expedientes/DEMO-001'},
  {title:'Decidí qué ve cada cliente',description:'En «Clientes», revisá el usuario de Valentina y qué expedientes tiene habilitados.',hash:'#clientes'},
  {title:'La vista del cliente',description:'Así lo ve el cliente desde la web de su abogado: entra con su usuario y ve solo sus expedientes, sin tener que llamar al estudio.',hash:'#portal'},
  {title:'Probalo con tu marca',description:'Poné el nombre, el logo y el color de tu estudio y mirá cómo quedan la web, el portal y la app.',hash:'#inicio',action:'brand-open',actionLabel:'Probar con mi marca'}
];
const safeLogo = () => /^data:image\/(?:png|jpeg|webp);base64,[a-z\d+/=]+$/i.test(state.brand.logoDataUrl||'') ? state.brand.logoDataUrl : '';
const logoMarkup = css => `<span class="${css}" aria-hidden="true">${safeLogo()?`<img src="${safeLogo()}" alt="">`:esc(initials(state.brand.studio))}</span>`;

function notify(message) {
  const notice=document.querySelector('#notice');
  notice.textContent=message;
  clearTimeout(toastTimer);
  toastTimer=setTimeout(()=>notice.textContent='',3700);
}
function save(message) {
  try { localStorage.setItem(key,JSON.stringify(state)); }
  catch { notify('No pudimos guardar en este navegador. Los cambios son temporales.'); render(); return; }
  render();
  if(message) notify(message);
}
function branding() {
  document.documentElement.style.setProperty('--brand',state.brand.color || '#163954');
  const screen=document.body.dataset.screen;
  document.title = screen==='portal' ? state.brand.studio+' · Portal de clientes'
    : screen==='internal' ? 'App de gestión · '+state.brand.studio
    : state.brand.studio+' · Estudio jurídico';
}
// Web del estudio de muestra: es la portada de la demo, como sería la web real de un abogado.
const practiceAreas = [
  ['Laboral','Despidos, reclamos salariales, registración laboral y acuerdos con empleadores.'],
  ['Familia y sucesiones','Divorcios, alimentos, cuidado personal de hijos y trámites sucesorios.'],
  ['Civil y daños','Accidentes de tránsito, daños y perjuicios, cobros y conflictos entre particulares.'],
  ['Accidentes de trabajo','Reclamos por accidentes y enfermedades laborales frente a las aseguradoras (ART).'],
  ['Contratos y empresas','Redacción y revisión de contratos y asesoramiento a comercios y pymes.'],
  ['Defensa del consumidor','Reclamos frente a empresas de servicios, bancos, aseguradoras y comercios.']
];
const workSteps = [
  ['Primera consulta','Escuchamos tu situación y revisamos la documentación que tengas.'],
  ['Una estrategia clara','Te explicamos las alternativas, los plazos y los costos antes de empezar.'],
  ['Seguimiento online','Con tu usuario consultás las novedades y los documentos de tu expediente en el portal de clientes, cuando quieras.']
];
const teamMembers = [
  ['Dra. Andrea Moreno','Socia','Familia, sucesiones y derecho civil.'],
  ['Dr. Martín Leiva','Socio','Derecho laboral y accidentes de trabajo.']
];
const initials = text => String(text||'').split(/\s+/).filter(w=>/^\p{L}/u.test(w)&&!/^(de|del|la|las|los|y|e)$/i.test(w)).map(w=>w[0].toUpperCase()).slice(0,2).join('') || 'E';
function studioHeader(current) {
  const links=[['#areas','Áreas de práctica'],['#enfoque','Cómo trabajamos'],['#equipo','Equipo'],['#consulta','Contacto']];
  return `<header class="sample-nav sample-container studio-head">
      <a class="sample-brand" href="#inicio">${logoMarkup('sample-monogram')}<span>${esc(state.brand.studio)}</span></a>
      <nav aria-label="Navegación del estudio">${links.map(([href,text])=>`<a href="${href}">${text}</a>`).join('')}<a class="studio-portal-link" href="#portal" ${current==='portal'?'aria-current="page"':''}>Portal de clientes</a></nav>
    </header>`;
}
function studioFooter() {
  return `<footer class="studio-foot"><div class="sample-container studio-foot-inner">
      <div><a class="sample-brand" href="#inicio">${logoMarkup('sample-monogram')}<span>${esc(state.brand.studio)}</span></a><p>${esc(state.brand.subtitle)}</p></div>
      <div><b>Clientes</b><a href="#portal">Portal de clientes</a><a href="#consulta">Hacer una consulta</a></div>
      <div><b>Estudio</b><a href="#areas">Áreas de práctica</a><a href="#equipo">Equipo</a><a href="#consulta">Contacto</a></div>
    </div><p class="studio-foot-note">Sitio de demostración con datos ficticios · Web y portal desarrollados por GSP Consultora Integral con Mi Estudio Digital.</p></footer>`;
}
function studioChannels() {
  const b=state.brand, digits=String(b.phone||'').replace(/\D/g,'');
  const whatsapp=digits.length>=8
    ?`<a class="button outline" href="https://api.whatsapp.com/send?phone=${digits}" target="_blank" rel="noopener noreferrer">WhatsApp · ${esc(b.phone)} ↗</a>`
    :button('WhatsApp del estudio','studio-whatsapp');
  const email=/^[^\s@<>"']+@[^\s@<>"']+$/.test(b.email||'')
    ?`<a class="button outline" href="mailto:${esc(b.email)}">${esc(b.email)}</a>`
    :button('Correo del estudio','studio-email');
  return `<div class="studio-channels">${whatsapp}${email}</div><p class="studio-hours">Lunes a viernes de 9 a 18 h · Atención con turno previo.</p>`;
}
function studioSite() {
  const b=state.brand;
  return `<div class="sample-site studio-site">${studioHeader('inicio')}
    <section class="sample-hero" aria-labelledby="sample-title">
      <div class="sample-hero-copy"><div>
        <p class="sample-label">Estudio jurídico</p>
        <h1 id="sample-title">${esc(b.studio)}</h1>
        <p class="sample-lede">${esc(b.subtitle)}</p>
        <div class="sample-cta-row"><a class="sample-cta" href="#consulta">Consultar al estudio</a><a class="sample-cta secondary" href="#portal">Ingresar al portal de clientes</a></div>
      </div></div>
      <img src="./sample-office.webp" alt="" width="1440" height="961" fetchpriority="high">
    </section>
    <section class="sample-container sample-section" id="areas" aria-labelledby="areas-title">
      <div class="sample-intro"><h2 id="areas-title">Áreas de práctica</h2><p>Asesoramiento para tomar decisiones informadas antes, durante y después de un conflicto.</p></div>
      <div class="sample-practice">${practiceAreas.map(([title,text])=>`<article><h3>${title}</h3><p>${text}</p></article>`).join('')}</div>
    </section>
    <section class="sample-approach" id="enfoque" aria-labelledby="enfoque-title"><div class="sample-container sample-section">
      <div class="sample-intro"><h2 id="enfoque-title">Cómo trabajamos</h2><p>Te acompañamos en cada etapa, con información clara y siempre a tu alcance.</p></div>
      <ol class="studio-steps">${workSteps.map(([title,text])=>`<li><b>${title}</b><p>${text}</p></li>`).join('')}</ol>
    </div></section>
    <section class="sample-container sample-section" id="equipo" aria-labelledby="equipo-title">
      <div class="sample-intro"><h2 id="equipo-title">Equipo</h2><p>Profesionales que conocen tu caso y te responden personalmente.</p></div>
      <div class="studio-team">${teamMembers.map(([name,role,text])=>`<article><span class="studio-avatar" aria-hidden="true">${initials(name.replace(/^Dra?\.\s*/,''))}</span><div><h3>${name}</h3><b>${role}</b><p>${text}</p></div></article>`).join('')}</div>
    </section>
    <section class="studio-portal-band"><div class="sample-container">
      <div><h2>Seguí tu trámite desde tu casa</h2><p>Ingresá con el usuario que te dio el estudio y consultá las novedades y los documentos de tu expediente, sin llamadas ni esperas.</p></div>
      <a class="sample-cta" href="#portal">Ingresar al portal de clientes</a>
    </div></section>
    <section class="sample-container sample-section studio-contact" id="consulta" aria-labelledby="consulta-title">
      <div><h2 id="consulta-title">Contacto</h2><p>Contanos tu caso y te respondemos a la brevedad.</p>${studioChannels()}</div>
      <form id="studio-contact-form" class="fields studio-contact-form">
        ${field('Nombre y apellido','name','','text','required maxlength="80" autocomplete="name"')}
        ${field('Teléfono','phone','','tel','required maxlength="35" autocomplete="tel"')}
        <label>Tu consulta<textarea name="message" rows="4" maxlength="800" required></textarea></label>
        <button class="button dark">Enviar consulta</button>
      </form>
    </section>
    ${studioFooter()}
  </div>`;
}
const byDateDesc = (a,b) => String(b.at||'').localeCompare(String(a.at||''));
// Cliente con sesión en el portal y el expediente que está mirando.
function portalSession() {
  const account=currentRoute()[0]==='portal'?state.accounts.find(a=>a.id===activeClientId):null;
  const allowed=account?state.cases.filter(c=>c.client===account.name&&account.allowedCaseIds.includes(c.id)):[];
  return {account,allowed,selected:allowed.find(c=>c.id===lookup)||allowed[0]||null};
}
const clientCanWrite = (account,c) => Boolean(account&&c&&c.client===account.name&&account.allowedCaseIds.includes(c.id));
function assistantContext() {
  const {account,selected}=portalSession();
  return {studio:state.brand.studio,areas:practiceAreas,team:teamMembers,date,account,case:selected,
    notes:selected?selected.notes.filter(n=>n.shared).sort(byDateDesc):[],docs:selected?selected.docs.filter(d=>d.shared):[]};
}
const assistantSessionKey = ctx => (ctx.account?.id||'visitante')+'|'+(ctx.case?.id||'');
const chatText = text => esc(text).replace(/\n/g,'<br>');
function studioWhatsAppHref() {
  const digits=String(state.brand.phone||'').replace(/\D/g,'');
  return digits.length>=8?'https://api.whatsapp.com/send?phone='+digits:'';
}
function assistantActions(reply,ctx) {
  const items=(reply.links||[]).map(l=>`<a class="assistant-action" href="${esc(l.href)}">${esc(l.label)}</a>`);
  if(reply.contact){
    if(ctx.case)items.push(`<button type="button" class="assistant-action primary" data-action="client-message" data-id="${esc(ctx.case.id)}">Escribirle a mi abogado</button>`);
    const wa=studioWhatsAppHref(), css='assistant-action'+(ctx.case?'':' primary');
    items.push(wa?`<a class="${css}" href="${wa}" target="_blank" rel="noopener noreferrer">WhatsApp del estudio ↗</a>`:`<button type="button" class="${css}" data-action="studio-whatsapp">WhatsApp del estudio</button>`);
    if(!ctx.account)items.push('<a class="assistant-action" href="#consulta">Dejar una consulta</a>');
  }
  return items.length?`<div class="assistant-actions">${items.join('')}</div>`:'';
}
function renderAssistant() {
  const box=document.getElementById('assistant');
  const screen=document.body.dataset.screen;
  // Con la IA externa activa, en la web responde la IA y este asistente queda solo para el expediente del cliente.
  const ctx=assistantContext();
  box.hidden=!(screen==='sample'||screen==='portal')||guideStep>=0||(aiChatEnabled&&!ctx.case);
  box.classList.toggle('left',aiChatEnabled);
  if(box.hidden)return;
  if(assistantSessionKey(ctx)!==assistantKey){
    assistantKey=assistantSessionKey(ctx);
    assistantLog=[{from:'bot',html:chatText(assistantGreeting(ctx))}];
  }
  const draft=document.getElementById('assistant-input')?.value||'';
  const avatar=safeLogo()?`<img src="${safeLogo()}" alt="">`:esc(initials(state.brand.studio));
  box.innerHTML=(assistantOpen?`<section class="assistant-panel" aria-label="Asistente de ${esc(state.brand.studio)}">
      <header class="assistant-head"><span class="assistant-avatar" aria-hidden="true">${avatar}</span><div><b>Asistente de ${esc(state.brand.studio)}</b><small>Respuestas automáticas de demostración. No reemplazan el asesoramiento de un abogado.</small></div><button type="button" class="assistant-close" data-action="assistant-toggle" aria-label="Cerrar el asistente">×</button></header>
      <div class="assistant-log" id="assistant-log" aria-live="polite">${assistantLog.map(m=>`<div class="assistant-msg ${m.from}">${m.html}</div>`).join('')}</div>
      <div class="assistant-chips" aria-label="Preguntas sugeridas">${assistantSuggestions(ctx).map(q=>`<button type="button" data-action="assistant-ask" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
      <form id="assistant-form" class="assistant-form"><input id="assistant-input" name="q" autocomplete="off" maxlength="300" placeholder="Escribí tu pregunta…" aria-label="Tu pregunta" value="${esc(draft)}"><button class="button dark small">Enviar</button></form>
    </section>`:'')+`<button type="button" class="assistant-launcher${assistantOpen?' is-open':''}" data-action="assistant-toggle" aria-expanded="${assistantOpen}"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M4 4h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9l-5 4v-4H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm3 6.5a1.5 1.5 0 1 0 0-.01Zm5 0a1.5 1.5 0 1 0 0-.01Zm5 0a1.5 1.5 0 1 0 0-.01Z"/></svg><span>${assistantOpen?'Cerrar':aiChatEnabled?'Consultas sobre mi expediente':'¿Tenés una consulta?'}</span></button>`;
  const log=document.getElementById('assistant-log');
  if(log)log.scrollTop=log.scrollHeight;
}
function assistantAsk(question) {
  const q=String(question||'').trim();
  if(!q)return;
  const ctx=assistantContext();
  const reply=assistantAnswer(q,ctx);
  // Si se deriva al abogado, el mensaje se completa con la pregunta (salvo pedidos genéricos de contacto).
  assistantPrefill=reply.contact&&!/hablar|persona|contact|whats|telefono|turno/i.test(q.normalize('NFD'))?q:'';
  assistantLog.push({from:'user',html:chatText(q)},{from:'bot',html:chatText(reply.text)+assistantActions(reply,ctx)});
  const input=document.getElementById('assistant-input');
  if(input)input.value='';
  renderAssistant();
  document.getElementById('assistant-input')?.focus();
}
function clientMessageForm(c) {
  const {account}=portalSession();
  if(!clientCanWrite(account,c))return;
  showDialog('Escribirle a tu abogado',`<form id="client-message-form" class="fields" data-id="${esc(c.id)}">
    <p>Tu mensaje le llega a <b>${esc(c.responsible||'tu abogado')}</b> en la app del estudio. La respuesta la vas a ver en tu portal, en «Mensajes con tu abogado».</p>
    <label>Expediente<input value="${esc(c.title)}" readonly></label>
    <label>Tu mensaje<textarea name="text" rows="5" maxlength="1000" required>${esc(assistantPrefill)}</textarea></label>
    <p class="tiny muted">Demo: el mensaje se guarda solo en este navegador.</p>
    <div class="form-actions">${button('Cancelar','close')}<button class="button dark">Enviar mensaje</button></div>
  </form>`);
}
function clientMessages(c) {
  const list=(state.messages||[]).filter(m=>m.caseId===c.id).sort(byDateDesc);
  return `<div class="surface portal-messages"><div class="section-head"><h3>Mensajes con tu abogado</h3>${button('Escribirle a mi abogado','client-message',`data-id="${esc(c.id)}"`,'dark')}</div>
    ${list.length?`<div class="message-list">${list.map(m=>`<article class="message"><div class="message-q"><small>Vos · ${date(m.at)}</small><p>${esc(m.text)}</p></div>${m.reply?`<div class="message-a"><small>${esc(c.responsible||'Estudio')} · ${date(m.repliedAt)}</small><p>${esc(m.reply)}</p></div>`:'<div class="message-pending">Pendiente de respuesta</div>'}</article>`).join('')}</div>`:noData('Todavía no enviaste mensajes. Si tenés una duda, escribile a tu abogado.')}
  </div>`;
}
function lawyerMessage(m,showCase=true) {
  const c=state.cases.find(x=>x.id===m.caseId);
  return `<article class="inbox-item${m.reply?'':' pending'}"><div class="inbox-head"><b>${esc(m.client)}</b><small>${date(m.at)}${showCase&&c?` · <a href="#expedientes/${encodeURIComponent(c.id)}">${esc(c.title)}</a>`:''}</small></div><p>${esc(m.text)}</p>${m.reply?`<div class="inbox-reply"><small>Respuesta enviada · ${date(m.repliedAt)}</small><p>${esc(m.reply)}</p></div>`:button('Responder','reply-message',`data-message-id="${esc(m.id)}"`,'dark')}</article>`;
}
function lawyerInbox() {
  const all=[...(state.messages||[])].sort(byDateDesc);
  const pending=all.filter(m=>!m.reply);
  const shown=[...pending,...all.filter(m=>m.reply)].slice(0,4);
  return `<section class="surface inbox"><div class="section-head"><div><span class="eyebrow">DESDE EL PORTAL DE CLIENTES</span><h2>Consultas de clientes</h2></div><span class="inbox-count${pending.length?' has-pending':''}">${pending.length} pendiente${pending.length===1?'':'s'}</span></div>
    ${shown.length?`<div class="inbox-list">${shown.map(m=>lawyerMessage(m)).join('')}</div>`:noData('No hay consultas de clientes.')}</section>`;
}
function demoBar() {
  const message='Hola, Santiago. Vi la demo de Mi Estudio Digital y quisiera más información para mi estudio.';
  return `<div class="demo-bar-inner">
    <span class="demo-bar-label"><img src="./gsp-logo.png" alt="" width="24" height="24"><span><b>Demo de Mi Estudio Digital</b><small>GSP Consultora Integral · Datos ficticios</small></span></span>
    <nav class="demo-bar-links" aria-label="Opciones de la demostración">
      <button type="button" class="demo-link" data-action="tour-start">▶ Recorrido guiado</button>
      <a class="demo-link" href="#portal">Entrar como cliente</a>
      <a class="demo-link" href="#panel">Probar la app del abogado</a>
      <button type="button" class="demo-link" data-action="brand-open">Probalo con tu marca</button>
      <a class="demo-link demo-whatsapp" href="${esc(commercialWhatsAppLink(message))}" target="_blank" rel="noopener noreferrer">Consultar por WhatsApp ↗</a>
    </nav>
  </div>`;
}
function tourDock() {
  const step=tourSteps[guideStep];
  if(!step)return '';
  const route=currentRoute();
  const onStep=step.hash.slice(1).split('/').every((part,index)=>part===route[index]);
  return `<aside class="tour-dock" aria-label="Recorrido guiado"><div class="tour-dock-top"><span>RECORRIDO GUIADO</span><strong>${guideStep+1} / ${tourSteps.length}</strong></div><div class="tour-progress"><i style="width:${(guideStep+1)/tourSteps.length*100}%"></i></div><h2>${esc(step.title)}</h2><p>${esc(step.description)} ${onStep?'':`<a href="${step.hash}">Volver a este paso</a>`}</p><div class="tour-dock-actions">${step.action?button(step.actionLabel,step.action,'','dark'):''}${button('Salir','tour-exit')}${guideStep>0?button('← Anterior','tour-prev'):''}${button(guideStep===tourSteps.length-1?'Finalizar ✓':'Siguiente →','tour-next','','gold')}</div></aside>`;
}
function head(title,subtitle,actions='') {
  return `<div class="page-head"><div><h1 class="page-title">${title}</h1><p>${subtitle}</p></div><div class="head-actions">${actions}</div></div>`;
}
function frame(active, content) {
  const nav=[['panel','Resumen','◫'],['expedientes','Expedientes','▤'],['clientes','Clientes','♙'],['agenda','Agenda y plazos','◷'],['documentos','Documentos','▧']];
  return `<div class="workspace-shell"><aside class="app-sidebar"><div class="side-top"><span class="side-small">MI ESTUDIO DIGITAL</span><span class="side-studio">${logoMarkup('sample-monogram')}<strong>${esc(state.brand.studio)}</strong></span><span class="side-status"><span></span> Datos de demostración</span></div><div class="side-group">ESPACIO DE TRABAJO</div><nav aria-label="Menú de gestión">${nav.map(([id,label,icon])=>`<a href="#${id}" class="side-link ${active===id?'active':''}" ${active===id?'aria-current="page"':''}><span class="side-icon">${icon}</span>${label}</a>`).join('')}</nav><div class="side-bottom"><a href="#inicio">◈ Ver la web del estudio ↗</a><a href="#portal">▣ Ver el portal de clientes ↗</a><small>Registros ficticios.<br>Sin conexión a expedientes judiciales.</small></div></aside><section class="workspace-main"><div class="workspace-top"><div class="crumbs"><span class="indicator"></span> APP DE GESTIÓN / ${esc(active.toUpperCase())}</div><div class="top-account"><span class="role-badge">DEMO</span><span class="account-circle">${esc(demoLawyer.initials)}</span><span class="account-label">${esc(demoLawyer.name)}</span>${button('Cerrar sesión','lawyer-logout')}</div></div><div class="workspace-body">${content}</div></section></div>`;
}
function lawyerLogin() {
  return `<section class="lawyer-login"><div class="wrap app-login-top"><span class="app-login-brand"><img src="./gsp-logo.png" alt="" width="34" height="34"><span><b>Mi Estudio Digital</b><small>App de gestión para estudios jurídicos</small></span></span><a href="#inicio">Ir a la web del estudio ↗</a></div><div class="wrap lawyer-login-grid">
    <div class="surface lawyer-login-card">
      <span class="eyebrow">APP DE GESTIÓN · MI ESTUDIO DIGITAL</span>
      <h1 tabindex="-1">Ingresá a tu estudio</h1>
      <p>Es la misma app para todos los abogados. Con tu usuario entrás a tus propios clientes y expedientes, conectados con la web de tu estudio.</p>
      <p class="install-note"><b>En el servicio, la app se instala en tu celular o computadora</b> con un link que te enviamos. Acá la probás desde el navegador, sin instalar nada.</p>
      <form id="lawyer-login" class="fields client-login-form">
        ${field('Usuario','username',demoLawyer.username,'text','required autocomplete="off"')}
        ${field('Contraseña','password','','password','required autocomplete="off"')}
        ${lawyerLoginError?`<p role="alert" class="login-error">${esc(lawyerLoginError)}</p>`:''}
        <button class="button dark">Ingresar a la app ↗</button>
      </form>
      <div class="sample-credentials"><b>Abogado de muestra: ${esc(demoLawyer.name)}</b>${button('Entrar como abogado de muestra','lawyer-sample')}<small>Para probar el formulario: <strong>${esc(demoLawyer.username)}</strong> / <strong>${esc(demoLawyer.password)}</strong></small></div>
      <p class="tiny muted">Ingreso simulado en este navegador: no es una autenticación real ni guarda contraseñas en un servidor.</p>
    </div>
    <aside class="lawyer-login-aside">
      <span class="eyebrow light-eyebrow">UNA APP, MUCHOS ESTUDIOS</span>
      <h2>Al ingresar, la app carga <em>tu estudio.</em></h2>
      <div>✓ Tu nombre, tu logo y tus colores</div>
      <div>✓ Tus clientes y sus expedientes</div>
      <div>✓ Tu agenda, tareas y documentos</div>
      <div>✓ Lo que compartís llega al portal de tu web</div>
      <small>Otro abogado entra a la misma app con su usuario y ve solamente lo suyo.</small>
    </aside>
  </div></section>`;
}
function caseTable(rows) {
  return rows.length ? `<div class="table-scroll"><table><thead><tr><th>Expediente</th><th>Organismo</th><th>Cliente</th><th>Materia</th><th>Prioridad</th><th>Estado</th><th>Vencimiento</th></tr></thead><tbody>${rows.map(c=>`<tr><td class="table-main"><a href="#expedientes/${encodeURIComponent(c.id)}">${esc(c.title)}</a><small>${esc(c.id)} · ${esc(c.fileNumber)}</small></td><td>${esc(c.court||'Sin organismo')}</td><td>${esc(c.client)}</td><td>${esc(c.area)}</td><td>${priority(c.priority)}</td><td>${badge(c.status)}</td><td class="nowrap">${date(c.deadline)}</td></tr>`).join('')}</tbody></table></div>` : noData('No encontramos expedientes para mostrar.');
}
function panel() {
  const {upcoming,overdue}=scheduledCases();
  const active=state.cases.filter(c=>c.status!=='Archivado').length, urgent=state.cases.filter(c=>c.priority==='Urgente'&&c.status!=='Archivado').length;
  return frame('panel', head('Bienvenido/a a tu estudio', 'Este es el estado general de tu estudio de ejemplo.', button('＋ Nuevo expediente','new','','dark')) + `
  <div class="tip-banner"><div><span class="tip-icon">ⓘ</span><b>Estudio de demostración</b><p>Clientes, expedientes y archivos ficticios. Los cambios se guardan solo en este navegador.</p></div></div>
  <div class="metric-grid">
    <div class="metric"><span>Expedientes activos</span><strong>${active}</strong><small>◉ En seguimiento</small></div>
    <div class="metric"><span>Clientes registrados</span><strong>${clients().length}</strong><small>♙ Contactos de ejemplo</small></div>
    <div class="metric"><span>Próximos vencimientos</span><strong>${upcoming.length}</strong><small>${overdue.length?overdue.length+' vencidos':'◷ Agenda del estudio'}</small></div>
    <div class="metric attention"><span>Atención prioritaria</span><strong>${urgent}</strong><small>! Casos urgentes</small></div>
  </div>
  <div class="dashboard-grid"><section class="surface"><div class="section-head"><div><span class="eyebrow">SEGUIMIENTO</span><h2>Expedientes recientes</h2></div><a href="#expedientes" class="text-link">Ver todos ↗</a></div>${caseTable(state.cases.slice(0,4))}</section>
  <section class="surface"><div class="section-head"><div><span class="eyebrow">PRÓXIMAS ACCIONES</span><h2>Agenda cercana</h2></div><a class="text-link" href="#agenda">Ver agenda ↗</a></div><div class="mini-agenda">${upcoming.length?upcoming.slice(0,4).map(c=>`<a href="#expedientes/${encodeURIComponent(c.id)}" class="mini-event"><span class="event-date"><b>${c.deadline.slice(8,10)}</b><small>${month(c.deadline)}</small></span><span><strong>${esc(c.task||'Control del caso')}</strong><small>${esc(c.client)}</small></span><span>↗</span></a>`).join(''):noData('No hay vencimientos próximos.')}</div></section></div>
  ${lawyerInbox()}
  <div class="quick-actions"><div><b>¿Querés mostrar el flujo completo?</b><p>Registrá una novedad en el expediente Olmedo y consultala desde el portal del cliente.</p></div><a href="#expedientes/DEMO-001" class="button dark">Abrir expediente de ejemplo ↗</a></div>
  `);
}
function listing() {
  return frame('expedientes', head('Consulta de expedientes', 'Vista para abogados, organizada por carátula, organismo y número de causa.', button('＋ Nuevo expediente','new','','dark')) + `<div class="hint"><b>Vista inspirada en la consulta de la MEV:</b> estos son registros ficticios cargados en la demo, no movimientos obtenidos de la Suprema Corte. <a href="https://mev.scba.gov.ar/" target="_blank" rel="noopener noreferrer">Ir a la MEV oficial ↗</a></div><div class="surface"><div class="list-toolbar"><div class="search-wrap"><span>⌕</span><input id="case-query" type="search" aria-label="Buscar expedientes" placeholder="Buscar por carátula, causa, receptoría u organismo"></div><select id="case-status" aria-label="Filtrar expedientes por estado"><option value="">Todos los estados</option>${choices(statuses)}</select></div><div id="case-results">${caseTable(state.cases)}</div></div>`);
}
function clientsView() {
  const list=clients();
  return frame('clientes',head('Clientes y accesos', 'Decidí qué expedientes de ejemplo podrá ver cada cliente con su usuario de demostración.') + `
  <div class="hint"><b>Demo:</b> usuarios y contraseñas inventados, guardados solo en este navegador.</div>
  <div class="client-grid">${list.map(c=>{
    const access=state.accounts.find(a=>a.name===c.name);
    const allowed=access?.allowedCaseIds.filter(id=>c.files.some(f=>f.id===id)).length||0;
    return `<article class="client-card">
      <div class="client-card-head"><span class="client-avatar">${esc(c.name.split(' ').map(w=>w[0]).slice(0,2).join(''))}</span><div><strong>${esc(c.name)}</strong><small>${access?'◉ Acceso de prueba configurado':'○ Sin acceso de prueba'}</small></div></div>
      <div class="client-facts"><span>Expedientes del cliente</span><b>${c.files.length}</b></div>
      <div class="client-facts"><span>Visibles en su portal</span><b>${allowed}</b></div>
      <div class="client-facts"><span>Usuario de demostración</span><b>${access?esc(access.username):'Sin asignar'}</b></div>
      <div class="client-actions">${button(access?'Editar usuario y permisos':'Crear usuario y permisos','client-access',`data-client-name="${esc(c.name)}"`,'dark')}${access?button('Probar acceso ↗','client-preview',`data-client-name="${esc(c.name)}"`):''}</div>
    </article>`;
  }).join('')}</div>`);
}

function accountForm(clientName) {
  const person=clients().find(c=>c.name===clientName);
  if(!person)return;
  const access=state.accounts.find(a=>a.name===clientName);
  const suggestion=clientName.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'.').replace(/^\.|\.$/g,'')+'.demo';
  showDialog('Acceso y expedientes autorizados',`
    <form id="client-access-form" class="fields" data-client-name="${esc(clientName)}">
      <p>Cliente ficticio: <b>${esc(clientName)}</b></p>
      ${field('Usuario de demostración','username',access?.username||suggestion,'text','required minlength="4" maxlength="60" autocomplete="off"')}
      ${field('Contraseña ficticia (visible solo para esta demostración)','password',access?.password||'demo1234','text','required minlength="6" maxlength="60" autocomplete="off"')}
      <fieldset class="permissions-fieldset"><legend>Expedientes que podrá consultar</legend>
        ${person.files.map(c=>`<label class="checkbox-row"><input type="checkbox" name="caseIds" value="${esc(c.id)}" ${access?.allowedCaseIds.includes(c.id)?'checked':''}><span>${esc(c.title)}</span></label>`).join('')}
      </fieldset>
      <p class="tiny muted">Si no seleccionás ningún expediente, el usuario de prueba no verá ninguna causa. Las novedades también deben estar marcadas como compartidas.</p>
      <div class="form-actions">${button('Cancelar','close')}<button class="button dark">Guardar acceso de prueba</button></div>
    </form>`);
}
function agendaView() {
  const {upcoming,overdue}=scheduledCases();
  const sections=[['Próximas fechas',upcoming,'No hay vencimientos próximos.'],['Vencimientos pasados',overdue,'No hay vencimientos pasados.']];
  return frame('agenda',head('Agenda y vencimientos','Fechas y compromisos de los expedientes de ejemplo.') +
    `${sections.map(([title,items,empty])=>`<section class="surface"><div class="section-head"><h2>${title}</h2><span class="muted">${items.length}</span></div>
      <div class="agenda-list">${items.length?items.map(c=>`<div class="agenda-item"><div class="date-tile"><strong>${c.deadline.slice(8,10)}</strong><span>${month(c.deadline)}</span></div><div class="agenda-main"><b>${esc(c.task || 'Control de expediente')}</b><p>${esc(c.title)}</p><span>${date(c.deadline)} · ${esc(c.court||'Sin organismo informado')}</span></div><div class="agenda-end">${priority(c.priority)}<a href="#expedientes/${encodeURIComponent(c.id)}">Ver expediente</a></div></div>`).join(''):noData(empty)}</div>
    </section>`).join('')}`);
}
function docsView() {
  const list=createdDocs();
  return frame('documentos',head('Documentación', 'Archivos organizados por expediente: PDF, Word e imágenes en esta demostración.', '<a href="#expedientes" class="button dark small">Abrir expedientes ↗</a>') +
    `<div class="hint"><b>Archivos de prueba:</b> los PDF, Word e imágenes que adjuntes se guardan solo en este navegador. No se suben a ningún servidor. Usá únicamente archivos ficticios.</div>
    <div class="doc-grid">${list.length?list.map(({case:c,index,...d})=>`<article class="doc-card"><div class="doc-symbol">${d.uploaded?'📎':'▤'}</div><div><h3>${esc(d.name)}</h3><p>${esc(c.id)} · ${esc(c.client)}<br>${esc(docLabel(d))}</p><span class="doc-visibility">${d.shared?'◉ Visible al cliente':'◎ Solo estudio'}</span><div class="doc-actions">${docActions(c,d,index)}<a class="text-link" href="#expedientes/${encodeURIComponent(c.id)}">Ver caso ↗</a></div></div></article>`).join(''):noData('Abrí un expediente para adjuntar tu primer archivo de prueba.')}</div>`);
}
function rows(c) {
  return `<div class="case-facts mev-facts"><div><span>Carátula</span><strong>${esc(c.title)}</strong></div><div><span>Número de causa</span><strong>${esc(c.fileNumber||'Sin informar')}</strong></div><div><span>Departamento judicial</span><strong>${esc(c.department||'Sin informar')}</strong></div><div><span>Organismo</span><strong>${esc(c.court||'Sin informar')}</strong></div><div><span>Número de receptoría</span><strong>${esc(c.receptoria||'Sin informar')}</strong></div><div><span>Fecha de inicio</span><strong>${date(c.initiatedAt)}</strong></div><div><span>Materia / fuero</span><strong>${esc(c.area)}</strong></div><div><span>Estado de seguimiento</span><strong>${esc(c.status)}</strong></div><div><span>Cliente</span><strong>${esc(c.client)}</strong></div><div><span>Parte contraria</span><strong>${esc(c.opposing||'Sin informar')}</strong></div><div><span>Profesional</span><strong>${esc(c.responsible||'Sin informar')}</strong></div><div><span>Usuario demo del cliente</span><strong>${esc(state.accounts.find(a=>a.name===c.client)?.username||'Sin configurar')}</strong></div></div>`;
}
function entries(c,type,portal=false) {
  const elements=(c[type]||[]).map((e,index)=>({...e,index})).filter(e=>!portal||e.shared).sort((a,b)=>type==='notes'?String(b.at||'').localeCompare(String(a.at||'')):0);
  if(!elements.length) return noData(type==='notes'?'Todavía no hay movimientos disponibles.':'No hay documentación para mostrar.');
  return `<div class="entry-list">${elements.map(e=>`<div class="entry ${type==='docs'?'file-entry':''}"><span class="entry-dot">${type==='notes'?'↗':e.uploaded?'📎':'▤'}</span><div>${type==='notes'?`<span class="entry-kind">${esc(e.kind||'Novedad')}</span><strong>${esc(e.title||e.body)}</strong>${e.title?`<p class="entry-body">${esc(e.body)}</p>`:''}`:`<strong>${esc(e.name)}</strong>`}<small>${[date(e.at),type==='docs'?esc(docLabel(e)):'',!portal?(e.shared?'Visible al cliente':'Solo estudio'):''].filter(Boolean).join(' · ')}</small>${type==='docs'?docActions(c,e,e.index,portal):''}</div></div>`).join('')}</div>`;
}
function movementList(c) {
  const notes=(c.notes||[]).map((n,index)=>({...n,index})).sort((a,b)=>String(b.at||'').localeCompare(String(a.at||'')));
  return `<div class="mev-activity" id="mev-activity"><div class="mev-activity-intro"><div><span class="eyebrow">HISTORIAL DE ACTUACIONES</span><h2>Movimientos del expediente</h2><p>Consulta cronológica de ejemplo. Abrí una actuación para leer el texto completo y decidir si puede verla el cliente.</p></div>${button('＋ Registrar actuación','note',`data-id="${esc(c.id)}"`,'dark')}</div>
  <div class="mev-activity-head"><span>FECHA</span><span>ACTUACIÓN / TIPO</span><span>VISIBILIDAD</span><span>DETALLE</span></div>
  ${notes.length?notes.map(n=>`<details class="mev-act"><summary><span class="mev-act-date">${date(n.at)}</span><span class="mev-act-desc"><b>${esc(n.kind||'MOVIMIENTO')}</b><strong>${esc(n.title||String(n.body||'Actuación sin título').slice(0,75))}</strong></span><span class="mev-act-visibility ${n.shared?'is-shared':''}">${n.shared?'Visible al cliente':'Solo estudio'}</span><span class="mev-act-open">Ver detalle ＋</span></summary><div class="mev-act-expanded"><span class="eyebrow">DETALLE DEL MOVIMIENTO · TEXTO FICTICIO</span><p>${esc(n.body)}</p><div class="mev-act-footer"><span>Registrado: ${date(n.at)}</span>${button(n.shared?'Ocultar al cliente':'Compartir con el cliente','toggle-movement',`data-id="${esc(c.id)}" data-index="${n.index}"`,n.shared?'outline':'dark')}</div></div></details>`).join(''):noData('Todavía no hay actuaciones de ejemplo para esta causa.')}
  <p class="mev-act-disclaimer">Las actuaciones se cargan manualmente y no se consultan ni actualizan desde la MEV. No son notificaciones judiciales.</p></div>`;
}
function detail(c) {
  if(!c) return frame('expedientes',head('No encontramos ese expediente','Podés volver al listado y elegir otro asunto.')+'<a href="#expedientes" class="button dark">Volver a expedientes</a>');
  const tasks=c.checklist||[], done=tasks.filter(x=>x.done).length;
  const latest=[...(c.notes||[])].sort((a,b)=>String(b.at||'').localeCompare(String(a.at||'')))[0];
  return frame('expedientes', `<a class="breadcrumbs" href="#expedientes">← Volver a expedientes</a>` + head(esc(c.title), `${esc(c.id)} · Actualizado ${date(c.updatedAt)}`, button('Editar ficha','edit',`data-id="${esc(c.id)}"`,'dark')) + `
  <div class="mev-banner"><div><span>CONSULTA DE CAUSA · VISTA DEL ABOGADO</span><strong>Ficha judicial de demostración</strong><p>Diseño inspirado en la consulta de expedientes de la MEV, con información ficticia y carga manual.</p></div><a href="https://mev.scba.gov.ar/" target="_blank" rel="noopener noreferrer">Consultar MEV oficial ↗</a></div>
  <section class="surface mev-file-card"><div class="mev-file-head"><div><span class="eyebrow">DATOS DE LA CAUSA</span><h2>${esc(c.title)}</h2><p>${esc(c.court||'Organismo no informado')} · ${esc(c.department||'Departamento no informado')}</p></div><div class="mev-file-num"><span>N.º DE CAUSA</span><strong>${esc(c.fileNumber||c.id)}</strong></div></div>${rows(c)}<p class="tiny muted">Todos los números y organismos de esta vista son ilustrativos. Consultá el sistema judicial oficial para información auténtica.</p></section>
  <section class="mev-stats"><div><span>ÚLTIMA ACTUACIÓN</span><strong>${date(latest?.at||c.updatedAt)}</strong><small>${esc(latest?.title||latest?.body||'Sin movimientos de ejemplo')}</small></div><div><span>ACTUACIONES CARGADAS</span><strong>${(c.notes||[]).length}</strong><small>${(c.notes||[]).filter(n=>n.shared).length} visibles en portal cliente</small></div><div><span>FECHA DE CONTROL INTERNO</span><strong>${date(c.deadline)}</strong><small>${esc(c.task||'Sin tarea pendiente')}</small></div></section>
  <section class="surface mev-movement-surface">${movementList(c)}</section>
  <div class="case-summary"><div><span>ESTADO ACTUAL</span>${badge(c.status)}</div><div><span>PRIORIDAD</span>${priority(c.priority)}</div><div><span>AVANCE ORIENTATIVO</span><div class="progress"><i style="width:${Math.min(100,Math.max(0,Number(c.progress)||0))}%"></i></div><strong>${Number(c.progress)||0}%</strong></div><div><span>VENCIMIENTO REGISTRADO</span><strong>${date(c.deadline)}</strong></div></div>
  <div class="detail-grid"><div class="detail-main">
    <section class="surface"><div class="section-head file-section-head"><h2>Documentos del expediente</h2><div class="file-header-actions">${button('＋ Adjuntar PDF / Word','upload-files',`data-id="${esc(c.id)}"`,'dark')}${button('＋ Nota de texto','doc',`data-id="${esc(c.id)}"`)}</div></div>
    <p class="file-help">Podés adjuntar PDF, Word o imágenes, y decidir qué archivo podrá descargar el cliente de prueba. Solo se guardan en este navegador.</p>${entries(c,'docs')}</section>
  </div><div class="detail-aside">
    <section class="surface"><div class="section-head"><h2>Lista de tareas</h2>${button('＋ Nueva tarea','task',`data-id="${esc(c.id)}"`)}</div><div class="task-progress">${done} de ${tasks.length} realizadas</div><div class="progress thin"><i style="width:${tasks.length?done/tasks.length*100:0}%"></i></div><div class="task-list">${tasks.map((t,i)=>`<label class="task-item"><input type="checkbox" data-task-index="${i}" data-case-id="${esc(c.id)}" ${t.done?'checked':''}><span class="${t.done?'done':''}">${esc(t.title)}</span></label>`).join('')}</div></section>
    <section class="surface"><div class="section-head"><h2>Peritos</h2>${button('＋ Registrar','expert',`data-id="${esc(c.id)}"`)}</div>${(c.experts||[]).length?c.experts.map(e=>`<div class="compact-entry"><strong>${esc(e.name)}</strong><small>${esc(e.specialty)} · ${esc(e.status)}</small></div>`).join(''):noData('Sin peritos registrados en este ejemplo.')}</section>
    <section class="surface"><div class="section-head"><h2>Oficios y diligencias</h2>${button('＋ Registrar','oficio',`data-id="${esc(c.id)}"`)}</div>${(c.oficios||[]).length?c.oficios.map((o,i)=>`<div class="compact-entry"><strong>${esc(o.entity)}</strong><small>${esc(o.status)} · ${date(o.at)}</small>${o.status!=='Diligenciado'?button('Marcar diligenciado','oficio-done',`data-id="${esc(c.id)}" data-index="${i}"`):''}</div>`).join(''):noData('Aún no se registraron oficios.')}</section>
    <section class="surface"><div class="section-head"><h2>Mensajes del cliente</h2></div>${(()=>{const list=(state.messages||[]).filter(m=>m.caseId===c.id).sort(byDateDesc);return list.length?`<div class="inbox-list">${list.map(m=>lawyerMessage(m,false)).join('')}</div>`:noData('El cliente todavía no envió mensajes.');})()}</section>
    <div class="portal-tip"><span>▣ VISTA DEL CLIENTE</span><h3>¿Cómo recibe las novedades?</h3><p>Primero ingresa con usuario y contraseña de prueba. Después ve solamente los expedientes autorizados y sus documentos compartidos.</p>${button('Probar ingreso de este cliente ↗','client-case',`data-id="${esc(c.id)}"`,'gold')}</div>
  </div></div>`);
}
function portal() {
  const account=state.accounts.find(a=>a.id===activeClientId);
  const allowed=account ? state.cases.filter(c=>c.client===account.name && account.allowedCaseIds.includes(c.id)) : [];
  const selected=allowed.find(c=>c.id===lookup) || allowed[0] || null;
  const suggested=state.accounts.find(a=>a.name===preferredClientName) || state.accounts[0];
  const sampleAccount=state.accounts.find(a=>a.id===sampleClientId);
  return `<div class="sample-site studio-portal">${studioHeader('portal')}
  <section class="portal-header"><div class="wrap"><span class="eyebrow light-eyebrow">PORTAL DE CLIENTES · ${esc(state.brand.studio.toLocaleUpperCase('es-AR'))}</span><h1>Tu trámite, <em>a un clic.</em></h1><p>Ingresá con el usuario que te dio tu abogado y consultá tus expedientes cuando quieras, sin necesidad de llamar al estudio.</p></div></section>
  <div class="wrap portal-body">
    <div class="hint"><b>Acceso de ejemplo:</b> los usuarios y claves son ficticios. Este prototipo no autentica usuarios en un servidor ni protege expedientes reales. Nunca ingresar información confidencial.</div>
    ${!account?`<div class="portal-grid">
      <section class="surface portal-search"><div class="eyebrow">INGRESO DE CLIENTES</div><h2>Accedé a tu espacio privado</h2><p>Probá el flujo con un usuario y contraseña de demostración.</p>
        <form id="client-login" class="fields client-login-form">
          ${field('Usuario','username',suggested?.username||'','text','required autocomplete="off"')}
          ${field('Contraseña','password','','password','required autocomplete="off"')}
          ${clientLoginError?`<p role="alert" class="login-error">${esc(clientLoginError)}</p>`:''}
          <button class="button dark">Ingresar a mis expedientes ↗</button>
        </form>${sampleAccount?`<div class="sample-credentials"><b>Perfil ficticio de Valentina</b>${button('Entrar como cliente de muestra','sample-client')}${sampleAccount.username==='valentina.demo'&&sampleAccount.password==='demo1234'?'<small>Para probar el formulario: <strong>valentina.demo</strong> / <strong>demo1234</strong></small>':''}</div>`:''}
      </section><aside class="portal-help"><span>¿QUÉ VA A ENCONTRAR TU CLIENTE?</span><div>✓ Sus propios expedientes autorizados</div><div>✓ Estado y últimas novedades compartidas</div><div>✓ Documentos habilitados por el abogado</div><div>✓ Acceso independiente de otros clientes</div><small>El estudio decide qué expedientes y documentos ve cada cliente.</small></aside>
    </div>`:`
    <div class="client-welcome"><div><span class="eyebrow">SESIÓN DE EJEMPLO</span><h2 tabindex="-1">Bienvenido/a, ${esc(account.name)}</h2><p>Estos son los expedientes que tu estudio te habilitó para consultar.</p></div>${button('Cerrar sesión','client-logout')}</div>
    <div class="client-portal-layout">
      <aside class="surface client-cases"><div class="eyebrow">MIS EXPEDIENTES</div><h3>Mis trámites (${allowed.length})</h3>
        ${allowed.length?allowed.map(c=>`<button type="button" class="client-case ${selected?.id===c.id?'selected':''}" data-action="select-client-case" data-id="${esc(c.id)}"><strong>${esc(c.title)}</strong><small>${esc(c.id)} · ${esc(c.status)}</small></button>`).join(''):noData('El estudio todavía no te habilitó expedientes en esta demo.')}
      </aside>
      ${selected?`<div class="client-case-detail"><div class="portal-result-head"><div><span class="eyebrow">EXPEDIENTE ${esc(selected.id)}</span><h2>${esc(selected.title)}</h2><p>Cliente: ${esc(selected.client)}</p></div>${badge(selected.status)}</div>
      <div class="portal-result-grid"><div class="surface"><h3>Estado del trámite</h3>${selected.nextStep?`<div class="next-step"><span>PRÓXIMO PASO</span><p>${esc(selected.nextStep)}</p></div>`:''}<div class="portal-progress"><span>Avance del trámite</span><div class="progress"><i style="width:${Math.min(100,Math.max(0,Number(selected.progress)||0))}%"></i></div><strong>${Math.min(100,Math.max(0,Number(selected.progress)||0))}%</strong></div><div class="info-pairs"><div><span>Juzgado</span><strong>${esc(selected.court||'Sin informar')}</strong></div><div><span>Número de causa</span><strong>${esc(selected.fileNumber||'Sin informar')}</strong></div><div><span>Materia</span><strong>${esc(selected.area)}</strong></div><div><span>Última novedad</span><strong>${date(selected.updatedAt)}</strong></div><div><span>Profesional a cargo</span><strong>${esc(selected.responsible||'Estudio')}</strong></div></div><span class="muted tiny">Información ilustrativa sin valor judicial.</span></div><div class="surface"><h3>Novedades compartidas</h3>${entries(selected,'notes',true)}</div><div class="surface"><h3>Documentos autorizados</h3>${entries(selected,'docs',true)}</div>${clientMessages(selected)}</div></div>`:'<div class="surface">'+noData('Sin expedientes habilitados.')+'</div>'}
    </div>`}
    <div class="portal-return"><a class="button outline" href="#inicio">← Volver a la web del estudio</a></div>
  </div>
  ${studioFooter()}</div>`;
}
function brandForm() {
  const b=state.brand;
  showDialog('Probalo con tu marca',`<form id="branding" class="fields settings-form">
    <p>Poné el nombre, el logo y el color de tu estudio para ver cómo quedarían tu web, tu portal de clientes y tu app. Se guarda solo en este navegador.</p>
    ${field('Nombre del estudio','studio',b.studio,'text','required maxlength="70"')}
    <label>Presentación del estudio<textarea name="subtitle" required maxlength="250" rows="3">${esc(b.subtitle)}</textarea></label>
    ${field('Color institucional','color',b.color,'color','required')}
    <label>Logo (opcional)<input name="logoFile" type="file" accept="image/png,image/jpeg,image/webp"><small class="muted">PNG, JPG o WebP, hasta 180 KB.</small></label>
    ${safeLogo()?button('Quitar logo actual','remove-logo'):''}
    <div class="form-row">${field('Correo del estudio (opcional)','email',b.email,'email','maxlength="120"')}${field('WhatsApp del estudio (opcional)','phone',b.phone,'tel','maxlength="35" placeholder="+54 9 11..."')}</div>
    <div class="form-actions">${button('Restablecer demo','reset')}<button class="button dark">Ver mi marca</button></div>
  </form>`);
}
function render() {
  const [page,id]=currentRoute();
  const internal=appPages.includes(page);
  document.body.dataset.screen=internal?'internal':page==='portal'?'portal':'sample';
  branding();
  app.innerHTML=internal&&!lawyerSignedIn?lawyerLogin()
    :page==='panel'?panel()
    :page==='expedientes'?(id?detail(state.cases.find(c=>c.id===id)):listing())
    :page==='clientes'?clientsView()
    :page==='agenda'?agendaView()
    :page==='documentos'?docsView()
    :page==='portal'?portal()
    :studioSite();
  document.body.classList.toggle('tour-active',guideStep>=0);
  if(guideStep>=0)app.insertAdjacentHTML('beforeend',tourDock());
  if(publicAnchors.includes(page))requestAnimationFrame(()=>document.getElementById(page)?.scrollIntoView({block:'start'}));
  renderAssistant();
  afterRender({page,id,signedIn:lawyerSignedIn});
}
function showDialog(title,html) {
  dialog.innerHTML=`<div class="dialog-head"><h2 id="dialog-title">${title}</h2>${button('×','close','','outline')}</div>${html}`;
  dialog.showModal();
}
function caseForm(c) {
  showDialog(c?'Editar expediente':'Nuevo expediente de prueba',`<form class="fields" id="case-form" data-id="${esc(c?.id||'')}">
    ${field('Carátula','title',c?.title,'text','required maxlength="130"')}
    ${field('Nombre del cliente (ficticio)','client',c?.client,'text','required maxlength="80"')}
    <div class="form-row"><label>Materia<select name="area">${choices(areas,c?.area||areas[0])}</select></label><label>Estado<select name="status">${choices(statuses,c?.status||statuses[0])}</select></label></div>
    <div class="form-row">${field('Número de causa','fileNumber',c?.fileNumber,'text','maxlength="60"')}${field('Número de receptoría','receptoria',c?.receptoria,'text','maxlength="60"')}</div>
    ${field('Departamento judicial','department',c?.department,'text','maxlength="100"')}
    ${field('Juzgado / Tribunal / Organismo','court',c?.court,'text','maxlength="120"')}
    <div class="form-row">${field('Fecha de inicio','initiatedAt',c?.initiatedAt,'date')}${field('Vencimiento interno','deadline',c?.deadline,'date')}</div>
    <div class="form-row"><label>Prioridad<select name="priority">${choices(priorities,c?.priority||'Normal')}</select></label><label>Avance orientativo (0 a 100)<input type="number" name="progress" min="0" max="100" value="${esc(c?.progress??10)}"></label></div>
    ${field('Parte contraria','opposing',c?.opposing,'text','maxlength="100"')}${field('Profesional responsable','responsible',c?.responsible,'text','maxlength="100"')}${field('Tarea siguiente (interna)','task',c?.task,'text','maxlength="120"')}<label>Próximo paso para el cliente (se ve en su portal)<textarea name="nextStep" rows="2" maxlength="300">${esc(c?.nextStep||'')}</textarea></label>
    <p class="tiny muted">Ficha de ejemplo para el abogado. No ingreses datos de causas verdaderas en esta demostración local.</p>
    <div class="form-actions">${button('Cancelar','close')}<button class="button dark">Guardar expediente</button></div></form>`);
}
function entryForm(c,type) {
  const headings={notes:'Registrar actuación de ejemplo',docs:'Agregar nota documental de prueba',checklist:'Nueva tarea',experts:'Registrar perito',oficios:'Registrar oficio'};
  const inner=type==='notes'?`<div class="form-row"><label>Tipo de actuación<select name="kind" required><option>MOVIMIENTO</option><option>PRESENTACIÓN</option><option>PROVEÍDO</option><option>RESOLUCIÓN</option><option>NOTIFICACIÓN</option><option>AUDIENCIA</option><option>OFICIO</option></select></label>${field('Fecha de actuación','at',today(),'date','required')}</div>${field('Título del movimiento','title','','text','required maxlength="130"')}<label>Texto de la actuación<textarea name="body" rows="5" maxlength="2200" required></textarea></label><label class="checkbox-row"><input type="checkbox" name="shared"> Habilitar esta actuación para el cliente</label><p class="tiny muted">Carga manual de ejemplo: no realiza presentaciones ni consulta movimientos judiciales reales.</p>`
    :type==='docs'?`${field('Nombre del documento','name','','text','required maxlength="100"')}<label>Contenido de texto ficticio<textarea name="body" rows="4" maxlength="4000" required></textarea></label><label class="checkbox-row"><input type="checkbox" name="shared"> Compartir con el cliente</label>`
    :type==='checklist'?field('Descripción de la tarea','title','','text','required maxlength="130"')
    :type==='experts'?`${field('Nombre del perito ficticio','name','','text','required maxlength="90"')}${field('Especialidad','specialty','','text','required maxlength="70"')}<label>Estado<select name="status"><option>Designado</option><option>Informe pendiente</option><option>Informe presentado</option></select></label>`
    :`${field('Organismo destinatario','entity','','text','required maxlength="100"')}<label>Estado<select name="status"><option>Ordenado</option><option>Preparado</option><option>Diligenciado</option></select></label>`;
  showDialog(headings[type],`<form class="fields" id="entry-form" data-id="${esc(c.id)}" data-type="${type}">${inner}<div class="form-actions">${button('Cancelar','close')}<button class="button dark">Guardar en la demo</button></div></form>`);
}
function attachmentForm(c) {
  showDialog('Adjuntar archivos al expediente', `
    <form class="fields attachment-form" id="attachment-form" data-id="${esc(c.id)}">
      <div class="upload-target"><span class="upload-target-icon">📎</span><div><strong>${esc(c.title)}</strong><small>${esc(c.fileNumber||c.id)} · ${esc(c.client)}</small></div></div>
      <label>Seleccionar archivos PDF, Word o imágenes
        <input name="files" type="file" accept=".pdf,.doc,.docx,.jpg,.jpeg,.png,.webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/jpeg,image/png,image/webp" multiple required>
      </label>
      <output class="file-selection" id="upload-summary">Podés seleccionar hasta 8 archivos a la vez.</output>
      <label>Clasificación del documento
        <select name="category"><option>Escrito</option><option>Resolución judicial</option><option>Oficio</option><option>Prueba documental</option><option>Otro documento</option></select>
      </label>
      <label class="checkbox-row"><input name="shared" type="checkbox"> <span>Compartir estos archivos con el cliente en su portal de prueba</span></label>
      <p class="file-warning"><b>Importante:</b> usá solamente documentos ficticios. Los archivos quedan en el almacenamiento local del navegador, sin sincronización ni acceso seguro entre equipos. Máximo 20 MB por archivo y 50 MB por carga.</p>
      <div class="form-actions">${button('Cancelar','close')}<button class="button dark" id="attachment-submit">Adjuntar al expediente</button></div>
    </form>`);
}
function download(c,index) {
  const d=c.docs[Number(index)];
  if(!d)return;
  const file=new Blob([d.name+'\r\n\r\n'+String(d.body||'').replace(/\r?\n/g,'\r\n')+'\r\n\r\nDocumento ficticio · Mi Estudio Digital'],{type:'text/plain;charset=utf-8'});
  const url=URL.createObjectURL(file),a=document.createElement('a');
  const name=String(d.name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z0-9 ._-]/g,'').replace(/\.(pdf|txt)$/i,'').trim()||'documento-de-muestra';
  a.href=url; a.download=name+'.txt';
  a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
function filterCases() {
  const input=document.querySelector('#case-query'),select=document.querySelector('#case-status'),result=document.querySelector('#case-results');
  if(!input||!select||!result)return;
  const q=input.value.trim().toLocaleLowerCase('es-AR'),s=select.value;
  result.innerHTML=caseTable(state.cases.filter(c=>(!s||c.status===s)&&[c.id,c.title,c.client,c.fileNumber,c.receptoria,c.court,c.department,c.area].some(v=>String(v||'').toLocaleLowerCase('es-AR').includes(q))));
}
document.addEventListener('input',e=>{if(e.target.id==='case-query')filterCases();});
document.addEventListener('change',e=>{
  if(e.target.id==='case-status')filterCases();
  if(e.target.matches('#attachment-form input[name="files"]')){
    const files=[...e.target.files];
    const output=document.querySelector('#upload-summary');
    if(output)output.textContent=files.length ? files.map(f=>f.name+' ('+fileSize(f.size)+')').join(' · ') : 'Todavía no seleccionaste archivos.';
  }
  if(e.target.matches('[data-task-index]')){
    const c=state.cases.find(c=>c.id===e.target.dataset.caseId);
    if(c?.checklist[Number(e.target.dataset.taskIndex)]){
      c.checklist[Number(e.target.dataset.taskIndex)].done=e.target.checked;
      save('Tarea actualizada en la demo.');
    }
  }
});
document.addEventListener('click',async e=>{
  const element=e.target.closest('[data-action]');
  if(!element){
    const link=e.target.closest('a[href^="#"]');
    if(link && link.hash===location.hash && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey){
      e.preventDefault();
      navigate();
    }
    return;
  }
  const {action,id,index}=element.dataset;
  const onPortal=currentRoute()[0]==='portal';
  const c=state.cases.find(c=>c.id===id);
  if(action==='new'||(action==='edit'&&c))caseForm(c);
  if(action==='close')dialog.close();
  if(action==='upload-files'&&c&&!onPortal)attachmentForm(c);
  const types={note:'notes',doc:'docs',task:'checklist',expert:'experts',oficio:'oficios'};
  if(types[action]&&c)entryForm(c,types[action]);
  if(action==='client-access')accountForm(element.dataset.clientName);
  if(action==='client-preview'){preferredClientName=element.dataset.clientName;activeClientId=null;lookup='';clientLoginError='';location.hash='portal';render();}
  if(action==='client-case'&&c){
    const granted=state.accounts.some(a=>a.name===c.client && a.allowedCaseIds.includes(c.id));
    if(!granted){location.hash='clientes';notify('Primero habilitá este expediente desde Clientes y accesos.');return;}
    preferredClientName=c.client;activeClientId=null;lookup=c.id;clientLoginError='';location.hash='portal';render();
  }
  if(action==='sample-client'&&onPortal&&state.accounts.some(a=>a.id===sampleClientId)){
    activeClientId=sampleClientId;
    clientLoginError='';
    render();
    document.querySelector('.client-welcome h2')?.focus();
  }
  if(action==='lawyer-sample'){
    setLawyerSession(true);render();notify('Ingresaste como '+demoLawyer.name+' (demo).');
    document.querySelector('.page-title')?.focus?.();
  }
  if(action==='lawyer-logout'){
    setLawyerSession(false);guideStep=-1;location.hash='panel';render();notify('Sesión del abogado cerrada.');
  }
  if(action==='client-logout'){activeClientId=null;lookup='';clientLoginError='';render();notify('Sesión de prueba cerrada.');}
  if(action==='brand-open')brandForm();
  if(action==='assistant-toggle'){
    assistantOpen=!assistantOpen;renderAssistant();
    if(assistantOpen)document.getElementById('assistant-input')?.focus();
  }
  if(action==='assistant-ask')assistantAsk(element.dataset.q);
  if(action==='client-message'&&c)clientMessageForm(c);
  if(action==='reply-message'&&!onPortal&&lawyerSignedIn){
    const m=(state.messages||[]).find(x=>x.id===element.dataset.messageId);
    if(m)showDialog('Responder al cliente',`<form id="reply-form" class="fields" data-message-id="${esc(m.id)}"><p><b>${esc(m.client)}</b> escribió:</p><blockquote class="reply-quote">${esc(m.text)}</blockquote><label>Tu respuesta (la verá en su portal)<textarea name="reply" rows="5" maxlength="1500" required></textarea></label><div class="form-actions">${button('Cancelar','close')}<button class="button dark">Enviar respuesta</button></div></form>`);
  }
  if(action==='studio-whatsapp')notify('En la web de tu estudio, este botón abre un chat de WhatsApp con tu número. Podés cargarlo en «Probalo con tu marca».');
  if(action==='studio-email')notify('En la web de tu estudio, este botón abre un correo a tu dirección. Podés cargarla en «Probalo con tu marca».');
  if(action==='tour-start'){
    if(dialog.open)dialog.close();
    guideStep=0;location.hash=tourSteps[0].hash;render();window.scrollTo({top:0,behavior:'instant'});
    notify('Recorrido guiado iniciado. Seguí los pasos del asistente.');
  }
  if(action==='tour-next'){
    if(tourSteps[guideStep]?.login&&!lawyerSignedIn)setLawyerSession(true);
    if(guideStep>=tourSteps.length-1){guideStep=-1;render();notify('¡Terminaste el recorrido guiado!');}
    else {guideStep+=1;location.hash=tourSteps[guideStep].hash;render();}
  }
  if(action==='tour-prev'&&guideStep>0){guideStep-=1;if(guideStep>tourSteps.findIndex(t=>t.login))setLawyerSession(true);location.hash=tourSteps[guideStep].hash;render();}
  if(action==='tour-exit'){guideStep=-1;render();notify('Recorrido pausado. Podés volver a iniciarlo.');}
  if(action==='remove-logo'){
    state.brand.logoDataUrl='';save('Logo eliminado.');brandForm();
  }
  if(action==='select-client-case'){const account=state.accounts.find(a=>a.id===activeClientId);if(account&&account.allowedCaseIds.includes(id)&&state.cases.some(c=>c.id===id&&c.client===account.name)){lookup=id;render();}}
  if(action==='download'&&c){
    const account=state.accounts.find(a=>a.id===activeClientId);
    if(onPortal&&(!account||c.client!==account.name||!account.allowedCaseIds.includes(c.id)||!c.docs[Number(index)]?.shared))return;
    const doc=c.docs[Number(index)];
    if(doc?.uploaded){
      try{await deliverAttachment(doc);}
      catch(error){notify(error.message||'No pudimos descargar el archivo guardado en este navegador.');}
    } else download(c,index);
  }
  if(action==='preview-file'&&c){
    const account=state.accounts.find(a=>a.id===activeClientId);
    if(onPortal&&(!account||c.client!==account.name||!account.allowedCaseIds.includes(c.id)||!c.docs[Number(index)]?.shared))return;
    const doc=c.docs[Number(index)];
    if(doc?.uploaded&&canPreview(doc)){
      try{await deliverAttachment(doc,true);}
      catch(error){notify(error.message||'No pudimos abrir la vista previa.');}
    }
  }
  if(action==='toggle-document'&&!onPortal&&c?.docs[Number(index)]){
    c.docs[Number(index)].shared=!c.docs[Number(index)].shared;
    save(c.docs[Number(index)].shared?'Documento disponible en el portal del cliente de prueba.':'Documento reservado al estudio.');
  }
  if(action==='remove-document'&&!onPortal&&c?.docs[Number(index)]?.uploaded){
    const doc=c.docs[Number(index)];
    showDialog('Eliminar archivo adjunto',`<form class="fields" id="remove-attachment-form" data-id="${esc(c.id)}" data-document-id="${esc(doc.id)}"><p>¿Eliminar <b>${esc(doc.name)}</b> de este expediente y de este navegador?</p><p class="tiny muted">La eliminación no afecta a documentos de otros dispositivos porque esta demo no los sincroniza.</p><div class="form-actions">${button('Cancelar','close')}<button class="button dark">Sí, eliminar archivo</button></div></form>`);
  }
  if(action==='oficio-done'&&c?.oficios[Number(index)]){c.oficios[Number(index)].status='Diligenciado';save('Oficio marcado como diligenciado.');}
  if(action==='toggle-movement'&&c?.notes[Number(index)]){
    c.notes[Number(index)].shared=!c.notes[Number(index)].shared;
    save(c.notes[Number(index)].shared?'Actuación habilitada en el portal del cliente.':'Actuación reservada para el estudio.');
  }
  if(action==='reset')showDialog('Restablecer demostración',`<form id="reset-form" class="fields"><p>Esta acción reemplaza los cambios realizados en este navegador por los datos ficticios iniciales. No afecta a GSP ni a otros usuarios.</p><div class="form-actions">${button('Cancelar','close')}<button class="button dark">Sí, restablecer</button></div></form>`);
});
document.addEventListener('submit',async e=>{
  const form=e.target;e.preventDefault();
  const data=Object.fromEntries(new FormData(form));
  if(form.id==='assistant-form'){assistantAsk(data.q);return;}
  if(form.id==='client-message-form'){
    const {account}=portalSession();
    const c=state.cases.find(x=>x.id===form.dataset.id);
    const text=String(data.text||'').trim();
    if(!clientCanWrite(account,c)||!text)return;
    state.messages=state.messages||[];
    state.messages.unshift({id:'msg-'+ID(),caseId:c.id,client:account.name,at:today(),text,reply:'',repliedAt:''});
    assistantPrefill='';
    assistantLog.push({from:'bot',html:chatText(`Listo, tu mensaje le llegó a ${c.responsible||'tu abogado'}. Te va a responder por el portal, en «Mensajes con tu abogado».`)});
    dialog.close();save('Mensaje enviado al estudio.');return;
  }
  if(form.id==='reply-form'){
    const m=(state.messages||[]).find(x=>x.id===form.dataset.messageId);
    const reply=String(data.reply||'').trim();
    if(!m||!reply||!lawyerSignedIn)return;
    m.reply=reply;m.repliedAt=today();
    dialog.close();save('Respuesta enviada: el cliente la ve en su portal.');return;
  }
  if(form.id==='studio-contact-form'){
    form.reset();
    showDialog('Consulta de prueba',`<p>En la web real de tu estudio, esta consulta te llega por correo o WhatsApp. En esta demo no se envía ni se guarda.</p><div class="form-actions">${button('Entendido','close','','dark')}</div>`);
    return;
  }
  if(form.id==='lawyer-login'){
    const ok=String(data.username||'').trim().toLowerCase()===demoLawyer.username&&data.password===demoLawyer.password;
    if(!ok){lawyerLoginError='Usuario o contraseña de demostración incorrectos.';render();return;}
    setLawyerSession(true);render();notify('Ingresaste como '+demoLawyer.name+' (demo).');
    return;
  }
  if(form.id==='client-login'){
    const account=state.accounts.find(a=>a.username.toLowerCase()===String(data.username||'').trim().toLowerCase()&&a.password===data.password);
    if(!account){clientLoginError='Usuario o contraseña de demostración incorrectos.';render();return;}
    activeClientId=account.id;preferredClientName=account.name;clientLoginError='';render();
    document.querySelector('.client-welcome h2')?.focus();
    return;
  }
  if(form.id==='client-access-form'){
    const name=form.dataset.clientName;
    const assigned=clients().find(c=>c.name===name);
    if(!assigned)return;
    const username=String(data.username||'').trim();
    const password=String(data.password||'');
    const current=state.accounts.find(a=>a.name===name);
    if(state.accounts.some(a=>a.id!==current?.id&&a.username.toLowerCase()===username.toLowerCase())){
      notify('Ese usuario de ejemplo ya está asignado. Elegí otro.');return;
    }
    const all=new FormData(form).getAll('caseIds');
    const allowedCaseIds=all.filter(id=>assigned.files.some(c=>c.id===id));
    if(current)Object.assign(current,{username,password,allowedCaseIds});
    else state.accounts.push({id:'client-'+ID(),name,username,password,allowedCaseIds});
    dialog.close();save('Permisos del cliente actualizados en esta demo.');return;
  }
  if(form.id==='branding'){
    const {logoFile,...fields}=data;
    let logoDataUrl=state.brand.logoDataUrl||'';
    if(logoFile instanceof File&&logoFile.size){
      if(!['image/png','image/jpeg','image/webp'].includes(logoFile.type)||logoFile.size>180*1024){notify('Elegí una imagen PNG, JPG o WebP de hasta 180 KB.');return;}
      try{logoDataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(logoFile);});}
      catch{notify('No pudimos leer el logo. Probá con otro archivo.');return;}
    }
    state.brand={...state.brand,...fields,logoDataUrl};dialog.close();save('Listo: así se ve tu marca. Recorré la web, el portal y la app.');return;
  }
  if(form.id==='attachment-form'){
    const c=state.cases.find(c=>c.id===form.dataset.id);
    if(!c)return;
    const files=[...(form.elements.namedItem('files')?.files||[])];
    if(!files.length){notify('Elegí al menos un archivo.');return;}
    if(files.length>8){notify('Seleccioná como máximo 8 archivos por carga.');return;}
    if(files.some(f=>!acceptedFile(f)||f.size<1)){
      notify('Solo se permiten archivos PDF, DOC, DOCX, JPG, PNG o WebP que no estén vacíos.');return;
    }
    if(files.some(f=>f.size>20*1024*1024)||files.reduce((n,f)=>n+f.size,0)>50*1024*1024){
      notify('Límite: 20 MB por archivo y 50 MB por carga.');return;
    }
    const uploadDate=new Date().toISOString(),shared=data.shared==='on';
    const attachments=files.map(file=>({
      id:'file-'+ID(),name:file.name,size:file.size,mime:file.type||'application/octet-stream',
      category:data.category||'Otro documento',at:today(),uploadedAt:uploadDate,
      uploader:'Profesional de prueba',shared,uploaded:true
    }));
    const submit=form.querySelector('button[type="submit"], #attachment-submit');
    if(submit){submit.disabled=true;submit.textContent='Guardando archivos…';}
    try {
      await storeAttachments(attachments.map((meta,index)=>({
        id:meta.id,blob:files[index],name:meta.name,mime:meta.mime
      })));
    } catch(error) {
      notify('No pudimos guardar los archivos. Revisá el espacio disponible o los permisos del navegador.');
      if(submit){submit.disabled=false;submit.textContent='Adjuntar al expediente';}
      return;
    }
    c.docs.unshift(...attachments);
    c.updatedAt=today();
    dialog.close();
    save(attachments.length+' archivo(s) adjuntado(s) en este navegador.');return;
  }
  if(form.id==='remove-attachment-form'){
    const c=state.cases.find(c=>c.id===form.dataset.id);
    const doc=c?.docs.find(d=>d.id===form.dataset.documentId);
    const submit=form.querySelector('button:not([type="button"])');
    if(!doc?.uploaded||submit.disabled)return;
    submit.disabled=true;
    try{await removeAttachment(doc.id);}
    catch{
      submit.disabled=false;
      notify('No pudimos eliminar el archivo del navegador.');
      return;
    }
    c.docs=c.docs.filter(d=>d.id!==doc.id);
    if(form.isConnected)dialog.close();
    save('Archivo eliminado de este navegador.');return;
  }
  if(form.id==='reset-form'){
    let cleared=true;
    try{await clearAttachments();}catch{cleared=false;}
    state=initialState();
    lookup='';activeClientId=null;preferredClientName='';clientLoginError='';assistantKey='';assistantPrefill='';
    dialog.close();
    save(cleared?'Datos y archivos ficticios restaurados.':'Fichas restauradas. No pudimos limpiar los archivos locales; revisá los datos del sitio en tu navegador.');
    return;
  }
  if(form.id==='case-form'){
    const existing=state.cases.find(c=>c.id===form.dataset.id);
    const suffix=ID().toUpperCase();
    const values={...data,progress:Math.max(0,Math.min(100,Number(data.progress)||0)),updatedAt:today(),seedDates:false};
    const entry=existing?Object.assign(existing,values):{...values,id:'DEMO-'+suffix,code:'CLIENTE-'+suffix,notes:[],docs:[],checklist:[],experts:[],oficios:[]};
    if(!existing)state.cases.unshift(entry);
    dialog.close();save('Expediente guardado en la demo.');location.hash='expedientes/'+encodeURIComponent(entry.id);return;
  }
  if(form.id==='entry-form'){
    const c=state.cases.find(c=>c.id===form.dataset.id);
    if(!c)return;
    const type=form.dataset.type;
    c[type].unshift({...data,id:ID(),at:data.at||today(),shared:data.shared==='on',done:false});
    c.updatedAt=today();
    dialog.close();save('Registro guardado en este navegador.');return;
  }
});
function navigate() {
  const openBrand=fixLegacyRoute();
  if(dialog.open)dialog.close();
  render();
  if(!publicAnchors.includes(currentRoute()[0]))window.scrollTo({top:0,behavior:'instant'});
  if(openBrand)brandForm();
}
document.getElementById('demo-bar').innerHTML=demoBar();
window.addEventListener('hashchange',navigate);
navigate();
if('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load',() => navigator.serviceWorker.register('./sw.js').catch(()=>{}));
}

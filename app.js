import { initialState, readState } from './data.js';
import { answer as assistantAnswer, greeting as assistantGreeting, suggestions as assistantSuggestions } from './assistant.js';
import { afterRender } from './motion.js';
import { icon } from './icons.js';
import * as conectado from './portal-conectado.js';

// La web y la marca de prueba se guardan en este navegador (demo).
// El portal de clientes está conectado de verdad con la app oficial de Mi Estudio Digital (portal-conectado.js).
const key = 'mi-estudio-digital:demo-comercial:v2';
let state;
try { state=readState(window.localStorage,key); }
catch { state=initialState(); }
// Guarda el día de referencia de las fechas de ejemplo (ver data.js).
try { localStorage.setItem(key,JSON.stringify(state)); } catch {}
// Cuenta de demostración de la app oficial (estudio ficticio «Moreno & Leiva Abogados»).
const DEMO_LAWYER = { username:'abogado.demo', password:'demo1234' };
const DEMO_CLIENT = { username:'valentina.demo', password:'demo1234' };
// Portal de clientes: sesión real contra la app.
const portalState = { user:null, cases:[], detail:null, loading:false, error:'', checked:false };
let lookup = '';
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
const COMMERCIAL_WHATSAPP = '5491168452791';
const commercialWhatsAppLink = message => 'https://api.whatsapp.com/send?phone=' + COMMERCIAL_WHATSAPP + '&text=' + encodeURIComponent(message);
let toastTimer;
const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const date = value => value ? new Intl.DateTimeFormat('es-AR', {day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value + 'T12:00:00Z')) : 'Sin fecha';
const month = value => new Intl.DateTimeFormat('es-AR', {month:'short',timeZone:'UTC'}).format(new Date(value + 'T12:00:00Z'));
const publicAnchors = ['areas','enfoque','equipo','consulta'];
// Direcciones de la app simulada de versiones anteriores: ahora la app del abogado es la oficial y se abre aparte.
const appPages = ['app','panel','expedientes','clientes','agenda','documentos'];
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
const noData = text => `<div class="empty-state"><span aria-hidden="true">${icon('inbox')}</span><p>${esc(text)}</p></div>`;
const tourSteps = [
  {title:'La web del estudio',description:'Así se vería la web de tu estudio: presentación, áreas de práctica, equipo y contacto. Desde acá tus clientes entran a su portal.',hash:'#inicio'},
  {title:'La app del abogado',description:'La app no forma parte de la web: se instala aparte en el celular o la computadora, y es la misma para todos los estudios. Abrila con el usuario de demostración, entrá al expediente de Valentina Olmedo y marcá una actuación como visible para el cliente.',hash:'#app',action:'open-app',actionLabel:'Abrir la app ↗'},
  {title:'La vista del cliente',description:'Así lo ve el cliente desde la web de su abogado: entra con su usuario y ve solo sus expedientes. Entrá como Valentina: lo que marcaste en la app ya aparece acá.',hash:'#portal'},
  {title:'Probalo con tu marca',description:'Poné el nombre, el logo y el color de tu estudio y mirá cómo quedan la web y el portal.',hash:'#inicio',action:'brand-open',actionLabel:'Probar con mi marca'}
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
      <nav aria-label="Navegación del estudio">${links.map(([href,text])=>`<a href="${href}">${text}</a>`).join('')}</nav><a class="studio-portal-link" href="#portal" ${current==='portal'?'aria-current="page"':''}>Portal de clientes</a>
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
// Cliente con sesión en el portal y el expediente que está mirando (datos reales de la app).
function portalSession() {
  const on=currentRoute()[0]==='portal'&&portalState.user;
  const account=on?{id:portalState.user.username,name:portalState.user.name}:null;
  return {account,allowed:on?portalState.cases:[],selected:on?portalState.detail:null};
}
function assistantContext() {
  const {account,selected}=portalSession();
  return {studio:state.brand.studio,areas:practiceAreas,team:teamMembers,date,account,case:selected,
    notes:selected?[...selected.notes].sort(byDateDesc):[],docs:selected?selected.docs:[]};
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
    if(ctx.case)items.push(`<button type="button" class="assistant-action primary" data-action="client-message">Escribirle a mi abogado</button>`);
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
function demoBar() {
  const message='Hola, Santiago. Vi la demo de Mi Estudio Digital y quisiera más información para mi estudio.';
  return `<div class="demo-bar-inner">
    <span class="demo-bar-label"><img src="./gsp-logo.png" alt="" width="24" height="24"><span><b>Demo de Mi Estudio Digital</b><small>GSP Consultora Integral · Datos ficticios</small></span></span>
    <nav class="demo-bar-links" aria-label="Opciones de la demostración">
      <button type="button" class="demo-link" data-action="tour-start">${icon('play')} Recorrido guiado</button>
      <a class="demo-link" href="#portal">Entrar como cliente</a>
      <a class="demo-link" href="#app">Probar la app del abogado</a>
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
// La app del abogado es la oficial: se abre aparte, con la cuenta de demostración.
function appCard() {
  return `<section class="lawyer-login"><div class="wrap app-login-top"><span class="app-login-brand"><img src="./gsp-logo.png" alt="" width="34" height="34"><span><b>GSP · Mi Estudio Digital</b><small>App oficial para abogados</small></span></span><a class="button outline small" href="#inicio">← Volver a la web del estudio</a></div>
  <div class="wrap lawyer-login-grid">
    <div class="surface lawyer-login-card">
      <h1 tabindex="-1">La app del abogado</h1>
      <p>Es la app oficial, la misma que usan todos los estudios. Cada abogado entra con su usuario y maneja sus clientes, expedientes, agenda y documentos.</p>
      <p class="install-note"><b>No forma parte de la web:</b> se instala en el celular o la computadora desde un link, sin tiendas de aplicaciones.</p>
      <div class="sample-credentials"><b>Cuenta de demostración</b><small>Usuario: <strong>${DEMO_LAWYER.username}</strong> · Contraseña: <strong>${DEMO_LAWYER.password}</strong></small>
        <a class="button dark" href="${esc(conectado.APP_URL)}/" target="_blank" rel="noopener">Abrir la app de demostración ↗</a></div>
      <p class="tiny muted">Es un estudio ficticio y compartido: cualquiera puede probarlo, así que no cargues datos reales. Todos los días vuelve a los datos de ejemplo.</p>
    </div>
    <aside class="lawyer-login-aside">
      <h2>Probá el circuito <em>completo.</em></h2>
      <div>${icon('check')} Entrá a la app con el usuario de demostración</div>
      <div>${icon('check')} Abrí el expediente de Valentina Olmedo</div>
      <div>${icon('check')} Marcá una actuación o un documento como visible para el cliente</div>
      <div>${icon('check')} Volvé acá y entrá al <a href="#portal">portal de clientes</a> como Valentina: ya lo vas a ver</div>
      <small>Lo que el abogado comparte en la app aparece en el portal de la web de su estudio, en el momento.</small>
    </aside>
  </div></section>`;
}
// ---------- Portal de clientes (conectado a la app oficial) ----------
async function portalLoad(caseId) {
  portalState.loading=true;portalState.error='';
  try {
    if(!portalState.user)portalState.user=await conectado.me();
    if(!portalState.user.mustChangePassword){
      portalState.cases=await conectado.cases();
      const id=caseId||lookup||portalState.cases[0]?.id;
      portalState.detail=id&&portalState.cases.some(c=>c.id===id)?await conectado.caseDetail(id):null;
      lookup=portalState.detail?.id||'';
    }
  } catch(err) {
    if(err.status===401)Object.assign(portalState,{user:null,cases:[],detail:null});
    else portalState.error=err.message;
  }
  portalState.loading=false;portalState.checked=true;
  if(currentRoute()[0]==='portal')render();
}
async function portalLogin(username,password) {
  portalState.loading=true;portalState.error='';render();
  try { portalState.user=await conectado.login(username,password); lookup=''; await portalLoad(); return; }
  catch(err) { portalState.error=err.message; }
  portalState.loading=false;render();
}
function portalEntries(list,type) {
  if(!list.length)return noData(type==='notes'?'Todavía no hay novedades compartidas.':'Todavía no hay documentos compartidos.');
  return `<div class="entry-list">${list.map(e=>`<div class="entry ${type==='docs'?'file-entry':''}"><span class="entry-dot">${icon(type==='notes'?'note':'file')}</span><div>${type==='notes'
    ?`<span class="entry-kind">${esc(e.kind||'Novedad')}</span><strong>${esc(e.title)}</strong>${e.body?`<p class="entry-body">${esc(e.body)}</p>`:''}<small>${date(e.at)}</small>`
    :`<strong>${esc(e.name)}</strong><small>${date(e.at)}</small><div class="file-actions">${button('Ver','portal-doc',`data-id="${esc(e.id)}"`,'dark')}${button('Descargar','portal-doc',`data-id="${esc(e.id)}" data-download="1"`)}</div>`}</div></div>`).join('')}</div>`;
}
// Fecha y hora de un mensaje: llega en hora UTC y se muestra en hora argentina.
function messageTime(utc) {
  const d=new Date(String(utc||'').replace(' ','T')+'Z');
  return isNaN(d)?'':new Intl.DateTimeFormat('es-AR',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'America/Argentina/Buenos_Aires'}).format(d);
}
function portalMessages(c) {
  const lawyer=c.responsible||'tu abogado';
  return `<div class="surface portal-messages" id="mensajes"><div class="section-head"><h3>Mensajes con tu abogado</h3></div>
    <div class="portal-chat-log" aria-live="polite">${c.messages.length?c.messages.map(m=>`<article class="chat-msg ${m.fromClient?'out':'in'}"><p>${esc(m.text).replace(/\n/g,'<br>')}</p><small>${m.fromClient?'Vos':esc(m.author)} · ${esc(messageTime(m.at))}${m.fromClient&&m.read?' · Leído':''}</small></article>`).join('')
      :`<p class="chat-empty">¿Tenés una duda sobre tu trámite? Escribile a ${esc(lawyer)} y te va a responder por acá.</p>`}</div>
    <form id="client-message-form" class="portal-chat-form" data-id="${esc(c.id)}">
      <label class="sr-only" for="portal-msg">Tu mensaje</label>
      <textarea id="portal-msg" name="text" rows="3" maxlength="2000" required placeholder="Escribí tu mensaje…">${esc(assistantPrefill)}</textarea>
      <button class="button dark">Enviar</button>
    </form>
    <small class="chat-note">Le llega a ${esc(lawyer)} en la app del estudio. Para urgencias, llamá o escribí al estudio.</small>
  </div>`;
}
function portal() {
  const {user,cases,detail:selected,loading,error}=portalState;
  const top=`<div class="sample-site studio-portal">${studioHeader('portal')}
  <section class="portal-header"><div class="wrap"><h1>Tu trámite, <em>a un clic.</em></h1><p>Ingresá con el usuario que te dio tu abogado y consultá tus expedientes cuando quieras, sin necesidad de llamar al estudio.</p></div></section>
  <div class="wrap portal-body">`;
  const bottom=`<div class="portal-return"><a class="button outline" href="#inicio">← Volver a la web del estudio</a></div></div>${studioFooter()}</div>`;
  const alert=error?`<p role="alert" class="login-error">${esc(error)}</p>`:'';
  if(conectado.hasSession()&&!portalState.checked)return top+`<div class="surface">${noData('Cargando tus expedientes…')}</div>`+bottom;
  if(!user)return top+`<div class="portal-grid">
      <section class="surface portal-search"><h2>Accedé a tu espacio privado</h2><p>Entrá con el usuario y la contraseña que te dio tu abogado.</p>
        <form id="client-login" class="fields client-login-form">
          ${field('Usuario','username','','text','required autocomplete="username" autocapitalize="none" spellcheck="false"')}
          ${field('Contraseña','password','','password','required autocomplete="current-password"')}
          ${alert}
          <button class="button dark" ${loading?'disabled':''}>${loading?'Ingresando…':'Ingresar a mis expedientes'}</button>
        </form>
        <div class="sample-credentials"><b>Clienta de demostración: Valentina Olmedo</b>${button('Entrar como Valentina','sample-client')}<small>Usuario <strong>${DEMO_CLIENT.username}</strong> · Contraseña <strong>${DEMO_CLIENT.password}</strong>. Ve lo que el abogado de demostración comparte en la app.</small></div>
      </section><aside class="portal-help"><span>¿QUÉ VA A ENCONTRAR TU CLIENTE?</span><div>${icon('check')} Sus propios expedientes</div><div>${icon('check')} Estado, avance y próximo paso</div><div>${icon('check')} Novedades y documentos que el abogado compartió</div><div>${icon('check')} Acceso independiente de otros clientes</div><small>El estudio decide en su app qué ve cada cliente.</small></aside>
    </div>`+bottom;
  if(user.mustChangePassword)return top+`<section class="surface portal-search"><h2 tabindex="-1">Elegí tu contraseña</h2><p>Es tu primer ingreso: cambiá la contraseña provisoria que te dio tu abogado por una tuya.</p>
      <form id="client-password" class="fields client-login-form">
        ${field('Contraseña provisoria','current','','password','required autocomplete="current-password"')}
        ${field('Contraseña nueva (mínimo 8 caracteres)','next','','password','required minlength="8" autocomplete="new-password"')}
        ${alert}<button class="button dark">Guardar y entrar</button>
      </form><div class="form-actions">${button('Cerrar sesión','client-logout')}</div></section>`+bottom;
  const progress=Math.min(100,Math.max(0,Number(selected?.progress)||0));
  return top+`${alert}
    <div class="client-welcome"><div><h2 tabindex="-1">Hola, ${esc(user.name.split(' ')[0])}</h2><p>Estos son tus expedientes en ${esc(user.studio?.name||state.brand.studio)}.</p></div>${button('Cerrar sesión','client-logout')}</div>
    <div class="client-portal-layout">
      <aside class="surface client-cases"><h3>Mis trámites (${cases.length})</h3>
        ${cases.length?cases.map(c=>`<button type="button" class="client-case ${selected?.id===c.id?'selected':''}" data-action="select-client-case" data-id="${esc(c.id)}"><strong>${esc(c.title)}</strong><small>${esc(c.fileNumber||c.area)} · ${esc(c.status)}</small>${c.unread&&selected?.id!==c.id?`<span class="chat-badge">${c.unread===1?'1 mensaje nuevo':c.unread+' mensajes nuevos'}</span>`:''}</button>`).join(''):noData('Tu estudio todavía no cargó expedientes a tu nombre.')}
      </aside>
      ${selected?`<div class="client-case-detail"><div class="portal-result-head"><div><h2>${esc(selected.title)}</h2><p>${selected.fileNumber?'Expediente '+esc(selected.fileNumber):esc(selected.area)}</p></div>${badge(selected.status)}</div>
      <div class="portal-result-grid"><div class="surface"><h3>Estado del trámite</h3>${selected.nextStep?`<div class="next-step"><span>PRÓXIMO PASO</span><p>${esc(selected.nextStep)}</p></div>`:''}<div class="portal-progress"><span>Avance del trámite</span><div class="progress"><i style="width:${progress}%"></i></div><strong>${progress}%</strong></div><div class="info-pairs"><div><span>Juzgado</span><strong>${esc(selected.court||'Sin informar')}</strong></div><div><span>Número de causa</span><strong>${esc(selected.fileNumber||'Sin informar')}</strong></div><div><span>Materia</span><strong>${esc(selected.area||'Sin informar')}</strong></div><div><span>Última novedad</span><strong>${date(selected.updatedAt)}</strong></div><div><span>Profesional a cargo</span><strong>${esc(selected.responsible||'Estudio')}</strong></div></div></div><div class="surface"><h3>Novedades</h3>${portalEntries(selected.notes,'notes')}</div><div class="surface"><h3>Documentos</h3>${portalEntries(selected.docs,'docs')}</div>${portalMessages(selected)}</div></div>`
      :cases.length?`<div class="surface">${noData(loading?'Cargando…':'Elegí un trámite.')}</div>`:''}
    </div>`+bottom;
}
function brandForm() {
  const b=state.brand;
  showDialog('Probalo con tu marca',`<form id="branding" class="fields settings-form">
    <p>Poné el nombre, el logo y el color de tu estudio para ver cómo quedarían tu web y tu portal de clientes. Se guarda solo en este navegador.</p>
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
  app.innerHTML=internal?appCard():page==='portal'?portal():studioSite();
  document.body.classList.toggle('tour-active',guideStep>=0);
  if(guideStep>=0)app.insertAdjacentHTML('beforeend',tourDock());
  if(publicAnchors.includes(page))requestAnimationFrame(()=>document.getElementById(page)?.scrollIntoView({block:'start'}));
  renderAssistant();
  // La conversación con el abogado arranca mostrando el último mensaje.
  const chatLog=document.querySelector('.portal-chat-log');
  if(chatLog)chatLog.scrollTop=chatLog.scrollHeight;
  afterRender({page:page==='portal'?'portal:'+(portalState.user?'in':'out'):page,id:page==='portal'?lookup:id,signedIn:false});
}
function showDialog(title,html) {
  dialog.innerHTML=`<div class="dialog-head"><h2 id="dialog-title">${title}</h2>${button('×','close','','outline')}</div>${html}`;
  dialog.showModal();
}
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
  const {action,id}=element.dataset;
  if(action==='close')dialog.close();
  if(action==='brand-open')brandForm();
  if(action==='open-app')window.open(conectado.APP_URL+'/','_blank','noopener');
  if(action==='assistant-toggle'){
    assistantOpen=!assistantOpen;renderAssistant();
    if(assistantOpen)document.getElementById('assistant-input')?.focus();
  }
  if(action==='assistant-ask')assistantAsk(element.dataset.q);
  if(action==='studio-whatsapp')notify('En la web de tu estudio, este botón abre un chat de WhatsApp con tu número. Podés cargarlo en «Probalo con tu marca».');
  if(action==='studio-email')notify('En la web de tu estudio, este botón abre un correo a tu dirección. Podés cargarla en «Probalo con tu marca».');
  if(action==='tour-start'){
    if(dialog.open)dialog.close();
    guideStep=0;location.hash=tourSteps[0].hash;render();window.scrollTo({top:0,behavior:'instant'});
    notify('Recorrido guiado iniciado. Seguí los pasos del asistente.');
  }
  if(action==='tour-next'){
    if(guideStep>=tourSteps.length-1){guideStep=-1;render();notify('¡Terminaste el recorrido guiado!');}
    else {guideStep+=1;location.hash=tourSteps[guideStep].hash;render();}
  }
  if(action==='tour-prev'&&guideStep>0){guideStep-=1;location.hash=tourSteps[guideStep].hash;render();}
  if(action==='tour-exit'){guideStep=-1;render();notify('Recorrido pausado. Podés volver a iniciarlo.');}
  if(action==='remove-logo'){state.brand.logoDataUrl='';save('Logo eliminado.');brandForm();}
  if(action==='sample-client'&&!portalState.loading)portalLogin(DEMO_CLIENT.username,DEMO_CLIENT.password);
  if(action==='client-logout'){
    await conectado.logout();
    Object.assign(portalState,{user:null,cases:[],detail:null,error:''});lookup='';render();notify('Cerraste la sesión.');
  }
  if(action==='select-client-case'&&portalState.cases.some(c=>c.id===id)){lookup=id;portalState.detail=null;render();portalLoad(id);}
  if(action==='client-message'){
    const box=document.getElementById('portal-msg');
    if(box){if(assistantPrefill&&!box.value)box.value=assistantPrefill;assistantOpen=false;renderAssistant();box.scrollIntoView({block:'center',behavior:'smooth'});box.focus({preventScroll:true});}
  }
  if(action==='portal-doc'){
    const doc=portalState.detail?.docs.find(d=>d.id===id);
    if(doc)conectado.openDocument(doc,element.dataset.download==='1').catch(err=>notify(err.message));
  }
  if(action==='reset')showDialog('Restablecer la marca',`<form id="reset-form" class="fields"><p>Vuelve el nombre, el color y la presentación del estudio de ejemplo en este navegador. No cambia nada en la app ni en el portal.</p><div class="form-actions">${button('Cancelar','close')}<button class="button dark">Restablecer</button></div></form>`);
});
document.addEventListener('submit',async e=>{
  const form=e.target;e.preventDefault();
  const data=Object.fromEntries(new FormData(form));
  if(form.id==='assistant-form'){assistantAsk(data.q);return;}
  if(form.id==='studio-contact-form'){
    form.reset();
    showDialog('Consulta de prueba',`<p>En la web real de tu estudio, esta consulta te llega por correo o WhatsApp. En esta demo no se envía ni se guarda.</p><div class="form-actions">${button('Entendido','close','','dark')}</div>`);
    return;
  }
  if(form.id==='client-message-form'){
    const text=String(data.text||'').trim(), button=form.querySelector('button');
    if(!text){notify('Escribí tu mensaje.');return;}
    button.disabled=true;button.textContent='Enviando…';
    try { await conectado.sendMessage(form.dataset.id,text); assistantPrefill=''; await portalLoad(form.dataset.id); notify('Mensaje enviado. Te responden por acá.'); document.querySelector('.portal-chat-log')?.lastElementChild?.scrollIntoView({block:'nearest'}); }
    catch(err) { button.disabled=false;button.textContent='Enviar';notify(err.message); }
    return;
  }
  if(form.id==='client-login'){portalLogin(String(data.username||'').trim(),String(data.password||''));return;}
  if(form.id==='client-password'){
    try { await conectado.changePassword(String(data.current||''),String(data.next||'')); portalState.user=null; await portalLoad(); notify('Listo, ya tenés tu contraseña.'); }
    catch(err) { portalState.error=err.message; render(); }
    return;
  }
  if(form.id==='branding'){
    const {logoFile,...fields}=data;
    let logoDataUrl=state.brand.logoDataUrl||'';
    if(logoFile instanceof File&&logoFile.size){
      if(!['image/png','image/jpeg','image/webp'].includes(logoFile.type)||logoFile.size>180*1024){notify('Elegí una imagen PNG, JPG o WebP de hasta 180 KB.');return;}
      try{logoDataUrl=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(reader.error);reader.readAsDataURL(logoFile);});}
      catch{notify('No pudimos leer el logo. Probá con otro archivo.');return;}
    }
    state.brand={...state.brand,...fields,logoDataUrl};dialog.close();save('Listo: así se ve tu marca. Recorré la web y el portal.');return;
  }
  if(form.id==='reset-form'){
    state=initialState();assistantKey='';assistantPrefill='';
    dialog.close();save('Marca de ejemplo restaurada.');
    return;
  }
});
function navigate() {
  const openBrand=fixLegacyRoute();
  if(dialog.open)dialog.close();
  render();
  if(!publicAnchors.includes(currentRoute()[0]))window.scrollTo({top:0,behavior:'instant'});
  if(openBrand)brandForm();
  if(currentRoute()[0]==='portal'&&conectado.hasSession()&&!portalState.loading)portalLoad();
}
document.getElementById('demo-bar').innerHTML=demoBar();
window.addEventListener('hashchange',navigate);
navigate();
if('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load',() => navigator.serviceWorker.register('./sw.js').catch(()=>{}));
}

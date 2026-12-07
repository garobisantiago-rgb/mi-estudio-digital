import { areas, statuses, priorities, initialState, readState } from './data.js';
import { storeAttachments, removeAttachment, clearAttachments, deliverAttachment, acceptedFile, canPreview, fileSize } from './demo-files.js';

// Demo comercial exclusivamente local. No usar como autenticación o gestor real.
const key = 'mi-estudio-digital:demo-comercial:v2';
let state;
try { state=readState(window.localStorage,key); }
catch { state=initialState(); }
let lookup = '';
let activeClientId = null;
let preferredClientName = '';
let clientLoginError = '';
let contactStep = 1;
let contactDraft = null;
let guideStep = -1;
const sampleClientId = 'client-olmedo';
const COMMERCIAL_WHATSAPP = '5491168452791';
const COMMERCIAL_PHONE = '+54 9 11 6845-2791';
const commercialWhatsAppLink = message => 'https://api.whatsapp.com/send?phone=' + COMMERCIAL_WHATSAPP + '&text=' + encodeURIComponent(message);
let toastTimer;
const app = document.querySelector('#app');
const dialog = document.querySelector('#dialog');
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const date = value => value ? new Intl.DateTimeFormat('es-AR', {day:'2-digit',month:'short',year:'numeric',timeZone:'UTC'}).format(new Date(value + 'T12:00:00Z')) : 'Sin fecha';
const month = value => new Intl.DateTimeFormat('es-AR', {month:'short',timeZone:'UTC'}).format(new Date(value + 'T12:00:00Z'));
const buenosAiresDate = new Intl.DateTimeFormat('en-CA', {year:'numeric',month:'2-digit',day:'2-digit',timeZone:'America/Argentina/Buenos_Aires'});
function today() {
  const parts=Object.fromEntries(buenosAiresDate.formatToParts(new Date()).map(({type,value})=>[type,value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
const publicAnchors = ['experiencias','funciones','prueba','faq','contacto'];
function currentRoute() {
  try { return location.hash.slice(1).split('/').map(decodeURIComponent); }
  catch { return ['inicio']; }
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
  {title:'Visitá la web del estudio',description:'Recorré una página institucional con especialidades, identidad y opciones de contacto.',hash:'#web-muestra'},
  {title:'Conocé el panel',description:'Mirá el resumen de expedientes, vencimientos y novedades del estudio ficticio.',hash:'#panel'},
  {title:'Novedades y archivos',description:'Entrá al expediente de Valentina: registrá una actuación o adjuntá PDF, Word e imágenes ficticias.',hash:'#expedientes/DEMO-001'},
  {title:'Decidí qué puede ver',description:'En «Clientes», revisá el usuario de Valentina y su expediente autorizado.',hash:'#clientes'},
  {title:'Probá la vista del cliente',description:'Usá el acceso de muestra para ver las actuaciones y los documentos que comparte el estudio.',hash:'#portal'},
  {title:'Poné tu identidad',description:'Probá el nombre, el color, un logo y los datos de contacto de un estudio de ejemplo.',hash:'#configuracion'}
];
const safeLogo = () => /^data:image\/(?:png|jpeg|webp);base64,[a-z\d+/=]+$/i.test(state.brand.logoDataUrl||'') ? state.brand.logoDataUrl : '';
const logoMarkup = css => `<span class="${css}" aria-hidden="true">${safeLogo()?`<img src="${safeLogo()}" alt="">`:'M'}</span>`;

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
  document.title = document.body.dataset.screen==='sample' ? state.brand.studio+' · Web de muestra' : state.brand.name+' | GSP Consultora Integral';
}
function home() {
  const active=state.cases.filter(c=>c.status!=='Archivado').length;
  return `
  <section class="hero-section" id="inicio"><div class="wrap hero">
    <div class="hero-copy">
      <span class="hero-kicker"><span class="spark"></span> GSP CONSULTORA INTEGRAL · SOLUCIONES DIGITALES</span>
      <h1>Tu estudio<br>más <em>organizado.</em><br>Tu cliente, <em>informado.</em></h1>
      <p>Una página web para presentar tu estudio y, por separado, una app de gestión para organizar tus expedientes. Tus clientes tienen su propio portal de consulta.</p>
      <div class="gsp-service-label"><img src="./gsp-logo.png" alt="" aria-hidden="true"><span><strong>Mi Estudio Digital</strong><small>La solución para abogados del área tecnológica de GSP, a cargo de Santiago Garobi.</small></span></div>
      <div class="actions"> ${button('Empezar la demo guiada','tour-start','','gold')}<a class="button hero-outline" href="#experiencias">Elegir qué probar</a></div>
      <div class="hero-checks"><span>✓ Identidad a medida</span><span>✓ Versión para celular</span><span>✓ Demo sin datos reales</span></div>
    </div>
    <div class="hero-art">
      <div class="hero-orbit"></div><div class="hero-orbit two"></div>
      <a class="preview-app" href="#panel" aria-label="Abrir la app de gestión del abogado">
        <div class="preview-browser"><span class="browser-dots">● ● ●</span><span>miestudiodigital · panel</span><span>↗</span></div>
        <div class="preview-inside">
          <div class="preview-side"><span class="mini-logo"><img src="./gsp-logo.png" alt=""></span><div class="side-line chosen"></div><div class="side-line"></div><div class="side-line short"></div><div class="side-line"></div></div>
          <div class="preview-main"><div class="preview-salute">BIENVENIDO/A A TU ESTUDIO</div><h2>Resumen del estudio</h2><div class="preview-stats"><div><small>Expedientes</small><strong>${state.cases.length}</strong></div><div><small>En seguimiento</small><strong>${active}</strong></div><div><small>Agenda</small><strong>${deadlines().length}</strong></div></div><div class="preview-list"><div class="preview-label">ACTIVIDAD RECIENTE</div>${state.cases.slice(0,3).map(c=>`<div class="preview-row"><span>${esc(c.client)}</span>${badge(c.status)}</div>`).join('')}</div></div>
        </div>
      </a>
      <div class="floating-note"><span>✓</span><div><b>Portal conectado</b><small>La novedad se ve en la demo del cliente</small></div></div>
    </div>
  </div></section>
  <div class="wrap benefit-strip"><span>PÁGINA WEB DEL ESTUDIO</span><i></i><span>APP DE GESTIÓN</span><i></i><span>PORTAL DE CLIENTES</span><i></i><span>DOMINIO PROPIO</span></div>
  <section class="wrap experience-section" id="experiencias" aria-labelledby="experience-title">
    <div class="section-intro"><span class="eyebrow">CONOCÉ LAS TRES EXPERIENCIAS</span><h2 id="experience-title">Una web para mostrarte.<br><em>Una app para trabajar.</em></h2><p>La página institucional, el espacio privado del abogado y el acceso de sus clientes cumplen funciones distintas. Probá cada uno por separado.</p></div>
    <div class="experience-grid">
      <article class="experience-card web"><div class="experience-top"><span class="experience-symbol" aria-hidden="true">◈</span><span class="experience-label">01 · PÁGINA WEB</span></div><h3>Tu estudio en Internet</h3><p>La página pública donde presentás tus servicios y recibís consultas de personas interesadas.</p><ul><li>Información institucional</li><li>Servicios y especialidades</li><li>Contacto por WhatsApp y correo</li></ul><a class="button outline" href="#web-muestra">Abrir web de muestra</a></article>
      <article class="experience-card app featured"><div class="experience-top"><span class="experience-symbol" aria-hidden="true">▤</span><span class="experience-label">02 · APP DE GESTIÓN</span></div><h3>Tu oficina digital</h3><p>Una aplicación de gestión separada de la página pública, con el panel de trabajo y los expedientes de tu estudio.</p><ul><li>Expedientes y actuaciones</li><li>Agenda, tareas y documentos</li><li>Control de lo que ve cada cliente</li></ul><a class="button gold" href="#panel">Abrir app de gestión ↗</a></article>
      <article class="experience-card client"><div class="experience-top"><span class="experience-symbol" aria-hidden="true">♙</span><span class="experience-label">03 · PORTAL DEL CLIENTE</span></div><h3>Seguimiento privado</h3><p>El acceso donde cada cliente consulta con su usuario y contraseña únicamente lo que el abogado comparte.</p><ul><li>Ingreso de demostración</li><li>Expedientes autorizados</li><li>Novedades y archivos habilitados</li></ul><a class="button outline" href="#portal">Ver portal del cliente ↗</a></article>
    </div>
    <p class="experience-note">La «app del abogado» de esta demo se abre desde el navegador como un espacio distinto. Todavía no es una app nativa publicada en Play Store ni permite cargar datos reales.</p>
  </section>
  <section class="wrap section" id="funciones"><div class="section-intro"><span class="eyebrow">UNA SOLUCIÓN INTEGRAL</span><h2>La tecnología que acompaña<br><em>cada etapa de tu trabajo.</em></h2><p>Organizá la información del estudio y mejorá la experiencia de quienes confían en vos.</p></div>
    <div class="feature-grid">
      ${[
        ['#expedientes','▤','Expedientes y movimientos','Carátulas, partes, juzgados, responsables, estados y novedades compartibles.'],
        ['#agenda','◷','Agenda y vencimientos','Tareas, audiencias, prioridades y fechas importantes concentradas en una vista.'],
        ['#documentos','◈','Documentación organizada','Adjuntá PDF, Word e imágenes a cada caso y elegí cuáles mostrar en el portal del cliente.'],
        ['#clientes','♙','Clientes y contactos','Un espacio para vincular clientes con sus asuntos y mantener la información ordenada.'],
        ['#expedientes/DEMO-001','⚖','Peritos, oficios y tareas','Seguimiento de informes periciales, diligencias y listas de control.'],
        ['#portal','▧','Portal de seguimiento','Cada cliente consulta las novedades y documentos que el estudio decide mostrarle.']
      ].map(([href,icon,title,body])=>`<article class="feature-card"><div class="feature-icon" aria-hidden="true">${icon}</div><h3><a href="${href}">${title}</a></h3><p>${body}</p></article>`).join('')}
    </div>
  </section>
  <section class="section soft-section compact-hide"><div class="wrap two-views">
    <div class="section-intro left"><span class="eyebrow">APP Y PORTAL CONECTADOS</span><h2>El estudio trabaja.<br><em>El cliente acompaña.</em></h2><p>Desde su app, el abogado administra los expedientes y decide qué novedades compartir. En un acceso distinto, cada cliente consulta solo la información autorizada.</p><div class="actions"><a href="#panel" class="button dark">Abrir app de gestión ↗</a><a href="#portal" class="button outline">Entrar como cliente ↗</a></div></div>
    <div class="flow-stack"><div class="flow-card"><span class="flow-icon">⚖</span><div><b>App de gestión del abogado</b><small>Registrar una novedad en un expediente</small></div><span class="mini-tag">INTERNO</span></div><div class="flow-line">↓ <small>Solo si se autoriza compartir</small></div><div class="flow-card"><span class="flow-icon aqua">✓</span><div><b>Portal del cliente</b><small>Consultar novedades y archivos habilitados</small></div><span class="mini-tag aqua">CLIENTE</span></div><p class="flow-foot">Recorrido interactivo con expedientes totalmente ficticios.</p></div>
  </div></section>
  <section class="wrap section"><div class="section-intro"><span class="eyebrow">SERVICIOS COMPLEMENTARIOS</span><h2>Una identidad profesional<br><em>de principio a fin.</em></h2></div><div class="service-row">
    <article><span>⌘</span><h3>Dominio propio</h3><p>Asistencia para registrar y configurar direcciones como <b>estudioapellido.com.ar</b>.</p></article>
    <article><span>✉</span><h3>Correos institucionales</h3><p>Configuración de casillas profesionales y sus servicios de correo.</p></article>
    <article><span>◎</span><h3>Alojamiento y seguridad</h3><p>Hosting, conexión HTTPS, respaldos y mantenimiento según el plan contratado.</p></article>
  </div></section>
  <section class="wrap section trial-teaser" id="prueba"><div class="trial-copy"><span class="eyebrow light-eyebrow">DEMOSTRACIÓN PARA PROFESIONALES</span><h2>Explorá el sistema.<br><em>Imaginá tu estudio.</em></h2><p>Una prueba comercial de 15 días permite conocer la plataforma antes de contratarla. Acá podés recorrer las funciones de ejemplo sin registrar datos reales.</p><div class="actions"><a class="button gold" href="#recorrido">Ver recorrido de 15 días ↗</a><a class="button hero-outline" href="#contacto">Consultar por mi estudio</a></div></div><div class="trial-number"><b>15</b><span>DÍAS DE PRUEBA</span><small>Experiencia demostrativa</small></div></section>
  <section class="wrap section faq" id="faq"><div class="section-intro left"><span class="eyebrow">PREGUNTAS FRECUENTES</span><h2>Todo claro<br><em>desde el principio.</em></h2></div><div class="questions"><details><summary>¿Puedo usarlo desde el celular?</summary><p>Sí. La interfaz está diseñada para computadoras, tablets y celulares. La versión productiva puede ofrecer acceso directo como aplicación web.</p></details><details><summary>¿Se adapta a la identidad de mi estudio?</summary><p>Sí. Podemos configurar nombre, logo, colores, dominio y módulos de acuerdo con el alcance contratado.</p></details><details><summary>¿Esta demo permite cargar expedientes reales?</summary><p>No. Esta versión es ilustrativa: guarda los cambios solo en tu navegador, sin cuentas ni servidor seguro. No ingreses información confidencial.</p></details><details><summary>¿La prueba comercial de 15 días ya incluye usuarios privados?</summary><p>Este sitio permite ensayar el recorrido de prueba, pero el alta de cuentas separadas, su vencimiento automático y la persistencia segura son parte del despliegue productivo.</p></details></div></section>
  ${contactSection()}
  `;
}
const sampleSections = {areas:'sample-areas',enfoque:'sample-approach',consulta:'sample-contact'};

function sampleWebsite() {
  const brand=state.brand;
  const specialties=[
    ['Derecho laboral','Asesoramiento en relaciones laborales, desvinculaciones y reclamos.'],
    ['Familia y sucesiones','Orientación en acuerdos familiares, alimentos y trámites sucesorios.'],
    ['Contratos y daños','Revisión de acuerdos y acompañamiento en reclamos civiles.']
  ];
  const presentation=brand.subtitle==='Una plataforma que conecta la gestión de tu estudio con la información que necesitan tus clientes.'
    ?'Acompañamos a personas, familias y empresas con asesoramiento claro y una estrategia para cada caso.'
    :brand.subtitle;
  return `<section class="sample-site" aria-labelledby="sample-title">
    <div class="sample-bar"><div class="sample-container"><span>Sitio de muestra de ${esc(brand.name)}</span><a href="#experiencias">Volver a la demo</a></div></div>
    <header class="sample-nav sample-container">
      <a class="sample-brand" href="#web-muestra">${logoMarkup('sample-monogram')}<span>${esc(brand.studio)}</span></a>
      <nav aria-label="Navegación del estudio de muestra"><a href="#web-muestra/areas">Áreas de práctica</a><a href="#web-muestra/enfoque">Cómo trabajamos</a><a href="#portal">Portal de clientes</a></nav>
    </header>
    <div class="sample-hero">
      <div class="sample-hero-copy">
        <div><p class="sample-label">Asesoramiento jurídico</p>
          <h1 id="sample-title" tabindex="-1">${esc(brand.studio)}</h1>
          <p class="sample-lede">${esc(presentation)}</p>
          <a class="sample-cta" href="#web-muestra/consulta">Consultar al estudio</a>
        </div>
      </div>
      <img src="./sample-office.webp" alt="" width="1440" height="961" fetchpriority="high">
    </div>
    <section class="sample-container sample-section" aria-labelledby="sample-areas">
      <div class="sample-intro"><h2 id="sample-areas" tabindex="-1">Áreas de práctica</h2><p>Asesoramiento para tomar decisiones informadas antes, durante y después de un conflicto.</p></div>
      <div class="sample-practice">${specialties.map(([title,description])=>`<article><h3>${title}</h3><p>${description}</p></article>`).join('')}</div>
    </section>
    <section class="sample-approach" aria-labelledby="sample-approach"><div class="sample-container sample-section">
      <div class="sample-intro"><h2 id="sample-approach" tabindex="-1">Cómo trabajamos</h2><p>En la primera consulta escuchamos tu situación y revisamos la información disponible. Después te explicamos las alternativas y los próximos pasos.</p></div>
      <p class="sample-followup">Si ya tenés un trámite con el estudio, podés ver las novedades y los documentos compartidos en <a href="#portal">el portal de clientes</a>.</p>
    </div></section>
    <section class="sample-container sample-section sample-contact" id="sample-contact">
      <div class="sample-intro"><h2 tabindex="-1">Consultas al estudio</h2><p>Explorá los canales de contacto. Las consultas de esta muestra son simuladas.</p></div>
      <div class="sample-channels">
        <details><summary>WhatsApp</summary><p>${brand.phone?`Número de muestra: ${esc(brand.phone)}. `:''}En tu sitio, este canal abriría un chat con el número del estudio.</p></details>
        <details><summary>Correo electrónico</summary><p>${brand.email?`Dirección de muestra: ${esc(brand.email)}. `:''}En tu sitio, este canal abriría un mensaje nuevo con la dirección del estudio.</p></details>
      </div>
    </section>
    <aside class="sample-demo-options" aria-label="Opciones de la demostración"><div class="sample-container">
      <a href="#experiencias">Volver a Mi Estudio Digital</a>
      <a href="#configuracion">Probar esta web con mi marca</a>
      <a href="#contacto">Consultar a GSP</a>
    </div></aside>
  </section>`;
}
function contactSection() {
  const d=contactDraft||{};
  const motivations=['Quiero una página web para mi estudio','Quiero gestionar expedientes','Quiero un portal para mis clientes','Quiero probar el sistema durante 15 días','Consulta sobre dominio y correo','Otra consulta'];
  return `<section id="contacto" class="contact-section"><div class="wrap contact-layout">
    <div class="contact-story"><span class="eyebrow light-eyebrow">GSP · ÁREA DE SOLUCIONES DIGITALES</span><h2>Contanos qué<br><em>necesitás.</em></h2><p>¿Buscás una página, un sistema de expedientes o una experiencia completa para tus clientes? Escribinos por WhatsApp o completá el formulario para preparar tu consulta.</p>
      <div class="gsp-contact-areas"><strong>Soluciones digitales: Santiago Garobi</strong><span>Servicios jurídicos e institucionales de GSP: Dr. Facundo Garobi.</span></div>
      <a class="button gold gsp-direct-whatsapp" href="${commercialWhatsAppLink('Hola, Santiago. Vi Mi Estudio Digital y quisiera conocer los servicios de GSP para abogados.')}" target="_blank" rel="noopener noreferrer">Hablar con Santiago por WhatsApp ↗</a>
      <span class="gsp-phone-display">${COMMERCIAL_PHONE}</span>
      <div class="contact-points"><div><span>01</span><strong>Elegí el motivo de tu consulta</strong></div><div><span>02</span><strong>Contanos sobre vos y tu estudio</strong></div><div><span>03</span><strong>Continuá directamente por WhatsApp</strong></div></div>
      <div class="contact-demo-note">Este formulario prepara tu mensaje. No almacena consultas en un servidor ni las envía automáticamente.</div>
    </div>
    <div class="contact-card" id="contact-card">${contactStep===1?`<div class="contact-step-line"><span>FORMULARIO DE CONTACTO</span><b>PASO 1 DE 2</b></div><h3 id="contact-step-title" tabindex="-1">Prepará tu consulta</h3><p>Completá tus datos si preferís enviar una consulta personalizada por WhatsApp.</p>
      <form id="contact-form" class="fields contact-fields">
        <label>¿Por qué querés contactarnos?<select name="reason" required><option value="">Seleccionar motivo</option>${motivations.map(m=>`<option value="${esc(m)}" ${d.reason===m?'selected':''}>${esc(m)}</option>`).join('')}</select></label>
        <div class="form-row">${field('Nombre','firstName',d.firstName||'','text','required maxlength="60" autocomplete="given-name"')}${field('Apellido','lastName',d.lastName||'','text','required maxlength="60" autocomplete="family-name"')}</div>
        <div class="form-row">${field('Correo electrónico','email',d.email||'','email','required maxlength="120" autocomplete="email"')}${field('WhatsApp o teléfono','phone',d.phone||'','tel','required maxlength="35" autocomplete="tel"')}</div>
        <div class="form-row">${field('Nombre del estudio (opcional)','studio',d.studio||'','text','maxlength="100"')}${field('Localidad / provincia (opcional)','location',d.location||'','text','maxlength="100"')}</div>
        <label>¿Qué necesitás? (opcional)<textarea name="message" maxlength="800" rows="3" placeholder="Por ejemplo: quiero que mis clientes consulten el estado de sus expedientes.">${esc(d.message||'')}</textarea></label>
        <div class="form-actions"><button class="button dark full">Revisar mi consulta</button></div>
      </form>`:`<div class="contact-step-line"><span>MENSAJE PREPARADO</span><b>PASO 2 DE 2</b></div><h3 id="contact-step-title" tabindex="-1">Revisá tu mensaje</h3><p>Tu consulta se envía cuando tocás «Enviar» dentro de WhatsApp.</p>
      <div class="fields contact-preview"><label>Mensaje para Santiago<textarea id="contact-message" readonly rows="7">${esc(contactMessage(d))}</textarea></label></div>
      <div class="contact-channel-actions"><a class="button dark" href="${esc(commercialWhatsAppLink(contactMessage(d)))}" target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a></div>
      <p class="tiny contact-destination-note">WhatsApp de Santiago Garobi · ${COMMERCIAL_PHONE}</p>
      <div class="contact-bottom-actions">${button('Editar mis datos','contact-back')}${button('Copiar mensaje','contact-copy')}</div>`}
    </div>
  </div></section>`;
}
function contactMessage(d) {
  return ['Hola, quisiera hacer una consulta sobre GSP Soluciones Digitales · Mi Estudio Digital.',
    `Motivo: ${d.reason}`,`Nombre y apellido: ${d.firstName} ${d.lastName}`,`Correo: ${d.email}`,`Teléfono: ${d.phone}`,
    d.studio?`Estudio: ${d.studio}`:null,d.location?`Localidad: ${d.location}`:null,d.message?`Mensaje: ${d.message}`:null]
    .filter(Boolean).join('\n');
}
function tourDock() {
  const step=tourSteps[guideStep];
  if(!step)return '';
  const route=currentRoute();
  const onStep=step.hash.slice(1).split('/').every((part,index)=>part===route[index]);
  return `<aside class="tour-dock" aria-label="Recorrido guiado"><div class="tour-dock-top"><span>RECORRIDO GUIADO</span><strong>${guideStep+1} / ${tourSteps.length}</strong></div><div class="tour-progress"><i style="width:${(guideStep+1)/tourSteps.length*100}%"></i></div><h2>${esc(step.title)}</h2><p>${esc(step.description)} ${onStep?'':`<a href="${step.hash}">Volver a este paso</a>`}</p><div class="tour-dock-actions">${button('Salir','tour-exit')}${guideStep>0?button('← Anterior','tour-prev'):''}${button(guideStep===tourSteps.length-1?'Finalizar ✓':'Siguiente →','tour-next','','gold')}</div></aside>`;
}
function head(title,subtitle,actions='') {
  return `<div class="page-head"><div><h1 class="page-title">${title}</h1><p>${subtitle}</p></div><div class="head-actions">${actions}</div></div>`;
}
function frame(active, content) {
  const nav=[['panel','Resumen','◫'],['expedientes','Expedientes','▤'],['clientes','Clientes','♙'],['agenda','Agenda y plazos','◷'],['documentos','Documentos','▧'],['recorrido','Prueba de 15 días','✦'],['configuracion','Personalización','⚙']];
  return `<div class="workspace-shell"><aside class="app-sidebar"><div class="side-top"><span class="side-small">APP DE GESTIÓN · DEMO</span><strong>${esc(state.brand.studio)}</strong><span class="side-status"><span></span> Entorno de demostración</span></div><div class="side-group">ESPACIO DE TRABAJO</div><nav aria-label="Menú de gestión">${nav.map(([id,label,icon])=>`<a href="#${id}" class="side-link ${active===id?'active':''}" ${active===id?'aria-current="page"':''}><span class="side-icon">${icon}</span>${label}</a>`).join('')}</nav><div class="side-bottom"><a href="#portal">▣ Ver portal del cliente ↗</a><a href="#inicio">← Volver a la página web</a><small>Todos los registros son ficticios.<br>Sin conexión a expedientes judiciales.</small></div></aside><section class="workspace-main"><div class="workspace-top"><div class="crumbs"><span class="indicator"></span> APP DE GESTIÓN / ${esc(active.toUpperCase())}</div><div class="top-account"><span class="role-badge">DEMO</span><span class="account-circle">AB</span><span class="account-label">Profesional de prueba</span></div></div><div class="workspace-body">${content}</div></section></div>`;
}
function caseTable(rows) {
  return rows.length ? `<div class="table-scroll"><table><thead><tr><th>Expediente</th><th>Organismo</th><th>Cliente</th><th>Materia</th><th>Prioridad</th><th>Estado</th><th>Vencimiento</th></tr></thead><tbody>${rows.map(c=>`<tr><td class="table-main"><a href="#expedientes/${encodeURIComponent(c.id)}">${esc(c.title)}</a><small>${esc(c.id)} · ${esc(c.fileNumber)}</small></td><td>${esc(c.court||'Sin organismo')}</td><td>${esc(c.client)}</td><td>${esc(c.area)}</td><td>${priority(c.priority)}</td><td>${badge(c.status)}</td><td class="nowrap">${date(c.deadline)}</td></tr>`).join('')}</tbody></table></div>` : noData('No encontramos expedientes para mostrar.');
}
function panel() {
  const {upcoming,overdue}=scheduledCases();
  const active=state.cases.filter(c=>c.status!=='Archivado').length, urgent=state.cases.filter(c=>c.priority==='Urgente'&&c.status!=='Archivado').length;
  return frame('panel', head('Bienvenido/a a tu estudio', 'Este es el estado general de tu estudio de ejemplo.', button('＋ Nuevo expediente','new','','dark')) + `
  <div class="tip-banner"><div><span class="tip-icon">ⓘ</span><b>Estás navegando una demostración</b><p>Todos los clientes, expedientes y archivos son ficticios. Los cambios solo se conservan en este navegador.</p></div><a href="#recorrido">Conocer la prueba de 15 días ↗</a></div>
  <div class="metric-grid">
    <div class="metric"><span>Expedientes activos</span><strong>${active}</strong><small>◉ En seguimiento</small></div>
    <div class="metric"><span>Clientes registrados</span><strong>${clients().length}</strong><small>♙ Contactos de ejemplo</small></div>
    <div class="metric"><span>Próximos vencimientos</span><strong>${upcoming.length}</strong><small>${overdue.length?overdue.length+' vencidos':'◷ Agenda del estudio'}</small></div>
    <div class="metric attention"><span>Atención prioritaria</span><strong>${urgent}</strong><small>! Casos urgentes</small></div>
  </div>
  <div class="dashboard-grid"><section class="surface"><div class="section-head"><div><span class="eyebrow">SEGUIMIENTO</span><h2>Expedientes recientes</h2></div><a href="#expedientes" class="text-link">Ver todos ↗</a></div>${caseTable(state.cases.slice(0,4))}</section>
  <section class="surface"><div class="section-head"><div><span class="eyebrow">PRÓXIMAS ACCIONES</span><h2>Agenda cercana</h2></div><a class="text-link" href="#agenda">Ver agenda ↗</a></div><div class="mini-agenda">${upcoming.length?upcoming.slice(0,4).map(c=>`<a href="#expedientes/${encodeURIComponent(c.id)}" class="mini-event"><span class="event-date"><b>${c.deadline.slice(8,10)}</b><small>${month(c.deadline)}</small></span><span><strong>${esc(c.task||'Control del caso')}</strong><small>${esc(c.client)}</small></span><span>↗</span></a>`).join(''):noData('No hay vencimientos próximos.')}</div></section></div>
  <div class="quick-actions"><div><b>¿Querés mostrar el flujo completo?</b><p>Registrá una novedad en el expediente Olmedo y consultala desde el portal del cliente.</p></div><a href="#expedientes/DEMO-001" class="button dark">Abrir expediente de ejemplo ↗</a></div>
  `);
}
function listing() {
  return frame('expedientes', head('Consulta de expedientes', 'Vista para abogados, organizada por carátula, organismo y número de causa.', button('＋ Nuevo expediente','new','','dark')) + `<div class="hint"><b>Vista inspirada en la consulta de la MEV:</b> estos son registros ficticios cargados en la demo, no movimientos obtenidos de la Suprema Corte. <a href="https://mev.scba.gov.ar/" target="_blank" rel="noopener noreferrer">Ir a la MEV oficial ↗</a></div><div class="surface"><div class="list-toolbar"><div class="search-wrap"><span>⌕</span><input id="case-query" type="search" aria-label="Buscar expedientes" placeholder="Buscar por carátula, causa, receptoría u organismo"></div><select id="case-status" aria-label="Filtrar expedientes por estado"><option value="">Todos los estados</option>${choices(statuses)}</select></div><div id="case-results">${caseTable(state.cases)}</div></div>`);
}
function clientsView() {
  const list=clients();
  return frame('clientes',head('Clientes y accesos', 'Decidí qué expedientes de ejemplo podrá ver cada cliente con su usuario de demostración.') + `
  <div class="hint"><b>Modo demostración:</b> estos usuarios y contraseñas son inventados y se guardan en este navegador. El acceso real y la autorización por expediente deben validarse en un servidor antes de usar datos de clientes verdaderos.</div>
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
    `<div class="hint">La agenda muestra los plazos registrados en esta demo.</div>
    ${sections.map(([title,items,empty])=>`<section class="surface"><div class="section-head"><h2>${title}</h2><span class="muted">${items.length}</span></div>
      <div class="agenda-list">${items.length?items.map(c=>`<div class="agenda-item"><div class="date-tile"><strong>${c.deadline.slice(8,10)}</strong><span>${month(c.deadline)}</span></div><div class="agenda-main"><b>${esc(c.task || 'Control de expediente')}</b><p>${esc(c.title)}</p><span>${date(c.deadline)} · ${esc(c.court||'Sin organismo informado')}</span></div><div class="agenda-end">${priority(c.priority)}<a href="#expedientes/${encodeURIComponent(c.id)}">Ver expediente</a></div></div>`).join(''):noData(empty)}</div>
    </section>`).join('')}`);
}
function docsView() {
  const list=createdDocs();
  return frame('documentos',head('Documentación', 'Archivos organizados por expediente: PDF, Word e imágenes en esta demostración.', '<a href="#expedientes" class="button dark small">Abrir expedientes ↗</a>') +
    `<div class="hint"><b>Archivos de prueba:</b> los PDF, Word e imágenes que adjuntes se guardan solo en este navegador (IndexedDB). No se suben a ningún servidor ni se comparten con otros dispositivos. Usá únicamente archivos ficticios. Para operar con clientes reales hará falta almacenamiento privado, autenticación y copias de seguridad.</div>
    <div class="doc-grid">${list.length?list.map(({case:c,index,...d})=>`<article class="doc-card"><div class="doc-symbol">${d.uploaded?'📎':'▤'}</div><div><h3>${esc(d.name)}</h3><p>${esc(c.id)} · ${esc(c.client)}<br>${esc(docLabel(d))}</p><span class="doc-visibility">${d.shared?'◉ Visible al cliente':'◎ Solo estudio'}</span><div class="doc-actions">${docActions(c,d,index)}<a class="text-link" href="#expedientes/${encodeURIComponent(c.id)}">Ver caso ↗</a></div></div></article>`).join(''):noData('Abrí un expediente para adjuntar tu primer archivo de prueba.')}</div>`);
}
function rows(c) {
  return `<div class="case-facts mev-facts"><div><span>Carátula</span><strong>${esc(c.title)}</strong></div><div><span>Número de causa</span><strong>${esc(c.fileNumber||'Sin informar')}</strong></div><div><span>Departamento judicial</span><strong>${esc(c.department||'Sin informar')}</strong></div><div><span>Organismo</span><strong>${esc(c.court||'Sin informar')}</strong></div><div><span>Número de receptoría</span><strong>${esc(c.receptoria||'Sin informar')}</strong></div><div><span>Fecha de inicio</span><strong>${date(c.initiatedAt)}</strong></div><div><span>Materia / fuero</span><strong>${esc(c.area)}</strong></div><div><span>Estado de seguimiento</span><strong>${esc(c.status)}</strong></div><div><span>Cliente</span><strong>${esc(c.client)}</strong></div><div><span>Parte contraria</span><strong>${esc(c.opposing||'Sin informar')}</strong></div><div><span>Profesional</span><strong>${esc(c.responsible||'Sin informar')}</strong></div><div><span>Usuario demo del cliente</span><strong>${esc(state.accounts.find(a=>a.name===c.client)?.username||'Sin configurar')}</strong></div></div>`;
}
function entries(c,type,portal=false) {
  const elements=(c[type]||[]).map((e,index)=>({...e,index})).filter(e=>!portal||e.shared);
  if(!elements.length) return noData(type==='notes'?'Todavía no hay movimientos disponibles.':'No hay documentación para mostrar.');
  return `<div class="entry-list">${elements.map(e=>`<div class="entry ${type==='docs'?'file-entry':''}"><span class="entry-dot">${type==='notes'?'↗':e.uploaded?'📎':'▤'}</span><div><strong>${esc(type==='notes'?e.body:e.name)}</strong><small>${[date(e.at),type==='docs'?esc(docLabel(e)):'',!portal?(e.shared?'Visible al cliente':'Solo estudio'):''].filter(Boolean).join(' · ')}</small>${type==='docs'?docActions(c,e,e.index,portal):''}</div></div>`).join('')}</div>`;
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
    <div class="portal-tip"><span>▣ VISTA DEL CLIENTE</span><h3>¿Cómo recibe las novedades?</h3><p>Primero ingresa con usuario y contraseña de prueba. Después ve solamente los expedientes autorizados y sus documentos compartidos.</p>${button('Probar ingreso de este cliente ↗','client-case',`data-id="${esc(c.id)}"`,'gold')}</div>
  </div></div>`);
}
function portal() {
  const account=state.accounts.find(a=>a.id===activeClientId);
  const allowed=account ? state.cases.filter(c=>c.client===account.name && account.allowedCaseIds.includes(c.id)) : [];
  const selected=allowed.find(c=>c.id===lookup) || allowed[0] || null;
  const suggested=state.accounts.find(a=>a.name===preferredClientName) || state.accounts[0];
  const sampleAccount=state.accounts.find(a=>a.id===sampleClientId);
  return `<section class="portal-header"><div class="wrap"><span class="eyebrow light-eyebrow">PORTAL DE CLIENTES · DEMOSTRACIÓN</span><h1>Tu trámite, <em>a un clic.</em></h1><p>Cada cliente ingresa con su usuario y ve solamente los expedientes que el profesional le asignó.</p></div></section>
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
      </section><aside class="portal-help"><span>¿QUÉ VA A ENCONTRAR TU CLIENTE?</span><div>✓ Sus propios expedientes autorizados</div><div>✓ Estado y últimas novedades compartidas</div><div>✓ Documentos habilitados por el abogado</div><div>✓ Acceso independiente de otros clientes</div><small>El abogado administra qué expediente aparece desde la sección «Clientes» del panel de prueba.</small></aside>
    </div>`:`
    <div class="client-welcome"><div><span class="eyebrow">SESIÓN DE EJEMPLO</span><h2 tabindex="-1">Bienvenido/a, ${esc(account.name)}</h2><p>Estos son los expedientes que tu estudio te habilitó para consultar.</p></div>${button('Cerrar sesión','client-logout')}</div>
    <div class="client-portal-layout">
      <aside class="surface client-cases"><div class="eyebrow">MIS EXPEDIENTES</div><h3>Mis trámites (${allowed.length})</h3>
        ${allowed.length?allowed.map(c=>`<button type="button" class="client-case ${selected?.id===c.id?'selected':''}" data-action="select-client-case" data-id="${esc(c.id)}"><strong>${esc(c.title)}</strong><small>${esc(c.id)} · ${esc(c.status)}</small></button>`).join(''):noData('El estudio todavía no te habilitó expedientes en esta demo.')}
      </aside>
      ${selected?`<div class="client-case-detail"><div class="portal-result-head"><div><span class="eyebrow">EXPEDIENTE ${esc(selected.id)}</span><h2>${esc(selected.title)}</h2><p>Cliente: ${esc(selected.client)}</p></div>${badge(selected.status)}</div>
      <div class="portal-result-grid"><div class="surface"><h3>Estado del trámite</h3><div class="info-pairs"><div><span>Materia</span><strong>${esc(selected.area)}</strong></div><div><span>Última novedad</span><strong>${date(selected.updatedAt)}</strong></div><div><span>Profesional</span><strong>${esc(selected.responsible||'Estudio')}</strong></div></div><span class="muted tiny">Información ilustrativa sin valor judicial.</span></div><div class="surface"><h3>Novedades compartidas</h3>${entries(selected,'notes',true)}</div><div class="surface"><h3>Documentos autorizados</h3>${entries(selected,'docs',true)}</div></div></div>`:'<div class="surface">'+noData('Sin expedientes habilitados.')+'</div>'}
    </div>`}
    <div class="portal-return"><a class="button outline" href="#panel">← Volver a la demostración del abogado</a><a class="button dark" href="#inicio">Ver página comercial ↗</a></div>
  </div>`;
}
function trialDays() {
  if(!state.trial.startedAt) return null;
  const elapsed=Math.floor((Date.parse(today()+'T12:00:00Z')-Date.parse(state.trial.startedAt+'T12:00:00Z'))/86400000);
  return Math.max(0,15-elapsed);
}
function recorrido() {
  const left=trialDays();
  return frame('recorrido',head('Prueba comercial de 15 días','Así sería el recorrido de prueba que les ofrecerías a otros abogados.') + `
  <div class="trial-panel"><div><span class="eyebrow light-eyebrow">MODO DEMOSTRACIÓN</span><h2>Probá el flujo<br>del estudio, paso a paso.</h2><p>Recorré la web de muestra, el panel, un expediente, el portal del cliente y la personalización. Podés avanzar o volver cuando quieras.</p><div class="actions">${button('▶ Iniciar recorrido guiado','tour-start','','gold')}${left===null?button('Activar contador de 15 días','start-trial','','outline'):`<span class="trial-remaining">${left ? left+' días restantes (simulados)' : 'Simulación finalizada'}</span>`}</div></div><div class="trial-panel-number"><strong>15</strong><span>DÍAS</span></div></div>
  <div class="hint"><b>Transparencia:</b> este contador se guarda solo en el navegador; no restringe el acceso ni crea usuarios. Para ofrecer pruebas reales individuales se necesita servidor, autenticación y vencimiento automático.</div>
  <div class="walkthrough">${tourSteps.map(({hash,title,description})=>`<a href="${hash}"><b>${esc(title)}</b><p>${esc(description)}</p><strong>Explorar</strong></a>`).join('')}</div>
  <section class="surface"><h2>¿Qué se necesita para comercializarlo?</h2><div class="readiness"><div><b>✓ Ya es demostrable</b><span>Web, gestión ilustrativa, movimientos, portal, agenda y personalización local.</span></div><div><b>◷ Próxima etapa de producción</b><span>Usuarios individuales, base de datos por estudio, documentos privados, respaldo y vencimiento automático real de la prueba.</span></div></div></section>
  `);
}
function settings() {
  const b=state.brand;
  return frame('configuracion',head('Personalización','Probá cómo se vería la marca de otro estudio sin alterar este proyecto.') + `<div class="settings-grid"><section class="surface"><h2>Identidad del estudio</h2><p>Los cambios se guardan solo en el navegador donde los hagas.</p><form id="branding" class="fields settings-form">${field('Nombre de la plataforma','name',b.name,'text','required maxlength="50"')}${field('Nombre del estudio de ejemplo','studio',b.studio,'text','required maxlength="70"')}<label>Presentación institucional<textarea name="subtitle" required maxlength="250" rows="3">${esc(b.subtitle)}</textarea></label>${field('Color institucional','color',b.color,'color','required')}<label>Logo del estudio de muestra (opcional)<input name="logoFile" type="file" accept="image/png,image/jpeg,image/webp"><small class="muted">PNG, JPG o WebP, hasta 180 KB. El archivo se guarda solo en tu navegador.</small></label>${safeLogo()?button('Quitar logo actual','remove-logo'):''}<div class="form-row">${field('Correo del estudio de ejemplo (solo referencia)','email',b.email,'email','maxlength="120"')}${field('WhatsApp del estudio de ejemplo (solo referencia)','phone',b.phone,'tel','maxlength="35" placeholder="+54 9 11..."')}</div><p class="tiny muted">Estos datos pertenecen a la simulación de un estudio. El contacto comercial público de GSP siempre dirige las consultas al WhatsApp de Santiago.</p><button class="button dark">Guardar personalización</button></form></section><aside class="surface"><div class="eyebrow">VISTA PREVIA DE MARCA</div><div class="brand-preview">${logoMarkup('brand-preview-icon')}<strong>${esc(b.studio)}</strong><p>${esc(b.subtitle)}</p></div><div class="identity-preview-line"><span>COLOR INSTITUCIONAL</span><i style="background:${/^#[0-9a-f]{6}$/i.test(b.color)?b.color:'#163954'}"></i></div><h2>Restablecer datos de prueba</h2><p>Si querés volver al estado inicial, podés borrar los cambios realizados en este navegador.</p><div class="actions">${button('Restablecer demo','reset')}</div></aside></div>`);
}
function render({focusContact=false}={}) {
  const contactForm=document.getElementById('contact-form');
  if(contactStep===1&&contactForm)contactDraft=Object.fromEntries(new FormData(contactForm));
  const [page,id]=currentRoute();
  const internal=['panel','expedientes','clientes','agenda','documentos','configuracion','recorrido'].includes(page);
  document.body.dataset.screen=internal?'internal':page==='portal'?'portal':page==='web-muestra'?'sample':'public';
  branding();
  app.innerHTML=page==='panel'?panel()
    :page==='expedientes'?(id?detail(state.cases.find(c=>c.id===id)):listing())
    :page==='clientes'?clientsView()
    :page==='agenda'?agendaView()
    :page==='documentos'?docsView()
    :page==='portal'?portal()
    :page==='recorrido'?recorrido()
    :page==='configuracion'?settings()
    :page==='web-muestra'?sampleWebsite()
    :home();
  document.body.classList.toggle('tour-active',guideStep>=0);
  if(guideStep>=0)app.insertAdjacentHTML('beforeend',tourDock());
  document.querySelectorAll('.top-nav a').forEach(a=>a.classList.toggle('is-active',a.hash===location.hash));
  if(focusContact){
    document.getElementById('contact-step-title')?.focus({preventScroll:true});
    document.getElementById('contact-card')?.scrollIntoView({block:'start'});
  } else if(publicAnchors.includes(page)){
    requestAnimationFrame(()=>document.getElementById(page)?.scrollIntoView({block:'start'}));
  }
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
    ${field('Parte contraria','opposing',c?.opposing,'text','maxlength="100"')}${field('Profesional responsable','responsible',c?.responsible,'text','maxlength="100"')}${field('Tarea siguiente','task',c?.task,'text','maxlength="120"')}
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
  const file=new Blob([d.name+'\\n\\n'+d.body+'\\n\\nDocumento ficticio · Mi Estudio Digital'],{type:'text/plain;charset=utf-8'});
  const url=URL.createObjectURL(file),a=document.createElement('a');
  a.href=url; a.download=d.name.replace(/[^\\p{L}\\p{N} ._-]/gu,'').replace(/\\.pdf$/i,'')+'.txt';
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
  if(action==='client-logout'){activeClientId=null;lookup='';clientLoginError='';render();notify('Sesión de prueba cerrada.');}
  if(action==='tour-start'){
    guideStep=0;location.hash=tourSteps[0].hash;render();
    notify('Recorrido guiado iniciado. Seguí los pasos del asistente.');
  }
  if(action==='tour-next'){
    if(guideStep>=tourSteps.length-1){guideStep=-1;location.hash='recorrido';render();notify('¡Terminaste el recorrido guiado!');}
    else {guideStep+=1;location.hash=tourSteps[guideStep].hash;render();}
  }
  if(action==='tour-prev'&&guideStep>0){guideStep-=1;location.hash=tourSteps[guideStep].hash;render();}
  if(action==='tour-exit'){guideStep=-1;render();notify('Recorrido pausado. Podés volver a iniciarlo.');}
  if(action==='contact-back'){contactStep=1;render({focusContact:true});}
  if(action==='contact-copy'&&contactDraft){
    try{await navigator.clipboard.writeText(contactMessage(contactDraft));notify('Consulta copiada para compartir.');}
    catch{
      const preview=document.getElementById('contact-message');
      preview?.focus();
      preview?.select();
      notify('Podés copiar manualmente el mensaje seleccionado.');
    }
  }
  if(action==='remove-logo'){
    state.brand.logoDataUrl='';save('Logo de ejemplo eliminado.');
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
  if(action==='start-trial'){
    state.trial.startedAt=today();
    save('Contador ilustrativo de 15 días iniciado.');
  }
  if(action==='reset')showDialog('Restablecer demostración',`<form id="reset-form" class="fields"><p>Esta acción reemplaza los cambios realizados en este navegador por los datos ficticios iniciales. No afecta a GSP ni a otros usuarios.</p><div class="form-actions">${button('Cancelar','close')}<button class="button dark">Sí, restablecer</button></div></form>`);
});
document.addEventListener('submit',async e=>{
  const form=e.target;e.preventDefault();
  if(form.id==='contact-form'){
    for(const name of ['firstName','lastName','phone']){
      const input=form.elements.namedItem(name);
      input.value=input.value.trim();
    }
    if(!form.reportValidity())return;
    contactDraft=Object.fromEntries([...new FormData(form)].map(([name,value])=>[name,value.trim()]));
    contactStep=2;
    render({focusContact:true});
    return;
  }
  const data=Object.fromEntries(new FormData(form));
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
    state.brand={...state.brand,...fields,logoDataUrl};save('Identidad actualizada en este navegador.');return;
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
    lookup='';activeClientId=null;preferredClientName='';clientLoginError='';
    dialog.close();
    save(cleared?'Datos y archivos ficticios restaurados.':'Fichas restauradas. No pudimos limpiar los archivos locales; revisá los datos del sitio en tu navegador.');
    return;
  }
  if(form.id==='case-form'){
    const existing=state.cases.find(c=>c.id===form.dataset.id);
    const suffix=ID().toUpperCase();
    const values={...data,progress:Math.max(0,Math.min(100,Number(data.progress)||0)),updatedAt:today()};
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
  if(dialog.open)dialog.close();
  render();
  const [page,sectionName]=currentRoute();
  if(page==='web-muestra'){
    if(Object.hasOwn(sampleSections,sectionName)){
      const section=document.getElementById(sampleSections[sectionName]);
      const heading=section?.matches('h2') ? section : section?.querySelector('h2');
      heading?.focus({preventScroll:true});
      section?.scrollIntoView({block:'start'});
      return;
    }
  }
  if(!publicAnchors.includes(page))window.scrollTo({top:0,behavior:'instant'});
}
window.addEventListener('hashchange',navigate);
navigate();
if('serviceWorker' in navigator && location.protocol === 'https:') {
  window.addEventListener('load',() => navigator.serviceWorker.register('./sw.js').catch(()=>{}));
}

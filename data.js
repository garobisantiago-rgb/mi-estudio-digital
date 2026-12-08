export const areas = ['Civil y comercial', 'Laboral', 'Familia y sucesiones', 'ART', 'Penal', 'Administrativo', 'Otros'];
export const statuses = ['En trámite', 'En revisión', 'Archivado'];
export const priorities = ['Normal', 'Importante', 'Urgente'];

// Las fechas de ejemplo se escribieron tomando como «hoy» el DEMO_BASE.
// Al cargar la demo se trasladan al día actual, para que la agenda nunca aparezca vencida.
const DEMO_BASE = '2026-11-14';
const buenosAiresDate = new Intl.DateTimeFormat('en-CA', {year:'numeric',month:'2-digit',day:'2-digit',timeZone:'America/Argentina/Buenos_Aires'});
export function today() {
  const parts=Object.fromEntries(buenosAiresDate.formatToParts(new Date()).map(({type,value})=>[type,value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}
const isoDate = value => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);
const dayNumber = value => Math.round(Date.parse(value + 'T12:00:00Z') / 86400000);
function addDays(value, days) {
  if (!isoDate(value) || !days) return value;
  return new Date((dayNumber(value) + days) * 86400000 + 43200000).toISOString().slice(0, 10);
}
// Solo se mueven los registros de ejemplo, nunca lo que la persona cargó o editó.
const seedCase = c => c.seedDates ?? /^DEMO-00[1-6]$/.test(c.id);
const seedEntry = e => /^([nd]\d+-\d+|o\d+)$/.test(String(e?.id || ''));
function shiftSeedDates(state, from, to) {
  const days = isoDate(from) && isoDate(to) ? dayNumber(to) - dayNumber(from) : 0;
  if (days) for (const c of state.cases) {
    if (seedCase(c)) for (const field of ['deadline','initiatedAt','updatedAt']) c[field] = addDays(c[field], days);
    for (const list of [c.notes, c.docs, c.oficios]) for (const e of list) if (seedEntry(e)) e.at = addDays(e.at, days);
  }
  if (days) for (const m of state.messages || []) if (/^m\d+-\d+$/.test(String(m.id || ''))) { m.at = addDays(m.at, days); m.repliedAt = addDays(m.repliedAt, days); }
  state.datesAnchor = to;
  return state;
}

// Abogado de muestra para el ingreso a la app de gestión (simulación local, no es autenticación real).
export const demoLawyer = { name:'Dra. Andrea Moreno', initials:'AM', username:'abogado.demo', password:'demo1234' };

const defaultBrand = {
  name: 'Mi Estudio Digital',
  studio: 'Moreno & Leiva Abogados',
  color: '#163954',
  subtitle: 'Acompañamos a personas, familias y empresas con asesoramiento claro y una estrategia para cada caso.',
  logoDataUrl: '',
  email: '',
  phone: ''
};

// Expediente de la clienta de prueba (Valentina Olmedo), cargado completo para mostrar el portal «como si fuera real».
const olmedoFile = {
  nextStep: 'Estamos preparando el inventario y avalúo de los bienes. Para avanzar necesitamos la tasación del inmueble y el último impuesto inmobiliario: te dejamos la lista en «Documentos».',
  notes: [
    { id:'n0-1', at:'2026-11-13', kind:'PROVEÍDO', title:'Se agrega el informe de dominio e intima a presentar inventario', body:'El juzgado agregó el informe del Registro de la Propiedad y ordenó presentar el inventario y avalúo de los bienes del causante en un plazo de 30 días.', shared:true },
    { id:'n0-2', at:'2026-11-11', kind:'OFICIO', title:'Oficio al Registro de la Propiedad diligenciado', body:'El Registro de la Propiedad respondió el oficio e informó la titularidad del inmueble a nombre del causante. El informe está disponible en tus documentos.', shared:true },
    { id:'n0-3', at:'2026-11-10', kind:'MOVIMIENTO', title:'Nota interna: coordinar tasación', body:'Coordinar con el martillero la visita al inmueble para la tasación. Confirmar disponibilidad de la clienta.', shared:false },
    { id:'n0-4', at:'2026-11-03', kind:'PRESENTACIÓN', title:'Pedimos el informe de dominio del inmueble', body:'Presentamos un escrito solicitando que se libre oficio al Registro de la Propiedad para conocer la situación del inmueble.', shared:true },
    { id:'n0-5', at:'2026-10-28', kind:'RESOLUCIÓN', title:'Declaratoria de herederos', body:'El juzgado dictó la declaratoria de herederos: se reconoce a Valentina Olmedo como heredera. Es el paso principal de la sucesión. La resolución está en tus documentos.', shared:true },
    { id:'n0-6', at:'2026-10-21', kind:'MOVIMIENTO', title:'Pase a despacho', body:'El expediente pasó a despacho para que el juzgado resuelva sobre la declaratoria de herederos.', shared:true },
    { id:'n0-7', at:'2026-10-07', kind:'PRESENTACIÓN', title:'Acompañamos partidas y documentación', body:'Presentamos las partidas de defunción, nacimiento y matrimonio, y la documentación que acredita el vínculo con el causante.', shared:true },
    { id:'n0-8', at:'2026-10-02', kind:'PRESENTACIÓN', title:'Acreditamos la publicación de edictos', body:'Se publicaron los edictos en el Boletín Oficial y en un diario local, y presentamos las constancias en el expediente.', shared:true },
    { id:'n0-9', at:'2026-09-24', kind:'PROVEÍDO', title:'Se tiene por iniciada la sucesión', body:'El juzgado tuvo por iniciada la sucesión y ordenó publicar edictos para citar a herederos y acreedores.', shared:true },
    { id:'n0-10', at:'2026-09-19', kind:'RADICACIÓN', title:'Radicación en el Juzgado Civil y Comercial N.º 3', body:'La causa quedó radicada en el Juzgado Civil y Comercial N.º 3 del departamento judicial de San Isidro.', shared:true },
    { id:'n0-11', at:'2026-09-17', kind:'PRESENTACIÓN', title:'Iniciamos la sucesión', body:'Presentamos el escrito de inicio de la sucesión con la partida de defunción y la documentación inicial.', shared:true }
  ],
  docs: [
    { id:'d0-1', at:'2026-11-13', name:'Documentación que necesitamos de vos', body:'Para presentar el inventario necesitamos:\n- Tasación del inmueble (la coordinamos con el martillero).\n- Último impuesto inmobiliario.\n- Saldos de cuentas bancarias del causante a la fecha de fallecimiento.\n\nPodés enviarlos por WhatsApp o traerlos al estudio.', shared:true },
    { id:'d0-2', at:'2026-11-11', name:'Informe del Registro de la Propiedad', body:'Informe de dominio (texto ficticio): el inmueble figura a nombre del causante, sin embargos ni inhibiciones registradas.', shared:true },
    { id:'d0-3', at:'2026-11-10', name:'Control documental interno', body:'Pendiente: confirmar fecha de tasación y revisar valuación fiscal.', shared:false },
    { id:'d0-4', at:'2026-10-28', name:'Declaratoria de herederos', body:'Resolución ficticia: se declara que, por fallecimiento del causante, le sucede en carácter de heredera Valentina Olmedo. Texto ilustrativo, no emitido por un tribunal.', shared:true },
    { id:'d0-5', at:'2026-10-02', name:'Constancia de publicación de edictos', body:'Constancia ficticia de publicación de edictos en el Boletín Oficial y en un diario local.', shared:true },
    { id:'d0-6', at:'2026-09-17', name:'Escrito de inicio de sucesión', body:'Copia ficticia del escrito de inicio de la sucesión presentado por el estudio.', shared:true }
  ],
  checklist: [
    { id:'t0-1', title:'Pedir informe de dominio', done:true },
    { id:'t0-2', title:'Coordinar tasación del inmueble', done:false },
    { id:'t0-3', title:'Revisar inventario de bienes', done:false }
  ],
  oficios: [
    { id:'o1', entity:'Registro de la Propiedad', status:'Diligenciado', at:'2026-11-11' },
    { id:'o2', entity:'Banco (saldos de cuentas)', status:'Preparado', at:'2026-11-13' }
  ]
};

const seeds = [
  { id:'DEMO-001', title:'Olmedo, Valentina s/ Sucesión', client:'Valentina Olmedo', area:'Familia y sucesiones', status:'En trámite', priority:'Normal', deadline:'2026-11-19', task:'Revisar inventario de bienes', code:'OLMEDO-DEMO', department:'San Isidro (ficticio)', receptoria:'DEMO-SI-1584', initiatedAt:'2026-09-17', court:'Juzgado Civil y Comercial N.º 3', fileNumber:'12584/2026', opposing:'No corresponde', responsible:'Dra. Andrea Moreno', progress:58, ...olmedoFile },
  { id:'DEMO-002', title:'Valle, Nicolás c/ Logística Sur S.A.', client:'Nicolás Valle', area:'Laboral', status:'En revisión', priority:'Urgente', deadline:'2026-11-18', task:'Preparar audiencia preliminar', code:'VALLE-DEMO', department:'San Isidro (ficticio)', receptoria:'DEMO-SI-0987', initiatedAt:'2026-08-11', court:'Tribunal del Trabajo N.º 2', fileNumber:'9873/2026', opposing:'Logística Sur S.A.', responsible:'Dr. Martín Leiva', progress:73 },
  { id:'DEMO-003', title:'Brújula Talleres S.R.L. s/ Contratos', client:'Brújula Talleres', area:'Civil y comercial', status:'En trámite', priority:'Importante', deadline:'2026-11-26', task:'Enviar observaciones contractuales', code:'BRUJULA-DEMO', court:'Gestión extrajudicial', fileNumber:'INT-032/2026', opposing:'Proveedor de servicios', responsible:'Dra. Andrea Moreno', progress:34 },
  { id:'DEMO-004', title:'Robles, Julia c/ Propietarios del Norte', client:'Julia Robles', area:'Civil y comercial', status:'Archivado', priority:'Normal', deadline:'', task:'', code:'ROBLES-DEMO', court:'Juzgado Civil y Comercial N.º 4', fileNumber:'4201/2025', opposing:'Propietarios del Norte', responsible:'Dr. Martín Leiva', progress:100 },
  { id:'DEMO-005', title:'Suárez, Emiliano c/ Aseguradora Río ART', client:'Emiliano Suárez', area:'ART', status:'En trámite', priority:'Importante', deadline:'2026-11-25', task:'Revisar informe pericial', code:'SUAREZ-DEMO', court:'Tribunal del Trabajo N.º 1', fileNumber:'16120/2026', opposing:'Aseguradora Río ART', responsible:'Dra. Andrea Moreno', progress:45 },
  { id:'DEMO-006', title:'Acosta, Mariana s/ Alimentos', client:'Mariana Acosta', area:'Familia y sucesiones', status:'En trámite', priority:'Normal', deadline:'2026-12-02', task:'Controlar presentación documental', code:'ACOSTA-DEMO', court:'Juzgado de Familia N.º 1', fileNumber:'5308/2026', opposing:'Persona demandada', responsible:'Dr. Martín Leiva', progress:26 }
];

function makeCase(c, index) {
  return {
    ...c,
    seedDates: true,
    department: c.department || 'Departamento judicial de ejemplo',
    receptoria: c.receptoria || `DEMO-REC-${String(index+1).padStart(4,'0')}`,
    initiatedAt: c.initiatedAt || '2026-09-21',
    updatedAt: '2026-11-13',
    notes: c.notes || [
      { id:`n${index}-1`, at:'2026-11-13', kind:'PROVEÍDO',title:'Despacho del organismo', body:'Se tuvo presente lo informado y se ordenó continuar con las actuaciones de ejemplo. Texto ilustrativo, no emitido por un tribunal.', shared:true },
      { id:`n${index}-2`, at:'2026-11-10', kind:'PRESENTACIÓN',title:'Escrito presentado por el profesional',body:'Presentación ficticia de seguimiento: se acompañaron antecedentes y se solicitó el trámite correspondiente.', shared:false },
      { id:`n${index}-3`, at:'2026-11-06', kind:'MOVIMIENTO',title:'Pase a despacho',body:'Constancia ilustrativa del pase del expediente para su revisión.',shared:true },
      { id:`n${index}-4`, at:'2026-11-02', kind:'RADICACIÓN',title:'Radicación del expediente',body:'Se registró el organismo de tramitación de manera ficticia para esta demostración.',shared:false }
    ],
    docs: c.docs || [
      { id:`d${index}-1`, at:'2026-11-12', name:'Resumen del trámite', body:'Archivo ficticio de demostración. Se registró el asunto y se dejaron asentados los próximos pasos.', shared:true },
      { id:`d${index}-2`, at:'2026-11-10', name:'Control documental interno', body:'Revisar los antecedentes antes de continuar la gestión.', shared:false }
    ],
    checklist: c.checklist || [
      { id:`t${index}-1`, title:'Revisar documentación', done:index===3 },
      { id:`t${index}-2`, title:c.task || 'Controlar estado del expediente', done:false }
    ],
    experts: index===1 || index===4 ? [{id:`p${index}-1`,name:'Perito de ejemplo',specialty:'Médico',status:'Informe pendiente'}] : [],
    oficios: c.oficios || []
  };
}

// Mensajes de clientes al abogado (enviados desde el portal o el asistente). Uno de ejemplo ya respondido.
const demoMessages = [
  { id:'m0-1', caseId:'DEMO-001', client:'Valentina Olmedo', at:'2026-10-29', text:'Hola, vi que salió la declaratoria de herederos. ¿Ya puedo vender la casa?', reply:'Hola, Valentina. Todavía no: primero hay que presentar el inventario e inscribir la declaratoria en el Registro de la Propiedad. Te vamos avisando por acá cada paso.', repliedAt:'2026-10-30' }
];

const demoAccounts = [
  { id:'client-olmedo', name:'Valentina Olmedo', username:'valentina.demo', password:'demo1234', allowedCaseIds:['DEMO-001'] },
  { id:'client-valle', name:'Nicolás Valle', username:'nicolas.demo', password:'demo1234', allowedCaseIds:['DEMO-002'] }
];

export function initialState() {
  return shiftSeedDates(createState(), DEMO_BASE, today());
}
function createState() {
  return {
    brand: { ...defaultBrand },
    cases: structuredClone(seeds.map(makeCase)),
    accounts: demoAccounts.map(a => ({...a,allowedCaseIds:[...a.allowedCaseIds]})),
    messages: demoMessages.map(m => ({...m})),
    trial: { startedAt: null },
    viewRole: 'abogado'
  };
}

// Datos de marca de versiones anteriores de la demo: se reemplazan por los del estudio actual.
function migrateBrand(brand, defaults) {
  if (brand.studio === 'Estudio Jurídico Modelo') brand.studio = defaults.studio;
  if (brand.subtitle === 'Una plataforma que conecta la gestión de tu estudio con la información que necesitan tus clientes.') brand.subtitle = defaults.subtitle;
  return brand;
}

export function readState(storage, key) {
  let saved;
  try { saved = JSON.parse(storage.getItem(key) || storage.getItem('mi-estudio-digital:horizonte:v1')); } catch {}
  if (!saved?.brand || !Array.isArray(saved.cases)) return initialState();
  const seeded = createState();
  const restored = {
    brand: migrateBrand({ ...seeded.brand, ...saved.brand }, seeded.brand),
    cases: saved.cases.map((c, i) => ({
      priority:'Normal', court:'A confirmar', department:'Departamento judicial de ejemplo',receptoria:'DEMO-REC-'+String(i+1).padStart(4,'0'),initiatedAt:'',fileNumber:c.id, opposing:'A confirmar', responsible:'Profesional del estudio', progress:15, updatedAt:'2026-11-13',
      ...c,
      area: areas.includes(c.area) ? c.area : ({'Civil':'Civil y comercial','Comercial':'Civil y comercial','Laboral':'Laboral'})[c.area] || 'Otros',
      checklist: Array.isArray(c.checklist) ? c.checklist : [{id:`legacy-${i}`,title:c.task || 'Controlar expediente',done:false}],
      experts: Array.isArray(c.experts) ? c.experts : [],
      oficios: Array.isArray(c.oficios) ? c.oficios : [],
      notes: Array.isArray(c.notes) ? c.notes : [],
      docs: Array.isArray(c.docs) ? c.docs : []
    })),
    trial: saved.trial || seeded.trial,
    accounts: Array.isArray(saved.accounts) ? saved.accounts.map(a=>({
      id:a.id, name:a.name, username:a.username, password:a.password,
      allowedCaseIds:Array.isArray(a.allowedCaseIds)?a.allowedCaseIds:[]
    })) : seeded.accounts,
    // Datos guardados antes de que existieran los mensajes: se agrega el de ejemplo, con la misma referencia de fechas que esos datos.
    messages: Array.isArray(saved.messages) ? saved.messages.filter(m => m && typeof m.text === 'string')
      : saved.datesAnchor ? shiftSeedDates({ cases: [], messages: seeded.messages }, DEMO_BASE, saved.datesAnchor).messages : seeded.messages,
    viewRole: saved.viewRole || 'abogado'
  };
  return shiftSeedDates(restored, saved.datesAnchor || DEMO_BASE, today());
}

export const areas = ['Civil y comercial', 'Laboral', 'Familia y sucesiones', 'ART', 'Penal', 'Administrativo', 'Otros'];
export const statuses = ['En trámite', 'En revisión', 'Archivado'];
export const priorities = ['Normal', 'Importante', 'Urgente'];

const defaultBrand = {
  name: 'Mi Estudio Digital',
  studio: 'Estudio Jurídico Modelo',
  color: '#163954',
  subtitle: 'Una plataforma que conecta la gestión de tu estudio con la información que necesitan tus clientes.',
  logoDataUrl: '',
  email: '',
  phone: ''
};

const seeds = [
  { id:'DEMO-001', title:'Olmedo, Valentina s/ Sucesión', client:'Valentina Olmedo', area:'Familia y sucesiones', status:'En trámite', priority:'Normal', deadline:'2026-11-19', task:'Revisar inventario de bienes', code:'OLMEDO-DEMO', department:'San Isidro (ficticio)', receptoria:'DEMO-SI-1584', initiatedAt:'2026-09-17', court:'Juzgado Civil y Comercial N.º 3', fileNumber:'12584/2026', opposing:'No corresponde', responsible:'Dra. Andrea Moreno', progress:58 },
  { id:'DEMO-002', title:'Valle, Nicolás c/ Logística Sur S.A.', client:'Nicolás Valle', area:'Laboral', status:'En revisión', priority:'Urgente', deadline:'2026-11-18', task:'Preparar audiencia preliminar', code:'VALLE-DEMO', department:'San Isidro (ficticio)', receptoria:'DEMO-SI-0987', initiatedAt:'2026-08-11', court:'Tribunal del Trabajo N.º 2', fileNumber:'9873/2026', opposing:'Logística Sur S.A.', responsible:'Dr. Martín Leiva', progress:73 },
  { id:'DEMO-003', title:'Brújula Talleres S.R.L. s/ Contratos', client:'Brújula Talleres', area:'Civil y comercial', status:'En trámite', priority:'Importante', deadline:'2026-11-26', task:'Enviar observaciones contractuales', code:'BRUJULA-DEMO', court:'Gestión extrajudicial', fileNumber:'INT-032/2026', opposing:'Proveedor de servicios', responsible:'Dra. Andrea Moreno', progress:34 },
  { id:'DEMO-004', title:'Robles, Julia c/ Propietarios del Norte', client:'Julia Robles', area:'Civil y comercial', status:'Archivado', priority:'Normal', deadline:'', task:'', code:'ROBLES-DEMO', court:'Juzgado Civil y Comercial N.º 4', fileNumber:'4201/2025', opposing:'Propietarios del Norte', responsible:'Dr. Martín Leiva', progress:100 },
  { id:'DEMO-005', title:'Suárez, Emiliano c/ Aseguradora Río ART', client:'Emiliano Suárez', area:'ART', status:'En trámite', priority:'Importante', deadline:'2026-11-25', task:'Revisar informe pericial', code:'SUAREZ-DEMO', court:'Tribunal del Trabajo N.º 1', fileNumber:'16120/2026', opposing:'Aseguradora Río ART', responsible:'Dra. Andrea Moreno', progress:45 },
  { id:'DEMO-006', title:'Acosta, Mariana s/ Alimentos', client:'Mariana Acosta', area:'Familia y sucesiones', status:'En trámite', priority:'Normal', deadline:'2026-12-02', task:'Controlar presentación documental', code:'ACOSTA-DEMO', court:'Juzgado de Familia N.º 1', fileNumber:'5308/2026', opposing:'Persona demandada', responsible:'Dr. Martín Leiva', progress:26 }
];

function makeCase(c, index) {
  return {
    ...c,
    department: c.department || 'Departamento judicial de ejemplo',
    receptoria: c.receptoria || `DEMO-REC-${String(index+1).padStart(4,'0')}`,
    initiatedAt: c.initiatedAt || '2026-09-21',
    updatedAt: '2026-11-13',
    notes: [
      { id:`n${index}-1`, at:'2026-11-13', kind:'PROVEÍDO',title:'Despacho del organismo', body:'Se tuvo presente lo informado y se ordenó continuar con las actuaciones de ejemplo. Texto ilustrativo, no emitido por un tribunal.', shared:true },
      { id:`n${index}-2`, at:'2026-11-10', kind:'PRESENTACIÓN',title:'Escrito presentado por el profesional',body:'Presentación ficticia de seguimiento: se acompañaron antecedentes y se solicitó el trámite correspondiente.', shared:false },
      { id:`n${index}-3`, at:'2026-11-06', kind:'MOVIMIENTO',title:'Pase a despacho',body:'Constancia ilustrativa del pase del expediente para su revisión.',shared:true },
      { id:`n${index}-4`, at:'2026-11-02', kind:'RADICACIÓN',title:'Radicación del expediente',body:'Se registró el organismo de tramitación de manera ficticia para esta demostración.',shared:false }
    ],
    docs: [
      { id:`d${index}-1`, at:'2026-11-12', name:'Resumen del trámite', body:'Archivo ficticio de demostración. Se registró el asunto y se dejaron asentados los próximos pasos.', shared:true },
      { id:`d${index}-2`, at:'2026-11-10', name:'Control documental interno', body:'Revisar los antecedentes antes de continuar la gestión.', shared:false }
    ],
    checklist: [
      { id:`t${index}-1`, title:'Revisar documentación', done:index===3 },
      { id:`t${index}-2`, title:c.task || 'Controlar estado del expediente', done:false }
    ],
    experts: index===1 || index===4 ? [{id:`p${index}-1`,name:'Perito de ejemplo',specialty:'Médico',status:'Informe pendiente'}] : [],
    oficios: index===0 ? [{id:'o1',entity:'Registro de la Propiedad',status:'Diligenciado',at:'2026-11-11'}] : []
  };
}

const demoAccounts = [
  { id:'client-olmedo', name:'Valentina Olmedo', username:'valentina.demo', password:'demo1234', allowedCaseIds:['DEMO-001'] },
  { id:'client-valle', name:'Nicolás Valle', username:'nicolas.demo', password:'demo1234', allowedCaseIds:['DEMO-002'] }
];

export function initialState() {
  return {
    brand: { ...defaultBrand },
    cases: seeds.map(makeCase),
    accounts: demoAccounts.map(a => ({...a,allowedCaseIds:[...a.allowedCaseIds]})),
    trial: { startedAt: null },
    viewRole: 'abogado'
  };
}

export function readState(storage, key) {
  let saved;
  try { saved = JSON.parse(storage.getItem(key) || storage.getItem('mi-estudio-digital:horizonte:v1')); } catch {}
  if (!saved?.brand || !Array.isArray(saved.cases)) return initialState();
  const seeded = initialState();
  return {
    brand: { ...seeded.brand, ...saved.brand },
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
    viewRole: saved.viewRole || 'abogado'
  };
}

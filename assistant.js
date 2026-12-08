// Asistente del estudio · DEMOSTRACIÓN.
// No es una inteligencia artificial: reconoce la pregunta por palabras clave y responde con textos preparados.
// En el portal usa solo los datos que el abogado compartió con ese cliente.
// Si no encuentra respuesta, o la pregunta la tiene que contestar el abogado, ofrece contactarlo.

export const normalize = text => String(text || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();

// Un término termina en * para aceptar cualquier final de palabra (despid* → despido, despidieron).
function matches(question, keyword) {
  const words = question.split(' ');
  const parts = normalize(keyword.replace(/\*/g, ' STAR ')).split(' ');
  const pattern = [];
  for (const part of parts) {
    if (part === 'star') pattern[pattern.length - 1] += '*';
    else if (part) pattern.push(part);
  }
  for (let i = 0; i + pattern.length <= words.length; i++) {
    if (pattern.every((p, k) => p.endsWith('*') ? words[i + k].startsWith(p.slice(0, -1)) : words[i + k] === p)) return true;
  }
  return false;
}
const score = (question, keywords) => keywords.reduce((total, keyword) => total + (matches(question, keyword) ? (keyword.includes(' ') ? 2 : 1) : 0), 0);
const asksMeaning = q => ['que es', 'que son', 'que significa', 'que quiere decir', 'significado', 'explica', 'explicame', 'no entiendo'].some(k => matches(q, k));

// Glosario judicial en palabras simples.
const glossary = [
  { term: 'Declaratoria de herederos', kw: ['declaratoria*', 'declaracion de herederos'], text: 'Es la resolución del juez que reconoce quiénes son los herederos de la persona fallecida. Es el paso más importante de la sucesión: a partir de ahí se pueden hacer los trámites sobre los bienes, como inscribir un inmueble a nombre de los herederos, venderlo o cobrar cuentas bancarias.' },
  { term: 'Edictos', kw: ['edicto*'], text: 'Son avisos que se publican en el Boletín Oficial y en un diario para que cualquier persona con derechos (otros herederos o acreedores) se presente en el expediente. Es un paso obligatorio en las sucesiones.' },
  { term: 'Proveído', kw: ['proveido*', 'provei*'], text: 'Es una decisión breve del juzgado para darle curso al expediente: por ejemplo, tener por presentado un escrito u ordenar el paso siguiente. No resuelve el fondo del caso.' },
  { term: 'Pase a despacho', kw: ['despacho', 'pase a despacho', 'a despacho'], text: 'Significa que el expediente está en manos del juez o del secretario para que lo revisen y resuelvan algo. Es un movimiento normal: mientras tanto no tenés que hacer nada.' },
  { term: 'Oficio', kw: ['oficio*'], text: 'Es una comunicación que el juzgado envía a otro organismo (un registro, un banco, otra oficina pública) para pedir información o para que se cumpla una orden.' },
  { term: 'Radicación', kw: ['radicacion', 'radicad*', 'radica'], text: 'Es cuando el expediente queda asignado a un juzgado determinado, que es el que va a llevar el caso de ahí en adelante.' },
  { term: 'Inventario y avalúo', kw: ['inventario*', 'avaluo*', 'tasacion*'], text: 'Es el detalle de los bienes de la herencia (inmuebles, autos, cuentas) y su valor. Sirve para saber qué se reparte entre los herederos y para calcular tasas y honorarios.' },
  { term: 'Intimación', kw: ['intima*'], text: 'Es un pedido formal del juzgado para que alguien haga algo dentro de un plazo. Si la intimación te toca a vos, tu abogado te va a avisar qué hay que hacer y para cuándo.' },
  { term: 'Resolución', kw: ['resolucion*', 'resolvio'], text: 'Es una decisión del juez sobre algún punto del expediente. Algunas son de trámite y otras deciden cuestiones importantes.' },
  { term: 'Sentencia', kw: ['sentencia*', 'fallo'], text: 'Es la decisión del juez que resuelve el conflicto principal del juicio. Se puede apelar dentro de un plazo corto, por eso tu abogado la analiza apenas sale.' },
  { term: 'Notificación', kw: ['notificacion*', 'notifica*', 'cedula*'], text: 'Es la forma oficial de comunicar a las partes lo que dispuso el juzgado. Hoy la mayoría son electrónicas y le llegan a tu abogado.' },
  { term: 'Audiencia', kw: ['audiencia*'], text: 'Es una reunión en el juzgado, presencial o virtual, con el juez o sus funcionarios y las partes. Tu abogado te avisa si tenés que estar presente y te ayuda a prepararte.' },
  { term: 'Perito y pericia', kw: ['perito*', 'pericia*', 'pericial*'], text: 'Un perito es un especialista (médico, contador, ingeniero, etc.) que designa el juzgado para opinar sobre un tema técnico. Su informe se llama pericia.' },
  { term: 'Apelación', kw: ['apela*', 'recurso*'], text: 'Es pedir que un tribunal superior revise una decisión del juez. Los plazos son muy cortos, por eso la decide tu abogado.' },
  { term: 'Mediación', kw: ['mediacion*', 'mediador*'], text: 'Es una instancia para intentar un acuerdo antes del juicio, con un mediador. En muchos casos es obligatoria antes de presentar una demanda.' },
  { term: 'Traslado', kw: ['traslado*'], text: 'Es cuando el juzgado le da a la otra parte la oportunidad de responder un escrito o un pedido, dentro de un plazo.' },
  { term: 'Embargo', kw: ['embargo*', 'embarga*'], text: 'Es una medida que inmoviliza bienes o dinero para asegurar que una deuda se pueda cobrar.' },
  { term: 'Carátula', kw: ['caratula*'], text: 'Es el nombre del expediente: indica quiénes son las partes y de qué se trata. Por ejemplo, «s/» quiere decir «sobre» y «c/» quiere decir «contra».' },
  { term: 'Receptoría', kw: ['receptoria*'], text: 'Es la oficina que recibe las demandas nuevas y las asigna a un juzgado. El número de receptoría identifica al expediente desde el inicio.' },
  { term: 'MEV', kw: ['mev', 'mesa de entradas virtual'], text: 'Es la Mesa de Entradas Virtual de la Suprema Corte de Justicia de la provincia de Buenos Aires, donde los abogados consultan los expedientes. Tu abogado la revisa y te comparte acá lo importante, explicado.' },
  { term: 'Prueba', kw: ['etapa de prueba', 'periodo de prueba', 'testigo*'], text: 'Es la etapa en la que cada parte demuestra lo que dice: con documentos, testigos o pericias.' },
  { term: 'Homologación', kw: ['homologa*'], text: 'Es cuando el juez aprueba un acuerdo entre las partes y le da la misma fuerza que una sentencia.' },
  { term: 'Escrito', kw: ['escrito*', 'presentacion*'], text: 'Es un documento que tu abogado presenta en el expediente para pedir algo, informar o responder. Cada presentación queda registrada como un movimiento.' },
  { term: 'Sucesión', kw: ['que es una sucesion', 'que es la sucesion'], text: 'Es el juicio que se hace cuando una persona fallece, para determinar quiénes son sus herederos y pasar los bienes a su nombre.' },
  { term: 'Domicilio electrónico', kw: ['domicilio electronico', 'domicilio constituido'], text: 'Es la «casilla» digital donde el juzgado le envía las notificaciones a tu abogado.' }
];

const firstName = name => String(name || '').split(' ')[0];
const list = items => items.map(item => '• ' + item).join('\n');

// Temas generales (sirven en la web y en el portal).
const topics = [
  { id: 'saludo', kw: ['hola', 'buen dia', 'buenas', 'buenos dias', 'buenas tardes', 'buenas noches', 'que tal'], answer: ctx => ({ text: ctx.account ? `¡Hola, ${firstName(ctx.account.name)}! ¿En qué te puedo ayudar con tu trámite?` : `¡Hola! Soy el asistente de ${ctx.studio}. ¿En qué te puedo ayudar?`, suggest: true }) },
  { id: 'gracias', kw: ['gracias', 'genial', 'perfecto', 'buenisimo', 'barbaro', 'excelente', 'ok gracias'], answer: () => ({ text: '¡De nada! Si te surge otra duda, escribime cuando quieras.' }) },
  { id: 'chau', kw: ['chau', 'adios', 'hasta luego', 'nos vemos'], answer: () => ({ text: '¡Hasta luego! Cualquier cosa, estoy acá.' }) },
  { id: 'quien', kw: ['quien sos', 'sos un robot', 'sos una persona', 'sos humano', 'inteligencia artificial', 'sos real', 'bot'], answer: ctx => ({ text: `Soy el asistente automático de ${ctx.studio}. Respondo dudas frecuentes y, si hace falta, te paso con el estudio. No reemplazo el asesoramiento de un abogado.`, contact: true }) },
  { id: 'horario', kw: ['horario*', 'hora*', 'atienden', 'abren', 'cierran', 'abierto*', 'sabado*', 'domingo*', 'feriado*', 'dias de atencion'], answer: () => ({ text: 'Atendemos de lunes a viernes, de 9 a 18 h, con turno previo. Fuera de ese horario podés dejarnos tu consulta y te respondemos el siguiente día hábil.' }) },
  { id: 'ubicacion', kw: ['donde', 'direccion', 'ubicad*', 'oficina*', 'llegar', 'domicilio del estudio', 'zona'], answer: () => ({ text: 'Atendemos en nuestras oficinas, con turno previo, y también por videollamada. Al confirmar el turno te enviamos la dirección y cómo llegar.', contact: true }) },
  { id: 'virtual', kw: ['videollamada*', 'virtual*', 'online', 'a distancia', 'zoom', 'meet', 'otra provincia', 'otra ciudad', 'no puedo ir', 'interior'], answer: () => ({ text: 'Sí, podemos atenderte por videollamada. Muchos trámites se pueden hacer a distancia y, con el portal de clientes, seguís tu expediente desde donde estés.' }) },
  { id: 'turno', kw: ['turno*', 'cita*', 'reunion*', 'entrevista*', 'primera consulta', 'quiero una consulta', 'asesor*', 'atender*', 'agendar', 'consultar un caso', 'tengo un problema', 'necesito un abogado', 'necesito abogado'], answer: () => ({ text: 'Podés pedir un turno por WhatsApp o dejarnos tu consulta en el formulario de contacto. Contanos brevemente tu situación y te respondemos a la brevedad.', contact: true }) },
  { id: 'costo', kw: ['cuanto cuesta', 'cuanto sale', 'cuanto cobran', 'honorario*', 'precio*', 'costo*', 'cobran', 'pagar', 'gratis', 'gratuita', 'valor', 'tarifa*', 'presupuesto'], answer: () => ({ text: 'Los honorarios dependen de cada caso y te los informamos antes de empezar, sin sorpresas. En algunos reclamos, como los laborales o por accidentes, se puede acordar un porcentaje de lo que se cobre al final. Para un presupuesto, contanos tu caso.', contact: true }) },
  { id: 'formas-pago', kw: ['en cuotas', 'cuotas', 'transferencia', 'tarjeta', 'mercado pago', 'efectivo', 'forma de pago', 'formas de pago'], answer: () => ({ text: 'Aceptamos distintas formas de pago y, según el caso, se pueden acordar cuotas. Lo vemos con vos en la consulta.', contact: true }) },
  { id: 'areas', kw: ['que temas', 'que casos', 'especialidad*', 'areas', 'en que trabajan', 'que hacen', 'que tipo de casos', 'materias', 'servicios'], answer: ctx => ({ text: `En ${ctx.studio} trabajamos en:\n${list(ctx.areas.map(([title]) => title))}\nSi tu tema no está en la lista, consultanos igual y te orientamos.` }) },
  { id: 'equipo', kw: ['quienes son', 'equipo', 'abogados del estudio', 'socio*', 'quien atiende', 'con quien hablo'], answer: ctx => ({ text: `Nuestro equipo:\n${list(ctx.team.map(([name, role, text]) => `${name} (${role.toLowerCase()}): ${text}`))}` }) },
  { id: 'contacto', kw: ['telefono*', 'whatsapp', 'whats', 'wsp', 'mail', 'email', 'correo', 'contacto', 'contactar*', 'comunicarme', 'llamar*', 'numero de telefono'], answer: () => ({ text: 'Podés escribirnos por WhatsApp o dejarnos tu consulta en el formulario de contacto de la web.', contact: true }) },
  { id: 'humano', kw: ['hablar con una persona', 'hablar con alguien', 'persona real', 'hablar con el abogado', 'hablar con la abogada', 'hablar con mi abogado', 'hablar con mi abogada', 'quiero hablar', 'atencion humana', 'operador*'], answer: ctx => ({ text: ctx.account ? `Claro. Podés escribirle directamente a ${ctx.case?.responsible || 'tu abogado'}: el mensaje le llega a su app y te responde por acá.` : 'Claro. Escribinos por WhatsApp o dejanos tu consulta y te contesta un abogado del estudio.', contact: true }) },
  { id: 'urgencia', kw: ['urgente*', 'urgencia*', 'emergencia*', 'detenid*', 'detuv*', 'detencion*', 'arrest*', 'comisaria*', 'preso', 'policia*', 'allanamiento*', 'me llego una carta documento', 'hoy mismo', 'ya mismo'], answer: () => ({ text: 'Si es una urgencia (por ejemplo, una detención, un allanamiento o un plazo que vence), comunicate ya mismo por WhatsApp o por teléfono con el estudio. No esperes la respuesta por este chat.', contact: true, urgent: true }) },
  { id: 'despido', kw: ['despid*', 'echaron', 'me echaron', 'indemnizacion*', 'laboral*', 'trabajo en negro', 'en negro', 'sueldo*', 'aguinaldo*', 'vacaciones', 'telegrama*', 'carta documento', 'renuncia*', 'empleador*', 'patron*', 'horas extra*', 'art 245'], answer: () => ({ text: 'Trabajamos en reclamos laborales: despidos, falta de registración, diferencias salariales y acuerdos.\nSi te despidieron o tenés un problema en el trabajo:\n• Guardá recibos de sueldo, telegramas o cartas documento.\n• No firmes nada sin consultarlo.\n• Consultá cuanto antes: los reclamos laborales tienen plazos (en general, 2 años).\nCada caso es distinto, así que lo mejor es que nos cuentes el tuyo.', contact: true }) },
  { id: 'accidente-trabajo', kw: ['art', 'aseguradora de riesgo*', 'accidente de trabajo', 'accidente laboral', 'enfermedad laboral', 'enfermedad profesional', 'me lastime trabajando', 'comision medica', 'incapacidad*', 'alta medica'], answer: () => ({ text: 'Trabajamos en accidentes y enfermedades laborales frente a las ART: comisiones médicas, incapacidades y reclamos de indemnización.\nGuardá toda la documentación médica y lo que te haya dado la ART, y consultanos antes de firmar un alta o un acuerdo.', contact: true }) },
  { id: 'familia', kw: ['divorci*', 'separ*', 'alimento*', 'cuota alimentaria', 'tenencia', 'cuidado personal', 'regimen de comunicacion', 'visitas', 'hijo*', 'hija*', 'ex pareja', 'mi ex', 'union convivencial', 'violencia familiar', 'violencia de genero'], answer: () => ({ text: 'Trabajamos en familia: divorcios, cuota alimentaria, cuidado personal de los hijos, régimen de comunicación y acuerdos.\nSi hay una situación de violencia, priorizá tu seguridad: podés llamar gratis al 144 (atención a víctimas de violencia de género) o al 911 en una emergencia.', contact: true }) },
  { id: 'sucesion', kw: ['sucesion*', 'herencia*', 'heredero*', 'heredar', 'falleci*', 'murio', 'muerte', 'testamento*', 'causante'], answer: ctx => ({ text: ctx.case && /sucesi/i.test(ctx.case.title) ? 'Tu expediente es una sucesión. A grandes rasgos tiene estos pasos:\n• Inicio y publicación de edictos.\n• Declaratoria de herederos.\n• Inventario y avalúo de los bienes.\n• Inscripción de los bienes a nombre de los herederos.\nPreguntame «¿en qué está mi trámite?» y te digo en qué paso estás.' : 'Hacemos sucesiones: desde el inicio hasta la inscripción de los bienes a nombre de los herederos.\nPara empezar, en general se necesita la partida de defunción, las partidas que acreditan el vínculo (nacimiento, matrimonio) y datos de los bienes. Contanos tu caso y te decimos qué hace falta.', contact: !ctx.case }) },
  { id: 'transito', kw: ['choque*', 'chocaron', 'accidente de transito', 'accidente*', 'seguro del auto', 'me atropell*', 'daños', 'danos', 'perjuicio*', 'lesion*', 'mala praxis'], answer: () => ({ text: 'Trabajamos en daños y perjuicios: accidentes de tránsito, lesiones y reclamos a aseguradoras.\nGuardá la denuncia del siniestro, fotos, datos de testigos y comprobantes de gastos médicos. Consultanos antes de aceptar un ofrecimiento del seguro.', contact: true }) },
  { id: 'consumidor', kw: ['consumidor*', 'banco*', 'tarjeta de credito', 'empresa de', 'compre', 'compra*', 'garantia*', 'devolucion*', 'estafa*', 'cobro indebido', 'prepaga*', 'obra social', 'servicio de internet', 'telefonia', 'luz', 'gas'], answer: () => ({ text: 'Trabajamos en defensa del consumidor: reclamos a bancos, empresas de servicios, prepagas, aseguradoras y comercios.\nGuardá facturas, contratos, capturas y los números de reclamo que hayas hecho.', contact: true }) },
  { id: 'contratos', kw: ['contrato*', 'alquiler*', 'inquilino*', 'propietario*', 'desalojo*', 'firmar un', 'sociedad*', 'empresa*', 'pyme*', 'comercio*', 'boleto*', 'escritura*'], answer: () => ({ text: 'Trabajamos en contratos: redacción y revisión de contratos (alquileres, compraventas, servicios) y asesoramiento a comercios y pymes. Te recomendamos consultar antes de firmar.', contact: true }) },
  { id: 'penal', kw: ['penal', 'denuncia*', 'delito*', 'robo*', 'me robaron', 'causa penal', 'fiscal*', 'imputad*'], answer: () => ({ text: 'Derecho penal no es una de nuestras áreas principales, pero consultanos y te orientamos o te derivamos a un colega de confianza. Si hay una detención o una urgencia, comunicate ya mismo con el estudio.', contact: true }) },
  { id: 'llevar', kw: ['llevar*', 'que llevo', 'que tengo que llevar', 'que necesito para', 'que documentacion', 'que papeles', 'que documentos necesito', 'requisitos'], answer: ctx => ctx.case ? null : ({ text: 'Para la primera consulta traé tu DNI y toda la documentación relacionada con tu caso (contratos, recibos, telegramas, partidas, fotos o mensajes). Si no tenés algo, no te preocupes: lo vemos juntos.' }) },
  { id: 'portal', kw: ['portal', 'usuario*', 'contrasena*', 'clave*', 'ingresar', 'entrar', 'acceso', 'acceder', 'login', 'olvide', 'no puedo entrar', 'mi cuenta'], answer: ctx => ({ text: ctx.account ? 'Ya estás dentro de tu portal. Acá ves tus expedientes, las novedades y los documentos que te comparte el estudio. Si olvidás tu contraseña, pedile una nueva a tu abogado.' : 'En el portal de clientes seguís tu expediente con el usuario y la contraseña que te da el estudio cuando empezamos a trabajar. Si los olvidaste, pedinos una contraseña nueva.\nEn esta demo podés probar con valentina.demo / demo1234.', links: ctx.account ? [] : [{ label: 'Ir al portal de clientes', href: '#portal' }] }) },
  { id: 'resultado', kw: ['voy a ganar', 'vamos a ganar', 'posibilidad*', 'chance*', 'probabilidad*', 'cuanto voy a cobrar', 'cuanto voy a recibir', 'cuanto me va a quedar', 'cuanto me queda', 'cuanto me van a dar', 'cuanta plata', 'cuanto dinero', 'cuanto me corresponde', 'cuanto me toca', 'me conviene', 'que me recomendas', 'tengo razon', 'puedo reclamar', 'voy a perder', 'me van a pagar'], answer: ctx => ({ text: `Esa es una pregunta que tiene que responderte ${ctx.case?.responsible || 'un abogado del estudio'}, porque depende de los detalles de tu caso. Te recomiendo consultarlo directamente.`, contact: true }) }
];

// Temas del expediente del cliente (solo en el portal, con sesión iniciada).
const caseTopics = [
  { id: 'estado', kw: ['como va', 'como esta', 'en que esta', 'en que anda', 'estado', 'novedad*', 'avance*', 'que paso', 'hay algo nuevo', 'actualizacion*', 'mi tramite', 'mi expediente', 'mi causa', 'mi caso', 'mi juicio', 'situacion'] },
  { id: 'proximo', kw: ['que sigue', 'proximo*', 'siguiente paso', 'ahora que', 'que tengo que hacer', 'que debo hacer', 'que necesitan de mi', 'tengo que hacer algo', 'que falta', 'falta mucho'] },
  { id: 'documentos', kw: ['documento*', 'archivo*', 'descarg*', 'papeles', 'llevar*', 'enviar*', 'mandar*', 'copia*', 'que tengo que llevar', 'que tengo que enviar', 'que necesitan', 'que les mando', 'que llevo'] },
  { id: 'datos', kw: ['juzgado', 'numero de causa', 'numero de expediente', 'expediente numero', 'que juez', 'tribunal', 'departamento judicial', 'donde esta mi expediente'] },
  { id: 'duracion', kw: ['cuanto tarda', 'cuanto demora', 'cuanto falta', 'cuando termina', 'cuando sale', 'cuando se resuelve', 'tiempo', 'demora*', 'tarda*', 'cuanto tiempo'] },
  { id: 'ultima', kw: ['ultimo movimiento', 'ultima novedad', 'ultima actuacion', 'que significa lo ultimo', 'que significa la ultima', 'el ultimo'] },
  { id: 'abogado', kw: ['quien lleva', 'mi abogado', 'mi abogada', 'quien es mi abogado', 'profesional', 'responsable'] }
];

function caseAnswer(id, ctx) {
  const c = ctx.case, notes = ctx.notes, docs = ctx.docs, last = notes[0];
  if (id === 'estado') return { text: `Tu expediente «${c.title}» está ${String(c.status).toLowerCase()}, con un avance aproximado del ${Number(c.progress) || 0} %.${last ? `\nÚltima novedad (${ctx.date(last.at)}): ${last.title || last.body}.` : ''}${c.nextStep ? `\nPróximo paso: ${c.nextStep}` : ''}` };
  if (id === 'proximo') return c.nextStep ? { text: `Próximo paso: ${c.nextStep}` } : { text: 'Tu abogado todavía no cargó el próximo paso. Si querés, le hacés la consulta directamente.', contact: true };
  if (id === 'documentos') {
    if (!docs.length) return { text: 'Todavía no hay documentos compartidos en tu expediente.', contact: true };
    const request = docs.find(d => /necesit/i.test(d.name));
    return { text: `${request ? `Lo que el estudio necesita de vos:\n${request.body}\n\n` : ''}Documentos que podés descargar en «Documentos autorizados»:\n${list(docs.map(d => d.name))}` };
  }
  if (id === 'datos') return { text: `Datos de tu expediente:\n• Carátula: ${c.title}\n• Juzgado: ${c.court || 'sin informar'}\n• Departamento judicial: ${c.department || 'sin informar'}\n• Número de causa: ${c.fileNumber || 'sin informar'}` };
  if (id === 'duracion') return { text: `Los tiempos dependen del juzgado y de cada paso del trámite, así que no es posible darte una fecha exacta. Hoy tu expediente tiene un avance aproximado del ${Number(c.progress) || 0} %${c.nextStep ? ` y el próximo paso es: ${c.nextStep}` : '.'}\nSi necesitás una estimación, consultalo con ${c.responsible || 'tu abogado'}.`, contact: true };
  if (id === 'ultima') {
    if (!last) return { text: 'Todavía no hay novedades compartidas en tu expediente.' };
    const term = glossary.find(g => g.kw.some(k => matches(normalize(`${last.kind} ${last.title}`), k)));
    return { text: `La última novedad es del ${ctx.date(last.at)}: «${last.title || last.kind}».\n${last.body}${term ? `\n\n¿Qué es «${term.term}»? ${term.text}` : ''}` };
  }
  if (id === 'abogado') return { text: `Tu expediente lo lleva ${c.responsible || 'el estudio'}. Si querés, le podés escribir directamente desde acá.`, contact: true };
  return null;
}

export function suggestions(ctx) {
  if (ctx.case) return ['¿Cómo va mi trámite?', '¿Qué tengo que hacer ahora?', '¿Qué significa la última novedad?', '¿Qué documentos necesitan?', 'Quiero hablar con mi abogado'];
  return ['¿En qué temas trabajan?', '¿Cuánto cuesta una consulta?', '¿Cuál es el horario?', 'Me despidieron, ¿qué hago?', '¿Cómo entro al portal?'];
}

export function greeting(ctx) {
  if (ctx.case) return `¡Hola, ${firstName(ctx.account.name)}! Soy el asistente de ${ctx.studio}. Puedo contarte cómo va tu expediente, explicarte qué significa cada movimiento o pasarle tu consulta a tu abogado.`;
  if (ctx.account) return `¡Hola, ${firstName(ctx.account.name)}! Soy el asistente de ${ctx.studio}. Todavía no tenés expedientes habilitados; si tenés una duda, te paso con el estudio.`;
  return `¡Hola! Soy el asistente de ${ctx.studio}. Puedo responderte dudas sobre el estudio, los temas en los que trabajamos y cómo hacer una consulta.`;
}

// Devuelve { text, contact, urgent, links, suggest, unknown }.
export function answer(rawQuestion, ctx) {
  const q = normalize(rawQuestion);
  if (!q) return { text: 'Escribime tu pregunta y te respondo.' };

  // 1. ¿Qué significa un término judicial?
  const term = glossary.map(g => ({ g, s: score(q, g.kw) })).filter(x => x.s).sort((a, b) => b.s - a.s)[0];
  if (term && (asksMeaning(q) || q.split(' ').length <= 3)) {
    const seen = ctx.case && ctx.notes.find(n => term.g.kw.some(k => matches(normalize(`${n.kind} ${n.title}`), k)));
    return { text: `${term.g.term}: ${term.g.text}${seen ? `\n\nEn tu expediente aparece el ${ctx.date(seen.at)}: «${seen.title}».` : ''}` };
  }

  // 2. Preguntas sobre el propio expediente (portal con sesión).
  // En un empate, «estado» cede ante un tema más específico.
  const bestCase = caseTopics.map(t => ({ t, s: score(q, t.kw) })).filter(x => x.s).sort((a, b) => (b.s - a.s) || ((a.t.id === 'estado') - (b.t.id === 'estado')))[0];
  // Saludos y agradecimientos pesan menos: «Hola, ¿cuál es el horario?» responde el horario.
  const bestTopic = topics.map(t => ({ t, s: score(q, t.kw) - (['saludo', 'gracias', 'chau'].includes(t.id) ? 0.5 : 0) })).filter(x => x.s > 0).sort((a, b) => b.s - a.s)[0];
  // Ante un empate ganan las preguntas que debe contestar el abogado.
  const priority = bestTopic && ['resultado', 'urgencia', 'humano'].includes(bestTopic.t.id);
  if (bestCase && (!bestTopic || (priority ? bestCase.s > bestTopic.s : bestCase.s >= bestTopic.s))) {
    if (ctx.case) return caseAnswer(bestCase.t.id, ctx);
    if (!bestTopic || bestCase.s > bestTopic.s) return { text: 'Para ver el estado de tu expediente, sus novedades y documentos, ingresá al portal de clientes con el usuario que te dio el estudio.', links: [{ label: 'Ir al portal de clientes', href: '#portal' }], contact: true };
  }

  // 3. Temas generales.
  if (bestTopic) {
    const reply = bestTopic.t.answer(ctx);
    if (reply) return reply;
    if (ctx.case) return caseAnswer('documentos', ctx);
  }

  // 4. Un término judicial mencionado dentro de una pregunta más larga.
  if (term) return { text: `${term.g.term}: ${term.g.text}` };

  // 5. Sin respuesta: derivar al abogado.
  return { text: ctx.account ? `No tengo una respuesta para eso, pero se la puedo pasar a ${ctx.case?.responsible || 'tu abogado'}: le llega a su app y te responde por acá.` : 'No tengo una respuesta preparada para eso. Lo mejor es que se lo preguntes directamente al estudio: te responde un abogado.', contact: true, unknown: true };
}

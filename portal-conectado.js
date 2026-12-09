// Conexión del «Portal de clientes» de la web del estudio con la app oficial de Mi Estudio Digital.
// Lo que el abogado carga en la app y marca como visible para el cliente se lee de acá.
// Se reutiliza tal cual en la web de cada estudio: la app solo le responde a las webs cargadas en «Estudios».
// La dirección de la app sale de <meta name="mi-estudio-digital-app"> en index.html.
export const APP_URL = (document.querySelector('meta[name="mi-estudio-digital-app"]')?.content || 'https://gestion.gspconsultoraintegral.com.ar').replace(/\/$/, '');
const API = APP_URL + '/api';
const TOKEN_KEY = 'mi-estudio-digital:portal';

let token = '';
try { token = localStorage.getItem(TOKEN_KEY) || ''; } catch {}
const keep = value => { token = value || ''; try { value ? localStorage.setItem(TOKEN_KEY, value) : localStorage.removeItem(TOKEN_KEY); } catch {} };

export const hasSession = () => Boolean(token);

async function call(method, path, body) {
  let res;
  try {
    res = await fetch(API + path, {
      method,
      headers: { ...(token ? { authorization: 'Bearer ' + token } : {}), ...(method !== 'GET' ? { 'x-med': '1' } : {}), ...(body ? { 'content-type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error('No pudimos conectarnos. Revisá tu conexión a internet y probá de nuevo.');
  }
  if (res.status === 401 && path !== '/portal/login') keep('');
  const data = (res.headers.get('content-type') || '').includes('json') ? await res.json().catch(() => ({})) : {};
  if (!res.ok) { const err = new Error(data.error || 'No pudimos completar el pedido. Probá de nuevo en un rato.'); err.status = res.status; throw err; }
  return data;
}

export async function login(username, password) {
  const data = await call('POST', '/portal/login', { username, password });
  keep(data.token);
  return data.user;
}
export async function me() { return (await call('GET', '/portal/me')).user; }
export async function logout() { try { await call('POST', '/portal/logout'); } catch {} keep(''); }
export async function changePassword(current, next) { keep((await call('POST', '/portal/password', { current, next })).token); }

// Expedientes del cliente, con los nombres de campo que usa la web.
const shape = (k, acts = [], docs = [], msgs = []) => ({
  id: k.id, title: k.title, status: k.status, area: k.area || '', court: k.court || '', fileNumber: k.file_number || '',
  department: k.department || '', responsible: k.responsible || '', progress: Number(k.progress) || 0, nextStep: k.next_step || '',
  updatedAt: k.last_update || acts[0]?.at || String(k.updated_at || '').slice(0, 10),
  notes: acts.map(a => ({ id: a.id, at: a.at, kind: a.kind, title: a.title, body: a.body, shared: true })),
  docs: docs.map(d => ({ id: d.id, at: d.at, name: d.name, fileName: d.file_name, mime: d.mime, size: d.size, shared: true })),
  // Mensajes con el abogado. at: fecha y hora en UTC («AAAA-MM-DD HH:MM:SS»).
  messages: msgs.map(m => ({ id: m.id, fromClient: m.sender === 'client', author: m.author_name, text: m.body, at: m.created_at, read: Boolean(m.read_at) })),
  unread: Number(k.unread) || 0
});
export async function cases() { return (await call('GET', '/portal/cases')).cases.map(k => shape(k)); }
export async function caseDetail(id) {
  const data = await call('GET', '/portal/cases/' + encodeURIComponent(id));
  return shape(data.case, data.actuaciones, data.documents, data.messages);
}

// El cliente le escribe a su abogado. Le llega en la app, en el expediente.
export async function sendMessage(caseId, text) {
  await call('POST', '/portal/cases/' + encodeURIComponent(caseId) + '/messages', { body: text });
}

// Abre o descarga un documento compartido. La ventana se abre antes de esperar la descarga,
// porque los celulares bloquean las ventanas que se abren después.
export async function openDocument(doc, download = false) {
  const viewable = !download && ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/plain'].includes(doc.mime);
  const win = viewable ? window.open('', '_blank') : null;
  try {
    const res = await fetch(API + '/portal/documents/' + encodeURIComponent(doc.id) + '/file', { headers: { authorization: 'Bearer ' + token } });
    if (!res.ok) throw new Error();
    const blob = await res.blob();
    const url = URL.createObjectURL(blob.type ? blob : new Blob([blob], { type: doc.mime }));
    if (win) win.location.href = url;
    else {
      const a = Object.assign(document.createElement('a'), { href: url, download: doc.fileName || doc.name });
      document.body.appendChild(a); a.click(); a.remove();
    }
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  } catch {
    win?.close();
    throw new Error('No pudimos abrir el documento. Probá de nuevo en un rato.');
  }
}

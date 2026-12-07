// Archivos exclusivos de la demostración local. No es un almacenamiento seguro para expedientes reales.
const DATABASE = 'mi-estudio-digital:archivos-de-prueba:v1';
const TABLE = 'attachments';

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) {
      reject(new Error('Este navegador no permite almacenamiento de archivos.'));
      return;
    }
    let request;
    try { request = indexedDB.open(DATABASE, 1); }
    catch (error) { reject(error); return; }
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(TABLE)) {
        request.result.createObjectStore(TABLE, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('No se pudo abrir el almacenamiento.'));
  });
}

function transaction(db, operation) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(TABLE, 'readwrite');
    const store = tx.objectStore(TABLE);
    try { operation(store); }
    catch (error) { tx.abort(); reject(error); return; }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('Error al guardar el archivo.'));
    tx.onabort = () => reject(tx.error || new Error('Se interrumpió la carga del archivo.'));
  });
}

export async function storeAttachments(records) {
  const db = await openDatabase();
  try {
    await transaction(db, store => {
      for (const record of records) store.put(record);
    });
  } finally { db.close(); }
}

export async function getAttachment(id) {
  const db = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction(TABLE, 'readonly').objectStore(TABLE).get(id);
      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(request.error || new Error('No se pudo leer el archivo.'));
    });
  } finally { db.close(); }
}

export async function removeAttachment(id) {
  const db = await openDatabase();
  try { await transaction(db, store => store.delete(id)); }
  finally { db.close(); }
}

export async function clearAttachments() {
  const db = await openDatabase();
  try { await transaction(db, store => store.clear()); }
  finally { db.close(); }
}

export function acceptedFile(file) {
  return /\.(pdf|doc|docx|jpg|jpeg|png|webp)$/i.test(file.name);
}

const previewTypes = {pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'};
function previewType(doc) {
  const extension=/\.([a-z0-9]+)$/i.exec(doc.name)?.[1].toLowerCase();
  return Object.hasOwn(previewTypes,extension) ? previewTypes[extension] : '';
}
export function canPreview(doc) {
  return Boolean(previewType(doc));
}

export function fileSize(bytes) {
  if (!Number.isFinite(bytes)) return '';
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB';
}

export async function deliverAttachment(doc, preview = false) {
  // La autorización de este prototipo es solo visual y no reemplaza controles de servidor.
  const type=preview ? previewType(doc) : '';
  const windowForPreview = type ? window.open('', '_blank') : null;
  if(windowForPreview)windowForPreview.opener=null;
  try {
    const saved = await getAttachment(doc.id);
    if (!saved?.blob) throw new Error('El archivo ya no está disponible en este navegador.');
    const blob=windowForPreview ? saved.blob.slice(0,saved.blob.size,type) : saved.blob;
    const url=URL.createObjectURL(blob);
    if(windowForPreview){
      windowForPreview.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 120000);
      return;
    }
    const link = document.createElement('a');
    link.href = url;
    link.download = saved.name || doc.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  } catch (error) {
    if (windowForPreview) windowForPreview.close();
    throw error;
  }
}

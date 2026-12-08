// Animaciones de la demo (v27). Se ejecuta después de cada render() de app.js.
// Solo anima cuando cambia de pantalla: si la misma pantalla se vuelve a dibujar
// (por ejemplo, al guardar algo), no repite las animaciones.
// Respeta la opción del sistema «reducir movimiento».

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const siteRoutes = ['inicio', 'areas', 'enfoque', 'equipo', 'consulta'];
const internalRoutes = ['panel', 'expedientes', 'clientes', 'agenda', 'documentos'];

// Bloques de la web del estudio que aparecen al bajar con el scroll.
const revealGroups = [
  '.sample-intro',
  '.sample-practice > article',
  '.studio-steps > li',
  '.studio-team > article',
  '.studio-portal-band .sample-container > *',
  '.studio-contact > *',
  '.studio-foot'
];
// Tarjetas de la app y del portal que entran escalonadas.
const staggerItems = '.metric, .surface, .case-summary, .hint, .tip-banner';

let lastKey = null;
let observer = null;

function screenKey(page, id, signedIn) {
  if (siteRoutes.includes(page)) return 'site';
  if (internalRoutes.includes(page)) return signedIn ? 'app:' + page + '/' + (id || '') : 'app-login';
  return page;
}

function countUp(el) {
  const target = Number(el.textContent.trim());
  if (!Number.isFinite(target) || target <= 0 || target > 999) return;
  const start = performance.now();
  const duration = 700;
  el.textContent = '0';
  const step = now => {
    if (!el.isConnected) return;
    const t = Math.min(1, (now - start) / duration);
    el.textContent = String(Math.round(target * (1 - Math.pow(1 - t, 3))));
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function reveal(app) {
  observer?.disconnect();
  observer = null;
  const items = [...app.querySelectorAll(revealGroups.join(','))];
  if (!items.length || !('IntersectionObserver' in window)) return;
  for (const el of items) {
    const siblings = [...el.parentElement.children].filter(child => items.includes(child));
    el.style.setProperty('--reveal-delay', Math.min(siblings.indexOf(el), 5) * 90 + 'ms');
    el.classList.add('reveal');
  }
  observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('in');
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  items.forEach(el => observer.observe(el));
}

export function afterRender({ page, id, signedIn }) {
  const key = screenKey(page, id, signedIn);
  const previous = lastKey;
  lastKey = key;
  if (key === previous || reduceMotion.matches) return;
  const app = document.getElementById('app');
  const root = app.firstElementChild;
  if (!root) return;

  // Dentro de la app del abogado solo se anima el contenido, no el menú lateral.
  const bothInternal = previous?.startsWith('app:') && key.startsWith('app:');
  const area = bothInternal ? root.querySelector('.workspace-body') || root : root;
  area.classList.add('enter');

  [...area.querySelectorAll(staggerItems)].slice(0, 12).forEach((el, i) => {
    el.style.setProperty('--enter-delay', 80 + i * 55 + 'ms');
    el.classList.add('enter-item');
  });
  area.querySelectorAll('.metric strong').forEach(countUp);
  reveal(app);
}

// Si se imprime la página, que se vea todo.
window.addEventListener('beforeprint', () => document.querySelectorAll('.reveal').forEach(el => el.classList.add('in')));

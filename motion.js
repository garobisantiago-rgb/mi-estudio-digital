// Animaciones de la demo (v28). Se ejecuta después de cada render() de app.js.
// Criterio (skills impeccable, taste-skill y emil-design-eng):
// - una entrada al llegar a una pantalla, nunca al volver a dibujar la misma;
// - nada aparece por hacer scroll, salvo el único momento de la web («Cómo trabajamos»);
// - en la app, que se usa muchas veces por día, movimientos cortos y los números cuentan una sola vez;
// - con «reducir movimiento» solo quedan fundidos breves.

const siteRoutes = ['inicio', 'areas', 'enfoque', 'equipo', 'consulta'];
const internalRoutes = ['panel', 'expedientes', 'clientes', 'agenda', 'documentos'];
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const staggerItems = '.metric, .surface, .case-summary, .hint, .tip-banner';
const countedKey = 'mi-estudio-digital:numeros-contados';

let lastKey = null;
let stepsObserver = null;

function screenKey(page, id, signedIn) {
  if (siteRoutes.includes(page)) return 'site';
  if (internalRoutes.includes(page)) return signedIn ? 'app:' + page + '/' + (id || '') : 'app-login';
  return page;
}

// Los números del resumen cuentan desde cero solo la primera vez de la sesión.
function countUpOnce(area) {
  const numbers = [...area.querySelectorAll('.metric strong')];
  if (!numbers.length) return;
  try { if (sessionStorage.getItem(countedKey)) return; sessionStorage.setItem(countedKey, '1'); } catch { return; }
  const start = performance.now();
  const duration = 650;
  const targets = numbers.map(el => Number(el.textContent.trim()));
  const step = now => {
    const t = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - t, 4);
    numbers.forEach((el, i) => {
      if (el.isConnected && Number.isFinite(targets[i])) el.textContent = String(Math.round(targets[i] * eased));
    });
    if (t < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

// El momento de la web: los tres pasos de «Cómo trabajamos» se encadenan una vez, al llegar a la sección.
function watchSteps(app) {
  stepsObserver?.disconnect();
  stepsObserver = null;
  const steps = app.querySelector('.studio-steps');
  if (!steps) return;
  if (!('IntersectionObserver' in window)) { steps.classList.add('is-drawn'); return; }
  steps.classList.add('will-draw');
  stepsObserver = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    steps.classList.add('is-drawn');
    document.documentElement.dataset.stepsDrawn = '1';
    stepsObserver.disconnect();
  }, { threshold: 0.45 });
  stepsObserver.observe(steps);
}

export function afterRender({ page, id, signedIn }) {
  const key = screenKey(page, id, signedIn);
  const previous = lastKey;
  lastKey = key;
  const app = document.getElementById('app');
  const root = app.firstElementChild;
  if (!root) return;

  if (key !== previous) {
    // En la app, al cambiar de sección se mueve el contenido y no el menú lateral.
    const bothInternal = previous?.startsWith('app:') && key.startsWith('app:');
    const area = bothInternal ? root.querySelector('.workspace-body') || root : root;
    area.classList.add('enter');
    [...area.querySelectorAll(staggerItems)].slice(0, 8).forEach((el, i) => {
      el.style.setProperty('--enter-delay', [0, 40, 75, 105, 130, 150, 165, 180][i] + 'ms');
      el.classList.add('enter-item');
    });
    if (!reduceMotion.matches) countUpOnce(area);
  }
  // La sección se vuelve a dibujar con cada render: si el momento ya ocurrió, queda completo.
  if (key === 'site') {
    if (key === previous && document.documentElement.dataset.stepsDrawn) app.querySelector('.studio-steps')?.classList.add('is-drawn');
    else watchSteps(app);
  }
}

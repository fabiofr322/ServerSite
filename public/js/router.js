// Hash router: #/rota/param?chave=valor
import { scrollToTop } from './motion.js';

const routes = new Map();

export function route(name, handler) {
  routes.set(name, handler);
}

export function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, query = ''] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  const [name = '', ...rest] = parts;
  return { name, params: rest.map(decodeURIComponent), query: new URLSearchParams(query) };
}

export function start(root, onChange) {
  let last = null;
  const render = async () => {
    const { name, params, query } = parseHash();
    const key = `${name}/${params.join('/')}`;
    const handler = routes.get(name) || routes.get('404');
    onChange?.(name);
    document.title = 'FR32SURVIVAL';
    if (key !== last) scrollToTop();
    last = key;
    root.classList.remove('page-enter');
    void root.offsetWidth; // restart the entrance animation
    root.classList.add('page-enter');
    try {
      await handler(root, params, query);
    } catch (error) {
      console.error(error);
      root.textContent = 'Algo deu errado ao carregar esta página. Tente novamente.';
    }
    root.focus({ preventScroll: true });
  };
  window.addEventListener('hashchange', render);
  render();
}

import { useEffect, useState } from 'preact/hooks';

export type Route = { page: 'library' | 'reader' | 'settings' | 'dictionary' | 'drive' | 'backup'; documentId?: string };
export function parseRoute(path: string): Route {
  const parts = path.split('/').filter(Boolean);
  if (parts[0] === 'read' && parts[1]) return { page: 'reader', documentId: decodeURIComponent(parts[1]) };
  if (parts[0] === 'settings' || parts[0] === 'dictionary' || parts[0] === 'drive' || parts[0] === 'backup') return { page: parts[0] };
  return { page: 'library' };
}
export function navigate(path: string, replace = false) {
  if (replace) history.replaceState(null, '', path);
  else history.pushState(null, '', path);
  window.dispatchEvent(new PopStateEvent('popstate'));
}
export function useRoute(): Route {
  const [route, setRoute] = useState(() => parseRoute(location.pathname));
  useEffect(() => {
    const update = () => setRoute(parseRoute(location.pathname));
    window.addEventListener('popstate', update);
    return () => window.removeEventListener('popstate', update);
  }, []);
  return route;
}

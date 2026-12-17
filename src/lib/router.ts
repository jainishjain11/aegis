import { useEffect, useState } from 'react';

export const ROUTES = ['/', '/tracker', '/weather', '/analytics', '/copilot'] as const;
export type Route = (typeof ROUTES)[number];

const read = (): Route => {
  const path = window.location.hash.replace(/^#/, '') || '/';
  return (ROUTES as readonly string[]).includes(path) ? (path as Route) : '/';
};

export const navigate = (route: Route) => { window.location.hash = route; };

export function useRoute(): Route {
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return route;
}

type AppRoute = '/' | '/start' | '/settings';

export function appHref(route: AppRoute): string {
  return import.meta.env.DEV ? route : `${import.meta.env.BASE_URL}#${route}`;
}

export function currentAppRoute(): string {
  return location.hash.startsWith('#/') ? location.hash.slice(1) : location.pathname;
}

export function navigateApp(route: AppRoute): void {
  history.pushState(null, '', appHref(route));
  window.dispatchEvent(new PopStateEvent('popstate'));
}

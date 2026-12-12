export function crashReportingMode(): 'disabled' | 'mock' | 'production' {
  // Tests always use a local sink, even if their network mock is missing.
  if (sessionStorage.getItem('trvis-crashlytics-test-mode') === 'mock') return 'mock';
  if (import.meta.env.DEV) return 'disabled';
  // Only the configured production deployment may report to Google. Local builds
  // and public PR previews stay disabled even when built with NODE_ENV=production.
  const production = new URL(import.meta.env.VITE_CRASHLYTICS_PRODUCTION_URL ?? 'https://tetsuotter.github.io/TRViS/');
  const base = new URL(import.meta.env.BASE_URL, location.href);
  return base.origin === production.origin && base.pathname === production.pathname ? 'production' : 'disabled';
}

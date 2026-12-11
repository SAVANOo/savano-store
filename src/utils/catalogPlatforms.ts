import type { CatalogAppEntry } from '../types/catalog';

export function isAndroidCatalogApp(data: unknown): data is CatalogAppEntry {
  if (!data || typeof data !== 'object') return false;
  const app = data as Partial<CatalogAppEntry>;
  return (
    typeof app.packageId === 'string' &&
    typeof app.name === 'string' &&
    typeof app.tagline === 'string' &&
    typeof app.iconUrl === 'string' &&
    typeof app.versionName === 'string' &&
    typeof app.versionCode === 'number' &&
    Number.isInteger(app.versionCode) &&
    typeof app.abi === 'string' &&
    typeof app.apkUrl === 'string' &&
    typeof app.sizeBytes === 'number' &&
    Number.isFinite(app.sizeBytes) &&
    app.sizeBytes > 0 &&
    typeof app.sha256 === 'string' &&
    /^[a-fA-F0-9]{64}$/.test(app.sha256) &&
    typeof app.releasedAt === 'string' &&
    Array.isArray(app.changelog)
  );
}

export function filterAndroidCatalogApps(apps: unknown[]): CatalogAppEntry[] {
  return apps.filter(isAndroidCatalogApp);
}

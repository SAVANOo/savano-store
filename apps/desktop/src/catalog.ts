import type { CatalogAppEntry, PlatformArtifact } from './types';

export function getTargetArtifact(
  entry: CatalogAppEntry,
  os: string,
): PlatformArtifact | null {
  if (os === 'windows') return entry.platforms?.windows ?? null;
  if (os === 'linux') return entry.platforms?.linux ?? null;
  return null;
}

export function filterDesktopCatalogApps(
  entries: CatalogAppEntry[],
  os: string,
): CatalogAppEntry[] {
  return entries.filter((entry) => getTargetArtifact(entry, os) !== null);
}

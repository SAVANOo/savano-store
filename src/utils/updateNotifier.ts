import type { StoreCatalog } from '../types/catalog';

/** Pacote da própria Savano Store — comparado com a versão em execução. */
export const STORE_PACKAGE_ID = 'com.savanostore.app';

/** Snapshot persistido das versões instaladas: `{ packageId: versionCode | null }`. */
export type InstalledSnapshot = Record<string, number | null>;

export interface PendingUpdate {
  packageId: string;
  name: string;
  versionName: string;
  versionCode: number;
  currentVersionCode: number | null;
}

export interface UpdateNotificationContent {
  title: string;
  body: string;
}

type CatalogLike = Pick<StoreCatalog, 'apps'> | null | undefined;

/**
 * Calcula quais apps instalados possuem atualização pendente no catálogo.
 *
 * - Apps ausentes do snapshot (não instalados) são ignorados.
 * - A própria Savano Store usa `storeVersionCode` como versão de referência.
 * - Resultado determinístico (ordenado por nome) para permitir assinatura estável.
 */
export function findPendingUpdates(
  catalog: CatalogLike,
  snapshot: InstalledSnapshot | null | undefined,
  storeVersionCode: number | null | undefined
): PendingUpdate[] {
  const apps = catalog?.apps ?? [];
  const installed = snapshot ?? {};
  const pending: PendingUpdate[] = [];

  for (const app of apps) {
    if (!app?.packageId || !Number.isInteger(app.versionCode)) continue;

    const current =
      app.packageId === STORE_PACKAGE_ID
        ? typeof storeVersionCode === 'number' && storeVersionCode > 0
          ? storeVersionCode
          : null
        : installed[app.packageId];

    if (typeof current !== 'number' || !Number.isFinite(current)) continue;
    if (app.versionCode <= current) continue;

    pending.push({
      packageId: app.packageId,
      name: app.name,
      versionName: app.versionName,
      versionCode: app.versionCode,
      currentVersionCode: current,
    });
  }

  return pending.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

/**
 * Assinatura estável do conjunto de atualizações pendentes. Usada para evitar
 * notificar duas vezes o mesmo conjunto `packageId@versionCode`.
 */
export function buildUpdateSignature(updates: PendingUpdate[]): string {
  if (!Array.isArray(updates) || updates.length === 0) return '';
  return updates
    .map((update) => `${update.packageId}@${update.versionCode}`)
    .sort()
    .join('|');
}

/** Monta título/corpo da notificação local em pt-BR. */
export function buildUpdateNotification(updates: PendingUpdate[]): UpdateNotificationContent | null {
  if (!Array.isArray(updates) || updates.length === 0) return null;

  const title =
    updates.length === 1
      ? '1 atualização disponível na Savano Store'
      : `${updates.length} atualizações disponíveis na Savano Store`;

  const highlighted = updates
    .slice(0, 3)
    .map((update) => `${update.name} v${update.versionName}`)
    .join(' • ');

  const remaining = updates.length - 3;
  const body = remaining > 0 ? `${highlighted} e mais ${remaining}.` : `${highlighted}.`;

  return { title, body };
}

/** Converte o mapa nativo de apps instalados em snapshot persistível. */
export function toInstalledSnapshot(
  installedMap: Record<string, { installed: boolean; versionCode: number | null }> | null | undefined
): InstalledSnapshot {
  const snapshot: InstalledSnapshot = {};
  if (!installedMap) return snapshot;

  for (const [packageId, info] of Object.entries(installedMap)) {
    if (!info?.installed || typeof info.versionCode !== 'number') continue;
    snapshot[packageId] = info.versionCode;
  }
  return snapshot;
}

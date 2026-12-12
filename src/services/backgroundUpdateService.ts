import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import * as BackgroundTask from 'expo-background-task';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { fetchRemoteCatalog, getSavedCatalogUrl } from './catalogService';
import {
  buildUpdateNotification,
  buildUpdateSignature,
  findPendingUpdates,
  type InstalledSnapshot,
  type PendingUpdate,
} from '../utils/updateNotifier';

/**
 * Verificação periódica de atualizações em background (WorkManager no Android)
 * + notificação local quando existir atualização pendente.
 *
 * Regras de segurança:
 * - usa apenas o catálogo HTTPS já validado por `catalogService`;
 * - nunca baixa/instala APKs em background (apenas notifica);
 * - falhas silenciosas (nenhum erro vaza para o usuário).
 */

export const BACKGROUND_UPDATE_TASK = 'savano-store-update-check';
export const UPDATE_NOTIFICATION_CHANNEL = 'savano-updates';
export const BACKGROUND_UPDATE_INTERVAL_MINUTES = 12 * 60;

const STORAGE_KEYS = {
  ENABLED: '@savano_store/background_updates_enabled',
  SNAPSHOT: '@savano_store/installed_snapshot',
  LAST_NOTIFIED: '@savano_store/update_notification_signature',
} as const;

export type BackgroundUpdatesPermission = 'granted' | 'denied' | 'undetermined' | 'unavailable';

export interface BackgroundUpdatesStatus {
  registered: boolean;
  enabled: boolean;
  permission: BackgroundUpdatesPermission;
  intervalMinutes: number;
}

export interface UpdateCheckResult {
  pending: PendingUpdate[];
  notified: boolean;
  signature: string;
}

const isSupported = Platform.OS === 'android' || Platform.OS === 'ios';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
  }),
});

function getStoreVersionCode(): number | null {
  const versionCode = Constants.expoConfig?.android?.versionCode;
  return typeof versionCode === 'number' && versionCode > 0 ? versionCode : null;
}

export async function saveInstalledSnapshot(
  snapshot: InstalledSnapshot
): Promise<void> {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.SNAPSHOT, JSON.stringify(snapshot));
  } catch {
    // Snapshot é apenas otimização para o check em background
  }
}

async function loadInstalledSnapshot(): Promise<InstalledSnapshot> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEYS.SNAPSHOT);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as InstalledSnapshot;
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

async function isNotificationsAllowed(): Promise<boolean> {
  const { status } = await Notifications.getPermissionsAsync();
  return status === 'granted';
}

async function ensureNotificationChannel(): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(UPDATE_NOTIFICATION_CHANNEL, {
    name: 'Atualizações disponíveis',
    description: 'Avisa quando um app instalado tiver nova versão na Savano Store.',
    importance: AndroidImportance.DEFAULT,
    lightColor: '#22C55E',
  });
}

/**
 * Executa a checagem (também usada manualmente na aba de Ajustes).
 * Notifica apenas se o conjunto de atualizações mudou desde o último aviso.
 */
export async function runUpdateCheck(options: { notify?: boolean } = {}): Promise<UpdateCheckResult> {
  const notify = options.notify !== false;

  const url = await getSavedCatalogUrl();
  const { catalog } = await fetchRemoteCatalog(url);
  const snapshot = await loadInstalledSnapshot();

  const pending = findPendingUpdates(catalog, snapshot, getStoreVersionCode());
  const signature = buildUpdateSignature(pending);

  if (pending.length === 0) {
    await AsyncStorage.removeItem(STORAGE_KEYS.LAST_NOTIFIED);
    return { pending, notified: false, signature };
  }

  const lastNotified = await AsyncStorage.getItem(STORAGE_KEYS.LAST_NOTIFIED);
  if (lastNotified === signature) {
    return { pending, notified: false, signature };
  }

  if (!notify || !(await isNotificationsAllowed())) {
    return { pending, notified: false, signature };
  }

  const content = buildUpdateNotification(pending);
  if (!content) {
    return { pending, notified: false, signature };
  }

  await ensureNotificationChannel();
  await Notifications.scheduleNotificationAsync({
    content: {
      title: content.title,
      body: content.body,
      data: { source: 'background-update-check' },
    },
    trigger: null,
  });
  await AsyncStorage.setItem(STORAGE_KEYS.LAST_NOTIFIED, signature);

  return { pending, notified: true, signature };
}

if (isSupported && !TaskManager.isTaskDefined(BACKGROUND_UPDATE_TASK)) {
  TaskManager.defineTask(BACKGROUND_UPDATE_TASK, async () => {
    try {
      await runUpdateCheck({ notify: true });
      return BackgroundTask.BackgroundTaskResult.Success;
    } catch {
      return BackgroundTask.BackgroundTaskResult.Failed;
    }
  });
}

export async function getBackgroundUpdatesPermission(): Promise<BackgroundUpdatesPermission> {
  if (!isSupported) return 'unavailable';
  try {
    const { status } = await Notifications.getPermissionsAsync();
    if (status === 'granted') return 'granted';
    if (status === 'denied') return 'denied';
    return 'undetermined';
  } catch {
    return 'unavailable';
  }
}

export async function requestBackgroundUpdatesPermission(): Promise<BackgroundUpdatesPermission> {
  if (!isSupported) return 'unavailable';
  try {
    await ensureNotificationChannel();
    if (await isNotificationsAllowed()) return 'granted';
    const { status } = await Notifications.requestPermissionsAsync();
    return status === 'granted' ? 'granted' : status === 'denied' ? 'denied' : 'undetermined';
  } catch {
    return 'unavailable';
  }
}

export async function isBackgroundUpdatesEnabled(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(STORAGE_KEYS.ENABLED)) === 'true';
  } catch {
    return false;
  }
}

async function isTaskRegistered(): Promise<boolean> {
  if (!isSupported) return false;
  try {
    return await TaskManager.isTaskRegisteredAsync(BACKGROUND_UPDATE_TASK);
  } catch {
    return false;
  }
}

export async function getBackgroundUpdatesStatus(): Promise<BackgroundUpdatesStatus> {
  const [registered, enabled, permission] = await Promise.all([
    isTaskRegistered(),
    isBackgroundUpdatesEnabled(),
    getBackgroundUpdatesPermission(),
  ]);
  return {
    registered,
    enabled,
    permission,
    intervalMinutes: BACKGROUND_UPDATE_INTERVAL_MINUTES,
  };
}

/**
 * Ativa (com permissão) a verificação periódica. Retorna o status final para a UI.
 */
export async function enableBackgroundUpdates(): Promise<BackgroundUpdatesStatus> {
  if (!isSupported) return getBackgroundUpdatesStatus();

  const permission = await requestBackgroundUpdatesPermission();
  if (permission !== 'granted') {
    await AsyncStorage.setItem(STORAGE_KEYS.ENABLED, 'false');
    return getBackgroundUpdatesStatus();
  }

  await BackgroundTask.registerTaskAsync(BACKGROUND_UPDATE_TASK, {
    minimumInterval: BACKGROUND_UPDATE_INTERVAL_MINUTES,
  });
  await AsyncStorage.setItem(STORAGE_KEYS.ENABLED, 'true');
  return getBackgroundUpdatesStatus();
}

export async function disableBackgroundUpdates(): Promise<BackgroundUpdatesStatus> {
  if (isSupported && (await isTaskRegistered())) {
    await BackgroundTask.unregisterTaskAsync(BACKGROUND_UPDATE_TASK);
  }
  await AsyncStorage.setItem(STORAGE_KEYS.ENABLED, 'false');
  return getBackgroundUpdatesStatus();
}

/**
 * Re-registra a tarefa após boot/atualização do app se o usuário já a habilitou.
 */
export async function ensureBackgroundUpdatesRegistered(): Promise<void> {
  try {
    if (!isSupported) return;
    if (!(await isBackgroundUpdatesEnabled())) return;
    if (await isTaskRegistered()) return;
    if (!(await isNotificationsAllowed())) return;
    await BackgroundTask.registerTaskAsync(BACKGROUND_UPDATE_TASK, {
      minimumInterval: BACKGROUND_UPDATE_INTERVAL_MINUTES,
    });
  } catch {
    // Silencioso: a UI permite reativar manualmente
  }
}

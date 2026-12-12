import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { openInstallPermissionSettings } from '../../../modules/savano-installer';
import {
  disableBackgroundUpdates,
  enableBackgroundUpdates,
  getBackgroundUpdatesStatus,
  type BackgroundUpdatesStatus,
} from '../../services/backgroundUpdateService';
import { AppCard } from '../../components/AppCard';
import { useStore } from '../../context/StoreContext';
import { colors, radii, spacing, tabularNums } from '../../theme/tokens';
import { computeAppStatus, formatBytes } from '../../utils/format';

export default function UpdatesAndConfigScreen() {
  const router = useRouter();
  const {
    catalog,
    catalogUrl,
    installedMap,
    downloads,
    canInstallPackages,
    cacheStats,
    deviceCapabilities,
    installHistory,
    nativeAvailable,
    triggerAppAction,
    updateCatalogUrl,
    resetUrlToDefault,
    handleClearApkCache,
  } = useStore();

  const [draftUrl, setDraftUrl] = useState<string | null>(null);
  const [savingUrl, setSavingUrl] = useState(false);
  const [adminTaps, setAdminTaps] = useState(0);
  const [adminUnlocked, setAdminUnlocked] = useState(__DEV__);
  const [bgStatus, setBgStatus] = useState<BackgroundUpdatesStatus | null>(null);
  const [bgBusy, setBgBusy] = useState(false);
  const urlInput = draftUrl ?? catalogUrl;

  useEffect(() => {
    let active = true;
    void getBackgroundUpdatesStatus().then((status) => {
      if (active) setBgStatus(status);
    });
    return () => {
      active = false;
    };
  }, []);

  const onToggleBackgroundUpdates = useCallback(async () => {
    if (bgBusy) return;
    setBgBusy(true);
    try {
      const isOn = bgStatus?.registered === true;
      const next = isOn ? await disableBackgroundUpdates() : await enableBackgroundUpdates();
      setBgStatus(next);

      if (!isOn && next.permission !== 'granted') {
        Alert.alert(
          'Notificações bloqueadas',
          'Autorize as notificações da Savano Store nas configurações do Android para receber o aviso de novas versões.',
          [
            { text: 'Agora não', style: 'cancel' },
            { text: 'Abrir Configurações', onPress: () => openInstallPermissionSettings() },
          ]
        );
      }
    } finally {
      setBgBusy(false);
    }
  }, [bgBusy, bgStatus]);

  const pendingUpdates = useMemo(() => {
    const apps = catalog?.apps ?? [];
    return apps.filter(
      (app) => computeAppStatus(app, installedMap[app.packageId]) === 'update_available'
    );
  }, [catalog, installedMap]);

  const onSaveUrl = async () => {
    setSavingUrl(true);
    try {
      await updateCatalogUrl(urlInput);
      setDraftUrl(null);
      Alert.alert('Catálogo atualizado', 'URL salva e catálogo sincronizado.');
    } catch (err) {
      Alert.alert(
        'URL inválida',
        err instanceof Error ? err.message : 'Verifique o endereço informado.'
      );
    } finally {
      setSavingUrl(false);
    }
  };

  const handleVersionTap = () => {
    if (adminUnlocked) return;
    const next = adminTaps + 1;
    setAdminTaps(next);
    if (next >= 5) {
      setAdminUnlocked(true);
      Alert.alert('Modo Admin ativo', 'Edição da URL do catálogo liberada.');
    }
  };

  const appVersion = Constants.expoConfig?.version ?? '1.0.0';

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.header}>
            <Text style={styles.title}>Ajustes &amp; Histórico</Text>
          </View>

          {nativeAvailable && !canInstallPackages ? (
            <View style={styles.permissionCard}>
              <Text style={styles.permissionTitle}>
                Permissão de instalação pendente
              </Text>
              <Text style={styles.permissionDesc}>
                O Android exige autorização explícita para a Savano Store instalar ou atualizar APKs.
              </Text>
              <Pressable
                onPress={() => {
                  openInstallPermissionSettings();
                }}
                accessibilityRole="button"
                accessibilityLabel="Liberar permissão de instalação nas configurações do Android"
                style={({ pressed }) => [styles.warningBtn, pressed && styles.pressed]}
              >
                <Text style={styles.warningBtnText}>Liberar nas Configurações</Text>
              </Pressable>
            </View>
          ) : null}

          {pendingUpdates.length > 0 ? (
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Atualizações Pendentes</Text>
              {pendingUpdates.map((app) => (
                <AppCard
                  key={app.packageId}
                  app={app}
                  installed={installedMap[app.packageId]}
                  download={downloads[app.packageId]}
                  onPressCard={() => router.push(`/app/${encodeURIComponent(app.packageId)}`)}
                  onPressAction={() => void triggerAppAction(app)}
                />
              ))}
            </View>
          ) : null}

          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={styles.colFlex}>
                <Text style={styles.cardTitle}>Cache de APKs baixados</Text>
                <Text style={[styles.cardSub, tabularNums]}>
                  {cacheStats.fileCount} arquivo(s) • {formatBytes(cacheStats.totalBytes)}
                </Text>
              </View>
              <Pressable
                onPress={() => void handleClearApkCache()}
                accessibilityRole="button"
                accessibilityLabel="Limpar cache de APKs baixados"
                style={({ pressed }) => [styles.dangerBtn, pressed && styles.pressed]}
              >
                <Text style={styles.dangerBtnText}>Limpar Cache</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={styles.colFlex}>
                <Text style={styles.cardTitle}>Verificação Periódica</Text>
                <Text style={styles.cardSub}>
                  A cada 12h o Android consulta o catálogo e notifica quando um app instalado tiver
                  nova versão.
                </Text>
                <Text
                  style={[
                    styles.cardSub,
                    tabularNums,
                    bgStatus?.registered ? styles.diagOk : styles.diagWarn,
                  ]}
                  accessibilityLiveRegion="polite"
                >
                  Status: {bgStatus ? (bgStatus.registered ? 'Ativa' : 'Inativa') : 'Carregando...'}
                  {bgStatus?.permission === 'denied'
                    ? ' • notificações bloqueadas no sistema'
                    : ''}
                </Text>
              </View>
              <Pressable
                onPress={() => void onToggleBackgroundUpdates()}
                disabled={bgBusy || !bgStatus}
                accessibilityRole="switch"
                accessibilityState={{ checked: bgStatus?.registered === true, disabled: bgBusy }}
                accessibilityLabel="Ativar verificação periódica de atualizações em background"
                style={({ pressed }) => [
                  bgStatus?.registered ? styles.toggleOn : styles.toggleOff,
                  (pressed || bgBusy) && styles.pressed,
                ]}
              >
                <Text style={styles.toggleText}>
                  {bgStatus?.registered ? 'Ativada' : 'Ativar'}
                </Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Saúde &amp; Diagnóstico</Text>
            <View style={styles.diagList}>
              <View style={styles.diagRow}>
                <Text style={styles.diagKey}>SDK Android</Text>
                <Text style={[styles.diagValue, tabularNums]}>
                  {deviceCapabilities.sdkInt > 0 ? `API ${deviceCapabilities.sdkInt}` : 'Web / Expo Go'}
                </Text>
              </View>
              <View style={styles.diagRow}>
                <Text style={styles.diagKey}>ABIs</Text>
                <Text style={styles.diagValue}>
                  {deviceCapabilities.supportedAbis.length > 0
                    ? deviceCapabilities.supportedAbis.join(', ')
                    : 'N/A'}
                </Text>
              </View>
              <View style={[styles.diagRow, styles.diagRowLast]}>
                <Text style={styles.diagKey}>Fontes desconhecidas</Text>
                <Text
                  style={[
                    styles.diagValue,
                    nativeAvailable
                      ? canInstallPackages
                        ? styles.diagOk
                        : styles.diagWarn
                      : null,
                  ]}
                >
                  {nativeAvailable ? (canInstallPackages ? 'Liberado' : 'Pendente') : 'Indisponível'}
                </Text>
              </View>
            </View>
          </View>

          {installHistory.length > 0 ? (
            <View style={styles.card}>
              <Text style={[styles.cardTitle, tabularNums]}>
                Histórico de Instalações ({installHistory.length})
              </Text>
              {installHistory.slice(0, 5).map((item, idx) => (
                <Text
                  key={`${item.packageId}-${item.installedAt}-${idx}`}
                  style={[styles.cardSub, tabularNums]}
                >
                  • {item.name} v{item.versionName} ({item.versionCode})
                </Text>
              ))}
            </View>
          ) : null}

          {adminUnlocked ? (
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Modo Admin — URL do Catálogo</Text>
              <Text style={styles.cardSub}>
                Altere apenas para homologação ou servidor alternativo HTTPS.
              </Text>
              <TextInput
                value={urlInput}
                onChangeText={setDraftUrl}
                placeholder="https://.../catalog.json"
                placeholderTextColor={colors.textMuted}
                accessibilityLabel="URL do catálogo HTTPS"
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="url"
                style={styles.input}
              />
              <View style={styles.btnRow}>
                <Pressable
                  onPress={() => void onSaveUrl()}
                  disabled={savingUrl}
                  accessibilityRole="button"
                  accessibilityLabel="Salvar e sincronizar URL do catálogo"
                  style={({ pressed }) => [styles.emeraldBtn, styles.flexBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.emeraldBtnText}>
                    {savingUrl ? 'Salvando...' : 'Salvar e Sincronizar'}
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    setDraftUrl(null);
                    void resetUrlToDefault();
                  }}
                  accessibilityRole="button"
                  accessibilityLabel="Restaurar URL padrão do catálogo"
                  style={({ pressed }) => [styles.ghostBtn, pressed && styles.pressed]}
                >
                  <Text style={styles.ghostBtnText}>Padrão</Text>
                </Pressable>
              </View>
            </View>
          ) : null}

          <Pressable
            onPress={handleVersionTap}
            accessibilityRole="button"
            accessibilityLabel={`Savano Store versão ${appVersion}`}
            style={styles.versionFooter}
          >
            <Text style={[styles.versionText, tabularNums]}>Savano Store v{appVersion}</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  flex: {
    flex: 1,
  },
  container: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  header: {
    gap: 4,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  section: {
    gap: spacing.md,
  },
  sectionTitle: {
    color: colors.warning,
    fontSize: 15,
    fontWeight: '700',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.md,
  },
  permissionCard: {
    backgroundColor: colors.warningMuted,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  permissionTitle: {
    color: colors.warning,
    fontSize: 15,
    fontWeight: '700',
  },
  permissionDesc: {
    color: colors.textPrimary,
    fontSize: 13,
    lineHeight: 19,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  colFlex: {
    flex: 1,
    gap: 3,
  },
  cardTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  cardSub: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  diagList: {
    gap: 0,
  },
  diagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: spacing.md,
  },
  diagRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  diagKey: {
    color: colors.textMuted,
    fontSize: 13,
    fontWeight: '500',
  },
  diagValue: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    flexShrink: 1,
    textAlign: 'right',
  },
  diagOk: {
    color: colors.emerald,
  },
  diagWarn: {
    color: colors.warning,
  },
  toggleOn: {
    backgroundColor: colors.emeraldMuted,
    borderWidth: 1,
    borderColor: colors.emerald,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    minHeight: 44,
    minWidth: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleOff: {
    backgroundColor: colors.surfaceHighlight,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    minHeight: 44,
    minWidth: 96,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toggleText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  input: {
    backgroundColor: colors.bg,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.input,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    minHeight: 46,
    color: colors.textPrimary,
    fontSize: 13,
    fontFamily: 'monospace',
  },
  btnRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  flexBtn: {
    flex: 1,
  },
  emeraldBtn: {
    backgroundColor: colors.emerald,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emeraldBtnText: {
    color: '#04120B',
    fontSize: 13,
    fontWeight: '700',
  },
  warningBtn: {
    backgroundColor: colors.warning,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    minHeight: 44,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  warningBtnText: {
    color: colors.warningInk,
    fontSize: 13,
    fontWeight: '700',
  },
  ghostBtn: {
    backgroundColor: colors.surfaceHighlight,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.lg,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ghostBtnText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '600',
  },
  dangerBtn: {
    backgroundColor: colors.dangerMuted,
    borderWidth: 1,
    borderColor: colors.danger,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dangerBtnText: {
    color: colors.dangerText,
    fontSize: 13,
    fontWeight: '700',
  },
  pressed: {
    opacity: 0.78,
  },
  versionFooter: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingVertical: spacing.sm,
  },
  versionText: {
    color: colors.textMuted,
    fontSize: 12,
  },
});

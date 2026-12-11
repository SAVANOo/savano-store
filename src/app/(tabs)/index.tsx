import React, { useMemo, useState } from 'react';
import {
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppCard } from '../../components/AppCard';
import { SavanoLogoAnimated } from '../../components/SavanoLogoAnimated';
import { SkeletonAppCard } from '../../components/SkeletonAppCard';
import { useStore } from '../../context/StoreContext';
import { colors, radii, spacing, tabularNums } from '../../theme/tokens';
import { computeAppStatus, formatShortDate } from '../../utils/format';

type FilterMode = 'all' | 'updates' | 'installed';

const STORE_PACKAGE_ID = 'com.savanostore.app';
const STORE_RELEASES_URL = 'https://github.com/SAVANOo/savano-store/releases/latest';

export default function ExploreScreen() {
  const router = useRouter();
  const {
    catalog,
    installedMap,
    downloads,
    isRefreshing,
    isOfflineFallback,
    syncError,
    lastSyncedAt,
    lastInstallBanner,
    dismissInstallBanner,
    refreshAll,
    triggerAppAction,
  } = useStore();

  const [query, setQuery] = useState('');
  const [filterMode, setFilterMode] = useState<FilterMode>('all');

  const storeSelfUpdate = useMemo(() => {
    const entry = catalog?.apps.find((a) => a.packageId === STORE_PACKAGE_ID);
    if (!entry) return null;
    const currentVersionCode = Constants.expoConfig?.android?.versionCode ?? 1;
    return entry.versionCode > currentVersionCode ? entry : null;
  }, [catalog]);

  const filteredApps = useMemo(() => {
    const apps = (catalog?.apps ?? []).filter((a) => a.packageId !== STORE_PACKAGE_ID);
    const q = query.trim().toLowerCase();

    return apps.filter((app) => {
      const status = computeAppStatus(app, installedMap[app.packageId]);
      if (filterMode === 'updates' && status !== 'update_available') return false;
      if (filterMode === 'installed' && status === 'not_installed') return false;
      if (!q) return true;
      return (
        app.name.toLowerCase().includes(q) ||
        app.packageId.toLowerCase().includes(q) ||
        (app.category ?? '').toLowerCase().includes(q)
      );
    });
  }, [catalog, filterMode, installedMap, query]);

  const { pendingUpdates, otherApps } = useMemo(() => {
    const updates = [];
    const rest = [];
    for (const app of filteredApps) {
      const status = computeAppStatus(app, installedMap[app.packageId]);
      if (status === 'update_available') {
        updates.push(app);
      } else {
        rest.push(app);
      }
    }
    return { pendingUpdates: updates, otherApps: rest };
  }, [filteredApps, installedMap]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => void refreshAll()}
            tintColor={colors.emerald}
            colors={[colors.emerald]}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.brandRow}>
            <View style={styles.brandLeft}>
              <SavanoLogoAnimated size={40} loop={isRefreshing} />
              <Text style={styles.title}>Savano Store</Text>
            </View>
            <View style={styles.headerActions}>
              <View
                accessibilityLabel={isOfflineFallback ? 'Modo offline' : 'Catálogo online'}
                style={[
                  styles.statusDot,
                  { backgroundColor: isOfflineFallback ? colors.warning : colors.emerald },
                ]}
              />
              <Pressable
                onPress={() => void refreshAll()}
                disabled={isRefreshing}
                accessibilityRole="button"
                accessibilityLabel="Verificar atualizações do catálogo"
                style={({ pressed }) => [styles.refreshBtn, pressed && styles.pressed]}
              >
                {isRefreshing ? (
                  <SavanoLogoAnimated size={18} loop />
                ) : (
                  <Ionicons name="refresh" size={18} color={colors.textPrimary} />
                )}
              </Pressable>
            </View>
          </View>
        </View>

        {storeSelfUpdate ? (
          <View style={styles.storeUpdateCard}>
            <Text style={styles.storeUpdateTitle}>
              Nova Savano Store v{storeSelfUpdate.versionName} disponível
            </Text>
            {storeSelfUpdate.changelog[0] ? (
              <Text style={styles.storeUpdateDesc}>• {storeSelfUpdate.changelog[0]}</Text>
            ) : null}
            <View style={styles.storeUpdateActions}>
              <Pressable
                onPress={() => void triggerAppAction(storeSelfUpdate)}
                accessibilityRole="button"
                accessibilityLabel="Atualizar Savano Store agora"
                style={({ pressed }) => [styles.storeUpdateBtn, pressed && styles.pressed]}
              >
                <Text style={styles.storeUpdateBtnText}>Atualizar agora</Text>
              </Pressable>
              <Pressable
                onPress={() => void Linking.openURL(STORE_RELEASES_URL)}
                accessibilityRole="button"
                accessibilityLabel="Ver release da Savano Store no GitHub"
                style={({ pressed }) => [styles.storeUpdateLink, pressed && styles.pressed]}
              >
                <Text style={styles.storeUpdateLinkText}>Ver no GitHub</Text>
              </Pressable>
            </View>
          </View>
        ) : null}

        {lastInstallBanner ? (
          <View style={styles.successBanner}>
            <Text style={styles.successBannerText}>{lastInstallBanner}</Text>
            <Pressable
              onPress={dismissInstallBanner}
              accessibilityRole="button"
              accessibilityLabel="Fechar aviso de instalação"
              style={({ pressed }) => [styles.bannerActionBtn, pressed && styles.pressed]}
            >
              <Text style={styles.dismissText}>OK</Text>
            </Pressable>
          </View>
        ) : null}

        {syncError ? (
          <View style={styles.offlineBanner}>
            <Text style={styles.offlineBannerText} numberOfLines={2}>
              Sem conexão — exibindo catálogo salvo localmente.
            </Text>
            <Pressable
              onPress={() => void refreshAll()}
              accessibilityRole="button"
              accessibilityLabel="Tentar sincronizar catálogo novamente"
              style={({ pressed }) => [styles.bannerActionBtn, pressed && styles.pressed]}
            >
              <Text style={styles.retryText}>Tentar</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.controlsWrap}>
          <View style={styles.searchWrap}>
            <Ionicons name="search-outline" size={18} color={colors.textMuted} style={styles.searchIcon} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Buscar aplicativo ou categoria..."
              placeholderTextColor={colors.textMuted}
              accessibilityLabel="Buscar aplicativos no catálogo"
              returnKeyType="search"
              style={styles.searchInput}
            />
            {query.length > 0 ? (
              <Pressable
                onPress={() => setQuery('')}
                accessibilityRole="button"
                accessibilityLabel="Limpar busca"
                style={({ pressed }) => [styles.clearSearchBtn, pressed && styles.pressed]}
              >
                <Ionicons name="close-circle" size={18} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>
          <View style={styles.chipsRow}>
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'updates', label: 'Atualizações' },
                { id: 'installed', label: 'Instalados' },
              ] as const
            ).map((chip) => {
              const active = filterMode === chip.id;
              return (
                <Pressable
                  key={chip.id}
                  onPress={() => setFilterMode(chip.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  style={({ pressed }) => [
                    styles.filterChip,
                    active && styles.filterChipActive,
                    pressed && styles.pressed,
                  ]}
                >
                  <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                    {chip.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {pendingUpdates.length > 0 ? (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitleWarning, tabularNums]}>
                Atualizações Disponíveis ({pendingUpdates.length})
              </Text>
            </View>
            <View style={styles.list}>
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
          </View>
        ) : null}

        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Catálogo</Text>
            {lastSyncedAt ? (
              <Text style={[styles.syncMeta, tabularNums]}>{formatShortDate(lastSyncedAt)}</Text>
            ) : null}
          </View>

          {catalog === null ? (
            <View style={styles.list}>
              <SkeletonAppCard />
              <SkeletonAppCard />
              <SkeletonAppCard />
            </View>
          ) : otherApps.length === 0 && pendingUpdates.length === 0 ? (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>Nenhum aplicativo encontrado</Text>
              <Text style={styles.emptySub}>
                Ajuste o filtro/busca ou toque em atualizar no topo.
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              {otherApps.map((app) => (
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
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  container: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  header: {
    gap: 4,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  brandLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  title: {
    color: colors.textPrimary,
    fontSize: 24,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  refreshBtn: {
    width: 44,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: {
    opacity: 0.78,
  },
  storeUpdateCard: {
    backgroundColor: colors.warningMuted,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    borderRadius: radii.card,
    padding: spacing.md,
    gap: 6,
  },
  storeUpdateTitle: {
    color: colors.warning,
    fontSize: 14,
    fontWeight: '700',
  },
  storeUpdateDesc: {
    color: colors.textPrimary,
    fontSize: 12,
  },
  storeUpdateActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginTop: 4,
  },
  storeUpdateBtn: {
    backgroundColor: colors.warning,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeUpdateBtnText: {
    color: colors.warningInk,
    fontSize: 13,
    fontWeight: '700',
  },
  storeUpdateLink: {
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    justifyContent: 'center',
  },
  storeUpdateLinkText: {
    color: colors.textSecondary,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  successBanner: {
    backgroundColor: colors.emeraldMuted,
    borderWidth: 1,
    borderColor: colors.emeraldDeep,
    borderRadius: radii.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingVertical: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  successBannerText: {
    color: colors.emerald,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  bannerActionBtn: {
    minWidth: 44,
    minHeight: 44,
    paddingHorizontal: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dismissText: {
    color: colors.textPrimary,
    fontSize: 13,
    fontWeight: '700',
  },
  offlineBanner: {
    backgroundColor: colors.warningMuted,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    borderRadius: radii.md,
    paddingLeft: spacing.md,
    paddingRight: spacing.xs,
    paddingVertical: spacing.xs,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  offlineBannerText: {
    color: colors.textPrimary,
    fontSize: 12,
    flex: 1,
  },
  retryText: {
    color: colors.warning,
    fontSize: 13,
    fontWeight: '700',
  },
  controlsWrap: {
    gap: spacing.sm,
  },
  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radii.input,
    minHeight: 48,
  },
  searchIcon: {
    marginLeft: spacing.md,
  },
  searchInput: {
    flex: 1,
    paddingHorizontal: spacing.sm,
    paddingVertical: 12,
    color: colors.textPrimary,
    fontSize: 14,
  },
  clearSearchBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  filterChip: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    paddingHorizontal: spacing.md,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterChipActive: {
    backgroundColor: colors.ivory,
    borderColor: colors.ivory,
  },
  filterChipText: {
    color: colors.textSecondary,
    fontSize: 13,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: '#050506',
  },
  section: {
    gap: spacing.md,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    color: colors.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  sectionTitleWarning: {
    color: colors.warning,
    fontSize: 16,
    fontWeight: '700',
  },
  syncMeta: {
    color: colors.textMuted,
    fontSize: 12,
  },
  list: {
    gap: spacing.md,
  },
  emptyBox: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.sm,
  },
  emptyTitle: {
    color: colors.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  emptySub: {
    color: colors.textSecondary,
    fontSize: 13,
    textAlign: 'center',
  },
});

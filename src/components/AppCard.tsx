import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { InstalledAppInfo } from '../../modules/savano-installer';
import { colors, radii, spacing, tabularNums } from '../theme/tokens';
import type { AppDownloadState, CatalogAppEntry } from '../types/catalog';
import { computeAppStatus, formatBytes } from '../utils/format';
import { AppActionButton } from './AppActionButton';
import { AppIcon } from './AppIcon';

interface AppCardProps {
  app: CatalogAppEntry;
  installed?: InstalledAppInfo;
  download?: AppDownloadState;
  onPressCard: () => void;
  onPressAction: () => void;
}

export function AppCard({
  app,
  installed,
  download,
  onPressCard,
  onPressAction,
}: AppCardProps) {
  const status = computeAppStatus(app, installed);
  const isUpdate = status === 'update_available';
  const versionMeta =
    isUpdate && installed?.versionName
      ? `v${installed.versionName} → v${app.versionName}`
      : `v${app.versionName}`;

  return (
    <View style={[styles.card, isUpdate && styles.cardHighlight]}>
      <Pressable
        onPress={onPressCard}
        accessibilityRole="button"
        accessibilityLabel={`Abrir detalhes de ${app.name}, versão ${app.versionName}, ${formatBytes(app.sizeBytes)}`}
        style={({ pressed }) => [styles.cardBody, pressed && styles.cardPressed]}
      >
        <View style={styles.topRow}>
          <AppIcon uri={app.iconUrl} name={app.name} size={56} borderRadius={radii.inner} />
          <View style={styles.metaCol}>
            <View style={styles.titleRow}>
              <Text style={styles.name} numberOfLines={1}>
                {app.name}
              </Text>
              {isUpdate ? (
                <View style={styles.updateBadge}>
                  <Text style={styles.updateBadgeText}>ATUALIZAÇÃO</Text>
                </View>
              ) : null}
            </View>
            <Text style={styles.tagline} numberOfLines={2}>
              {app.tagline}
            </Text>
          </View>
        </View>

        {isUpdate && app.changelog.length > 0 ? (
          <View style={styles.changelogPreview}>
            <Text style={styles.changelogText} numberOfLines={2}>
              • {app.changelog[0]}
            </Text>
          </View>
        ) : null}
      </Pressable>

      <View style={styles.footer}>
        <Text style={[styles.metaLine, tabularNums]} numberOfLines={1}>
          {[app.category, versionMeta, formatBytes(app.sizeBytes)]
            .filter(Boolean)
            .join(' • ')}
        </Text>
        <View style={styles.actionWrap}>
          <AppActionButton
            app={app}
            installed={installed}
            download={download}
            onPress={onPressAction}
          />
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: radii.cardPadding,
    gap: spacing.md,
  },
  cardHighlight: {
    borderColor: colors.warningBorder,
    backgroundColor: '#151412',
  },
  cardBody: {
    gap: spacing.md,
    borderRadius: radii.inner,
  },
  cardPressed: {
    opacity: 0.85,
  },
  topRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'flex-start',
  },
  metaCol: {
    flex: 1,
    gap: 4,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  name: {
    color: colors.textPrimary,
    fontSize: 17,
    fontWeight: '700',
    flex: 1,
    letterSpacing: -0.2,
  },
  updateBadge: {
    backgroundColor: colors.warningMuted,
    borderWidth: 1,
    borderColor: colors.warningBorder,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radii.pill,
  },
  updateBadgeText: {
    color: colors.warning,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  tagline: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
  },
  changelogPreview: {
    backgroundColor: colors.warningMuted,
    borderRadius: radii.inner,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  changelogText: {
    color: colors.goldSoft,
    fontSize: 12,
    lineHeight: 17,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  metaLine: {
    color: colors.textMuted,
    fontSize: 12,
    fontWeight: '500',
    flex: 1,
  },
  actionWrap: {
    flexShrink: 0,
  },
});

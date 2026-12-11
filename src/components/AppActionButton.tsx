import React, { useEffect, useState } from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import type { InstalledAppInfo } from '../../modules/savano-installer';
import { colors, radii, spacing, tabularNums } from '../theme/tokens';
import type { AppDownloadState, CatalogAppEntry } from '../types/catalog';
import { computeAppStatus } from '../utils/format';
import { SavanoLogoAnimated } from './SavanoLogoAnimated';

interface AppActionButtonProps {
  app: CatalogAppEntry;
  installed?: InstalledAppInfo;
  download?: AppDownloadState;
  onPress: () => void;
  fullWidth?: boolean;
}

export function AppActionButton({
  app,
  installed,
  download,
  onPress,
  fullWidth = false,
}: AppActionButtonProps) {
  const status = computeAppStatus(app, installed);
  const isBusy =
    download?.status === 'downloading' ||
    download?.status === 'verifying' ||
    download?.status === 'installing';
  const isError = download?.status === 'error';

  const [containerWidth, setContainerWidth] = useState(0);
  const [progressAnim] = useState(() => new Animated.Value(0));

  const normalizedProgress = isBusy
    ? Math.max(0.08, Math.min(1, download?.progress || 0))
    : 0;

  useEffect(() => {
    if (!isBusy) {
      progressAnim.setValue(0);
      return;
    }
    Animated.timing(progressAnim, {
      toValue: normalizedProgress,
      duration: 180,
      useNativeDriver: true,
    }).start();
  }, [isBusy, normalizedProgress, progressAnim]);

  const handleLayout = (event: LayoutChangeEvent) => {
    const w = event.nativeEvent.layout.width;
    if (w > 0 && w !== containerWidth) {
      setContainerWidth(w);
    }
  };

  if (isBusy && download) {
    const pct = Math.round((download.progress || 0) * 100);
    const label =
      download.status === 'verifying'
        ? 'Verificando integridade...'
        : download.status === 'installing'
          ? 'Abrindo instalador...'
          : `Baixando ${pct}%`;

    const translateX = progressAnim.interpolate({
      inputRange: [0, 1],
      outputRange: [-containerWidth / 2, 0],
    });

    return (
      <View
        onLayout={handleLayout}
        accessibilityRole="progressbar"
        accessibilityLabel={`${label} ${app.name}`}
        style={[styles.busyContainer, fullWidth && styles.fullWidth]}
      >
        {containerWidth > 0 ? (
          <Animated.View
            style={[
              styles.progressFill,
              {
                transform: [{ translateX }, { scaleX: progressAnim }],
              },
            ]}
          />
        ) : null}
        <View style={styles.busyInner}>
          <SavanoLogoAnimated size={18} loop />
          <Text style={[styles.busyText, tabularNums]} numberOfLines={1}>
            {label}
          </Text>
        </View>
      </View>
    );
  }

  let label = 'Instalar';
  let variantStyle: StyleProp<ViewStyle> = styles.installBtn;
  let textStyle: StyleProp<TextStyle> = styles.installText;

  if (isError) {
    label = 'Tentar novamente';
    variantStyle = styles.errorBtn;
    textStyle = styles.errorText;
  } else if (status === 'update_available') {
    label = 'Atualizar';
    variantStyle = styles.updateBtn;
    textStyle = styles.updateText;
  } else if (status === 'up_to_date') {
    label = 'Abrir';
    variantStyle = styles.openBtn;
    textStyle = styles.openText;
  }

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label} ${app.name}`}
      style={({ pressed }) => [
        styles.baseBtn,
        variantStyle,
        fullWidth && styles.fullWidth,
        pressed && styles.pressed,
      ]}
    >
      <Text style={[styles.baseText, textStyle]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  baseBtn: {
    paddingHorizontal: spacing.lg,
    paddingVertical: 10,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
  },
  fullWidth: {
    width: '100%',
  },
  pressed: {
    opacity: 0.82,
    transform: [{ scale: 0.985 }],
  },
  installBtn: {
    backgroundColor: colors.ivory,
  },
  installText: {
    color: '#050506',
    fontWeight: '700',
  },
  updateBtn: {
    backgroundColor: colors.emerald,
  },
  updateText: {
    color: '#031409',
    fontWeight: '700',
  },
  errorBtn: {
    backgroundColor: colors.dangerMuted,
    borderWidth: 1,
    borderColor: colors.danger,
  },
  errorText: {
    color: colors.dangerText,
    fontWeight: '700',
  },
  openBtn: {
    backgroundColor: colors.surfaceHighlight,
    borderWidth: 1,
    borderColor: colors.borderStrong,
  },
  openText: {
    color: colors.textPrimary,
    fontWeight: '600',
  },
  baseText: {
    fontSize: 13,
    letterSpacing: 0.2,
  },
  busyContainer: {
    minHeight: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceHighlight,
    borderWidth: 1,
    borderColor: colors.emeraldDeep,
    overflow: 'hidden',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  progressFill: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    backgroundColor: colors.emeraldMuted,
  },
  busyInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  busyText: {
    color: colors.emerald,
    fontSize: 12,
    fontWeight: '600',
  },
});

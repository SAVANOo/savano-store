import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native';
import { colors, radii, spacing } from '../theme/tokens';

export function SkeletonAppCard() {
  const [opacity] = useState(() => new Animated.Value(0.45));
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(enabled);
      })
      .catch(() => {});

    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      setReduceMotion(enabled);
    });
    return () => {
      mounted = false;
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      opacity.setValue(0.6);
      return;
    }

    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(opacity, {
          toValue: 0.85,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(opacity, {
          toValue: 0.4,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [opacity, reduceMotion]);

  return (
    <Animated.View style={[styles.card, { opacity }]} accessibilityElementsHidden>
      <View style={styles.topRow}>
        <View style={styles.icon} />
        <View style={styles.metaCol}>
          <View style={styles.titleLine} />
          <View style={styles.taglineLine} />
        </View>
      </View>
      <View style={styles.footer}>
        <View style={styles.metaLine} />
        <View style={styles.buttonPill} />
      </View>
    </Animated.View>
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
  topRow: {
    flexDirection: 'row',
    gap: spacing.md,
    alignItems: 'center',
  },
  icon: {
    width: 56,
    height: 56,
    borderRadius: radii.inner,
    backgroundColor: colors.surfaceHighlight,
  },
  metaCol: {
    flex: 1,
    gap: 8,
  },
  titleLine: {
    width: '52%',
    height: 16,
    borderRadius: 6,
    backgroundColor: colors.surfaceHighlight,
  },
  taglineLine: {
    width: '82%',
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.surfaceElevated,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  metaLine: {
    width: '44%',
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.surfaceElevated,
  },
  buttonPill: {
    width: 92,
    height: 44,
    borderRadius: radii.pill,
    backgroundColor: colors.surfaceHighlight,
  },
});

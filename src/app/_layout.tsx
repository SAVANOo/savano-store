import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { SafeErrorBoundary } from '../components/SafeErrorBoundary';
import { SavanoLogoAnimated } from '../components/SavanoLogoAnimated';
import { StoreProvider } from '../context/StoreContext';
import { colors } from '../theme/tokens';

export default function RootLayout() {
  const [showSplash, setShowSplash] = useState(true);
  const [splashOpacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduced) => {
        if (!active) return;
        const delay = reduced ? 120 : 620;
        const fadeDuration = reduced ? 100 : 280;
        setTimeout(() => {
          if (!active) return;
          Animated.timing(splashOpacity, {
            toValue: 0,
            duration: fadeDuration,
            useNativeDriver: true,
          }).start(() => {
            if (active) setShowSplash(false);
          });
        }, delay);
      })
      .catch(() => {
        if (active) setShowSplash(false);
      });

    return () => {
      active = false;
    };
  }, [splashOpacity]);

  return (
    <SafeAreaProvider>
      <SafeErrorBoundary>
        <StoreProvider>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.bg },
              headerTintColor: colors.textPrimary,
              headerShadowVisible: false,
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen
              name="app/[packageId]"
              options={{
                title: 'Detalhes do App',
                headerBackTitle: 'Voltar',
              }}
            />
          </Stack>
          {showSplash ? (
            <Animated.View
              pointerEvents="none"
              style={[styles.splashOverlay, { opacity: splashOpacity }]}
            >
              <SavanoLogoAnimated size={72} animated />
            </Animated.View>
          ) : null}
        </StoreProvider>
      </SafeErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 99,
  },
});

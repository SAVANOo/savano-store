import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import Svg, { Circle, G, Path, Polygon } from 'react-native-svg';
import { colors } from '../theme/tokens';
import { isChristmasSeason } from '../utils/seasonal';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const RIBBON_LENGTH = 40;

interface SavanoLogoAnimatedProps {
  size?: number;
  loop?: boolean;
  animated?: boolean;
  showSeasonal?: boolean;
}

export function SavanoLogoAnimated({
  size = 38,
  loop = false,
  animated = true,
  showSeasonal = isChristmasSeason(),
}: SavanoLogoAnimatedProps) {
  const [dashOffset] = useState(() => new Animated.Value(animated ? RIBBON_LENGTH : 0));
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
    if (!animated || reduceMotion) {
      dashOffset.setValue(0);
      return;
    }

    if (loop) {
      dashOffset.setValue(RIBBON_LENGTH);
      const anim = Animated.loop(
        Animated.sequence([
          Animated.timing(dashOffset, {
            toValue: 0,
            duration: 950,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
          }),
          Animated.delay(250),
          Animated.timing(dashOffset, {
            toValue: RIBBON_LENGTH,
            duration: 350,
            easing: Easing.in(Easing.quad),
            useNativeDriver: false,
          }),
        ])
      );
      anim.start();
      return () => anim.stop();
    }

    dashOffset.setValue(RIBBON_LENGTH);
    const anim = Animated.timing(dashOffset, {
      toValue: 0,
      duration: 850,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [animated, dashOffset, loop, reduceMotion]);

  const renderSeasonal = showSeasonal && size >= 28;

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 64 64" fill="none">
        <Polygon
          points="32,10 51,20 32,30 13,20"
          fill={colors.ivory}
          stroke={colors.bg}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <Polygon
          points="13,20 32,30 32,52 13,42"
          fill="#18181D"
          stroke={colors.borderStrong}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <Polygon
          points="51,20 32,30 32,52 51,42"
          fill={colors.surface}
          stroke={colors.borderStrong}
          strokeWidth={1.5}
          strokeLinejoin="round"
        />
        <AnimatedPath
          d="M22.5 15L41.5 25V38"
          stroke={colors.emerald}
          strokeWidth={3.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeDasharray={`${RIBBON_LENGTH} ${RIBBON_LENGTH}`}
          strokeDashoffset={dashOffset}
        />
        <Path
          d="M26 30L19 26.5V31.5L26 35V40L19 36.5"
          stroke={colors.ivory}
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {renderSeasonal ? (
          <G>
            {/* Duas estrelas geométricas de 4 pontas em champagne dourado */}
            <Path
              d="M11 9L12.1 11.4L14.5 12.5L12.1 13.6L11 16L9.9 13.6L7.5 12.5L9.9 11.4Z"
              fill="#FDE68A"
            />
            <Path
              d="M53.5 11L54.3 12.7L56 13.5L54.3 14.3L53.5 16L52.7 14.3L51 13.5L52.7 12.7Z"
              fill="#F59E0B"
            />

            {/* Gorro natalino modelado pousado no topo do cubo */}
            <Path
              d="M22 14.5C23.5 6.8 31.2 3.2 38.8 5.2C42.8 6.3 45.4 8.7 46.6 11.6L43.2 12.5C41.8 11.1 39.2 10.6 36.5 11.4L22 14.5Z"
              fill="#DC2626"
            />
            <Path
              d="M28.5 13.2C31.2 8.8 36.4 6.6 42.2 7.2C44.2 8.2 45.6 9.8 46.6 11.6L43.2 12.5C40.4 11.3 35.4 11.4 28.5 13.2Z"
              fill="#991B1B"
            />
            <Path
              d="M20.2 14.4C20.2 12.9 21.4 11.8 22.9 11.8H39.1C40.6 11.8 41.8 12.9 41.8 14.4C41.8 15.9 40.6 17 39.1 17H22.9C21.4 17 20.2 15.9 20.2 14.4Z"
              fill={colors.ivory}
              stroke={colors.bg}
              strokeWidth={1}
            />
            <Circle
              cx={46.8}
              cy={11.8}
              r={3.2}
              fill={colors.ivory}
              stroke={colors.bg}
              strokeWidth={1}
            />
          </G>
        ) : null}
      </Svg>
    </View>
  );
}

import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, View } from 'react-native';
import Svg, { Circle, G, Path, Polygon } from 'react-native-svg';
import { colors } from '../theme/tokens';
import { getActiveSeason, type SeasonId } from '../utils/seasonal';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const RIBBON_LENGTH = 40;

interface SavanoLogoAnimatedProps {
  size?: number;
  loop?: boolean;
  animated?: boolean;
  season?: SeasonId | null;
}

function SeasonalOrnament({ season }: { season: SeasonId }) {
  switch (season) {
    case 'christmas':
      return (
        <G>
          <Path
            d="M11 9L12.1 11.4L14.5 12.5L12.1 13.6L11 16L9.9 13.6L7.5 12.5L9.9 11.4Z"
            fill="#FDE68A"
          />
          <Path
            d="M53.5 11L54.3 12.7L56 13.5L54.3 14.3L53.5 16L52.7 14.3L51 13.5L52.7 12.7Z"
            fill="#F59E0B"
          />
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
          <Circle cx={46.8} cy={11.8} r={3.2} fill={colors.ivory} stroke={colors.bg} strokeWidth={1} />
        </G>
      );
    case 'new-year':
      return (
        <G>
          <Path
            d="M48 6L49.8 10.2L54 12L49.8 13.8L48 18L46.2 13.8L42 12L46.2 10.2Z"
            fill="#FDE68A"
          />
          <Path
            d="M48 4V20M40 12H56"
            stroke={colors.ivory}
            strokeWidth={1.2}
            strokeLinecap="round"
          />
          <Path
            d="M15 8L16.2 10.8L19 12L16.2 13.2L15 16L13.8 13.2L11 12L13.8 10.8Z"
            fill="#F59E0B"
          />
          <Path
            d="M24 11.5C29 7.8 35.5 6.8 41.5 8.5"
            stroke="#FDE68A"
            strokeWidth={1.4}
            strokeLinecap="round"
          />
        </G>
      );
    case 'carnival':
      return (
        <G>
          <Path
            d="M12 14C15.5 10.5 18.5 14.5 22 11"
            stroke={colors.emerald}
            strokeWidth={1.6}
            strokeLinecap="round"
          />
          <Path
            d="M43 10.5C46.5 14 49.5 10 53 13.5"
            stroke="#F59E0B"
            strokeWidth={1.6}
            strokeLinecap="round"
          />
          <Path
            d="M22.5 11.5C25.5 8.5 29.5 9.5 32 11.5C34.5 9.5 38.5 8.5 41.5 11.5C39.5 14.5 35.5 15 32 13.2C28.5 15 24.5 14.5 22.5 11.5Z"
            fill="#18181D"
            stroke={colors.ivory}
            strokeWidth={1.3}
            strokeLinejoin="round"
          />
          <Circle cx={27.5} cy={11.8} r={1.2} fill="#F59E0B" />
          <Circle cx={36.5} cy={11.8} r={1.2} fill={colors.emerald} />
        </G>
      );
    case 'easter':
      return (
        <G>
          <Path
            d="M26 14C24.2 8.2 25.2 4 27.6 3.8C29.6 3.6 30.8 7.5 30.2 12.2"
            fill={colors.surface}
            stroke={colors.ivory}
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M38 14C39.8 8.2 38.8 4 36.4 3.8C34.4 3.6 33.2 7.5 33.8 12.2"
            fill={colors.surface}
            stroke={colors.ivory}
            strokeWidth={1.6}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <Path
            d="M27.3 11.5C26.7 8.4 27 6.2 27.8 6.1"
            stroke={colors.textMuted}
            strokeWidth={1.1}
            strokeLinecap="round"
          />
          <Path
            d="M36.7 11.5C37.3 8.4 37 6.2 36.2 6.1"
            stroke={colors.textMuted}
            strokeWidth={1.1}
            strokeLinecap="round"
          />
        </G>
      );
    case 'junina':
      return (
        <G>
          <Path
            d="M11 9.5Q32 14.5 53 9.5"
            stroke={colors.textMuted}
            strokeWidth={1.1}
            strokeLinecap="round"
          />
          <Polygon points="15,10.5 21,11.6 18,16.5" fill="#F59E0B" />
          <Polygon points="23,11.7 29,12.2 26,17.2" fill={colors.emerald} />
          <Polygon points="35,12.2 41,11.7 38,17.2" fill="#DC2626" />
          <Polygon points="43,11.6 49,10.5 46,16.5" fill={colors.ivory} />
        </G>
      );
    case 'halloween':
      return (
        <G>
          <Path
            d="M52.5 8.5A4.2 4.2 0 1 0 55.5 14.8A3.2 3.2 0 1 1 52.5 8.5Z"
            fill="#FDE68A"
          />
          <Path
            d="M21 15.2H43L39.5 13.2L34 4.2L25.5 13.2Z"
            fill="#27272A"
            stroke={colors.ivory}
            strokeWidth={1.2}
            strokeLinejoin="round"
          />
          <Path
            d="M25.5 13.2H39.5"
            stroke="#F59E0B"
            strokeWidth={2}
            strokeLinecap="round"
          />
          <Path
            d="M31 12.1H34V14.3H31Z"
            fill="#F59E0B"
          />
        </G>
      );
  }
}

export function SavanoLogoAnimated({
  size = 38,
  loop = false,
  animated = true,
  season = getActiveSeason(),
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

  const activeSeason = season && size >= 28 ? season : null;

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

        {activeSeason ? <SeasonalOrnament season={activeSeason} /> : null}
      </Svg>
    </View>
  );
}

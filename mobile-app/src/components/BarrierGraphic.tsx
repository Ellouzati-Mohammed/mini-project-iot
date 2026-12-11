import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useTheme } from '../theme';

const ARM = 72;

/** Petite barrière animée : le bras se lève quand la barrière est ouverte. */
export function BarrierGraphic({ open, unknown }: { open: boolean; unknown?: boolean }) {
  const t = useTheme();
  const [angle] = useState(() => new Animated.Value(open ? 1 : 0));

  useEffect(() => {
    Animated.timing(angle, { toValue: open ? 1 : 0, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [open, angle]);

  const rotate = angle.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-40deg'] });
  const armColor = unknown ? t.neutral : open ? t.good : t.bad;

  return (
    <View style={styles.box} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View
        style={[
          styles.arm,
          { backgroundColor: armColor },
          // pivot à gauche : on décale, on tourne, on recale
          { transform: [{ translateX: -ARM / 2 }, { rotate }, { translateX: ARM / 2 }] },
        ]}>
        <View style={[styles.stripe, { left: 16, backgroundColor: t.surface }]} />
        <View style={[styles.stripe, { left: 36, backgroundColor: t.surface }]} />
        <View style={[styles.stripe, { left: 56, backgroundColor: t.surface }]} />
      </Animated.View>
      <View style={[styles.post, { backgroundColor: t.text }]} />
      <View style={[styles.ground, { backgroundColor: t.border }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: 120, height: 76, justifyContent: 'flex-end' },
  ground: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 3, borderRadius: 2 },
  post: { position: 'absolute', bottom: 3, left: 14, width: 14, height: 34, borderRadius: 4 },
  arm: { position: 'absolute', bottom: 28, left: 22, width: ARM, height: 9, borderRadius: 4.5, overflow: 'hidden' },
  stripe: { position: 'absolute', top: 0, bottom: 0, width: 8, transform: [{ skewX: '-20deg' }] },
});

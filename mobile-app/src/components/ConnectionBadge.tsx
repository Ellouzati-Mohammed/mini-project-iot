import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';

import type { ConnectionStatus } from '../data/parkingData';
import { useTheme } from '../theme';

const LABELS: Record<ConnectionStatus, string> = {
  open: 'En direct',
  connecting: 'Connexion…',
  closed: 'Hors ligne',
};

export function ConnectionBadge({ status }: { status: ConnectionStatus }) {
  const t = useTheme();
  const [pulse] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (status === 'closed') {
      pulse.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.3, duration: status === 'open' ? 900 : 450, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 1, duration: status === 'open' ? 900 : 450, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [status, pulse]);

  const color = status === 'open' ? t.good : status === 'connecting' ? t.warn : t.bad;
  const bg = status === 'open' ? t.goodBg : status === 'connecting' ? t.warnBg : t.badBg;

  return (
    <View
      style={[styles.badge, { backgroundColor: bg }]}
      accessibilityRole="text"
      accessibilityLabel={`Connexion au serveur : ${LABELS[status]}`}>
      <Animated.View style={[styles.dot, { backgroundColor: color, opacity: pulse }]} />
      <Text style={[styles.text, { color }]}>{LABELS[status]}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { fontSize: 13, fontWeight: '700' },
});

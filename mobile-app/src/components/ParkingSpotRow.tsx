import { useEffect, useRef, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';

import type { ParkingSpot } from '../data/parkingData';
import { useTheme } from '../theme';

type ParkingSpotRowProps = {
  spot: ParkingSpot;
  isLast?: boolean;
};

export default function ParkingSpotRow({ spot, isLast }: ParkingSpotRowProps) {
  const t = useTheme();
  const [flash] = useState(() => new Animated.Value(0));
  const previous = useRef(spot.state);

  // Surbrillance brève quand l'état change en temps réel.
  useEffect(() => {
    if (previous.current !== spot.state) {
      previous.current = spot.state;
      flash.setValue(1);
      Animated.timing(flash, { toValue: 0, duration: 1600, useNativeDriver: true }).start();
    }
  }, [spot.state, flash]);

  const color = spot.state === 'Libre' ? t.good : spot.state === 'Occupée' ? t.bad : t.neutral;
  const bg = spot.state === 'Libre' ? t.goodBg : spot.state === 'Occupée' ? t.badBg : t.neutralBg;

  return (
    <>
    <Animated.View
      style={styles.row}
      accessibilityLabel={`Place ${spot.id}, ${spot.state}, distance ${spot.distance}`}>
      <Animated.View pointerEvents="none" style={[styles.flash, { backgroundColor: bg, opacity: flash }]} />
      <View style={[styles.badge, { backgroundColor: bg }]}>
        <View style={[styles.dot, { backgroundColor: color }]} />
      </View>
      <View style={styles.info}>
        <Text style={[styles.id, { color: t.text }]}>{spot.id}</Text>
        <Text style={[styles.meta, { color: t.textMuted }]}>Capteur : {spot.distance}</Text>
      </View>
      <View style={[styles.pill, { backgroundColor: bg }]}>
        <Text style={[styles.pillText, { color }]}>{spot.state}</Text>
      </View>
    </Animated.View>
    {isLast ? null : <View style={[styles.divider, { backgroundColor: t.border }]} />}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 6, borderRadius: 12 },
  flash: { ...StyleSheet.absoluteFill, borderRadius: 12 },
  divider: { height: StyleSheet.hairlineWidth, marginHorizontal: 6 },
  badge: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 14, height: 14, borderRadius: 7 },
  info: { flex: 1 },
  id: { fontSize: 16, fontWeight: '700' },
  meta: { fontSize: 12, marginTop: 1 },
  pill: { borderRadius: 999, paddingHorizontal: 12, paddingVertical: 5 },
  pillText: { fontSize: 13, fontWeight: '700' },
});

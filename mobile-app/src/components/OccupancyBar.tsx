import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme';

export function OccupancyBar({ occupied, total }: { occupied: number; total: number }) {
  const t = useTheme();
  const pct = total === 0 ? 0 : Math.round((occupied / total) * 100);
  const color = pct >= 100 ? t.bad : pct >= 50 ? t.warn : t.good;
  return (
    <View style={styles.wrap} accessibilityLabel={`Taux d'occupation ${pct} pour cent`}>
      <View style={styles.row}>
        <Text style={[styles.label, { color: t.textMuted }]}>Taux d&apos;occupation</Text>
        <Text style={[styles.pct, { color }]}>{pct}%</Text>
      </View>
      <View style={[styles.track, { backgroundColor: t.border }]}>
        <View style={[styles.fill, { backgroundColor: color, width: `${pct}%` }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 16 },
  row: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 },
  label: { fontSize: 13, fontWeight: '600' },
  pct: { fontSize: 13, fontWeight: '800' },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
});

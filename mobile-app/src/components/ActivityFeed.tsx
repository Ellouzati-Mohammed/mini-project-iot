import { StyleSheet, Text, View } from 'react-native';

import type { ActivityEvent } from '../data/parkingData';
import { useTheme } from '../theme';
import { formatTime } from './Header';

export function ActivityFeed({ events }: { events: ActivityEvent[] }) {
  const t = useTheme();
  return (
    <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
      <Text style={[styles.title, { color: t.text }]}>Activité récente</Text>
      {events.length === 0 ? (
        <Text style={[styles.empty, { color: t.textMuted }]}>Aucun changement depuis l&apos;ouverture de l&apos;application.</Text>
      ) : (
        events.map((e) => (
          <View key={e.key} style={styles.row}>
            <View style={[styles.dot, { backgroundColor: e.tone === 'good' ? t.good : e.tone === 'bad' ? t.bad : t.neutral }]} />
            <Text style={[styles.text, { color: t.text }]}>{e.text}</Text>
            <Text style={[styles.time, { color: t.textFaint }]}>{formatTime(e.time)}</Text>
          </View>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 18, borderWidth: 1, padding: 16, marginBottom: 16 },
  title: { fontSize: 17, fontWeight: '800', marginBottom: 10 },
  empty: { fontSize: 13 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 5 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  text: { flex: 1, fontSize: 14 },
  time: { fontSize: 12, fontVariant: ['tabular-nums'] },
});

import { StyleSheet, Text, View } from 'react-native';

import type { ConnectionStatus } from '../data/parkingData';
import { useTheme } from '../theme';
import { ConnectionBadge } from './ConnectionBadge';

type HeaderProps = {
  status: ConnectionStatus;
  lastUpdate: Date | null;
};

export function pad(n: number) {
  return String(n).padStart(2, '0');
}
export function formatTime(d: Date) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

export function Header({ status, lastUpdate }: HeaderProps) {
  const t = useTheme();
  return (
    <View style={styles.container}>
      <View style={styles.titles}>
        <Text style={[styles.title, { color: t.text }]}>Smart Parking</Text>
        <Text style={[styles.subtitle, { color: t.textMuted }]}>
          {lastUpdate ? `Campus FSTE · mis à jour à ${formatTime(lastUpdate)}` : 'Campus FSTE · temps réel'}
        </Text>
      </View>
      <ConnectionBadge status={status} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 },
  titles: { flex: 1, paddingRight: 12 },
  title: { fontSize: 26, fontWeight: '800', letterSpacing: -0.5 },
  subtitle: { fontSize: 13, marginTop: 2 },
});

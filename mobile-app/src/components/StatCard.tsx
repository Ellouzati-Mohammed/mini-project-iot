import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '../theme';

type StatCardProps = {
  value: number;
  label: string;
  tone?: 'info' | 'good' | 'bad';
  note?: string;
};

export default function StatCard({ value, label, tone = 'info', note }: StatCardProps) {
  const t = useTheme();
  const fg = t[tone];
  const bg = t[`${tone}Bg` as 'infoBg' | 'goodBg' | 'badBg'];
  return (
    <View style={[styles.card, { backgroundColor: bg }]} accessibilityLabel={`${label} : ${value}`}>
      <Text style={[styles.value, { color: fg }]}>{value}</Text>
      <Text style={[styles.label, { color: t.textMuted }]}>{label}</Text>
      {note ? <Text style={[styles.note, { color: t.textFaint }]}>{note}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { flex: 1, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 12 },
  value: { fontSize: 30, fontWeight: '800', letterSpacing: -1 },
  label: { fontSize: 13, fontWeight: '600', marginTop: 0 },
  note: { fontSize: 11, marginTop: 2 },
});

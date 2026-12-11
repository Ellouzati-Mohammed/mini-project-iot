import { StyleSheet, Text, View } from 'react-native';

import type { BarrierState, GlobalState } from '../data/parkingData';
import { useTheme } from '../theme';
import { BarrierGraphic } from './BarrierGraphic';

type StatusPanelProps = {
  barrier: BarrierState;
  global: GlobalState;
  freeCount: number;
  total: number;
};

/** Zone d'état des actionneurs : barrière (servo) + voyants globaux (LED rouge/verte). */
export function StatusPanel({ barrier, global, freeCount, total }: StatusPanelProps) {
  const t = useTheme();

  const barrierColor = barrier === 'Ouverte' ? t.good : barrier === 'Fermée' ? t.bad : t.neutral;
  const globalColor = global === 'Complet' ? t.bad : global === 'Non complet' ? t.good : t.neutral;
  const globalTitle = global === 'Complet' ? 'Complet' : global === 'Non complet' ? 'Disponible' : 'Inconnu';
  const globalSub =
    global === 'Inconnu' || total === 0
      ? 'En attente des capteurs'
      : global === 'Complet'
        ? 'Aucune place libre'
        : `${freeCount} place${freeCount > 1 ? 's' : ''} libre${freeCount > 1 ? 's' : ''} sur ${total}`;

  return (
    <View style={styles.row}>
      <View
        style={[styles.tile, { backgroundColor: t.surface, borderColor: t.border }]}
        accessibilityLabel={`Barrière : ${barrier}`}>
        <Text style={[styles.kicker, { color: t.textMuted }]}>BARRIÈRE</Text>
        <View style={styles.graphic}>
          <BarrierGraphic open={barrier === 'Ouverte'} unknown={barrier === 'Inconnue'} />
        </View>
        <Text style={[styles.value, { color: barrierColor }]}>{barrier}</Text>
      </View>

      <View
        style={[styles.tile, { backgroundColor: t.surface, borderColor: t.border }]}
        accessibilityLabel={`État du parking : ${globalTitle}. ${globalSub}`}>
        <Text style={[styles.kicker, { color: t.textMuted }]}>ÉTAT DU PARKING</Text>
        <View style={styles.graphic}>
          <View style={styles.leds}>
            <Led on={global === 'Complet'} color={t.bad} off={t.border} />
            <Led on={global === 'Non complet'} color={t.good} off={t.border} />
          </View>
        </View>
        <Text style={[styles.value, { color: globalColor }]}>{globalTitle}</Text>
        <Text style={[styles.sub, { color: t.textMuted }]} numberOfLines={2}>
          {globalSub}
        </Text>
      </View>
    </View>
  );
}

function Led({ on, color, off }: { on: boolean; color: string; off: string }) {
  return (
    <View
      style={[
        styles.led,
        { backgroundColor: on ? color : off },
        on && { shadowColor: color, shadowOpacity: 0.7, shadowRadius: 10, shadowOffset: { width: 0, height: 0 }, elevation: 6 },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  tile: { flex: 1, borderRadius: 18, borderWidth: 1, padding: 14, alignItems: 'center' },
  kicker: { alignSelf: 'flex-start', fontSize: 11, fontWeight: '700', letterSpacing: 0.8 },
  graphic: { height: 84, alignItems: 'center', justifyContent: 'center' },
  leds: { flexDirection: 'row', gap: 16 },
  led: { width: 30, height: 30, borderRadius: 15 },
  value: { fontSize: 18, fontWeight: '800' },
  sub: { fontSize: 12, marginTop: 2, textAlign: 'center' },
});

import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import type { BarrierState, CommandState, ConnectionStatus, GlobalState } from '../data/parkingData';
import { useTheme } from '../theme';

type Props = {
  status: ConnectionStatus;
  barrier: BarrierState;
  command: CommandState;
  global: GlobalState; 
  onPress: () => void;
};

/** Remplace l'ancien bouton de simulation : ouverture manuelle de la barrière à distance. */
export function OpenBarrierButton({ status, barrier, command, global, onPress }: Props) {
  const t = useTheme();
  const offline = status !== 'open';
  const pending = command === 'pending';
  const alreadyOpen = barrier === 'Ouverte';
  const disabled = offline || pending || alreadyOpen;
  const full = global === 'Complet';


  const label = offline
    ? 'Hors connexion'
    : pending
      ? 'Ouverture en cours…'
      : alreadyOpen
        ? 'Barrière ouverte'
        : full
          ? 'Ouvrir quand même'        
          : 'Ouvrir la barrière';

  const bg = alreadyOpen && !offline ? t.good : disabled ? t.neutral : full ? t.warn : t.primary;

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled, busy: pending }}
        disabled={disabled}
        onPress={onPress}
        style={({ pressed }) => [styles.button, { backgroundColor: bg, opacity: disabled && !alreadyOpen ? 0.55 : pressed ? 0.85 : 1 }]}>
        {pending ? <ActivityIndicator color={t.onPrimary} /> : null}
        <Text style={[styles.text, { color: t.onPrimary }]}>{label}</Text>
      </Pressable>
      {command === 'failed' ? (
        <Text style={[styles.error, { color: t.bad }]} accessibilityLiveRegion="polite">
          {offline
            ? 'Commande non envoyée : le serveur est injoignable.'
            : 'La barrière n’a pas confirmé l’ouverture. Réessayez.'}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  button: { minHeight: 56, borderRadius: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 16 },
  text: { fontSize: 17, fontWeight: '800' },
  error: { fontSize: 13, textAlign: 'center', fontWeight: '600' },
});

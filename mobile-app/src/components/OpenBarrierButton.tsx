import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import type { BarrierState, CommandState, ConnectionStatus, GlobalState } from '../data/parkingData';
import { useTheme } from '../theme';

type Props = {
  status: ConnectionStatus;
  barrier: BarrierState;
  command: CommandState;
  global: GlobalState; 
  onPress: () => void;
  onClose: () => void;
};

/** Remplace l'ancien bouton de simulation : ouverture manuelle de la barrière à distance. */

export function OpenBarrierButton({
  status,
  barrier,
  command,
  global,
  onPress,
  onClose,
}: Props) {
  const t = useTheme();

  const offline = status !== 'open';
  const pending = command === 'pending';
  const alreadyOpen = barrier === 'Ouverte';
  const disabled = offline || pending;
  const full = global === 'Complet';

  const label = offline
    ? 'Hors connexion'
    : pending
      ? 'Commande en cours…'
      : alreadyOpen
        ? 'Fermer la barrière'
        : full
          ? 'Ouvrir quand même'
          : 'Ouvrir la barrière';

  const bg = alreadyOpen && !offline
    ? t.warn
    : disabled
      ? t.neutral
      : full
        ? t.warn
        : t.primary;

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ disabled, busy: pending }}
        disabled={disabled}
        onPress={alreadyOpen ? onClose : onPress}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: bg,
            opacity: disabled ? 0.55 : pressed ? 0.85 : 1,
          },
        ]}
      >
        {pending ? <ActivityIndicator color={t.onPrimary} /> : null}
        <Text style={[styles.text, { color: t.onPrimary }]}>
          {label}
        </Text>
      </Pressable>

      {command === 'failed' ? (
        <Text style={[styles.error, { color: t.bad }]}>
          Impossible d'envoyer la commande à la barrière. Réessayez.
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

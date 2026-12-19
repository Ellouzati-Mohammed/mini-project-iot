import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import type {
  BarrierState,
  CommandState,
  ConnectionStatus,
  GlobalState,
} from '../data/parkingData';

import { useTheme } from '../theme';

type Props = {
  status: ConnectionStatus;
  barrier: BarrierState;
  command: CommandState;
  global: GlobalState;
  onPress: () => void;
  onClose: () => void;
};

const COOLDOWN_MS = 3000;

export function OpenBarrierButton({
  status,
  barrier,
  command,
  global,
  onPress,
  onClose,
}: Props) {
  const t = useTheme();

  const [cooldown, setCooldown] = useState(false);

  useEffect(() => {
    if (!cooldown) return;

    const timer = setTimeout(() => {
      setCooldown(false);
    }, COOLDOWN_MS);

    return () => clearTimeout(timer);
  }, [cooldown]);

  const offline = status !== 'open';
  const pending = command === 'pending';
  const alreadyOpen = barrier === 'Ouverte';
  const full = global === 'Complet';

  const disabled = offline || pending || cooldown;

  const label = offline
    ? 'Hors connexion'
    : pending
      ? 'Commande en cours…'
      : cooldown
        ? 'Veuillez patienter…'
        : alreadyOpen
          ? 'Fermer la barrière'
          : full
            ? 'Ouvrir quand même'
            : 'Ouvrir la barrière';

  const bg = disabled
  ? t.neutral
  : alreadyOpen
    ? t.warn
    : full
      ? t.warn
      : t.primary;

  const handlePress = () => {
    if (disabled) return;

    setCooldown(true);

    if (alreadyOpen) {
      onClose();
    } else {
      onPress();
    }
  };

  return (
    <View style={styles.wrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{
          disabled,
          busy: pending,
        }}
        disabled={disabled}
        onPress={handlePress}
        style={({ pressed }) => [
          styles.button,
          {
            backgroundColor: bg,
            opacity: disabled ? 0.55 : pressed ? 0.85 : 1,
          },
        ]}
      >
        {pending ? (
          <ActivityIndicator color={t.onPrimary} />
        ) : null}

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
  wrap: {
    gap: 8,
  },
  button: {
    minHeight: 56,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  text: {
    fontSize: 17,
    fontWeight: '800',
  },
  error: {
    fontSize: 13,
    textAlign: 'center',
    fontWeight: '600',
  },
});
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';

type Props = {
  visible: boolean;
  onCancel: () => void;
  onConfirm: (motif: 'sortie' | 'urgence') => void;
};

export function ConfirmOpenModal({ visible, onCancel, onConfirm }: Props) {
  const t = useTheme();
  return (
    <Modal transparent animationType="fade" visible={visible} onRequestClose={onCancel}>
      <View style={styles.backdrop}>
        <View style={[styles.card, { backgroundColor: t.surface, borderColor: t.border }]}>
          <Text style={[styles.title, { color: t.text }]}>Le parking est complet</Text>
          <Text style={[styles.body, { color: t.textMuted }]}>
            Aucune place n’est libre. Pourquoi ouvrir la barrière ?
          </Text>
          <View style={styles.row}>
            <Pressable accessibilityRole="button" onPress={onCancel}
              style={[styles.btn, { backgroundColor: t.neutralBg }]}>
              <Text style={[styles.btnText, { color: t.text }]}>Annuler</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => onConfirm('sortie')}
              style={[styles.btn, { backgroundColor: t.warn }]}>
              <Text style={[styles.btnText, { color: '#1A1200' }]}>Sortie</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => onConfirm('urgence')}
              style={[styles.btn, { backgroundColor: t.warn }]}>
              <Text style={[styles.btnText, { color: '#1A1200' }]}>Urgence</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  card: { borderRadius: 20, borderWidth: 1, padding: 20, gap: 10 },
  title: { fontSize: 18, fontWeight: '800' },
  body: { fontSize: 14, lineHeight: 20 },
  row: { flexDirection: 'row', gap: 10, marginTop: 8 },
  btn: { flex: 1, minHeight: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16, fontWeight: '800' },
});
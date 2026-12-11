import { StyleSheet, TextInput } from 'react-native';

import { useTheme } from '../theme';

type SearchBarProps = {
  value: string;
  onChangeText: (value: string) => void;
};

export function SearchBar({ value, onChangeText }: SearchBarProps) {
  const t = useTheme();
  return (
    <TextInput
      accessibilityLabel="Rechercher une place"
      autoCapitalize="none"
      autoCorrect={false}
      clearButtonMode="while-editing"
      onChangeText={onChangeText}
      placeholder="Rechercher une place (ex. P1, libre)…"
      placeholderTextColor={t.textFaint}
      style={[styles.input, { backgroundColor: t.surface, borderColor: t.border, color: t.text }]}
      value={value}
    />
  );
}

const styles = StyleSheet.create({
  input: { borderRadius: 14, borderWidth: 1, fontSize: 16, marginBottom: 14, paddingHorizontal: 14, paddingVertical: 12 },
});

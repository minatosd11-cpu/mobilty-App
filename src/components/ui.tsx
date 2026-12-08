import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import safety from '../content/safety.json';

export const colors = {
  bg: '#05070d',
  panel: 'rgba(16, 28, 52, 0.92)',
  border: '#3aa8ff',
  text: '#e6f1ff',
  muted: '#8aa0bf',
  accent: '#3aa8ff',
  danger: '#ff5a6a',
  warn: '#ffc857',
};

/** Full screen with the System-window panel look and the disclaimer at the bottom. */
export function Screen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <View style={styles.panel}>
          <Text style={styles.header}>[SYSTEM] {title}</Text>
          {children}
        </View>
        <Text style={styles.disclaimer}>{safety.disclaimer}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

export function Body({ children, tone }: { children: ReactNode; tone?: 'danger' | 'warn' | 'muted' }) {
  return <Text style={[styles.body, tone && { color: colors[tone] }]}>{children}</Text>;
}

export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
}: {
  label: string;
  onPress: () => void;
  kind?: 'primary' | 'secondary';
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.button, kind === 'secondary' && styles.secondary, disabled && { opacity: 0.4 }]}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

/** A yes/no question row. */
export function YesNo({ text, value, onChange }: { text: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.body, { flex: 1 }]}>{text}</Text>
      <Chip label="No" selected={!value} onPress={() => onChange(false)} />
      <Chip label="Yes" selected={value} onPress={() => onChange(true)} />
    </View>
  );
}

export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={[styles.chip, selected && styles.chipOn]}>
      <Text style={[styles.chipText, selected && { color: colors.bg }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 16, gap: 12 },
  panel: {
    backgroundColor: colors.panel,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 8,
    padding: 16,
    gap: 12,
  },
  header: { color: colors.accent, fontFamily: 'monospace', fontSize: 16, fontWeight: '700' },
  body: { color: colors.text, fontSize: 16, lineHeight: 22 },
  disclaimer: { color: colors.muted, fontSize: 12, textAlign: 'center' },
  button: { backgroundColor: colors.accent, borderRadius: 6, padding: 14, alignItems: 'center' },
  secondary: { backgroundColor: 'transparent', borderColor: colors.accent, borderWidth: 1 },
  buttonText: { color: colors.text, fontWeight: '700', fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chip: { borderColor: colors.accent, borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 },
  chipOn: { backgroundColor: colors.accent },
  chipText: { color: colors.text, fontWeight: '600' },
});

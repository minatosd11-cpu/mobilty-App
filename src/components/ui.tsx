import type { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { loot } from '../content';
import safety from '../content/safety.json';
import { usePlayer } from '../state/player';

export const colors = {
  bg: '#05070d',
  panel: 'rgba(16, 28, 52, 0.92)',
  border: '#3aa8ff',
  text: '#e6f1ff',
  muted: '#8aa0bf',
  accent: '#3aa8ff',
  danger: '#ff5a6a',
  warn: '#ffc857',
  good: '#3fe0a0',
};

/** The colour of the chosen System window. */
export function useAccent() {
  const { theme } = usePlayer().settings;
  return loot.find((l) => l.id === theme)?.color ?? colors.accent;
}

/** Game wording, or plain wording in calm mode. */
export function useWords() {
  const { calm } = usePlayer().settings;
  return (game: string, plain: string) => (calm ? plain : game);
}

/** Full screen with one System window per group and the disclaimer at the bottom. */
export function Screen({ title, children, bare }: { title: string; children: ReactNode; bare?: boolean }) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        {bare ? children : <Panel title={title}>{children}</Panel>}
        <Text style={styles.disclaimer}>{safety.disclaimer}</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

export function Panel({ title, right, children, tone }: { title?: string; right?: string; children: ReactNode; tone?: 'warn' | 'danger' }) {
  const accent = useAccent();
  const line = tone ? colors[tone] : accent;
  const say = useWords();
  return (
    <View style={[styles.panel, { borderColor: line, boxShadow: `0 0 14px ${line}33` }]}>
      {(['tl', 'tr', 'bl', 'br'] as const).map((c) => (
        <View key={c} style={[styles.corner, styles[c], { borderColor: line }]} />
      ))}
      {title && (
        <View style={styles.titleRow}>
          <Text accessibilityRole="header" style={[styles.header, { color: line, flex: 1 }]}>
            {say(`[SYSTEM] ${title}`, title)}
          </Text>
          {right && <Text style={[styles.header, { color: colors.muted }]}>{right}</Text>}
        </View>
      )}
      {children}
    </View>
  );
}

export function Body({ children, tone, bold }: { children: ReactNode; tone?: 'danger' | 'warn' | 'muted' | 'good'; bold?: boolean }) {
  return <Text style={[styles.body, tone && { color: colors[tone] }, bold && { fontWeight: '700' }]}>{children}</Text>;
}

export function Small({ children, tone = 'muted' }: { children: ReactNode; tone?: 'danger' | 'warn' | 'muted' | 'good' }) {
  return <Text style={[styles.small, { color: colors[tone] }]}>{children}</Text>;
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
  const accent = useAccent();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: accent },
        kind === 'secondary' && { backgroundColor: 'transparent', borderColor: accent, borderWidth: 1 },
        (disabled || pressed) && { opacity: disabled ? 0.4 : 0.75 },
      ]}
    >
      <Text style={[styles.buttonText, kind === 'secondary' && { color: colors.text }]}>{label}</Text>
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
  const accent = useAccent();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, { borderColor: accent }, selected && { backgroundColor: accent }]}
    >
      <Text style={[styles.chipText, selected && { color: colors.bg }]}>{label}</Text>
    </Pressable>
  );
}

export function Row({ children, wrap }: { children: ReactNode; wrap?: boolean }) {
  return <View style={[styles.row, wrap && { flexWrap: 'wrap' }]}>{children}</View>;
}

/** 0 to 10 pain buttons. */
export function PainPicker({ value, onChange }: { value: number | null; onChange: (v: number) => void }) {
  return (
    <Row wrap>
      {Array.from({ length: 11 }, (_, s) => (
        <Chip key={s} label={String(s)} selected={value === s} onPress={() => onChange(s)} />
      ))}
    </Row>
  );
}

export function Bar({ label, value, max, text }: { label: string; value: number; max: number; text?: string }) {
  const accent = useAccent();
  return (
    <View style={styles.row} accessibilityLabel={`${label} ${text ?? value}`}>
      <Text style={styles.barLabel}>{label}</Text>
      <View style={styles.track}>
        <View style={{ width: `${Math.min(100, (100 * value) / max)}%`, height: '100%', backgroundColor: accent, borderRadius: 4 }} />
      </View>
      <Text style={styles.barValue}>{text ?? value}</Text>
    </View>
  );
}

export function Back({ onPress, label = '‹ Back' }: { onPress: () => void; label?: string }) {
  const accent = useAccent();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={12} style={{ alignSelf: 'flex-start', paddingVertical: 4 }}>
      <Text style={{ color: accent, fontSize: 16, fontWeight: '600' }}>{label}</Text>
    </Pressable>
  );
}

/** Red-flag list, shown at onboarding answers and whenever pain is 7 or more. */
export function RedFlagList({ onYes }: { onYes: () => void }) {
  return (
    <>
      <Body tone="danger">That is a high score. Do you have any of these?</Body>
      {safety.redFlags.map((f) => (
        <Body key={f.id} tone="danger">
          • {f.text}
        </Body>
      ))}
      <Body tone="danger">If yes: {safety.redFlagStop}</Body>
      <Button label="I have one of these" onPress={onYes} />
    </>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  scroll: { padding: 16, gap: 14, width: '100%', maxWidth: 560, alignSelf: 'center' },
  panel: { backgroundColor: colors.panel, borderWidth: 1, borderRadius: 4, padding: 16, gap: 12 },
  corner: { position: 'absolute', width: 12, height: 12 },
  tl: { top: -2, left: -2, borderTopWidth: 3, borderLeftWidth: 3 },
  tr: { top: -2, right: -2, borderTopWidth: 3, borderRightWidth: 3 },
  bl: { bottom: -2, left: -2, borderBottomWidth: 3, borderLeftWidth: 3 },
  br: { bottom: -2, right: -2, borderBottomWidth: 3, borderRightWidth: 3 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  header: { fontFamily: 'monospace', fontSize: 16, fontWeight: '700' },
  body: { color: colors.text, fontSize: 16, lineHeight: 22 },
  small: { fontSize: 13, lineHeight: 18 },
  disclaimer: { color: colors.muted, fontSize: 12, textAlign: 'center', paddingBottom: 12 },
  button: { borderRadius: 4, padding: 14, alignItems: 'center' },
  buttonText: { color: colors.bg, fontWeight: '700', fontSize: 16 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chip: { borderWidth: 1, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8, minWidth: 40, alignItems: 'center' },
  chipText: { color: colors.text, fontWeight: '600' },
  track: { flex: 1, height: 8, backgroundColor: '#22314f', borderRadius: 4, overflow: 'hidden' },
  barLabel: { color: colors.muted, fontFamily: 'monospace', width: 42, fontSize: 14 },
  barValue: { color: colors.text, fontFamily: 'monospace', minWidth: 36, textAlign: 'right', fontSize: 14 },
});

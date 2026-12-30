import { Text, View, StyleSheet } from 'react-native';

import { colors, radius } from '@/theme/tokens';

type PillTone = 'success' | 'warning' | 'danger' | 'info';

interface PillProps {
  label: string;
  tone?: PillTone;
}

const toneStyles = {
  success: { background: colors.successLight, text: colors.success },
  warning: { background: colors.warningLight, text: colors.warning },
  danger: { background: colors.dangerLight, text: colors.danger },
  info: { background: colors.primaryLight, text: colors.primary },
} as const;

export function Pill({ label, tone = 'info' }: PillProps) {
  const toneStyle = toneStyles[tone];
  return (
    <View style={[styles.pill, { backgroundColor: toneStyle.background }]}>
      <Text style={[styles.label, { color: toneStyle.text }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius.full,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  label: {
    fontSize: 11,
    fontWeight: '700',
  },
});

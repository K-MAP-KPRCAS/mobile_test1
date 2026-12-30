import { StyleSheet, Text, View, type ViewProps } from 'react-native';

import { colors, radius, spacing } from '@/theme/tokens';

interface CardProps extends ViewProps {
  title?: string;
  subtitle?: string;
}

export function Card({ title, subtitle, style, children, ...props }: CardProps) {
  return (
    <View style={[styles.card, style]} {...props}>
      {title ? (
        <View style={styles.heading}>
          <Text style={styles.title}>{title}</Text>
          {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
        </View>
      ) : null}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.sm,
  },
  title: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.textPrimary,
  },
  heading: {
    gap: 2,
  },
  subtitle: {
    fontSize: 12,
    color: colors.textSecondary,
  },
});

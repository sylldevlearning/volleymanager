import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from './Text';
import { Minus, Plus } from 'lucide-react-native';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { spacing, radius } from '../../theme/tokens';

// Form rows shared by the setup screens (arbitrage, tournament)

export function Stepper({
  label, value, onChange, min = 0, max = 99, step = 1,
}: { label: string; value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number }) {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.stepperRow}>
      <Text style={styles.stepperLabel}>{label}</Text>
      <View style={styles.stepperControls}>
        <Pressable
          style={[styles.stepperBtn, value <= min && styles.stepperBtnDisabled]}
          onPress={() => onChange(Math.max(min, value - step))}
          disabled={value <= min}
          accessibilityRole="button"
        >
          <Minus size={16} color={value <= min ? colors.textMuted : colors.textPrimary} />
        </Pressable>
        <Text style={styles.stepperValue}>{value}</Text>
        <Pressable
          style={[styles.stepperBtn, value >= max && styles.stepperBtnDisabled]}
          onPress={() => onChange(Math.min(max, value + step))}
          disabled={value >= max}
          accessibilityRole="button"
        >
          <Plus size={16} color={value >= max ? colors.textMuted : colors.textPrimary} />
        </Pressable>
      </View>
    </View>
  );
}

export function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable style={styles.toggleRow} onPress={() => onChange(!value)} accessibilityRole="switch" accessibilityState={{ checked: value }}>
      <Text style={styles.stepperLabel}>{label}</Text>
      <View style={[styles.toggleTrack, value && styles.toggleTrackActive]}>
        <View style={[styles.toggleThumb, value && styles.toggleThumbActive]} />
      </View>
    </Pressable>
  );
}

export function FormField({ label, required, children }: { label: string; required?: boolean; children: ReactNode }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>
        {label}
        {required && <Text style={styles.required}> *</Text>}
      </Text>
      {children}
    </View>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  field: { marginBottom: spacing[5] },
  fieldLabel: {
    fontSize: font.label, fontFamily: 'Inter_600SemiBold', color: a.textSecondary,
    marginBottom: spacing[2], textTransform: 'uppercase', letterSpacing: 0.5,
  },
  required: { color: a.color },
  stepperRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: spacing[3], borderBottomWidth: 1, borderBottomColor: a.backgroundElevated,
  },
  stepperLabel: { flex: 1, fontSize: font.body, fontFamily: 'Inter_500Medium', color: a.textPrimary, paddingRight: spacing[3] },
  stepperControls: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  stepperBtn: {
    width: 32, height: 32, borderRadius: radius[2],
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: a.backgroundSurface, borderWidth: 1, borderColor: a.backgroundElevated,
  },
  stepperBtnDisabled: { opacity: 0.4 },
  stepperValue: { fontSize: font.body, fontFamily: 'Inter_700Bold', color: a.textPrimary, minWidth: 32, textAlign: 'center' },
  toggleRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingVertical: spacing[3], borderBottomWidth: 1, borderBottomColor: a.backgroundElevated,
  },
  toggleTrack: {
    width: 44, height: 26, borderRadius: radius[4], backgroundColor: a.backgroundElevated,
    padding: spacing[1], justifyContent: 'center',
  },
  toggleTrackActive: { backgroundColor: a.fill },
  toggleThumb: { width: 20, height: 20, borderRadius: radius[3], backgroundColor: '#fff', alignSelf: 'flex-start' },
  toggleThumbActive: { alignSelf: 'flex-end' },
});

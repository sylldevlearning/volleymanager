import { useState } from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  Pressable,
  Alert,
} from 'react-native';
import { Text, TextInput } from '../../src/components/ui/Text';
import { KeyboardAvoider } from '../../src/components/ui/KeyboardAvoider';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { createTeam } from '../../src/services/teamService';
import { jerseyColors, spacing, radius, readableWidth, SCREEN_EDGES } from '../../src/theme/tokens';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../src/theme/useAppTheme';
import { font } from '../../src/theme/typography';
import { Button } from '../../src/components/ui/Button';

const PRESET_COLORS: readonly string[] = jerseyColors;

export default function NewTeamScreen() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const router = useRouter();
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [color, setColor] = useState(PRESET_COLORS[0]);
  const [loading, setLoading] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) {
      Alert.alert(t('common.error'), t('team.nameRequired'));
      return;
    }
    setLoading(true);
    try {
      const team = await createTeam({
        name: name.trim(),
        shortName: shortName.trim() || null,
        logoUri: null,
        color,
      });
      router.replace(`/team/${team.id}`);
    } catch (e) {
      Alert.alert(t('common.error'), String(e));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={SCREEN_EDGES}>
      <KeyboardAvoider>
      <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
        <FormField label={t('team.name')} required>
          <TextInput
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="Ex: Volley Club Paris"
            placeholderTextColor={colors.textMuted}
            maxLength={60}
            autoFocus
            accessibilityLabel={t('team.name')}
          />
        </FormField>

        <FormField label={t('team.shortName')}>
          <TextInput
            style={styles.input}
            value={shortName}
            onChangeText={setShortName}
            placeholder="Ex: VCP"
            placeholderTextColor={colors.textMuted}
            maxLength={6}
            autoCapitalize="characters"
            accessibilityLabel={t('team.shortName')}
          />
        </FormField>

        <FormField label={t('team.color')}>
          <View style={styles.colorGrid}>
            {PRESET_COLORS.map((c) => (
              <Pressable
                key={c}
                style={[styles.colorSwatch, { backgroundColor: c }, color === c && styles.colorSwatchActive]}
                onPress={() => setColor(c)}
                accessibilityLabel={c}
                accessibilityRole="radio"
                accessibilityState={{ selected: color === c }}
              />
            ))}
          </View>
        </FormField>

        <Button label={t('common.save')} onPress={handleSave} loading={loading} size="lg" style={styles.saveButton} />
      </ScrollView>
      </KeyboardAvoider>
    </SafeAreaView>
  );
}

function FormField({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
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
  container: { flex: 1, backgroundColor: a.background },
  scroll: { ...readableWidth, padding: spacing[5], gap: 0, paddingBottom: spacing[10] },
  field: { marginBottom: spacing[5] },
  fieldLabel: {
    fontSize: font.label,
    fontFamily: 'Inter_600SemiBold',
    color: a.textSecondary,
    marginBottom: spacing[2],
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  required: { color: a.color },
  input: {
    backgroundColor: a.backgroundSurface,
    borderWidth: 1,
    borderColor: a.backgroundElevated,
    borderRadius: radius[3],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    fontSize: font.body,
    fontFamily: 'Inter_400Regular',
    color: a.textPrimary,
  },
  colorGrid: { flexDirection: 'row', gap: spacing[3], flexWrap: 'wrap' },
  colorSwatch: {
    width: 44,
    height: 44,
    borderRadius: radius[6],
    borderWidth: 3,
    borderColor: 'transparent',
  },
  colorSwatchActive: {
    borderColor: a.textPrimary,
    transform: [{ scale: 1.1 }],
  },
  saveButton: { marginTop: spacing[3] },
});

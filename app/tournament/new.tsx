import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../src/components/ui/Text';
import { Stack, useNavigation, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { InfoTooltip } from '../../src/components/ui/InfoTooltip';
import { DetailsStep, FormatStep, SummaryStep, TeamsStep } from '../../src/components/tournament/WizardSteps';
import {
  applyTemplate,
  initialWizardState,
  previewTournament,
  routeAfterCreate,
  templatePayload,
  toCreateInput,
  validateStep,
  type CreateMode,
  type WizardError,
  type WizardState,
  type WizardStep,
} from '../../src/features/tournament/wizard';
import {
  createTournament,
  deleteTemplate,
  getTemplates,
  saveTemplate,
} from '../../src/services/tournamentService';
import type { TournamentTemplate } from '../../src/models/tournament';
import { useThemedStyles, type AppTheme } from '../../src/theme/useAppTheme';
import { font } from '../../src/theme/typography';
import { spacing, radius, readableWidth } from '../../src/theme/tokens';
import { Button } from '../../src/components/ui/Button';

const newSeed = () => Math.floor(Math.random() * 2 ** 31);

export default function NewTournamentScreen() {
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const router = useRouter();
  const navigation = useNavigation();
  const [initial] = useState<WizardState>(() =>
    initialWizardState(new Date(), newSeed(), (n) => t('tournament.wizard.teamNumber', { n })));
  const [state, setState] = useState<WizardState>(initial);
  const [step, setStep] = useState<WizardStep>(1);
  const [errors, setErrors] = useState<WizardError[]>([]);
  const [templates, setTemplates] = useState<TournamentTemplate[]>([]);
  /** Button being processed at the last step */
  const [creating, setCreating] = useState<CreateMode | null>(null);
  const scrollRef = useRef<ScrollView>(null);
  const created = useRef(false);
  // Anything changed from the suggested setup
  const dirty = state !== initial;

  useEffect(() => { getTemplates().then(setTemplates); }, []);

  // Leaving with something typed asks first
  useEffect(() => navigation.addListener('beforeRemove', (e) => {
    if (created.current || !dirty) return;
    e.preventDefault();
    Alert.alert(t('tournament.wizard.leaveTitle'), t('tournament.wizard.leaveMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('tournament.wizard.leave'), style: 'destructive', onPress: () => navigation.dispatch(e.data.action) },
    ]);
  }), [navigation, dirty, t]);

  const preview = useMemo(() => (step === 4 ? previewTournament(state) : null), [step, state]);

  function update(next: WizardState) {
    setState(next);
    if (errors.length) setErrors([]);
  }

  function goTo(next: WizardStep) {
    setErrors([]);
    setStep(next);
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }

  function handleNext() {
    const found = validateStep(state, step);
    if (found.length > 0) {
      setErrors(found);
      return;
    }
    if (step < 4) goTo((step + 1) as WizardStep);
  }

  async function handleCreate(mode: CreateMode) {
    if (creating) return;
    const found = validateStep(state, 4);
    if (found.length > 0) {
      setErrors(found);
      return;
    }
    setCreating(mode);
    try {
      const bundle = await createTournament(toCreateInput(state));
      created.current = true;
      const route = routeAfterCreate(mode, bundle.tournament.id);
      // "Créer et lancer": the wizard is replaced by the tournament (back goes to the list)
      if (route) router.replace(route as never);
      else router.back();
    } catch (e) {
      Alert.alert(t('common.error'), String(e));
    } finally {
      setCreating(null);
    }
  }

  function handleApplyTemplate(template: TournamentTemplate) {
    update(applyTemplate(state, template.payload));
    Alert.alert(t('tournament.wizard.templateApplied', { name: template.name }));
  }

  function handleDeleteTemplate(template: TournamentTemplate) {
    Alert.alert(t('tournament.wizard.deleteTemplateTitle'), t('tournament.wizard.deleteTemplateMessage', { name: template.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          await deleteTemplate(template.id);
          setTemplates(await getTemplates());
        },
      },
    ]);
  }

  async function handleSaveTemplate(name: string) {
    await saveTemplate(name, templatePayload(state));
    setTemplates(await getTemplates());
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Stack.Screen options={{ headerRight: () => <InfoTooltip textKey="help.tournamentWizard" /> }} />
      <View style={styles.progress}>
        <View style={styles.progressBar}>
          {[1, 2, 3, 4].map((s) => <View key={s} style={[styles.progressSegment, s <= step && styles.progressSegmentDone]} />)}
        </View>
        <Text style={styles.progressText}>
          {t('tournament.wizard.stepOf', { step })} · {t(`tournament.wizard.step${step}`)}
        </Text>
      </View>

      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scrollRef} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          {step === 1 && (
            <DetailsStep state={state} onChange={update} templates={templates}
              onApplyTemplate={handleApplyTemplate} onDeleteTemplate={handleDeleteTemplate} />
          )}
          {step === 2 && <FormatStep state={state} onChange={update} />}
          {step === 3 && <TeamsStep state={state} onChange={update} />}
          {step === 4 && preview && (
            <SummaryStep state={state} onChange={update} preview={preview}
              onRedraw={() => update({ ...state, seed: newSeed() })} onSaveTemplate={handleSaveTemplate} />
          )}
        </ScrollView>

        {errors.length > 0 && (
          <View style={styles.errors}>
            <Text style={styles.errorsTitle}>{t('tournament.wizard.fixErrors')}</Text>
            {errors.map((code) => <Text key={code} style={styles.errorText}>• {t(`tournament.errors.${code}`)}</Text>)}
          </View>
        )}

        <View style={styles.footer}>
          {step > 1 && (
            <Button label={t('common.back')} variant="outline" size="lg" onPress={() => goTo((step - 1) as WizardStep)} />
          )}
          {step < 4 ? (
            <Button label={t('common.next')} onPress={handleNext} size="lg" style={styles.nextButton} />
          ) : (
            <Pressable
              style={({ pressed }) => [styles.laterButton, pressed && styles.pressed, !!creating && styles.disabled]}
              onPress={() => handleCreate('later')}
              disabled={!!creating}
              accessibilityRole="button"
            >
              <Text style={styles.laterText} numberOfLines={2}>
                {creating === 'later' ? t('tournament.wizard.creating') : t('tournament.wizard.saveForLater')}
              </Text>
            </Pressable>
          )}
        </View>
        {step === 4 && (
          <View style={styles.launchRow}>
            <Button
              label={t('tournament.wizard.createAndLaunch')}
              onPress={() => handleCreate('launch')}
              disabled={!!creating}
              loading={creating === 'launch'}
              size="lg"
              style={styles.nextButton}
            />
          </View>
        )}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  flex: { flex: 1 },
  progress: { paddingHorizontal: spacing[4], paddingBottom: spacing[2], gap: spacing[2] },
  progressBar: { flexDirection: 'row', gap: spacing[1] },
  progressSegment: { flex: 1, height: 4, borderRadius: radius[1], backgroundColor: a.backgroundElevated },
  progressSegmentDone: { backgroundColor: a.fill },
  progressText: { fontSize: font.label, fontFamily: 'Inter_600SemiBold', color: a.textSecondary },
  scroll: { ...readableWidth, padding: spacing[4], paddingBottom: spacing[8] },
  errors: { paddingHorizontal: spacing[4], paddingVertical: spacing[3], gap: spacing.half, backgroundColor: 'rgba(248, 81, 73, 0.12)' },
  errorsTitle: { fontSize: font.label, fontFamily: 'Inter_700Bold', color: a.error, marginBottom: spacing.half },
  errorText: { fontSize: font.body, fontFamily: 'Inter_500Medium', color: a.textPrimary, lineHeight: 20 },
  footer: { ...readableWidth, flexDirection: 'row', gap: spacing[2], padding: spacing[4], borderTopWidth: 1, borderTopColor: a.backgroundElevated },
  nextButton: { flex: 1 },
  laterButton: {
    flex: 1, paddingVertical: spacing[4], paddingHorizontal: spacing[3], borderRadius: radius[4], alignItems: 'center', justifyContent: 'center',
    backgroundColor: a.backgroundSurface, borderWidth: 1, borderColor: a.color,
  },
  laterText: { fontSize: font.body, fontFamily: 'Inter_600SemiBold', color: a.textPrimary, textAlign: 'center' },
  launchRow: { flexDirection: 'row', paddingHorizontal: spacing[4], paddingBottom: spacing[4] },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});

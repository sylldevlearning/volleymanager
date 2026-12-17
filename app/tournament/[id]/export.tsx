import { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../../src/components/ui/Text';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import { captureRef } from 'react-native-view-shot';
import { Share2 } from 'lucide-react-native';
import { Chip } from '../../../src/components/tournament/WizardSteps';
import { ExportView } from '../../../src/components/tournament/ExportView';
import { getTournamentBundle, type TournamentBundle } from '../../../src/services/tournamentService';
import {
  buildExportDoc,
  exportFileName,
  exportHtml,
  exportOptions,
  imageExportSize,
  type ExportContent,
  type ExportFormat,
} from '../../../src/features/tournament/exportDoc';
import { palette, spacing, radius, SCREEN_EDGES } from '../../../src/theme/tokens';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../../src/theme/useAppTheme';
import { font } from '../../../src/theme/typography';
import { useOrientation } from '../../../src/hooks/useOrientation';
import { exportLayout } from '../../../src/features/layout/landscapeScreens';

/** Gives the shared file a readable name (mail attachment, Drive…). */
async function renamed(uri: string, name: string): Promise<string> {
  const target = new File(Paths.cache, name);
  if (target.exists) target.delete();
  await new File(uri).move(target);
  return target.uri;
}

/** Export of the tournament: content and format, then the phone's share sheet. */
export default function TournamentExportScreen() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { width, height } = useOrientation();
  const { t, i18n } = useTranslation();
  const lang = i18n.language;
  const [bundle, setBundle] = useState<TournamentBundle | null>(null);
  const [content, setContent] = useState<ExportContent>('planning');
  const [format, setFormat] = useState<ExportFormat>('pdf');
  const [busy, setBusy] = useState(false);
  const previewRef = useRef<ScrollView>(null);
  // Preview size (dp): the image keeps its proportions at a fixed width, and is refused when too tall
  const [previewSize, setContentSize] = useState({ w: 0, h: 0 });
  const size = imageExportSize(previewSize.w, previewSize.h);
  const imageTooTall = format === 'png' && previewSize.h > 0 && size === null;

  useEffect(() => {
    getTournamentBundle(id).then(setBundle);
  }, [id]);

  const options = useMemo(() => (bundle ? exportOptions(bundle, t) : []), [bundle, t]);
  const doc = useMemo(() => (bundle ? buildExportDoc(bundle, content, t, lang) : null), [bundle, content, t, lang]);

  async function share() {
    if (!bundle || !doc || busy) return;
    setBusy(true);
    try {
      if (!(await Sharing.isAvailableAsync())) {
        Alert.alert(t('common.error'), t('tournament.export.unavailable'));
        return;
      }
      const name = exportFileName(bundle, content, t, format);
      let uri: string;
      if (format === 'pdf') {
        // A4 in points
        const printed = await Print.printToFileAsync({ html: exportHtml(doc, lang), width: 595, height: 842 });
        uri = await renamed(printed.uri, name);
      } else {
        if (!size) return;
        const shot = await captureRef(previewRef, {
          format: 'png', quality: 1, result: 'tmpfile', snapshotContentContainer: true,
          width: size.width, height: size.height,
        });
        uri = await renamed(shot, name);
      }
      // The system share sheet: the user picks e-mail, Drive, Quick Share…
      await Sharing.shareAsync(uri, {
        mimeType: format === 'pdf' ? 'application/pdf' : 'image/png',
        UTI: format === 'pdf' ? 'com.adobe.pdf' : 'public.png',
        dialogTitle: name,
      });
    } catch {
      Alert.alert(t('common.error'), t('tournament.export.error'));
    } finally {
      setBusy(false);
    }
  }

  const layout = exportLayout({ width, height });

  if (!bundle || !doc) return <SafeAreaView style={styles.container} edges={SCREEN_EDGES} />;

  const choices = (
    <View style={styles.choices}>
      <Text style={styles.label}>{t('tournament.export.content')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {options.map((o) => <Chip key={o.id} label={o.label} active={content === o.id} onPress={() => setContent(o.id)} />)}
      </ScrollView>
      <Text style={styles.label}>{t('tournament.export.format')}</Text>
      <View style={styles.chips}>
        <Chip label={t('tournament.export.pdf')} active={format === 'pdf'} onPress={() => setFormat('pdf')} />
        <Chip label={t('tournament.export.image')} active={format === 'png'} onPress={() => setFormat('png')} />
      </View>
      <Text style={styles.hint}>{t('tournament.export.hint')}</Text>
      {imageTooTall && <Text style={styles.warning}>{t('tournament.export.imageTooTall')}</Text>}
    </View>
  );

  // Preview — also the image that is shared
  const preview = (
    <ScrollView
      ref={previewRef}
      style={styles.preview}
      contentContainerStyle={styles.previewContent}
      onContentSizeChange={(w, h) => setContentSize({ w, h })}
    >
      <ExportView doc={doc} />
    </ScrollView>
  );

  const footer = (
    <View style={styles.footer}>
      <Pressable
        style={({ pressed }) => [styles.primary, pressed && styles.pressed, (busy || imageTooTall) && styles.disabled]}
        onPress={share}
        disabled={busy || imageTooTall}
        accessibilityRole="button"
      >
        {busy ? (
          <>
            <ActivityIndicator color={colors.onFill} />
            <Text style={styles.primaryText}>{t('tournament.export.preparing')}</Text>
          </>
        ) : (
          <>
            <Share2 size={18} color={colors.onFill} />
            <Text style={styles.primaryText}>{t('tournament.export.share')}</Text>
          </>
        )}
      </Pressable>
    </View>
  );

  // Landscape (640 × 360 phone included): settings and Share in a side column,
  // the preview keeps the full height. Portrait unchanged.
  if (layout.direction === 'row') {
    return (
      <SafeAreaView style={[styles.container, styles.containerRow]} edges={SCREEN_EDGES}>
        <View style={[styles.side, { width: layout.sideWidth }]}>
          <ScrollView>{choices}</ScrollView>
          {footer}
        </View>
        {preview}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={SCREEN_EDGES}>
      {choices}
      {preview}
      {footer}
    </SafeAreaView>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  containerRow: { flexDirection: 'row' },
  side: { borderRightWidth: 1, borderRightColor: a.backgroundElevated },
  choices: { padding: spacing[4], paddingBottom: spacing[2], gap: spacing[2] },
  label: { fontSize: font.label, fontFamily: 'Inter_600SemiBold', color: a.textSecondary },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[2] },
  hint: { fontSize: font.label, fontFamily: 'Inter_400Regular', color: a.textSecondary, lineHeight: 18 },
  warning: { fontSize: font.label, fontFamily: 'Inter_600SemiBold', color: a.warning, lineHeight: 18 },
  preview: { flex: 1, marginHorizontal: spacing[4], borderRadius: radius[3], backgroundColor: palette.white },
  previewContent: { backgroundColor: palette.white },
  footer: { padding: spacing[4], borderTopWidth: 1, borderTopColor: a.backgroundElevated },
  primary: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing[2],
    backgroundColor: a.fill, paddingVertical: spacing[4], borderRadius: radius[4],
  },
  primaryText: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.onFill },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
});

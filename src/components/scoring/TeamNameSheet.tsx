import { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, TextInput } from '../ui/Text';
import { KeyboardAvoider } from '../ui/KeyboardAvoider';
import { X } from 'lucide-react-native';
import { useTranslation } from 'react-i18next';
import { normalizeTeamName, TEAM_NAME_MAX_LENGTH } from '../../features/match/teamRename';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { spacing, radius, CONTENT_MAX_WIDTH } from '../../theme/tokens';
import { Button } from '../ui/Button';
import { MODAL_ORIENTATIONS } from '../../hooks/useOrientation';

interface TeamNameSheetProps {
  visible: boolean;
  /** Current name, prefilled */
  name: string;
  teamColor: string;
  onClose: () => void;
  /** Receives the normalized name */
  onSave: (name: string) => void;
}

/** Quick match: rename a team from the scoring screen (tap on its name). */
export function TeamNameSheet({ visible, name, teamColor, onClose, onSave }: TeamNameSheetProps) {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [value, setValue] = useState(name);
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    if (visible) {
      setValue(name);
      setInvalid(false);
    }
  }, [visible, name]);

  function handleSave() {
    const normalized = normalizeTeamName(value);
    if (normalized === null) {
      setInvalid(true);
      return;
    }
    onSave(normalized);
  }

  return (
    <Modal supportedOrientations={MODAL_ORIENTATIONS} visible={visible} animationType="slide" transparent onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel={t('common.close')} />
        <KeyboardAvoider fill={false} style={styles.kav}>
          <View style={[styles.sheet, { paddingBottom: spacing[8] + insets.bottom }]}>
            <View style={styles.header}>
              <View style={[styles.headerDot, { backgroundColor: teamColor }]} />
              <Text style={styles.title}>{t('referee.renameTeamTitle')}</Text>
              <Pressable
                onPress={onClose}
                style={styles.closeBtn}
                accessibilityRole="button"
                accessibilityLabel={t('common.close')}
              >
                <X size={18} color={colors.textSecondary} />
              </Pressable>
            </View>

            <ScrollView style={styles.body} contentContainerStyle={styles.bodyContent} keyboardShouldPersistTaps="handled">
            <TextInput
              style={styles.input}
              value={value}
              onChangeText={(v) => { setValue(v); setInvalid(false); }}
              maxLength={TEAM_NAME_MAX_LENGTH}
              autoFocus
              selectTextOnFocus
              autoCapitalize="words"
              returnKeyType="done"
              onSubmitEditing={handleSave}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t('referee.renameTeamTitle')}
            />

            {invalid && (
              <Text style={styles.error}>{t('referee.renameTeamInvalid', { max: TEAM_NAME_MAX_LENGTH })}</Text>
            )}

            <View style={styles.actions}>
              <Button label={t('common.cancel')} variant="outline" onPress={onClose} style={styles.button} />
              <Button label={t('common.save')} onPress={handleSave} style={styles.button} />
            </View>
            </ScrollView>
          </View>
        </KeyboardAvoider>
      </View>
    </Modal>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  kav: { width: '100%', maxWidth: CONTENT_MAX_WIDTH, maxHeight: '100%', alignSelf: 'center' },
  body: { flexGrow: 0 },
  bodyContent: { gap: spacing[4] },
  sheet: {
    flexShrink: 1,
    backgroundColor: a.backgroundSurface,
    borderTopLeftRadius: radius[5],
    borderTopRightRadius: radius[5],
    padding: spacing[5],
    paddingBottom: spacing[8],
    gap: spacing[4],
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing[2] },
  headerDot: { width: 12, height: 12, borderRadius: radius[2] },
  title: { flex: 1, fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  closeBtn: { padding: spacing[1] },
  input: {
    backgroundColor: a.backgroundElevated,
    borderRadius: radius[3],
    borderWidth: 1,
    borderColor: a.backgroundHover,
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[3],
    fontSize: font.body,
    fontFamily: 'Inter_500Medium',
    color: a.textPrimary,
  },
  error: { fontSize: font.label, fontFamily: 'Inter_500Medium', color: a.error },
  actions: { flexDirection: 'row', gap: spacing[3] },
  button: { flex: 1 },
});

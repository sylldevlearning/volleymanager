import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../ui/Text';
import { useTranslation } from 'react-i18next';
import { CloudUpload, Cloud, History, LogOut, Trash2 } from 'lucide-react-native';
import { useDriveBackup } from '../../features/backup/useDriveBackup';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { spacing, radius } from '../../theme/tokens';

/** Settings › Google Drive backup (Android only, optional). */
export function DriveBackupSection() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const drive = useDriveBackup();

  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{t('backup.title')}</Text>
      <View style={styles.card}>
        {!drive.account ? (
          <View style={styles.body}>
            <Text style={styles.text}>{t('backup.intro')}</Text>
            <Pressable
              style={({ pressed }) => [styles.primary, (pressed || drive.busy) && styles.dimmed]}
              onPress={drive.connect}
              disabled={drive.busy}
              accessibilityRole="button"
            >
              {drive.busy
                ? <ActivityIndicator color={colors.onFill} size="small" />
                : <Cloud size={18} color={colors.onFill} />}
              <Text style={styles.primaryText}>{t('backup.connect')}</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View style={styles.body}>
              <Text style={styles.text} numberOfLines={1}>{t('backup.account', { email: drive.account })}</Text>
              <Text style={styles.muted}>
                {drive.backup === undefined
                  ? t('backup.checking')
                  : drive.lastBackupLabel
                    ? t('backup.lastBackup', { date: drive.lastBackupLabel })
                    : t('backup.noBackup')}
              </Text>
              <Pressable
                style={({ pressed }) => [styles.primary, (pressed || drive.busy) && styles.dimmed]}
                onPress={drive.backupNow}
                disabled={drive.busy}
                accessibilityRole="button"
              >
                {drive.busy
                  ? <ActivityIndicator color={colors.onFill} size="small" />
                  : <CloudUpload size={18} color={colors.onFill} />}
                <Text style={styles.primaryText}>{t('backup.backupNow')}</Text>
              </Pressable>
              <Text style={styles.note}>{t('backup.notIncluded')}</Text>
            </View>
            {!!drive.backup && (
              <>
                <View style={styles.divider} />
                <Row icon={<History size={20} color={colors.color} />} label={t('backup.restore')} onPress={drive.restore} disabled={drive.busy} />
                <View style={styles.divider} />
                <Row
                  icon={<Trash2 size={20} color={colors.error} />}
                  label={t('backup.deleteOnline')}
                  labelColor={colors.error}
                  onPress={drive.deleteOnline}
                  disabled={drive.busy}
                />
              </>
            )}
            <View style={styles.divider} />
            <Row icon={<LogOut size={20} color={colors.textMuted} />} label={t('backup.disconnect')} onPress={drive.disconnect} disabled={drive.busy} />
          </>
        )}
      </View>
    </View>
  );
}

function Row({ icon, label, labelColor, onPress, disabled }: {
  icon: React.ReactNode;
  label: string;
  labelColor?: string;
  onPress: () => void;
  disabled: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed, disabled && styles.dimmed]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
    >
      {icon}
      <Text style={[styles.rowLabel, labelColor ? { color: labelColor } : null]}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  section: { marginBottom: spacing[5] },
  sectionTitle: {
    fontSize: font.label,
    fontFamily: 'Inter_600SemiBold',
    color: a.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: spacing[2],
    marginLeft: spacing[1],
  },
  card: {
    backgroundColor: a.backgroundSurface,
    borderRadius: radius[4],
    borderWidth: 1,
    borderColor: a.backgroundElevated,
    overflow: 'hidden',
  },
  body: { padding: spacing[4], gap: spacing[2] },
  text: { fontSize: font.body, fontFamily: 'Inter_400Regular', color: a.textPrimary },
  muted: { fontSize: font.label, fontFamily: 'Inter_400Regular', color: a.textSecondary },
  note: { fontSize: font.label, fontFamily: 'Inter_400Regular', color: a.textSecondary },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
    minHeight: 48,
    borderRadius: radius[3],
    backgroundColor: a.fill,
    marginTop: spacing[1],
  },
  primaryText: { fontSize: font.body, fontFamily: 'Inter_700Bold', color: a.onFill },
  dimmed: { opacity: 0.6 },
  divider: { height: 1, backgroundColor: a.backgroundElevated, marginLeft: spacing[3] },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], padding: spacing[4] },
  rowPressed: { backgroundColor: a.backgroundElevated },
  rowLabel: { flex: 1, fontSize: font.body, fontFamily: 'Inter_400Regular', color: a.textPrimary },
});

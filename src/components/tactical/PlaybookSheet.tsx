import React, { useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text, TextInput } from '../ui/Text';
import { KeyboardAvoider } from '../ui/KeyboardAvoider';
import { useTranslation } from 'react-i18next';
import { getAllPlays, savePlay, updatePlay, deletePlay } from '../../features/tactical/tacticalService';
import type { TacticalPlay, PlayerPosition, Arrow, TacticalCategory } from '../../models/tactical';
import type { MatchFormat } from '../../models/match';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { spacing, radius, readableWidth } from '../../theme/tokens';
import { Button } from '../ui/Button';
import { MODAL_ORIENTATIONS } from '../../hooks/useOrientation';

interface PlaybookSheetProps {
  visible: boolean;
  mode: 'load' | 'save';
  format: MatchFormat;
  currentPositions: PlayerPosition[];
  currentArrows: Arrow[];
  currentPlayId: string | null;
  currentPlayName: string | null;
  onLoad: (play: TacticalPlay) => void;
  onClose: () => void;
  onPlayDeleted?: (id: string) => void;
}

const CATEGORIES: { key: TacticalCategory; emoji: string }[] = [
  { key: 'reception', emoji: '🫳' },
  { key: 'attack', emoji: '💥' },
  { key: 'defense', emoji: '🛡' },
  { key: 'coverage', emoji: '⭕' },
  { key: 'serve', emoji: '🏐' },
  { key: 'custom', emoji: '✏️' },
];

export function PlaybookSheet({
  visible,
  mode,
  format,
  currentPositions,
  currentArrows,
  currentPlayId,
  currentPlayName,
  onLoad,
  onClose,
  onPlayDeleted,
}: PlaybookSheetProps) {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [plays, setPlays] = useState<TacticalPlay[]>([]);
  const [saveName, setSaveName] = useState('');
  const [saveCategory, setSaveCategory] = useState<TacticalCategory>('custom');
  const [saving, setSaving] = useState(false);
  const [saveMode, setSaveMode] = useState<'new' | 'update'>('new');

  useEffect(() => {
    if (visible) {
      getAllPlays(format)
        .then((loadedPlays) => {
          setPlays(loadedPlays);
          // Restore category after async load resolves
          if (mode === 'save' && currentPlayId) {
            const existing = loadedPlays.find((p) => p.id === currentPlayId);
            if (existing) setSaveCategory(existing.category);
          }
        })
        .catch(console.error);

      if (mode === 'save' && currentPlayId && currentPlayName) {
        setSaveName(currentPlayName);
        setSaveMode('update');
      } else {
        setSaveName('');
        setSaveMode('new');
      }
    }
  }, [visible, format, mode, currentPlayId, currentPlayName]);

  async function handleSave() {
    if (!saveName.trim()) return;
    setSaving(true);
    try {
      if (saveMode === 'update' && currentPlayId) {
        await updatePlay(currentPlayId, currentPositions, currentArrows, saveName.trim());
      } else {
        await savePlay(saveName.trim(), format, saveCategory, currentPositions, currentArrows);
      }
      onClose();
    } catch (e) {
      console.error(e);
      Alert.alert(t('common.error'), String(e));
    } finally {
      setSaving(false);
    }
  }

  function handleDelete(play: TacticalPlay) {
    if (play.isDefault) return;
    Alert.alert(t('tactical.playbook.deleteConfirm'), play.name, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          await deletePlay(play.id);
          setPlays((prev) => prev.filter((p) => p.id !== play.id));
          onPlayDeleted?.(play.id);
        },
      },
    ]);
  }

  function handleEdit(play: TacticalPlay) {
    // Load the play for editing
    onLoad(play);
    // Switch to save mode will happen after load
    onClose();
  }

  const customPlays = plays;

  return (
    <Modal supportedOrientations={MODAL_ORIENTATIONS}
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      {/* The name field stays above the keyboard; the sheet shrinks and scrolls on a 360 dp phone */}
      <KeyboardAvoider>
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: spacing[8] + insets.bottom }]}>
        <View style={styles.handle} />

        <View style={styles.sheetHeader}>
          <Text style={styles.title}>
            {mode === 'save'
              ? (saveMode === 'update' ? t('tactical.playbook.update') : t('tactical.playbook.save'))
              : t('tactical.playbook.load')}
          </Text>
          {mode === 'save' && currentPlayId && (
            <Pressable
              style={styles.modeToggle}
              onPress={() => setSaveMode((m) => m === 'update' ? 'new' : 'update')}
            >
              <Text style={styles.modeToggleText}>
                {saveMode === 'update' ? t('tactical.playbook.saveAsNew') : t('tactical.playbook.updateCurrent')}
              </Text>
            </Pressable>
          )}
        </View>

        {mode === 'save' ? (
          <ScrollView style={styles.saveScroll} contentContainerStyle={styles.saveForm} keyboardShouldPersistTaps="handled">
            <TextInput
              style={styles.input}
              value={saveName}
              onChangeText={setSaveName}
              placeholder={t('tactical.playbook.name')}
              placeholderTextColor={colors.textMuted}
              maxLength={40}
              autoFocus
            />
            {saveMode === 'new' && (
              <View style={styles.categoryRow}>
                {CATEGORIES.map((cat) => (
                  <Pressable
                    key={cat.key}
                    style={[styles.catChip, saveCategory === cat.key && styles.catChipActive]}
                    onPress={() => setSaveCategory(cat.key)}
                  >
                    <Text style={styles.catEmoji}>{cat.emoji}</Text>
                    <Text style={[styles.catText, saveCategory === cat.key && styles.catTextActive]}>
                      {t(`tactical.categories.${cat.key}`)}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
            <Button
              label={saveMode === 'update' ? '✅ ' + t('tactical.playbook.update') : '💾 ' + t('common.save')}
              onPress={handleSave}
              disabled={!saveName.trim()}
              loading={saving}
            />
          </ScrollView>
        ) : (
          <FlatList
            data={[]}
            keyExtractor={(item) => item}
            style={styles.list}
            ListHeaderComponent={
              <>
                {customPlays.length > 0 && (
                  <>
                    <Text style={styles.sectionTitle}>✏️ {t('tactical.playbook.custom')}</Text>
                    {customPlays.map((play) => (
                      <PlayRow
                        key={play.id}
                        play={play}
                        onLoad={() => { onLoad(play); onClose(); }}
                        onEdit={() => handleEdit(play)}
                        onDelete={() => handleDelete(play)}
                        t={t}
                      />
                    ))}
                  </>
                )}
                {plays.length === 0 && (
                  <Text style={styles.emptyText}>{t('tactical.playbook.noPlays')}</Text>
                )}
              </>
            }
            renderItem={() => null}
          />
        )}
      </View>
      </KeyboardAvoider>
    </Modal>
  );
}

function PlayRow({
  play,
  onLoad,
  onEdit,
  onDelete,
  t,
}: {
  play: TacticalPlay;
  onLoad: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
  t: (key: string) => string;
}) {
  const rowStyles = useThemedStyles(makeRowStyles);
  const catEmoji = CATEGORIES.find((c) => c.key === play.category)?.emoji ?? '📋';
  return (
    <View style={rowStyles.row}>
      <Pressable style={rowStyles.main} onPress={onLoad}>
        <Text style={rowStyles.emoji}>{catEmoji}</Text>
        <View style={rowStyles.info}>
          <Text style={rowStyles.name}>{play.name}</Text>
          <Text style={rowStyles.meta}>
            {t(`tactical.categories.${play.category}`)}
            {' · '}
            {play.arrows.length} {play.arrows.length === 1 ? t('tactical.arrows_one') : t('tactical.arrows_other')}
          </Text>
        </View>
        <Text style={rowStyles.chevron}>›</Text>
      </Pressable>
      {!play.isDefault && (
        <View style={rowStyles.actions}>
          {onEdit && (
            <Pressable style={rowStyles.actionBtn} onPress={onEdit}>
              <Text style={rowStyles.editText}>✏️</Text>
            </Pressable>
          )}
          {onDelete && (
            <Pressable style={rowStyles.actionBtn} onPress={onDelete}>
              <Text style={rowStyles.deleteText}>🗑</Text>
            </Pressable>
          )}
        </View>
      )}
    </View>
  );
}

const makeRowStyles = (a: AppTheme) => StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: a.backgroundElevated,
  },
  main: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing[3],
    paddingLeft: spacing[1],
    gap: spacing[2],
  },
  emoji: { fontSize: font.title, width: 28, textAlign: 'center' },
  info: { flex: 1 },
  name: {
    fontSize: font.body,
    fontFamily: 'Inter_600SemiBold',
    color: a.textPrimary,
  },
  meta: {
    fontSize: font.caption,
    fontFamily: 'Inter_400Regular',
    color: a.textMuted,
    marginTop: spacing.half,
  },
  chevron: { fontSize: font.title, color: a.textMuted, marginRight: spacing[1] },
  actions: { flexDirection: 'row' },
  actionBtn: { padding: spacing[2] },
  editText: { fontSize: font.body },
  deleteText: { fontSize: font.body },
});

const makeStyles = (a: AppTheme) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    ...readableWidth,
    flexShrink: 1,
    backgroundColor: a.backgroundSurface,
    borderTopLeftRadius: radius[6],
    borderTopRightRadius: radius[6],
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[8],
    maxHeight: '75%',
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: a.backgroundHover,
    borderRadius: radius[1],
    alignSelf: 'center',
    marginTop: spacing[3],
    marginBottom: spacing[4],
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing[4],
    gap: spacing[3],
  },
  title: {
    flex: 1,
    fontSize: font.headline,
    fontFamily: 'Inter_700Bold',
    color: a.textPrimary,
  },
  modeToggle: {
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
    borderRadius: radius[2],
    backgroundColor: a.backgroundElevated,
  },
  modeToggleText: {
    fontSize: font.caption,
    fontFamily: 'Inter_500Medium',
    color: a.textSecondary,
  },
  list: { maxHeight: 460 },
  sectionTitle: {
    fontSize: font.caption,
    fontFamily: 'Inter_700Bold',
    color: a.textMuted,
    letterSpacing: 0.5,
    paddingVertical: spacing[2],
  },
  sectionDivider: {
    height: 1,
    backgroundColor: a.backgroundElevated,
    marginVertical: spacing[2],
  },
  emptyText: {
    color: a.textMuted,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    paddingVertical: spacing[6],
  },
  saveScroll: { flexGrow: 0 },
  saveForm: { gap: spacing[3] },
  input: {
    backgroundColor: a.backgroundElevated,
    borderRadius: radius[3],
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[3],
    color: a.textPrimary,
    fontFamily: 'Inter_400Regular',
    fontSize: font.body,
    borderWidth: 1,
    borderColor: a.backgroundHover,
  },
  categoryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[1],
  },
  catChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
    borderRadius: radius[5],
    backgroundColor: a.backgroundElevated,
  },
  catChipActive: {
    backgroundColor: a.muted,
    borderWidth: 1,
    borderColor: a.color + '50',
  },
  catEmoji: { fontSize: font.label },
  catText: {
    fontSize: font.caption,
    fontFamily: 'Inter_500Medium',
    color: a.textMuted,
  },
  catTextActive: { color: a.color },
});

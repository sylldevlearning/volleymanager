import React from 'react';
import { Pressable, ScrollView, StyleSheet, View, Alert } from 'react-native';
import { Text } from '../ui/Text';
import { useTranslation } from 'react-i18next';
import type { TacticalTool, ArrowThickness } from '../../models/tactical';
import { useThemedStyles, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { spacing, radius } from '../../theme/tokens';

interface ToolBarProps {
  selectedTool: TacticalTool;
  arrowThickness: ArrowThickness;
  currentGroup: number;
  currentGroupColor: string;
  hasDrawings: boolean;
  onSelectTool: (tool: TacticalTool) => void;
  onAdvanceGroup: () => void;
  onResetGroup: () => void;
  onUndoDrawing: () => void;
  onClearAll: () => void;
  onSyncFromMatch?: () => void;
  /** Board opened from a match: write substitutions / starting lineup to the match */
  onApplyToMatch?: () => void;
}

const TOOLS: { key: TacticalTool; icon: string; labelKey: string }[] = [
  { key: 'move', icon: '✋', labelKey: 'tactical.tools.move' },
  { key: 'arrow_curved', icon: '↝', labelKey: 'tactical.tools.tracedArrow' },
  { key: 'pencil', icon: '✏️', labelKey: 'tactical.tools.pencil' },
];

export function ToolBar({
  selectedTool,
  arrowThickness,
  currentGroup,
  currentGroupColor,
  hasDrawings,
  onSelectTool,
  onAdvanceGroup,
  onResetGroup,
  onUndoDrawing,
  onClearAll,
  onSyncFromMatch,
  onApplyToMatch,
}: ToolBarProps) {
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();

  function handleClearAll() {
    Alert.alert(
      t('tactical.clearConfirm'),
      '',
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.confirm'), onPress: onClearAll },
      ],
      { cancelable: true }
    );
  }

  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.toolsRow}
      >
        {/* Draw tool chips */}
        {TOOLS.map((tool) => {
          const active = selectedTool === tool.key;
          const label = t(tool.labelKey).split(' ')[0];
          return (
            <Pressable
              key={tool.key}
              style={[styles.toolBtn, active && styles.toolBtnActive]}
              onPress={() => onSelectTool(tool.key)}
              accessibilityLabel={t(tool.labelKey)}
              accessibilityRole="button"
            >
              <Text style={[styles.toolIcon, active && styles.toolIconActive]}>
                {tool.icon}
              </Text>
              <Text style={[styles.toolLabel, active && styles.toolLabelActive]}>
                {label}
              </Text>
            </Pressable>
          );
        })}

        {/* Undo last drawing */}
        <Pressable
          style={[styles.undoBtn, !hasDrawings && styles.undoBtnDisabled]}
          onPress={onUndoDrawing}
          disabled={!hasDrawings}
          accessibilityRole="button"
          accessibilityLabel="Undo"
        >
          <Text style={[styles.undoIcon, hasDrawings && styles.undoIconActive]}>↩</Text>
        </Pressable>

        <View style={styles.divider} />

        {/* Group cycling button — tap to advance, long-press to reset to T1 */}
        <Pressable
          style={[styles.groupBtn, { backgroundColor: currentGroupColor }]}
          onPress={onAdvanceGroup}
          onLongPress={onResetGroup}
          delayLongPress={500}
          accessibilityRole="button"
          accessibilityLabel={`T${currentGroup}`}
        >
          <Text style={styles.groupBtnText}>T{currentGroup}</Text>
        </Pressable>

        <View style={styles.divider} />

        {onSyncFromMatch !== undefined && (
          <Pressable
            style={styles.syncBtn}
            onPress={onSyncFromMatch}
            accessibilityLabel={t('tactical.syncFromMatch')}
            accessibilityRole="button"
          >
            <Text style={styles.syncBtnIcon}>🔄</Text>
            <Text style={styles.syncBtnText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t('tactical.syncFromMatch')}</Text>
          </Pressable>
        )}

        {onApplyToMatch !== undefined && (
          <Pressable
            style={styles.applyBtn}
            onPress={onApplyToMatch}
            accessibilityLabel={t('tactical.apply.button')}
            accessibilityRole="button"
          >
            <Text style={styles.syncBtnIcon}>✅</Text>
            <Text style={styles.applyBtnText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>{t('tactical.apply.button')}</Text>
          </Pressable>
        )}

        <Pressable
          style={styles.clearBtn}
          onPress={handleClearAll}
          accessibilityLabel={t('tactical.tools.clearAll')}
          accessibilityRole="button"
        >
          <Text style={styles.clearBtnIcon}>🧺</Text>
          <Text style={styles.clearBtnText}>{t('tactical.tools.clearAll')}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: {
    backgroundColor: a.backgroundSurface,
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[3],
    borderTopWidth: 1,
    borderTopColor: a.backgroundElevated,
  },
  toolsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    paddingRight: spacing[1],
  },
  toolBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
    borderRadius: radius[3],
    backgroundColor: a.backgroundElevated,
    minWidth: 44,
  },
  toolBtnActive: {
    backgroundColor: a.fill,
  },
  toolIcon: {
    fontSize: font.headline,
  },
  toolIconActive: {
    color: a.onFill,
  },
  toolLabel: {
    fontSize: font.caption,
    fontFamily: 'Inter_500Medium',
    color: a.textMuted,
    marginTop: spacing.half,
  },
  toolLabelActive: {
    color: a.onFill,
  },
  undoBtn: {
    width: 36,
    height: 36,
    borderRadius: radius[3],
    backgroundColor: a.backgroundElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  undoBtnDisabled: {
    opacity: 0.35,
  },
  undoIcon: {
    fontSize: font.headline,
    color: a.textMuted,
  },
  undoIconActive: {
    color: a.textPrimary,
  },
  groupBtn: {
    height: 36,
    minWidth: 44,
    paddingHorizontal: spacing[2],
    borderRadius: radius[3],
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupBtnText: {
    fontSize: font.label,
    fontFamily: 'Inter_700Bold',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  divider: {
    width: 8,
  },
  syncBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
    borderRadius: radius[3],
    backgroundColor: a.accentSecondary + '20',
    borderWidth: 1,
    borderColor: a.accentSecondary + '50',
  },
  syncBtnIcon: { fontSize: font.body },
  syncBtnText: {
    fontSize: font.caption,
    fontFamily: 'Inter_500Medium',
    color: a.accentSecondary,
    marginTop: spacing.half,
  },
  applyBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
    borderRadius: radius[3],
    backgroundColor: a.success + '20',
    borderWidth: 1,
    borderColor: a.success + '50',
  },
  applyBtnText: {
    fontSize: font.caption,
    fontFamily: 'Inter_500Medium',
    color: a.success,
    marginTop: spacing.half,
  },
  clearBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
    borderRadius: radius[3],
    backgroundColor: a.backgroundElevated,
    borderWidth: 1,
    borderColor: a.error + '30',
  },
  clearBtnIcon: { fontSize: font.body },
  clearBtnText: {
    fontSize: font.caption,
    fontFamily: 'Inter_500Medium',
    color: a.error,
    marginTop: spacing.half,
  },
});

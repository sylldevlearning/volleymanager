/**
 * Tactical board toolbar (docs/plans/1.3.md §1.4 n°8): one fixed row so no
 * tool hides off a small screen — the three drawing tools, undo and the step
 * button. Match actions (sync, apply) and "clear all" live in the ⋮ menu.
 */
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Hand, Pencil, Spline, Undo2, type LucideIcon } from 'lucide-react-native';
import { Text } from '../ui/Text';
import { useTranslation } from 'react-i18next';
import type { TacticalTool, ArrowThickness } from '../../models/tactical';
import { useAppTheme, useThemedStyles, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { palette, spacing, radius } from '../../theme/tokens';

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
}

const TOOLS: { key: TacticalTool; Icon: LucideIcon; labelKey: string; a11yKey: string }[] = [
  { key: 'move', Icon: Hand, labelKey: 'tactical.tools.short.move', a11yKey: 'tactical.tools.move' },
  { key: 'arrow_curved', Icon: Spline, labelKey: 'tactical.tools.short.arrow', a11yKey: 'tactical.tools.tracedArrow' },
  { key: 'pencil', Icon: Pencil, labelKey: 'tactical.tools.short.pencil', a11yKey: 'tactical.tools.pencil' },
];

const ICON = 20;

export function ToolBar({
  selectedTool,
  currentGroup,
  currentGroupColor,
  hasDrawings,
  onSelectTool,
  onAdvanceGroup,
  onResetGroup,
  onUndoDrawing,
}: ToolBarProps) {
  const styles = useThemedStyles(makeStyles);
  const colors = useAppTheme();
  const { t } = useTranslation();

  return (
    <View style={styles.container}>
      {TOOLS.map(({ key, Icon, labelKey, a11yKey }) => {
        const active = selectedTool === key;
        const color = active ? colors.onFill : colors.textSecondary;
        return (
          <Pressable
            key={key}
            style={({ pressed }) => [styles.toolBtn, active && styles.toolBtnActive, pressed && styles.pressed]}
            onPress={() => onSelectTool(key)}
            accessibilityLabel={t(a11yKey)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Icon size={ICON} color={color} />
            <Text style={[styles.label, { color }]} numberOfLines={1}>{t(labelKey)}</Text>
          </Pressable>
        );
      })}

      <View style={styles.divider} />

      <Pressable
        style={({ pressed }) => [styles.toolBtn, !hasDrawings && styles.disabled, pressed && styles.pressed]}
        onPress={onUndoDrawing}
        disabled={!hasDrawings}
        accessibilityRole="button"
        accessibilityLabel={t('match.undo')}
        accessibilityState={{ disabled: !hasDrawings }}
      >
        <Undo2 size={ICON} color={colors.textSecondary} />
        <Text style={styles.label} numberOfLines={1}>{t('match.undo')}</Text>
      </Pressable>

      {/* Step button — tap to advance, long-press to go back to T1 */}
      <Pressable
        style={({ pressed }) => [styles.groupBtn, { backgroundColor: currentGroupColor }, pressed && styles.pressed]}
        onPress={onAdvanceGroup}
        onLongPress={onResetGroup}
        delayLongPress={500}
        accessibilityRole="button"
        accessibilityLabel={`T${currentGroup}`}
      >
        <Text style={styles.groupBtnText}>T{currentGroup}</Text>
      </Pressable>
    </View>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: spacing[1],
    backgroundColor: a.backgroundSurface,
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[3],
    borderTopWidth: 1,
    borderTopColor: a.backgroundElevated,
  },
  toolBtn: {
    flex: 1,
    minWidth: 0,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.half,
    paddingHorizontal: spacing[1],
    borderRadius: radius[3],
    backgroundColor: a.backgroundElevated,
  },
  toolBtnActive: { backgroundColor: a.fill },
  pressed: { opacity: 0.8 },
  disabled: { opacity: 0.4 },
  label: {
    fontSize: font.caption,
    fontFamily: 'Inter_500Medium',
    color: a.textSecondary,
  },
  divider: { width: spacing[1] },
  groupBtn: {
    minWidth: 56,
    paddingHorizontal: spacing[2],
    borderRadius: radius[3],
    alignItems: 'center',
    justifyContent: 'center',
  },
  groupBtnText: {
    fontSize: font.headline,
    fontFamily: 'Inter_700Bold',
    color: palette.white,
    letterSpacing: 0.3,
  },
});

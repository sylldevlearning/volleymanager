import { useEffect, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '../ui/Text';
import { useTranslation } from 'react-i18next';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Check, X } from 'lucide-react-native';
import { getAllTeams } from '../../services/teamService';
import type { Team } from '../../models/team';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { spacing, radius } from '../../theme/tokens';
import { Button } from '../ui/Button';
import { MODAL_ORIENTATIONS } from '../../hooks/useOrientation';

interface Props {
  visible: boolean;
  /** "Mes équipes" ids already in the tournament */
  alreadyAdded: Set<string>;
  onClose: () => void;
  onAdd: (teams: Team[]) => void;
}

/** Picks teams from "Mes équipes" for a tournament. */
export function TeamLibrarySheet({ visible, alreadyAdded, onClose, onAdd }: Props) {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { t } = useTranslation();
  const [teams, setTeams] = useState<Team[] | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!visible) return;
    setSelected(new Set());
    getAllTeams().then(setTeams);
  }, [visible]);

  function toggle(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }

  return (
    <Modal supportedOrientations={MODAL_ORIENTATIONS} visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('tournament.wizard.libraryTitle')}</Text>
          <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('common.close')}>
            <X size={22} color={colors.textPrimary} />
          </Pressable>
        </View>
        <FlatList
          data={teams ?? []}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          ListEmptyComponent={teams ? <Text style={styles.empty}>{t('tournament.wizard.libraryEmpty')}</Text> : null}
          renderItem={({ item }) => {
            const added = alreadyAdded.has(item.id);
            const isSelected = selected.has(item.id);
            return (
              <Pressable
                style={[styles.row, added && styles.rowDisabled]}
                onPress={() => !added && toggle(item.id)}
                disabled={added}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: isSelected || added, disabled: added }}
              >
                <View style={[styles.dot, { backgroundColor: item.color }]} />
                <View style={styles.rowText}>
                  <Text style={styles.name}>{item.name}</Text>
                  {added && <Text style={styles.added}>{t('tournament.wizard.alreadyAdded')}</Text>}
                </View>
                <View style={[styles.check, (isSelected || added) && styles.checkOn]}>
                  {(isSelected || added) && <Check size={16} color={colors.onFill} />}
                </View>
              </Pressable>
            );
          }}
        />
        <View style={styles.footer}>
          <Button
            label={t('tournament.wizard.libraryAdd', { count: selected.size })}
            disabled={selected.size === 0}
            onPress={() => onAdd((teams ?? []).filter((team) => selected.has(team.id)))}
            size="lg"
          />
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing[4], paddingVertical: spacing[4] },
  title: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  list: { paddingHorizontal: spacing[4], paddingBottom: spacing[4] },
  empty: { fontSize: font.body, fontFamily: 'Inter_400Regular', color: a.textSecondary, textAlign: 'center', paddingVertical: spacing[10] },
  row: {
    flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingVertical: spacing[4],
    borderBottomWidth: 1, borderBottomColor: a.backgroundElevated,
  },
  rowDisabled: { opacity: 0.5 },
  dot: { width: 14, height: 14, borderRadius: radius[2] },
  rowText: { flex: 1 },
  name: { fontSize: font.body, fontFamily: 'Inter_500Medium', color: a.textPrimary },
  added: { fontSize: font.label, fontFamily: 'Inter_400Regular', color: a.textSecondary, marginTop: spacing.half },
  check: {
    width: 26, height: 26, borderRadius: radius[2], borderWidth: 1.5, borderColor: a.textMuted,
    alignItems: 'center', justifyContent: 'center',
  },
  checkOn: { backgroundColor: a.fill, borderColor: a.fill },
  footer: { padding: spacing[4], borderTopWidth: 1, borderTopColor: a.backgroundElevated },
});

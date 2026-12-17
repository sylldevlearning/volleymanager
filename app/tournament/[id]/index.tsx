import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { Alert, FlatList, Modal, Pressable, ScrollView, SectionList, StyleSheet, View } from 'react-native';
import { Text } from '../../../src/components/ui/Text';
import { Stack, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatClock } from '../../../src/i18n/format';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CalendarClock, ChevronRight, Ellipsis, Pencil, ScanQrCode, Share2, Shuffle, Trash2 } from 'lucide-react-native';
import { InfoTooltip } from '../../../src/components/ui/InfoTooltip';
import { CoachMarks } from '../../../src/components/ui/CoachMarks';
import { MatchRow } from '../../../src/components/tournament/MatchRow';
import { StandingsTableView } from '../../../src/components/tournament/StandingsTableView';
import { Chip } from '../../../src/components/tournament/WizardSteps';
import { deleteTournament, getTournamentBundle, type TournamentBundle } from '../../../src/services/tournamentService';
import { fillRandomResults } from '../../../src/features/tournament/devRandomScores';
import {
  bracketRounds,
  matchGroups,
  rankingRows,
  slotGroups,
  standingsTables,
} from '../../../src/features/tournament/display';
import { finishedTeamIds, phaseStatuses, type PhaseInfo, type PhaseStatus } from '../../../src/features/tournament/phases';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../../src/theme/useAppTheme';
import { font } from '../../../src/theme/typography';
import { spacing, radius, readableWidth, SCREEN_EDGES } from '../../../src/theme/tokens';
import { MODAL_ORIENTATIONS, useOrientation } from '../../../src/hooks/useOrientation';

type Tab = 'planning' | 'matches' | 'standings';
type StatusFilter = 'all' | 'toPlay' | 'done';

/** The "?" explains the tab on screen */
const TAB_HELP: Record<Tab, string> = {
  planning: 'help.tournamentPlanning',
  matches: 'help.tournamentMatches',
  standings: 'help.tournamentStandings',
};

export default function TournamentScreen() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  // Landscape (1.3 step 2.5): phases and tabs share one row, the planning keeps the height
  const { landscape } = useOrientation();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const [bundle, setBundle] = useState<TournamentBundle | null>(null);
  const [tab, setTab] = useState<Tab>('planning');
  const [menuOpen, setMenuOpen] = useState(false);
  const [status, setStatus] = useState<StatusFilter>('all');
  const [phase, setPhase] = useState<string | null>(null);
  const [team, setTeam] = useState<string | null>(null);
  // First-use bubbles
  const tabsRef = useRef<View>(null);
  const phasesRef = useRef<View>(null);
  const contentRef = useRef<View>(null);
  const menuRef = useRef<View>(null);

  // Reloads after a score, a renaming or a new planning
  useFocusEffect(useCallback(() => {
    let active = true;
    getTournamentBundle(id).then((b) => { if (active) setBundle(b); });
    return () => { active = false; };
  }, [id]));

  const groups = useMemo(() => (bundle ? matchGroups(bundle, t) : []), [bundle, t]);
  const phases = useMemo(() => (bundle ? phaseStatuses(bundle, t) : []), [bundle, t]);
  const filtered = useMemo(() => {
    if (!bundle) return [];
    const inPhase = phase ? new Set(groups.find((g) => g.key === phase)?.matchIds ?? []) : null;
    return [...bundle.matches]
      .filter((m) => !inPhase || inPhase.has(m.id))
      .filter((m) => !team || m.homeId === team || m.awayId === team)
      .filter((m) => status === 'all' || (status === 'done') === (m.status === 'validated'))
      .sort((a, b) => (a.slot ?? 0) - (b.slot ?? 0) || (a.court ?? 0) - (b.court ?? 0));
  }, [bundle, groups, phase, team, status]);

  if (!bundle) return <SafeAreaView style={styles.container} edges={SCREEN_EDGES} />;

  const done = bundle.matches.filter((m) => m.status === 'validated').length;
  const openMatch = (matchId: string) => router.push(`/tournament/${id}/match/${matchId}`);

  function confirmDelete() {
    setMenuOpen(false);
    Alert.alert(t('tournament.view.deleteTitle', { name: bundle!.tournament.name }), t('tournament.view.deleteMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTournament(id);
            router.back();
          } catch {
            Alert.alert(t('common.error'), t('common.actionFailed'));
          }
        },
      },
    ]);
  }

  const sections = slotGroups(bundle.matches).map((g) => ({ title: formatClock(g.time, i18n.language), data: g.matches }));
  const statusText = (status: PhaseStatus) => t(STATUS_KEYS[status]);
  // A filter chip and its phase: pools share the status of the pool phase
  const phaseOfGroup = (key: string) => phases.find((ph) => ph.key === (key.startsWith('pool:') ? 'pools' : key));
  function openPhase(phase: PhaseInfo) {
    if (phase.screen?.kind === 'round') router.push(`/tournament/${id}/round/${phase.screen.round}`);
    else if (phase.screen?.kind === 'levels') router.push(`/tournament/${id}/levels`);
    else {
      setTab('matches');
      setPhase(groups.some((g) => g.key === phase.key) ? phase.key : null);
    }
  }
  const ranking = rankingRows(bundle);
  // Nothing left to play: marked "Terminé" (follows the corrections)
  const finished = finishedTeamIds(bundle);

  return (
    <SafeAreaView style={styles.container} edges={SCREEN_EDGES}>
      <Stack.Screen
        options={{
          title: bundle?.tournament.name,
          headerRight: () => (
            <View style={styles.headerActions}>
              <InfoTooltip textKey={TAB_HELP[tab]} />
              <Pressable ref={menuRef} onPress={() => setMenuOpen(true)} hitSlop={10} accessibilityRole="button" accessibilityLabel={t('tournament.view.menu')}>
                <Ellipsis size={22} color={colors.textPrimary} />
              </Pressable>
            </View>
          ),
        }}
      />

      <Text style={styles.progress}>
        {bundle.tournament.status === 'finished' ? t('tournament.view.finished') : t('tournament.view.progress', { done, total: bundle.matches.length })}
      </Text>

      <View style={landscape && styles.topRow}>
      {phases.length > 1 && (
        <View ref={phasesRef} collapsable={false} style={landscape && styles.phasesInRow}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.phaseStrip} contentContainerStyle={styles.phaseStripContent}>
          {phases.map((ph) => (
            <Pressable key={ph.key} style={[styles.phaseChip, ph.status === 'live' && styles.phaseChipLive]} onPress={() => openPhase(ph)}
              accessibilityRole="button" accessibilityLabel={`${ph.label} · ${statusText(ph.status)}`}>
              <View style={[styles.statusDot, { backgroundColor: statusColors(colors)[ph.status] }]} />
              <View>
                <Text style={styles.phaseLabel}>{ph.label}</Text>
                <Text style={[styles.phaseStatus, { color: statusColors(colors)[ph.status] }]}>{statusText(ph.status)}</Text>
              </View>
            </Pressable>
          ))}
        </ScrollView>
        </View>
      )}

      <View ref={tabsRef} style={[styles.tabBar, landscape && styles.tabBarInRow]}>
        {(['planning', 'matches', 'standings'] as Tab[]).map((key) => (
          <Pressable key={key} style={[styles.tab, tab === key && styles.tabActive]} onPress={() => setTab(key)}
            accessibilityRole="tab" accessibilityState={{ selected: tab === key }}>
            <Text style={[styles.tabText, tab === key && styles.tabTextActive]}>
              {key === 'planning' ? t('tournament.view.tabPlanning') : key === 'matches' ? t('tournament.view.tabMatches') : t('tournament.view.tabStandings')}
            </Text>
          </Pressable>
        ))}
      </View>
      </View>

      <View ref={contentRef} style={styles.content} collapsable={false}>
      {tab === 'planning' && (
        <SectionList
          sections={sections}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          stickySectionHeadersEnabled={false}
          renderSectionHeader={({ section }) => <Text style={styles.sectionTitle}>{section.title}</Text>}
          renderItem={({ item }) => (
            <View style={styles.item}>
              <MatchRow match={item} bundle={bundle} showTime={false} onPress={() => openMatch(item.id)} />
            </View>
          )}
        />
      )}

      {tab === 'matches' && (
        <FlatList
          data={filtered}
          keyExtractor={(m) => m.id}
          contentContainerStyle={styles.list}
          ListHeaderComponent={(
            <View style={styles.filters}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                <Chip label={t('tournament.view.filterAll')} active={status === 'all'} onPress={() => setStatus('all')} />
                <Chip label={t('tournament.view.filterToPlay')} active={status === 'toPlay'} onPress={() => setStatus('toPlay')} />
                <Chip label={t('tournament.view.filterDone')} active={status === 'done'} onPress={() => setStatus('done')} />
              </ScrollView>
              {groups.length > 1 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                  <Chip label={t('tournament.view.allPhases')} active={phase === null} onPress={() => setPhase(null)} />
                  {groups.map((g) => {
                    const ph = phaseOfGroup(g.key);
                    return <Chip key={g.key} label={ph ? `${g.label} · ${statusText(ph.status)}` : g.label} active={phase === g.key} onPress={() => setPhase(g.key)} />;
                  })}
                </ScrollView>
              )}
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
                <Chip label={t('tournament.view.allTeams')} active={team === null} onPress={() => setTeam(null)} />
                {bundle.teams.map((x) => <Chip key={x.id} label={x.name} active={team === x.id} onPress={() => setTeam(x.id)} />)}
              </ScrollView>
            </View>
          )}
          ListEmptyComponent={<Text style={styles.empty}>{t('tournament.view.noMatch')}</Text>}
          renderItem={({ item }) => (
            <View style={styles.item}>
              <MatchRow match={item} bundle={bundle} onPress={() => openMatch(item.id)} />
            </View>
          )}
        />
      )}

      {tab === 'standings' && (
        <ScrollView contentContainerStyle={[styles.list, styles.standings]}>
          {phases.length > 1 && (
            <View style={styles.phaseCard}>
              <Text style={styles.rankingTitle}>{t('tournament.view.phases')}</Text>
              {phases.map((ph) => (
                <Pressable key={ph.key} style={styles.phaseRow} onPress={() => openPhase(ph)} accessibilityRole="button">
                  <View style={[styles.statusDot, { backgroundColor: statusColors(colors)[ph.status] }]} />
                  <Text style={styles.phaseRowLabel}>
                    {ph.screen?.kind === 'round' && ph.status === 'done' ? t('tournament.round.titleDone', { n: ph.screen.round }) : ph.label}
                  </Text>
                  <Text style={[styles.phaseStatus, { color: statusColors(colors)[ph.status] }]}>
                    {statusText(ph.status)} · {ph.done}/{ph.total}
                  </Text>
                  {ph.screen && <ChevronRight size={16} color={colors.textMuted} />}
                </Pressable>
              ))}
              {phases.some((ph) => ph.screen?.kind === 'levels') && (
                <Pressable style={styles.phaseRow} onPress={() => router.push(`/tournament/${id}/levels`)} accessibilityRole="button">
                  <View style={[styles.statusDot, { backgroundColor: colors.gold }]} />
                  <Text style={styles.phaseRowLabel}>{t('tournament.levels.title')}</Text>
                  <ChevronRight size={16} color={colors.textMuted} />
                </Pressable>
              )}
            </View>
          )}
          {ranking.length > 0 && (
            <View style={styles.rankingCard}>
              <Text style={styles.rankingTitle}>{t('tournament.view.finalRanking')}</Text>
              {ranking.map((r) => (
                <View key={r.teamId} style={styles.rankingRow}>
                  <Text style={styles.rankingRank}>{r.rank}</Text>
                  <Text style={styles.rankingName} numberOfLines={1}>{r.name}</Text>
                  {finished.has(r.teamId) && <Text style={styles.finishedBadge}>{t('tournament.finished.badge')}</Text>}
                </View>
              ))}
            </View>
          )}
          {standingsTables(bundle, t).map((table) => <StandingsTableView key={table.title} table={table} finished={finished} />)}
          {bracketRounds(bundle, t).map((round) => (
            <View key={round.title} style={styles.bracketRound}>
              <Text style={styles.sectionTitle}>{round.title}</Text>
              {round.matches.map((m) => (
                <View key={m.id} style={styles.item}>
                  <MatchRow match={m} bundle={bundle} onPress={() => openMatch(m.id)} />
                </View>
              ))}
            </View>
          ))}
        </ScrollView>
      )}

      </View>

      <Modal supportedOrientations={MODAL_ORIENTATIONS} visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setMenuOpen(false)}>
          <View style={styles.sheet}>
            <Text style={styles.sheetTitle}>{t('tournament.view.menu')}</Text>
            {/* 6 entries do not fit a phone turned sideways (360 dp): they scroll */}
            <ScrollView style={styles.sheetBody} contentContainerStyle={styles.sheetBodyContent}>
            <MenuItem icon={<ScanQrCode size={20} color={colors.textPrimary} />} label={t('tournament.view.menuScanResult')}
              onPress={() => { setMenuOpen(false); router.push(`/tournament/${id}/scan-result`); }} />
            <MenuItem icon={<Share2 size={20} color={colors.textPrimary} />} label={t('tournament.view.menuExport')}
              onPress={() => { setMenuOpen(false); router.push(`/tournament/${id}/export`); }} />
            <MenuItem icon={<Pencil size={20} color={colors.textPrimary} />} label={t('tournament.view.menuTeams')}
              onPress={() => { setMenuOpen(false); router.push(`/tournament/${id}/teams`); }} />
            <MenuItem icon={<CalendarClock size={20} color={colors.textPrimary} />} label={t('tournament.view.menuSchedule')}
              onPress={() => { setMenuOpen(false); router.push(`/tournament/${id}/schedule`); }} />
            {__DEV__ && (
              <MenuItem
                icon={<Shuffle size={20} color={colors.warning} />}
                label={t('tournament.view.menuDevFill')}
                onPress={async () => {
                  setMenuOpen(false);
                  const filled = await fillRandomResults(id);
                  setBundle(await getTournamentBundle(id));
                  Alert.alert(t('tournament.view.devFilled', { count: filled }));
                }}
              />
            )}
            <MenuItem icon={<Trash2 size={20} color={colors.error} />} label={t('tournament.view.menuDelete')} danger onPress={confirmDelete} />
            </ScrollView>
          </View>
        </Pressable>
      </Modal>

      <CoachMarks
        tipId="tournament"
        enabled={!menuOpen}
        steps={[
          { id: 'tabs', target: tabsRef },
          { id: 'phases', target: phasesRef },
          { id: 'matches', target: contentRef },
          { id: 'menu', target: menuRef },
        ]}
      />
    </SafeAreaView>
  );
}

const STATUS_KEYS: Record<PhaseStatus, string> = {
  done: 'tournament.view.statusDone',
  live: 'tournament.view.statusLive',
  upcoming: 'tournament.view.statusUpcoming',
};
const statusColors = (c: AppTheme): Record<PhaseStatus, string> => ({ done: c.success, live: c.info, upcoming: c.textMuted });

function MenuItem({ icon, label, onPress, danger }: { icon: ReactNode; label: string; onPress: () => void; danger?: boolean }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable style={({ pressed }) => [styles.menuItem, pressed && styles.menuItemPressed]} onPress={onPress} accessibilityRole="button">
      {icon}
      <Text style={[styles.menuText, danger && styles.menuDanger]}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: spacing[4] },
  content: { flex: 1 },
  finishedBadge: {
    fontSize: font.caption, fontFamily: 'Inter_600SemiBold', color: a.success, overflow: 'hidden',
    paddingHorizontal: spacing[2], paddingVertical: spacing.half, borderRadius: radius[2], backgroundColor: 'rgba(46, 160, 67, 0.15)',
  },
  progress: { fontSize: font.label, fontFamily: 'Inter_500Medium', color: a.textSecondary, paddingHorizontal: spacing[4], paddingBottom: spacing[2] },
  phaseStrip: { flexGrow: 0, marginBottom: spacing[2] },
  phaseStripContent: { paddingHorizontal: spacing[4], gap: spacing[2] },
  phaseChip: {
    flexDirection: 'row', alignItems: 'center', gap: spacing[2], paddingVertical: spacing[2], paddingHorizontal: spacing[3], borderRadius: radius[3],
    backgroundColor: a.backgroundSurface, borderWidth: 1, borderColor: a.backgroundElevated,
  },
  phaseChipLive: { borderColor: a.info },
  statusDot: { width: 10, height: 10, borderRadius: radius[2] },
  phaseLabel: { fontSize: font.label, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  phaseStatus: { fontSize: font.label, fontFamily: 'Inter_600SemiBold' },
  phaseCard: {
    backgroundColor: a.backgroundSurface, borderRadius: radius[4], borderWidth: 1,
    borderColor: a.backgroundElevated, padding: spacing[3], gap: spacing.half,
  },
  phaseRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], paddingVertical: spacing[2], borderTopWidth: 1, borderTopColor: a.backgroundElevated },
  phaseRowLabel: { flex: 1, fontSize: font.body, fontFamily: 'Inter_500Medium', color: a.textPrimary },
  topRow: { flexDirection: 'row', alignItems: 'center' },
  phasesInRow: { flex: 1 },
  tabBarInRow: { flex: 1, maxWidth: 360 },
  tabBar: {
    flexDirection: 'row', marginHorizontal: spacing[4], marginBottom: spacing[2], padding: spacing[1], gap: spacing[1],
    backgroundColor: a.backgroundSurface, borderRadius: radius[3],
  },
  tab: { flex: 1, paddingVertical: spacing[3], borderRadius: radius[2], alignItems: 'center' },
  tabActive: { backgroundColor: a.backgroundElevated },
  tabText: { fontSize: font.body, fontFamily: 'Inter_500Medium', color: a.textSecondary },
  tabTextActive: { fontFamily: 'Inter_700Bold', color: a.textPrimary },
  list: { ...readableWidth, paddingHorizontal: spacing[4], paddingBottom: spacing[8] },
  sectionTitle: { fontSize: font.body, fontFamily: 'Inter_700Bold', color: a.textPrimary, marginTop: spacing[3], marginBottom: spacing[1] },
  item: { marginBottom: spacing[2] },
  filters: { gap: spacing[2], marginBottom: spacing[2] },
  chipRow: { gap: spacing[2] },
  empty: { fontSize: font.body, fontFamily: 'Inter_400Regular', color: a.textSecondary, textAlign: 'center', paddingVertical: spacing[8] },
  standings: { gap: spacing[3] },
  rankingCard: {
    backgroundColor: a.backgroundSurface, borderRadius: radius[4], borderWidth: 1,
    borderColor: a.warning, padding: spacing[3], gap: spacing[1],
  },
  rankingTitle: { fontSize: font.body, fontFamily: 'Inter_700Bold', color: a.warning, marginBottom: spacing[1] },
  rankingRow: { flexDirection: 'row', alignItems: 'center', gap: spacing[2], paddingVertical: spacing[1] },
  rankingRank: { width: 26, fontSize: font.body, fontFamily: 'Inter_700Bold', color: a.textPrimary, textAlign: 'center' },
  rankingName: { flex: 1, fontSize: font.body, fontFamily: 'Inter_500Medium', color: a.textPrimary },
  bracketRound: {},
  backdrop: { flex: 1, backgroundColor: 'rgba(0, 0, 0, 0.5)', justifyContent: 'flex-end' },
  sheet: {
    ...readableWidth, maxHeight: '100%',
    backgroundColor: a.backgroundSurface, borderTopLeftRadius: radius[5], borderTopRightRadius: radius[5],
    padding: spacing[4], paddingBottom: spacing[8], gap: spacing[1],
  },
  sheetBody: { flexGrow: 0 },
  sheetBodyContent: { gap: spacing[1] },
  sheetTitle: { fontSize: font.label, fontFamily: 'Inter_600SemiBold', color: a.textSecondary, marginBottom: spacing[2], textTransform: 'uppercase' },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: spacing[3], paddingVertical: spacing[4], paddingHorizontal: spacing[2], borderRadius: radius[3] },
  menuItemPressed: { backgroundColor: a.backgroundElevated },
  menuText: { fontSize: font.headline, fontFamily: 'Inter_500Medium', color: a.textPrimary },
  menuDanger: { color: a.error },
});

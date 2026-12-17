import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '../../../src/components/ui/Text';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getMatchById } from '../../../src/services/matchService';
import { getPlayersByTeam } from '../../../src/services/playerService';
import { getTeamById } from '../../../src/services/teamService';
import { setLineupDraft } from '../../../src/features/lineup/lineupDraft';
import type { Player } from '../../../src/models/player';
import type { Team } from '../../../src/models/team';
import type { Match } from '../../../src/models/match';
import type { LiberoState } from '../../../src/models/substitution';
import type { CourtMap } from '../../../src/stores/scoringStore';
import { palette, spacing, radius, SCREEN_EDGES_IMMERSIVE } from '../../../src/theme/tokens';
import { InfoTooltip } from '../../../src/components/ui/InfoTooltip';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../../src/theme/useAppTheme';
import { font } from '../../../src/theme/typography';
import { Button } from '../../../src/components/ui/Button';
import { useOrientation } from '../../../src/hooks/useOrientation';

interface PlayerSlot {
  player: Player;
  isPresent: boolean;
  isStarter: boolean;
}

function buildInitialSlots(players: Player[], maxStarters: number): PlayerSlot[] {
  const nonLiberos = players.filter((p) => p.position !== 'libero');
  return players.map((p) => {
    const isLibero = p.position === 'libero';
    const nonLiberoIdx = nonLiberos.indexOf(p);
    return {
      player: p,
      isPresent: true,
      isStarter: !isLibero && nonLiberoIdx < maxStarters,
    };
  });
}

function buildSideLineup(slots: PlayerSlot[]): { courtMap: CourtMap; bench: Player[]; liberoState: LiberoState | null } {
  const starters = slots.filter((s) => s.isStarter);
  const courtMap: CourtMap = {};
  starters.forEach((s, i) => { courtMap[i + 1] = s.player.id; });

  const liberoSlot = slots.find((s) => s.player.position === 'libero' && s.isPresent);
  const liberoState: LiberoState | null = liberoSlot
    ? { liberoId: liberoSlot.player.id, isOnCourt: false, replacedPlayerId: null, replacedPosition: null }
    : null;

  const bench = slots.filter((s) => s.isPresent && !s.isStarter).map((s) => s.player);
  return { courtMap, bench, liberoState };
}

export default function LineupScreen() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { landscape } = useOrientation();

  const [match, setMatch] = useState<Match | null>(null);
  const [homeTeam, setHomeTeam] = useState<Team | null>(null);
  const [awayTeam, setAwayTeam] = useState<Team | null>(null);
  const [homeSlots, setHomeSlots] = useState<PlayerSlot[]>([]);
  const [awaySlots, setAwaySlots] = useState<PlayerSlot[]>([]);
  const [loading, setLoading] = useState(true);

  const maxStarters = match?.format === 'beach_2v2' ? 2 : 6;

  useEffect(() => {
    async function load() {
      if (!id) return;
      const m = await getMatchById(id);
      if (!m) return;
      setMatch(m);
      const max = m.format === 'beach_2v2' ? 2 : 6;

      const [home, away, homePlrs, awayPlrs] = await Promise.all([
        getTeamById(m.teamHomeId),
        getTeamById(m.teamAwayId),
        getPlayersByTeam(m.teamHomeId),
        getPlayersByTeam(m.teamAwayId),
      ]);
      setHomeTeam(home);
      setAwayTeam(away);
      setHomeSlots(buildInitialSlots(homePlrs, max));
      setAwaySlots(buildInitialSlots(awayPlrs, max));
      setLoading(false);
    }
    load();
  }, [id]);

  function togglePresent(side: 'home' | 'away', playerId: string) {
    const setter = side === 'home' ? setHomeSlots : setAwaySlots;
    setter((prev) =>
      prev.map((s) => {
        if (s.player.id !== playerId) return s;
        const nowPresent = !s.isPresent;
        return { ...s, isPresent: nowPresent, isStarter: nowPresent ? s.isStarter : false };
      })
    );
  }

  function toggleStarter(side: 'home' | 'away', playerId: string) {
    const slots = side === 'home' ? homeSlots : awaySlots;
    const setter = side === 'home' ? setHomeSlots : setAwaySlots;
    const slot = slots.find((s) => s.player.id === playerId);
    if (!slot?.isPresent || slot.player.position === 'libero') return;

    const currentStarters = slots.filter((s) => s.isStarter && s.player.id !== playerId).length;
    if (!slot.isStarter && currentStarters >= maxStarters) {
      Alert.alert(t('common.error'), t('lineup.tooMany', { count: maxStarters }));
      return;
    }
    setter((prev) =>
      prev.map((s) => (s.player.id === playerId ? { ...s, isStarter: !s.isStarter } : s))
    );
  }

  function validate() {
    const homeStarters = homeSlots.filter((s) => s.isStarter).length;
    const awayStarters = awaySlots.filter((s) => s.isStarter).length;
    if (homeStarters < maxStarters || awayStarters < maxStarters) {
      Alert.alert(t('common.error'), t('lineup.notEnough', { count: maxStarters }));
      return;
    }
    setLineupDraft({
      home: buildSideLineup(homeSlots),
      away: buildSideLineup(awaySlots),
    });
    router.replace(`/match/${id}/referee`);
  }

  if (loading || !match) {
    return (
      <SafeAreaView style={styles.container}>
        <Text style={styles.loadingText}>{t('common.loading')}</Text>
      </SafeAreaView>
    );
  }

  return (
    // No navigation bar here (immersive): top safe area + own back arrow
    <SafeAreaView style={styles.container} edges={SCREEN_EDGES_IMMERSIVE}>
      <View style={styles.header}>
        <View style={styles.headerTitleRow}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backBtn}
            accessibilityRole="button"
            accessibilityLabel={t('common.back')}
            hitSlop={8}
          >
            <ArrowLeft size={22} color={colors.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle}>{t('lineup.title')}</Text>
          <InfoTooltip textKey="help.lineup" />
        </View>
        <Text style={styles.headerHint}>{t('lineup.selectStarters')}</Text>
      </View>

      {/* Landscape: the two teams side by side, each list scrolls with the page */}
      <ScrollView contentContainerStyle={[styles.scroll, landscape && styles.scrollRow]}>
        <TeamSection
          team={homeTeam}
          slots={homeSlots}
          maxStarters={maxStarters}
          side="home"
          inRow={landscape}
          onTogglePresent={(id) => togglePresent('home', id)}
          onToggleStarter={(id) => toggleStarter('home', id)}
          t={t}
        />
        <TeamSection
          team={awayTeam}
          slots={awaySlots}
          maxStarters={maxStarters}
          side="away"
          inRow={landscape}
          onTogglePresent={(id) => togglePresent('away', id)}
          onToggleStarter={(id) => toggleStarter('away', id)}
          t={t}
        />
      </ScrollView>

      <View style={styles.footer}>
        <Button label={t('lineup.validate')} onPress={validate} size="lg" />
      </View>
    </SafeAreaView>
  );
}

function TeamSection({
  team,
  slots,
  maxStarters,
  side,
  inRow = false,
  onTogglePresent,
  onToggleStarter,
  t,
}: {
  team: Team | null;
  slots: PlayerSlot[];
  maxStarters: number;
  side: 'home' | 'away';
  /** Landscape: shares the width with the other team */
  inRow?: boolean;
  onTogglePresent: (id: string) => void;
  onToggleStarter: (id: string) => void;
  t: (key: string, opts?: Record<string, unknown>) => string;
}) {
  const styles = useThemedStyles(makeStyles);
  const starterCount = slots.filter((s) => s.isStarter).length;
  const teamColor = team?.color ?? (side === 'home' ? palette.teamHome : palette.teamAway);

  return (
    <View style={[styles.section, inRow && styles.sectionInRow]}>
      <View style={styles.sectionHeader}>
        <View style={[styles.teamDot, { backgroundColor: teamColor }]} />
        <Text style={styles.sectionTeamName}>{team?.name ?? '—'}</Text>
        <Text style={[styles.startersCount, starterCount === maxStarters && styles.startersCountFull]}>
          {t('lineup.startersCount', { count: starterCount, max: maxStarters })}
        </Text>
      </View>

      {slots.map((slot) => (
        <PlayerRow
          key={slot.player.id}
          slot={slot}
          onTogglePresent={() => onTogglePresent(slot.player.id)}
          onToggleStarter={() => onToggleStarter(slot.player.id)}
          t={t}
        />
      ))}

      {slots.length === 0 && (
        <Text style={styles.emptyText}>{t('team.noPlayers')}</Text>
      )}
    </View>
  );
}

function PlayerRow({
  slot,
  onTogglePresent,
  onToggleStarter,
  t,
}: {
  slot: PlayerSlot;
  onTogglePresent: () => void;
  onToggleStarter: () => void;
  t: (key: string, opts?: Record<string, unknown>) => string;
}) {
  const styles = useThemedStyles(makeStyles);
  const { player, isPresent, isStarter } = slot;
  const isLibero = player.position === 'libero';
  const displayName = [player.lastName, player.firstName].filter(Boolean).join(' ') || `#${player.number}`;

  let badgeLabel: string;
  let badgeStyle: object;
  if (!isPresent) {
    badgeLabel = t('lineup.absent');
    badgeStyle = styles.badgeAbsent;
  } else if (isLibero) {
    badgeLabel = t('lineup.libero');
    badgeStyle = styles.badgeLibero;
  } else if (isStarter) {
    badgeLabel = t('lineup.starter');
    badgeStyle = styles.badgeStarter;
  } else {
    badgeLabel = t('lineup.bench');
    badgeStyle = styles.badgeBench;
  }

  return (
    <View style={[styles.playerRow, !isPresent && styles.playerRowAbsent]}>
      <Pressable
        onPress={onTogglePresent}
        style={[styles.checkbox, isPresent && styles.checkboxActive]}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: isPresent }}
      >
        {isPresent && <Text style={styles.checkMark}>✓</Text>}
      </Pressable>

      <View style={styles.jerseyBadge}>
        <Text style={styles.jerseyText}>{player.number}</Text>
      </View>

      <Text style={[styles.playerName, !isPresent && styles.playerNameDimmed]} numberOfLines={1}>
        {displayName}
      </Text>

      <Pressable
        onPress={onToggleStarter}
        disabled={!isPresent || isLibero}
        accessibilityRole="button"
      >
        <View style={[styles.badge, badgeStyle]}>
          <Text style={styles.badgeText}>{badgeLabel}</Text>
        </View>
      </Pressable>
    </View>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  loadingText: { color: a.textMuted, textAlign: 'center', marginTop: spacing[10] },

  header: {
    paddingHorizontal: spacing[5],
    paddingTop: spacing[4],
    paddingBottom: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: a.backgroundElevated,
  },
  backBtn: { padding: spacing[1], marginLeft: -4 },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headerTitle: {
    flex: 1,
    marginLeft: spacing[2],
    fontSize: font.title,
    fontFamily: 'Inter_700Bold',
    color: a.textPrimary,
    marginBottom: spacing[1],
  },
  headerHint: {
    fontSize: font.label,
    fontFamily: 'Inter_400Regular',
    color: a.textMuted,
  },

  scroll: { paddingBottom: spacing[6] },
  scrollRow: { flexDirection: 'row', alignItems: 'flex-start', paddingHorizontal: spacing[2] },
  sectionInRow: { flex: 1, marginHorizontal: spacing[2] },

  section: {
    marginTop: spacing[5],
    marginHorizontal: spacing[4],
    backgroundColor: a.backgroundSurface,
    borderRadius: radius[4],
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: a.backgroundElevated,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    backgroundColor: a.backgroundElevated,
  },
  teamDot: { width: 10, height: 10, borderRadius: radius[2] },
  sectionTeamName: {
    flex: 1,
    fontSize: font.body,
    fontFamily: 'Inter_700Bold',
    color: a.textPrimary,
  },
  startersCount: {
    fontSize: font.label,
    fontFamily: 'Inter_600SemiBold',
    color: a.textMuted,
  },
  startersCountFull: { color: a.success },

  playerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[3],
    borderTopWidth: 1,
    borderTopColor: a.backgroundElevated,
  },
  playerRowAbsent: { opacity: 0.45 },

  checkbox: {
    width: 22,
    height: 22,
    borderRadius: radius[2],
    borderWidth: 2,
    borderColor: a.textMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    backgroundColor: a.fill,
    borderColor: a.fill,
  },
  checkMark: { fontSize: font.label, color: a.onFill, fontFamily: 'Inter_700Bold' },

  jerseyBadge: {
    width: 30,
    height: 30,
    borderRadius: radius[2],
    backgroundColor: a.backgroundElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  jerseyText: { fontSize: font.label, fontFamily: 'Inter_700Bold', color: a.textPrimary },

  playerName: {
    flex: 1,
    fontSize: font.body,
    fontFamily: 'Inter_500Medium',
    color: a.textPrimary,
  },
  playerNameDimmed: { color: a.textMuted },

  badge: {
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
    borderRadius: radius[2],
    minWidth: 58,
    alignItems: 'center',
  },
  badgeText: { fontSize: font.caption, fontFamily: 'Inter_700Bold', letterSpacing: 0.3, color: a.textPrimary },
  badgeStarter: { backgroundColor: a.muted, borderWidth: 1, borderColor: a.color },
  badgeBench: { backgroundColor: a.backgroundElevated },
  badgeAbsent: { backgroundColor: 'transparent', borderWidth: 1, borderColor: a.backgroundElevated },
  badgeLibero: { backgroundColor: a.libero + '25', borderWidth: 1, borderColor: a.libero },

  emptyText: { fontSize: font.label, color: a.textMuted, padding: spacing[4], textAlign: 'center' },

  footer: {
    padding: spacing[4],
    borderTopWidth: 1,
    borderTopColor: a.backgroundElevated,
  },
});

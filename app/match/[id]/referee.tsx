import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { Alert, FlatList, Image, Modal, Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import { Text } from '../../../src/components/ui/Text';

const BALL_IMG = require('../../../assets/images/ballon.png');
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { Flag, ArrowLeft, RotateCcw } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

import { getMatchById, createSet, getSetsForMatch, updateSet, updateMatchStatus } from '../../../src/services/matchService';
import { stopMatch } from '../../../src/services/stopMatchService';
import { addEvent, addDirectPointCorrection } from '../../../src/services/eventService';
import { getPlayersByTeam } from '../../../src/services/playerService';
import { recordSubstitution } from '../../../src/features/match/recordSubstitution';
import { recordTimeout, undoQuickMatchEvent, type QuickMatchSetContext } from '../../../src/features/match/quickMatchEvents';
import { useScoringStore } from '../../../src/stores/scoringStore';
import { useSettingsStore } from '../../../src/stores/settingsStore';
import { getTeamById } from '../../../src/services/teamService';
import { isSetWon, isMatchWon, isLastSet, getTotalSets, canRequestTimeout } from '../../../src/utils/volleyball-rules';
import { ScoreButton } from '../../../src/components/scoring/ScoreButton';
import { SetTracker } from '../../../src/components/scoring/SetTracker';
import { SubstitutionSheet } from '../../../src/components/scoring/SubstitutionSheet';
import { TimeoutTimerSheet } from '../../../src/components/scoring/TimeoutTimerSheet';
import { TeamNameSheet } from '../../../src/components/scoring/TeamNameSheet';
import { renameQuickMatchTeam } from '../../../src/services/quickMatchService';
import { canRenameTeams } from '../../../src/features/match/teamRename';
import { TacticalBoard } from '../../../src/components/tactical/TacticalBoard';
import { TacticalBoardIcon } from '../../../src/components/ui/TacticalBoardIcon';
import { InfoTooltip } from '../../../src/components/ui/InfoTooltip';
import type { Match } from '../../../src/models/match';
import type { Team } from '../../../src/models/team';
import type { Player } from '../../../src/models/player';
import { getPlayerShortName } from '../../../src/features/players/player-helpers';
import { takeLineupDraft } from '../../../src/features/lineup/lineupDraft';
import { buildLineupState } from '../../../src/features/lineup/lineupState';
import { resumeQuickMatch, saveStartingLineups, startingCourtForNextSet } from '../../../src/features/match/quickMatchLineup';
import { palette, spacing, radius } from '../../../src/theme/tokens';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../../src/theme/useAppTheme';
import { font } from '../../../src/theme/typography';
import { MODAL_ORIENTATIONS, isLandscape } from '../../../src/hooks/useOrientation';
import { LANDSCAPE, matchLandscapeLayout } from '../../../src/features/match/landscapeLayout';

type PointAction =
  | 'serve_ace' | 'attack_kill' | 'block_kill'
  | 'serve_fault' | 'attack_fault' | 'block_fault' | 'defense_fault';

interface PendingSetEnd {
  winnerId: string;
  winnerSide: 'home' | 'away';
  newScoreHome: number;
  newScoreAway: number;
  newSetsHome: number;
  newSetsAway: number;
  setNum: number;
  isMatchEnd: boolean;
  matchWinnerName: string;
}

const FAULT_ACTIONS = new Set<PointAction>(['serve_fault', 'attack_fault', 'block_fault', 'defense_fault']);

interface AttributionState {
  scoringTeam: 'home' | 'away';
  playerId: string | null;
  action: PointAction | null;
}

export default function RefereeScreen() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);

  const {
    match, currentSet, scoreHome, scoreAway, setsHome, setsAway,
    setScores, servingTeam, timeoutsHome, timeoutsAway, showChangeEnds,
    onCourtHome, onCourtAway, benchHome, benchAway, liberoHome, liberoAway,
    pairsHome, pairsAway, substitutionsHome, substitutionsAway,
    initMatch, hydrate, addPointEvent, removePoint, addCorrectionEvent, endCurrentSet, startNewSet,
    initLineup,
    events, dismissChangeEnds, reset,
  } = useScoringStore();

  const [homeTeam, setHomeTeam] = useState<Team | null>(null);
  const [awayTeam, setAwayTeam] = useState<Team | null>(null);
  const [homePlayers, setHomePlayers] = useState<Player[]>([]);
  const [awayPlayers, setAwayPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [showTactical, setShowTactical] = useState(false);
  const [showSubSheet, setShowSubSheet] = useState(false);
  const [subSide, setSubSide] = useState<'home' | 'away'>('home');
  const [attribution, setAttribution] = useState<AttributionState | null>(null);
  const [showTimeoutSheet, setShowTimeoutSheet] = useState(false);
  const [timeoutTeam, setTimeoutTeam] = useState<'home' | 'away'>('home');
  const [timeoutTeamName, setTimeoutTeamName] = useState('');
  const [timeoutTeamColor, setTimeoutTeamColor] = useState<string>(palette.teamHome);
  const attributionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [pendingSetEnd, setPendingSetEnd] = useState<PendingSetEnd | null>(null);
  /** Quick match: side whose team is being renamed */
  const [renameSide, setRenameSide] = useState<'home' | 'away' | null>(null);
  // Layout follows the space the window has (rotation is free on every device)
  const win = useWindowDimensions();
  const landscape = isLandscape(win);
  const land = matchLandscapeLayout(win, useSafeAreaInsets(), 1);
  const pendingSetEndTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Animated ball bounce for service indicator
  const ballY = useSharedValue(0);
  useEffect(() => {
    ballY.value = withRepeat(
      withSequence(withTiming(-5, { duration: 350 }), withTiming(0, { duration: 350 })),
      -1,
      false,
    );
  }, [ballY]);
  const ballAnimStyle = useAnimatedStyle(() => ({ transform: [{ translateY: ballY.value }] }));

  // Load match
  useEffect(() => {
    async function load() {
      if (!id) return;
      const m = await getMatchById(id);
      if (!m) return;

      const [home, away, homePlrs, awayPlrs] = await Promise.all([
        getTeamById(m.teamHomeId),
        getTeamById(m.teamAwayId),
        getPlayersByTeam(m.teamHomeId),
        getPlayersByTeam(m.teamAwayId),
      ]);
      setHomeTeam(home);
      setAwayTeam(away);
      setHomePlayers(homePlrs);
      setAwayPlayers(awayPlrs);

      // Build initial lineups (first 6 non-libero starters on court, libero on bench)
      function buildLineup(players: Player[]) {
        const liberoPlayer = players.find((p) => p.position === 'libero');
        const starters = players.filter((p) => p.position !== 'libero').slice(0, 6);
        const benchPlayers = [
          ...players.filter((p) => p.position !== 'libero').slice(6),
          ...(liberoPlayer ? [liberoPlayer] : []),
        ];
        const courtMap: Record<number, string> = {};
        starters.forEach((p, i) => { courtMap[i + 1] = p.id; });
        const liberoState = liberoPlayer
          ? { liberoId: liberoPlayer.id, isOnCourt: false, replacedPlayerId: null, replacedPosition: null }
          : null;
        return { courtMap, bench: benchPlayers, liberoState };
      }

      const draft = takeLineupDraft();
      const homeLineup = draft?.home ?? buildLineup(homePlrs);
      const awayLineup = draft?.away ?? buildLineup(awayPlrs);

      if (m.status !== 'created') {
        // Resume: replay the current set from the DB (score, rotation, court,
        // substitutions, libero) like the arbitrage screen. The default lineup
        // only stands in for matches started before lineups were saved.
        const resumed = await resumeQuickMatch(id, { home: homeLineup.courtMap, away: awayLineup.courtMap });
        if (resumed) {
          hydrate(resumed);
          setLoading(false);
          return;
        }
      }

      const live = { ...m, status: 'live' as const };
      if (m.status === 'created') await updateMatchStatus(id, 'live');
      const firstSet = (await getSetsForMatch(id))[0] ?? (await createSet(id, 1));
      initMatch(live, firstSet);
      await saveStartingLineups(live, firstSet.id, homeLineup.courtMap, awayLineup.courtMap);
      // initLineup AFTER initMatch — initMatch resets court to EMPTY_COURT
      initLineup('home', homeLineup.courtMap, homeLineup.bench, homeLineup.liberoState);
      initLineup('away', awayLineup.courtMap, awayLineup.bench, awayLineup.liberoState);
      setLoading(false);
    }
    load();
    return () => reset();
  }, [id]);

  // Auto-dismiss attribution strip after 8 s of inactivity
  useEffect(() => {
    if (attribution) {
      if (attributionTimerRef.current) clearTimeout(attributionTimerRef.current);
      attributionTimerRef.current = setTimeout(() => setAttribution(null), 8000);
    }
    return () => { if (attributionTimerRef.current) clearTimeout(attributionTimerRef.current); };
  }, [attribution]);

  // Clean up pending-set-end timer on unmount
  useEffect(() => {
    return () => { if (pendingSetEndTimerRef.current) clearTimeout(pendingSetEndTimerRef.current); };
  }, []);

  const handleAttributionSelect = useCallback(
    async (update: Partial<Pick<AttributionState, 'playerId' | 'action'>>) => {
      if (!match || !currentSet || !attribution) return;
      const next = { ...attribution, ...update };
      if (next.playerId && next.action) {
        // Both selected → record stat and dismiss
        const isFault = FAULT_ACTIONS.has(next.action);
        // Faults are attributed to the opposing team (they caused their opponents to score)
        const eventTeamId = isFault
          ? (next.scoringTeam === 'home' ? match.teamAwayId : match.teamHomeId)
          : (next.scoringTeam === 'home' ? match.teamHomeId : match.teamAwayId);
        await addEvent({
          matchId: match.id,
          setId: currentSet.id,
          eventType: next.action,
          playerId: next.playerId,
          teamId: eventTeamId,
          details: {},
        });
        setAttribution(null);
        if (attributionTimerRef.current) clearTimeout(attributionTimerRef.current);
      } else {
        // Clear player selection when switching between point/fault categories
        if (update.action && attribution.action !== null) {
          const wasFailt = FAULT_ACTIONS.has(attribution.action);
          const isNowFault = FAULT_ACTIONS.has(update.action);
          if (wasFailt !== isNowFault) next.playerId = null;
        }
        setAttribution(next);
      }
    },
    [match, currentSet, attribution],
  );

  const finalizePendingSetEnd = useCallback((info: PendingSetEnd) => {
    if (pendingSetEndTimerRef.current) clearTimeout(pendingSetEndTimerRef.current);
    setPendingSetEnd(null);
    setAttribution(null);

    if (info.isMatchEnd) {
      Alert.alert(
        t('match.matchOver'),
        t('referee.winsMatch', { name: info.matchWinnerName }),
        // justFinished → the summary may show the store review dialog
        [{ text: t('common.done'), onPress: () => router.replace(`/match/${match?.id}/summary?justFinished=1`) }],
      );
    } else {
      Alert.alert(
        t('match.setOver'),
        t('referee.setsScore', { home: info.newSetsHome, away: info.newSetsAway }),
        [{
          text: t('referee.nextSet'),
          onPress: async () => {
            if (!match) return;
            const nextSet = await createSet(match.id, info.setNum + 1);
            startNewSet(nextSet);
            // The players on court start the next set — saved so a resume replays from them
            const live = useScoringStore.getState();
            const homeCourt = startingCourtForNextSet(live.onCourtHome, live.liberoHome);
            const awayCourt = startingCourtForNextSet(live.onCourtAway, live.liberoAway);
            await saveStartingLineups(match, nextSet.id, homeCourt, awayCourt);
            const homeState = buildLineupState(homePlayers, homeCourt);
            const awayState = buildLineupState(awayPlayers, awayCourt);
            initLineup('home', homeCourt, homeState.bench, homeState.liberoState);
            initLineup('away', awayCourt, awayState.bench, awayState.liberoState);
          },
        }],
      );
    }
  }, [match, t, router, startNewSet, homePlayers, awayPlayers, initLineup]);

  const handlePoint = useCallback(async (team: 'home' | 'away') => {
    if (!match || !currentSet) return;
    if (currentSet.winnerTeamId) return;

    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    const eventType = team === 'home' ? 'point_home' : 'point_away';
    const newEvent = await addEvent({
      matchId: match.id,
      setId: currentSet.id,
      eventType,
      playerId: null,
      teamId: team === 'home' ? match.teamHomeId : match.teamAwayId,
      details: {},
    });

    addPointEvent(team, newEvent);

    // Show attribution strip (always, even if no players — fault section still useful)
    if (homePlayers.length > 0 || awayPlayers.length > 0) {
      setAttribution({ scoringTeam: team, playerId: null, action: null });
    }

    const newScoreHome = team === 'home' ? scoreHome + 1 : scoreHome;
    const newScoreAway = team === 'away' ? scoreAway + 1 : scoreAway;
    const setNum = currentSet.setNumber;
    const lastSet = isLastSet(setNum, match.config);

    // Check set win
    const homeWins = isSetWon(newScoreHome, newScoreAway, match.config, lastSet);
    const awayWins = isSetWon(newScoreAway, newScoreHome, match.config, lastSet);

    if (homeWins || awayWins) {
      const winnerTeamId = homeWins ? match.teamHomeId : match.teamAwayId;
      const winnerSide = homeWins ? 'home' : 'away';

      if (hapticsEnabled) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

      await updateSet(currentSet.id, newScoreHome, newScoreAway, winnerTeamId);
      const updatedSet = { ...currentSet, scoreHome: newScoreHome, scoreAway: newScoreAway, winnerTeamId };
      endCurrentSet(winnerSide, updatedSet);

      const newSetsHome = setsHome + (homeWins ? 1 : 0);
      const newSetsAway = setsAway + (awayWins ? 1 : 0);
      const isMatchEnd = isMatchWon(newSetsHome, match.config) || isMatchWon(newSetsAway, match.config);

      if (isMatchEnd) {
        const matchWinnerId = isMatchWon(newSetsHome, match.config) ? match.teamHomeId : match.teamAwayId;
        await updateMatchStatus(match.id, 'finished', matchWinnerId);
        useSettingsStore.getState().recordMatchFinished(match.id);
        if (hapticsEnabled) setTimeout(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success), 300);
      }

      const pendingInfo: PendingSetEnd = {
        winnerId: winnerTeamId,
        winnerSide,
        newScoreHome,
        newScoreAway,
        newSetsHome,
        newSetsAway,
        setNum,
        isMatchEnd,
        matchWinnerName: homeWins ? (homeTeam?.name ?? '') : (awayTeam?.name ?? ''),
      };
      setPendingSetEnd(pendingInfo);
      if (pendingSetEndTimerRef.current) clearTimeout(pendingSetEndTimerRef.current);
      pendingSetEndTimerRef.current = setTimeout(() => finalizePendingSetEnd(pendingInfo), 3000);
    }
  }, [match, currentSet, scoreHome, scoreAway, setsHome, setsAway, homeTeam, awayTeam, homePlayers, awayPlayers, finalizePendingSetEnd]);

  const setContext = useCallback((): QuickMatchSetContext | null => {
    if (!match || !currentSet) return null;
    return { matchId: match.id, setId: currentSet.id, homeTeamId: match.teamHomeId, awayTeamId: match.teamAwayId };
  }, [match, currentSet]);

  // Point, substitution or timeout: the last event is cancelled and reverted
  const handleUndo = useCallback(async () => {
    const ctx = setContext();
    if (!ctx) return;
    const undone = await undoQuickMatchEvent(ctx, { home: homePlayers, away: awayPlayers });
    if (undone && hapticsEnabled) Haptics.selectionAsync();
  }, [setContext, hapticsEnabled, homePlayers, awayPlayers]);

  const handleRemovePoint = useCallback(async (team: 'home' | 'away') => {
    if (!match || !currentSet) return;
    const newEvent = await addDirectPointCorrection(match.id, currentSet.id, team);
    addCorrectionEvent(team, newEvent);
    if (hapticsEnabled) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  }, [match, currentSet, hapticsEnabled, addCorrectionEvent]);

  const handleSubConfirm = useCallback(async (opts: {
    playerOutId: string;
    playerInId: string;
    position: number;
    isLibero: boolean;
    isExceptional?: boolean;
  }) => {
    if (!match || !currentSet) return;
    const side = subSide;
    await recordSubstitution({
      matchId: match.id,
      setId: currentSet.id,
      teamId: side === 'home' ? match.teamHomeId : match.teamAwayId,
      side,
      roster: side === 'home' ? homePlayers : awayPlayers,
    }, opts);
    if (hapticsEnabled) Haptics.selectionAsync();
  }, [match, currentSet, subSide, homePlayers, awayPlayers, hapticsEnabled]);

  const handleTimeout = async (team: 'home' | 'away') => {
    const ctx = setContext();
    if (!match || !ctx) return;
    const timeoutsUsed = team === 'home' ? timeoutsHome : timeoutsAway;
    if (!canRequestTimeout(timeoutsUsed, match.config)) {
      Alert.alert('', t('referee.noTimeoutsLeft'));
      return;
    }
    // Saved like on the arbitrage screen: replayed on resume, undone by "Annuler"
    await recordTimeout(ctx, team);
    setTimeoutTeam(team);
    if (hapticsEnabled) Haptics.selectionAsync();
    const name = team === 'home' ? (homeTeam?.name ?? '') : (awayTeam?.name ?? '');
    const color = team === 'home' ? (homeTeam?.color ?? palette.teamHome) : palette.teamAway;
    setTimeoutTeamName(name);
    setTimeoutTeamColor(color);
    setShowTimeoutSheet(true);
  };

  const handleTimeoutCancel = async () => {
    // The timeout just recorded is the last event of the set
    const ctx = setContext();
    if (ctx) await undoQuickMatchEvent(ctx, { home: homePlayers, away: awayPlayers });
    setShowTimeoutSheet(false);
  };

  const handleEndMatch = () => {
    Alert.alert(t('referee.confirmEndMatch'), '', [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('match.endMatch'),
        style: 'destructive',
        onPress: async () => {
          if (match) {
            await stopMatch(match.id);
            router.replace(`/match/${match.id}/summary`);
          }
        },
      },
    ]);
  };

  async function handleRename(name: string) {
    const side = renameSide;
    if (!match || !side) return;
    setRenameSide(null);
    try {
      const saved = await renameQuickMatchTeam(match.id, side, name);
      if (saved === null) return;
      const update = (team: Team | null) => (team ? { ...team, name: saved, shortName: null } : team);
      if (side === 'home') setHomeTeam(update);
      else setAwayTeam(update);
    } catch {
      Alert.alert(t('common.error'), t('common.actionFailed'));
    }
  }

  if (loading || !match || !homeTeam || !awayTeam) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>{t('common.loading')}</Text>
      </View>
    );
  }

  const maxSets = getTotalSets(match.config);
  const currentSetNum = currentSet?.setNumber ?? 1;
  const maxTimeouts = match.config.timeoutsPerSet ?? 2;
  const setIsOver = !!currentSet?.winnerTeamId;
  const renamable = canRenameTeams(match);

  // Pieces of the playing area, placed in rows (portrait) or per team (landscape).
  // Defined once so both layouts show exactly the same controls.
  const setTracker = (
    <SetTracker
      setScores={setScores}
      currentSetNumber={currentSetNum}
      maxSets={maxSets}
      compact={landscape}
    />
  );
  const help = <InfoTooltip textKey="help.referee" />;
  const homeScore = (
    <ScoreButton
      fitColumn
      teamName={homeTeam.name}
      score={scoreHome}
      teamColor={homeTeam.color || palette.teamHome}
      onNamePress={renamable ? () => setRenameSide('home') : undefined}
      nameHint={t('referee.renameTeamHint')}
      onPress={() => handlePoint('home')}
      onRemove={() => handleRemovePoint('home')}
      disabled={setIsOver || showTimeoutSheet}
    />
  );
  const awayScore = (
    <ScoreButton
      fitColumn
      teamName={awayTeam.name}
      score={scoreAway}
      teamColor={palette.teamAway}
      onNamePress={renamable ? () => setRenameSide('away') : undefined}
      nameHint={t('referee.renameTeamHint')}
      onPress={() => handlePoint('away')}
      onRemove={() => handleRemovePoint('away')}
      disabled={setIsOver || showTimeoutSheet}
    />
  );
  const setsScore = (
    <View style={[styles.scoreSeparator, landscape && styles.scoreSeparatorLand]}>
      <Text style={styles.setsScore}>{setsHome} - {setsAway}</Text>
      <Text style={styles.setLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{t('match.sets')}</Text>
    </View>
  );
  const serviceRow = (
    <View style={styles.serviceRow}>
      {servingTeam === 'home' && <Animated.Image source={BALL_IMG} style={[styles.serviceBall, ballAnimStyle]} />}
      <View style={[styles.serviceDot, servingTeam === 'home' && styles.serviceDotActive]} />
      <Text style={styles.serviceText} numberOfLines={1}>
        {t('referee.serveIndicator')} : {servingTeam === 'home' ? homeTeam.name : awayTeam.name}
      </Text>
      <View style={[styles.serviceDot, servingTeam === 'away' && styles.serviceDotActive]} />
      {servingTeam === 'away' && <Animated.Image source={BALL_IMG} style={[styles.serviceBall, ballAnimStyle]} />}
    </View>
  );
  const homeTimeout = (
    <TimeoutIndicator
      label={homeTeam.shortName ?? homeTeam.name.slice(0, 3).toUpperCase()}
      used={timeoutsHome}
      max={match.config.unlimitedTimeouts ? Infinity : maxTimeouts}
      onPress={() => handleTimeout('home')}
      color={homeTeam.color || palette.teamHome}
    />
  );
  const awayTimeout = (
    <TimeoutIndicator
      label={awayTeam.shortName ?? awayTeam.name.slice(0, 3).toUpperCase()}
      used={timeoutsAway}
      max={match.config.unlimitedTimeouts ? Infinity : maxTimeouts}
      onPress={() => handleTimeout('away')}
      color={palette.teamAway}
      reversed
    />
  );
  const showSubs = match.format === 'indoor_6v6';
  const homeSub = showSubs && (
    <SubIndicator
      label={homeTeam.shortName ?? homeTeam.name.slice(0, 3).toUpperCase()}
      used={substitutionsHome}
      max={match.config.unlimitedSubstitutions ? null : (match.config.substitutionsPerSet ?? 6)}
      color={homeTeam.color || palette.teamHome}
      onPress={() => { setSubSide('home'); setShowSubSheet(true); }}
    />
  );
  const awaySub = showSubs && (
    <SubIndicator
      label={awayTeam.shortName ?? awayTeam.name.slice(0, 3).toUpperCase()}
      used={substitutionsAway}
      max={match.config.unlimitedSubstitutions ? null : (match.config.substitutionsPerSet ?? 6)}
      color={palette.teamAway}
      onPress={() => { setSubSide('away'); setShowSubSheet(true); }}
      reversed
    />
  );
  // Attribution strip — appears after each point
  const attributionStrip = attribution && (
    <AttributionStrip
      scoringTeam={attribution.scoringTeam}
      homePlayers={homePlayers}
      awayPlayers={awayPlayers}
      homeColor={homeTeam?.color ?? palette.teamHome}
      awayColor={palette.teamAway}
      selectedPlayerId={attribution.playerId}
      selectedAction={attribution.action}
      onSelectPlayer={(id) => handleAttributionSelect({ playerId: id })}
      onSelectAction={(action) => handleAttributionSelect({ action })}
      onDismiss={() => setAttribution(null)}
      t={t}
    />
  );
  // Set-end banner — visible for 3 s after the last point
  const setEndBanner = pendingSetEnd && (
    <View style={styles.setEndBanner}>
      <View style={{ flex: 1 }}>
        <Text style={styles.setEndBannerTitle}>
          {pendingSetEnd.isMatchEnd ? t('match.matchOver') : t('match.setOver')} !
        </Text>
        <Text style={styles.setEndBannerSubtitle}>{t('stats.setEndStats')}</Text>
      </View>
      <Pressable
        onPress={() => finalizePendingSetEnd(pendingSetEnd)}
        style={styles.setEndBannerBtn}
        accessibilityRole="button"
      >
        <Text style={styles.setEndBannerBtnText}>
          {pendingSetEnd.isMatchEnd ? t('common.done') : t('referee.nextSet')} →
        </Text>
      </Pressable>
    </View>
  );
  // Fixed 4-column bar — the former horizontal scroll pushed "End match" off small screens
  const actionsBar = (
    <View style={[styles.actionsRow, landscape && styles.actionsRowLand]}>
      <ActionButton
        icon={<ArrowLeft size={18} color={colors.textSecondary} />}
        label={t('arbitrage.actionMenu')}
        accessibilityLabel={t('home.backToMenu')}
        onPress={() => {
          Alert.alert(t('home.quitMatch'), '', [
            { text: t('common.cancel'), style: 'cancel' },
            { text: t('home.backToMenu'), onPress: () => router.replace('/') },
          ]);
        }}
      />
      <ActionButton
        icon={<RotateCcw size={18} color={setIsOver ? colors.textMuted : colors.textSecondary} />}
        label={t('match.undo')}
        onPress={handleUndo}
        disabled={setIsOver}
      />
      <ActionButton
        icon={<TacticalBoardIcon size={18} />}
        label={t('referee.actionTactical')}
        accessibilityLabel={t('tactical.title')}
        onPress={() => setShowTactical(true)}
      />
      <ActionButton
        icon={<Flag size={18} color={colors.error} />}
        label={t('arbitrage.actionEnd')}
        accessibilityLabel={t('match.endMatch')}
        onPress={handleEndMatch}
        danger
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      {/* One slot for the playing area: the sheets below keep their place in the tree,
          so turning the device never closes a sheet or resets the timeout countdown */}
      {landscape ? (
        // Landscape (docs/plans/1.3.md §2.3 A): each team on its side, sets / serve /
        // attribution in the centre over the whole height
        <View style={styles.land} testID="referee-landscape">
          <View style={[styles.landTeam, { width: land.teamWidth }]}>
            <View style={styles.landScore}>{homeScore}</View>
            <View style={styles.landControls}>{homeTimeout}{homeSub}</View>
          </View>
          <View style={styles.landCentre}>
            <View style={styles.landSetsRow}>{setTracker}</View>
            <View style={styles.landHeader}>{setsScore}{help}</View>
            <ScrollView style={styles.landMiddle} contentContainerStyle={styles.landMiddleContent}>
              {serviceRow}
              {setEndBanner}
              {attributionStrip}
            </ScrollView>
            {actionsBar}
          </View>
          <View style={[styles.landTeam, { width: land.teamWidth }]}>
            <View style={styles.landScore}>{awayScore}</View>
            <View style={styles.landControls}>{awaySub}{awayTimeout}</View>
          </View>
        </View>
      ) : (
        <>
          {/* Sets tracker */}
          <View style={styles.setsRow}>
            {setTracker}
            {help}
          </View>

          {/* Score area */}
          <View style={styles.scoreArea}>
            {homeScore}
            {setsScore}
            {awayScore}
          </View>

          {/* Service indicator */}
          {serviceRow}

          {/* Timeouts */}
          <View style={styles.infoRow}>
            {homeTimeout}
            {awayTimeout}
          </View>

          {/* Substitution row */}
          {showSubs && (
            <View style={styles.subRow}>
              {homeSub}
              <Text style={styles.subSeparator}>{t('match.substitution')}</Text>
              {awaySub}
            </View>
          )}

          {attributionStrip}
          {setEndBanner}

          {/* Bottom actions */}
          {actionsBar}
        </>
      )}

      {/* Quick match: rename a team (tap on its name) */}
      <TeamNameSheet
        visible={renameSide !== null}
        name={renameSide === 'away' ? awayTeam.name : homeTeam.name}
        teamColor={renameSide === 'away' ? palette.teamAway : (homeTeam.color || palette.teamHome)}
        onClose={() => setRenameSide(null)}
        onSave={handleRename}
      />

      {/* Timeout countdown sheet */}
      <TimeoutTimerSheet
        visible={showTimeoutSheet}
        teamName={timeoutTeamName}
        teamColor={timeoutTeamColor}
        onEnd={() => setShowTimeoutSheet(false)}
        onCancel={handleTimeoutCancel}
      />

      {/* Substitution sheet */}
      <SubstitutionSheet
        visible={showSubSheet}
        onClose={() => setShowSubSheet(false)}
        side={subSide}
        teamName={subSide === 'home' ? (homeTeam?.name ?? '') : (awayTeam?.name ?? '')}
        teamColor={subSide === 'home' ? (homeTeam?.color ?? palette.teamHome) : palette.teamAway}
        allPlayers={subSide === 'home' ? homePlayers : awayPlayers}
        onCourt={subSide === 'home' ? onCourtHome : onCourtAway}
        bench={subSide === 'home' ? benchHome : benchAway}
        libero={subSide === 'home' ? liberoHome : liberoAway}
        pairs={subSide === 'home' ? pairsHome : pairsAway}
        subsUsed={subSide === 'home' ? substitutionsHome : substitutionsAway}
        config={match.config}
        format={match.format}
        mode={match.mode}
        onConfirm={handleSubConfirm}
        // Same rules and messages as the arbitrage screen (rulesValidator)
        strict
        isTeamServing={servingTeam === subSide}
        setEvents={events}
        sanctionEventsForSet={[]}
        sanctionEventsForMatch={[]}
      />

      {/* Tactical board */}
      <TacticalBoard
        visible={showTactical}
        onClose={() => setShowTactical(false)}
        format={match.format}
        homeTeamId={match.teamHomeId}
        awayTeamId={match.teamAwayId}
        homeTeamName={homeTeam.name}
        awayTeamName={awayTeam.name}
        matchId={match.id}
        homePlayers={homePlayers}
        awayPlayers={awayPlayers}
      />

      {/* Change ends modal (beach) */}
      <Modal supportedOrientations={MODAL_ORIENTATIONS} visible={showChangeEnds} transparent animationType="fade">
        <View style={styles.changeEndsOverlay}>
          <View style={styles.changeEndsCard}>
            <Text style={styles.changeEndsTitle}>{t('match.changeEnds')}</Text>
            <Pressable
              style={styles.changeEndsBtn}
              onPress={dismissChangeEnds}
              accessibilityRole="button"
            >
              <Text style={styles.changeEndsBtnText}>OK</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

function AttributionStrip({
  scoringTeam,
  homePlayers,
  awayPlayers,
  homeColor,
  awayColor,
  selectedPlayerId,
  selectedAction,
  onSelectPlayer,
  onSelectAction,
  onDismiss,
  t,
}: {
  scoringTeam: 'home' | 'away';
  homePlayers: Player[];
  awayPlayers: Player[];
  homeColor: string;
  awayColor: string;
  selectedPlayerId: string | null;
  selectedAction: PointAction | null;
  onSelectPlayer: (id: string) => void;
  onSelectAction: (action: PointAction) => void;
  onDismiss: () => void;
  t: ReturnType<typeof useTranslation>['t'];
}) {
  const colors = useAppTheme();
  const attrStyles = useThemedStyles(makeAttrStyles);
  const isFaultAction = selectedAction ? FAULT_ACTIONS.has(selectedAction) : false;
  // Points → scoring team's players; Faults → opposing team's players (they made the error)
  const players = isFaultAction
    ? (scoringTeam === 'home' ? awayPlayers : homePlayers)
    : (scoringTeam === 'home' ? homePlayers : awayPlayers);
  const teamColor = scoringTeam === 'home' ? homeColor : awayColor;
  const chipColor = isFaultAction ? colors.error : teamColor;

  const POINT_ACTIONS: { key: PointAction; label: string }[] = [
    { key: 'serve_ace', label: t('referee.attribution.ace') },
    { key: 'attack_kill', label: t('referee.attribution.attack') },
    { key: 'block_kill', label: t('referee.attribution.block') },
  ];

  const FAULT_ACTION_LIST: { key: PointAction; label: string }[] = [
    { key: 'serve_fault', label: t('referee.attribution.serveFault') },
    { key: 'attack_fault', label: t('referee.attribution.attackFault') },
    { key: 'block_fault', label: t('referee.attribution.blockFault') },
    { key: 'defense_fault', label: t('referee.attribution.defenseFault') },
  ];

  return (
    <View style={attrStyles.strip}>
      <View style={attrStyles.header}>
        <Text style={attrStyles.title}>{t('referee.attribution.who')}</Text>
        <Pressable onPress={onDismiss} accessibilityRole="button" style={attrStyles.skipBtn}>
          <Text style={attrStyles.skipText}>{t('referee.attribution.skip')}</Text>
        </Pressable>
      </View>

      {/* Player chips — scoring team for points, opposing team for faults */}
      {players.length > 0 && (
        <FlatList
          horizontal
          data={players}
          keyExtractor={(p) => p.id}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={attrStyles.playerList}
          renderItem={({ item }) => {
            const isSelected = item.id === selectedPlayerId;
            const isLibero = item.position === 'libero';
            const activeChipColor = isLibero ? colors.libero : chipColor;
            return (
              <Pressable
                style={[attrStyles.playerChip, isSelected && { borderColor: activeChipColor, backgroundColor: activeChipColor + '20' }]}
                onPress={() => onSelectPlayer(item.id)}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
              >
                <Text style={[attrStyles.playerNum, isSelected && { color: activeChipColor }]}>
                  {isLibero ? '⚡' : ''}#{item.number}
                </Text>
                <Text style={attrStyles.playerName} numberOfLines={1}>{getPlayerShortName(item)}</Text>
              </Pressable>
            );
          }}
        />
      )}

      {/* Points section */}
      <View style={attrStyles.sectionBlock}>
        <Text style={attrStyles.sectionTitle}>{t('referee.attribution.pointsSection')}</Text>
        <View style={attrStyles.actions}>
          {POINT_ACTIONS.map(({ key, label }) => {
            const isSelected = key === selectedAction;
            return (
              <Pressable
                key={key}
                style={[attrStyles.actionBtn, isSelected && { borderColor: teamColor, backgroundColor: teamColor + '20' }]}
                onPress={() => onSelectAction(key)}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
              >
                <Text style={[attrStyles.actionText, isSelected && { color: teamColor }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Faults section */}
      <View style={attrStyles.sectionBlock}>
        <Text style={[attrStyles.sectionTitle, attrStyles.faultSectionTitle]}>{t('referee.attribution.faultsSection')}</Text>
        <View style={attrStyles.actions}>
          {FAULT_ACTION_LIST.map(({ key, label }) => {
            const isSelected = key === selectedAction;
            return (
              <Pressable
                key={key}
                style={[attrStyles.actionBtn, isSelected && { borderColor: colors.error, backgroundColor: colors.error + '20' }]}
                onPress={() => onSelectAction(key)}
                accessibilityRole="radio"
                accessibilityState={{ selected: isSelected }}
              >
                <Text style={[attrStyles.actionText, isSelected && { color: colors.error }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const makeAttrStyles = (a: AppTheme) => StyleSheet.create({
  strip: {
    marginHorizontal: spacing[4],
    marginBottom: spacing[2],
    backgroundColor: a.backgroundSurface,
    borderRadius: radius[4],
    borderWidth: 1,
    borderColor: a.backgroundElevated,
    paddingVertical: spacing[2],
    gap: spacing[2],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[3],
  },
  title: { fontSize: font.caption, fontFamily: 'Inter_600SemiBold', color: a.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
  skipBtn: { paddingHorizontal: spacing[2], paddingVertical: spacing.half },
  skipText: { fontSize: font.caption, fontFamily: 'Inter_400Regular', color: a.textMuted },
  playerList: { paddingHorizontal: spacing[3], gap: spacing[1] },
  playerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[1],
    paddingHorizontal: spacing[2],
    paddingVertical: spacing[1],
    borderRadius: radius[5],
    backgroundColor: a.backgroundElevated,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  playerNum: { fontSize: font.caption, fontFamily: 'Inter_700Bold', color: a.textMuted },
  playerName: { fontSize: font.caption, fontFamily: 'Inter_500Medium', color: a.textSecondary, maxWidth: 72 },
  sectionBlock: { gap: spacing[1], paddingHorizontal: spacing[3] },
  sectionTitle: { fontSize: font.caption, fontFamily: 'Inter_600SemiBold', color: a.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
  faultSectionTitle: { color: a.error + 'AA' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing[1] },
  actionBtn: {
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[2],
    borderRadius: radius[3],
    backgroundColor: a.backgroundElevated,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'transparent',
  },
  actionText: { fontSize: font.label, fontFamily: 'Inter_600SemiBold', color: a.textSecondary },
});

function SubIndicator({
  label, used, max, color, onPress, reversed,
}: {
  label: string;
  used: number;
  max: number | null;
  color: string;
  onPress: () => void;
  reversed?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  const dots = max !== null ? Array.from({ length: max }, (_, i) => i < used) : [];
  const full = max !== null && used >= max;
  return (
    <Pressable
      style={[styles.subGroup, reversed && styles.subGroupReversed, full && styles.subGroupFull]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Remplacement ${label}`}
    >
      <Text style={[styles.subLabel, { color }]}>{label}</Text>
      {dots.length > 0 && (
        <View style={styles.subDots}>
          {dots.map((used, i) => (
            <View key={i} style={[styles.subDot, { backgroundColor: used ? color : color + '30' }]} />
          ))}
        </View>
      )}
      {max === null && <Text style={styles.subInf}>∞</Text>}
    </Pressable>
  );
}

function ActionButton({
  icon, label, accessibilityLabel, onPress, disabled, danger,
}: {
  icon: ReactNode;
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  const colors = useAppTheme();
  return (
    <Pressable
      style={({ pressed }) => [
        styles.actionBtn,
        danger && styles.actionBtnDanger,
        disabled && styles.actionBtnDisabled,
        pressed && styles.actionBtnPressed,
      ]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
    >
      {icon}
      <Text
        style={[styles.actionText, danger && { color: colors.error }]}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.85}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function TimeoutIndicator({
  label,
  used,
  max,
  onPress,
  color,
  reversed,
}: {
  label: string;
  used: number;
  max: number;
  onPress: () => void;
  color: string;
  reversed?: boolean;
}) {
  const styles = useThemedStyles(makeStyles);
  const dots = max === Infinity ? [] : Array.from({ length: max }, (_, i) => i < used);
  return (
    <Pressable
      style={[styles.timeoutGroup, reversed && styles.timeoutGroupReversed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`Temps mort ${label}`}
    >
      <Text style={[styles.timeoutLabel, { color }]}>{label}</Text>
      {dots.length > 0 && (
        <View style={styles.timeoutDots}>
          {dots.map((used, i) => (
            <View key={i} style={[styles.timeoutDot, { backgroundColor: used ? color : color + '30' }]} />
          ))}
        </View>
      )}
      {max === Infinity && <Text style={styles.timeoutInf}>∞</Text>}
    </Pressable>
  );
}

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  loading: { flex: 1, backgroundColor: a.background, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: a.textSecondary, fontFamily: 'Inter_400Regular' },
  setsRow: { paddingTop: spacing[3], paddingBottom: spacing[2], flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingRight: spacing[3] },
  scoreArea: {
    flex: 1,
    flexDirection: 'row',
    // Each column takes the whole height and its square shrinks to fit (small screens)
    alignItems: 'stretch',
    overflow: 'hidden',
    paddingHorizontal: spacing[4],
    gap: spacing[2],
  },
  scoreSeparator: { alignItems: 'center', justifyContent: 'center', gap: spacing[1], width: 56 },
  scoreSeparatorLand: { flexDirection: 'row', width: 'auto', alignItems: 'baseline', gap: spacing[2] },

  // Landscape (rows sized by LANDSCAPE, checked by landscape-match-layout.test.ts)
  land: { flex: 1, flexDirection: 'row', padding: LANDSCAPE.GUTTER, gap: LANDSCAPE.GUTTER },
  landTeam: { gap: LANDSCAPE.GUTTER },
  landScore: { flex: 1, alignItems: 'stretch', overflow: 'hidden' },
  landControls: {
    height: LANDSCAPE.CONTROL_ROW,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    gap: spacing[2],
    paddingHorizontal: spacing[2],
    backgroundColor: a.backgroundSurface,
    borderRadius: radius[3],
    borderWidth: 1,
    borderColor: a.backgroundElevated,
  },
  landCentre: { flex: 1, minWidth: 0 },
  landSetsRow: { height: LANDSCAPE.SETS_ROW, alignItems: 'center', justifyContent: 'center' },
  landHeader: {
    height: LANDSCAPE.CENTRE_HEADER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[3],
  },
  landMiddle: { flex: 1 },
  landMiddleContent: { gap: spacing[2], paddingBottom: spacing[2] },
  setsScore: { fontSize: font.title, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  setLabel: { fontSize: font.caption, fontFamily: 'Inter_600SemiBold', color: a.textMuted, letterSpacing: 1, textTransform: 'uppercase' },
  serviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[2],
    paddingVertical: spacing[2],
    marginHorizontal: spacing[4],
    backgroundColor: a.backgroundSurface,
    borderRadius: radius[3],
    borderWidth: 1,
    borderColor: a.backgroundElevated,
    marginBottom: spacing[2],
  },
  serviceBall: { width: 28, height: 28, marginHorizontal: spacing[1] },
  serviceDot: { width: 8, height: 8, borderRadius: radius[1], backgroundColor: a.backgroundHover },
  serviceDotActive: { backgroundColor: a.fill },
  serviceText: { flexShrink: 1, fontSize: font.label, fontFamily: 'Inter_500Medium', color: a.textSecondary },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    marginBottom: spacing[1],
  },
  subRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[1],
  },
  subSeparator: { fontSize: font.caption, fontFamily: 'Inter_500Medium', color: a.textMuted, textTransform: 'uppercase', letterSpacing: 0.5 },
  subGroup: { flexDirection: 'row', alignItems: 'center', gap: spacing[1] },
  subGroupReversed: { flexDirection: 'row-reverse' },
  subGroupFull: { opacity: 0.4 },
  subLabel: { fontSize: font.caption, fontFamily: 'Inter_600SemiBold' },
  subDots: { flexDirection: 'row', gap: spacing.half },
  subDot: { width: 7, height: 7, borderRadius: 3.5 },
  subInf: { fontSize: font.label, color: a.textMuted, fontFamily: 'Inter_700Bold' },
  timeoutGroup: { flexDirection: 'row', alignItems: 'center', gap: spacing[1] },
  timeoutGroupReversed: { flexDirection: 'row-reverse' },
  timeoutLabel: { fontSize: font.label, fontFamily: 'Inter_600SemiBold' },
  timeoutDots: { flexDirection: 'row', gap: spacing[1] },
  timeoutDot: { width: 10, height: 10, borderRadius: radius[2] },
  timeoutInf: { fontSize: font.body, color: a.textMuted, fontFamily: 'Inter_700Bold' },
  actionsRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing[4],
    paddingBottom: spacing[2],
    gap: spacing[2],
  },
  actionsRowLand: { height: LANDSCAPE.ACTIONS, paddingHorizontal: 0 },
  actionBtn: {
    flex: 1,
    minWidth: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[1],
    paddingVertical: spacing[2],
    paddingHorizontal: spacing[1],
    borderRadius: radius[3],
    backgroundColor: a.backgroundSurface,
    borderWidth: 1,
    borderColor: a.backgroundElevated,
  },
  actionBtnDanger: { borderColor: a.error + '40' },
  actionBtnDisabled: { opacity: 0.5 },
  actionBtnPressed: { opacity: 0.7 },
  actionText: { fontSize: font.label, fontFamily: 'Inter_500Medium', color: a.textSecondary },
  setEndBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: a.success,
    paddingHorizontal: spacing[4],
    paddingVertical: spacing[2],
    gap: spacing[3],
  },
  setEndBannerTitle: {
    fontSize: font.label,
    fontFamily: 'Inter_700Bold',
    color: a.onFill,
  },
  setEndBannerSubtitle: {
    fontSize: font.caption,
    fontFamily: 'Inter_400Regular',
    color: 'rgba(255,255,255,0.85)',
    marginTop: 0,
  },
  setEndBannerBtn: {
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    borderRadius: radius[2],
    backgroundColor: 'rgba(255,255,255,0.22)',
  },
  setEndBannerBtnText: {
    fontSize: font.label,
    fontFamily: 'Inter_600SemiBold',
    color: a.onFill,
  },
  changeEndsOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeEndsCard: {
    backgroundColor: a.backgroundSurface,
    borderRadius: radius[5],
    padding: spacing[8],
    alignItems: 'center',
    gap: spacing[5],
    marginHorizontal: spacing[10],
  },
  changeEndsTitle: {
    fontSize: font.title,
    fontFamily: 'Inter_700Bold',
    color: a.textPrimary,
    textAlign: 'center',
  },
  changeEndsBtn: {
    backgroundColor: a.fill,
    paddingHorizontal: spacing[10],
    paddingVertical: spacing[3],
    borderRadius: radius[4],
  },
  changeEndsBtnText: { fontSize: font.body, fontFamily: 'Inter_700Bold', color: a.onFill },
});

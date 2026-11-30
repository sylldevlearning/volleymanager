import { useCallback, useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Alert, Modal, ScrollView, StyleSheet, View, Pressable, useWindowDimensions, type LayoutChangeEvent } from 'react-native';
import { Text } from '../../../src/components/ui/Text';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Flag, ArrowLeftRight, X, ListChecks, AlertTriangle, RotateCcw, Timer } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';

const BALL_IMG = require('../../../assets/images/ballon.png');
const SERVE_BALL_OFFSET = 34;

import { getMatchById, createSet, updateSet, updateMatchStatus, setMatchRefereeState, setFirstServeTeam } from '../../../src/services/matchService';
import { stopMatch } from '../../../src/services/stopMatchService';
import { addEvent, undoLastEvent } from '../../../src/services/eventService';
import { getPlayersByTeam } from '../../../src/services/playerService';
import { performSubstitution } from '../../../src/services/substitutionService';
import { saveLineup } from '../../../src/services/lineupService';
import { buildLineupState, toLineupEntries } from '../../../src/features/lineup/lineupState';
import { reconstructLiveState } from '../../../src/services/matchStateReconstruction';
import { addSanction, getSanctionsForMatch } from '../../../src/services/sanctionService';
import { getDelaySanctionOutcome, type SanctionType } from '../../../src/utils/sanctionRules';
import { useScoringStore, resolveInitialServing, type CourtMap } from '../../../src/stores/scoringStore';
import { useSettingsStore } from '../../../src/stores/settingsStore';
import { getTeamById } from '../../../src/services/teamService';
import { isSetWon, isMatchWon, isLastSet, getTotalSets } from '../../../src/utils/volleyball-rules';
import { courtSize, isTechnicalTimeout, shouldSwitchCourts } from '../../../src/features/match/formatProfile';
import { validateTimeoutRequest } from '../../../src/utils/rulesValidator';
import { getDisplayedCaptainId, needsNewActingCaptain } from '../../../src/utils/captainTracking';
import { ScoreButton } from '../../../src/components/scoring/ScoreButton';
import { SetTracker } from '../../../src/components/scoring/SetTracker';
import { SubstitutionSheet } from '../../../src/components/scoring/SubstitutionSheet';
import { TimeoutTimerSheet } from '../../../src/components/scoring/TimeoutTimerSheet';
import { SubstitutionRecapSheet } from '../../../src/components/arbitrage/SubstitutionRecapSheet';
import { SanctionSheet } from '../../../src/components/arbitrage/SanctionSheet';
import { FullCourt } from '../../../src/components/court/FullCourt';
import type { PlayerInPosition } from '../../../src/components/court/IndoorCourt';
import type { Match } from '../../../src/models/match';
import type { Team } from '../../../src/models/team';
import type { Player } from '../../../src/models/player';
import type { LiberoState } from '../../../src/models/substitution';
import type { MatchEvent } from '../../../src/models/event';
import { getPlayerShortName } from '../../../src/features/players/player-helpers';
import { palette, spacing, radius } from '../../../src/theme/tokens';
import { CoachMarks } from '../../../src/components/ui/CoachMarks';
import { InfoTooltip } from '../../../src/components/ui/InfoTooltip';
import { WarningBanner } from '../../../src/components/ui/WarningBanner';
import { timeoutWarning, substitutionWarning } from '../../../src/features/match/quotaWarnings';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../../src/theme/useAppTheme';
import { font } from '../../../src/theme/typography';
import { MODAL_ORIENTATIONS, isLandscape } from '../../../src/hooks/useOrientation';
import { LANDSCAPE, fitCourt, matchLandscapeLayout } from '../../../src/features/match/landscapeLayout';
import { SheetFrame } from '../../../src/components/ui/SheetFrame';

type SetupPhase = 'serveChoice' | null;

function buildAutoLineup(players: Player[], size = 6) {
  const liberoPlayers = players.filter((p) => p.position === 'libero');
  const nonLiberos = players.filter((p) => p.position !== 'libero');
  const starters = nonLiberos.slice(0, size);
  const bench = [...nonLiberos.slice(size), ...liberoPlayers];
  const courtMap: CourtMap = {};
  starters.forEach((p, i) => { courtMap[i + 1] = p.id; });
  const liberoState: LiberoState | null = liberoPlayers[0]
    ? { liberoId: liberoPlayers[0].id, isOnCourt: false, replacedPlayerId: null, replacedPosition: null }
    : null;
  return { courtMap, bench, liberoState };
}

function courtPlayers(
  onCourt: CourtMap,
  roster: Player[],
  libero: LiberoState | null,
  displayedCaptainId: string | null = null,
): PlayerInPosition[] {
  const result: PlayerInPosition[] = [];
  for (const [posStr, playerId] of Object.entries(onCourt)) {
    const player = roster.find((p) => p.id === playerId);
    if (!player) continue;
    result.push({
      position: Number(posStr) as 1 | 2 | 3 | 4 | 5 | 6,
      name: getPlayerShortName(player),
      number: player.number,
      isLibero: !!(libero?.isOnCourt && libero.liberoId === playerId),
      isCaptain: displayedCaptainId !== null && playerId === displayedCaptainId,
    });
  }
  return result;
}

export default function ArbitrageScreen() {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const hapticsEnabled = useSettingsStore((s) => s.hapticsEnabled);

  const {
    match, currentSet, sets, scoreHome, scoreAway, setsHome, setsAway, setScores, events,
    servingTeam, timeoutsHome, timeoutsAway,
    onCourtHome, onCourtAway, benchHome, benchAway, liberoHome, liberoAway,
    pairsHome, pairsAway, substitutionsHome, substitutionsAway,
    initMatch, addPointEvent, endCurrentSet, startNewSet,
    requestTimeout, cancelTimeout, initLineup, applySubstitution, applyLiberoExit,
    restoreLiberoToBench, reset, hydrate, recordEvent,
  } = useScoringStore();
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  // Layout follows the space the window has (rotation is free on every device)
  const landscape = isLandscape({ width: windowWidth, height: windowHeight });
  const land = matchLandscapeLayout({ width: windowWidth, height: windowHeight }, useSafeAreaInsets(), 2);
  const [courtBox, setCourtBox] = useState<{ width: number; height: number } | null>(null);
  const handleCourtLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    setCourtBox((prev) => (prev && prev.width === width && prev.height === height ? prev : { width, height }));
  };

  const [homeTeam, setHomeTeam] = useState<Team | null>(null);
  const [awayTeam, setAwayTeam] = useState<Team | null>(null);
  const [homePlayers, setHomePlayers] = useState<Player[]>([]);
  const [awayPlayers, setAwayPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [setupPhase, setSetupPhase] = useState<SetupPhase>(null);
  const [pendingMatch, setPendingMatch] = useState<Match | null>(null);
  const [servingSideChoice, setServingSideChoice] = useState<'home' | 'away'>('home');
  /** Which flow the serve-choice screen serves: the very first set, or the manual re-choice before set 5. */
  const [serveChoiceContext, setServeChoiceContext] = useState<'firstSet' | 'set5'>('firstSet');

  // Lineup set directly on this screen's court (no separate pre-match screen).
  const [lineupSetupMode, setLineupSetupMode] = useState(false);
  const [draftHomeCourt, setDraftHomeCourt] = useState<CourtMap>({});
  const [draftAwayCourt, setDraftAwayCourt] = useState<CourtMap>({});
  const [lineupPickerTarget, setLineupPickerTarget] = useState<{ side: 'home' | 'away'; position: number } | null>(null);

  const [showSubSheet, setShowSubSheet] = useState(false);
  const [subSide, setSubSide] = useState<'home' | 'away'>('home');
  const [showTimeoutSheet, setShowTimeoutSheet] = useState(false);
  const [timeoutTeam, setTimeoutTeam] = useState<'home' | 'away'>('home');
  const [timeoutTeamName, setTimeoutTeamName] = useState('');
  const [timeoutTeamColor, setTimeoutTeamColor] = useState<string>(palette.teamHome);
  const [preselectedOut, setPreselectedOut] = useState<{ id: string; position: number } | null>(null);
  const [showRecap, setShowRecap] = useState(false);
  const [showSanctionSheet, setShowSanctionSheet] = useState(false);
  const [sanctionSide, setSanctionSide] = useState<'home' | 'away'>('home');
  /** All non-cancelled sanction events for the match — loaded on mount, kept in sync on add/undo, fed to rulesValidator. */
  const [sanctionEvents, setSanctionEvents] = useState<MatchEvent[]>([]);
  /** Which visual side (left/right) each team is drawn on — toggled manually by the referee, never automatically. */
  const [sidesSwapped, setSidesSwapped] = useState(false);

  // First-use help bubbles anchors
  const scoreAreaRef = useRef<View>(null);
  const swapBtnRef = useRef<View>(null);
  const actionsRef = useRef<View>(null);
  const undoRef = useRef<View>(null);

  // Serve indicator ball — follows the serving team, and the visual side it's
  // drawn on when the referee swaps sides with the ⇄ arrows (computed from
  // primitive state only, so this can run before any early-return below).
  const isServingLeft = !lineupSetupMode && servingTeam === (sidesSwapped ? 'away' : 'home');
  const serveBallX = useSharedValue(isServingLeft ? -SERVE_BALL_OFFSET : SERVE_BALL_OFFSET);
  useEffect(() => {
    serveBallX.value = withTiming(isServingLeft ? -SERVE_BALL_OFFSET : SERVE_BALL_OFFSET, { duration: 280 });
  }, [isServingLeft, serveBallX]);
  const serveBallStyle = useAnimatedStyle(() => ({ transform: [{ translateX: serveBallX.value }] }));

  // In-game captain: the registered captain resumes automatically whenever
  // they're back on court; while they're off court, a manually-designated
  // stand-in (acting captain) is marked instead.
  const [actingCaptainHomeId, setActingCaptainHomeId] = useState<string | null>(null);
  const [actingCaptainAwayId, setActingCaptainAwayId] = useState<string | null>(null);
  const [captainPickerSide, setCaptainPickerSide] = useState<'home' | 'away' | null>(null);

  useEffect(() => {
    if (!match || lineupSetupMode) return;
    const onCourtIds = Object.values(onCourtHome);
    if (needsNewActingCaptain({ registeredCaptainId: match.captainHomeId, actingCaptainId: actingCaptainHomeId, onCourtPlayerIds: onCourtIds })) {
      setCaptainPickerSide('home');
    } else if (match.captainHomeId && onCourtIds.includes(match.captainHomeId) && actingCaptainHomeId !== null) {
      setActingCaptainHomeId(null);
    }
  }, [match, lineupSetupMode, onCourtHome, actingCaptainHomeId]);

  useEffect(() => {
    if (!match || lineupSetupMode) return;
    const onCourtIds = Object.values(onCourtAway);
    if (needsNewActingCaptain({ registeredCaptainId: match.captainAwayId, actingCaptainId: actingCaptainAwayId, onCourtPlayerIds: onCourtIds })) {
      setCaptainPickerSide('away');
    } else if (match.captainAwayId && onCourtIds.includes(match.captainAwayId) && actingCaptainAwayId !== null) {
      setActingCaptainAwayId(null);
    }
  }, [match, lineupSetupMode, onCourtAway, actingCaptainAwayId]);

  const handleAssignActingCaptain = useCallback((playerId: string) => {
    if (captainPickerSide === 'home') setActingCaptainHomeId(playerId);
    else if (captainPickerSide === 'away') setActingCaptainAwayId(playerId);
    setCaptainPickerSide(null);
  }, [captainPickerSide]);

  // Persist referee-only screen state (side swap, acting captains) so a
  // resumed match redraws identically — these aren't derivable from match_events.
  useEffect(() => {
    if (!match || lineupSetupMode) return;
    setMatchRefereeState(match.id, { sidesSwapped, actingCaptainHomeId, actingCaptainAwayId });
  }, [match, lineupSetupMode, sidesSwapped, actingCaptainHomeId, actingCaptainAwayId]);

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
      setSanctionEvents(await getSanctionsForMatch(m.id));

      if (m.status === 'created') {
        // Brand-new match: manual serve choice, then the I-VI lineup is set
        // directly on this screen's court (see handleValidateLineup).
        setPendingMatch(m);
        setSetupPhase('serveChoice');
        setLoading(false);
        return;
      }

      // Resuming an already-live match: rebuild score, rotation, lineups,
      // libero/captain state, timeouts, substitutions and the referee's own
      // side-swap choice purely from what's persisted — the referee can close
      // the app mid-match and resume exactly where they left off.
      const reconstructed = await reconstructLiveState(id);
      if (reconstructed) {
        hydrate(reconstructed);
        setSidesSwapped(reconstructed.sidesSwapped);
        setActingCaptainHomeId(reconstructed.actingCaptainHomeId);
        setActingCaptainAwayId(reconstructed.actingCaptainAwayId);
        setLoading(false);
        return;
      }

      // Defensive fallback (no sets persisted yet for a non-'created' match —
      // shouldn't normally happen): start set 1 with a default lineup.
      const activeSet = await createSet(id, 1, m.firstServeTeamId ?? m.teamHomeId);
      initMatch(m, activeSet);
      const homeLineup = buildAutoLineup(homePlrs, courtSize(m.format));
      const awayLineup = buildAutoLineup(awayPlrs, courtSize(m.format));
      initLineup('home', homeLineup.courtMap, homeLineup.bench, homeLineup.liberoState);
      initLineup('away', awayLineup.courtMap, awayLineup.bench, awayLineup.liberoState);
      await saveLineup(m.id, activeSet.id, m.teamHomeId, toLineupEntries(homeLineup.courtMap));
      await saveLineup(m.id, activeSet.id, m.teamAwayId, toLineupEntries(awayLineup.courtMap));
      setLoading(false);
    }
    load();
    return () => reset();
  }, [id]);

  // Creates the next set, switches the store to it (carrying the previous
  // on-court lineup over as a starting point), then opens the same in-screen
  // lineup editor used for set 1 — pre-filled and still editable — before
  // play can resume. Shared by the automatic (sets 2-4) and set-5 (after a
  // fresh manual serve choice) transitions.
  const createAndEnterSetLineup = useCallback(async (setNumber: number, servingTeamId: string) => {
    if (!match) return;
    const nextSet = await createSet(match.id, setNumber, servingTeamId);
    startNewSet(nextSet);
    const carriedOver = useScoringStore.getState();
    setDraftHomeCourt(carriedOver.onCourtHome);
    setDraftAwayCourt(carriedOver.onCourtAway);
    setLineupSetupMode(true);
  }, [match, startNewSet]);

  const handleServeChosen = useCallback(async (side: 'home' | 'away') => {
    if (serveChoiceContext === 'set5') {
      if (!match) return;
      const servingTeamId = side === 'home' ? match.teamHomeId : match.teamAwayId;
      await createAndEnterSetLineup(5, servingTeamId);
      setSetupPhase(null);
      return;
    }
    setServingSideChoice(side);
    setSetupPhase(null);
    setDraftHomeCourt({});
    setDraftAwayCourt({});
    setLineupSetupMode(true);
  }, [serveChoiceContext, match, createAndEnterSetLineup]);

  const handleLineupPositionTap = useCallback((side: 'home' | 'away', pos: number) => {
    const draft = side === 'home' ? draftHomeCourt : draftAwayCourt;
    const setDraft = side === 'home' ? setDraftHomeCourt : setDraftAwayCourt;
    if (draft[pos]) {
      setDraft((prev) => {
        const next = { ...prev };
        delete next[pos];
        return next;
      });
      return;
    }
    setLineupPickerTarget({ side, position: pos });
  }, [draftHomeCourt, draftAwayCourt]);

  const handleLineupAssign = useCallback((playerId: string) => {
    if (!lineupPickerTarget) return;
    const { side, position } = lineupPickerTarget;
    const setDraft = side === 'home' ? setDraftHomeCourt : setDraftAwayCourt;
    setDraft((prev) => ({ ...prev, [position]: playerId }));
    setLineupPickerTarget(null);
  }, [lineupPickerTarget]);

  // 6 places in 6×6, 4 / 3 / 2 in the small formats
  const lineupSize = courtSize((match ?? pendingMatch)?.format ?? 'indoor_6v6');
  const isHomeLineupComplete = Object.keys(draftHomeCourt).length === lineupSize;
  const isAwayLineupComplete = Object.keys(draftAwayCourt).length === lineupSize;

  const handleValidateLineup = useCallback(async () => {
    if (!id || !isHomeLineupComplete || !isAwayLineupComplete) return;

    if (pendingMatch) {
      // Very first set: the match doesn't go 'live' (and set 1 doesn't exist)
      // until this lineup is actually confirmed.
      const m = pendingMatch;
      const servingTeamId = servingSideChoice === 'home' ? m.teamHomeId : m.teamAwayId;

      await updateMatchStatus(id, 'live');
      await setFirstServeTeam(id, servingTeamId);
      const firstSet = await createSet(id, 1, servingTeamId);
      initMatch({ ...m, status: 'live', firstServeTeamId: servingTeamId }, firstSet);

      const homeState = buildLineupState(homePlayers, draftHomeCourt);
      const awayState = buildLineupState(awayPlayers, draftAwayCourt);
      initLineup('home', draftHomeCourt, homeState.bench, homeState.liberoState);
      initLineup('away', draftAwayCourt, awayState.bench, awayState.liberoState);

      await saveLineup(m.id, firstSet.id, m.teamHomeId, toLineupEntries(draftHomeCourt));
      await saveLineup(m.id, firstSet.id, m.teamAwayId, toLineupEntries(draftAwayCourt));

      setPendingMatch(null);
      setLineupSetupMode(false);
      return;
    }

    // Re-entered lineup before a later set (2-5): the set was already created
    // and switched to (createAndEnterSetLineup), so just confirm the I-VI
    // assignment — pre-filled with the previous set's, but editable.
    if (!match || !currentSet) return;
    const homeState = buildLineupState(homePlayers, draftHomeCourt);
    const awayState = buildLineupState(awayPlayers, draftAwayCourt);
    initLineup('home', draftHomeCourt, homeState.bench, homeState.liberoState);
    initLineup('away', draftAwayCourt, awayState.bench, awayState.liberoState);

    await saveLineup(match.id, currentSet.id, match.teamHomeId, toLineupEntries(draftHomeCourt));
    await saveLineup(match.id, currentSet.id, match.teamAwayId, toLineupEntries(draftAwayCourt));

    setLineupSetupMode(false);
    Alert.alert(t('match.changeEnds'), t('arbitrage.changeEndsHint'));
  }, [id, isHomeLineupComplete, isAwayLineupComplete, pendingMatch, servingSideChoice, draftHomeCourt, draftAwayCourt, homePlayers, awayPlayers, match, currentSet, initMatch, initLineup, t]);

  // Creates the next set, switches the store to it (carrying the previous
  // on-court lineup over as a starting point), then opens the same in-screen
  // lineup editor used for set 1 — pre-filled and still editable — before
  // play can resume. Shared by the automatic (sets 2-4) and set-5 (after a
  // fresh manual serve choice) transitions.
  // Everything that happens once a point is on the board, regardless of
  // whether it came from a direct tap or a sanction's awarded point: court
  // rotation/libero bookkeeping, set/match end detection, and the transition
  // into the next set (or match end).
  const applyScoredPointEffects = useCallback(async (team: 'home' | 'away', pointEvent: MatchEvent) => {
    if (!match || !currentSet) return;

    // Client state (score/rotation/libero) updates synchronously here. If the
    // rotation just forced the active libero off the court, record that as an
    // event too — the court/libero state change itself already happened above.
    const liberoAutoExit = addPointEvent(team, pointEvent);
    if (liberoAutoExit) {
      const side = liberoAutoExit.side;
      const teamId = side === 'home' ? match.teamHomeId : match.teamAwayId;
      const { event: autoExitEvent } = await performSubstitution({
        matchId: match.id,
        setId: currentSet.id,
        teamId,
        teamSide: side,
        playerOutId: liberoAutoExit.liberoId,
        playerInId: liberoAutoExit.replacedPlayerId,
        position: liberoAutoExit.position,
        isLibero: true,
        isAutomatic: true,
      });
      recordEvent(autoExitEvent);
      // The libero is available again — back on the bench, selectable for a future entry.
      const liberoRoster = side === 'home' ? homePlayers : awayPlayers;
      const liberoPlayer = liberoRoster.find((p) => p.id === liberoAutoExit.liberoId);
      if (liberoPlayer) restoreLiberoToBench(side, liberoPlayer);
    }

    const newScoreHome = team === 'home' ? scoreHome + 1 : scoreHome;
    const newScoreAway = team === 'away' ? scoreAway + 1 : scoreAway;
    const setNum = currentSet.setNumber;
    const lastSet = isLastSet(setNum, match.config);
    const homeWins = isSetWon(newScoreHome, newScoreAway, match.config, lastSet);
    const awayWins = isSetWon(newScoreAway, newScoreHome, match.config, lastSet);

    // 6×6: at 8 in the deciding set; small formats: as set up (2×2 every 7 / 5)
    if (shouldSwitchCourts(match.format, newScoreHome, newScoreAway, setNum, match.config)) {
      Alert.alert(t('match.changeEnds'), t('arbitrage.changeEndsHint'));
    }
    if (isTechnicalTimeout(newScoreHome, newScoreAway, setNum, match.config)) {
      Alert.alert(t('arbitrage.technicalTimeoutTitle'), t('arbitrage.technicalTimeoutMessage', { seconds: 30 }));
    }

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
        Alert.alert(t('match.matchOver'), '', [
          // justFinished → the summary may show the store review dialog
          { text: t('common.done'), onPress: () => router.replace(`/match/${match.id}/summary?justFinished=1`) },
        ]);
      } else {
        Alert.alert(
          t('match.setOver'),
          t('referee.setsScore', { home: newSetsHome, away: newSetsAway }),
          [{
            text: t('referee.nextSet'),
            onPress: async () => {
              const nextSetNumber = setNum + 1;
              if (nextSetNumber === 5) {
                // Deciding set — same manual serve choice as set 1, then the
                // lineup editor (handleServeChosen / handleValidateLineup).
                setServeChoiceContext('set5');
                setSetupPhase('serveChoice');
                return;
              }
              const autoSide = resolveInitialServing(match, nextSetNumber);
              const servingTeamId = autoSide === 'home' ? match.teamHomeId : match.teamAwayId;
              await createAndEnterSetLineup(nextSetNumber, servingTeamId);
            },
          }],
        );
      }
    }
  }, [match, currentSet, scoreHome, scoreAway, setsHome, setsAway, hapticsEnabled, addPointEvent, endCurrentSet, router, t, homePlayers, awayPlayers, restoreLiberoToBench, createAndEnterSetLineup]);

  const handlePoint = useCallback(async (team: 'home' | 'away') => {
    if (!match || !currentSet || currentSet.winnerTeamId) return;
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
    await applyScoredPointEffects(team, newEvent);
  }, [match, currentSet, hapticsEnabled, applyScoredPointEffects]);

  const handleUndo = useCallback(async () => {
    if (!match || !currentSet) return;
    const result = await undoLastEvent(match.id, currentSet.id);
    if (!result) return;
    // Rebuild the entire live state from the DB (score, rotation, court,
    // libero, bench, pairs, timeouts, substitutions count) instead of
    // patching the store field-by-field — undoPoint only ever reverted
    // score/serving, so undoing a substitution, timeout or libero move (or
    // the rotation a point caused) silently left the court state wrong.
    // reconstructLiveState is the same replay already used to resume a
    // closed match, so this is guaranteed consistent with it.
    const reconstructed = await reconstructLiveState(match.id);
    if (reconstructed) hydrate(reconstructed);
    // The undone event might have been a sanction (or a penalty's linked point) —
    // refetch rather than guess, so rulesValidator always sees the true state.
    setSanctionEvents(await getSanctionsForMatch(match.id));
    if (hapticsEnabled) Haptics.selectionAsync();
  }, [match, currentSet, hapticsEnabled, hydrate]);

  // ── Quota warnings: short non-blocking banner ──
  const [warning, setWarning] = useState<{ id: number; text: string } | null>(null);
  const showWarning = useCallback((text: string) => setWarning({ id: Date.now(), text }), []);
  /** Shown once the timeout timer is closed (it covers the screen while running) */
  const pendingTimeoutWarningRef = useRef<string | null>(null);

  const handleSubConfirm = useCallback(async (opts: {
    playerOutId: string;
    playerInId: string;
    position: number;
    isLibero: boolean;
    isExceptional?: boolean;
  }) => {
    if (!match || !currentSet) return;
    const side = subSide;
    const teamId = side === 'home' ? match.teamHomeId : match.teamAwayId;
    const { pair, event } = await performSubstitution({
      matchId: match.id,
      setId: currentSet.id,
      teamId,
      teamSide: side,
      playerOutId: opts.playerOutId,
      playerInId: opts.playerInId,
      position: opts.position,
      isLibero: opts.isLibero,
      isExceptional: opts.isExceptional ?? false,
    });
    applySubstitution(side, opts.playerOutId, opts.playerInId, opts.position, opts.isLibero, pair, {
      playerOut: (side === 'home' ? homePlayers : awayPlayers).find((p) => p.id === opts.playerOutId),
      isExceptional: opts.isExceptional,
    });
    recordEvent(event);
    setPreselectedOut(null);
    if (!opts.isLibero) {
      const live = useScoringStore.getState();
      const used = side === 'home' ? live.substitutionsHome : live.substitutionsAway;
      const key = substitutionWarning(used, match.config);
      const team = side === 'home' ? homeTeam?.name : awayTeam?.name;
      if (key) showWarning(t(key, { team: team ?? '' }));
    }
    if (hapticsEnabled) Haptics.selectionAsync();
  }, [match, currentSet, subSide, homePlayers, awayPlayers, homeTeam, awayTeam, applySubstitution, recordEvent, hapticsEnabled, showWarning, t]);

  const handleSanctionConfirm = useCallback(async (opts: { sanctionType: SanctionType; playerId: string | null }) => {
    if (!match || !currentSet) return;
    const side = sanctionSide;
    const teamId = side === 'home' ? match.teamHomeId : match.teamAwayId;
    const opponentTeamId = side === 'home' ? match.teamAwayId : match.teamHomeId;

    let awardsPoint: boolean;
    if (opts.sanctionType === 'penalty') {
      awardsPoint = true;
    } else if (opts.sanctionType === 'delay') {
      const priorDelays = sanctionEvents.filter((e) => e.details.sanctionType === 'delay').length;
      awardsPoint = getDelaySanctionOutcome(priorDelays).awardsPoint;
    } else {
      awardsPoint = false;
    }

    const { sanctionEvent, pointEvent } = await addSanction({
      matchId: match.id,
      setId: currentSet.id,
      teamId,
      teamSide: side,
      opponentTeamId,
      sanctionType: opts.sanctionType,
      playerId: opts.playerId,
      awardsPoint,
    });

    setSanctionEvents((prev) => [...prev, sanctionEvent]);
    recordEvent(sanctionEvent);

    if (pointEvent) {
      const scoringTeam: 'home' | 'away' = side === 'home' ? 'away' : 'home';
      await applyScoredPointEffects(scoringTeam, pointEvent);
    }
    if (hapticsEnabled) Haptics.selectionAsync();
  }, [match, currentSet, sanctionSide, sanctionEvents, applyScoredPointEffects, recordEvent, hapticsEnabled]);

  const handleTimeout = async (team: 'home' | 'away') => {
    if (!match || !currentSet) return;
    const teamName = team === 'home' ? (homeTeam?.name ?? '') : (awayTeam?.name ?? '');
    const used = team === 'home' ? timeoutsHome : timeoutsAway;
    const result = validateTimeoutRequest(used, match.config, teamName);
    if (!result.ok) {
      Alert.alert(t('arbitrage.ruleViolation'), result.message);
      return;
    }
    const timeoutEvent = await addEvent({
      matchId: match.id,
      setId: currentSet.id,
      eventType: team === 'home' ? 'timeout_home' : 'timeout_away',
      playerId: null,
      teamId: team === 'home' ? match.teamHomeId : match.teamAwayId,
      details: {},
    });
    recordEvent(timeoutEvent);
    requestTimeout(team);
    const warningKey = timeoutWarning(used + 1, match.config);
    pendingTimeoutWarningRef.current = warningKey ? t(warningKey, { team: teamName }) : null;
    setTimeoutTeam(team);
    setTimeoutTeamName(teamName);
    setTimeoutTeamColor(team === 'home' ? (homeTeam?.color ?? palette.teamHome) : palette.teamAway);
    setShowTimeoutSheet(true);
    if (hapticsEnabled) Haptics.selectionAsync();
  };

  const handleTimeoutEnd = () => {
    setShowTimeoutSheet(false);
    if (pendingTimeoutWarningRef.current) showWarning(pendingTimeoutWarningRef.current);
    pendingTimeoutWarningRef.current = null;
  };

  const handleTimeoutCancel = async () => {
    pendingTimeoutWarningRef.current = null;
    if (match && currentSet) await undoLastEvent(match.id, currentSet.id);
    cancelTimeout(timeoutTeam);
    setShowTimeoutSheet(false);
  };

  const handleLiberoExitTap = useCallback((side: 'home' | 'away') => {
    const libero = side === 'home' ? liberoHome : liberoAway;
    if (!libero?.isOnCourt || !libero.replacedPlayerId || libero.replacedPosition === null) return;
    const roster = side === 'home' ? homePlayers : awayPlayers;
    const replacedNumber = roster.find((p) => p.id === libero.replacedPlayerId)?.number ?? '';

    Alert.alert(t('arbitrage.exitLibero'), t('arbitrage.exitLiberoConfirm', { number: replacedNumber }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('arbitrage.exitLibero'),
        onPress: async () => {
          if (!match || !currentSet) return;
          const teamId = side === 'home' ? match.teamHomeId : match.teamAwayId;
          const { event } = await performSubstitution({
            matchId: match.id,
            setId: currentSet.id,
            teamId,
            teamSide: side,
            playerOutId: libero.liberoId,
            playerInId: libero.replacedPlayerId!,
            position: libero.replacedPosition!,
            isLibero: true,
            isAutomatic: false,
          });
          applyLiberoExit(side);
          recordEvent(event);
          const liberoPlayer = roster.find((p) => p.id === libero.liberoId);
          if (liberoPlayer) restoreLiberoToBench(side, liberoPlayer);
          if (hapticsEnabled) Haptics.selectionAsync();
        },
      },
    ]);
  }, [liberoHome, liberoAway, homePlayers, awayPlayers, match, currentSet, applyLiberoExit, restoreLiberoToBench, recordEvent, hapticsEnabled, t]);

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

  if (loading || !homeTeam || !awayTeam) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>{t('common.loading')}</Text>
      </View>
    );
  }

  if (setupPhase === 'serveChoice') {
    return (
      <SafeAreaView style={styles.container}>
        <ServeChoiceView homeTeam={homeTeam} awayTeam={awayTeam} onChoose={handleServeChosen} t={t} context={serveChoiceContext} />
      </SafeAreaView>
    );
  }

  if (!match && !lineupSetupMode) {
    return (
      <View style={styles.loading}>
        <Text style={styles.loadingText}>{t('common.loading')}</Text>
      </View>
    );
  }

  const maxSets = match ? getTotalSets(match.config) : 5;
  const currentSetNum = currentSet?.setNumber ?? 1;
  const setIsOver = !!currentSet?.winnerTeamId;
  const maxTimeouts = match?.config.timeoutsPerSet ?? 2;

  // Which team is drawn on which visual side — only changes when the referee
  // taps the swap arrows (never automatically).
  const leftSide: 'home' | 'away' = sidesSwapped ? 'away' : 'home';
  const rightSide: 'home' | 'away' = sidesSwapped ? 'home' : 'away';

  function sideData(side: 'home' | 'away') {
    const team = side === 'home' ? homeTeam! : awayTeam!;
    return {
      side,
      team,
      color: side === 'home' ? (team.color || palette.teamHome) : palette.teamAway,
      score: side === 'home' ? scoreHome : scoreAway,
      onCourt: lineupSetupMode ? (side === 'home' ? draftHomeCourt : draftAwayCourt) : (side === 'home' ? onCourtHome : onCourtAway),
      roster: side === 'home' ? homePlayers.filter((p) => p.position !== 'libero') : awayPlayers.filter((p) => p.position !== 'libero'),
      fullRoster: side === 'home' ? homePlayers : awayPlayers,
      libero: side === 'home' ? liberoHome : liberoAway,
      isServing: !lineupSetupMode && servingTeam === side,
      timeoutsUsed: side === 'home' ? timeoutsHome : timeoutsAway,
      setsWon: side === 'home' ? setsHome : setsAway,
      displayedCaptainId: lineupSetupMode ? null : getDisplayedCaptainId({
        registeredCaptainId: side === 'home' ? (match?.captainHomeId ?? null) : (match?.captainAwayId ?? null),
        actingCaptainId: side === 'home' ? actingCaptainHomeId : actingCaptainAwayId,
        onCourtPlayerIds: Object.values(side === 'home' ? onCourtHome : onCourtAway),
      }),
    };
  }
  const leftData = sideData(leftSide);
  const rightData = sideData(rightSide);

  function handlePositionTap(side: 'home' | 'away', pos: number) {
    if (lineupSetupMode) {
      handleLineupPositionTap(side, pos);
      return;
    }
    const data = sideData(side);
    const playerId = data.onCourt[pos];
    if (!playerId) return;
    if (data.libero?.isOnCourt && data.libero.liberoId === playerId) {
      handleLiberoExitTap(side);
      return;
    }
    setSubSide(side);
    setPreselectedOut({ id: playerId, position: pos });
    setShowSubSheet(true);
  }

  const courtWidth = Math.min(windowWidth - 24, 520);
  const courtHeight = Math.min(courtWidth * 0.62, windowHeight * 0.34);

  const liberoPickerAvailable = lineupPickerTarget
    ? (lineupPickerTarget.side === 'home' ? homePlayers : awayPlayers)
        .filter((p) => p.position !== 'libero')
        .filter((p) => !Object.values(lineupPickerTarget.side === 'home' ? draftHomeCourt : draftAwayCourt).includes(p.id))
    : [];

  // Pieces of the playing area, placed in rows (portrait) or per team (landscape).
  // Defined once so both layouts show exactly the same controls.
  const setTracker = <SetTracker setScores={setScores} currentSetNumber={currentSetNum} maxSets={maxSets} compact={landscape} />;
  const help = <InfoTooltip textKey="help.arbitrage" />;
  const leftScore = (
    <ScoreButton
      fitColumn={landscape}
      teamName={leftData.team.name}
      score={leftData.score}
      teamColor={leftData.color}
      onPress={() => handlePoint(leftData.side)}
      disabled={lineupSetupMode || setIsOver || showTimeoutSheet}
    />
  );
  const rightScore = (
    <ScoreButton
      fitColumn={landscape}
      teamName={rightData.team.name}
      score={rightData.score}
      teamColor={rightData.color}
      onPress={() => handlePoint(rightData.side)}
      disabled={lineupSetupMode || setIsOver || showTimeoutSheet}
    />
  );
  const setsScore = (
    <View style={[styles.scoreSeparator, landscape && styles.scoreSeparatorLand]}>
      <Text style={styles.setsScore}>{leftData.setsWon} - {rightData.setsWon}</Text>
      <Text style={styles.setLabel} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{t('match.sets')}</Text>
      {!lineupSetupMode && (
        <Animated.Image
          source={BALL_IMG}
          style={[styles.serveBall, serveBallStyle]}
          accessibilityLabel={t('referee.serveIndicator')}
        />
      )}
    </View>
  );
  const swapButton = (
    <Pressable
      ref={swapBtnRef}
      style={({ pressed }) => [styles.swapBtn, pressed && styles.swapBtnPressed]}
      onPress={() => setSidesSwapped((s) => !s)}
      accessibilityRole="button"
      accessibilityLabel={t('match.changeEnds')}
    >
      <ArrowLeftRight size={18} color={colors.textSecondary} />
    </Pressable>
  );
  const lineupHint = lineupSetupMode && (
    <Text style={styles.lineupHint} numberOfLines={landscape ? 2 : undefined}>
      {t('arbitrage.tapPosition')} · {leftData.team.shortName ?? leftData.team.name}: {Object.keys(leftData.onCourt).length}/6 · {rightData.team.shortName ?? rightData.team.name}: {Object.keys(rightData.onCourt).length}/6
    </Text>
  );
  // Landscape: the court fills the centre column (measured), portrait proportions kept
  const court = landscape ? (courtBox ? fitCourt(courtBox) : land.court) : { width: courtWidth, height: courtHeight };
  const fullCourt = (
    <FullCourt
      format={(match ?? pendingMatch)?.format}
      width={court.width}
      height={court.height}
      leftColor={leftData.color}
      rightColor={rightData.color}
      left={{
        players: courtPlayers(leftData.onCourt, leftData.fullRoster, lineupSetupMode ? null : leftData.libero, leftData.displayedCaptainId),
        isServing: leftData.isServing,
        liberoColor: leftData.team.liberoColor ?? undefined,
        onPositionPress: (pos) => handlePositionTap(leftData.side, pos),
      }}
      right={{
        players: courtPlayers(rightData.onCourt, rightData.fullRoster, lineupSetupMode ? null : rightData.libero, rightData.displayedCaptainId),
        isServing: rightData.isServing,
        liberoColor: rightData.team.liberoColor ?? undefined,
        onPositionPress: (pos) => handlePositionTap(rightData.side, pos),
      }}
    />
  );
  const validateLineup = (
    <View style={[styles.footer, landscape && styles.footerLand]}>
      <Pressable
        style={({ pressed }) => [
          styles.validateLineupBtn,
          (!isHomeLineupComplete || !isAwayLineupComplete) && styles.validateLineupBtnDisabled,
          pressed && styles.validateLineupBtnPressed,
        ]}
        onPress={handleValidateLineup}
        disabled={!isHomeLineupComplete || !isAwayLineupComplete}
        accessibilityRole="button"
      >
        <Text style={styles.validateLineupBtnText}>{t('arbitrage.validateLineup')}</Text>
      </Pressable>
    </View>
  );
  const timeoutsMax = match?.config.unlimitedTimeouts ? null : maxTimeouts;
  const leftCounter = (
    <CounterPill
      label={leftData.team.shortName ?? leftData.team.name.slice(0, 3).toUpperCase()}
      used={leftData.timeoutsUsed}
      max={timeoutsMax}
      color={leftData.color}
      onPress={() => handleTimeout(leftData.side)}
    />
  );
  const rightCounter = (
    <CounterPill
      label={rightData.team.shortName ?? rightData.team.name.slice(0, 3).toUpperCase()}
      used={rightData.timeoutsUsed}
      max={timeoutsMax}
      color={rightData.color}
      onPress={() => handleTimeout(rightData.side)}
      reversed
    />
  );
  const subButton = (side: 'home' | 'away') => (
    <Pressable
      style={styles.subBtn}
      onPress={() => { setSubSide(side); setPreselectedOut(null); setShowSubSheet(true); }}
      accessibilityRole="button"
    >
      <Text style={styles.subBtnText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{t('match.substitution')}</Text>
    </Pressable>
  );
  const sanctionButton = (side: 'home' | 'away') => (
    <Pressable
      style={styles.sanctionBtn}
      onPress={() => { setSanctionSide(side); setShowSanctionSheet(true); }}
      accessibilityRole="button"
    >
      <AlertTriangle size={14} color={colors.warning} />
      <Text style={styles.sanctionBtnText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{t('sanction.button')}</Text>
    </Pressable>
  );
  // Each team: Temps mort under its counter (tapping the counter still works), then Carton
  const leftTimeout = <TimeoutButton label={t('arbitrage.timeoutButton')} color={leftData.color} onPress={() => handleTimeout(leftData.side)} />;
  const rightTimeout = <TimeoutButton label={t('arbitrage.timeoutButton')} color={rightData.color} onPress={() => handleTimeout(rightData.side)} />;
  // Fixed 4-column bar — the former horizontal scroll pushed "End match" off-screen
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
        ref={undoRef}
        icon={<RotateCcw size={18} color={setIsOver ? colors.textMuted : colors.textSecondary} />}
        label={t('match.undo')}
        onPress={handleUndo}
        disabled={setIsOver}
      />
      <ActionButton
        icon={<ListChecks size={18} color={colors.textSecondary} />}
        label={t('arbitrage.actionRecap')}
        accessibilityLabel={t('arbitrage.recapButton')}
        onPress={() => setShowRecap(true)}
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
      {/* Zero-height anchor: the banner floats just below the safe area, over the sets row */}
      <View style={styles.bannerAnchor}>
        <WarningBanner message={warning} onHidden={() => setWarning(null)} />
      </View>
      {/* One slot for the playing area: the sheets below keep their place in the tree,
          so turning the device never closes a sheet or resets the timeout countdown */}
      {landscape ? (
        // Landscape (docs/plans/1.3.md §2.3 A): each team on its side with its buttons,
        // the court in the centre over the whole height
        <View style={styles.land} testID="arbitrage-landscape">
          <View ref={scoreAreaRef} collapsable={false} style={[styles.landTeam, { width: land.teamWidth }]}>
            <View style={styles.landScore}>{leftScore}</View>
            {!lineupSetupMode && (
              <View ref={actionsRef} collapsable={false} style={styles.landControls}>
                <View style={styles.landControlRow}>{leftCounter}{subButton(leftData.side)}</View>
                <View style={styles.landControlRow}>{leftTimeout}{sanctionButton(leftData.side)}</View>
              </View>
            )}
          </View>
          <View style={styles.landCentre}>
            <View style={styles.landSetsRow}>{setTracker}</View>
            <View style={styles.landHeader}>{swapButton}{setsScore}{help}</View>
            {lineupHint}
            <View style={styles.landCourt} onLayout={handleCourtLayout}>{fullCourt}</View>
            {lineupSetupMode ? validateLineup : actionsBar}
          </View>
          <View style={[styles.landTeam, { width: land.teamWidth }]}>
            <View style={styles.landScore}>{rightScore}</View>
            {!lineupSetupMode && (
              <View style={styles.landControls}>
                <View style={styles.landControlRow}>{subButton(rightData.side)}{rightCounter}</View>
                <View style={styles.landControlRow}>{sanctionButton(rightData.side)}{rightTimeout}</View>
              </View>
            )}
          </View>
        </View>
      ) : (
        <>
          <View style={styles.setsRow}>
            {setTracker}
            <View style={styles.helpBtn}>{help}</View>
          </View>

          <View ref={scoreAreaRef} collapsable={false} style={styles.scoreArea}>
            {leftScore}
            {setsScore}
            {rightScore}
          </View>

          <View style={styles.courtLabelsRow}>
            <View style={styles.courtLabel}>
              <View style={[styles.teamDot, { backgroundColor: leftData.color }]} />
              <Text style={styles.courtLabelText} numberOfLines={1}>{leftData.team.name}</Text>
            </View>
            {swapButton}
            <View style={[styles.courtLabel, styles.courtLabelRight]}>
              <Text style={[styles.courtLabelText, styles.courtLabelTextRight]} numberOfLines={1}>{rightData.team.name}</Text>
              <View style={[styles.teamDot, { backgroundColor: rightData.color }]} />
            </View>
          </View>

          {lineupHint}

          <View style={styles.courtWrap}>{fullCourt}</View>

          {lineupSetupMode ? validateLineup : (
            <>
              <View ref={actionsRef} collapsable={false}>
                <View style={styles.infoRow}>
                  {leftCounter}
                  {subButton(leftData.side)}
                  {subButton(rightData.side)}
                  {rightCounter}
                </View>
                <View style={styles.sanctionRow}>
                  {leftTimeout}
                  {sanctionButton(leftData.side)}
                  {sanctionButton(rightData.side)}
                  {rightTimeout}
                </View>
              </View>
              {actionsBar}
            </>
          )}
        </>
      )}

      <TimeoutTimerSheet
        visible={showTimeoutSheet}
        teamName={timeoutTeamName}
        teamColor={timeoutTeamColor}
        onEnd={handleTimeoutEnd}
        onCancel={handleTimeoutCancel}
      />

      {match && (
        <SubstitutionSheet
          visible={showSubSheet}
          onClose={() => { setShowSubSheet(false); setPreselectedOut(null); }}
          side={subSide}
          teamName={subSide === 'home' ? homeTeam.name : awayTeam.name}
          teamColor={subSide === 'home' ? (homeTeam.color || palette.teamHome) : palette.teamAway}
          allPlayers={subSide === 'home' ? homePlayers : awayPlayers}
          onCourt={subSide === 'home' ? onCourtHome : onCourtAway}
          bench={subSide === 'home' ? benchHome : benchAway}
          libero={subSide === 'home' ? liberoHome : liberoAway}
          pairs={subSide === 'home' ? pairsHome : pairsAway}
          subsUsed={subSide === 'home' ? substitutionsHome : substitutionsAway}
          config={match.config}
          format={match.format}
          mode={match.mode}
          isTeamServing={servingTeam === subSide}
          strict
          setEvents={events}
          sanctionEventsForSet={currentSet ? sanctionEvents.filter((e) => e.setId === currentSet.id) : []}
          sanctionEventsForMatch={sanctionEvents}
          initialOutId={preselectedOut?.id ?? null}
          initialOutPosition={preselectedOut?.position ?? null}
          onConfirm={handleSubConfirm}
        />
      )}

      {match && (
        <SanctionSheet
          visible={showSanctionSheet}
          onClose={() => setShowSanctionSheet(false)}
          teamName={sanctionSide === 'home' ? homeTeam.name : awayTeam.name}
          teamColor={sanctionSide === 'home' ? (homeTeam.color || palette.teamHome) : palette.teamAway}
          players={sanctionSide === 'home' ? homePlayers : awayPlayers}
          onConfirm={handleSanctionConfirm}
        />
      )}

      {match && (
        <SubstitutionRecapSheet
          visible={showRecap}
          onClose={() => setShowRecap(false)}
          matchId={match.id}
          sets={sets}
          homeTeam={homeTeam}
          awayTeam={awayTeam}
          homePlayers={homePlayers}
          awayPlayers={awayPlayers}
        />
      )}

      {/* Lineup setup — player picker for the tapped empty position */}
      <Modal supportedOrientations={MODAL_ORIENTATIONS} visible={lineupPickerTarget !== null} transparent animationType="fade" onRequestClose={() => setLineupPickerTarget(null)}>
        <SheetFrame onBackdropPress={() => setLineupPickerTarget(null)} sheetStyle={styles.pickerSheet}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>{t('arbitrage.choosePlayer')}</Text>
            <Pressable onPress={() => setLineupPickerTarget(null)} accessibilityRole="button">
              <X size={20} color={colors.textSecondary} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.pickerList}>
            {liberoPickerAvailable.length === 0 ? (
              <Text style={styles.emptyHint}>—</Text>
            ) : (
              liberoPickerAvailable.map((p) => (
                <Pressable key={p.id} style={styles.pickerRow} onPress={() => handleLineupAssign(p.id)} accessibilityRole="button">
                  <View style={[styles.pickerNumBadge, { borderColor: lineupPickerTarget?.side === 'home' ? leftData.color : rightData.color }]}>
                    <Text style={styles.pickerNumText}>{p.number}</Text>
                  </View>
                  <Text style={styles.pickerName}>{getPlayerShortName(p)}</Text>
                </Pressable>
              ))
            )}
          </ScrollView>
        </SheetFrame>
      </Modal>

      {/* Acting captain picker — mandatory once the registered captain leaves the court */}
      <Modal supportedOrientations={MODAL_ORIENTATIONS} visible={captainPickerSide !== null} transparent animationType="fade">
        <SheetFrame sheetStyle={styles.pickerSheet}>
          <View style={styles.pickerHeader}>
            <Text style={styles.pickerTitle}>{t('arbitrage.captainPickerTitle')}</Text>
          </View>
          <ScrollView contentContainerStyle={styles.pickerList}>
            {(() => {
              const side = captainPickerSide;
              if (!side) return null;
              const data = sideData(side);
              const onCourtRoster = data.fullRoster.filter(
                (p) => p.position !== 'libero' && Object.values(data.onCourt).includes(p.id),
              );
              return onCourtRoster.map((p) => (
                <Pressable key={p.id} style={styles.pickerRow} onPress={() => handleAssignActingCaptain(p.id)} accessibilityRole="button">
                  <View style={[styles.pickerNumBadge, { borderColor: data.color }]}>
                    <Text style={styles.pickerNumText}>{p.number}</Text>
                  </View>
                  <Text style={styles.pickerName}>{getPlayerShortName(p)}</Text>
                </Pressable>
              ));
            })()}
          </ScrollView>
        </SheetFrame>
      </Modal>

      <CoachMarks
        tipId="arbitrage"
        enabled={
          !!match && !lineupSetupMode && !showSubSheet && !showTimeoutSheet && !showSanctionSheet
          && !showRecap && captainPickerSide === null
        }
        steps={[
          { id: 'score', target: scoreAreaRef },
          { id: 'sides', target: swapBtnRef },
          { id: 'actions', target: actionsRef },
          { id: 'undo', target: undoRef },
        ]}
      />
    </SafeAreaView>
  );
}

function ServeChoiceView({
  homeTeam, awayTeam, onChoose, t, context = 'firstSet',
}: {
  homeTeam: Team;
  awayTeam: Team;
  onChoose: (side: 'home' | 'away') => void;
  t: (key: string, opts?: Record<string, unknown>) => string;
  context?: 'firstSet' | 'set5';
}) {
  const styles = useThemedStyles(makeStyles);
  return (
    <View style={styles.serveChoiceContainer}>
      {context === 'set5' && <Text style={styles.serveChoiceSubtitle}>{t('arbitrage.set5Title')}</Text>}
      <Text style={styles.serveChoiceTitle}>{t('arbitrage.serveChoiceTitle')}</Text>
      <Pressable
        style={[styles.serveChoiceBtn, { borderColor: homeTeam.color || palette.teamHome }]}
        onPress={() => onChoose('home')}
        accessibilityRole="button"
      >
        <View style={[styles.teamDot, { backgroundColor: homeTeam.color || palette.teamHome }]} />
        <Text style={styles.serveChoiceBtnText}>{homeTeam.name}</Text>
      </Pressable>
      <Pressable
        style={[styles.serveChoiceBtn, { borderColor: palette.teamAway }]}
        onPress={() => onChoose('away')}
        accessibilityRole="button"
      >
        <View style={[styles.teamDot, { backgroundColor: palette.teamAway }]} />
        <Text style={styles.serveChoiceBtnText}>{awayTeam.name}</Text>
      </Pressable>
    </View>
  );
}

function TimeoutButton({ label, color, onPress }: { label: string; color: string; onPress: () => void }) {
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      style={({ pressed }) => [styles.timeoutBtn, { borderColor: color + '60' }, pressed && styles.timeoutBtnPressed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Timer size={14} color={color} />
      <Text style={[styles.timeoutBtnText, { color }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{label}</Text>
    </Pressable>
  );
}

function CounterPill({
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
  return (
    <Pressable
      style={[styles.pill, reversed && styles.pillReversed]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${used}/${max ?? '∞'}`}
    >
      <Text style={[styles.pillLabel, { color }]}>{label}</Text>
      {dots.length > 0 ? (
        <View style={styles.pillDots}>
          {dots.map((on, i) => (
            <View key={i} style={[styles.pillDot, { backgroundColor: on ? color : color + '30' }]} />
          ))}
        </View>
      ) : (
        <Text style={styles.pillInf}>∞</Text>
      )}
    </Pressable>
  );
}

function ActionButton({
  ref, icon, label, accessibilityLabel, onPress, disabled, danger,
}: {
  ref?: Ref<View>;
  icon: ReactNode;
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const colors = useAppTheme();
  const styles = useThemedStyles(makeStyles);
  return (
    <Pressable
      ref={ref}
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

const makeStyles = (a: AppTheme) => StyleSheet.create({
  container: { flex: 1, backgroundColor: a.background },
  loading: { flex: 1, backgroundColor: a.background, alignItems: 'center', justifyContent: 'center' },
  loadingText: { color: a.textSecondary, fontFamily: 'Inter_400Regular' },
  setsRow: { paddingTop: spacing[3], paddingBottom: spacing[2], alignItems: 'center' },
  helpBtn: { position: 'absolute', top: 12, right: 12 },
  scoreArea: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing[4],
    gap: spacing[2],
    marginBottom: spacing[1],
  },
  scoreSeparator: { alignItems: 'center', gap: spacing[1], width: 56, position: 'relative', overflow: 'visible' },
  setsScore: { fontSize: font.title, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  setLabel: { fontSize: font.caption, fontFamily: 'Inter_600SemiBold', color: a.textMuted, letterSpacing: 1, textTransform: 'uppercase' },
  serveBall: { position: 'absolute', top: '50%', marginTop: -11, left: '50%', marginLeft: -11, width: 22, height: 22 },
  // Landscape: "2 - 1 SETS" on one line, the ball slides in the side padding
  scoreSeparatorLand: {
    flexDirection: 'row', alignItems: 'baseline', width: 'auto', gap: spacing[1],
    paddingHorizontal: SERVE_BALL_OFFSET + 12,
  },

  // Landscape (rows sized by LANDSCAPE, checked by landscape-match-layout.test.ts)
  land: { flex: 1, flexDirection: 'row', padding: LANDSCAPE.GUTTER, gap: LANDSCAPE.GUTTER },
  landTeam: { gap: LANDSCAPE.GUTTER },
  landScore: { flex: 1, alignItems: 'stretch', overflow: 'hidden' },
  landControls: { gap: LANDSCAPE.CONTROL_GAP },
  landControlRow: { height: LANDSCAPE.CONTROL_ROW, flexDirection: 'row', alignItems: 'stretch', gap: spacing[1] },
  landCentre: { flex: 1, minWidth: 0 },
  landSetsRow: { height: LANDSCAPE.SETS_ROW, alignItems: 'center', justifyContent: 'center' },
  landHeader: {
    height: LANDSCAPE.CENTRE_HEADER,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  landCourt: { flex: 1, minHeight: 0, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },

  courtLabelsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[4],
    marginBottom: spacing[1],
  },
  courtLabel: { flexDirection: 'row', alignItems: 'center', gap: spacing[1], flex: 1 },
  courtLabelRight: { flexDirection: 'row-reverse' },
  teamDot: { width: 10, height: 10, borderRadius: radius[2] },
  courtLabelText: { fontSize: font.label, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  courtLabelTextRight: { textAlign: 'right' },
  swapBtn: {
    width: 36, height: 36, borderRadius: radius[3],
    alignItems: 'center', justifyContent: 'center',
    backgroundColor: a.backgroundSurface,
    borderWidth: 1, borderColor: a.backgroundElevated,
    marginHorizontal: spacing[2],
  },
  swapBtnPressed: { opacity: 0.7 },
  courtWrap: { alignItems: 'center', marginBottom: spacing[1] },
  lineupHint: {
    fontSize: font.caption, fontFamily: 'Inter_500Medium', color: a.textSecondary,
    textAlign: 'center', marginBottom: spacing[1], paddingHorizontal: spacing[4],
  },

  footer: { paddingHorizontal: spacing[4], paddingBottom: spacing[3], paddingTop: spacing[1] },
  footerLand: { paddingHorizontal: 0, paddingBottom: spacing[2] },
  validateLineupBtn: {
    backgroundColor: a.fill,
    paddingVertical: spacing[4],
    borderRadius: radius[4],
    alignItems: 'center',
  },
  validateLineupBtnPressed: { opacity: 0.85 },
  validateLineupBtnDisabled: { opacity: 0.4 },
  validateLineupBtnText: { fontSize: font.body, fontFamily: 'Inter_700Bold', color: a.onFill },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[2],
    gap: spacing[1],
  },
  subBtn: {
    flex: 1,
    paddingVertical: spacing[2],
    borderRadius: radius[3],
    backgroundColor: a.backgroundSurface,
    borderWidth: 1,
    borderColor: a.backgroundElevated,
    alignItems: 'center',
  },
  subBtnText: { fontSize: font.label, fontFamily: 'Inter_600SemiBold', color: a.textSecondary },

  sanctionRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing[3],
    gap: spacing[1],
    marginBottom: spacing[1],
  },
  sanctionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[1],
    paddingVertical: spacing[1],
    borderRadius: radius[3],
    backgroundColor: a.backgroundSurface,
    borderWidth: 1,
    borderColor: a.warning + '40',
  },
  sanctionBtnText: { fontSize: font.label, fontFamily: 'Inter_600SemiBold', color: a.warning },
  bannerAnchor: { height: 0, zIndex: 50, elevation: 6 },
  timeoutBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing[1],
    paddingVertical: spacing[1],
    borderRadius: radius[3],
    backgroundColor: a.backgroundSurface,
    borderWidth: 1,
  },
  timeoutBtnPressed: { opacity: 0.7 },
  timeoutBtnText: { fontSize: font.label, fontFamily: 'Inter_600SemiBold' },

  pill: { flexDirection: 'row', alignItems: 'center', gap: spacing[1] },
  pillReversed: { flexDirection: 'row-reverse' },
  pillLabel: { fontSize: font.caption, fontFamily: 'Inter_700Bold' },
  pillDots: { flexDirection: 'row', gap: spacing.half },
  pillDot: { width: 8, height: 8, borderRadius: radius[1] },
  pillInf: { fontSize: font.label, color: a.textMuted, fontFamily: 'Inter_700Bold' },

  actionsRow: {
    flexDirection: 'row',
    paddingHorizontal: spacing[3],
    paddingBottom: spacing[2],
    gap: spacing[1],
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
  actionBtnDisabled: { opacity: 0.4 },
  actionBtnPressed: { opacity: 0.7 },
  actionText: { fontSize: font.label, fontFamily: 'Inter_500Medium', color: a.textSecondary },

  serveChoiceContainer: { flex: 1, justifyContent: 'center', padding: spacing[6], gap: spacing[4] },
  serveChoiceSubtitle: {
    fontSize: font.label, fontFamily: 'Inter_600SemiBold', color: a.color,
    textAlign: 'center', textTransform: 'uppercase', letterSpacing: 0.5,
  },
  serveChoiceTitle: {
    fontSize: font.title, fontFamily: 'Inter_700Bold', color: a.textPrimary,
    textAlign: 'center', marginBottom: spacing[3],
  },
  serveChoiceBtn: {
    flexDirection: 'row', alignItems: 'center', gap: spacing[3],
    padding: spacing[5], borderRadius: radius[4], borderWidth: 2,
    backgroundColor: a.backgroundSurface,
  },
  serveChoiceBtnText: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.textPrimary },

  pickerSheet: {
    backgroundColor: a.backgroundSurface,
    borderTopLeftRadius: radius[5],
    borderTopRightRadius: radius[5],
    maxHeight: '70%',
    paddingBottom: spacing[6],
  },
  pickerHeader: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing[5], paddingVertical: spacing[4],
    borderBottomWidth: 1, borderBottomColor: a.backgroundElevated,
  },
  pickerTitle: { fontSize: font.body, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  pickerList: { padding: spacing[4], gap: spacing[2] },
  pickerRow: {
    flexDirection: 'row', alignItems: 'center', gap: spacing[3],
    paddingVertical: spacing[3], paddingHorizontal: spacing[3],
    backgroundColor: a.backgroundElevated, borderRadius: radius[3],
  },
  pickerNumBadge: { width: 34, height: 34, borderRadius: radius[3], borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  pickerNumText: { fontSize: font.label, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  pickerName: { fontSize: font.body, fontFamily: 'Inter_500Medium', color: a.textPrimary },
  emptyHint: { fontSize: font.label, color: a.textMuted, textAlign: 'center', paddingVertical: spacing[4] },
});

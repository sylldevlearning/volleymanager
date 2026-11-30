import React, { useState, useMemo, useEffect } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '../ui/Text';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react-native';
import type { Player } from '../../models/player';
import type { CourtMap } from '../../stores/scoringStore';
import type { LiberoState, SubstitutionPair } from '../../models/substitution';
import type { MatchConfig, MatchFormat } from '../../models/match';
import type { MatchEvent } from '../../models/event';
import { validateSubstitution, validateLiberoSubstitution } from '../../utils/substitutionRules';
import {
  validateRegularSubstitution,
  validateFreeSubstitution,
  validateLiberoSubstitution as strictValidateLiberoSubstitution,
  checkLiberoRallySinceLastReplacement,
  checkLiberoNotAlreadyActive,
  getExceptionalSubstitutionEligibility,
  type RuleViolation,
} from '../../utils/rulesValidator';
import { InfoTooltip } from '../ui/InfoTooltip';
import { courtSize, substitutionsAllowed } from '../../features/match/formatProfile';
import { useThemedStyles, useAppTheme, type AppTheme } from '../../theme/useAppTheme';
import { font } from '../../theme/typography';
import { spacing, radius } from '../../theme/tokens';
import { MODAL_ORIENTATIONS } from '../../hooks/useOrientation';


interface SubstitutionSheetProps {
  visible: boolean;
  onClose: () => void;
  side: 'home' | 'away';
  teamName: string;
  teamColor: string;
  allPlayers: Player[];
  onCourt: CourtMap;
  bench: Player[];
  libero: LiberoState | null;
  pairs: SubstitutionPair[];
  subsUsed: number;
  config: MatchConfig;
  format: MatchFormat;
  mode: 'competition' | 'leisure';
  /** True when this team currently holds the serve — a libero may never enter at position I while serving. */
  isTeamServing?: boolean;
  onConfirm: (opts: {
    playerOutId: string;
    playerInId: string;
    position: number;
    isLibero: boolean;
    isExceptional?: boolean;
  }) => void;
  /** Strict FFVolley validation (rulesValidator) instead of the permissive default — used by the arbitrage screen. */
  strict?: boolean;
  /** Required when strict: this set's events, used for the libero "one rally between replacements" rule. */
  setEvents?: MatchEvent[];
  /** Real sanction events, used by rulesValidator to block expelled/disqualified players (strict mode only). */
  sanctionEventsForSet?: MatchEvent[];
  sanctionEventsForMatch?: MatchEvent[];
  /** Pre-selects this on-court player as "out" when the sheet opens (e.g. tapped directly on the court). */
  initialOutId?: string | null;
  initialOutPosition?: number | null;
}

type Step = 'selectOut' | 'selectIn';

export function SubstitutionSheet({
  visible, onClose, side, teamName, teamColor,
  allPlayers, onCourt, bench, libero, pairs,
  subsUsed, config, format, mode, onConfirm,
  isTeamServing = false,
  strict = false, setEvents = [],
  sanctionEventsForSet = [], sanctionEventsForMatch = [],
  initialOutId = null, initialOutPosition = null,
}: SubstitutionSheetProps) {
  const colors = useAppTheme();
  const subStyles = useThemedStyles(makeSubStyles);
  const insets = useSafeAreaInsets();
  const { t } = useTranslation();
  const [playerOutId, setPlayerOutId] = useState<string | null>(null);
  const [playerOutPos, setPlayerOutPos] = useState<number | null>(null);
  const [playerInId, setPlayerInId] = useState<string | null>(null);
  const [step, setStep] = useState<Step>('selectOut');

  // When opened by tapping a player directly on the court, skip straight to
  // choosing who enters for them.
  useEffect(() => {
    if (visible && initialOutId && initialOutPosition !== null) {
      setPlayerOutId(initialOutId);
      setPlayerOutPos(initialOutPosition);
      setPlayerInId(null);
      setStep('selectIn');
    } else if (visible) {
      setPlayerOutId(null);
      setPlayerOutPos(null);
      setPlayerInId(null);
      setStep('selectOut');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, initialOutId, initialOutPosition]);

  const playerMap = useMemo(
    () => new Map(allPlayers.map((p) => [p.id, p])),
    [allPlayers],
  );

  const maxSubs = config.unlimitedSubstitutions ? null : (config.substitutionsPerSet ?? 6);
  const subsFull = maxSubs !== null && subsUsed >= maxSubs;

  // Small formats: any bench player for any court player (FIVB pairs in 6×6)
  const freeMode = config.substitutionMode === 'free';
  const allowed = substitutionsAllowed(format, config);
  const courtPositions = Array.from({ length: courtSize(format) }, (_, i) => i + 1).map((pos) => ({
    pos,
    playerId: onCourt[pos] ?? null,
    player: onCourt[pos] ? playerMap.get(onCourt[pos]) ?? null : null,
  }));

  function resetState() {
    setPlayerOutId(null);
    setPlayerOutPos(null);
    setPlayerInId(null);
    setStep('selectOut');
  }

  function handleClose() {
    resetState();
    onClose();
  }

  function handleSelectOut(playerId: string, pos: number) {
    setPlayerOutId(playerId);
    setPlayerOutPos(pos);
    setPlayerInId(null);
    setStep('selectIn');
  }

  function handleSelectIn(playerId: string) {
    setPlayerInId(playerId);
  }

  const outPlayer = playerOutId ? playerMap.get(playerOutId) ?? null : null;

  /** Strict mode only: the full violation (with allowExceptional) for a candidate entering for playerOutId. */
  function getPlayerInViolation(playerId: string): RuleViolation | null {
    if (!playerOutId || playerOutPos === null) return null;
    const player = playerMap.get(playerId);
    const isLiberoSub = player?.position === 'libero';

    if (isLiberoSub && player) {
      const activeLiberoNumber = libero ? playerMap.get(libero.liberoId)?.number ?? 0 : 0;
      const activeCheck = checkLiberoNotAlreadyActive(player.id, activeLiberoNumber, libero);
      if (!activeCheck.ok) return activeCheck;
      const rowCheck = strictValidateLiberoSubstitution(playerOutPos, isTeamServing);
      if (!rowCheck.ok) return rowCheck;
      const rallyCheck = checkLiberoRallySinceLastReplacement(setEvents, side);
      if (!rallyCheck.ok) return rallyCheck;
      return null;
    }
    if (!outPlayer || !player) return null;
    const onCourtPlayerIds = Object.values(onCourt);
    if (freeMode) {
      const free = validateFreeSubstitution({
        playerOut: outPlayer, playerIn: player, position: playerOutPos, allPlayers, subsUsed, config,
        onCourtPlayerIds, setEvents, side, sanctionEventsForSet, sanctionEventsForMatch,
      });
      return free.ok ? null : free;
    }
    const result = validateRegularSubstitution({
      playerOut: outPlayer,
      playerIn: player,
      allPlayers,
      pairs,
      subsUsed,
      config,
      onCourtPlayerIds,
      sanctionEventsForSet,
      sanctionEventsForMatch,
    });
    return result.ok ? null : result;
  }

  // When the player leaving can't be legally replaced by ANY bench candidate,
  // the referee may force an exceptional (injury) substitution for whichever
  // candidate they pick, bypassing quota/reciprocity — never for a libero swap.
  const exceptionalEligibility = (() => {
    if (!strict || !outPlayer || outPlayer.position === 'libero' || !allowed || freeMode) return { eligible: false };
    const benchCandidates = bench.filter((p) => p.position !== 'libero');
    return getExceptionalSubstitutionEligibility(outPlayer, benchCandidates, {
      allPlayers, pairs, subsUsed, config,
      onCourtPlayerIds: Object.values(onCourt),
      sanctionEventsForSet, sanctionEventsForMatch,
    });
  })();

  const selectedViolation = (strict && playerInId) ? getPlayerInViolation(playerInId) : null;
  const selectedIsExceptional = strict && exceptionalEligibility.eligible && selectedViolation?.allowExceptional === true;

  function handleConfirm() {
    if (!playerOutId || !playerInId || playerOutPos === null) return;
    const inPlayer = playerMap.get(playerInId);
    const isLiberoSwap = outPlayer?.position === 'libero' || inPlayer?.position === 'libero';
    onConfirm({ playerOutId, playerInId, position: playerOutPos, isLibero: isLiberoSwap, isExceptional: selectedIsExceptional });
    resetState();
    onClose();
  }

  function getPlayerInError(playerId: string): string | null {
    if (!playerOutId || playerOutPos === null) return null;
    const player = playerMap.get(playerId);
    const isLiberoSub = player?.position === 'libero';

    if (strict) {
      const violation = getPlayerInViolation(playerId);
      return violation ? violation.message : null;
    }

    if (isLiberoSub) {
      const r = validateLiberoSubstitution(playerOutPos, format);
      if (!r.ok) return t(`substitution.libero.backRowOnly`);
      return null;
    }
    const r = validateSubstitution(playerOutId, playerId, pairs, subsUsed, config, format, mode);
    if (!r.ok) {
      if (r.error === 'max_reached') return t('substitution.maxReached');
      if (r.error === 'reciprocity_violation') return t('substitution.notEligible');
      if (r.error === 'not_eligible') return t('substitution.notEligible');
    }
    return null;
  }

  const canConfirm = playerOutId && playerInId && playerOutPos !== null
    && (getPlayerInError(playerInId) === null || selectedIsExceptional);

  // Liberos still on the bench — up to 2 registered liberos (the active one, if any, is shown on court instead).
  const benchLiberos = bench.filter((p) => p.position === 'libero');

  return (
    <Modal supportedOrientations={MODAL_ORIENTATIONS} visible={visible} transparent animationType="slide" onRequestClose={handleClose}>
      <Pressable style={subStyles.backdrop} onPress={handleClose} />
      <View style={[subStyles.sheet, { paddingBottom: spacing[6] + insets.bottom }]}>
        {/* Header */}
        <View style={subStyles.header}>
          <View>
            <Text style={subStyles.title}>{t('substitution.title')}</Text>
            <Text style={subStyles.teamName}>{teamName}</Text>
          </View>
          <View style={subStyles.headerRight}>
            <Text style={subStyles.counter}>
              {maxSubs !== null
                ? t('substitution.counter', { used: subsUsed, max: maxSubs })
                : t('substitution.counterUnlimited', { used: subsUsed })}
            </Text>
            <InfoTooltip textKey="help.substitution" />
            <Pressable onPress={handleClose} style={subStyles.closeBtn} accessibilityRole="button">
              <X size={20} color={colors.textSecondary} />
            </Pressable>
          </View>
        </View>

        {!allowed ? (
          <View style={subStyles.beachMsg}>
            <Text style={subStyles.beachMsgText}>{t('substitution.beach.noSubstitution')}</Text>
          </View>
        ) : (
          <ScrollView contentContainerStyle={subStyles.body} showsVerticalScrollIndicator={false}>

            {/* Step hint */}
            <Text style={subStyles.stepHint}>
              {step === 'selectOut' ? t('substitution.selectOut') : t('substitution.selectIn')}
            </Text>

            {/* ── ON COURT ── */}
            <Text style={subStyles.sectionTitle}>{t('substitution.onCourt')}</Text>
            <View style={subStyles.courtGrid}>
              {courtPositions.map(({ pos, playerId, player }) => {
                if (!playerId || !player) return (
                  <View key={pos} style={[subStyles.slot, subStyles.slotEmpty]}>
                    <Text style={subStyles.slotPosLabel}>P{pos}</Text>
                  </View>
                );
                const isOut = playerOutId === playerId;
                const isLib = libero?.liberoId === playerId;
                const bgColor = isLib ? colors.libero + '30' : teamColor + '20';
                const borderColor = isOut ? colors.error : isLib ? colors.libero : teamColor;
                return (
                  <Pressable
                    key={pos}
                    style={[subStyles.slot, isLib && subStyles.slotLibero, { backgroundColor: bgColor, borderColor }]}
                    onPress={() => step === 'selectOut' && handleSelectOut(playerId, pos)}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: isOut }}
                  >
                    <Text style={subStyles.slotPosLabel}>P{pos}</Text>
                    <Text style={[subStyles.slotNum, { color: isLib ? colors.libero : teamColor }]}>
                      {player.number}
                    </Text>
                    <Text style={subStyles.slotName} numberOfLines={1}>
                      {player.lastName ?? player.firstName ?? `#${player.number}`}
                    </Text>
                    {isOut && <View style={subStyles.outBadge}><Text style={subStyles.outBadgeText}>OUT</Text></View>}
                    {isLib && <View style={subStyles.liberoBadge}><Text style={subStyles.liberoBadgeText}>L</Text></View>}
                  </Pressable>
                );
              })}
            </View>

            {/* ── BENCH ── */}
            {step === 'selectIn' && (
              <>
                <Text style={[subStyles.sectionTitle, { marginTop: spacing[4] }]}>{t('substitution.bench')}</Text>

                {/* Libero(s) on the bench — special row(s); up to 2 registered liberos */}
                {benchLiberos.map((lp) => (
                  <LiberoRow
                    key={lp.id}
                    player={lp}
                    isSelected={playerInId === lp.id}
                    error={playerOutPos !== null ? getPlayerInError(lp.id) : null}
                    onPress={() => handleSelectIn(lp.id)}
                  />
                ))}

                {/* Normal bench players */}
                {bench
                  .filter((p) => p.position !== 'libero')
                  .map((p) => {
                    const violation = strict ? getPlayerInViolation(p.id) : null;
                    const err = strict ? (violation?.message ?? null) : getPlayerInError(p.id);
                    const bypassable = strict && exceptionalEligibility.eligible && violation?.allowExceptional === true;
                    const isIn = playerInId === p.id;
                    return (
                      <BenchRow
                        key={p.id}
                        player={p}
                        teamColor={teamColor}
                        isSelected={isIn}
                        error={err}
                        exceptional={bypassable}
                        onPress={(err && !bypassable) ? undefined : () => handleSelectIn(p.id)}
                      />
                    );
                  })}

                {bench.length === 0 && (
                  <Text style={subStyles.emptyBench}>{t('team.noPlayers')}</Text>
                )}
              </>
            )}
          </ScrollView>
        )}

        {/* Confirm */}
        {canConfirm && (
          <Pressable
            style={({ pressed }) => [
              subStyles.confirmBtn,
              selectedIsExceptional && subStyles.confirmBtnExceptional,
              pressed && { opacity: 0.8 },
            ]}
            onPress={handleConfirm}
            accessibilityRole="button"
          >
            <Text style={subStyles.confirmText}>
              {selectedIsExceptional ? t('substitution.exceptional') : t('substitution.confirm')}
            </Text>
          </Pressable>
        )}
      </View>
    </Modal>
  );
}

function LiberoRow({
  player, isSelected, error, onPress,
}: { player: Player; isSelected: boolean; error: string | null; onPress: () => void }) {
  const colors = useAppTheme();
  const subStyles = useThemedStyles(makeSubStyles);
  return (
    <Pressable
      style={[subStyles.benchRow, isSelected && subStyles.benchRowSelected, !!error && subStyles.benchRowDisabled,
        { borderColor: isSelected ? colors.libero : 'transparent', backgroundColor: colors.libero + '15' }]}
      onPress={error ? undefined : onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: isSelected }}
    >
      <View style={[subStyles.liberoTag]}>
        <Text style={subStyles.liberoTagText}>⚡ L</Text>
      </View>
      <Text style={[subStyles.benchNum, { color: colors.libero }]}>#{player.number}</Text>
      <View style={subStyles.benchInfo}>
        <Text style={subStyles.benchName} numberOfLines={1}>
          {player.lastName ?? player.firstName ?? `#${player.number}`}
        </Text>
        {error && <Text style={subStyles.benchError}>{error}</Text>}
      </View>
    </Pressable>
  );
}

function BenchRow({
  player, teamColor, isSelected, error, exceptional, onPress,
}: {
  player: Player;
  teamColor: string;
  isSelected: boolean;
  error: string | null;
  /** True when this blocked candidate can still be chosen via "Remplacement exceptionnel". */
  exceptional?: boolean;
  onPress?: () => void;
}) {
  const colors = useAppTheme();
  const subStyles = useThemedStyles(makeSubStyles);
  const { t } = useTranslation();
  const blocked = !!error && !exceptional;
  return (
    <Pressable
      style={[subStyles.benchRow,
        isSelected && [subStyles.benchRowSelected, { borderColor: teamColor, backgroundColor: teamColor + '15' }],
        blocked && subStyles.benchRowDisabled,
        !!error && exceptional && subStyles.benchRowExceptional]}
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: isSelected, disabled: blocked }}
    >
      <Text style={[subStyles.benchNum, { color: isSelected ? teamColor : colors.textSecondary }]}>
        #{player.number}
      </Text>
      {/* Name + full rule message under it, wrapped on several lines if needed */}
      <View style={subStyles.benchInfo}>
        <Text style={[subStyles.benchName, blocked && { color: colors.textMuted }]} numberOfLines={1}>
          {player.lastName ?? player.firstName ?? `#${player.number}`}
          {player.position === 'libero' ? ' ⚡' : ''}
        </Text>
        {error && (
          <Text style={[subStyles.benchError, exceptional && subStyles.benchErrorExceptional]}>
            {exceptional ? t('substitution.exceptionalHint') : error}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const makeSubStyles = (a: AppTheme) => StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)' },
  sheet: {
    backgroundColor: a.backgroundSurface,
    borderTopLeftRadius: radius[5],
    borderTopRightRadius: radius[5],
    maxHeight: '85%',
    paddingBottom: spacing[6],
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: spacing[5],
    paddingTop: spacing[5],
    paddingBottom: spacing[3],
    borderBottomWidth: 1,
    borderBottomColor: a.backgroundElevated,
  },
  title: { fontSize: font.headline, fontFamily: 'Inter_700Bold', color: a.textPrimary },
  teamName: { fontSize: font.label, fontFamily: 'Inter_400Regular', color: a.textSecondary, marginTop: spacing.half },
  headerRight: { alignItems: 'flex-end', gap: spacing[1] },
  counter: { fontSize: font.caption, fontFamily: 'Inter_500Medium', color: a.textMuted },
  closeBtn: { padding: spacing[1] },
  beachMsg: { padding: spacing[6], alignItems: 'center' },
  beachMsgText: { fontSize: font.label, fontFamily: 'Inter_400Regular', color: a.textMuted, textAlign: 'center' },
  body: { padding: spacing[4], gap: spacing[2] },
  stepHint: {
    fontSize: font.caption,
    fontFamily: 'Inter_500Medium',
    color: a.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing[1],
  },
  sectionTitle: {
    fontSize: font.caption,
    fontFamily: 'Inter_600SemiBold',
    color: a.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: spacing[2],
  },
  courtGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing[2],
  },
  slot: {
    width: '30%',
    flexBasis: '30%',
    borderRadius: radius[3],
    borderWidth: 1.5,
    padding: spacing[2],
    alignItems: 'center',
    gap: spacing.half,
    minHeight: 72,
    justifyContent: 'center',
  },
  slotEmpty: {
    borderColor: a.backgroundElevated,
    backgroundColor: a.backgroundElevated,
  },
  slotLibero: {
    borderStyle: 'dashed',
  },
  liberoBadge: {
    position: 'absolute',
    top: 4,
    left: 4,
    width: 14,
    height: 14,
    borderRadius: radius[2],
    backgroundColor: '#E63946',
    alignItems: 'center',
    justifyContent: 'center',
  },
  liberoBadgeText: { fontSize: 8, // glyph badge: "L" in a 14 px circle
    fontFamily: 'Inter_700Bold', color: '#fff' },
  slotPosLabel: { fontSize: font.caption, fontFamily: 'Inter_600SemiBold', color: a.textMuted, letterSpacing: 0.5 },
  slotNum: { fontSize: font.headline, fontFamily: 'Inter_700Bold' },
  slotName: { fontSize: font.caption, fontFamily: 'Inter_400Regular', color: a.textSecondary, maxWidth: 80 },
  outBadge: {
    position: 'absolute',
    top: 4,
    right: 4,
    backgroundColor: a.error + '30',
    paddingHorizontal: spacing[1],
    paddingVertical: 0,
    borderRadius: radius[1],
  },
  outBadgeText: { fontSize: font.caption, fontFamily: 'Inter_700Bold', color: a.error },
  benchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing[2],
    paddingHorizontal: spacing[3],
    paddingVertical: spacing[3],
    borderRadius: radius[3],
    backgroundColor: a.backgroundElevated,
    borderWidth: 1.5,
    borderColor: 'transparent',
    marginBottom: spacing[1],
  },
  benchRowSelected: { backgroundColor: a.muted },
  benchRowDisabled: { opacity: 0.4 },
  benchRowExceptional: { borderColor: a.warning, borderStyle: 'dashed' },
  benchNum: { fontSize: font.body, fontFamily: 'Inter_700Bold', width: 36 },
  benchInfo: { flex: 1, minWidth: 0, gap: spacing.half },
  benchName: { fontSize: font.label, fontFamily: 'Inter_500Medium', color: a.textPrimary },
  benchError: { fontSize: font.caption, lineHeight: 16, fontFamily: 'Inter_400Regular', color: a.error, flexShrink: 1 },
  benchErrorExceptional: { color: a.warning, fontFamily: 'Inter_600SemiBold' },
  liberoTag: {
    backgroundColor: a.libero + '30',
    paddingHorizontal: spacing[1],
    paddingVertical: spacing.half,
    borderRadius: radius[2],
  },
  liberoTagText: { fontSize: font.caption, fontFamily: 'Inter_700Bold', color: a.libero },
  emptyBench: { fontSize: font.label, fontFamily: 'Inter_400Regular', color: a.textMuted, textAlign: 'center', paddingVertical: spacing[4] },
  confirmBtn: {
    marginHorizontal: spacing[5],
    marginTop: spacing[3],
    backgroundColor: a.fill,
    borderRadius: radius[4],
    paddingVertical: spacing[4],
    alignItems: 'center',
  },
  confirmBtnExceptional: { backgroundColor: a.warning },
  confirmText: { fontSize: font.body, fontFamily: 'Inter_700Bold', color: a.onFill },
});

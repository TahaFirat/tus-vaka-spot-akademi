import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Crown,
  Flame,
  HeartPulse,
  Layers,
  Lock,
  Play,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  Target,
  Zap,
} from 'lucide-react';
import {
  ALL_MEDCASE_SCENARIOS,
  getDailyMedCaseSlate,
  MEDCASE_BY_ID,
} from '../data/medcase';
import {
  ActiveMedCaseSession,
  MedCaseAttemptRecord,
  MedCaseBadgeDef,
  MedCaseScenario,
} from '../data/medcase/medcaseTypes';
import { BRANCH_VISUALS } from '../data/branchVisuals';
import {
  computeNextStreak,
  createInitialSession,
  evaluateUnlockedBadges,
  formatCountdownHoursMinutes,
  getDoctorRank,
  getMedCaseQuotaStatus,
  getScenarioTriageLevel,
  MEDCASE_BADGES,
  scoreMedCaseSession,
} from '../services/medcaseEngine';
import { getLocalDateString, TusStudyState } from '../services/studyStorage';
import { ProTier, triggerHaptic } from '../services/nativeBridge';
import { MedCasePlaySession } from './medcase/MedCasePlaySession';
import { MedCaseDebriefView } from './medcase/MedCaseDebriefView';
import {
  getPatientAvatarPath,
  resolvePatientAvatarKey,
} from './medcase/PixelPatientStage';

export type NobetSubTab = 'bugun' | 'rozetler' | 'arsiv';

interface MedCaseScreenProps {
  studyState: TusStudyState;
  proTier: ProTier;
  isLight: boolean;
  activeSubTab: NobetSubTab;
  onChangeSubTab: (tab: NobetSubTab) => void;
  onUpdateStudyState: (updater: (prev: TusStudyState) => TusStudyState) => void;
  onOpenPaywall: (
    reason?: string,
    preferredPlan?: 'sixmonths' | 'monthly' | 'lifetime'
  ) => void;
  onActivePlayChange?: (inPlay: boolean) => void;
}

const BADGE_ICON = (icon: MedCaseBadgeDef['icon'], cls = 'w-4.5 h-4.5') => {
  switch (icon) {
    case 'award':
      return <Award className={cls} />;
    case 'star':
      return <Star className={cls} />;
    case 'shield':
      return <ShieldCheck className={cls} />;
    case 'zap':
      return <Zap className={cls} />;
    case 'target':
      return <Target className={cls} />;
    case 'flame':
      return <Flame className={cls} />;
    case 'heart':
      return <HeartPulse className={cls} />;
    case 'layers':
      return <Layers className={cls} />;
    case 'crown':
      return <Crown className={cls} />;
    default:
      return <Stethoscope className={cls} />;
  }
};

export const MedCaseScreen: React.FC<MedCaseScreenProps> = ({
  studyState,
  proTier,
  isLight,
  activeSubTab,
  onUpdateStudyState,
  onOpenPaywall,
  onActivePlayChange,
}) => {
  const [playingCaseId, setPlayingCaseId] = useState<string | null>(null);
  const [reviewAttempt, setReviewAttempt] = useState<MedCaseAttemptRecord | null>(null);
  const [extraRevealedCount, setExtraRevealedCount] = useState<number>(0);
  const [tickMs, setTickMs] = useState<number>(() => Date.now());

  // Update reset countdown every 60 seconds
  useEffect(() => {
    const id = window.setInterval(() => setTickMs(Date.now()), 60000);
    return () => window.clearInterval(id);
  }, []);

  const inActiveView = Boolean(playingCaseId || reviewAttempt);
  useEffect(() => {
    onActivePlayChange?.(inActiveView);
  }, [inActiveView, onActivePlayChange]);

  useEffect(() => {
    return () => {
      onActivePlayChange?.(false);
    };
  }, [onActivePlayChange]);

  const mcState = studyState.medcase;
  const todayStr = getLocalDateString(new Date(tickMs));
  const quota = useMemo(
    () => getMedCaseQuotaStatus(mcState, proTier, todayStr, tickMs),
    [mcState, proTier, todayStr, tickMs]
  );

  // Reset extra revealed slots automatically when midnight rollover changes the active date
  useEffect(() => {
    setExtraRevealedCount(0);
  }, [quota.effectiveDate]);

  const completedCaseIds = useMemo(
    () => mcState.history.map((h) => h.caseId),
    [mcState.history]
  );

  const dailySlate = useMemo(
    () =>
      getDailyMedCaseSlate(
        quota.effectiveDate,
        completedCaseIds,
        quota.startedIdsToday
      ),
    [quota.effectiveDate, completedCaseIds, quota.startedIdsToday]
  );

  const rank = useMemo(() => getDoctorRank(mcState.xp), [mcState.xp]);

  const avgScore = useMemo(() => {
    if (mcState.history.length === 0) return 0;
    const sum = mcState.history.reduce((acc, h) => acc + h.scores.totalScore, 0);
    return Math.round(sum / mcState.history.length);
  }, [mcState.history]);

  const branchMastery = useMemo(() => {
    const list: Array<{ id: 'dahiliye' | 'pediatri' | 'cerrahi' | 'kadindogum'; label: string }> = [
      { id: 'dahiliye', label: 'Dahiliye' },
      { id: 'pediatri', label: 'Pediatri' },
      { id: 'cerrahi', label: 'Cerrahi & Acil' },
      { id: 'kadindogum', label: 'Kadın Doğum' },
    ];
    return list.map((b) => {
      const total = ALL_MEDCASE_SCENARIOS.filter((s) => s.branchId === b.id).length;
      const solvedAttempts = mcState.history.filter((h) => h.branchId === b.id);
      const uniqueSolved = new Set(solvedAttempts.map((h) => h.caseId)).size;
      const avg =
        solvedAttempts.length > 0
          ? Math.round(
              solvedAttempts.reduce((acc, h) => acc + h.scores.totalScore, 0) /
                solvedAttempts.length
            )
          : 0;
      return { ...b, total, uniqueSolved, avg };
    });
  }, [mcState.history]);

  const handleStartOrOpenSlot = (slotIndex: number, scenario: MedCaseScenario) => {
    const access = quota.getSlotAccess(slotIndex, scenario.id);
    if (!access.allowed) {
      triggerHaptic('warning');
      if (access.reason === 'upgrade_lifetime') {
        onOpenPaywall(
          'Normal abonelikte günde 1 Klinik Nöbet açıktır. Ömür Boyu PRO ile günde 3 vaka oyna!',
          'lifetime'
        );
      } else if (access.reason === 'upgrade_pro') {
        onOpenPaywall(
          'Ücretsiz demo vaka hakkın doldu. Normal abonelikle günde 1, Ömür Boyu PRO ile günde 3 Klinik Nöbet!'
        );
      }
      return;
    }

    if (access.reason === 'review') {
      const found =
        mcState.history.find(
          (h) => h.caseId === scenario.id && h.date === quota.effectiveDate
        ) || mcState.history.find((h) => h.caseId === scenario.id);
      if (found) {
        triggerHaptic('light');
        setReviewAttempt(found);
        return;
      }
    }

    triggerHaptic('medium');
    onUpdateStudyState((prev) => {
      const cur = prev.medcase;
      const effDate = quota.effectiveDate;
      const alreadyStarted = (cur.dailyStartedCaseIdsByDate[effDate] || []).includes(
        scenario.id
      );
      const savedMap = cur.sessionsByCaseId || {};
      const existingSaved =
        savedMap[scenario.id] && savedMap[scenario.id].date === effDate
          ? savedMap[scenario.id]
          : cur.activeSession &&
            cur.activeSession.caseId === scenario.id &&
            cur.activeSession.date === effDate
          ? cur.activeSession
          : null;

      const nextSession =
        existingSaved || createInitialSession(scenario, effDate, Date.now());

      const nextStartedList = alreadyStarted
        ? cur.dailyStartedCaseIdsByDate[effDate] || []
        : [...(cur.dailyStartedCaseIdsByDate[effDate] || []), scenario.id];

      return {
        ...prev,
        medcase: {
          ...cur,
          highestSeenDate:
            effDate > cur.highestSeenDate ? effDate : cur.highestSeenDate,
          dailyStartedCaseIdsByDate: {
            ...cur.dailyStartedCaseIdsByDate,
            [effDate]: nextStartedList,
          },
          activeSession: nextSession,
          sessionsByCaseId: {
            ...savedMap,
            [scenario.id]: nextSession,
          },
        },
      };
    });
    setReviewAttempt(null);
    setPlayingCaseId(scenario.id);
  };

  const handleUpdateSession = (
    updater: (prev: ActiveMedCaseSession) => ActiveMedCaseSession
  ) => {
    onUpdateStudyState((prev) => {
      const cur = prev.medcase;
      const base =
        (playingCaseId && cur.sessionsByCaseId?.[playingCaseId]) ||
        cur.activeSession;
      if (!base) return prev;
      const nextSession = updater(base);
      return {
        ...prev,
        medcase: {
          ...cur,
          activeSession: nextSession,
          sessionsByCaseId: {
            ...(cur.sessionsByCaseId || {}),
            [nextSession.caseId]: nextSession,
          },
        },
      };
    });
  };

  const handleCompleteSession = (completedSession: ActiveMedCaseSession) => {
    const scenario = MEDCASE_BY_ID.get(completedSession.caseId);
    if (!scenario) return;

    const effDate = quota.effectiveDate;
    // Idempotency guard: prevent duplicate XP & Archive entries on fast double-taps
    const alreadyDoneToday = mcState.history.find(
      (h) => h.caseId === scenario.id && h.date === effDate
    );
    if (alreadyDoneToday) {
      setPlayingCaseId(null);
      setReviewAttempt(alreadyDoneToday);
      return;
    }

    const nextStreak = computeNextStreak(
      mcState.lastPlayedDate,
      mcState.medcaseStreakDays,
      effDate
    );
    const scores = scoreMedCaseSession(scenario, completedSession, nextStreak);
    const didRealWorkup = (scores.clinicalWorkupActions ?? 0) >= 2;
    const isFirstTryDx =
      completedSession.wrongDiagnosisIds.length === 0 && didRealWorkup;
    const nextConsecDx = isFirstTryDx ? mcState.consecutiveFirstTryDx + 1 : 0;

    const attempt: MedCaseAttemptRecord = {
      id: `mca-${Date.now()}`,
      caseId: scenario.id,
      caseCode: scenario.code,
      branchId: scenario.branchId,
      subTopic: scenario.subTopic,
      difficulty: scenario.difficulty,
      date: effDate,
      completedAtMs: Date.now(),
      elapsedMinutes: completedSession.elapsedMinutes,
      finalStability: completedSession.stability,
      scores,
      newlyUnlockedBadgeIds: [],
    };

    const nextHistory = [attempt, ...mcState.history].slice(0, 100);
    const newBadges = evaluateUnlockedBadges(
      mcState.unlockedBadgeIds,
      nextHistory,
      attempt,
      nextStreak,
      nextConsecDx
    );
    attempt.newlyUnlockedBadgeIds = newBadges;

    onUpdateStudyState((prev) => {
      const remainingSessions = { ...(prev.medcase.sessionsByCaseId || {}) };
      delete remainingSessions[scenario.id];
      const fallbackActive = Object.values(remainingSessions)[0] || null;
      return {
        ...prev,
        medcase: {
          ...prev.medcase,
          xp: prev.medcase.xp + scores.xpEarned,
          medcaseStreakDays: nextStreak,
          lastPlayedDate: effDate,
          highestSeenDate:
            effDate > prev.medcase.highestSeenDate
              ? effDate
              : prev.medcase.highestSeenDate,
          freeDemoUsed:
            proTier === 'free' ? true : prev.medcase.freeDemoUsed,
          consecutiveFirstTryDx: nextConsecDx,
          history: nextHistory,
          unlockedBadgeIds: [
            ...new Set([...prev.medcase.unlockedBadgeIds, ...newBadges]),
          ],
          activeSession: fallbackActive,
          sessionsByCaseId: remainingSessions,
        },
      };
    });

    setPlayingCaseId(null);
    setReviewAttempt(attempt);
  };

  // Active Play Session View
  if (playingCaseId) {
    const sc = MEDCASE_BY_ID.get(playingCaseId);
    const sess =
      (mcState.sessionsByCaseId && mcState.sessionsByCaseId[playingCaseId]) ||
      (mcState.activeSession && mcState.activeSession.caseId === playingCaseId
        ? mcState.activeSession
        : null);
    if (sc && sess) {
      return (
        <MedCasePlaySession
          scenario={sc}
          session={sess}
          isLight={isLight}
          onUpdateSession={handleUpdateSession}
          onCompleteSession={handleCompleteSession}
          onExit={() => setPlayingCaseId(null)}
        />
      );
    }
  }

  // Debrief / Archive Review View
  if (reviewAttempt) {
    const sc = MEDCASE_BY_ID.get(reviewAttempt.caseId);
    if (sc) {
      const isFresh =
        mcState.history[0]?.id === reviewAttempt.id &&
        Date.now() - reviewAttempt.completedAtMs < 15000;
      const nextSlotIdx =
        proTier === 'lifetime'
          ? dailySlate.findIndex((candidate, i) => {
              const acc = quota.getSlotAccess(i, candidate.id);
              return acc.allowed && acc.reason !== 'review';
            })
          : -1;
      const nextScenario =
        nextSlotIdx >= 0 ? dailySlate[nextSlotIdx] : null;

      return (
        <MedCaseDebriefView
          scenario={sc}
          attempt={reviewAttempt}
          totalXp={mcState.xp}
          streakDays={mcState.medcaseStreakDays}
          proTier={proTier}
          isLight={isLight}
          isReviewMode={!isFresh}
          nextExtraSlotLabel={
            nextScenario
              ? `+1 Ek Vaka (${nextSlotIdx + 1}/${quota.limit})`
              : null
          }
          onStartNextExtra={
            nextScenario
              ? () => {
                  setExtraRevealedCount((c) => Math.max(c, nextSlotIdx));
                  handleStartOrOpenSlot(nextSlotIdx, nextScenario);
                }
              : undefined
          }
          onBackToLobby={() => setReviewAttempt(null)}
          onUpgradeLifetime={() =>
            onOpenPaywall(
              'Ömür Boyu PRO’ya geçerek bugün +2 ek Klinik Nöbet vakası daha (günde 3’e kadar) oyna!',
              'lifetime'
            )
          }
        />
      );
    }
  }

  const cardSurface = isLight
    ? 'bg-white border-slate-200/90 text-slate-900 shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
    : 'bg-[#121826] border-white/10 text-slate-100';

  const tierPill =
    proTier === 'lifetime'
      ? {
          text: 'Ömür Boyu • 3/Gün',
          cls: isLight
            ? 'bg-amber-50 text-amber-800 border-amber-300'
            : 'bg-amber-500/15 text-amber-300 border-amber-400/35',
        }
      : proTier === 'subscriber'
      ? {
          text: 'PRO Abone • 1/Gün',
          cls: isLight
            ? 'bg-blue-50 text-blue-700 border-blue-200'
            : 'bg-blue-500/15 text-blue-300 border-blue-400/30',
        }
      : {
          text: mcState.freeDemoUsed ? 'Demo Kullanıldı' : 'Ücretsiz • 1 Demo',
          cls: isLight
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30',
        };

  return (
    <div className="space-y-3 pb-4">
      {/* Sub-Tab: BUGÜN */}
      {activeSubTab === 'bugun' && (
        <>
          {/* Compact Realistic Doctor Shift ID Card */}
          <div
            className={`rounded-3xl border-2 p-3.5 space-y-2.5 ${
              isLight
                ? 'bg-white border-slate-200/95 text-slate-900 shadow-[0_4px_0_rgba(15,23,42,0.05)]'
                : 'bg-[#12192B] border-white/12 text-slate-100 shadow-[0_4px_0_rgba(0,0,0,0.35)]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 border-b-[3px] border-rose-700 text-white flex items-center justify-center shadow-sm shrink-0">
                  <Stethoscope className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] font-extrabold text-rose-500 uppercase tracking-wider leading-tight">
                    Nöbetçi Hekim • Lv.{rank.level}
                  </div>
                  <h1 className="text-sm font-extrabold truncate leading-tight">
                    {rank.title}
                  </h1>
                </div>
              </div>

              <span
                className={`px-2.5 py-1 rounded-xl border text-[10.5px] font-extrabold whitespace-nowrap shrink-0 ${tierPill.cls}`}
              >
                {tierPill.text}
              </span>
            </div>

            {/* Tactile XP Bar + Shift Counters */}
            <div className="flex items-center gap-2.5">
              <div
                className={`flex-1 h-2.5 rounded-full overflow-hidden p-0.5 ${
                  isLight ? 'bg-slate-100 border border-slate-200/80' : 'bg-white/10'
                }`}
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-500 to-emerald-500 transition-all duration-300"
                  style={{ width: `${rank.progressPct}%` }}
                />
              </div>
              <div className="flex items-center gap-2 text-[11px] font-extrabold tabular-nums shrink-0">
                <span className="text-amber-500 inline-flex items-center gap-0.5">
                  <Flame className="w-3.5 h-3.5 fill-current" />
                  {mcState.medcaseStreakDays}
                </span>
                <span className={isLight ? 'text-blue-600' : 'text-blue-400'}>
                  {mcState.xp} XP
                </span>
                {mcState.history.length > 0 && (
                  <span className={isLight ? 'text-emerald-600' : 'text-emerald-400'}>
                    %{avgScore}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Daily Featured Case Header ("Bugünün Vakası" — resets every midnight) */}
          <div className="flex items-center justify-between px-0.5">
            <h2 className="text-sm font-extrabold flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Bugünün Vakası</span>
              <span
                className={`text-[10.5px] font-extrabold px-1.5 py-0.5 rounded-lg tabular-nums ${
                  isLight ? 'bg-slate-100 text-slate-600' : 'bg-white/10 text-slate-300'
                }`}
              >
                {quota.usedCount}/{quota.limit}
              </span>
            </h2>
            <span
              className={`inline-flex items-center gap-1 text-[11px] font-mono font-bold tabular-nums ${
                isLight ? 'text-slate-500' : 'text-slate-400'
              }`}
            >
              <Clock className="w-3.5 h-3.5 text-blue-500" />
              <span>Yenilenme {formatCountdownHoursMinutes(quota.msUntilReset)}</span>
            </span>
          </div>

          {/* Progressive Anti-Fatigue Daily Flow: Hero Case #1 + Optional "+1 Ek Vaka" up to 3/day */}
          {(() => {
            const heroCase = dailySlate[0];
            if (!heroCase) return null;

            const startedExtraCount = Math.max(0, quota.startedIdsToday.length - 1);
            const visibleExtraCount =
              proTier === 'lifetime'
                ? Math.min(2, Math.max(extraRevealedCount, startedExtraCount))
                : 0;
            const visibleSlots = dailySlate.slice(0, 1 + visibleExtraCount);
            const canCallMoreExtra =
              proTier === 'lifetime' &&
              visibleSlots.length < Math.min(3, dailySlate.length);
            const completedTodayCount = new Set(
              mcState.history
                .filter((h) => h.date === quota.effectiveDate)
                .map((h) => h.caseId)
            ).size;
            const allThreeDoneToday =
              proTier === 'lifetime' && completedTodayCount >= 3;

            const renderCaseCard = (sc: MedCaseScenario, idx: number, isHero: boolean) => {
              const avatarKey = resolvePatientAvatarKey(sc);
              const avatarSrc = getPatientAvatarPath(avatarKey);
              const access = quota.getSlotAccess(idx, sc.id);
              const isLockedLifetime =
                !access.allowed && access.reason === 'upgrade_lifetime';
              const isLockedPro = !access.allowed && access.reason === 'upgrade_pro';
              const isDoneToday = access.reason === 'review';
              const isResume = access.reason === 'resume';
              const doneAttempt = isDoneToday
                ? mcState.history.find(
                    (h) => h.caseId === sc.id && h.date === quota.effectiveDate
                  )
                : null;
              const compactAge = sc.patientProfile.ageLabel
                .replace(' yaş', 'Y')
                .replace(' aylık', 'A')
                .replace(' haftalık', 'H')
                .replace(' günlük', 'G');

              const esiLevel = getScenarioTriageLevel(sc);
              const triageStripe = isDoneToday
                ? 'bg-emerald-500'
                : esiLevel === 'KIRMIZI'
                ? 'bg-rose-500'
                : esiLevel === 'SARI'
                ? 'bg-amber-400'
                : 'bg-sky-500';

              const triageLabel =
                esiLevel === 'KIRMIZI'
                  ? {
                      text: 'KIRMIZI',
                      cls: isLight
                        ? 'bg-rose-100 text-rose-700'
                        : 'bg-rose-500/20 text-rose-300',
                    }
                  : esiLevel === 'SARI'
                  ? {
                      text: 'SARI',
                      cls: isLight
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-amber-500/20 text-amber-300',
                    }
                  : {
                      text: 'YEŞİL',
                      cls: isLight
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-emerald-500/20 text-emerald-300',
                    };

              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => handleStartOrOpenSlot(idx, sc)}
                  className={`game-tactile relative w-full rounded-3xl border-2 border-b-[4px] pl-4 pr-3.5 ${
                    isHero ? 'py-4' : 'py-3'
                  } text-left overflow-hidden ${
                    isLockedLifetime
                      ? isLight
                        ? 'bg-gradient-to-r from-amber-50/90 to-orange-50/70 border-amber-300/90'
                        : 'bg-gradient-to-r from-amber-500/12 to-orange-500/8 border-amber-400/35'
                      : isDoneToday
                      ? isLight
                        ? 'bg-emerald-50/65 border-emerald-200'
                        : 'bg-emerald-500/10 border-emerald-500/30'
                      : isLight
                      ? 'bg-white border-slate-200/95 text-slate-900'
                      : 'bg-[#12192B] border-white/12 text-slate-100'
                  }`}
                >
                  <span
                    className={`absolute inset-y-0 left-0 w-1.5 ${triageStripe}`}
                    aria-hidden="true"
                  />

                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`relative ${
                          isHero ? 'w-16 h-16' : 'w-14 h-14'
                        } rounded-2xl border-2 overflow-hidden shrink-0 ${
                          isLockedLifetime
                            ? 'border-amber-300/90'
                            : isLight
                            ? 'border-slate-200/90 bg-slate-100'
                            : 'border-white/15 bg-white/5'
                        }`}
                      >
                        <img
                          src={avatarSrc}
                          alt={`${compactAge} ${sc.patientProfile.sex}`}
                          className={`w-full h-full object-cover ${
                            isLockedLifetime || isLockedPro
                              ? 'opacity-55 blur-[1px]'
                              : ''
                          }`}
                        />
                        {(isLockedLifetime || isLockedPro) && (
                          <div className="absolute inset-0 flex items-center justify-center bg-slate-900/25">
                            <Lock className="w-5 h-5 text-white drop-shadow" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`px-1.5 py-0.5 rounded-md text-[9px] font-black tracking-wide ${triageLabel.cls}`}
                          >
                            {triageLabel.text}
                          </span>
                          <span
                            className={`text-[10.5px] font-extrabold ${
                              isLight ? 'text-slate-500' : 'text-slate-400'
                            }`}
                          >
                            {compactAge} {sc.patientProfile.sex} • {sc.patientProfile.setting}
                          </span>
                          {!isHero && (
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[9px] font-extrabold ${
                                isLight
                                  ? 'bg-blue-50 text-blue-700'
                                  : 'bg-blue-500/20 text-blue-300'
                              }`}
                            >
                              EK VAKA #{idx + 1}
                            </span>
                          )}
                          {proTier === 'free' && idx === 0 && !mcState.freeDemoUsed && (
                            <span className="px-1.5 py-0.5 rounded-md bg-emerald-600 text-white text-[9px] font-extrabold">
                              ÜCRETSİZ DEMO
                            </span>
                          )}
                          {doneAttempt && (
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold ${
                                isLight
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-emerald-500/25 text-emerald-200'
                              }`}
                            >
                              Not: {doneAttempt.scores.grade}
                            </span>
                          )}
                        </div>

                        <div
                          className={`${
                            isHero ? 'text-[13.5px]' : 'text-[12.5px]'
                          } font-extrabold leading-snug line-clamp-2`}
                        >
                          {isLockedLifetime || isLockedPro
                            ? `${sc.patientProfile.setting} • Kilitli Vaka`
                            : sc.patientProfile.chiefComplaint}
                        </div>

                        <div className="flex items-center gap-2 text-[10.5px] font-extrabold">
                          <span className="inline-flex items-center gap-0.5 text-amber-500">
                            <Sparkles className="w-3 h-3" />+{sc.baseXp} XP
                          </span>
                          <span className="opacity-50">•</span>
                          <span className="opacity-65">~{sc.estimatedMinutes} dk</span>
                        </div>
                      </div>
                    </div>

                    <div className="shrink-0">
                      {isDoneToday ? (
                        <span className="px-2.5 py-1.5 rounded-xl bg-emerald-600 border-b-2 border-emerald-800 text-white text-[11px] font-extrabold inline-flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Sonuç</span>
                        </span>
                      ) : isResume ? (
                        <span className="px-2.5 py-1.5 rounded-xl bg-amber-500 border-b-2 border-amber-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1">
                          <Play className="w-3 h-3 fill-current" />
                          <span>Devam</span>
                        </span>
                      ) : access.allowed ? (
                        <span className="px-3 py-2 rounded-xl bg-blue-600 border-b-2 border-blue-800 text-white text-[11px] font-extrabold inline-flex items-center gap-1 shadow-xs">
                          <Play className="w-3 h-3 fill-current" />
                          <span>Al</span>
                        </span>
                      ) : (
                        <span
                          className={`px-2.5 py-1.5 rounded-xl text-[10.5px] font-extrabold ${
                            isLight
                              ? 'bg-amber-100 text-amber-800'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          PRO Aç
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            };

            return (
              <div className="space-y-2.5">
                {visibleSlots.map((sc, idx) => renderCaseCard(sc, idx, idx === 0))}

                {/* Optional "+1 Ek Vaka" Progressive Call-In Button (Lifetime: up to 3/day without overwhelming!) */}
                {canCallMoreExtra && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setExtraRevealedCount((c) => Math.min(2, Math.max(c, startedExtraCount) + 1));
                    }}
                    className={`game-tactile w-full rounded-2xl border-2 border-dashed p-3 flex items-center justify-between gap-2 text-left transition ${
                      isLight
                        ? 'bg-slate-50/90 border-slate-300 hover:border-blue-400 hover:bg-blue-50/40 text-slate-700'
                        : 'bg-white/[0.03] border-white/15 hover:border-blue-400/60 text-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold">
                        İstersen +1 Ek Vaka Daha Çağır ({visibleSlots.length + 1}/3)
                      </div>
                      <div className="text-[10.5px] opacity-70 font-medium">
                        Günlük 1 ana vaka yeter; enerjin varsa bugün {3 - visibleSlots.length} ek vaka daha alabilirsin
                      </div>
                    </div>
                    <span className="px-2.5 py-1.5 rounded-xl bg-blue-600 border-b-2 border-blue-800 text-white text-[11px] font-extrabold shrink-0">
                      +1 Vaka
                    </span>
                  </button>
                )}

                {allThreeDoneToday && (
                  <div
                    className={`rounded-2xl border p-3 text-center text-xs font-bold ${
                      isLight
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-200'
                    }`}
                  >
                    Bugünün tüm vakaları tamamlandı (3/3)! Yeni vakalar gece 00:00’da açılır.
                  </div>
                )}

                {/* Free Tier Post-Demo Soft Prompt */}
                {proTier === 'free' && (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('medium');
                      onOpenPaywall(
                        'Normal abonelikle her gün 1, Ömür Boyu PRO ile isteğe bağlı günde 3 Klinik Nöbet vakası!'
                      );
                    }}
                    className={`game-tactile w-full rounded-2xl border p-3 flex items-center justify-between gap-2 text-left ${
                      isLight
                        ? 'bg-slate-50 border-slate-200 text-slate-700'
                        : 'bg-white/[0.04] border-white/10 text-slate-200'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold">
                        Her Gün Yeni Vaka: Abone 1/Gün • Ömür Boyu 3/Gün
                      </div>
                      <div className="text-[10.5px] opacity-70">
                        {ALL_MEDCASE_SCENARIOS.length} klinik senaryo • Gece 00:00’da otomatik yenilenir
                      </div>
                    </div>
                    <span className="px-2.5 py-1 rounded-xl bg-blue-600 text-white text-[10.5px] font-extrabold shrink-0">
                      PRO
                    </span>
                  </button>
                )}
              </div>
            );
          })()}

          {/* Subscriber Upgrade Prompt */}
          {proTier === 'subscriber' && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('medium');
                onOpenPaywall(
                  'Ömür Boyu PRO’ya geçerek günde 3 Klinik Nöbet vakasına (3× hak) sınırsız eriş!',
                  'lifetime'
                );
              }}
              className={`w-full rounded-2xl border p-3.5 flex items-center justify-between gap-2 text-left ${
                isLight
                  ? 'bg-slate-900 text-white border-slate-800'
                  : 'bg-gradient-to-r from-amber-500/18 to-orange-500/12 border-amber-400/40 text-amber-100'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Crown className="w-5 h-5 text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-extrabold">
                    Normal Abone: Günlük 1/1 • Ömür Boyu: 3/Gün
                  </div>
                  <div className="text-[11px] opacity-80">
                    Tek ödeme ile 2 ek nöbet slotunun kilidini kalıcı aç
                  </div>
                </div>
              </div>
              <span className="px-2.5 py-1 rounded-xl bg-amber-500 text-white text-[11px] font-extrabold shrink-0">
                Yükselt
              </span>
            </button>
          )}
        </>
      )}

      {/* Sub-Tab: ROZETLER */}
      {activeSubTab === 'rozetler' && (
        <div className="space-y-3">
          <div className={`rounded-2xl border p-4 space-y-3 ${cardSurface}`}>
            <h2 className="text-sm font-extrabold flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-blue-500" />
              <span>Branş Ustalığı</span>
            </h2>
            <div className="space-y-2.5">
              {branchMastery.map((b) => {
                const pct = Math.min(
                  100,
                  Math.round((b.uniqueSolved / Math.max(1, b.total)) * 100)
                );
                const vis = BRANCH_VISUALS[b.id];
                return (
                  <div key={b.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold tabular-nums">
                      <span>{b.label}</span>
                      <span className="opacity-75">
                        {b.uniqueSolved}/{b.total} vaka
                        {b.uniqueSolved > 0 ? ` • Ort. %${b.avg}` : ''}
                      </span>
                    </div>
                    <div
                      className={`h-2 rounded-full overflow-hidden ${
                        isLight ? 'bg-slate-100' : 'bg-white/10'
                      }`}
                    >
                      <div
                        className={`h-full rounded-full ${vis.barColor} transition-all duration-300`}
                        style={{ width: `${Math.max(pct > 0 ? 5 : 0, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-sm font-extrabold px-0.5">
              Klinik Rozetler ({mcState.unlockedBadgeIds.length}/{MEDCASE_BADGES.length})
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {MEDCASE_BADGES.map((badge) => {
                const unlocked = mcState.unlockedBadgeIds.includes(badge.id);
                return (
                  <div
                    key={badge.id}
                    className={`rounded-2xl border p-3 flex items-start gap-3 ${
                      unlocked
                        ? isLight
                          ? 'bg-amber-50/80 border-amber-300'
                          : 'bg-amber-500/12 border-amber-400/35'
                        : `${cardSurface} opacity-65`
                    }`}
                  >
                    <div
                      className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                        unlocked
                          ? 'bg-amber-500 text-white'
                          : isLight
                          ? 'bg-slate-100 text-slate-400'
                          : 'bg-white/8 text-slate-500'
                      }`}
                    >
                      {BADGE_ICON(badge.icon)}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold">{badge.title}</div>
                      <p className="text-[11px] opacity-80 leading-snug mt-0.5">
                        {badge.description}
                      </p>
                      <span
                        className={`inline-block mt-1 text-[10px] font-extrabold ${
                          isLight ? 'text-blue-700' : 'text-blue-400'
                        }`}
                      >
                        {unlocked ? 'Kazanıldı ✓' : badge.hint}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Sub-Tab: ARŞİV */}
      {activeSubTab === 'arsiv' && (
        <div className="space-y-2.5">
          <h2 className="text-sm font-extrabold px-0.5">
            Nöbet Arşivi ({mcState.history.length})
          </h2>

          {mcState.history.length === 0 ? (
            <div className={`rounded-2xl border p-6 text-center space-y-2 ${cardSurface}`}>
              <Stethoscope className="w-8 h-8 text-blue-500 mx-auto opacity-80" />
              <div className="text-sm font-extrabold">Henüz tamamlanan nöbet yok</div>
              <p className="text-xs opacity-70">
                Bugün sekmesinden ilk klinik vakanı başlatıp karneni burada biriktir.
              </p>
            </div>
          ) : (
            mcState.history.map((rec) => {
              const sc = MEDCASE_BY_ID.get(rec.caseId);
              return (
                <button
                  key={rec.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setReviewAttempt(rec);
                  }}
                  className={`w-full rounded-2xl border p-3.5 text-left flex items-center justify-between gap-3 transition ${cardSurface}`}
                >
                  <div className="min-w-0">
                    <div className="text-[10.5px] font-extrabold opacity-65">
                      {rec.date} • {rec.caseCode} • {rec.difficulty}
                    </div>
                    <div className="text-xs font-extrabold truncate mt-0.5">
                      {sc?.tusDebrief.goldStandardDiagnosis || rec.subTopic}
                    </div>
                    <div className="text-[11px] font-semibold opacity-75 mt-0.5 tabular-nums">
                      Skor {rec.scores.totalScore}/100 • +{rec.scores.xpEarned} XP
                    </div>
                  </div>

                  <span
                    className={`w-11 h-11 rounded-2xl font-black text-base flex items-center justify-center shrink-0 ${
                      isLight
                        ? 'bg-blue-50 text-blue-700'
                        : 'bg-blue-500/15 text-blue-300'
                    }`}
                  >
                    {rec.scores.grade}
                  </span>
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
};

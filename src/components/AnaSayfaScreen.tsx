import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Layers,
  Search,
  Sparkles,
  Stethoscope,
  X,
} from 'lucide-react';
import {
  SPOT_TOPIC_BY_ID,
  STATIC_BRANCH_COUNTS,
  STATIC_BRANCH_TOPICS,
  TUS_BRANCHES,
  TusBranchId,
  TWIN_VAKA_ID_SET,
  VAKA_TOPIC_BY_ID,
} from '../data/tusMedicalRepository';
import { BRANCH_VISUALS } from '../data/branchVisuals';
import { ProTier, triggerHaptic } from '../services/nativeBridge';
import { getDoctorRank, getMedCaseQuotaStatus } from '../services/medcaseEngine';
import {
  getLocalDateString,
  getTusCountdownParts,
  TusStudyState,
} from '../services/studyStorage';

export type StudyModeFilter = 'vaka' | 'cikmis' | 'spot';

interface AnaSayfaScreenProps {
  studyState: TusStudyState;
  isPro: boolean;
  proTier: ProTier;
  isLight: boolean;
  totalSolvedCount: number;
  priceLabel?: string;
  selectedBranchForTopics: TusBranchId | null;
  studyMode: StudyModeFilter;
  onChangeStudyMode: (mode: StudyModeFilter) => void;
  onSelectBranchForTopics: (branchId: TusBranchId | null) => void;
  onNavigateTab: (
    tab: 'vaka' | 'cikmis' | 'spot' | 'deneme' | 'analiz' | 'beklenen',
    options?: {
      basket?: 'all' | 'osym_twin' | 'unsolved' | 'wrong' | 'correct' | 'bookmarked';
      branchId?: 'ALL' | TusBranchId;
      topic?: string;
      pearlId?: string;
    }
  ) => void;
  onOpenNobet: () => void;
  onOpenPaywall: (reason?: string) => void;
}

export const AnaSayfaScreen: React.FC<AnaSayfaScreenProps> = React.memo(
  ({
    studyState,
    proTier,
    isLight,
    selectedBranchForTopics,
    studyMode,
    onChangeStudyMode,
    onSelectBranchForTopics,
    onNavigateTab,
    onOpenNobet,
  }) => {
    const [sessionTab, setSessionTab] = useState<'ALL' | 'TTBT' | 'KTBT'>('ALL');
    const [topicSearch, setTopicSearch] = useState('');

    const countdown = useMemo(
      () => getTusCountdownParts(studyState.targetTusDate),
      [studyState.targetTusDate]
    );

    const medcaseSummary = useMemo(() => {
      const todayStr = getLocalDateString();
      const quota = getMedCaseQuotaStatus(studyState.medcase, proTier, todayStr);
      const rank = getDoctorRank(studyState.medcase.xp);
      const hasActive = Boolean(studyState.medcase.activeSession);
      return { quota, rank, hasActive };
    }, [studyState.medcase, proTier]);

    const solvedMaps = useMemo(() => {
      const vakaByBranch: Record<string, { solved: number; correct: number; wrong: number }> = {};
      const twinByBranch: Record<string, { solved: number; correct: number; wrong: number }> = {};
      const spotByBranch: Record<string, { solved: number; correct: number; wrong: number }> = {};
      const vakaByTopic: Record<string, { solved: number; correct: number; wrong: number }> = {};
      const twinByTopic: Record<string, { solved: number; correct: number; wrong: number }> = {};
      const spotByTopic: Record<string, { solved: number; correct: number; wrong: number }> = {};

      const bump = (
        map: Record<string, { solved: number; correct: number; wrong: number }>,
        key: string,
        isCorrect: boolean
      ) => {
        let cur = map[key];
        if (!cur) {
          cur = { solved: 0, correct: 0, wrong: 0 };
          map[key] = cur;
        }
        cur.solved += 1;
        if (isCorrect) cur.correct += 1;
        else cur.wrong += 1;
      };

      for (const [id, rec] of Object.entries(studyState.vakaAnswers)) {
        bump(vakaByBranch, rec.branchId, rec.isCorrect);
        const topic = VAKA_TOPIC_BY_ID.get(id);
        if (topic) {
          bump(vakaByTopic, `${rec.branchId}|${topic}`, rec.isCorrect);
        }
        if (TWIN_VAKA_ID_SET.has(id)) {
          bump(twinByBranch, rec.branchId, rec.isCorrect);
          if (topic) {
            bump(twinByTopic, `${rec.branchId}|${topic}`, rec.isCorrect);
          }
        }
      }

      for (const [id, rec] of Object.entries(studyState.spotAnswers)) {
        bump(spotByBranch, rec.branchId, rec.isCorrect);
        const topic = SPOT_TOPIC_BY_ID.get(id);
        if (topic) {
          bump(spotByTopic, `${rec.branchId}|${topic}`, rec.isCorrect);
        }
      }

      return {
        vakaByBranch,
        twinByBranch,
        spotByBranch,
        vakaByTopic,
        twinByTopic,
        spotByTopic,
      };
    }, [studyState.vakaAnswers, studyState.spotAnswers]);

    const dailyPct = Math.min(
      100,
      Math.round(
        (studyState.todaySolvedCount / Math.max(1, studyState.dailyTarget)) * 100
      )
    );

    const visibleBranches = useMemo(
      () =>
        sessionTab === 'ALL'
          ? TUS_BRANCHES
          : TUS_BRANCHES.filter((b) => b.session === sessionTab),
      [sessionTab]
    );

    const cardSurface = isLight
      ? 'bg-white border-slate-200/85 shadow-[0_1px_2px_rgba(15,23,42,0.03)]'
      : 'bg-[#121826] border-white/8';

    const getBranchNumbers = (branchId: TusBranchId) => {
      const counts = STATIC_BRANCH_COUNTS[branchId];
      if (studyMode === 'cikmis') {
        const st = solvedMaps.twinByBranch[branchId];
        return {
          total: counts?.twin || 0,
          solved: st?.solved || 0,
          correct: st?.correct || 0,
          wrong: st?.wrong || 0,
        };
      }
      if (studyMode === 'spot') {
        const st = solvedMaps.spotByBranch[branchId];
        return {
          total: counts?.spot || 0,
          solved: st?.solved || 0,
          correct: st?.correct || 0,
          wrong: st?.wrong || 0,
        };
      }
      const st = solvedMaps.vakaByBranch[branchId];
      return {
        total: counts?.vaka || 0,
        solved: st?.solved || 0,
        correct: st?.correct || 0,
        wrong: st?.wrong || 0,
      };
    };

    const modeUnitLabel = studyMode === 'spot' ? 'spot' : 'soru';

    // =========================================================================
    // LEVEL 2: SUBJECT TOPIC PICKER ("Konu Seçimi")
    // =========================================================================
    if (selectedBranchForTopics) {
      const branch =
        TUS_BRANCHES.find((b) => b.id === selectedBranchForTopics) || TUS_BRANCHES[0];
      const vis = BRANCH_VISUALS[branch.id];
      const BranchIcon = vis.icon;
      const allBranchTopics = STATIC_BRANCH_TOPICS[branch.id] || [];
      const branchNums = getBranchNumbers(branch.id);
      const branchPct =
        branchNums.total > 0
          ? Math.min(100, Math.round((branchNums.solved / branchNums.total) * 100))
          : 0;

      const modeTopics = allBranchTopics
        .map((t) => {
          const total =
            studyMode === 'cikmis'
              ? t.twin
              : studyMode === 'spot'
              ? t.spot
              : t.vaka;
          const stKey = `${branch.id}|${t.topic}`;
          const st =
            studyMode === 'cikmis'
              ? solvedMaps.twinByTopic[stKey]
              : studyMode === 'spot'
              ? solvedMaps.spotByTopic[stKey]
              : solvedMaps.vakaByTopic[stKey];
          return {
            topic: t.topic,
            total,
            solved: st?.solved || 0,
            correct: st?.correct || 0,
            wrong: st?.wrong || 0,
          };
        })
        .filter((t) => t.total > 0);

      const qLower = topicSearch.trim().toLocaleLowerCase('tr-TR');
      const filteredTopics = qLower
        ? modeTopics.filter((t) =>
            t.topic.toLocaleLowerCase('tr-TR').includes(qLower)
          )
        : modeTopics;

      return (
        <div className="space-y-3 pb-4">
          {/* Subject Header + Back to Dersler */}
          <div className={`rounded-2xl border p-3 flex items-center gap-2.5 ${cardSurface}`}>
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setTopicSearch('');
                onSelectBranchForTopics(null);
              }}
              aria-label="Derslere Dön"
              className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 transition ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200/80 text-slate-700'
                  : 'bg-white/8 hover:bg-white/12 text-slate-200'
              }`}
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                isLight
                  ? `${vis.lightBg} ${vis.lightText}`
                  : `${vis.darkBg} ${vis.darkText}`
              }`}
            >
              <BranchIcon className="w-5 h-5" />
            </div>

            <div className="min-w-0 flex-1">
              <h1 className="text-[15px] font-extrabold truncate leading-tight">
                {branch.shortName}
              </h1>
              <p
                className={`text-[11.5px] font-semibold mt-0.5 tabular-nums ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {modeTopics.length} konu • {branchNums.total.toLocaleString('tr-TR')}{' '}
                {modeUnitLabel}
              </p>
            </div>

            {branchNums.solved > 0 && (
              <div className="flex items-center gap-1.5 text-[11px] font-extrabold tabular-nums shrink-0">
                <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-300">
                  ✓ {branchNums.correct}
                </span>
                <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-300">
                  ✗ {branchNums.wrong}
                </span>
              </div>
            )}
          </div>

          {/* 3-Way Study Mode Switcher for this Subject */}
          <div
            className={`grid grid-cols-3 rounded-2xl p-1 ${
              isLight ? 'bg-slate-200/75' : 'bg-white/[0.07]'
            }`}
          >
            {[
              { id: 'vaka' as const, label: 'Vaka' },
              { id: 'cikmis' as const, label: 'Çıkmış İkiz' },
              { id: 'spot' as const, label: 'D/Y Spot' },
            ].map((m) => {
              const active = studyMode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    onChangeStudyMode(m.id);
                  }}
                  className={`h-9 rounded-xl text-[12.5px] font-extrabold transition ${
                    active
                      ? 'bg-blue-600 text-white shadow-xs'
                      : isLight
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Primary 1-Tap Card: Solve All Mixed Topics */}
          <button
            type="button"
            onClick={() => {
              triggerHaptic('medium');
              onNavigateTab(studyMode, {
                basket: 'unsolved',
                branchId: branch.id,
                topic: 'ALL',
              });
            }}
            className="w-full rounded-2xl bg-gradient-to-r from-blue-600 to-blue-500 hover:from-blue-500 hover:to-blue-400 text-white px-4 py-3.5 flex items-center justify-between gap-3 text-left shadow-sm shadow-blue-600/20 transition active:scale-[0.985]"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5 text-white" />
              </div>
              <div className="min-w-0">
                <div className="text-[14px] font-extrabold leading-tight">
                  Tüm {branch.shortName} (Karışık Çöz)
                </div>
                <div className="text-[11.5px] font-semibold text-blue-100 mt-0.5 tabular-nums">
                  {branchNums.solved > 0
                    ? `${branchNums.solved.toLocaleString('tr-TR')} / ${branchNums.total.toLocaleString('tr-TR')} çözüldü (%${branchPct})`
                    : `${branchNums.total.toLocaleString('tr-TR')} ${modeUnitLabel} hazır`}
                </div>
              </div>
            </div>
            <ChevronRight className="w-5 h-5 text-white/90 shrink-0" />
          </button>

          {/* Topic Search (Shown cleanly for subjects with many topics) */}
          {modeTopics.length > 10 && (
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={topicSearch}
                onChange={(e) => setTopicSearch(e.target.value)}
                placeholder={`${branch.shortName} konularında ara...`}
                className={`w-full h-10 rounded-xl pl-9 pr-9 text-xs font-medium border outline-none transition ${
                  isLight
                    ? 'bg-white border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500'
                    : 'bg-[#121826] border-white/10 text-slate-100 placeholder:text-slate-500 focus:border-blue-400'
                }`}
              />
              {topicSearch && (
                <button
                  type="button"
                  onClick={() => setTopicSearch('')}
                  aria-label="Temizle"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Topic List */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-0.5">
              <span
                className={`text-xs font-extrabold flex items-center gap-1.5 ${
                  isLight ? 'text-slate-600' : 'text-slate-300'
                }`}
              >
                <Layers className="w-3.5 h-3.5 text-blue-500" />
                <span>Konulara Göre Seç ({filteredTopics.length})</span>
              </span>
            </div>

            {filteredTopics.length === 0 ? (
              <div className={`rounded-2xl border p-6 text-center text-xs font-semibold ${cardSurface}`}>
                Bu aramayla eşleşen konu bulunamadı.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {filteredTopics.map((item) => {
                  const pct =
                    item.total > 0
                      ? Math.min(100, Math.round((item.solved / item.total) * 100))
                      : 0;
                  return (
                    <button
                      key={item.topic}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        onNavigateTab(studyMode, {
                          basket: 'unsolved',
                          branchId: branch.id,
                          topic: item.topic,
                        });
                      }}
                      className={`group rounded-2xl border px-3.5 py-3 flex items-center gap-3 text-left transition active:scale-[0.985] ${cardSurface}`}
                    >
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <div className="text-[13.5px] font-extrabold leading-snug line-clamp-2">
                          {item.topic}
                        </div>

                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold tabular-nums">
                          <span className={isLight ? 'text-slate-500' : 'text-slate-400'}>
                            {item.solved > 0
                              ? `${item.solved}/${item.total} ${modeUnitLabel}`
                              : `${item.total} ${modeUnitLabel}`}
                          </span>
                          {item.solved > 0 && (
                            <span className="flex items-center gap-1.5">
                              <span className="text-emerald-500">✓{item.correct}</span>
                              <span className="text-rose-500">✗{item.wrong}</span>
                            </span>
                          )}
                        </div>

                        <div
                          className={`h-1.5 rounded-full overflow-hidden ${
                            isLight ? 'bg-slate-100' : 'bg-white/8'
                          }`}
                        >
                          <div
                            className={`h-full rounded-full ${vis.barColor} transition-all duration-300`}
                            style={{ width: `${Math.max(pct > 0 ? 5 : 0, pct)}%` }}
                          />
                        </div>
                      </div>

                      <ChevronRight className="w-4 h-4 text-slate-400 shrink-0 group-hover:translate-x-0.5 transition" />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      );
    }

    // =========================================================================
    // LEVEL 1: SUBJECTS OVERVIEW ("Dersler")
    // =========================================================================
    return (
      <div className="space-y-3 pb-4">
        {/* 1. Minimal Status Bar */}
        <div className={`rounded-2xl border px-3.5 py-2.5 space-y-2 ${cardSurface}`}>
          <div className="flex items-center justify-between gap-2 text-xs font-extrabold">
            <div className="flex items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs tabular-nums ${
                  isLight
                    ? 'bg-blue-50 text-blue-700'
                    : 'bg-blue-500/15 text-blue-300'
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                TUS’a {countdown.days} Gün
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-amber-500 tabular-nums">
                <Flame className="w-4 h-4 fill-current" />
                {studyState.streakDays}
              </span>
            </div>
            <span
              className={`text-xs font-bold tabular-nums ${
                isLight ? 'text-slate-500' : 'text-slate-400'
              }`}
            >
              Bugün {studyState.todaySolvedCount}/{studyState.dailyTarget}
            </span>
          </div>

          <div
            className={`h-2 rounded-full overflow-hidden ${
              isLight ? 'bg-slate-100' : 'bg-white/10'
            }`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-300"
              style={{ width: `${Math.max(4, dailyPct)}%` }}
            />
          </div>
        </div>

        {/* 1.5 Compact Daily Klinik Nöbet (MedCase Game) Entry Card */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('medium');
            onOpenNobet();
          }}
          className={`w-full rounded-2xl border px-3.5 py-3 flex items-center justify-between gap-3 text-left transition active:scale-[0.985] ${
            isLight
              ? 'bg-gradient-to-r from-rose-50 via-orange-50/70 to-amber-50/60 border-rose-200/90 text-slate-900'
              : 'bg-gradient-to-r from-rose-500/14 via-orange-500/10 to-amber-500/8 border-rose-400/30 text-slate-100'
          }`}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-rose-500 to-orange-500 text-white flex items-center justify-center shrink-0 shadow-xs">
              <Stethoscope className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-[13.5px] font-extrabold leading-tight">
                  Klinik Nöbet
                </span>
                <span className="px-1.5 py-0.5 rounded-md bg-rose-600 text-white text-[9.5px] font-extrabold">
                  {medcaseSummary.hasActive
                    ? 'DEVAM ET'
                    : proTier === 'free'
                    ? medcaseSummary.quota.isFreeDemoExhausted
                      ? 'PRO'
                      : '1 DEMO'
                    : `${medcaseSummary.quota.usedCount}/${medcaseSummary.quota.limit} BUGÜN`}
                </span>
              </div>
              <div
                className={`text-[11px] font-semibold mt-0.5 truncate ${
                  isLight ? 'text-slate-600' : 'text-slate-300'
                }`}
              >
                Lv.{medcaseSummary.rank.level} {medcaseSummary.rank.title} •{' '}
                {proTier === 'lifetime'
                  ? 'Günde 3 vaka açık'
                  : proTier === 'subscriber'
                  ? 'Günde 1 vaka (Ömür Boyu: 3)'
                  : 'Canlı monitörlü acil vaka oyunu'}
              </div>
            </div>
          </div>
          <ChevronRight className="w-4.5 h-4.5 text-rose-500 shrink-0" />
        </button>

        {/* 2. 3-Way Question Type Switcher */}
        <div
          className={`grid grid-cols-3 rounded-2xl p-1 ${
            isLight ? 'bg-slate-200/75' : 'bg-white/[0.07]'
          }`}
        >
          {[
            { id: 'vaka' as const, label: 'Vaka' },
            { id: 'cikmis' as const, label: 'Çıkmış İkiz' },
            { id: 'spot' as const, label: 'D/Y Spot' },
          ].map((m) => {
            const active = studyMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  onChangeStudyMode(m.id);
                }}
                className={`h-10 rounded-xl text-[13px] font-extrabold transition ${
                  active
                    ? 'bg-blue-600 text-white shadow-xs'
                    : isLight
                    ? 'text-slate-600 hover:text-slate-900'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {m.label}
              </button>
            );
          })}
        </div>

        {/* 3. Subject List: Tap Any Subject -> Opens Subject's Topic Picker */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2 px-0.5">
            <h1 className="text-[15px] font-extrabold tracking-tight">
              Dersler
            </h1>

            <div
              className={`inline-flex rounded-xl p-0.5 ${
                isLight ? 'bg-slate-200/75' : 'bg-white/[0.07]'
              }`}
            >
              {[
                { id: 'ALL' as const, label: 'Tümü' },
                { id: 'TTBT' as const, label: 'Temel' },
                { id: 'KTBT' as const, label: 'Klinik' },
              ].map((seg) => {
                const active = sessionTab === seg.id;
                return (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => {
                      triggerHaptic('selection');
                      setSessionTab(seg.id);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-extrabold transition ${
                      active
                        ? isLight
                          ? 'bg-white text-slate-900 shadow-2xs'
                          : 'bg-[#1D263B] text-white'
                        : isLight
                        ? 'text-slate-500'
                        : 'text-slate-400'
                    }`}
                  >
                    {seg.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {visibleBranches.map((branch) => {
              const vis = BRANCH_VISUALS[branch.id];
              const Icon = vis.icon;
              const { total, solved, correct, wrong } = getBranchNumbers(branch.id);
              const topicCount = (STATIC_BRANCH_TOPICS[branch.id] || []).filter((t) =>
                studyMode === 'cikmis' ? t.twin > 0 : studyMode === 'spot' ? t.spot > 0 : t.vaka > 0
              ).length;
              const pct =
                total > 0 ? Math.min(100, Math.round((solved / total) * 100)) : 0;

              return (
                <button
                  key={branch.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setTopicSearch('');
                    onSelectBranchForTopics(branch.id);
                    document
                      .getElementById('app-scroll-container')
                      ?.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className={`group min-h-[66px] rounded-2xl border px-3.5 py-3 flex items-center gap-3.5 text-left transition active:scale-[0.985] ${cardSurface}`}
                >
                  <div
                    className={`w-11 h-11 rounded-2xl border flex items-center justify-center shrink-0 ${
                      isLight
                        ? `${vis.lightBg} ${vis.lightText}`
                        : `${vis.darkBg} ${vis.darkText}`
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[15px] font-extrabold truncate leading-normal">
                        {branch.shortName}
                      </span>
                      <span
                        className={`text-[11px] font-bold tabular-nums shrink-0 ${
                          isLight ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        {topicCount} konu • {total.toLocaleString('tr-TR')}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div
                        className={`h-1.5 flex-1 rounded-full overflow-hidden ${
                          isLight ? 'bg-slate-100' : 'bg-white/8'
                        }`}
                      >
                        <div
                          className={`h-full rounded-full ${vis.barColor} transition-all duration-300`}
                          style={{ width: `${Math.max(pct > 0 ? 4 : 0, pct)}%` }}
                        />
                      </div>
                      {solved > 0 && (
                        <span className="text-[10.5px] font-extrabold tabular-nums shrink-0 flex items-center gap-1">
                          <span className="text-emerald-500">✓{correct}</span>
                          <span className="text-rose-500">✗{wrong}</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <ChevronRight className="w-4.5 h-4.5 text-slate-400 shrink-0 group-hover:translate-x-0.5 transition" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    );
  }
);

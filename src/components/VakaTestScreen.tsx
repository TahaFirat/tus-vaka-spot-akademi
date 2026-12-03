import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  Bookmark,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crown,
  EyeOff,
  Lightbulb,
  Lock,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  Stethoscope,
  X,
  XCircle,
} from 'lucide-react';
import {
  DifficultyLevel,
  getVakaTopic,
  matchesVakaSearch,
  OptionLetter,
  STATIC_BRANCH_TOPICS,
  TUS_BRANCHES,
  TUS_OSYM_TWIN_QUESTIONS,
  TUS_VAKA_QUESTIONS,
  TusBranchId,
} from '../data/tusMedicalRepository';
import { DAILY_FREE_VAKA_LIMIT, triggerHaptic } from '../services/nativeBridge';
import { TwinYearFilter, VakaAnswerRecord } from '../services/studyStorage';

interface VakaTestScreenProps {
  isPro: boolean;
  isLight: boolean;
  todayFreeUsed: number;
  vakaAnswers: Record<string, VakaAnswerRecord>;
  bookmarkedVakaIds: string[];
  onRecordVakaAnswer: (
    questionId: string,
    selected: OptionLetter,
    isCorrect: boolean,
    branchId: TusBranchId
  ) => void;
  onToggleBookmarkVaka: (questionId: string) => void;
  onOpenPaywall: (reason?: string) => void;
  initialBasket?: 'all' | 'osym_twin' | 'unsolved' | 'wrong' | 'correct' | 'bookmarked';
  initialBranch?: 'ALL' | TusBranchId;
  initialTopic?: string;
  initialYear?: TwinYearFilter;
  onPrefChange?: (prefs: { branchId?: 'ALL' | TusBranchId; year?: TwinYearFilter }) => void;
  onBackToSubjects?: () => void;
  mode?: 'standard' | 'osym_twin';
}

const VakaTestScreenInner: React.FC<VakaTestScreenProps> = ({
  isPro,
  isLight,
  todayFreeUsed,
  vakaAnswers,
  bookmarkedVakaIds,
  onRecordVakaAnswer,
  onToggleBookmarkVaka,
  onOpenPaywall,
  initialBasket = 'unsolved',
  initialBranch = 'ALL',
  initialTopic = 'ALL',
  initialYear = 'ALL',
  onPrefChange,
  onBackToSubjects,
  mode = 'standard',
}) => {
  const isDedicatedTwinTab = mode === 'osym_twin';
  const sourcePool = isDedicatedTwinTab
    ? TUS_OSYM_TWIN_QUESTIONS
    : TUS_VAKA_QUESTIONS;

  const [branchFilter, setBranchFilter] = useState<'ALL' | TusBranchId>(initialBranch);
  const [topicFilter, setTopicFilter] = useState<string>(initialTopic);
  const [difficultyFilter, setDifficultyFilter] = useState<'ALL' | DifficultyLevel>('ALL');
  const [yearFilter, setYearFilter] = useState<TwinYearFilter>(initialYear);

  const scopedPool = useMemo(() => {
    return sourcePool.filter((q) => {
      if (branchFilter !== 'ALL' && q.branchId !== branchFilter) return false;
      if (topicFilter !== 'ALL' && getVakaTopic(q) !== topicFilter) return false;
      if (
        isDedicatedTwinTab &&
        yearFilter !== 'ALL' &&
        !(q.osymYearTag || '').includes(yearFilter)
      ) {
        return false;
      }
      return true;
    });
  }, [sourcePool, branchFilter, topicFilter, isDedicatedTwinTab, yearFilter]);

  const resolvedDefaultBasket = useMemo(() => {
    if (initialBasket !== 'all' && initialBasket !== 'unsolved') return initialBasket;
    const hasUnsolved = scopedPool.some((q) => !vakaAnswers[q.id]);
    return hasUnsolved ? 'unsolved' : 'all';
  }, [initialBasket, scopedPool]);
  const [basketFilter, setBasketFilter] = useState<
    'all' | 'osym_twin' | 'unsolved' | 'wrong' | 'correct' | 'bookmarked'
  >(resolvedDefaultBasket);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [showTopicPicker, setShowTopicPicker] = useState(false);
  const [smartFocusMode, setSmartFocusMode] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  // Keeps every question answered during the active session in place so the counter advances 1/60 -> 2/60 -> 3/60 and "Önceki" always works!
  const [sessionKeptIds, setSessionKeptIds] = useState<string[]>([]);
  const [showClues, setShowClues] = useState(false);
  const [showDiffDetails, setShowDiffDetails] = useState(false);
  const [eliminatedMap, setEliminatedMap] = useState<
    Record<string, OptionLetter[]>
  >({});

  useEffect(() => {
    setBranchFilter(initialBranch);
    setTopicFilter(initialTopic);
    if (
      initialBasket === 'wrong' ||
      initialBasket === 'correct' ||
      initialBasket === 'bookmarked' ||
      initialBasket === 'osym_twin'
    ) {
      setBasketFilter(initialBasket);
    } else if (initialBasket === 'unsolved') {
      const targetPool = sourcePool.filter((q) => {
        if (initialBranch !== 'ALL' && q.branchId !== initialBranch) return false;
        if (initialTopic !== 'ALL' && getVakaTopic(q) !== initialTopic) return false;
        return true;
      });
      setBasketFilter(targetPool.some((q) => !vakaAnswers[q.id]) ? 'unsolved' : 'all');
    }
    setSessionKeptIds([]);
    setCurrentIndex(0);
    setShowTopicPicker(false);
  }, [initialBasket, initialBranch, initialTopic, isDedicatedTwinTab]);

  // Topics available for the active branch (used in the 1-tap Topic Switcher)
  const activeBranchTopics = useMemo(() => {
    if (branchFilter === 'ALL') return [];
    const list = STATIC_BRANCH_TOPICS[branchFilter] || [];
    return list
      .map((t) => ({
        topic: t.topic,
        count: isDedicatedTwinTab ? t.twin : t.vaka,
      }))
      .filter((t) => t.count > 0);
  }, [branchFilter, isDedicatedTwinTab]);

  // Live Doğru / Yanlış counters for the active branch + topic
  const activeScoreStats = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    for (const q of scopedPool) {
      const rec = vakaAnswers[q.id];
      if (!rec) continue;
      if (rec.isCorrect) correct += 1;
      else wrong += 1;
    }
    return { correct, wrong, solved: correct + wrong };
  }, [scopedPool, vakaAnswers]);

  // Calculate branch accuracy for Smart Focus Mode
  const branchWeaknessScore = useMemo(() => {
    const stats: Record<string, { solved: number; wrong: number }> = {};
    TUS_BRANCHES.forEach((b) => {
      stats[b.id] = { solved: 0, wrong: 0 };
    });
    Object.values(vakaAnswers).forEach((ans) => {
      if (stats[ans.branchId]) {
        stats[ans.branchId].solved += 1;
        if (!ans.isCorrect) stats[ans.branchId].wrong += 1;
      }
    });
    const scores: Record<string, number> = {};
    TUS_BRANCHES.forEach((b) => {
      const st = stats[b.id];
      if (st.solved === 0) {
        scores[b.id] = 80;
      } else {
        const errRate = (st.wrong / st.solved) * 100;
        scores[b.id] = 100 + errRate;
      }
    });
    return scores;
  }, [vakaAnswers]);

  const scopedIdSet = useMemo(
    () => new Set(scopedPool.map((q) => q.id)),
    [scopedPool]
  );

  const sessionKeptSet = useMemo(
    () => new Set(sessionKeptIds),
    [sessionKeptIds]
  );

  const isOsymTwinQuestion = (q: (typeof TUS_VAKA_QUESTIONS)[number]) =>
    Boolean(q.isOsymTwin);

  const filteredQuestions = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    const matched = scopedPool.filter((q) => {
      if (difficultyFilter !== 'ALL' && q.difficultyLevel !== difficultyFilter) return false;

      if (!sessionKeptSet.has(q.id)) {
        const record = vakaAnswers[q.id];
        if (basketFilter === 'osym_twin' && !isOsymTwinQuestion(q)) return false;
        if (basketFilter === 'unsolved' && record) return false;
        if (basketFilter === 'wrong' && (!record || record.isCorrect))
          return false;
        if (basketFilter === 'correct' && (!record || !record.isCorrect))
          return false;
        if (
          basketFilter === 'bookmarked' &&
          !bookmarkedVakaIds.includes(q.id)
        ) {
          return false;
        }
      }

      if (qLower && !matchesVakaSearch(q, qLower)) {
        return false;
      }
      return true;
    });

    if (!smartFocusMode) return matched;

    return [...matched].sort((a, b) => {
      const recA = vakaAnswers[a.id];
      const recB = vakaAnswers[b.id];
      const statusA = !recA ? 2 : !recA.isCorrect ? 3 : 0;
      const statusB = !recB ? 2 : !recB.isCorrect ? 3 : 0;
      if (statusB !== statusA) return statusB - statusA;

      const freqA = a.examFrequency === 'Her TUS Sorulur' ? 20 : 10;
      const freqB = b.examFrequency === 'Her TUS Sorulur' ? 20 : 10;
      const scoreA = (branchWeaknessScore[a.branchId] || 50) + freqA;
      const scoreB = (branchWeaknessScore[b.branchId] || 50) + freqB;
      return scoreB - scoreA;
    });
  }, [
    scopedPool,
    difficultyFilter,
    basketFilter,
    searchQuery,
    vakaAnswers,
    bookmarkedVakaIds,
    smartFocusMode,
    branchWeaknessScore,
    sessionKeptSet,
  ]);

  useEffect(() => {
    setCurrentIndex(0);
    setSessionKeptIds([]);
    setShowClues(false);
    setShowDiffDetails(false);
  }, [branchFilter, topicFilter, difficultyFilter, yearFilter, basketFilter, searchQuery, isPro, smartFocusMode, isDedicatedTwinTab]);

  const safeIndex =
    filteredQuestions.length > 0
      ? Math.min(currentIndex, filteredQuestions.length - 1)
      : 0;
  const currentQuestion = filteredQuestions[safeIndex] || null;
  const currentAnswer = currentQuestion
    ? vakaAnswers[currentQuestion.id]
    : undefined;
  const isBookmarked = currentQuestion
    ? bookmarkedVakaIds.includes(currentQuestion.id)
    : false;
  const currentEliminated = currentQuestion
    ? eliminatedMap[currentQuestion.id] || []
    : [];

  // Exact counts scoped to active branch + topic
  const basketCounts = useMemo(() => {
    let unsolved = 0;
    let wrong = 0;
    let correct = 0;
    let osymTwin = 0;

    scopedPool.forEach((q) => {
      if (isOsymTwinQuestion(q)) osymTwin++;
      const rec = vakaAnswers[q.id];
      if (!rec) unsolved++;
      else if (rec.isCorrect) correct++;
      else wrong++;
    });
    return {
      all: scopedPool.length,
      osymTwin,
      unsolved,
      wrong,
      correct,
      bookmarked: bookmarkedVakaIds.filter((id) => scopedIdSet.has(id)).length,
    };
  }, [scopedPool, scopedIdSet, vakaAnswers, bookmarkedVakaIds]);

  const handleSelectOption = async (letter: OptionLetter) => {
    if (!currentQuestion) return;

    // Prevent accidental overwrite once answered (except retrying a previously wrong item inside 'wrong' basket)
    const isRetryAllowed =
      basketFilter === 'wrong' &&
      currentAnswer &&
      !currentAnswer.isCorrect &&
      !sessionKeptSet.has(currentQuestion.id);
    if (currentAnswer && !isRetryAllowed) return;

    // One-time Starter Quota Gate: 30 total free questions -> redirect to PRO paywall
    if (!isPro && todayFreeUsed >= DAILY_FREE_VAKA_LIMIT && !currentAnswer) {
      await triggerHaptic('warning');
      onOpenPaywall(
        `${DAILY_FREE_VAKA_LIMIT} ücretsiz başlangıç soru hakkın doldu. İlk kullanıcılara özel lansman fiyatıyla sınırsız devam et.`
      );
      return;
    }

    // Keep this question in the active session list so counter advances cleanly (1/60 -> 2/60 -> 3/60)
    setSessionKeptIds((prev) =>
      prev.includes(currentQuestion.id) ? prev : [...prev, currentQuestion.id]
    );

    const isCorrect = letter === currentQuestion.correctOption;
    await triggerHaptic(isCorrect ? 'success' : 'error');
    onRecordVakaAnswer(
      currentQuestion.id,
      letter,
      isCorrect,
      currentQuestion.branchId
    );
  };

  const handleShuffleJump = () => {
    if (filteredQuestions.length <= 1) return;
    triggerHaptic('light');
    let nextIdx = Math.floor(Math.random() * filteredQuestions.length);
    if (nextIdx === safeIndex) {
      nextIdx = (safeIndex + 1) % filteredQuestions.length;
    }
    setCurrentIndex(nextIdx);
    setShowClues(false);
    setShowDiffDetails(false);
  };

  const handleToggleEliminate = async (
    e: React.MouseEvent,
    letter: OptionLetter
  ) => {
    e.stopPropagation();
    if (!currentQuestion) return;
    await triggerHaptic('light');
    setEliminatedMap((prev) => {
      const existing = prev[currentQuestion.id] || [];
      const next = existing.includes(letter)
        ? existing.filter((l) => l !== letter)
        : [...existing, letter];
      return { ...prev, [currentQuestion.id]: next };
    });
  };

  // Highlights both live searchQuery matches AND clinical clues (when showClues is active)
  const renderHighlightedText = (text: string, clues: string[] = []) => {
    const cleanSearch = searchQuery.trim();
    const activeClues = showClues ? clues.filter(Boolean) : [];

    if (!cleanSearch && activeClues.length === 0) {
      return <span>{text}</span>;
    }

    type Segment = { text: string; type: 'none' | 'search' | 'clue' };
    let segments: Segment[] = [{ text, type: 'none' }];

    if (cleanSearch.length >= 2) {
      const qLower = cleanSearch.toLocaleLowerCase('tr-TR');
      const nextSegments: Segment[] = [];
      segments.forEach((seg) => {
        if (seg.type !== 'none') {
          nextSegments.push(seg);
          return;
        }
        let remaining = seg.text;
        while (remaining.length > 0) {
          const idx = remaining.toLocaleLowerCase('tr-TR').indexOf(qLower);
          if (idx === -1) {
            nextSegments.push({ text: remaining, type: 'none' });
            break;
          }
          if (idx > 0) {
            nextSegments.push({ text: remaining.slice(0, idx), type: 'none' });
          }
          nextSegments.push({
            text: remaining.slice(idx, idx + cleanSearch.length),
            type: 'search',
          });
          remaining = remaining.slice(idx + cleanSearch.length);
        }
      });
      segments = nextSegments;
    }

    activeClues.forEach((clue) => {
      const cLower = clue.toLocaleLowerCase('tr-TR');
      const nextSegments: Segment[] = [];
      segments.forEach((seg) => {
        if (seg.type !== 'none') {
          nextSegments.push(seg);
          return;
        }
        const idx = seg.text.toLocaleLowerCase('tr-TR').indexOf(cLower);
        if (idx === -1) {
          nextSegments.push(seg);
        } else {
          if (idx > 0) {
            nextSegments.push({ text: seg.text.slice(0, idx), type: 'none' });
          }
          nextSegments.push({
            text: seg.text.slice(idx, idx + clue.length),
            type: 'clue',
          });
          if (idx + clue.length < seg.text.length) {
            nextSegments.push({
              text: seg.text.slice(idx + clue.length),
              type: 'none',
            });
          }
        }
      });
      segments = nextSegments;
    });

    return (
      <>
        {segments.map((seg, i) => {
          if (seg.type === 'search') {
            return (
              <mark
                key={i}
                className={`rounded px-1 py-0.5 font-extrabold border ${
                  isLight
                    ? 'bg-cyan-200/90 text-cyan-950 border-cyan-400'
                    : 'bg-cyan-400/30 text-cyan-100 border-cyan-400/60'
                }`}
              >
                {seg.text}
              </mark>
            );
          }
          if (seg.type === 'clue') {
            return (
              <mark
                key={i}
                className={`rounded px-1 py-0.5 font-semibold border ${
                  isLight
                    ? 'bg-amber-200/85 text-amber-950 border-amber-400'
                    : 'bg-amber-400/25 text-amber-200 border-amber-400/50'
                }`}
              >
                {seg.text}
              </mark>
            );
          }
          return <span key={i}>{seg.text}</span>;
        })}
      </>
    );
  };

  const cardBg = isLight
    ? 'bg-white border-slate-200/85 shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
    : 'bg-[#121826] border-white/8 shadow-lg';

  const activeBranchMeta =
    branchFilter !== 'ALL'
      ? TUS_BRANCHES.find((b) => b.id === branchFilter)
      : null;
  const activeFilterBadgeCount =
    (basketFilter !== 'unsolved' && basketFilter !== 'all' ? 1 : 0) +
    (yearFilter !== 'ALL' ? 1 : 0) +
    (searchQuery.trim() ? 1 : 0) +
    (smartFocusMode ? 1 : 0);
  const progressPct =
    filteredQuestions.length > 0
      ? Math.min(100, Math.round(((safeIndex + 1) / filteredQuestions.length) * 100))
      : 0;

  return (
    <div className="space-y-2 sm:space-y-3">
      {/* Ultra-Clean Single-Row Top Bar (← Ders | Progress | Bookmark | Filter) */}
      <div className={`rounded-2xl border px-2 py-1.5 sm:px-2.5 sm:py-2 flex items-center gap-1.5 sm:gap-2 ${cardBg}`}>
        {/* Left: Back to Subject Topic Picker */}
        {onBackToSubjects && (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onBackToSubjects();
            }}
            aria-label="Konulara Dön"
            className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 transition ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200/70 text-slate-700'
                : 'bg-white/8 hover:bg-white/12 text-slate-200'
            }`}
          >
            <ChevronLeft className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
          </button>
        )}

        {/* Active Topic Switcher Pill (Replaces Redundant 11-Subject Picker) */}
        {activeBranchTopics.length > 0 ? (
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setShowTopicPicker((v) => !v);
              setShowFilters(false);
            }}
            className={`h-9 sm:h-10 inline-flex items-center gap-1 px-2 sm:px-3 rounded-xl text-[11.5px] sm:text-[13px] font-extrabold transition shrink-0 max-w-[110px] sm:max-w-[195px] ${
              showTopicPicker
                ? 'bg-blue-600 text-white'
                : isLight
                ? 'bg-slate-100 hover:bg-slate-200/70 text-slate-900'
                : 'bg-white/8 hover:bg-white/12 text-slate-100'
            }`}
          >
            <span className="truncate">
              {topicFilter !== 'ALL'
                ? topicFilter
                : activeBranchMeta
                ? `${activeBranchMeta.shortName} • Tümü`
                : 'Tüm Konular'}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 shrink-0 transition-transform ${
                showTopicPicker ? 'rotate-180' : ''
              }`}
            />
          </button>
        ) : (
          <div
            className={`h-9 sm:h-10 inline-flex items-center px-2.5 sm:px-3 rounded-xl text-[12px] sm:text-[13px] font-extrabold shrink-0 ${
              isLight
                ? 'bg-slate-100 text-slate-800'
                : 'bg-white/8 text-slate-100'
            }`}
          >
            <span className="truncate">
              {activeBranchMeta
                ? activeBranchMeta.shortName
                : isDedicatedTwinTab
                ? 'Tüm İkizler'
                : 'Tüm Dersler'}
            </span>
          </div>
        )}

        {/* Center: Clean Progress Counter + Live Doğru / Yanlış Counts */}
        <div className="flex-1 min-w-0 flex flex-col justify-center gap-1 pl-1 pr-0.5 overflow-hidden">
          <div className="flex items-center justify-end gap-1 text-[10px] sm:text-[11px] font-extrabold tabular-nums whitespace-nowrap">
            {activeScoreStats.solved > 0 && (
              <span className="inline-flex items-center gap-0.5 shrink-0">
                <span className="text-emerald-500">✓{activeScoreStats.correct}</span>
                <span className="text-rose-500">✗{activeScoreStats.wrong}</span>
              </span>
            )}
            <span className={`truncate ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
              {filteredQuestions.length > 0
                ? `${(safeIndex + 1).toLocaleString('tr-TR')}/${filteredQuestions.length.toLocaleString('tr-TR')}`
                : '0/0'}
            </span>
          </div>
          <div
            className={`h-1.5 w-full rounded-full overflow-hidden ${
              isLight ? 'bg-slate-100' : 'bg-white/10'
            }`}
          >
            <div
              className="h-full rounded-full bg-blue-600 transition-all duration-300"
              style={{ width: `${Math.max(4, progressPct)}%` }}
            />
          </div>
        </div>

        {/* Right: Bookmark + Filter */}
        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {currentQuestion && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setSessionKeptIds((prev) =>
                  prev.includes(currentQuestion.id) ? prev : [...prev, currentQuestion.id]
                );
                onToggleBookmarkVaka(currentQuestion.id);
              }}
              aria-label="Kaydet"
              className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center transition ${
                isBookmarked
                  ? isLight
                    ? 'bg-amber-100 text-amber-700'
                    : 'bg-amber-500/20 text-amber-300'
                  : isLight
                  ? 'bg-slate-100 hover:bg-slate-200/70 text-slate-600'
                  : 'bg-white/8 hover:bg-white/12 text-slate-300'
              }`}
            >
              <Bookmark className={`w-4 h-4 sm:w-4.5 sm:h-4.5 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              setShowFilters((v) => !v);
              setShowTopicPicker(false);
            }}
            aria-label="Filtre ve Arama"
            className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center transition ${
              showFilters || activeFilterBadgeCount > 0
                ? 'bg-blue-600 text-white'
                : isLight
                ? 'bg-slate-100 hover:bg-slate-200/70 text-slate-600'
                : 'bg-white/8 hover:bg-white/12 text-slate-300'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            {activeFilterBadgeCount > 0 && !showFilters && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-400" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible 1-Tap Topic Switcher Drawer for Active Subject */}
      {showTopicPicker && activeBranchTopics.length > 0 && (
        <div className={`rounded-2xl border p-2.5 space-y-1.5 max-h-[280px] overflow-y-auto ${cardBg}`}>
          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setTopicFilter('ALL');
              setShowTopicPicker(false);
            }}
            className={`w-full rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-left text-xs font-extrabold transition ${
              topicFilter === 'ALL'
                ? 'bg-blue-600 border-blue-600 text-white'
                : isLight
                ? 'bg-slate-50 border-slate-200/80 text-slate-800 hover:border-blue-300'
                : 'bg-white/[0.03] border-white/8 text-slate-200 hover:border-blue-400/40'
            }`}
          >
            <span>Tüm {activeBranchMeta?.shortName} Konuları (Karışık)</span>
            <span className="text-[11px] tabular-nums opacity-80">
              {activeBranchTopics.reduce((acc, t) => acc + t.count, 0).toLocaleString('tr-TR')}
            </span>
          </button>

          {activeBranchTopics.map((item) => {
            const active = topicFilter === item.topic;
            return (
              <button
                key={item.topic}
                type="button"
                onClick={() => {
                  triggerHaptic('selection');
                  setTopicFilter(item.topic);
                  setShowTopicPicker(false);
                }}
                className={`w-full rounded-xl border px-3 py-2 flex items-center justify-between gap-2 text-left text-xs font-bold transition ${
                  active
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : isLight
                    ? 'bg-slate-50/70 border-slate-200/80 text-slate-800 hover:border-blue-300'
                    : 'bg-white/[0.03] border-white/8 text-slate-200 hover:border-blue-400/40'
                }`}
              >
                <span className="truncate">{item.topic}</span>
                <span className="text-[11px] tabular-nums shrink-0 opacity-80">
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Collapsible Filter / Difficulty / Year / Search Drawer (Hidden by Default for Maximum Calm!) */}
      {showFilters && (
        <div className={`rounded-2xl border p-3 space-y-2.5 ${cardBg}`}>
          {/* Kolay / Orta / Zor Difficulty Filter */}
          <div className="grid grid-cols-4 gap-1.5">
            {(
              [
                { id: 'ALL' as const, label: 'Tüm Zorluk' },
                { id: 'Kolay' as const, label: 'Kolay' },
                { id: 'Orta' as const, label: 'Orta' },
                { id: 'Zor' as const, label: 'Zor' },
              ]
            ).map((d) => {
              const active = difficultyFilter === d.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('selection');
                    setDifficultyFilter(d.id);
                  }}
                  className={`h-9 rounded-xl text-xs font-extrabold border transition ${
                    active
                      ? d.id === 'Kolay'
                        ? 'bg-emerald-600 border-emerald-600 text-white'
                        : d.id === 'Zor'
                        ? 'bg-rose-600 border-rose-600 text-white'
                        : 'bg-[#2563EB] border-[#2563EB] text-white'
                      : isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-600'
                      : 'bg-white/[0.04] border-white/10 text-slate-300'
                  }`}
                >
                  {d.label}
                </button>
              );
            })}
          </div>

          {/* Queue Baskets */}
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'unsolved' as const, label: `Yeni (${basketCounts.unsolved})` },
              { id: 'wrong' as const, label: `Yanlışlar (${basketCounts.wrong})` },
              { id: 'bookmarked' as const, label: `Kayıtlı (${basketCounts.bookmarked})` },
              { id: 'all' as const, label: `Tümü (${basketCounts.all})` },
              { id: 'correct' as const, label: `Doğrular (${basketCounts.correct})` },
            ].map((q) => {
              const active = basketFilter === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setBasketFilter(q.id);
                  }}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold border transition ${
                    active
                      ? 'bg-blue-600 border-blue-600 text-white'
                      : isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-600'
                      : 'bg-white/[0.04] border-white/10 text-slate-300'
                  }`}
                >
                  {q.label}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                handleShuffleJump();
                setShowFilters(false);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-700'
                  : 'bg-white/[0.04] border-white/10 text-slate-300'
              }`}
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Rastgele</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setSmartFocusMode((m) => !m);
              }}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-extrabold border transition ${
                smartFocusMode
                  ? 'bg-emerald-600 border-emerald-600 text-white'
                  : isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-600'
                  : 'bg-white/[0.04] border-white/10 text-slate-300'
              }`}
            >
              <Brain className="w-3.5 h-3.5" />
              <span>Zayıf Öncelik</span>
            </button>
          </div>

          {/* 2019-2025 Year Pills when in Çıkmış İkiz mode */}
          {isDedicatedTwinTab && (
            <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5">
              {(['ALL', '2025', '2024', '2023', '2022', '2021', '2020', '2019'] as const).map(
                (yr) => {
                  const active = yearFilter === yr;
                  return (
                    <button
                      key={yr}
                      type="button"
                      onClick={() => {
                        triggerHaptic('light');
                        setYearFilter(yr);
                        onPrefChange?.({ year: yr });
                      }}
                      className={`px-2.5 py-1 rounded-xl text-[11px] font-extrabold whitespace-nowrap border transition shrink-0 ${
                        active
                          ? 'bg-amber-500 border-amber-500 text-slate-950'
                          : isLight
                          ? 'bg-slate-50 border-slate-200 text-slate-600'
                          : 'bg-white/[0.04] border-white/10 text-slate-300'
                      }`}
                    >
                      {yr === 'ALL' ? 'Tüm Yıllar' : yr}
                    </button>
                  );
                }
              )}
            </div>
          )}

          {/* Live Search Input */}
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Hastalık, ilaç veya bulgu ara..."
              className={`w-full rounded-xl pl-8 pr-20 py-2 text-xs border outline-none transition ${
                isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-blue-500'
                  : 'bg-white/[0.04] border-white/10 text-slate-100 placeholder:text-slate-500 focus:border-blue-400'
              }`}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-600"
                aria-label="Aramayı Temizle"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Main Question Card */}
      {!currentQuestion ? (
        <div className={`rounded-2xl border p-6 text-center space-y-2.5 ${cardBg}`}>
          <Stethoscope className="w-7 h-7 text-emerald-500 mx-auto" />
          <p className="text-xs font-bold">
            {basketFilter === 'unsolved'
              ? 'Bu filtredeki tüm yeni soruları çözdün!'
              : 'Bu filtrede soru bulunamadı.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {basketFilter === 'unsolved' && (
              <button
                type="button"
                onClick={() => setBasketFilter('all')}
                className="px-3 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-bold"
              >
                Tüm Soruları Gör
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setTopicFilter('ALL');
                setDifficultyFilter('ALL');
                setYearFilter('ALL');
                setBasketFilter('all');
                setSearchQuery('');
                setSmartFocusMode(false);
                onPrefChange?.({ year: 'ALL' });
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
            >
              Filtreleri Sıfırla
            </button>
          </div>
        </div>
      ) : (
        <div className={`rounded-2xl sm:rounded-3xl border p-3 sm:p-5 space-y-2.5 sm:space-y-4 ${cardBg}`}>
          {/* Clean 1-Line Context Header + Subtle Difficulty Tag */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold shrink-0 ${
                  currentQuestion.difficultyLevel === 'Kolay'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                    : currentQuestion.difficultyLevel === 'Zor'
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                    : 'bg-blue-500/15 text-[#2563EB] dark:text-blue-300'
                }`}
              >
                {currentQuestion.difficultyLevel}
              </span>
              <span
                className={`text-[11.5px] sm:text-xs font-bold truncate ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {isOsymTwinQuestion(currentQuestion) && currentQuestion.osymYearTag
                  ? `${currentQuestion.osymYearTag.replace(' Konsept İkizi', ' İkizi')} • `
                  : ''}
                {currentQuestion.subTopic.replace(/^ÖSYM İkizi\s*•\s*/i, '')}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {!isPro && (
                <span className="px-2 py-0.5 rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-300 text-[11px] font-extrabold tabular-nums">
                  {Math.max(0, DAILY_FREE_VAKA_LIMIT - todayFreeUsed)}/{DAILY_FREE_VAKA_LIMIT} hak
                </span>
              )}
              {currentQuestion.clinicalClues.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setShowClues((prev) => !prev);
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg text-[11.5px] sm:text-xs font-extrabold shrink-0 transition ${
                    showClues
                      ? 'bg-amber-500/20 text-amber-600 dark:text-amber-300'
                      : isLight
                      ? 'text-blue-600 hover:bg-blue-50'
                      : 'text-blue-400 hover:bg-white/6'
                  }`}
                >
                  <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                  <span>{showClues ? 'Gizle' : 'İpucu'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Inline AMBOSS-Style Clinical Clue Strip (Only when tapped) */}
          {showClues && currentQuestion.clinicalClues.length > 0 && (
            <div
              className={`rounded-xl sm:rounded-2xl border px-2.5 py-2 flex flex-wrap items-center gap-1.5 ${
                isLight
                  ? 'bg-amber-50/80 border-amber-200/80'
                  : 'bg-amber-500/10 border-amber-400/25'
              }`}
            >
              {currentQuestion.clinicalClues.map((c, idx) => (
                <span
                  key={idx}
                  className={`px-2 py-0.5 rounded-lg text-[11.5px] sm:text-xs font-bold ${
                    isLight
                      ? 'bg-white text-amber-900 border border-amber-200'
                      : 'bg-amber-500/20 text-amber-200'
                  }`}
                >
                  {c}
                </span>
              ))}
            </div>
          )}

          {/* Pure Readable Clinical Case Stem (Redundant [2025 TUS Konsept İkizi] Prefix Stripped) */}
          <div
            className={`text-[13.5px] sm:text-[15.5px] leading-[1.5] sm:leading-[1.6] font-medium ${
              isLight ? 'text-slate-900' : 'text-slate-100'
            }`}
          >
            {renderHighlightedText(
              currentQuestion.stem.replace(/^\[\d{4}\s+TUS[^\]]*\]\s*/i, ''),
              currentQuestion.clinicalClues
            )}
          </div>

          {/* 5 Responsive, Comfortable Tap Options */}
          <div className="space-y-1.5 sm:space-y-2">
            {currentQuestion.options.map((opt) => {
              const isEliminated = currentEliminated.includes(opt.letter);
              const isSelected = currentAnswer?.selected === opt.letter;
              const isCorrectOption =
                opt.letter === currentQuestion.correctOption;
              const hasAnswered = Boolean(currentAnswer);

              let containerStyle = isLight
                ? 'bg-slate-50/80 hover:bg-slate-100 border-slate-200/90 text-slate-900'
                : 'bg-white/[0.03] hover:bg-white/[0.06] border-white/10 text-slate-100';
              let badgeStyle = isLight
                ? 'bg-white text-slate-700 border-slate-200'
                : 'bg-[#1D263B] text-slate-200 border-white/12';

              if (hasAnswered) {
                if (isCorrectOption) {
                  containerStyle = isLight
                    ? 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-1 ring-emerald-500/25'
                    : 'bg-emerald-500/15 border-emerald-400/70 text-emerald-100';
                  badgeStyle = 'bg-emerald-600 text-white border-emerald-600';
                } else if (isSelected && !isCorrectOption) {
                  containerStyle = isLight
                    ? 'bg-rose-50 border-rose-400 text-rose-950'
                    : 'bg-rose-500/15 border-rose-500/70 text-rose-100';
                  badgeStyle = 'bg-rose-500 text-white border-rose-500';
                } else {
                  containerStyle = isLight
                    ? 'bg-slate-50/50 border-slate-200/50 text-slate-400 opacity-70'
                    : 'bg-white/[0.02] border-white/5 text-slate-500 opacity-65';
                }
              } else if (isEliminated) {
                containerStyle = isLight
                  ? 'bg-slate-100/50 border-slate-200 text-slate-400 opacity-50'
                  : 'bg-white/[0.02] border-white/5 text-slate-500 opacity-45';
              }

              return (
                <div
                  key={opt.letter}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleSelectOption(opt.letter)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleSelectOption(opt.letter);
                    }
                  }}
                  className={`w-full min-h-[42px] sm:min-h-[50px] rounded-xl sm:rounded-2xl border px-2.5 py-2 sm:px-3.5 sm:py-2.5 flex items-center justify-between gap-2 sm:gap-3 transition active:scale-[0.99] cursor-pointer select-none ${containerStyle}`}
                >
                  <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                    <span
                      className={`w-6 h-6 sm:w-7 sm:h-7 rounded-lg sm:rounded-xl border text-[11px] sm:text-xs font-extrabold flex items-center justify-center shrink-0 transition ${badgeStyle}`}
                    >
                      {opt.letter}
                    </span>

                    <div
                      className={`text-[13px] sm:text-[14px] font-semibold leading-snug break-words ${
                        isEliminated && !hasAnswered ? 'line-through' : ''
                      }`}
                    >
                      {renderHighlightedText(opt.text, [])}
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {hasAnswered && isCorrectOption && (
                      <CheckCircle2 className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-emerald-500" />
                    )}
                    {hasAnswered && isSelected && !isCorrectOption && (
                      <XCircle className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-rose-500" />
                    )}
                    {!hasAnswered && (
                      <button
                        type="button"
                        onClick={(e) => handleToggleEliminate(e, opt.letter)}
                        title="Şıkkı Ele"
                        aria-label={`${opt.letter} şıkkını ele`}
                        className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-slate-600 transition"
                      >
                        <EyeOff className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Comfortable Prev / Next Controls (Cleanly Advances 1/N -> 2/N -> 3/N!) */}
          <div className="grid grid-cols-2 gap-2 sm:gap-2.5 pt-0.5">
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={() => {
                triggerHaptic('light');
                setCurrentIndex(Math.max(0, safeIndex - 1));
                setShowClues(false);
                setShowDiffDetails(false);
                document.getElementById('app-scroll-container')?.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`h-10 sm:h-12 rounded-xl sm:rounded-2xl border text-[13px] sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 transition active:scale-[0.98] disabled:opacity-35 ${
                isLight
                  ? 'bg-slate-100 hover:bg-slate-200/80 border-slate-200 text-slate-700'
                  : 'bg-white/[0.06] hover:bg-white/10 border-white/10 text-slate-200'
              }`}
            >
              <ChevronLeft className="w-4 h-4 shrink-0" />
              <span>Önceki</span>
            </button>

            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                if (!isPro && todayFreeUsed >= DAILY_FREE_VAKA_LIMIT) {
                  triggerHaptic('warning');
                  onOpenPaywall(
                    `${DAILY_FREE_VAKA_LIMIT} ücretsiz başlangıç soru hakkın doldu. İlk kullanıcılara özel lansman fiyatıyla sınırsız devam et.`
                  );
                  return;
                }
                setCurrentIndex(
                  Math.min(filteredQuestions.length - 1, safeIndex + 1)
                );
                setShowClues(false);
                setShowDiffDetails(false);
                document.getElementById('app-scroll-container')?.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              disabled={safeIndex >= filteredQuestions.length - 1}
              className="h-10 sm:h-12 rounded-xl sm:rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-[13px] sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm shadow-blue-600/20 transition active:scale-[0.98] disabled:opacity-40"
            >
              <span>Sonraki</span>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>
          </div>

          {/* High-Contrast Educational Solution Box (Zero Truncation & Zero Contrast Bug) */}
          {currentAnswer && (
            <div
              className={`rounded-xl border p-3.5 space-y-2.5 ${
                isLight
                  ? 'bg-emerald-50/70 border-emerald-200 text-slate-800'
                  : 'bg-[#07131A] border-emerald-500/30 text-slate-100'
              }`}
            >
              {/* Status Header */}
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-xs font-extrabold ${
                    currentAnswer.isCorrect
                      ? isLight
                        ? 'text-emerald-700'
                        : 'text-emerald-400'
                      : isLight
                      ? 'text-rose-600'
                      : 'text-rose-400'
                  }`}
                >
                  {currentAnswer.isCorrect
                    ? `✓ Doğru Cevap (${currentQuestion.correctOption})`
                    : `✗ Seçiminiz: ${currentAnswer.selected} • Doğru Cevap: ${currentQuestion.correctOption}`}
                </span>
              </div>

              {/* Full, Non-Truncated First Choice vs Gold Standard Box */}
              <div
                className={`rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold border leading-snug ${
                  isLight
                    ? 'bg-white border-teal-200 text-teal-800'
                    : 'bg-teal-950/40 border-teal-500/30 text-teal-200'
                }`}
              >
                {renderHighlightedText(currentQuestion.firstLineVsGoldStandard)}
              </div>

              {/* High-Yield Pearl */}
              <div className="text-xs leading-relaxed">
                <strong
                  className={`font-extrabold ${
                    isLight ? 'text-amber-700' : 'text-amber-400'
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
                  Klinik Altın Kural:{' '}
                </strong>
                <span>{renderHighlightedText(currentQuestion.highYieldPearl)}</span>
              </div>

              {/* Mechanism */}
              <div
                className={`text-xs leading-relaxed ${
                  isLight ? 'text-slate-700' : 'text-slate-300'
                }`}
              >
                <strong
                  className={`font-extrabold ${
                    isLight ? 'text-emerald-700' : 'text-emerald-400'
                  }`}
                >
                  Çözüm:{' '}
                </strong>
                {renderHighlightedText(currentQuestion.stepByStepMechanism)}
              </div>

              {/* Collapsible 5-Option Differential */}
              <button
                type="button"
                onClick={() => setShowDiffDetails((prev) => !prev)}
                className={`inline-flex items-center gap-1 text-[11px] font-extrabold hover:underline pt-0.5 ${
                  isLight ? 'text-emerald-700' : 'text-emerald-400'
                }`}
              >
                <span>Diğer Şıkların Ayırıcı Tanısı</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    showDiffDetails ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {showDiffDetails && (
                <div className="space-y-1.5 pt-1">
                  {currentQuestion.options.map((opt) => {
                    const isCorrectOpt =
                      opt.letter === currentQuestion.correctOption;
                    return (
                      <div
                        key={opt.letter}
                        className={`text-[11.5px] leading-snug rounded-lg px-2.5 py-2 border ${
                          isCorrectOpt
                            ? isLight
                              ? 'bg-emerald-100/90 border-emerald-400 text-emerald-950 font-semibold'
                              : 'bg-emerald-950/75 border-emerald-500/50 text-emerald-100 font-semibold'
                            : isLight
                            ? 'bg-white border-slate-200/90 text-slate-700'
                            : 'bg-[#0B1B24] border-white/10 text-slate-300'
                        }`}
                      >
                        <strong>{opt.letter})</strong>{' '}
                        {renderHighlightedText(opt.differentialNote)}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const VakaTestScreen = React.memo(VakaTestScreenInner);

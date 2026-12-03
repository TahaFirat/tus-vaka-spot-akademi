import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Brain,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Crown,
  Lock,
  Search,
  Shuffle,
  SlidersHorizontal,
  Sparkles,
  X,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  DifficultyLevel,
  getSpotTopic,
  matchesSpotSearch,
  STATIC_BRANCH_TOPICS,
  TUS_BRANCHES,
  TUS_SPOT_CARDS,
  TusBranchId,
} from '../data/tusMedicalRepository';
import {
  DAILY_FREE_SPOT_LIMIT,
  triggerHaptic,
} from '../services/nativeBridge';
import { SpotAnswerRecord } from '../services/studyStorage';

interface DogruYanlisScreenProps {
  isPro: boolean;
  isLight: boolean;
  todayFreeUsed: number;
  spotAnswers: Record<string, SpotAnswerRecord>;
  bookmarkedSpotIds: string[];
  onRecordSpotAnswer: (
    spotId: string,
    selectedTrue: boolean,
    isCorrect: boolean,
    branchId: TusBranchId
  ) => void;
  onToggleBookmarkSpot: (spotId: string) => void;
  onOpenPaywall: (reason?: string) => void;
  initialBasket?: 'all' | 'osym_twin' | 'unsolved' | 'wrong' | 'correct' | 'bookmarked';
  initialBranch?: 'ALL' | TusBranchId;
  initialTopic?: string;
  onBranchChange?: (branchId: 'ALL' | TusBranchId) => void;
  onBackToSubjects?: () => void;
}

const DogruYanlisScreenInner: React.FC<DogruYanlisScreenProps> = ({
  isPro,
  isLight,
  todayFreeUsed,
  spotAnswers,
  bookmarkedSpotIds,
  onRecordSpotAnswer,
  onToggleBookmarkSpot,
  onOpenPaywall,
  initialBasket = 'unsolved',
  initialBranch = 'ALL',
  initialTopic = 'ALL',
  onBackToSubjects,
}) => {
  const [branchFilter, setBranchFilter] = useState<'ALL' | TusBranchId>(initialBranch);
  const [topicFilter, setTopicFilter] = useState<string>(initialTopic);
  const [difficultyFilter, setDifficultyFilter] = useState<'ALL' | DifficultyLevel>('ALL');

  const scopedPool = useMemo(() => {
    return TUS_SPOT_CARDS.filter((s) => {
      if (branchFilter !== 'ALL' && s.branchId !== branchFilter) return false;
      if (topicFilter !== 'ALL' && getSpotTopic(s) !== topicFilter) return false;
      return true;
    });
  }, [branchFilter, topicFilter]);

  const resolvedDefaultBasket = useMemo(() => {
    if (initialBasket !== 'all' && initialBasket !== 'unsolved') return initialBasket;
    return scopedPool.some((s) => !spotAnswers[s.id]) ? 'unsolved' : 'all';
  }, [initialBasket, scopedPool]);
  const [basketFilter, setBasketFilter] = useState<
    'all' | 'osym_twin' | 'unsolved' | 'wrong' | 'correct' | 'bookmarked'
  >(resolvedDefaultBasket);
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilters, setShowFilters] = useState(false);
  const [showTopicPicker, setShowTopicPicker] = useState(false);
  const [smartFocusMode, setSmartFocusMode] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  // Session-stable list: answered spots stay in place so counter advances 1/60 -> 2/60 -> 3/60 and "Önceki" works!
  const [sessionKeptIds, setSessionKeptIds] = useState<string[]>([]);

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
      const targetPool = TUS_SPOT_CARDS.filter((s) => {
        if (initialBranch !== 'ALL' && s.branchId !== initialBranch) return false;
        if (initialTopic !== 'ALL' && getSpotTopic(s) !== initialTopic) return false;
        return true;
      });
      setBasketFilter(targetPool.some((s) => !spotAnswers[s.id]) ? 'unsolved' : 'all');
    }
    setSessionKeptIds([]);
    setCurrentIndex(0);
    setShowTopicPicker(false);
  }, [initialBasket, initialBranch, initialTopic]);

  const activeBranchTopics = useMemo(() => {
    if (branchFilter === 'ALL') return [];
    const list = STATIC_BRANCH_TOPICS[branchFilter] || [];
    return list
      .map((t) => ({ topic: t.topic, count: t.spot }))
      .filter((t) => t.count > 0);
  }, [branchFilter]);

  const activeScoreStats = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    for (const s of scopedPool) {
      const rec = spotAnswers[s.id];
      if (!rec) continue;
      if (rec.isCorrect) correct += 1;
      else wrong += 1;
    }
    return { correct, wrong, solved: correct + wrong };
  }, [scopedPool, spotAnswers]);

  const branchWeaknessScore = useMemo(() => {
    const stats: Record<string, { solved: number; wrong: number }> = {};
    TUS_BRANCHES.forEach((b) => {
      stats[b.id] = { solved: 0, wrong: 0 };
    });
    Object.values(spotAnswers).forEach((ans) => {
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
        scores[b.id] = 100 + (st.wrong / st.solved) * 100;
      }
    });
    return scores;
  }, [spotAnswers]);

  const scopedIdSet = useMemo(
    () => new Set(scopedPool.map((s) => s.id)),
    [scopedPool]
  );

  const sessionKeptSet = useMemo(
    () => new Set(sessionKeptIds),
    [sessionKeptIds]
  );

  const filteredSpots = useMemo(() => {
    const qLower = searchQuery.trim().toLowerCase();
    const matched = scopedPool.filter((s) => {
      if (difficultyFilter !== 'ALL' && s.difficultyLevel !== difficultyFilter) return false;

      if (!sessionKeptSet.has(s.id)) {
        if (basketFilter === 'osym_twin' && !s.isOsymTwin) {
          return false;
        }
        const rec = spotAnswers[s.id];
        if (basketFilter === 'unsolved' && rec) return false;
        if (basketFilter === 'wrong' && (!rec || rec.isCorrect)) return false;
        if (basketFilter === 'correct' && (!rec || !rec.isCorrect)) return false;
        if (
          basketFilter === 'bookmarked' &&
          !bookmarkedSpotIds.includes(s.id)
        ) {
          return false;
        }
      }

      if (qLower && !matchesSpotSearch(s, qLower)) {
        return false;
      }
      return true;
    });

    if (!smartFocusMode) return matched;

    return [...matched].sort((a, b) => {
      const recA = spotAnswers[a.id];
      const recB = spotAnswers[b.id];
      const statusA = !recA ? 2 : !recA.isCorrect ? 3 : 0;
      const statusB = !recB ? 2 : !recB.isCorrect ? 3 : 0;
      if (statusB !== statusA) return statusB - statusA;
      return (branchWeaknessScore[b.branchId] || 50) - (branchWeaknessScore[a.branchId] || 50);
    });
  }, [
    scopedPool,
    difficultyFilter,
    basketFilter,
    searchQuery,
    spotAnswers,
    bookmarkedSpotIds,
    smartFocusMode,
    branchWeaknessScore,
    sessionKeptSet,
  ]);

  useEffect(() => {
    setCurrentIndex(0);
    setSessionKeptIds([]);
  }, [branchFilter, topicFilter, difficultyFilter, basketFilter, searchQuery, isPro, smartFocusMode]);

  const safeIndex =
    filteredSpots.length > 0
      ? Math.min(currentIndex, filteredSpots.length - 1)
      : 0;
  const currentSpot = filteredSpots[safeIndex] || null;
  const currentAnswer = currentSpot ? spotAnswers[currentSpot.id] : undefined;
  const isBookmarked = currentSpot
    ? bookmarkedSpotIds.includes(currentSpot.id)
    : false;

  const basketCounts = useMemo(() => {
    let unsolved = 0;
    let wrong = 0;
    let correct = 0;
    let osymTwin = 0;

    scopedPool.forEach((s) => {
      if (s.isOsymTwin) osymTwin++;
      const rec = spotAnswers[s.id];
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
      bookmarked: bookmarkedSpotIds.filter((id) => scopedIdSet.has(id)).length,
    };
  }, [scopedPool, scopedIdSet, spotAnswers, bookmarkedSpotIds]);

  const handleAnswerSpot = useCallback(
    async (selectedTrue: boolean) => {
      if (!currentSpot) return;

      // Lock answered spots so accidental clicks never overwrite real stats (except 1 retry in 'wrong' basket)
      const isRetryAllowed =
        basketFilter === 'wrong' &&
        currentAnswer &&
        !currentAnswer.isCorrect &&
        !sessionKeptSet.has(currentSpot.id);
      if (currentAnswer && !isRetryAllowed) return;

      if (!isPro && todayFreeUsed >= DAILY_FREE_SPOT_LIMIT && !currentAnswer) {
        await triggerHaptic('warning');
        onOpenPaywall(
          `${DAILY_FREE_SPOT_LIMIT} ücretsiz başlangıç soru hakkın doldu. İlk kullanıcılara özel lansman fiyatıyla sınırsız devam et.`
        );
        return;
      }

      const isCorrect = selectedTrue === currentSpot.isTrue;
      await triggerHaptic(isCorrect ? 'success' : 'error');
      setSessionKeptIds((prev) =>
        prev.includes(currentSpot.id) ? prev : [...prev, currentSpot.id]
      );
      onRecordSpotAnswer(
        currentSpot.id,
        selectedTrue,
        isCorrect,
        currentSpot.branchId
      );
    },
    [currentSpot, isPro, todayFreeUsed, currentAnswer, basketFilter, sessionKeptSet, onOpenPaywall, onRecordSpotAnswer]
  );

  const handleShuffleJump = () => {
    if (filteredSpots.length <= 1) return;
    triggerHaptic('light');
    let nextIdx = Math.floor(Math.random() * filteredSpots.length);
    if (nextIdx === safeIndex) {
      nextIdx = (safeIndex + 1) % filteredSpots.length;
    }
    setCurrentIndex(nextIdx);
  };

  // Highlights both live searchQuery and post-answer criticalHighlight
  const renderHighlightedStatement = (
    text: string,
    highlightPhrase?: string,
    hasAnswered?: boolean,
    isStatementTrue?: boolean
  ) => {
    const cleanSearch = searchQuery.trim();
    const activeCritical =
      hasAnswered && highlightPhrase ? highlightPhrase : '';

    if (!cleanSearch && !activeCritical) {
      return <span>{text}</span>;
    }

    type Segment = { text: string; type: 'none' | 'search' | 'critical' };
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

    if (activeCritical) {
      const cLower = activeCritical.toLocaleLowerCase('tr-TR');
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
            text: seg.text.slice(idx, idx + activeCritical.length),
            type: 'critical',
          });
          if (idx + activeCritical.length < seg.text.length) {
            nextSegments.push({
              text: seg.text.slice(idx + activeCritical.length),
              type: 'none',
            });
          }
        }
      });
      segments = nextSegments;
    }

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
          if (seg.type === 'critical') {
            return (
              <mark
                key={i}
                className={`rounded px-1 py-0.5 font-bold border ${
                  isStatementTrue
                    ? isLight
                      ? 'bg-emerald-100 text-emerald-900 border-emerald-400'
                      : 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                    : isLight
                    ? 'bg-rose-100 text-rose-900 border-rose-400 line-through'
                    : 'bg-rose-500/20 text-rose-200 border-rose-400/50 line-through'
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
    (searchQuery.trim() ? 1 : 0) +
    (smartFocusMode ? 1 : 0);
  const progressPct =
    filteredSpots.length > 0
      ? Math.min(100, Math.round(((safeIndex + 1) / filteredSpots.length) * 100))
      : 0;

  return (
    <div className="space-y-3">
      {/* Ultra-Clean Single-Row Top Bar */}
      <div className={`rounded-2xl border px-2 py-1.5 sm:px-2.5 sm:py-2 flex items-center gap-1.5 sm:gap-2 ${cardBg}`}>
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
              {activeBranchMeta ? activeBranchMeta.shortName : 'Tüm Dersler'}
            </span>
          </div>
        )}

        <div className="flex-1 min-w-0 flex flex-col justify-center gap-1 pl-1 pr-0.5 overflow-hidden">
          <div className="flex items-center justify-end gap-1 text-[10px] sm:text-[11px] font-extrabold tabular-nums whitespace-nowrap">
            {activeScoreStats.solved > 0 && (
              <span className="inline-flex items-center gap-0.5 shrink-0">
                <span className="text-emerald-500">✓{activeScoreStats.correct}</span>
                <span className="text-rose-500">✗{activeScoreStats.wrong}</span>
              </span>
            )}
            <span className={`truncate ${isLight ? 'text-slate-600' : 'text-slate-300'}`}>
              {filteredSpots.length > 0
                ? `${(safeIndex + 1).toLocaleString('tr-TR')}/${filteredSpots.length.toLocaleString('tr-TR')}`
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

        <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
          {currentSpot && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                setSessionKeptIds((prev) =>
                  prev.includes(currentSpot.id) ? prev : [...prev, currentSpot.id]
                );
                onToggleBookmarkSpot(currentSpot.id);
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

      {/* Collapsible Filter & Search Drawer */}
      {showFilters && (
        <div className={`rounded-2xl border p-3 space-y-2.5 ${cardBg}`}>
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

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: 'unsolved' as const, label: `Yeni (${basketCounts.unsolved})` },
              { id: 'wrong' as const, label: `Yanlışlar (${basketCounts.wrong})` },
              { id: 'bookmarked' as const, label: `Kayıtlı (${basketCounts.bookmarked})` },
              { id: 'all' as const, label: `Tümü (${basketCounts.all})` },
              { id: 'osym_twin' as const, label: `İkiz (${basketCounts.osymTwin})` },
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

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Spot önermesi, sendrom veya ilaç ara..."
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

      {/* Main Spot Card */}
      {!currentSpot ? (
        <div className={`rounded-2xl border p-6 text-center space-y-2.5 ${cardBg}`}>
          <Zap className="w-7 h-7 text-emerald-500 mx-auto" />
          <p className="text-xs font-bold">
            {basketFilter === 'unsolved'
              ? 'Bu filtredeki tüm yeni spotları çözdün!'
              : 'Bu filtrede spot bulunamadı.'}
          </p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            {basketFilter === 'unsolved' && (
              <button
                type="button"
                onClick={() => setBasketFilter('all')}
                className="px-3 py-1.5 rounded-xl bg-teal-600 text-white text-xs font-bold"
              >
                Tüm Spotları Gör
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setTopicFilter('ALL');
                setDifficultyFilter('ALL');
                setBasketFilter('all');
                setSearchQuery('');
                setSmartFocusMode(false);
              }}
              className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-xs font-bold"
            >
              Filtreleri Sıfırla
            </button>
          </div>
        </div>
      ) : (
        <div className={`rounded-2xl sm:rounded-3xl border p-3.5 sm:p-5 space-y-3 sm:space-y-4 ${cardBg}`}>
          {/* Clean 1-Line Context Header + Subtle Difficulty Tag */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <span
                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold shrink-0 ${
                  currentSpot.difficultyLevel === 'Kolay'
                    ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-300'
                    : currentSpot.difficultyLevel === 'Zor'
                    ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                    : 'bg-blue-500/15 text-[#2563EB] dark:text-blue-300'
                }`}
              >
                {currentSpot.difficultyLevel}
              </span>
              <span
                className={`text-xs font-bold truncate ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {currentSpot.subTopic}
              </span>
            </div>
            {!isPro && (
              <span className="px-2 py-0.5 rounded-lg bg-amber-500/12 text-amber-600 dark:text-amber-300 text-[11px] font-extrabold shrink-0 tabular-nums">
                {Math.max(0, DAILY_FREE_SPOT_LIMIT - todayFreeUsed)}/{DAILY_FREE_SPOT_LIMIT} hak
              </span>
            )}
          </div>

          {/* Crisp Readable Statement Box */}
          <div
            className={`rounded-xl sm:rounded-2xl border p-3.5 sm:p-5 text-[15px] sm:text-[17px] font-semibold leading-[1.58] sm:leading-[1.6] break-words ${
              isLight
                ? 'bg-slate-50/80 border-slate-200/80 text-slate-900'
                : 'bg-white/[0.03] border-white/8 text-slate-100'
            }`}
          >
            “
            {renderHighlightedStatement(
              currentSpot.statement,
              currentSpot.criticalHighlight,
              Boolean(currentAnswer),
              currentSpot.isTrue
            )}
            ”
          </div>

          {/* Comfortable DOĞRU / YANLIŞ Buttons */}
          <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => handleAnswerSpot(true)}
              className={`h-12 sm:h-14 rounded-xl sm:rounded-2xl font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 border transition active:scale-[0.98] ${
                currentAnswer
                  ? currentSpot.isTrue
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : currentAnswer.selected === true
                    ? 'bg-rose-600 border-rose-500 text-white'
                    : 'opacity-45 border-slate-500/20'
                  : isLight
                  ? 'bg-emerald-50 hover:bg-emerald-100 border-emerald-300 text-emerald-800'
                  : 'bg-emerald-500/15 hover:bg-emerald-500/25 border-emerald-500/40 text-emerald-200'
              }`}
            >
              <Check className="w-5 h-5" />
              <span>DOĞRU</span>
            </button>

            <button
              type="button"
              onClick={() => handleAnswerSpot(false)}
              className={`h-12 sm:h-14 rounded-xl sm:rounded-2xl font-extrabold text-sm sm:text-base flex items-center justify-center gap-2 border transition active:scale-[0.98] ${
                currentAnswer
                  ? !currentSpot.isTrue
                    ? 'bg-emerald-600 border-emerald-500 text-white'
                    : currentAnswer.selected === false
                    ? 'bg-rose-600 border-rose-500 text-white'
                    : 'opacity-45 border-slate-500/20'
                  : isLight
                  ? 'bg-rose-50 hover:bg-rose-100 border-rose-300 text-rose-800'
                  : 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-500/40 text-rose-200'
              }`}
            >
              <X className="w-5 h-5" />
              <span>YANLIŞ</span>
            </button>
          </div>

          {/* Responsive Prev / Next Controls (Cleanly Advances 1/N -> 2/N -> 3/N!) */}
          <div className="grid grid-cols-2 gap-2.5 pt-0.5">
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={() => {
                triggerHaptic('light');
                setCurrentIndex(Math.max(0, safeIndex - 1));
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
                if (!isPro && todayFreeUsed >= DAILY_FREE_SPOT_LIMIT) {
                  triggerHaptic('warning');
                  onOpenPaywall(
                    `${DAILY_FREE_SPOT_LIMIT} ücretsiz başlangıç soru hakkın doldu. İlk kullanıcılara özel lansman fiyatıyla sınırsız devam et.`
                  );
                  return;
                }
                setCurrentIndex(Math.min(filteredSpots.length - 1, safeIndex + 1));
                document.getElementById('app-scroll-container')?.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              disabled={safeIndex >= filteredSpots.length - 1}
              className="h-10 sm:h-12 rounded-xl sm:rounded-2xl bg-blue-600 hover:bg-blue-500 text-white text-[13px] sm:text-sm font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm shadow-blue-600/20 transition active:scale-[0.98] disabled:opacity-40"
            >
              <span>Sonraki</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Concise High-Contrast Explanation Box */}
          {currentAnswer && (
            <div
              className={`rounded-xl border p-3.5 space-y-2 ${
                isLight
                  ? 'bg-emerald-50/70 border-emerald-200 text-slate-800'
                  : 'bg-[#07131A] border-emerald-500/30 text-slate-100'
              }`}
            >
              <div className="flex items-center gap-1.5 text-xs font-extrabold">
                {currentAnswer.isCorrect ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                ) : (
                  <XCircle className="w-4 h-4 text-rose-500" />
                )}
                <span
                  className={
                    currentAnswer.isCorrect
                      ? isLight
                        ? 'text-emerald-700'
                        : 'text-emerald-400'
                      : isLight
                      ? 'text-rose-600'
                      : 'text-rose-400'
                  }
                >
                  Önerme {currentSpot.isTrue ? 'DOĞRU' : 'YANLIŞ'}
                </span>
              </div>

              <p className="text-xs leading-relaxed">
                <strong
                  className={isLight ? 'text-emerald-700' : 'text-emerald-400'}
                >
                  Doğrusu:{' '}
                </strong>
                {renderHighlightedStatement(currentSpot.correctMedicalFact)}
              </p>

              <div
                className={`rounded-lg px-2.5 py-1.5 text-[11.5px] font-bold border leading-snug ${
                  isLight
                    ? 'bg-white border-teal-200 text-teal-800'
                    : 'bg-teal-950/40 border-teal-500/30 text-teal-200'
                }`}
              >
                {renderHighlightedStatement(currentSpot.comparisonNote)}
              </div>

              <p
                className={`text-xs font-medium ${
                  isLight ? 'text-amber-800' : 'text-amber-300'
                }`}
              >
                <Sparkles className="w-3 h-3 inline mr-1 -mt-0.5 text-amber-500" />
                {renderHighlightedStatement(currentSpot.highYieldPearl)}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const DogruYanlisScreen = React.memo(DogruYanlisScreenInner);

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Crown,
  Flame,
  History,
  Layers,
  Moon,
  Stethoscope,
  Sun,
  Target,
  Timer,
  Trophy,
  X,
} from 'lucide-react';
import {
  OptionLetter,
  TOTAL_INTERACTIVE_TUS_ITEMS,
  TUS_ALL_EXPECTED_PEARLS,
  TUS_CORE_TOPICS,
  TusBranchId,
} from './data/tusMedicalRepository';
import {
  PRO_MONTHLY_PRICE_LABEL,
  PRO_MONTHLY_PRODUCT_ID,
  PRO_PRICE_LABEL,
  PRO_PRODUCT_ID,
  PRO_SIXMONTH_PRICE_LABEL,
  PRO_SIXMONTH_PRODUCT_ID,
  ProTier,
  loadPersistedProTier,
  mergeProTiers,
  normalizeProTier,
  notifyNativeAppReady,
  requestNativeEntitlementCheck,
  savePersistedProTier,
  syncNativeTheme,
  syncNativeWidgetSnapshot,
  triggerHaptic,
} from './services/nativeBridge';
import { getMedCaseQuotaStatus } from './services/medcaseEngine';
import {
  calculateOsymNet,
  computeNextSrsEntry,
  DEFAULT_STUDY_STATE,
  getLocalDateString,
  getTusCountdownParts,
  loadStudyState,
  loadTrialUsage,
  OneTimeTrialUsage,
  saveStudyState,
  saveTrialUsage,
  TusExamAttempt,
  TusStudyState,
  TwinYearFilter,
} from './services/studyStorage';
import { AnaSayfaScreen, StudyModeFilter } from './components/AnaSayfaScreen';
import { VakaTestScreen } from './components/VakaTestScreen';
import { DogruYanlisScreen } from './components/DogruYanlisScreen';
import { DenemeRehberScreen } from './components/DenemeRehberScreen';
import { AnalizScreen } from './components/AnalizScreen';
import { OdakModuScreen, OdakSubTab } from './components/OdakModuScreen';
import { MedCaseScreen, NobetSubTab } from './components/MedCaseScreen';
import { BeklenenSpotlarScreen } from './components/BeklenenSpotlarScreen';
import { PaywallModal } from './components/PaywallModal';
import { OnboardingModal } from './components/OnboardingModal';
import { TusGuideModal } from './components/TusGuideModal';
import { LiquidGlassTabBar } from './components/LiquidGlassTabBar';
import { hasRedeemedGiftCoupon } from './services/couponService';

type MainTabId =
  | 'home'
  | 'odak'
  | 'beklenen'
  | 'vaka'
  | 'cikmis'
  | 'spot'
  | 'deneme'
  | 'analiz';
type QueueBasket =
  | 'all'
  | 'osym_twin'
  | 'unsolved'
  | 'wrong'
  | 'correct'
  | 'bookmarked';

export const App: React.FC = () => {
  const [studyState, setStudyState] = useState<TusStudyState>(() => loadStudyState());
  const [trialUsage, setTrialUsage] = useState<OneTimeTrialUsage>(() =>
    loadTrialUsage(loadStudyState())
  );
  const [activeTab, setActiveTab] = useState<MainTabId>(() =>
    loadStudyState().uiMode === 'odak' ? 'odak' : 'home'
  );
  const [odakSubTab, setOdakSubTab] = useState<OdakSubTab>('kronometre');
  const [nobetSubTab, setNobetSubTab] = useState<NobetSubTab>('bugun');
  const [nobetInPlay, setNobetInPlay] = useState<boolean>(false);
  const [focusedPearlId, setFocusedPearlId] = useState<string | null>(null);
  const [openedFromWidget, setOpenedFromWidget] = useState<boolean>(false);

  const [proTier, setProTier] = useState<ProTier>(() =>
    hasRedeemedGiftCoupon() ? 'lifetime' : 'free'
  );
  const isPro = proTier !== 'free';
  const [selectedBranchForTopics, setSelectedBranchForTopics] =
    useState<TusBranchId | null>(null);
  const [homeStudyMode, setHomeStudyMode] = useState<StudyModeFilter>('vaka');
  const [proPriceLabel, setProPriceLabel] = useState<string>(PRO_PRICE_LABEL);
  const [proMonthlyPriceLabel, setProMonthlyPriceLabel] = useState<string>(
    PRO_MONTHLY_PRICE_LABEL
  );
  const [proSixMonthPriceLabel, setProSixMonthPriceLabel] = useState<string>(
    PRO_SIXMONTH_PRICE_LABEL
  );
  const [availableProductIds, setAvailableProductIds] = useState<string[] | null>(null);
  const [paywallOpen, setPaywallOpen] = useState<boolean>(false);
  const [paywallReason, setPaywallReason] = useState<string | undefined>(undefined);
  const [paywallPreferredPlan, setPaywallPreferredPlan] = useState<
    'sixmonths' | 'monthly' | 'lifetime' | undefined
  >(undefined);
  const [proBannerVisible, setProBannerVisible] = useState<boolean>(false);
  const [replayOnboardingOpen, setReplayOnboardingOpen] = useState<boolean>(false);
  const [guideOpen, setGuideOpen] = useState<boolean>(false);
  const [guideTab, setGuideTab] = useState<'puan' | 'dagilim' | 'sistem'>('puan');

  // Smoothly dissolve the native-style Launch Curtain after React hydrates (zero jarring pop-in!)
  useEffect(() => {
    const curtain = document.getElementById('tus-launch-curtain');
    if (!curtain) return;
    const t1 = window.setTimeout(() => {
      curtain.classList.add('curtain-hidden');
    }, 220);
    const t2 = window.setTimeout(() => {
      curtain.remove();
    }, 620);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  const [vakaBasketJump, setVakaBasketJump] = useState<QueueBasket>('unsolved');
  const [twinBasketJump, setTwinBasketJump] = useState<QueueBasket>('unsolved');
  const [vakaBranchJump, setVakaBranchJump] = useState<'ALL' | TusBranchId>(
    () => studyState.vakaBranchPref
  );
  const [vakaTopicJump, setVakaTopicJump] = useState<string>('ALL');
  const [twinBranchJump, setTwinBranchJump] = useState<'ALL' | TusBranchId>(
    () => studyState.twinBranchPref
  );
  const [twinTopicJump, setTwinTopicJump] = useState<string>('ALL');
  const [spotBasketJump, setSpotBasketJump] = useState<QueueBasket>('unsolved');
  const [spotBranchJump, setSpotBranchJump] = useState<'ALL' | TusBranchId>(
    () => studyState.spotBranchPref
  );
  const [spotTopicJump, setSpotTopicJump] = useState<string>('ALL');

  // Termal optimizasyon: Debounced (350ms) state yazımı + arka plan/kapanış flush
  const latestStateRef = useRef<TusStudyState>(studyState);
  latestStateRef.current = studyState;

  useEffect(() => {
    const t = window.setTimeout(() => {
      saveStudyState(latestStateRef.current);
    }, 350);
    return () => window.clearTimeout(t);
  }, [studyState]);

  useEffect(() => {
    const flushNow = () => {
      saveStudyState(latestStateRef.current);
    };
    const onVisibility = () => {
      if (document.hidden) flushNow();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', flushNow);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', flushNow);
    };
  }, []);

  useEffect(() => {
    syncNativeTheme(studyState.theme === 'light' ? 'light' : 'dark');
  }, [studyState.theme]);

  // 55 konu tur ilerlemesi % hesabı (Saf Odak Widget Halkası için)
  const topicTourPct = useMemo(() => {
    let total = 0;
    for (const t of TUS_CORE_TOPICS) {
      total += studyState.topicTours[t.id] || 0;
    }
    return Math.round((total / (TUS_CORE_TOPICS.length * 3)) * 100);
  }, [studyState.topicTours]);

  // iOS 4'lü Widget Ailesi anlık veri senkronizasyonu (Keychain + reloadAllTimelines)
  const todayKey = getLocalDateString();
  const todayStudyMinutes = Math.round(
    (studyState.studySecondsByDate[todayKey] || 0) / 60
  );
  useEffect(() => {
    const t = window.setTimeout(() => {
      const info = getTusCountdownParts(studyState.targetTusDate);
      const pinnedObj = studyState.pinnedWidgetPearlId
        ? TUS_ALL_EXPECTED_PEARLS.find((p) => p.id === studyState.pinnedWidgetPearlId)
        : null;
      syncNativeWidgetSnapshot({
        targetTusDate: info.effectiveDate,
        examLabel: info.examLabel,
        streakDays: studyState.streakDays,
        todaySolved: studyState.todaySolvedCount,
        dailyTarget: studyState.dailyTarget,
        todayStudyMinutes,
        dailyGoalMinutes: studyState.dailyGoalMinutes,
        topicTourPct,
        pinnedPearlId: studyState.pinnedWidgetPearlId,
        customPinnedPearl: pinnedObj
          ? {
              id: pinnedObj.id,
              branch: pinnedObj.branchShort,
              category: pinnedObj.category,
              title: pinnedObj.shortTitle,
              summary: pinnedObj.widgetSummary,
              comparison: pinnedObj.examComparison,
              trap: pinnedObj.redFlagTrap,
            }
          : null,
      });
    }, 450);
    return () => window.clearTimeout(t);
  }, [
    studyState.targetTusDate,
    studyState.streakDays,
    studyState.todaySolvedCount,
    studyState.dailyTarget,
    todayStudyMinutes,
    studyState.dailyGoalMinutes,
    topicTourPct,
    studyState.pinnedWidgetPearlId,
  ]);

  // Native StoreKit & Widget Deep-Link (`tusakademi://beklenen?id=exp-...`) Dinleyicisi
  useEffect(() => {
    let mounted = true;
    loadPersistedProTier().then((persistedTier) => {
      if (mounted && persistedTier !== 'free') {
        setProTier((cur) => mergeProTiers(cur, persistedTier));
      }
      requestNativeEntitlementCheck();
    });

    const onNativeProStatus = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      if (detail.isPro) {
        const incomingTier = normalizeProTier(
          detail.proTier,
          true,
          detail.productId ? String(detail.productId) : null
        );
        setProTier((cur) => {
          const next = mergeProTiers(cur, incomingTier);
          savePersistedProTier(next);
          return next;
        });
      }
    };

    const onNativeProPrice = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      if (detail.displayPrice) {
        if (detail.productId === PRO_MONTHLY_PRODUCT_ID) {
          setProMonthlyPriceLabel(String(detail.displayPrice));
        } else if (detail.productId === PRO_SIXMONTH_PRODUCT_ID) {
          setProSixMonthPriceLabel(String(detail.displayPrice));
        } else if (!detail.productId || detail.productId === PRO_PRODUCT_ID) {
          setProPriceLabel(String(detail.displayPrice));
        }
      }
      if (detail.monthlyDisplayPrice) {
        setProMonthlyPriceLabel(String(detail.monthlyDisplayPrice));
      }
      if (detail.sixMonthDisplayPrice) {
        setProSixMonthPriceLabel(String(detail.sixMonthDisplayPrice));
      }
      if (Array.isArray(detail.availableProductIds)) {
        setAvailableProductIds(detail.availableProductIds.map(String));
      }
    };

    const onNativeDeepLink = (e: Event) => {
      const detail = (e as CustomEvent).detail || {};
      const route = String(detail.route || '').toLowerCase();
      const itemId = detail.id ? String(detail.id) : null;

      if (route === 'odak') {
        setStudyState((prev) => ({
          ...prev,
          uiMode: 'odak',
          onboardingCompleted: true,
        }));
        setActiveTab('odak');
      } else if (route === 'beklenen' || route === 'spot') {
        setStudyState((prev) => ({
          ...prev,
          uiMode: 'akademi',
          onboardingCompleted: true,
        }));
        setFocusedPearlId(itemId);
        setOpenedFromWidget(true);
        setActiveTab('beklenen');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (route === 'home') {
        setStudyState((prev) => ({
          ...prev,
          uiMode: 'akademi',
          onboardingCompleted: true,
        }));
        setActiveTab('home');
      }
    };

    window.addEventListener('tus:proStatus', onNativeProStatus as EventListener);
    window.addEventListener('tus:proPrice', onNativeProPrice as EventListener);
    window.addEventListener('tus:deepLink', onNativeDeepLink as EventListener);

    // Cold-boot sırasında kuyruğa alınan widget tıklamasını hemen al
    notifyNativeAppReady();

    return () => {
      mounted = false;
      window.removeEventListener('tus:proStatus', onNativeProStatus as EventListener);
      window.removeEventListener('tus:proPrice', onNativeProPrice as EventListener);
      window.removeEventListener('tus:deepLink', onNativeDeepLink as EventListener);
    };
  }, []);

  const summaryStats = useMemo(() => {
    const vakaList = Object.values(studyState.vakaAnswers);
    const spotList = Object.values(studyState.spotAnswers);
    const totalSolved = vakaList.length + spotList.length;
    const totalCorrect =
      vakaList.filter((x) => x.isCorrect).length +
      spotList.filter((x) => x.isCorrect).length;
    const totalWrong = totalSolved - totalCorrect;
    const net = calculateOsymNet(totalCorrect, totalWrong);
    return { totalSolved, totalCorrect, totalWrong, net };
  }, [studyState.vakaAnswers, studyState.spotAnswers]);

  const handleOpenPaywall = useCallback(
    (
      reason?: string,
      preferredPlan?: 'sixmonths' | 'monthly' | 'lifetime'
    ) => {
      setPaywallReason(reason);
      setPaywallPreferredPlan(preferredPlan);
      setPaywallOpen(true);
    },
    []
  );

  const handleOpenGuide = useCallback(
    (tab: 'puan' | 'dagilim' | 'sistem' = 'puan') => {
      setGuideTab(tab);
      setGuideOpen(true);
    },
    []
  );

  const totalFreeQuestionsUsed = Math.max(
    trialUsage.questions,
    studyState.todayFreeVakaUsed + studyState.todayFreeSpotUsed
  );
  const totalFreeExamsUsed = Math.max(
    trialUsage.exams,
    studyState.todayFreeExamUsed,
    studyState.examHistory.length
  );
  const totalFreePearlsUsed = Math.max(
    trialUsage.pearls,
    studyState.todayFreePearlUsed
  );

  const handleRecordVakaAnswer = useCallback(
    (
      questionId: string,
      selected: OptionLetter,
      isCorrect: boolean,
      branchId: TusBranchId,
      fromExam = false
    ) => {
      const alreadyExisted = Boolean(latestStateRef.current.vakaAnswers[questionId]);
      if (!isPro && !alreadyExisted && !fromExam) {
        setTrialUsage((prev) => {
          const next = { ...prev, questions: prev.questions + 1 };
          saveTrialUsage(next);
          return next;
        });
      }
      setStudyState((prev) => {
        const existed = Boolean(prev.vakaAnswers[questionId]);
        const now = Date.now();
        const nextState: TusStudyState = {
          ...prev,
          vakaAnswers: {
            ...prev.vakaAnswers,
            [questionId]: { selected, isCorrect, timestamp: now, branchId },
          },
          srsMap: {
            ...prev.srsMap,
            [questionId]: computeNextSrsEntry(
              prev.srsMap[questionId],
              isCorrect,
              'vaka',
              now
            ),
          },
          todaySolvedCount: existed
            ? prev.todaySolvedCount
            : prev.todaySolvedCount + 1,
          todayFreeVakaUsed:
            !isPro && !existed && !fromExam
              ? prev.todayFreeVakaUsed + 1
              : prev.todayFreeVakaUsed,
        };
        saveStudyState(nextState);
        return nextState;
      });
    },
    [isPro]
  );

  const handleRecordSpotAnswer = useCallback(
    (
      spotId: string,
      selectedTrue: boolean,
      isCorrect: boolean,
      branchId: TusBranchId
    ) => {
      const alreadyExisted = Boolean(latestStateRef.current.spotAnswers[spotId]);
      if (!isPro && !alreadyExisted) {
        setTrialUsage((prev) => {
          const next = { ...prev, questions: prev.questions + 1 };
          saveTrialUsage(next);
          return next;
        });
      }
      setStudyState((prev) => {
        const existed = Boolean(prev.spotAnswers[spotId]);
        const now = Date.now();
        const nextState: TusStudyState = {
          ...prev,
          spotAnswers: {
            ...prev.spotAnswers,
            [spotId]: { selected: selectedTrue, isCorrect, timestamp: now, branchId },
          },
          srsMap: {
            ...prev.srsMap,
            [spotId]: computeNextSrsEntry(
              prev.srsMap[spotId],
              isCorrect,
              'spot',
              now
            ),
          },
          todaySolvedCount: existed
            ? prev.todaySolvedCount
            : prev.todaySolvedCount + 1,
          todayFreeSpotUsed:
            !isPro && !existed
              ? prev.todayFreeSpotUsed + 1
              : prev.todayFreeSpotUsed,
        };
        saveStudyState(nextState);
        return nextState;
      });
    },
    [isPro]
  );

  const handleToggleBookmarkVaka = useCallback((questionId: string) => {
    setStudyState((prev) => {
      const exists = prev.bookmarkedVakaIds.includes(questionId);
      return {
        ...prev,
        bookmarkedVakaIds: exists
          ? prev.bookmarkedVakaIds.filter((id) => id !== questionId)
          : [...prev.bookmarkedVakaIds, questionId],
      };
    });
  }, []);

  const handleToggleBookmarkSpot = useCallback((spotId: string) => {
    setStudyState((prev) => {
      const exists = prev.bookmarkedSpotIds.includes(spotId);
      return {
        ...prev,
        bookmarkedSpotIds: exists
          ? prev.bookmarkedSpotIds.filter((id) => id !== spotId)
          : [...prev.bookmarkedSpotIds, spotId],
      };
    });
  }, []);

  const handleTogglePinPearl = useCallback((pearlId: string) => {
    setStudyState((prev) => ({
      ...prev,
      pinnedWidgetPearlId:
        prev.pinnedWidgetPearlId === pearlId ? null : pearlId,
    }));
  }, []);

  const handleToggleSavePearl = useCallback((pearlId: string) => {
    setStudyState((prev) => {
      const exists = prev.savedExpectedPearlIds.includes(pearlId);
      return {
        ...prev,
        savedExpectedPearlIds: exists
          ? prev.savedExpectedPearlIds.filter((id) => id !== pearlId)
          : [...prev.savedExpectedPearlIds, pearlId],
      };
    });
  }, []);

  const handleConsumeFreePearl = useCallback(() => {
    if (isPro) return;
    setTrialUsage((prev) => {
      const next = { ...prev, pearls: prev.pearls + 1 };
      saveTrialUsage(next);
      return next;
    });
    setStudyState((prev) => ({
      ...prev,
      todayFreePearlUsed: prev.todayFreePearlUsed + 1,
    }));
  }, [isPro]);

  const handleConsumeFreeExam = useCallback(() => {
    if (isPro) return;
    setTrialUsage((prev) => {
      const next = { ...prev, exams: Math.max(prev.exams, 1) };
      saveTrialUsage(next);
      return next;
    });
    setStudyState((prev) => {
      const nextState = {
        ...prev,
        todayFreeExamUsed: Math.max(prev.todayFreeExamUsed, 1),
      };
      saveStudyState(nextState);
      return nextState;
    });
  }, [isPro]);

  const handleRecordExamAttempt = useCallback(
    (attempt: TusExamAttempt) => {
      if (!isPro) {
        setTrialUsage((prev) => {
          const next = { ...prev, exams: Math.max(prev.exams, 1) };
          saveTrialUsage(next);
          return next;
        });
      }
      setStudyState((prev) => {
        const nextState = {
          ...prev,
          examHistory: [attempt, ...prev.examHistory].slice(0, 30),
          todayFreeExamUsed: !isPro
            ? Math.max(prev.todayFreeExamUsed, 1)
            : prev.todayFreeExamUsed,
        };
        saveStudyState(nextState);
        return nextState;
      });
    },
    [isPro]
  );

  const handleJumpToMistakes = useCallback((mode: 'vaka' | 'spot') => {
    setStudyState((p) => ({ ...p, uiMode: 'akademi' }));
    if (mode === 'vaka') {
      setVakaBasketJump('wrong');
      setVakaBranchJump('ALL');
      setVakaTopicJump('ALL');
      setActiveTab('vaka');
    } else {
      setSpotBasketJump('wrong');
      setSpotBranchJump('ALL');
      setSpotTopicJump('ALL');
      setActiveTab('spot');
    }
  }, []);

  const handleResetProgress = useCallback(() => {
    triggerHaptic('warning');
    setStudyState((prev) => ({
      ...DEFAULT_STUDY_STATE,
      theme: prev.theme,
      uiMode: prev.uiMode,
      onboardingCompleted: prev.onboardingCompleted,
    }));
  }, []);

  const handleSwitchMode = useCallback((nextMode: 'akademi' | 'odak' | 'nobet') => {
    triggerHaptic('medium');
    setStudyState((prev) => ({ ...prev, uiMode: nextMode }));
    if (nextMode === 'odak') {
      setActiveTab('odak');
    } else if (nextMode === 'akademi') {
      setActiveTab((cur) => (cur === 'odak' ? 'home' : cur));
    }
    document.getElementById('app-scroll-container')?.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleCompleteOnboarding = useCallback(
    (chosenMode: 'akademi' | 'odak', chosenBranchId?: TusBranchId) => {
      setReplayOnboardingOpen(false);
      setStudyState((prev) => {
        const next: TusStudyState = {
          ...prev,
          onboardingCompleted: true,
          uiMode: chosenMode,
          ...(chosenBranchId ? { vakaBranchPref: chosenBranchId } : {}),
        };
        saveStudyState(next);
        return next;
      });
      if (chosenBranchId) {
        setHomeStudyMode('vaka');
        setSelectedBranchForTopics(chosenBranchId);
        setActiveTab('home');
      } else {
        setSelectedBranchForTopics(null);
        setActiveTab(chosenMode === 'odak' ? 'odak' : 'home');
      }
    },
    []
  );

  const handleNavigateTab = useCallback(
    (
      tab: 'vaka' | 'cikmis' | 'spot' | 'deneme' | 'analiz' | 'beklenen',
      options?: {
        basket?: QueueBasket;
        branchId?: 'ALL' | TusBranchId;
        topic?: string;
        pearlId?: string;
      }
    ) => {
      setStudyState((prev) =>
        prev.uiMode !== 'akademi' ? { ...prev, uiMode: 'akademi' } : prev
      );
      if (tab === 'beklenen') {
        if (options?.pearlId) {
          setFocusedPearlId(options.pearlId);
        }
        setOpenedFromWidget(false);
        setActiveTab('beklenen');
        document.getElementById('app-scroll-container')?.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const nextBasket = options?.basket ?? 'unsolved';
      const nextTopic = options?.topic ?? 'ALL';
      if (tab === 'vaka') {
        setVakaBasketJump(nextBasket);
        setVakaTopicJump(nextTopic);
        if (options?.branchId) {
          setVakaBranchJump(options.branchId);
          setStudyState((p) => ({ ...p, vakaBranchPref: options.branchId! }));
        } else {
          setVakaBranchJump(latestStateRef.current.vakaBranchPref);
        }
      } else if (tab === 'cikmis') {
        setTwinBasketJump(nextBasket);
        setTwinTopicJump(nextTopic);
        if (options?.branchId) {
          setTwinBranchJump(options.branchId);
          setStudyState((p) => ({ ...p, twinBranchPref: options.branchId! }));
        } else {
          setTwinBranchJump(latestStateRef.current.twinBranchPref);
        }
      } else if (tab === 'spot') {
        setSpotBasketJump(nextBasket);
        setSpotTopicJump(nextTopic);
        if (options?.branchId) {
          setSpotBranchJump(options.branchId);
          setStudyState((p) => ({ ...p, spotBranchPref: options.branchId! }));
        } else {
          setSpotBranchJump(latestStateRef.current.spotBranchPref);
        }
      }
      setActiveTab(tab);
      document.getElementById('app-scroll-container')?.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const isLightMode = studyState.theme === 'light';
  const isOdakMode = studyState.uiMode === 'odak';
  const isNobetMode = studyState.uiMode === 'nobet';

  const medcaseQuota = useMemo(
    () => getMedCaseQuotaStatus(studyState.medcase, proTier, todayKey),
    [studyState.medcase, proTier, todayKey]
  );

  const akademiPrimaryTabs: Array<{
    id: 'home' | 'beklenen' | 'deneme' | 'analiz';
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'home', label: 'Dersler', icon: <BookOpen className="w-5 h-5" /> },
    { id: 'beklenen', label: 'Spotlar', icon: <Flame className="w-5 h-5" /> },
    { id: 'deneme', label: 'Deneme', icon: <Award className="w-5 h-5" /> },
    { id: 'analiz', label: 'Karne', icon: <BarChart3 className="w-5 h-5" /> },
  ];

  const odakPrimaryTabs: Array<{
    id: OdakSubTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'kronometre', label: 'Süre', icon: <Timer className="w-5 h-5" /> },
    { id: 'konular', label: 'Konular', icon: <Layers className="w-5 h-5" /> },
    { id: 'analiz', label: 'Analiz', icon: <BarChart3 className="w-5 h-5" /> },
    { id: 'hedef', label: 'Hedef', icon: <Target className="w-5 h-5" /> },
  ];

  const nobetPrimaryTabs: Array<{
    id: NobetSubTab;
    label: string;
    icon: React.ReactNode;
  }> = [
    { id: 'bugun', label: 'Bugün', icon: <Stethoscope className="w-5 h-5" /> },
    { id: 'rozetler', label: 'Rozetler', icon: <Trophy className="w-5 h-5" /> },
    { id: 'arsiv', label: 'Arşiv', icon: <History className="w-5 h-5" /> },
  ];

  const showOnboarding = !studyState.onboardingCompleted || replayOnboardingOpen;

  const isDerslerActive =
    activeTab === 'home' ||
    activeTab === 'vaka' ||
    activeTab === 'cikmis' ||
    activeTab === 'spot';

  const scrollAppToTop = useCallback(() => {
    const scroller = document.getElementById('app-scroll-container');
    if (scroller) scroller.scrollTo({ top: 0, behavior: 'smooth' });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div
      className={`h-[100dvh] w-full overflow-hidden flex flex-col transition-colors duration-200 ${
        isLightMode
          ? 'bg-[#F6F8FC] text-slate-900'
          : 'bg-[#0A0E17] text-slate-100'
      }`}
    >
      {/* Option A: Apple / iOS 26 Ferah Sabit Üst Bar (Mobilde 2 Ferah Satır, Masaüstünde Tek Temiz Satır) */}
      <header
        className={`shrink-0 z-30 pt-safe border-b backdrop-blur-2xl transition-colors ${
          isLightMode
            ? 'bg-white/92 border-slate-200/80 shadow-[0_1px_12px_-4px_rgba(15,23,42,0.06)]'
            : 'bg-[#0C1220]/92 border-white/8 shadow-[0_2px_16px_-6px_rgba(0,0,0,0.5)]'
        }`}
      >
        <div className="max-w-4xl mx-auto px-3.5 sm:px-5 pt-2 pb-2 lg:py-2.5 space-y-2 lg:space-y-0">
          {/* Satır 1: Marka + (Masaüstünde Mod Geçişi & Sekmeler) + Tema & PRO */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src="/icon-192.png"
                alt="TUS Akademi"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl shadow-2xs object-cover shrink-0"
              />
              <span className="text-[13.5px] sm:text-sm font-extrabold tracking-tight truncate">
                TUS Akademi
              </span>

              {/* Masaüstü (lg+) Kayan Mod Geçişi */}
              <div
                className={`hidden lg:grid relative grid-cols-3 p-1 rounded-2xl ml-2 w-[264px] shrink-0 ${
                  isLightMode ? 'bg-slate-100/95' : 'bg-white/[0.06]'
                }`}
                role="group"
                aria-label="Çalışma Modu"
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-1 bottom-1 left-1 rounded-xl shadow-xs transition-all duration-250 ease-out ${
                    isNobetMode ? 'bg-rose-600' : 'bg-blue-600'
                  }`}
                  style={{
                    width: 'calc((100% - 8px) / 3)',
                    transform: `translate3d(${(isNobetMode ? 2 : isOdakMode ? 1 : 0) * 100}%, 0, 0)`,
                  }}
                />
                <button
                  type="button"
                  onClick={() => handleSwitchMode('akademi')}
                  className={`relative z-10 h-7 rounded-xl text-xs font-extrabold transition whitespace-nowrap ${
                    !isOdakMode && !isNobetMode
                      ? 'text-white'
                      : isLightMode
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Akademi
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('odak')}
                  className={`relative z-10 h-7 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1 transition whitespace-nowrap ${
                    isOdakMode
                      ? 'text-white'
                      : isLightMode
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Timer className="w-3.5 h-3.5 shrink-0" />
                  <span>Odak</span>
                  {studyState.activeTimer.running && (
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('nobet')}
                  className={`relative z-10 h-7 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1 transition whitespace-nowrap ${
                    isNobetMode
                      ? 'text-white'
                      : isLightMode
                      ? 'text-slate-600 hover:text-slate-900'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Stethoscope className="w-3.5 h-3.5 shrink-0" />
                  <span>Nöbet</span>
                  {medcaseQuota.remaining > 0 && (
                    <span
                      className={`px-1 rounded-md text-[9.5px] leading-tight tabular-nums ${
                        isNobetMode
                          ? 'bg-white/25 text-white'
                          : isLightMode
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      {medcaseQuota.remaining}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Geniş Ekran (iPad / Masaüstü) Temiz Sekmeler */}
            <div className="hidden lg:flex items-center gap-1">
              {isNobetMode
                ? nobetPrimaryTabs.map((tab) => {
                    const active = nobetSubTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setNobetSubTab(tab.id);
                        }}
                        className={`h-9 px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition whitespace-nowrap ${
                          active
                            ? 'bg-rose-600 text-white'
                            : isLightMode
                            ? 'text-slate-600 hover:bg-slate-100'
                            : 'text-slate-300 hover:bg-white/8'
                        }`}
                      >
                        {tab.icon}
                        <span>{tab.label}</span>
                      </button>
                    );
                  })
                : isOdakMode
                ? odakPrimaryTabs.map((tab) => {
                    const active = odakSubTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          setOdakSubTab(tab.id);
                        }}
                        className={`h-9 px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition whitespace-nowrap ${
                          active
                            ? 'bg-blue-600 text-white'
                            : isLightMode
                            ? 'text-slate-600 hover:bg-slate-100'
                            : 'text-slate-300 hover:bg-white/8'
                        }`}
                      >
                        {tab.icon}
                        <span>{tab.label}</span>
                      </button>
                    );
                  })
                : akademiPrimaryTabs.map((tab) => {
                    const active =
                      tab.id === 'home' ? isDerslerActive : activeTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          triggerHaptic('light');
                          if (tab.id === 'beklenen') {
                            handleNavigateTab('beklenen');
                          } else if (tab.id === 'home') {
                            setSelectedBranchForTopics(null);
                            setActiveTab('home');
                          } else {
                            setActiveTab(tab.id);
                          }
                        }}
                        className={`h-9 px-3.5 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 transition whitespace-nowrap ${
                          active
                            ? 'bg-blue-600 text-white'
                            : isLightMode
                            ? 'text-slate-600 hover:bg-slate-100'
                            : 'text-slate-300 hover:bg-white/8'
                        }`}
                      >
                        {tab.icon}
                        <span>{tab.label}</span>
                      </button>
                    );
                  })}
            </div>

            {/* Sağ: Sade Yuvarlak iOS Tema + PRO Hapı */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  triggerHaptic('light');
                  setStudyState((prev) => ({
                    ...prev,
                    theme: prev.theme === 'dark' ? 'light' : 'dark',
                  }));
                }}
                aria-label="Tema Değiştir"
                className={`w-8 h-8 rounded-full flex items-center justify-center transition ${
                  isLightMode
                    ? 'bg-slate-100 hover:bg-slate-200/80 text-slate-600'
                    : 'bg-white/8 hover:bg-white/14 text-amber-300'
                }`}
              >
                {isLightMode ? (
                  <Moon className="w-4 h-4" />
                ) : (
                  <Sun className="w-4 h-4" />
                )}
              </button>

              {!isOdakMode &&
                (isPro ? (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('light');
                      setProBannerVisible((v) => !v);
                    }}
                    className={`h-8 px-3 rounded-full text-[11px] font-black whitespace-nowrap shrink-0 transition ${
                      isLightMode
                        ? 'bg-blue-50 text-blue-700 border border-blue-200'
                        : 'bg-blue-500/15 text-blue-300 border border-blue-400/30'
                    }`}
                  >
                    PRO
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      triggerHaptic('medium');
                      handleOpenPaywall();
                    }}
                    className="h-8 px-3 rounded-full bg-blue-600 hover:bg-blue-500 text-white text-[11px] font-black inline-flex items-center gap-1 whitespace-nowrap shrink-0 shadow-2xs transition"
                  >
                    <Crown className="w-3.5 h-3.5 shrink-0" />
                    <span>PRO</span>
                  </button>
                ))}
            </div>
          </div>

          {/* Satır 2 (Sadece Mobil < lg): Tam Genişlikte Kayan iOS 26 Mod Şeridi (Sıfır Sıkışma!) */}
          <div
            className={`lg:hidden relative grid grid-cols-3 p-1 rounded-2xl ${
              isLightMode
                ? 'bg-slate-100/95 border border-slate-200/60'
                : 'bg-white/[0.06] border border-white/8'
            }`}
            role="group"
            aria-label="Çalışma Modu"
          >
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute top-1 bottom-1 left-1 rounded-xl shadow-xs transition-all duration-250 ease-out ${
                isNobetMode
                  ? 'bg-rose-600 shadow-rose-600/25'
                  : 'bg-blue-600 shadow-blue-600/25'
              }`}
              style={{
                width: 'calc((100% - 8px) / 3)',
                transform: `translate3d(${(isNobetMode ? 2 : isOdakMode ? 1 : 0) * 100}%, 0, 0)`,
              }}
            />

            <button
              type="button"
              onClick={() => handleSwitchMode('akademi')}
              className={`relative z-10 h-8 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                !isOdakMode && !isNobetMode
                  ? 'text-white'
                  : isLightMode
                  ? 'text-slate-600 hover:text-slate-900'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5 shrink-0" />
              <span>Akademi</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchMode('odak')}
              className={`relative z-10 h-8 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                isOdakMode
                  ? 'text-white'
                  : isLightMode
                  ? 'text-slate-600 hover:text-slate-900'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Timer className="w-3.5 h-3.5 shrink-0" />
              <span>Odak</span>
              {studyState.activeTimer.running && (
                <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-pulse" />
              )}
            </button>

            <button
              type="button"
              onClick={() => handleSwitchMode('nobet')}
              className={`relative z-10 h-8 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                isNobetMode
                  ? 'text-white'
                  : isLightMode
                  ? 'text-slate-600 hover:text-slate-900'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Stethoscope className="w-3.5 h-3.5 shrink-0" />
              <span>Nöbet</span>
              {medcaseQuota.remaining > 0 && (
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[10px] leading-none font-black tabular-nums ${
                    isNobetMode
                      ? 'bg-white/25 text-white'
                      : isLightMode
                      ? 'bg-rose-100 text-rose-700'
                      : 'bg-rose-500/20 text-rose-300'
                  }`}
                >
                  {medcaseQuota.remaining}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Bağımsız, Akıcı Dikey Kaydırma Alanı (Üst Bar & Alt Nav Bar Sabit Kalır, İçerik Asla Arkada Kalmaz) */}
      <main
        id="app-scroll-container"
        className="flex-1 min-h-0 w-full app-scroll-viewport"
      >
        <div className="max-w-4xl w-full mx-auto px-3 sm:px-5 pt-2 sm:pt-3 pb-5 sm:pb-8">
        {!isOdakMode && isPro && proBannerVisible && (
          <div
            className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs ${
              isLightMode
                ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                : 'bg-emerald-950/70 border-emerald-500/40 text-emerald-100'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
              <span className="font-semibold">
                <strong>{proTier === 'lifetime' ? 'Ömür Boyu PRO' : 'PRO Aktif'}:</strong>{' '}
                {TOTAL_INTERACTIVE_TUS_ITEMS.toLocaleString('tr-TR')}+ soru açık •{' '}
                {proTier === 'lifetime'
                  ? 'Günde 3 Klinik Nöbet'
                  : 'Günde 1 Klinik Nöbet'}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {proTier === 'subscriber' && (
                <button
                  type="button"
                  onClick={() =>
                    handleOpenPaywall(
                      'Ömür Boyu PRO’ya geçerek günde 3 Klinik Nöbet vakası aç!',
                      'lifetime'
                    )
                  }
                  className="px-2 py-1 rounded-lg bg-amber-500 text-white text-[10.5px] font-extrabold whitespace-nowrap"
                >
                  3/gün Aç
                </button>
              )}
              <button
                type="button"
                onClick={() => setProBannerVisible(false)}
                className="p-1 rounded-lg opacity-70 hover:opacity-100 shrink-0"
                aria-label="Kapat"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        <div
          key={`${
            isNobetMode
              ? 'nobet-' + nobetSubTab
              : isOdakMode
              ? 'odak-' + odakSubTab
              : activeTab
          }`}
          className="animate-page-enter space-y-3"
        >
          {isNobetMode ? (
            <MedCaseScreen
              studyState={studyState}
              proTier={proTier}
              isLight={isLightMode}
              activeSubTab={nobetSubTab}
              onChangeSubTab={setNobetSubTab}
              onUpdateStudyState={setStudyState}
              onOpenPaywall={handleOpenPaywall}
              onActivePlayChange={setNobetInPlay}
            />
          ) : isOdakMode ? (
            <OdakModuScreen
              studyState={studyState}
              isLight={isLightMode}
              activeSubTab={odakSubTab}
              onChangeSubTab={setOdakSubTab}
              onUpdateStudyState={setStudyState}
              onOpenGuide={handleOpenGuide}
            />
          ) : (
            <>
              {activeTab === 'home' && (
                <AnaSayfaScreen
                  studyState={studyState}
                  isPro={isPro}
                  proTier={proTier}
                  isLight={isLightMode}
                  totalSolvedCount={summaryStats.totalSolved}
                  priceLabel={proPriceLabel}
                  selectedBranchForTopics={selectedBranchForTopics}
                  studyMode={homeStudyMode}
                  onChangeStudyMode={setHomeStudyMode}
                  onSelectBranchForTopics={setSelectedBranchForTopics}
                  onNavigateTab={handleNavigateTab}
                  onOpenNobet={() => handleSwitchMode('nobet')}
                  onOpenPaywall={handleOpenPaywall}
                />
              )}

              {activeTab === 'beklenen' && (
                <BeklenenSpotlarScreen
                  isPro={isPro}
                  isLight={isLightMode}
                  todayFreePearlUsed={totalFreePearlsUsed}
                  focusedPearlId={focusedPearlId}
                  openedFromWidget={openedFromWidget}
                  pinnedWidgetPearlId={studyState.pinnedWidgetPearlId}
                  savedPearlIds={studyState.savedExpectedPearlIds}
                  onTogglePinPearl={handleTogglePinPearl}
                  onToggleSavePearl={handleToggleSavePearl}
                  onConsumeFreePearl={handleConsumeFreePearl}
                  onOpenPaywall={handleOpenPaywall}
                  onJumpToBranchVaka={(branchId) => {
                    setHomeStudyMode('vaka');
                    setSelectedBranchForTopics(branchId);
                    setActiveTab('home');
                    scrollAppToTop();
                  }}
                />
              )}

              {activeTab === 'vaka' && (
                <VakaTestScreen
                  key="vaka-standard"
                  mode="standard"
                  isPro={isPro}
                  isLight={isLightMode}
                  todayFreeUsed={totalFreeQuestionsUsed}
                  vakaAnswers={studyState.vakaAnswers}
                  bookmarkedVakaIds={studyState.bookmarkedVakaIds}
                  onRecordVakaAnswer={handleRecordVakaAnswer}
                  onToggleBookmarkVaka={handleToggleBookmarkVaka}
                  onOpenPaywall={handleOpenPaywall}
                  onBackToSubjects={() => {
                    setHomeStudyMode('vaka');
                    setSelectedBranchForTopics(
                      vakaBranchJump !== 'ALL' ? vakaBranchJump : null
                    );
                    setActiveTab('home');
                    scrollAppToTop();
                  }}
                  initialBasket={vakaBasketJump}
                  initialBranch={vakaBranchJump}
                  initialTopic={vakaTopicJump}
                  onPrefChange={(p) => {
                    if (p.branchId) {
                      setVakaBranchJump(p.branchId);
                      setStudyState((prev) => ({
                        ...prev,
                        vakaBranchPref: p.branchId!,
                      }));
                    }
                  }}
                />
              )}

              {activeTab === 'cikmis' && (
                <VakaTestScreen
                  key="vaka-osym-twin"
                  mode="osym_twin"
                  isPro={isPro}
                  isLight={isLightMode}
                  todayFreeUsed={totalFreeQuestionsUsed}
                  vakaAnswers={studyState.vakaAnswers}
                  bookmarkedVakaIds={studyState.bookmarkedVakaIds}
                  onRecordVakaAnswer={handleRecordVakaAnswer}
                  onToggleBookmarkVaka={handleToggleBookmarkVaka}
                  onOpenPaywall={handleOpenPaywall}
                  onBackToSubjects={() => {
                    setHomeStudyMode('cikmis');
                    setSelectedBranchForTopics(
                      twinBranchJump !== 'ALL' ? twinBranchJump : null
                    );
                    setActiveTab('home');
                    scrollAppToTop();
                  }}
                  initialBasket={twinBasketJump}
                  initialBranch={twinBranchJump}
                  initialTopic={twinTopicJump}
                  initialYear={studyState.twinYearPref}
                  onPrefChange={(p) => {
                    if (p.branchId) setTwinBranchJump(p.branchId);
                    setStudyState((prev) => ({
                      ...prev,
                      ...(p.branchId ? { twinBranchPref: p.branchId } : {}),
                      ...(p.year ? { twinYearPref: p.year as TwinYearFilter } : {}),
                    }));
                  }}
                />
              )}

              {activeTab === 'spot' && (
                <DogruYanlisScreen
                  isPro={isPro}
                  isLight={isLightMode}
                  todayFreeUsed={totalFreeQuestionsUsed}
                  spotAnswers={studyState.spotAnswers}
                  bookmarkedSpotIds={studyState.bookmarkedSpotIds}
                  onRecordSpotAnswer={handleRecordSpotAnswer}
                  onToggleBookmarkSpot={handleToggleBookmarkSpot}
                  onOpenPaywall={handleOpenPaywall}
                  onBackToSubjects={() => {
                    setHomeStudyMode('spot');
                    setSelectedBranchForTopics(
                      spotBranchJump !== 'ALL' ? spotBranchJump : null
                    );
                    setActiveTab('home');
                    scrollAppToTop();
                  }}
                  initialBasket={spotBasketJump}
                  initialBranch={spotBranchJump}
                  initialTopic={spotTopicJump}
                  onBranchChange={(b) => {
                    setSpotBranchJump(b);
                    setStudyState((prev) => ({ ...prev, spotBranchPref: b }));
                  }}
                />
              )}

              {activeTab === 'deneme' && (
                <DenemeRehberScreen
                  isPro={isPro}
                  isLight={isLightMode}
                  todayFreeExamUsed={totalFreeExamsUsed}
                  vakaAnswers={studyState.vakaAnswers}
                  onConsumeFreeExam={handleConsumeFreeExam}
                  onRecordExamAttempt={handleRecordExamAttempt}
                  onRecordVakaAnswer={handleRecordVakaAnswer}
                  onOpenPaywall={handleOpenPaywall}
                  onOpenGuide={handleOpenGuide}
                />
              )}

              {activeTab === 'analiz' && (
                <AnalizScreen
                  studyState={studyState}
                  isPro={isPro}
                  isLight={isLightMode}
                  onUpdateStudyState={setStudyState}
                  onJumpToMistakes={handleJumpToMistakes}
                  onOpenPaywall={handleOpenPaywall}
                  onCouponUnlocked={() => {
                    setProTier('lifetime');
                    setProBannerVisible(true);
                  }}
                  onOpenGuide={handleOpenGuide}
                  onResetProgress={handleResetProgress}
                />
              )}
            </>
          )}
        </div>
        </div>
      </main>

      {/* Option A: Floating iOS 26 "Liquid Glass Island" Alt Navigasyon Çubuğu */}
      {isNobetMode ? (
        !nobetInPlay && (
          <LiquidGlassTabBar
            tabs={nobetPrimaryTabs}
            activeId={nobetSubTab}
            isLight={isLightMode}
            accent="rose"
            onSelect={(tabId) => {
              setNobetSubTab(tabId);
              scrollAppToTop();
            }}
          />
        )
      ) : isOdakMode ? (
        <LiquidGlassTabBar
          tabs={odakPrimaryTabs}
          activeId={odakSubTab}
          isLight={isLightMode}
          accent="blue"
          onSelect={(tabId) => {
            setOdakSubTab(tabId);
            scrollAppToTop();
          }}
        />
      ) : (
        <LiquidGlassTabBar
          tabs={akademiPrimaryTabs}
          activeId={isDerslerActive ? 'home' : (activeTab as 'home' | 'beklenen' | 'deneme' | 'analiz')}
          isLight={isLightMode}
          accent="blue"
          onSelect={(tabId) => {
            if (tabId === 'beklenen') {
              handleNavigateTab('beklenen');
            } else if (tabId === 'home') {
              setSelectedBranchForTopics(null);
              setActiveTab('home');
            } else {
              setActiveTab(tabId);
            }
            scrollAppToTop();
          }}
        />
      )}

      {/* İlk Giriş Tanıtım & Kişiselleştirme Ekranı */}
      <OnboardingModal
        isOpen={showOnboarding}
        isReplay={replayOnboardingOpen}
        isLight={isLightMode}
        studyState={studyState}
        onUpdateStudyState={setStudyState}
        onComplete={handleCompleteOnboarding}
        onDismissReplay={() => setReplayOnboardingOpen(false)}
      />

      {/* TUS Puan & Sistem Rehberi Modal */}
      <TusGuideModal
        isOpen={guideOpen}
        onClose={() => setGuideOpen(false)}
        isLight={isLightMode}
        initialTab={guideTab}
      />

      {/* Paywall Modal */}
      <PaywallModal
        isOpen={paywallOpen}
        onClose={() => setPaywallOpen(false)}
        onUnlocked={(unlockedTier) => {
          setProTier((cur) => mergeProTiers(cur, unlockedTier));
          setProBannerVisible(true);
        }}
        currentProTier={proTier}
        preferredPlan={paywallPreferredPlan}
        totalSolvedCount={totalFreeQuestionsUsed}
        reasonMessage={paywallReason}
        priceLabel={proPriceLabel}
        monthlyPriceLabel={proMonthlyPriceLabel}
        sixMonthPriceLabel={proSixMonthPriceLabel}
        availableProductIds={availableProductIds}
        isLight={isLightMode}
      />
    </div>
  );
};

export default App;

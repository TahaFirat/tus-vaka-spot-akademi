import { OptionLetter, TusBranchId } from '../data/tusTypes';
import { MedCaseProgressState } from '../data/medcase/medcaseTypes';
import { DEFAULT_MEDCASE_STATE } from './medcaseEngine';

export interface VakaAnswerRecord {
  selected: OptionLetter;
  isCorrect: boolean;
  timestamp: number;
  branchId: TusBranchId;
}

export interface SpotAnswerRecord {
  selected: boolean;
  isCorrect: boolean;
  timestamp: number;
  branchId: TusBranchId;
}

export interface TusExamAttempt {
  id: string;
  title: string;
  modeId: string;
  dateIso: string;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  blankCount: number;
  netScore: number; // Doğru - (Yanlış / 4)
  estimatedTusScore: number; // 45 - 85 bandı
  durationSeconds: number;
  branchBreakdown: Record<
    string,
    { total: number; correct: number; wrong: number; blank: number; net: number }
  >;
}

export interface TusSrsEntry {
  box: 1 | 2 | 3 | 4;
  dueDateMs: number;
  kind: 'vaka' | 'spot';
}

export interface ActiveStudyTimerState {
  running: boolean;
  mode: 'stopwatch' | 'pomodoro25' | 'pomodoro50' | 'pomodoro90';
  branchId: TusBranchId | 'GENEL';
  startedAtMs: number | null;
  accumulatedSec: number;
  targetSec: number;
}

export interface TusExamSessionOption {
  date: string;
  label: string;
  applyWindow: string;
  resultDate: string;
}

// Resmi ÖSYM 2027–2028 TUS Sınav Takvimi (Saat 10:15 TRT)
export const UPCOMING_TUS_EXAMS: TusExamSessionOption[] = [
  {
    date: '2027-03-27',
    label: '2027-TUS 1. Dönem (27 Mart)',
    applyWindow: '2–10 Şub 2027',
    resultDate: '22 Nis 2027',
  },
  {
    date: '2027-08-22',
    label: '2027-TUS 2. Dönem (22 Ağustos)',
    applyWindow: '5–13 Tem 2027',
    resultDate: '16 Eyl 2027',
  },
  {
    date: '2028-03-26',
    label: '2028-TUS 1. Dönem (Mart)',
    applyWindow: 'Şubat 2028',
    resultDate: 'Nisan 2028',
  },
  {
    date: '2028-08-20',
    label: '2028-TUS 2. Dönem (Ağustos)',
    applyWindow: 'Temmuz 2028',
    resultDate: 'Eylül 2028',
  },
];

const LEGACY_DATE_MIGRATION: Record<string, string> = {
  '2026-03-22': '2027-03-27',
  '2026-09-20': '2027-03-27',
  '2027-03-21': '2027-03-27',
  '2027-09-19': '2027-08-22',
};

function parseTusStartMs(dateStr: string): number {
  return new Date(`${dateStr}T10:15:00+03:00`).getTime();
}

export function getNextActiveTusDate(referenceDate = new Date()): string {
  const nowMs = referenceDate.getTime();
  for (const exam of UPCOMING_TUS_EXAMS) {
    const examMs = parseTusStartMs(exam.date);
    if (examMs > nowMs + 60 * 60 * 1000) {
      return exam.date;
    }
  }
  const nextYear = referenceDate.getFullYear() + 1;
  return `${nextYear}-03-26`;
}

export function getTusCountdownParts(
  targetDateStr: string,
  nowMs = Date.now()
): {
  effectiveDate: string;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalHours: number;
  progressPct: number;
  examLabel: string;
  applyWindow: string;
  resultDate: string;
} {
  let effectiveDate = LEGACY_DATE_MIGRATION[targetDateStr] || targetDateStr;
  let targetMs = parseTusStartMs(effectiveDate);

  if (Number.isNaN(targetMs) || targetMs <= nowMs) {
    effectiveDate = getNextActiveTusDate(new Date(nowMs));
    targetMs = parseTusStartMs(effectiveDate);
  }

  const diffSeconds = Math.max(0, Math.floor((targetMs - nowMs) / 1000));
  const days = Math.floor(diffSeconds / 86400);
  const hours = Math.floor((diffSeconds % 86400) / 3600);
  const minutes = Math.floor((diffSeconds % 3600) / 60);
  const seconds = diffSeconds % 60;
  const totalHours = Math.floor(diffSeconds / 3600);

  // 270-gün (9 ay) hazırlık döngüsü ilerleme yüzdesi
  const cycleSeconds = 270 * 86400;
  const elapsedInCycle = Math.max(0, cycleSeconds - Math.min(cycleSeconds, diffSeconds));
  const progressPct = Math.min(100, Math.max(2, Math.round((elapsedInCycle / cycleSeconds) * 100)));

  const matched = UPCOMING_TUS_EXAMS.find((e) => e.date === effectiveDate);
  const examLabel = matched ? matched.label : `${effectiveDate} TUS`;

  return {
    effectiveDate,
    days,
    hours,
    minutes,
    seconds,
    totalHours,
    progressPct,
    examLabel,
    applyWindow: matched?.applyWindow || 'ÖSYM Takvimi',
    resultDate: matched?.resultDate || '-',
  };
}

export type TwinYearFilter =
  | 'ALL'
  | '2025'
  | '2024'
  | '2023'
  | '2022'
  | '2021'
  | '2020'
  | '2019';

export interface TusStudyState {
  vakaAnswers: Record<string, VakaAnswerRecord>;
  spotAnswers: Record<string, SpotAnswerRecord>;
  bookmarkedVakaIds: string[];
  bookmarkedSpotIds: string[];
  examHistory: TusExamAttempt[];
  dailyTarget: number;
  todaySolvedCount: number;
  todayFreeVakaUsed: number;
  todayFreeSpotUsed: number;
  todayFreePearlUsed: number;
  todayFreeExamUsed: number;
  lastStudyDate: string;
  streakDays: number;
  targetTusDate: string;
  theme: 'dark' | 'light';
  // v1.4 Dual Mode, Unseen Preferences, Konu/Tur, Leitner SRS & Kronometre
  uiMode: 'akademi' | 'odak' | 'nobet';
  vakaBranchPref: 'ALL' | TusBranchId;
  twinBranchPref: 'ALL' | TusBranchId;
  twinYearPref: TwinYearFilter;
  spotBranchPref: 'ALL' | TusBranchId;
  topicTours: Record<string, number>;
  srsMap: Record<string, TusSrsEntry>;
  studySecondsByDate: Record<string, number>;
  branchStudySeconds: Record<string, number>;
  dailyGoalMinutes: number;
  targetSpecialtyId: string;
  activeTimer: ActiveStudyTimerState;
  onboardingCompleted: boolean;
  pinnedWidgetPearlId: string | null;
  savedExpectedPearlIds: string[];
  medcase: MedCaseProgressState;
}

const STORAGE_KEY = 'tus_vaka_spot_akademi_state_v1';

export function getLocalDateString(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const DEFAULT_ACTIVE_TIMER: ActiveStudyTimerState = {
  running: false,
  mode: 'pomodoro25',
  branchId: 'GENEL',
  startedAtMs: null,
  accumulatedSec: 0,
  targetSec: 25 * 60,
};

export const DEFAULT_STUDY_STATE: TusStudyState = {
  vakaAnswers: {},
  spotAnswers: {},
  bookmarkedVakaIds: [],
  bookmarkedSpotIds: [],
  examHistory: [],
  dailyTarget: 40,
  todaySolvedCount: 0,
  todayFreeVakaUsed: 0,
  todayFreeSpotUsed: 0,
  todayFreePearlUsed: 0,
  todayFreeExamUsed: 0,
  lastStudyDate: getLocalDateString(),
  streakDays: 1,
  targetTusDate: getNextActiveTusDate(),
  theme: 'light',
  uiMode: 'akademi',
  vakaBranchPref: 'ALL',
  twinBranchPref: 'ALL',
  twinYearPref: 'ALL',
  spotBranchPref: 'ALL',
  topicTours: {},
  srsMap: {},
  studySecondsByDate: {},
  branchStudySeconds: {},
  dailyGoalMinutes: 120,
  targetSpecialtyId: 'kardiyoloji',
  activeTimer: DEFAULT_ACTIVE_TIMER,
  onboardingCompleted: false,
  pinnedWidgetPearlId: null,
  savedExpectedPearlIds: [],
  medcase: DEFAULT_MEDCASE_STATE,
};

export function loadStudyState(): TusStudyState {
  if (typeof window === 'undefined') return DEFAULT_STUDY_STATE;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_STUDY_STATE;
    const parsed = JSON.parse(raw) as Partial<TusStudyState>;
    const today = getLocalDateString();
    let streakDays = parsed.streakDays ?? 1;
    let todaySolvedCount = parsed.todaySolvedCount ?? 0;
    let todayFreeVakaUsed = parsed.todayFreeVakaUsed ?? 0;
    let todayFreeSpotUsed = parsed.todayFreeSpotUsed ?? 0;
    let todayFreePearlUsed = parsed.todayFreePearlUsed ?? 0;
    let todayFreeExamUsed = parsed.todayFreeExamUsed ?? 0;

    if (parsed.lastStudyDate && parsed.lastStudyDate !== today) {
      const prevDate = new Date(`${parsed.lastStudyDate}T12:00:00`);
      const currDate = new Date(`${today}T12:00:00`);
      const diffDays = Math.round(
        (currDate.getTime() - prevDate.getTime()) / (1000 * 60 * 60 * 24)
      );
      const studiedOnPrevDay =
        (parsed.todaySolvedCount ?? 0) > 0 ||
        ((parsed.studySecondsByDate?.[parsed.lastStudyDate] ?? 0) >= 60);
      if (diffDays === 1 && studiedOnPrevDay) {
        streakDays = Math.max(1, streakDays + 1);
      } else if (diffDays > 1 || !studiedOnPrevDay) {
        streakDays = 1;
      }
      todaySolvedCount = 0;
      // Ücretsiz başlangıç hakları tek seferliktir — gün değişiminde sıfırlanmaz
    }

    const migratedDate = parsed.targetTusDate
      ? LEGACY_DATE_MIGRATION[parsed.targetTusDate] || parsed.targetTusDate
      : getNextActiveTusDate();
    const targetMs = parseTusStartMs(migratedDate);
    const activeTargetDate =
      Number.isNaN(targetMs) || targetMs <= Date.now()
        ? getNextActiveTusDate()
        : migratedDate;

    const parsedUiMode =
      parsed.uiMode === 'odak'
        ? 'odak'
        : parsed.uiMode === 'nobet'
        ? 'nobet'
        : 'akademi';

    const rawMedcase =
      parsed.medcase && typeof parsed.medcase === 'object'
        ? (parsed.medcase as Partial<MedCaseProgressState>)
        : {};
    const rawStartedMap =
      rawMedcase.dailyStartedCaseIdsByDate &&
      typeof rawMedcase.dailyStartedCaseIdsByDate === 'object'
        ? rawMedcase.dailyStartedCaseIdsByDate
        : {};
    const prunedStartedMap: Record<string, string[]> = {};
    const todayMs = new Date(`${today}T12:00:00`).getTime();
    for (const [k, list] of Object.entries(rawStartedMap)) {
      if (!Array.isArray(list)) continue;
      const kMs = new Date(`${k}T12:00:00`).getTime();
      if (!Number.isNaN(kMs) && todayMs - kMs <= 31 * 24 * 60 * 60 * 1000) {
        prunedStartedMap[k] = list.map(String);
      }
    }
    const highestSeenDate =
      typeof rawMedcase.highestSeenDate === 'string' &&
      rawMedcase.highestSeenDate > today
        ? rawMedcase.highestSeenDate
        : today;

    const rawSessionsByCaseId =
      rawMedcase.sessionsByCaseId &&
      typeof rawMedcase.sessionsByCaseId === 'object'
        ? rawMedcase.sessionsByCaseId
        : {};
    const prunedSessionsByCaseId: Record<string, NonNullable<MedCaseProgressState['activeSession']>> = {};
    for (const [cid, sess] of Object.entries(rawSessionsByCaseId)) {
      if (
        sess &&
        typeof sess === 'object' &&
        (sess.date === today || sess.date === highestSeenDate)
      ) {
        prunedSessionsByCaseId[cid] = sess;
      }
    }
    const hydratedActive =
      rawMedcase.activeSession &&
      typeof rawMedcase.activeSession === 'object' &&
      (rawMedcase.activeSession.date === today ||
        rawMedcase.activeSession.date === highestSeenDate)
        ? rawMedcase.activeSession
        : null;
    if (hydratedActive && !prunedSessionsByCaseId[hydratedActive.caseId]) {
      prunedSessionsByCaseId[hydratedActive.caseId] = hydratedActive;
    }

    const hydratedMedcase: MedCaseProgressState = {
      ...DEFAULT_MEDCASE_STATE,
      ...rawMedcase,
      highestSeenDate,
      dailyStartedCaseIdsByDate: prunedStartedMap,
      history: Array.isArray(rawMedcase.history) ? rawMedcase.history.slice(0, 100) : [],
      unlockedBadgeIds: Array.isArray(rawMedcase.unlockedBadgeIds)
        ? rawMedcase.unlockedBadgeIds.map(String)
        : [],
      activeSession: hydratedActive,
      sessionsByCaseId: prunedSessionsByCaseId,
      visualStyle: 'pixel',
    };

    return {
      ...DEFAULT_STUDY_STATE,
      ...parsed,
      targetTusDate: activeTargetDate,
      streakDays,
      todaySolvedCount,
      todayFreeVakaUsed,
      todayFreeSpotUsed,
      todayFreePearlUsed,
      todayFreeExamUsed,
      lastStudyDate: today,
      uiMode: parsedUiMode,
      medcase: hydratedMedcase,
      topicTours:
        parsed.topicTours && typeof parsed.topicTours === 'object'
          ? parsed.topicTours
          : {},
      srsMap:
        parsed.srsMap && typeof parsed.srsMap === 'object' ? parsed.srsMap : {},
      studySecondsByDate:
        parsed.studySecondsByDate && typeof parsed.studySecondsByDate === 'object'
          ? parsed.studySecondsByDate
          : {},
      branchStudySeconds:
        parsed.branchStudySeconds && typeof parsed.branchStudySeconds === 'object'
          ? parsed.branchStudySeconds
          : {},
      activeTimer:
        parsed.activeTimer && typeof parsed.activeTimer === 'object'
          ? { ...DEFAULT_ACTIVE_TIMER, ...parsed.activeTimer }
          : DEFAULT_ACTIVE_TIMER,
      onboardingCompleted: Boolean(parsed.onboardingCompleted),
      pinnedWidgetPearlId:
        typeof parsed.pinnedWidgetPearlId === 'string'
          ? parsed.pinnedWidgetPearlId
          : null,
      savedExpectedPearlIds: Array.isArray(parsed.savedExpectedPearlIds)
        ? parsed.savedExpectedPearlIds
        : [],
    };
  } catch {
    return DEFAULT_STUDY_STATE;
  }
}

export function saveStudyState(state: TusStudyState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Depolama kotası aşımını yoksay
  }
}

export interface OneTimeTrialUsage {
  questions: number;
  exams: number;
  pearls: number;
}

const TRIAL_USAGE_KEY = 'tus_akademi_trial_usage_v1';

export function loadTrialUsage(fallbackState?: TusStudyState): OneTimeTrialUsage {
  let stored: Partial<OneTimeTrialUsage> | null = null;
  if (typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(TRIAL_USAGE_KEY);
      if (raw) {
        stored = JSON.parse(raw) as Partial<OneTimeTrialUsage>;
      }
    } catch {
      // ignore storage errors
    }
  }

  const counterQuestions = fallbackState
    ? (fallbackState.todayFreeVakaUsed || 0) +
      (fallbackState.todayFreeSpotUsed || 0)
    : 0;
  const stateExams = fallbackState
    ? Math.max(
        fallbackState.examHistory.length,
        fallbackState.todayFreeExamUsed || 0
      )
    : 0;
  const statePearls = fallbackState ? fallbackState.todayFreePearlUsed || 0 : 0;

  if (stored) {
    return {
      questions: Math.max(Number(stored.questions) || 0, counterQuestions),
      exams: Math.max(Number(stored.exams) || 0, stateExams),
      pearls: Math.max(Number(stored.pearls) || 0, statePearls),
    };
  }

  // First-time migration from pre-v1.6.2 state
  const legacyAnswered = fallbackState
    ? Object.keys(fallbackState.vakaAnswers).length +
      Object.keys(fallbackState.spotAnswers).length
    : 0;

  const migrated: OneTimeTrialUsage = {
    questions: Math.max(legacyAnswered, counterQuestions),
    exams: stateExams,
    pearls: statePearls,
  };
  saveTrialUsage(migrated);
  return migrated;
}

export function saveTrialUsage(usage: OneTimeTrialUsage): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(TRIAL_USAGE_KEY, JSON.stringify(usage));
  } catch {
    // ignore storage errors
  }
}

const DAY_MS = 24 * 60 * 60 * 1000;

export function computeNextSrsEntry(
  existing: TusSrsEntry | undefined,
  isCorrect: boolean,
  kind: 'vaka' | 'spot',
  nowMs = Date.now()
): TusSrsEntry {
  if (!isCorrect) {
    return { box: 1, dueDateMs: nowMs, kind };
  }
  const currentBox = existing?.box ?? 1;
  const nextBox = Math.min(4, currentBox + 1) as 1 | 2 | 3 | 4;
  const daysInterval = nextBox === 2 ? 2 : nextBox === 3 ? 6 : 18;
  return {
    box: nextBox,
    dueDateMs: nowMs + daysInterval * DAY_MS,
    kind,
  };
}

// 2024/2 – 2026 Güncel ÖSYM TUS Standart Puan Simülasyon Referansı (100 Temel + 100 Klinik)
export const TUS_SCORE_MODEL_META = {
  temelQuestions: 100,
  klinikQuestions: 100,
  sessionMinutes: 135,
  temelRefMean: 19.5,
  klinikRefMean: 21.0,
  refStdDev: 19.8,
  primaryWeight: 0.6,
  secondaryWeight: 0.4,
  barajScore: 45,
  penaltyFactor: 0.95, // 16 Mayıs 2024 sonrası %5 puan kesintisi
};

// 4 yanlış 1 doğruyu götürür: Net = Doğru - (Yanlış / 4)
export function calculateOsymNet(correct: number, wrong: number): number {
  const rawNet = correct - wrong / 4;
  return Number(rawNet.toFixed(2));
}

export function calculateEstimatedTusScore(net: number, totalQuestions: number): number {
  if (totalQuestions <= 0) return 45;
  const projected100 = (net / totalQuestions) * 100;
  const sp =
    50 +
    10 *
      ((projected100 -
        (TUS_SCORE_MODEL_META.temelRefMean + TUS_SCORE_MODEL_META.klinikRefMean) / 2) /
        TUS_SCORE_MODEL_META.refStdDev);
  return Number(Math.min(89.9, Math.max(30, sp)).toFixed(1));
}

// 100 Temel + 100 Klinik güncel ÖSYM TUS Standart Puan simülasyonu (%60 / %40 ağırlık + isteğe bağlı %5 kesinti)
export function calculateOfficialStyleTusScores(
  temelCorrect: number,
  temelWrong: number,
  klinikCorrect: number,
  klinikWrong: number,
  hasPenalty = false
): {
  ttbtNet: number;
  ktbtNet: number;
  tTusScore: number;
  kTusScore: number;
} {
  const safeTc = Math.max(0, Math.min(100, temelCorrect));
  const safeTw = Math.max(0, Math.min(100 - safeTc, temelWrong));
  const safeKc = Math.max(0, Math.min(100, klinikCorrect));
  const safeKw = Math.max(0, Math.min(100 - safeKc, klinikWrong));

  const ttbtNet = calculateOsymNet(safeTc, safeTw);
  const ktbtNet = calculateOsymNet(safeKc, safeKw);

  const temelSp =
    50 +
    10 *
      ((ttbtNet - TUS_SCORE_MODEL_META.temelRefMean) /
        TUS_SCORE_MODEL_META.refStdDev);
  const klinikSp =
    50 +
    10 *
      ((ktbtNet - TUS_SCORE_MODEL_META.klinikRefMean) /
        TUS_SCORE_MODEL_META.refStdDev);

  const mult = hasPenalty ? TUS_SCORE_MODEL_META.penaltyFactor : 1;
  const rawT =
    (TUS_SCORE_MODEL_META.primaryWeight * temelSp +
      TUS_SCORE_MODEL_META.secondaryWeight * klinikSp) *
    mult;
  const rawK =
    (TUS_SCORE_MODEL_META.primaryWeight * klinikSp +
      TUS_SCORE_MODEL_META.secondaryWeight * temelSp) *
    mult;

  const clampScore = (v: number) => Number(Math.min(90, Math.max(30, v)).toFixed(1));

  return {
    ttbtNet,
    ktbtNet,
    tTusScore: clampScore(rawT),
    kTusScore: clampScore(rawK),
  };
}

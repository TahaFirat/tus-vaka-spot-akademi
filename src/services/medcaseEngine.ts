import {
  ActiveMedCaseSession,
  DoctorRankInfo,
  EcgRhythmType,
  MedCaseAttemptRecord,
  MedCaseBadgeDef,
  MedCaseGrade,
  MedCaseProgressState,
  MedCaseScenario,
  MedCaseScoreBreakdown,
  PatientAgeGroup,
  PatientVitals,
} from '../data/medcase/medcaseTypes';
import {
  MEDCASE_DAILY_LIMIT_PRO,
  MEDCASE_FREE_DEMO_LIMIT,
  ProTier,
} from './nativeBridge';

export const DEFAULT_MEDCASE_STATE: MedCaseProgressState = {
  xp: 0,
  medcaseStreakDays: 0,
  lastPlayedDate: null,
  highestSeenDate: '',
  dailyStartedCaseIdsByDate: {},
  freeDemoUsed: false,
  consecutiveFirstTryDx: 0,
  history: [],
  unlockedBadgeIds: [],
  activeSession: null,
  sessionsByCaseId: {},
  visualStyle: 'pixel',
};

/**
 * Deterministic Fisher-Yates shuffle seeded by a string (e.g. scenarioId + sessionStart)
 * so quiz/clinical choices are never predictably locked to index 0, yet remain stable on re-render.
 */
export function deterministicShuffle<T>(items: readonly T[], seed: string): T[] {
  const out = [...items];
  let h = 0x811c9dc5 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  const nextRand = () => {
    h = (Math.imul(h, 1664525) + 1013904223) >>> 0;
    return h / 0x100000000;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(nextRand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * Dynamically adapts monitor ECG rhythm to live heart rate & patient age group:
 * - Pathognomonic morphologies (ST elevation, AFib, hyperkalemia, electrical alternans) persist
 * - SVT converts to sinus rhythm once HR drops below 140/min after intervention
 * - Sinus normal/tachycardia/bradycardia track live HR physiologically
 */
export function resolveLiveEcgRhythm(
  baseRhythm: EcgRhythmType,
  hr: number,
  ageGroup: PatientAgeGroup = 'adult'
): EcgRhythmType {
  if (
    baseRhythm === 'st_elevation' ||
    baseRhythm === 'afib' ||
    baseRhythm === 'hyperkalemia' ||
    baseRhythm === 'alternans'
  ) {
    return baseRhythm;
  }
  if (baseRhythm === 'svt') {
    if (hr >= 140) return 'svt';
    return hr > 100 ? 'tachycardia' : 'normal';
  }
  const lowCut =
    ageGroup === 'newborn' ? 110 : ageGroup === 'infant' ? 100 : ageGroup === 'child' ? 75 : 60;
  const highCut =
    ageGroup === 'newborn' ? 165 : ageGroup === 'infant' ? 160 : ageGroup === 'child' ? 125 : 100;
  if (hr < lowCut) return 'bradycardia';
  if (hr > highCut) return 'tachycardia';
  return 'normal';
}

export type VitalTrendDirection = 'improved' | 'worsened' | 'neutral';

/**
 * Clinically evaluates whether a change in a vital sign moved closer to normal
 * (improved) or further away from normal (worsened) for the patient's age group.
 */
export function getVitalTrendDirection(
  key: keyof PatientVitals,
  current: number,
  initial: number,
  ageGroup: PatientAgeGroup = 'adult'
): VitalTrendDirection {
  if (Math.abs(current - initial) < 0.2) return 'neutral';
  const target: Record<keyof PatientVitals, [number, number]> = {
    hr:
      ageGroup === 'newborn'
        ? [110, 160]
        : ageGroup === 'infant'
        ? [100, 160]
        : ageGroup === 'child'
        ? [75, 125]
        : [60, 100],
    sbp:
      ageGroup === 'newborn'
        ? [60, 85]
        : ageGroup === 'infant'
        ? [72, 100]
        : ageGroup === 'child'
        ? [85, 115]
        : [100, 135],
    dbp:
      ageGroup === 'newborn'
        ? [35, 55]
        : ageGroup === 'infant'
        ? [40, 65]
        : ageGroup === 'child'
        ? [50, 75]
        : [60, 85],
    spo2: [96, 100],
    rr:
      ageGroup === 'newborn'
        ? [30, 55]
        : ageGroup === 'infant'
        ? [24, 40]
        : ageGroup === 'child'
        ? [18, 28]
        : [12, 20],
    temp: [36.2, 37.5],
    gcs: [15, 15],
  };
  const [lo, hi] = target[key];
  const dist = (val: number) => (val < lo ? lo - val : val > hi ? val - hi : 0);
  const beforeDist = dist(initial);
  const afterDist = dist(current);
  if (afterDist < beforeDist - 0.15) return 'improved';
  if (afterDist > beforeDist + 0.15) return 'worsened';
  return 'neutral';
}

export type TriageAcuityLevel = 'KIRMIZI' | 'SARI' | 'YEŞİL';

/**
 * Real-world ESI triage classification:
 * - KIRMIZI (Resüsitasyon / Çok Acil): Stability <= 60 OR >=1 critical vital per PALS/AHA
 * - SARI (Acil / Organ-Zaman Kritik): All acute emergency / surgical / organ-salvage cases
 * - YEŞİL (Poliklinik): Only non-urgent outpatient visits with all normal vitals
 */
export function getScenarioTriageLevel(scenario: MedCaseScenario): TriageAcuityLevel {
  const ag = getPatientAgeGroup(scenario.patientProfile.ageLabel);
  const v = scenario.initialVitals;
  const criticalCount = (['hr', 'sbp', 'dbp', 'spo2', 'rr', 'gcs'] as const).filter(
    (k) => getVitalSeverity(k, v[k], ag) === 'critical'
  ).length;
  if (scenario.initialStability <= 60 || criticalCount >= 1) {
    return 'KIRMIZI';
  }
  if (
    scenario.patientProfile.setting === 'Poliklinik' &&
    scenario.initialStability >= 80 &&
    getVitalSeverity('temp', v.temp, ag) === 'normal'
  ) {
    return 'YEŞİL';
  }
  return 'SARI';
}

/**
 * Realistic clinical deterioration when emergency minutes are wasted on unnecessary slow tests.
 * Never artificially improves BP on hypertensive emergencies (SBP >= 145 climbs instead of dropping).
 */
export function applyDelayDeterioration(
  vitals: PatientVitals,
  ageGroup: PatientAgeGroup = 'adult'
): PatientVitals {
  const lowHr =
    ageGroup === 'newborn' ? 110 : ageGroup === 'infant' ? 100 : ageGroup === 'child' ? 75 : 60;
  const highSbp =
    ageGroup === 'newborn' ? 88 : ageGroup === 'infant' ? 105 : ageGroup === 'child' ? 120 : 145;
  return applyVitalDelta(vitals, {
    hr: vitals.hr < lowHr ? -4 : 6,
    sbp: vitals.sbp >= highSbp ? 6 : -8,
    spo2: vitals.spo2 < 95 ? -2 : 0,
    rr: vitals.rr < 10 ? -1 : vitals.rr >= 24 ? 2 : 0,
  });
}

/**
 * Realistic physiological vital drift as simulated clinical minutes pass before definitive stabilization.
 * - Keeps stable outpatient clinic cases calm (gentle ±1 HR fluctuation only)
 * - In acute/unstable cases, vitals visibly respond to ongoing untreated illness every 3 simulated minutes
 *   while staying strictly within clinically bounded ceilings/floors (never unfairly crashes during workup).
 */
export function applyTimeCourseVitalDrift(
  currentVitals: PatientVitals,
  initialVitals: PatientVitals,
  scenario: MedCaseScenario,
  prevMinutes: number,
  nextMinutes: number,
  ageGroup: PatientAgeGroup = 'adult'
): PatientVitals {
  const prevStep = Math.floor(prevMinutes / 3);
  const nextStep = Math.floor(nextMinutes / 3);
  if (nextStep <= prevStep) return currentVitals;

  const ticks = Math.min(3, nextStep - prevStep);
  const triage = getScenarioTriageLevel(scenario);
  if (triage === 'YEŞİL') {
    // Stable outpatient: subtle realistic autonomic variation only
    const hrJitter = nextStep % 2 === 0 ? 1 : -1;
    const boundedHr = Math.max(
      initialVitals.hr - 3,
      Math.min(initialVitals.hr + 3, currentVitals.hr + hrJitter)
    );
    return { ...currentVitals, hr: boundedHr };
  }

  const lowHr =
    ageGroup === 'newborn' ? 110 : ageGroup === 'infant' ? 100 : ageGroup === 'child' ? 75 : 60;
  const highHr =
    ageGroup === 'newborn' ? 165 : ageGroup === 'infant' ? 160 : ageGroup === 'child' ? 125 : 100;
  const lowSbp =
    ageGroup === 'newborn' ? 60 : ageGroup === 'infant' ? 72 : ageGroup === 'child' ? 85 : 100;
  const highSbp =
    ageGroup === 'newborn' ? 88 : ageGroup === 'infant' ? 105 : ageGroup === 'child' ? 120 : 150;
  const highRr =
    ageGroup === 'newborn' ? 55 : ageGroup === 'infant' ? 40 : ageGroup === 'child' ? 28 : 20;

  let hrDelta = 0;
  let sbpDelta = 0;
  let spo2Delta = 0;
  let rrDelta = 0;
  let tempDelta = 0;

  if (currentVitals.hr < lowHr) {
    if (currentVitals.hr > Math.max(30, initialVitals.hr - 10)) hrDelta = -2 * ticks;
  } else if (currentVitals.hr > highHr) {
    if (currentVitals.hr < Math.min(220, initialVitals.hr + 18)) hrDelta = 2 * ticks;
  } else {
    // Acute pain / sympathetic surge
    if (currentVitals.hr < Math.min(highHr + 12, initialVitals.hr + 10)) hrDelta = 2 * ticks;
  }

  if (currentVitals.sbp >= highSbp) {
    if (currentVitals.sbp < Math.min(235, initialVitals.sbp + 18)) sbpDelta = 3 * ticks;
  } else if (currentVitals.sbp < lowSbp || scenario.initialStability <= 65) {
    if (currentVitals.sbp > Math.max(58, initialVitals.sbp - 14)) sbpDelta = -3 * ticks;
  } else if (nextStep % 2 === 1 && currentVitals.sbp < initialVitals.sbp + 8) {
    // Mild sympathetic BP rise with acute distress
    sbpDelta = 2;
  }

  if (currentVitals.spo2 < 95 && nextStep % 2 === 0) {
    if (currentVitals.spo2 > Math.max(76, initialVitals.spo2 - 5)) spo2Delta = -1;
  }

  if (currentVitals.rr > highRr && currentVitals.rr < Math.min(55, initialVitals.rr + 6)) {
    rrDelta = 1 * ticks;
  }

  if (currentVitals.temp >= 38.0 && nextStep % 2 === 0 && currentVitals.temp < Math.min(41.2, initialVitals.temp + 0.5)) {
    tempDelta = 0.1;
  }

  if (hrDelta === 0 && sbpDelta === 0 && spo2Delta === 0 && rrDelta === 0 && tempDelta === 0) {
    return currentVitals;
  }

  return applyVitalDelta(currentVitals, {
    hr: hrDelta,
    sbp: sbpDelta,
    spo2: spo2Delta,
    rr: rrDelta,
    temp: tempDelta,
  });
}

export const DOCTOR_RANKS: Array<{ level: number; title: string; minXp: number }> = [
  { level: 1, title: 'İntörn Hekim', minXp: 0 },
  { level: 2, title: 'Pratisyen Hekim', minXp: 350 },
  { level: 3, title: 'Asistan Hekim', minXp: 900 },
  { level: 4, title: 'Kıdemli Asistan', minXp: 1800 },
  { level: 5, title: 'Uzman Hekim', minXp: 3200 },
  { level: 6, title: 'Doçent', minXp: 5000 },
  { level: 7, title: 'Başhekim', minXp: 7500 },
];

export function getDoctorRank(xp: number): DoctorRankInfo {
  const safeXp = Math.max(0, Math.round(xp));
  let current = DOCTOR_RANKS[0];
  let next: { level: number; title: string; minXp: number } | null = null;

  for (let i = 0; i < DOCTOR_RANKS.length; i++) {
    if (safeXp >= DOCTOR_RANKS[i].minXp) {
      current = DOCTOR_RANKS[i];
      next = DOCTOR_RANKS[i + 1] || null;
    } else {
      break;
    }
  }

  if (!next) {
    return {
      level: current.level,
      title: current.title,
      minXp: current.minXp,
      nextXp: null,
      progressPct: 100,
    };
  }

  const span = Math.max(1, next.minXp - current.minXp);
  const progressPct = Math.min(
    100,
    Math.max(4, Math.round(((safeXp - current.minXp) / span) * 100))
  );

  return {
    level: current.level,
    title: current.title,
    minXp: current.minXp,
    nextXp: next.minXp,
    progressPct,
  };
}

export const MEDCASE_BADGES: MedCaseBadgeDef[] = [
  {
    id: 'first_case',
    title: 'İlk Müdahale',
    description: 'İlk Klinik Nöbet vakanı başarıyla tamamla.',
    icon: 'stethoscope',
    hint: '1 vaka tamamla',
  },
  {
    id: 's_rank',
    title: 'S-Sınıfı Klinisyen',
    description: 'Bir vakadan S (95+) harf notu al.',
    icon: 'crown',
    hint: 'Skor ≥ 95',
  },
  {
    id: 'rational_tests',
    title: 'Akılcı Hekim',
    description: 'Hiç gereksiz tetkik istemeden tüm kritik tetkikleri tamamla.',
    icon: 'zap',
    hint: '0 gereksiz tetkik',
  },
  {
    id: 'red_flag_shield',
    title: 'Kırmızı Bayrak Kalkanı',
    description: 'Kontrendikasyon tuzağına düşmeden optimal tedaviyi uygula.',
    icon: 'shield',
    hint: 'İlk denemede optimal tedavi',
  },
  {
    id: 'sharpshooter_3',
    title: 'Keskin Nişancı',
    description: 'Üst üste 3 vakada ilk tahminde doğru tanı koy.',
    icon: 'target',
    hint: '3 seri ilk-deneme tanı',
  },
  {
    id: 'streak_3',
    title: '3 Günlük Nöbet',
    description: '3 gün üst üste Klinik Nöbet vakası çöz.',
    icon: 'flame',
    hint: '3 gün seri',
  },
  {
    id: 'streak_7',
    title: '7 Günlük Nöbet',
    description: '1 hafta boyunca her gün en az 1 vaka çöz.',
    icon: 'award',
    hint: '7 gün seri',
  },
  {
    id: 'lifesaver',
    title: 'Acil Kurtarıcı',
    description: 'Hastayı 90+ stabiliteyle taburcu/yoğun bakıma al.',
    icon: 'heart',
    hint: 'Final stabilite ≥ 90',
  },
  {
    id: 'multidisciplinary',
    title: 'Multidisipliner',
    description: 'Dahiliye, Pediatri, Cerrahi ve Kadın Doğum’dan en az 1’er vaka çöz.',
    icon: 'layers',
    hint: '4/4 branş',
  },
  {
    id: 'veteran_15',
    title: 'Kıdemli Nöbetçi',
    description: 'Toplam 15 Klinik Nöbet vakası tamamla.',
    icon: 'star',
    hint: '15 vaka tamamla',
  },
];

export function getMedCaseDailyLimit(proTier: ProTier): number {
  if (proTier !== 'free') return MEDCASE_DAILY_LIMIT_PRO;
  return MEDCASE_FREE_DEMO_LIMIT;
}

export function getEffectiveMedCaseDate(
  state: MedCaseProgressState,
  todayStr: string
): string {
  if (state.highestSeenDate && state.highestSeenDate > todayStr) {
    return state.highestSeenDate;
  }
  return todayStr;
}

export function getMsUntilNextLocalMidnight(nowMs = Date.now()): number {
  const d = new Date(nowMs);
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1, 0, 0, 0, 0);
  return Math.max(0, next.getTime() - nowMs);
}

export function formatCountdownHoursMinutes(ms: number): string {
  const totalMinutes = Math.max(0, Math.floor(ms / 60000));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}s ${String(m).padStart(2, '0')}dk`;
}

export interface MedCaseSlotAccess {
  allowed: boolean;
  reason:
    | 'ok'
    | 'resume'
    | 'review'
    | 'upgrade_lifetime'
    | 'upgrade_pro'
    | 'daily_limit_reached';
}

export interface MedCaseQuotaStatus {
  effectiveDate: string;
  limit: number;
  usedCount: number;
  remaining: number;
  isDemoMode: boolean;
  isFreeDemoExhausted: boolean;
  startedIdsToday: string[];
  msUntilReset: number;
  getSlotAccess: (slotIndex: number, caseId: string) => MedCaseSlotAccess;
}

export function getMedCaseQuotaStatus(
  state: MedCaseProgressState,
  proTier: ProTier,
  todayStr: string,
  nowMs = Date.now()
): MedCaseQuotaStatus {
  const effectiveDate = getEffectiveMedCaseDate(state, todayStr);
  const limit = getMedCaseDailyLimit(proTier);
  const startedIdsToday = state.dailyStartedCaseIdsByDate[effectiveDate] || [];
  const isDemoMode = proTier === 'free';
  const completedTodaySet = new Set(
    state.history.filter((h) => h.date === effectiveDate).map((h) => h.caseId)
  );
  const activeTodayId =
    state.activeSession && state.activeSession.date === effectiveDate
      ? state.activeSession.caseId
      : null;
  const pausedTodayIds = Object.values(state.sessionsByCaseId || {})
    .filter((s) => s && s.date === effectiveDate)
    .map((s) => s.caseId);
  const inProgressTodaySet = new Set<string>([
    ...(activeTodayId ? [activeTodayId] : []),
    ...pausedTodayIds,
  ]);

  const usedCount = isDemoMode
    ? state.freeDemoUsed
      ? 1
      : inProgressTodaySet.size > 0
      ? 1
      : 0
    : startedIdsToday.length;

  const remaining = Math.max(0, limit - usedCount);
  const isFreeDemoExhausted = isDemoMode && state.freeDemoUsed;
  const msUntilReset = getMsUntilNextLocalMidnight(nowMs);

  const getSlotAccess = (slotIndex: number, caseId: string): MedCaseSlotAccess => {
    // 1. Always allow reviewing a case completed today
    if (completedTodaySet.has(caseId)) {
      return { allowed: true, reason: 'review' };
    }
    // 2. Always allow resuming an in-progress case started today without consuming extra quota
    if (inProgressTodaySet.has(caseId) || startedIdsToday.includes(caseId)) {
      return { allowed: true, reason: 'resume' };
    }
    // 3. Free tier: 1 one-time demo on Slot 0 only
    if (proTier === 'free') {
      if (slotIndex === 0 && !state.freeDemoUsed && inProgressTodaySet.size === 0) {
        return { allowed: true, reason: 'ok' };
      }
      return { allowed: false, reason: 'upgrade_pro' };
    }
    // 4. ALL PRO users (Monthly, 6-Month, Lifetime, Existing Subscribers, Gift Coupons): full 3 cases/day!
    if (usedCount < limit) {
      return { allowed: true, reason: 'ok' };
    }
    return { allowed: false, reason: 'daily_limit_reached' };
  };

  return {
    effectiveDate,
    limit,
    usedCount,
    remaining,
    isDemoMode,
    isFreeDemoExhausted,
    startedIdsToday,
    msUntilReset,
    getSlotAccess,
  };
}

export function applyVitalDelta(
  vitals: PatientVitals,
  delta: Partial<PatientVitals>
): PatientVitals {
  const clamp = (v: number, min: number, max: number) =>
    Math.min(max, Math.max(min, Math.round(v)));

  const sbpDelta = delta.sbp ?? 0;
  // If SBP changes without an explicit DBP delta, scale DBP proportionally (~58%) to preserve realistic pulse pressure
  const effectiveDbpDelta =
    delta.dbp !== undefined ? delta.dbp : Math.round(sbpDelta * 0.58);

  const nextSbp = clamp(vitals.sbp + sbpDelta, 48, 240);
  const rawDbp = clamp(vitals.dbp + effectiveDbpDelta, 24, 150);
  // Enforce physiological pulse-pressure invariant: DBP must stay realistically below SBP
  const minPulsePressure = Math.max(16, Math.round(nextSbp * 0.26));
  const nextDbp = Math.max(24, Math.min(rawDbp, nextSbp - minPulsePressure));

  return {
    hr: clamp(vitals.hr + (delta.hr ?? 0), 25, 230),
    sbp: nextSbp,
    dbp: nextDbp,
    spo2: clamp(vitals.spo2 + (delta.spo2 ?? 0), 50, 100),
    rr: clamp(vitals.rr + (delta.rr ?? 0), 0, 70),
    temp: Number(
      Math.min(42.5, Math.max(33.0, vitals.temp + (delta.temp ?? 0))).toFixed(1)
    ),
    gcs: clamp(vitals.gcs + (delta.gcs ?? 0), 3, 15),
  };
}

export function clampStability(val: number, minFloor = 0): number {
  return Math.min(100, Math.max(minFloor, Math.round(val)));
}

export type VitalSeverity = 'normal' | 'warning' | 'critical';

export function getPatientAgeGroup(ageLabel?: string): PatientAgeGroup {
  if (!ageLabel) return 'adult';
  const lower = ageLabel.toLowerCase();
  if (lower.includes('gün')) return 'newborn';
  if (lower.includes('hafta') || lower.includes('ay')) return 'infant';
  const match = lower.match(/\d+/);
  const years = match ? Number(match[0]) : 30;
  return years <= 12 ? 'child' : 'adult';
}

export function calculateMAP(sbp: number, dbp: number): number {
  return Math.round((sbp + 2 * dbp) / 3);
}

export function getVitalReferenceRange(
  key: keyof PatientVitals,
  ageGroup: PatientAgeGroup = 'adult'
): string {
  switch (key) {
    case 'hr':
      if (ageGroup === 'newborn') return '110–160';
      if (ageGroup === 'infant') return '100–160';
      if (ageGroup === 'child') return '75–125';
      return '60–100';
    case 'sbp':
      if (ageGroup === 'newborn') return '60–85/35–55';
      if (ageGroup === 'infant') return '72–100/40–65';
      if (ageGroup === 'child') return '85–115/50–75';
      return '100–139/60–89';
    case 'spo2':
      return '≥ %95';
    case 'rr':
      if (ageGroup === 'newborn') return '30–55';
      if (ageGroup === 'infant') return '24–40';
      if (ageGroup === 'child') return '18–28';
      return '12–20';
    case 'temp':
      return '36.0–37.6';
    case 'gcs':
      return '15/15';
    default:
      return '';
  }
}

export function getVitalSeverity(
  key: keyof PatientVitals,
  value: number,
  ageGroup: PatientAgeGroup = 'adult'
): VitalSeverity {
  switch (key) {
    case 'hr':
      if (ageGroup === 'newborn') {
        if (value < 95 || value > 180) return 'critical';
        if (value < 110 || value > 165) return 'warning';
        return 'normal';
      }
      if (ageGroup === 'infant') {
        if (value < 85 || value > 180) return 'critical';
        if (value < 100 || value > 160) return 'warning';
        return 'normal';
      }
      if (ageGroup === 'child') {
        if (value < 60 || value > 150) return 'critical';
        if (value < 75 || value > 125) return 'warning';
        return 'normal';
      }
      if (value < 45 || value > 130) return 'critical';
      if (value < 60 || value > 100) return 'warning';
      return 'normal';

    case 'sbp':
      if (ageGroup === 'newborn') {
        if (value < 52 || value > 95) return 'critical';
        if (value < 60 || value > 85) return 'warning';
        return 'normal';
      }
      if (ageGroup === 'infant') {
        if (value < 65 || value > 112) return 'critical';
        if (value < 72 || value > 100) return 'warning';
        return 'normal';
      }
      if (ageGroup === 'child') {
        if (value < 75 || value > 128) return 'critical';
        if (value < 85 || value > 115) return 'warning';
        return 'normal';
      }
      if (value < 90 || value >= 180) return 'critical';
      if (value < 100 || value >= 140) return 'warning';
      return 'normal';

    case 'dbp':
      if (ageGroup === 'newborn') {
        if (value < 28 || value > 65) return 'critical';
        if (value < 35 || value > 55) return 'warning';
        return 'normal';
      }
      if (ageGroup === 'infant') {
        if (value < 34 || value > 75) return 'critical';
        if (value < 40 || value > 65) return 'warning';
        return 'normal';
      }
      if (ageGroup === 'child') {
        if (value < 42 || value > 85) return 'critical';
        if (value < 50 || value > 75) return 'warning';
        return 'normal';
      }
      if (value < 50 || value >= 110) return 'critical';
      if (value < 60 || value >= 90) return 'warning';
      return 'normal';

    case 'spo2':
      if (value < 90) return 'critical';
      if (value < 95) return 'warning';
      return 'normal';

    case 'rr':
      if (ageGroup === 'newborn') {
        if (value < 24 || value > 65) return 'critical';
        if (value < 30 || value > 55) return 'warning';
        return 'normal';
      }
      if (ageGroup === 'infant') {
        if (value < 18 || value > 50) return 'critical';
        if (value < 24 || value > 40) return 'warning';
        return 'normal';
      }
      if (ageGroup === 'child') {
        if (value < 14 || value > 36) return 'critical';
        if (value < 18 || value > 28) return 'warning';
        return 'normal';
      }
      if (value < 10 || value > 28) return 'critical';
      if (value < 12 || value > 20) return 'warning';
      return 'normal';

    case 'temp':
      if (value >= 39.0 || value < 35.0) return 'critical';
      if (value >= 37.7 || value < 36.0) return 'warning';
      return 'normal';

    case 'gcs':
      if (value <= 9) return 'critical';
      if (value <= 14) return 'warning';
      return 'normal';

    default:
      return 'normal';
  }
}

export function createInitialSession(
  scenario: MedCaseScenario,
  effectiveDate: string,
  nowMs = Date.now()
): ActiveMedCaseSession {
  return {
    caseId: scenario.id,
    date: effectiveDate,
    startedAtMs: nowMs,
    phase: 'anamnesis',
    elapsedMinutes: 0,
    stability: scenario.initialStability,
    currentVitals: { ...scenario.initialVitals },
    askedQuestionIds: [],
    performedExamIds: [],
    orderedTestIds: [],
    wrongDiagnosisIds: [],
    diagnosisSolved: false,
    triggeredContraindicatedIds: [],
    suboptimalTreatmentIds: [],
    finalTreatmentId: null,
    outcomeStatus: 'active',
    lastVitalSnapshot: { ...scenario.initialVitals },
    events: [
      {
        id: `triage-${nowMs}`,
        simMinute: 0,
        kind: 'triage',
        title: `${scenario.alertTitle} • ${scenario.patientProfile.setting}`,
        body: `${scenario.patientProfile.ageLabel} ${scenario.patientProfile.sex} — ${scenario.patientProfile.chiefComplaint}. ${scenario.patientProfile.triageSummary}`,
        subNote: `Başvuru Vitalleri: KTA ${scenario.initialVitals.hr}/dk • TA ${scenario.initialVitals.sbp}/${scenario.initialVitals.dbp} • SpO2 %${scenario.initialVitals.spo2} • Ateş ${scenario.initialVitals.temp.toFixed(1)}°C`,
        badge: scenario.difficulty,
      },
    ],
  };
}

export function computeGradeFromScore(score: number): MedCaseGrade {
  if (score >= 95) return 'S';
  if (score >= 88) return 'A+';
  if (score >= 80) return 'A';
  if (score >= 70) return 'B+';
  if (score >= 60) return 'B';
  return 'C';
}

export function computeNextStreak(
  lastPlayedDate: string | null,
  currentStreak: number,
  effectiveDate: string
): number {
  if (!lastPlayedDate) return 1;
  if (lastPlayedDate === effectiveDate) return Math.max(1, currentStreak);
  const prev = new Date(`${lastPlayedDate}T12:00:00`).getTime();
  const curr = new Date(`${effectiveDate}T12:00:00`).getTime();
  const diffDays = Math.round((curr - prev) / (1000 * 60 * 60 * 24));
  if (diffDays === 1) return Math.max(1, currentStreak) + 1;
  if (diffDays > 1) return 1;
  return Math.max(1, currentStreak);
}

export function scoreMedCaseSession(
  scenario: MedCaseScenario,
  session: ActiveMedCaseSession,
  nextStreakDays: number
): MedCaseScoreBreakdown {
  const clampPct = (v: number) => Math.min(100, Math.max(0, Math.round(v)));

  // 1. Anamnez & Muayene (%25)
  const critQs = scenario.anamnesisQuestions.filter((q) => q.relevance === 'critical');
  const unnecQs = scenario.anamnesisQuestions.filter((q) => q.relevance === 'unnecessary');
  const critEs = scenario.physicalExams.filter((e) => e.relevance === 'critical');
  const unnecEs = scenario.physicalExams.filter((e) => e.relevance === 'unnecessary');

  const hitCritQs = critQs.filter((q) => session.askedQuestionIds.includes(q.id));
  const hitCritEs = critEs.filter((e) => session.performedExamIds.includes(e.id));
  const hitUnnecQs = unnecQs.filter((q) => session.askedQuestionIds.includes(q.id)).length;
  const hitUnnecEs = unnecEs.filter((e) => session.performedExamIds.includes(e.id)).length;

  const totalCritAE = Math.max(1, critQs.length + critEs.length);
  const rawAE =
    ((hitCritQs.length + hitCritEs.length) / totalCritAE) * 100 -
    (hitUnnecQs * 8 + hitUnnecEs * 10);
  const anamnesisExam = clampPct(rawAE);

  // 2. Tetkik Verimliliği (%25)
  const critTs = scenario.diagnosticTests.filter((t) => t.relevance === 'critical');
  const unnecTs = scenario.diagnosticTests.filter((t) => t.relevance === 'unnecessary');
  const hitCritTs = critTs.filter((t) => session.orderedTestIds.includes(t.id));
  const unnecessaryTestCount = unnecTs.filter((t) =>
    session.orderedTestIds.includes(t.id)
  ).length;

  const rawDiag =
    (hitCritTs.length / Math.max(1, critTs.length)) * 100 -
    unnecessaryTestCount * 20;
  const diagnosticEfficiency = clampPct(rawDiag);

  // 3. Tanı Keskinliği (%25)
  const wrongCount = session.wrongDiagnosisIds.length;
  const diagnosisAttempts = wrongCount + (session.diagnosisSolved ? 1 : 0);
  let diagnosisAccuracy = 0;
  if (session.diagnosisSolved) {
    if (wrongCount === 0) diagnosisAccuracy = 100;
    else if (wrongCount === 1) diagnosisAccuracy = 65;
    else if (wrongCount === 2) diagnosisAccuracy = 40;
    else diagnosisAccuracy = 25;
  }

  // 4. Tedavi & Hasta Güvenliği (%25)
  const hitContraindication = session.triggeredContraindicatedIds.length > 0;
  const finalTx = scenario.treatmentOptions.find(
    (tx) => tx.id === session.finalTreatmentId
  );
  const hitOptimalTreatment =
    session.outcomeStatus !== 'arrest' && finalTx?.outcome === 'optimal';
  const suboptimalCount = session.suboptimalTreatmentIds.length;

  let rawSafety = 0;
  if (session.outcomeStatus === 'arrest' || session.stability <= 0) {
    rawSafety = 0;
  } else if (hitOptimalTreatment) {
    rawSafety = 100 - suboptimalCount * 20 - (hitContraindication ? 55 : 0);
  } else if (finalTx?.outcome === 'suboptimal') {
    rawSafety = 50 - (hitContraindication ? 35 : 0);
  } else {
    rawSafety = 0;
  }
  const treatmentSafety = clampPct(rawSafety);

  const totalScore = Math.round(
    (anamnesisExam + diagnosticEfficiency + diagnosisAccuracy + treatmentSafety) / 4
  );
  const grade = computeGradeFromScore(totalScore);

  const bonusLabels: string[] = [];
  let bonusXp = 0;
  const streakBonus = Math.min(50, nextStreakDays * 10);
  if (streakBonus > 0) {
    bonusXp += streakBonus;
    bonusLabels.push(`${nextStreakDays}g Seri (+${streakBonus})`);
  }
  if (grade === 'S') {
    bonusXp += 30;
    bonusLabels.push('S-Sınıfı (+30)');
  }
  if (unnecessaryTestCount === 0 && hitCritTs.length === critTs.length) {
    bonusXp += 20;
    bonusLabels.push('Akılcı Tetkik (+20)');
  }

  const baseEarned = Math.round(scenario.baseXp * (0.5 + totalScore / 100));
  const xpEarned = baseEarned + bonusXp;
  const clinicalWorkupActions =
    session.askedQuestionIds.length +
    session.performedExamIds.length +
    session.orderedTestIds.length;

  return {
    anamnesisExam,
    diagnosticEfficiency,
    diagnosisAccuracy,
    treatmentSafety,
    totalScore,
    grade,
    xpEarned,
    bonusLabels,
    missedCriticalQuestions: critQs
      .filter((q) => !session.askedQuestionIds.includes(q.id))
      .map((q) => q.label),
    missedCriticalExams: critEs
      .filter((e) => !session.performedExamIds.includes(e.id))
      .map((e) => e.title),
    missedCriticalTests: critTs
      .filter((t) => !session.orderedTestIds.includes(t.id))
      .map((t) => t.name),
    unnecessaryTestCount,
    diagnosisAttempts,
    hitContraindication,
    hitOptimalTreatment,
    suboptimalTreatmentCount: suboptimalCount,
    clinicalWorkupActions,
  };
}

export function evaluateUnlockedBadges(
  existingBadgeIds: string[],
  nextHistory: MedCaseAttemptRecord[],
  latestAttempt: MedCaseAttemptRecord,
  nextStreakDays: number,
  nextConsecutiveFirstTryDx: number
): string[] {
  const unlocked = new Set(existingBadgeIds);
  const newlyUnlocked: string[] = [];

  const award = (id: string, condition: boolean) => {
    if (condition && !unlocked.has(id)) {
      unlocked.add(id);
      newlyUnlocked.push(id);
    }
  };

  const didRealWorkup =
    (latestAttempt.scores.clinicalWorkupActions ?? 2) >= 2;
  const firstTryOptimalTx =
    !latestAttempt.scores.hitContraindication &&
    latestAttempt.scores.hitOptimalTreatment &&
    (latestAttempt.scores.suboptimalTreatmentCount ?? 0) === 0;

  award('first_case', nextHistory.length >= 1);
  award('s_rank', latestAttempt.scores.grade === 'S');
  award(
    'rational_tests',
    latestAttempt.scores.unnecessaryTestCount === 0 &&
      latestAttempt.scores.missedCriticalTests.length === 0
  );
  award('red_flag_shield', firstTryOptimalTx && didRealWorkup);
  award('sharpshooter_3', nextConsecutiveFirstTryDx >= 3 && didRealWorkup);
  award('streak_3', nextStreakDays >= 3);
  award('streak_7', nextStreakDays >= 7);
  award('lifesaver', latestAttempt.finalStability >= 90 && didRealWorkup);

  const uniqueBranches = new Set(nextHistory.map((h) => h.branchId));
  award(
    'multidisciplinary',
    uniqueBranches.has('dahiliye') &&
      uniqueBranches.has('pediatri') &&
      uniqueBranches.has('cerrahi') &&
      uniqueBranches.has('kadindogum')
  );
  award('veteran_15', nextHistory.length >= 15);

  return newlyUnlocked;
}

export function buildShareableMedCaseCard(
  attempt: MedCaseAttemptRecord,
  streakDays: number,
  rankTitle: string
): string {
  const bar = (score: number) => {
    const filled = Math.round(score / 20);
    return '🟩'.repeat(filled) + '⬜'.repeat(Math.max(0, 5 - filled));
  };
  const s = attempt.scores;
  return [
    `🩺 TUS Klinik Nöbet • ${attempt.caseCode}`,
    `🏅 Not: ${s.grade} (${s.totalScore}/100) • +${s.xpEarned} XP`,
    `Anamnez/Muayene: ${bar(s.anamnesisExam)} %${s.anamnesisExam}`,
    `Tetkik Verim.:   ${bar(s.diagnosticEfficiency)} %${s.diagnosticEfficiency}`,
    `Tanı Keskinliği: ${bar(s.diagnosisAccuracy)} %${s.diagnosisAccuracy}`,
    `Hasta Güvenliği: ${bar(s.treatmentSafety)} %${s.treatmentSafety}`,
    `🔥 ${streakDays} günlük seri • ${rankTitle}`,
    `#TUS #KlinikNöbet #TUSAkademi`,
  ].join('\n');
}

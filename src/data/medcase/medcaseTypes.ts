import { TusBranchId } from '../tusTypes';

export type EcgRhythmType =
  | 'normal'
  | 'st_elevation'
  | 'tachycardia'
  | 'bradycardia'
  | 'svt'
  | 'afib'
  | 'hyperkalemia'
  | 'alternans';

export type PatientAgeGroup = 'newborn' | 'infant' | 'child' | 'adult';

export type MedCaseDifficulty =
  | 'Standart Nöbet'
  | 'Acil Konsültasyon'
  | 'İleri Ayırıcı Tanı';

export type MedCaseGrade = 'S' | 'A+' | 'A' | 'B+' | 'B' | 'C';

export type MedCasePhase =
  | 'anamnesis'
  | 'exam'
  | 'tests'
  | 'diagnosis'
  | 'treatment'
  | 'decision'; // legacy compatibility alias

export type MedCaseOutcomeStatus = 'active' | 'stabilized' | 'arrest';

export type MedCaseVisualStyle = 'pixel' | '3d';

export interface PatientVitals {
  hr: number;   // Nabız (/dk)
  sbp: number;  // Sistolik TA (mmHg)
  dbp: number;  // Diyastolik TA (mmHg)
  spo2: number; // SpO2 (%)
  rr: number;   // Solunum Sayısı (/dk)
  temp: number; // Ateş (°C)
  gcs: number;  // Glaskow Koma Skoru (3-15)
}

export interface MedCaseQuestionItem {
  id: string;
  label: string;
  patientReply: string;
  clinicalNote: string;
  relevance: 'critical' | 'helpful' | 'unnecessary';
  timeCostMin: number;
}

export interface MedCaseExamItem {
  id: string;
  system:
    | 'Genel'
    | 'Kardiyovasküler'
    | 'Solunum'
    | 'Batın'
    | 'Nörolojik'
    | 'Diğer';
  title: string;
  finding: string;
  isPathognomonic?: boolean;
  relevance: 'critical' | 'helpful' | 'unnecessary';
  timeCostMin: number;
}

export interface MedCaseTestItem {
  id: string;
  category: 'EKG / Monitör' | 'Laboratuvar' | 'Görüntüleme' | 'Özel Test';
  name: string;
  resultSummary: string;
  abnormalHighlight?: string;
  relevance: 'critical' | 'helpful' | 'unnecessary';
  timeCostMin: number;
  stabilityImpactIfDelayed?: number;
}

export interface MedCaseDiagnosisOption {
  id: string;
  title: string;
  isCorrect: boolean;
  clueIfWrong: string;
  differentialReason: string;
}

export interface MedCaseTreatmentOption {
  id: string;
  title: string;
  subtitle: string;
  outcome: 'optimal' | 'suboptimal' | 'contraindicated';
  patientReaction: string;
  vitalDelta: Partial<PatientVitals>;
  stabilityDelta: number;
  explanation: string;
}

export interface MedCaseScenario {
  id: string;
  code: string;
  branchId: TusBranchId;
  subTopic: string;
  difficulty: MedCaseDifficulty;
  estimatedMinutes: number;
  baseXp: number;
  alertTitle: string;
  ecgRhythm: EcgRhythmType;
  patientProfile: {
    ageLabel: string;
    sex: 'Erkek' | 'Kadın';
    chiefComplaint: string;
    triageSummary: string;
    setting:
      | 'Acil Servis'
      | 'Poliklinik'
      | 'Yoğun Bakım'
      | 'Doğumhane'
      | 'Pediatri Acil';
  };
  initialVitals: PatientVitals;
  initialStability: number;
  anamnesisQuestions: MedCaseQuestionItem[];
  physicalExams: MedCaseExamItem[];
  diagnosticTests: MedCaseTestItem[];
  diagnosisOptions: MedCaseDiagnosisOption[];
  treatmentOptions: MedCaseTreatmentOption[];
  tusDebrief: {
    goldStandardDiagnosis: string;
    firstLineManagement: string;
    redFlagContraindication: string;
    highYieldPearl: string;
    osymTip: string;
  };
}

export interface MedCaseTimelineEvent {
  id: string;
  simMinute: number;
  kind:
    | 'triage'
    | 'question'
    | 'exam'
    | 'test'
    | 'diagnosis_wrong'
    | 'diagnosis_correct'
    | 'treatment_alarm'
    | 'treatment_suboptimal'
    | 'treatment_optimal';
  title: string;
  body: string;
  subNote?: string;
  badge?: string;
}

export interface ActiveMedCaseSession {
  caseId: string;
  date: string;
  startedAtMs: number;
  phase: MedCasePhase;
  elapsedMinutes: number;
  stability: number;
  currentVitals: PatientVitals;
  askedQuestionIds: string[];
  performedExamIds: string[];
  orderedTestIds: string[];
  wrongDiagnosisIds: string[];
  diagnosisSolved: boolean;
  triggeredContraindicatedIds: string[];
  suboptimalTreatmentIds: string[];
  finalTreatmentId: string | null;
  outcomeStatus?: MedCaseOutcomeStatus;
  lastVitalSnapshot?: PatientVitals;
  lastVitalChangedAtMs?: number;
  events: MedCaseTimelineEvent[];
}

export interface MedCaseScoreBreakdown {
  anamnesisExam: number;        // 0-100
  diagnosticEfficiency: number; // 0-100
  diagnosisAccuracy: number;    // 0-100
  treatmentSafety: number;      // 0-100
  totalScore: number;           // 0-100
  grade: MedCaseGrade;
  xpEarned: number;
  bonusLabels: string[];
  missedCriticalQuestions: string[];
  missedCriticalExams: string[];
  missedCriticalTests: string[];
  unnecessaryTestCount: number;
  diagnosisAttempts: number;
  hitContraindication: boolean;
  hitOptimalTreatment: boolean;
  suboptimalTreatmentCount?: number;
  clinicalWorkupActions?: number;
}

export interface MedCaseAttemptRecord {
  id: string;
  caseId: string;
  caseCode: string;
  branchId: TusBranchId;
  subTopic: string;
  difficulty: MedCaseDifficulty;
  date: string;
  completedAtMs: number;
  elapsedMinutes: number;
  finalStability: number;
  scores: MedCaseScoreBreakdown;
  newlyUnlockedBadgeIds: string[];
}

export interface MedCaseProgressState {
  xp: number;
  medcaseStreakDays: number;
  lastPlayedDate: string | null;
  highestSeenDate: string;
  dailyStartedCaseIdsByDate: Record<string, string[]>;
  freeDemoUsed: boolean;
  consecutiveFirstTryDx: number;
  history: MedCaseAttemptRecord[];
  unlockedBadgeIds: string[];
  activeSession: ActiveMedCaseSession | null;
  sessionsByCaseId?: Record<string, ActiveMedCaseSession>;
  visualStyle?: MedCaseVisualStyle;
}

export interface DoctorRankInfo {
  level: number;
  title: string;
  minXp: number;
  nextXp: number | null;
  progressPct: number;
}

export interface MedCaseBadgeDef {
  id: string;
  title: string;
  description: string;
  icon:
    | 'award'
    | 'star'
    | 'shield'
    | 'zap'
    | 'target'
    | 'flame'
    | 'heart'
    | 'layers'
    | 'stethoscope'
    | 'crown';
  hint: string;
}

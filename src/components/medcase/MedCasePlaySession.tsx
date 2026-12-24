import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Clock,
  FlaskConical,
  HeartPulse,
  Lock,
  MessageSquareText,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Syringe,
  X,
  XCircle,
} from 'lucide-react';
import {
  ActiveMedCaseSession,
  EcgRhythmType,
  MedCasePhase,
  MedCaseScenario,
  MedCaseTimelineEvent,
  PatientVitals,
} from '../../data/medcase/medcaseTypes';
import {
  applyDelayDeterioration,
  applyTimeCourseVitalDrift,
  applyVitalDelta,
  clampStability,
  deterministicShuffle,
  getPatientAgeGroup,
  getVitalSeverity,
  getVitalTrendDirection,
  resolveLiveEcgRhythm,
} from '../../services/medcaseEngine';
import { triggerHaptic } from '../../services/nativeBridge';
import { PatientMonitorModal } from './PatientMonitorModal';
import { PixelPatientStage, StageFeedbackToast } from './PixelPatientStage';

interface MedCasePlaySessionProps {
  scenario: MedCaseScenario;
  session: ActiveMedCaseSession;
  isLight: boolean;
  onUpdateSession: (
    updater: (prev: ActiveMedCaseSession) => ActiveMedCaseSession
  ) => void;
  onCompleteSession: (completedSession: ActiveMedCaseSession) => void;
  onExit: () => void;
}

type CanonicalStep = 'anamnesis' | 'exam' | 'tests' | 'diagnosis' | 'treatment';

const STEPS: Array<{
  id: CanonicalStep;
  stepNum: number;
  shortLabel: string;
  fullLabel: string;
  guideTitle: string;
  guideHint: string;
  icon: React.ReactNode;
}> = [
  {
    id: 'anamnesis',
    stepNum: 1,
    shortLabel: 'Öykü',
    fullLabel: 'Anamnez',
    guideTitle: 'Kritik öyküyü topla',
    guideHint: 'Gerekli soruları sor; hepsini sormak zorunda değilsin.',
    icon: <MessageSquareText className="w-3.5 h-3.5" />,
  },
  {
    id: 'exam',
    stepNum: 2,
    shortLabel: 'Muayene',
    fullLabel: 'Fizik Muayene',
    guideTitle: 'Hedefli sistem muayenesi',
    guideHint: 'Şüpheli sistemlere odaklan, patognomonik bulguyu yakala.',
    icon: <Stethoscope className="w-3.5 h-3.5" />,
  },
  {
    id: 'tests',
    stepNum: 3,
    shortLabel: 'Tetkik',
    fullLabel: 'Tetkik İstemi',
    guideTitle: 'Akılcı tetkik seç',
    guideHint: 'Gereksiz yavaş tetkikler zaman kaybettirir ve vitalleri bozar.',
    icon: <FlaskConical className="w-3.5 h-3.5" />,
  },
  {
    id: 'diagnosis',
    stepNum: 4,
    shortLabel: 'Tanı',
    fullLabel: 'Kesin Tanı',
    guideTitle: 'Kesin tanıyı koy',
    guideHint: 'Doğru tanı → 5. Adım Acil Müdahale’yi açar (yanlış: -6 stab).',
    icon: <Sparkles className="w-3.5 h-3.5" />,
  },
  {
    id: 'treatment',
    stepNum: 5,
    shortLabel: 'Tedavi',
    fullLabel: 'Acil Müdahale',
    guideTitle: 'İlk tercih müdahale • Son Adım',
    guideHint: 'Doğru tedavi hastayı stabilize eder ve vakayı tamamlar!',
    icon: <Syringe className="w-3.5 h-3.5" />,
  },
];

const MINI_ECG_PATHS: Record<EcgRhythmType, string> = {
  normal: 'M0 8 L7 8 L9.5 6.5 L12 8 L14 8 L15.5 10 L18 1.5 L20.5 12.2 L22.5 8 L25.5 8 L28 5.5 L30.5 8 L36 8',
  bradycardia: 'M0 8 L11 8 L13 6.8 L15 8 L17 8 L18.5 9.8 L20.5 1.8 L22.5 11.8 L24.5 8 L28 8 L30.5 5.8 L33 8 L36 8',
  tachycardia: 'M0 8 L3 8 L4.5 10 L6.5 2 L8.5 11.5 L10 8 L13 6 L15 8 L19 8 L20.5 10 L22.5 2 L24.5 11.5 L26 8 L29 6 L31 8 L36 8',
  svt: 'M0 8 L3 8 L5 1.5 L7 12 L9 8 L13 8 L15 1.5 L17 12 L19 8 L23 8 L25 1.5 L27 12 L29 8 L33 8 L35 1.5 L36 8',
  st_elevation: 'M0 9 L6 9 L8.5 7.5 L11 9 L13 9 L14.5 11 L17 1.8 L19 5.5 L25 5.2 Q28 4.2 31 9 L36 9',
  afib: 'M0 8 Q2 7 4 8.5 L6 2 L8 12 L10 8 Q13 9 16 7.5 Q19 8.5 21 8 L23 2 L25 12 L27 8 Q29 7 31 8.5 L33 2 L35 12 L36 8',
  hyperkalemia: 'M0 9 L6 9 L8.5 11.5 L12 3.5 L15.5 12.5 L18.5 9 L22.5 1 L26.5 9 L36 9',
  alternans: 'M0 8 L4 8 L6.5 2 L9 11.5 L11 8 L17 8 L19.5 5.5 L22 9.8 L24 8 L29 8 L31.5 2 L34 11.5 L36 8',
};

function normalizePhase(phase: MedCasePhase, diagnosisSolved: boolean): CanonicalStep {
  if (phase === 'decision') return diagnosisSolved ? 'treatment' : 'diagnosis';
  return phase;
}

export const MedCasePlaySession: React.FC<MedCasePlaySessionProps> = ({
  scenario,
  session,
  isLight,
  onUpdateSession,
  onCompleteSession,
  onExit,
}) => {
  const [monitorOpen, setMonitorOpen] = useState(false);
  const [fileOpen, setFileOpen] = useState(false);
  const [isExamining, setIsExamining] = useState(false);
  const [analyzingTestName, setAnalyzingTestName] = useState<string | null>(null);
  const [alarmBanner, setAlarmBanner] = useState<string | null>(null);
  const [previewEvent, setPreviewEvent] = useState<MedCaseTimelineEvent | null>(
    null
  );
  const [feedbackToast, setFeedbackToast] = useState<StageFeedbackToast | null>(
    null
  );
  // Live physiological bedside monitor micro-oscillation (HR ±1-2, SpO2 ±1 when <99)
  const [monitorTick, setMonitorTick] = useState(0);
  // Smooth animated vital readout when clinical vitals jump (e.g. SVT 192 -> 84!)
  const [displayedVitals, setDisplayedVitals] = useState<PatientVitals>(
    session.currentVitals
  );
  const [vitalFlashTone, setVitalFlashTone] = useState<'none' | 'improved' | 'worsened'>('none');

  const toastTimerRef = useRef<number | null>(null);
  const flashTimerRef = useRef<number | null>(null);
  const pendingTimersRef = useRef<number[]>([]);
  const prevVitalsRef = useRef<PatientVitals>(session.currentVitals);
  const completingRef = useRef<boolean>(false);

  const outcomeStatus = session.outcomeStatus || 'active';
  const activeStep = normalizePhase(session.phase, session.diagnosisSolved);
  const currentStepMeta =
    STEPS.find((s) => s.id === activeStep) || STEPS[0];
  const ageGroup = useMemo(
    () => getPatientAgeGroup(scenario.patientProfile.ageLabel),
    [scenario.patientProfile.ageLabel]
  );

  // Live bedside monitor beat oscillation (every 1.6s — authentic ER monitor pulse!)
  useEffect(() => {
    if (outcomeStatus === 'arrest') return;
    const id = window.setInterval(() => {
      setMonitorTick((t) => (t + 1) % 60);
    }, 1600);
    return () => window.clearInterval(id);
  }, [outcomeStatus]);

  // Smoothly interpolate monitor numbers whenever actual clinical vitals change (e.g. 192 -> 84!)
  useEffect(() => {
    const prev = prevVitalsRef.current;
    const next = session.currentVitals;
    const changed =
      prev.hr !== next.hr ||
      prev.sbp !== next.sbp ||
      prev.dbp !== next.dbp ||
      prev.spo2 !== next.spo2 ||
      prev.rr !== next.rr ||
      Math.abs(prev.temp - next.temp) >= 0.09 ||
      prev.gcs !== next.gcs;

    if (!changed) {
      setDisplayedVitals(next);
      return;
    }

    // Determine whether overall vital shift improved or worsened
    const dirs = (['hr', 'sbp', 'spo2', 'rr', 'gcs'] as const).map((k) =>
      getVitalTrendDirection(k, next[k], prev[k], ageGroup)
    );
    const worsenedCount = dirs.filter((d) => d === 'worsened').length;
    const improvedCount = dirs.filter((d) => d === 'improved').length;
    const flash: 'improved' | 'worsened' | 'none' =
      outcomeStatus === 'stabilized' || improvedCount > worsenedCount
        ? 'improved'
        : worsenedCount > 0
        ? 'worsened'
        : 'none';

    if (flash !== 'none') {
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      setVitalFlashTone(flash);
      flashTimerRef.current = window.setTimeout(() => {
        setVitalFlashTone('none');
      }, 2200);
    }

    const frames = 10;
    let step = 0;
    const intervalId = window.setInterval(() => {
      step += 1;
      const t = step / frames;
      const ease = 1 - Math.pow(1 - t, 3);
      if (step >= frames) {
        window.clearInterval(intervalId);
        setDisplayedVitals(next);
        prevVitalsRef.current = next;
      } else {
        setDisplayedVitals({
          hr: Math.round(prev.hr + (next.hr - prev.hr) * ease),
          sbp: Math.round(prev.sbp + (next.sbp - prev.sbp) * ease),
          dbp: Math.round(prev.dbp + (next.dbp - prev.dbp) * ease),
          spo2: Math.round(prev.spo2 + (next.spo2 - prev.spo2) * ease),
          rr: Math.round(prev.rr + (next.rr - prev.rr) * ease),
          temp: Number((prev.temp + (next.temp - prev.temp) * ease).toFixed(1)),
          gcs: Math.round(prev.gcs + (next.gcs - prev.gcs) * ease),
        });
      }
    }, 55);

    return () => {
      window.clearInterval(intervalId);
      prevVitalsRef.current = next;
    };
  }, [session.currentVitals, ageGroup, outcomeStatus]);

  // Compute live pulsating readout (real Philips/Mindray bedside oscillation)
  const liveMonitorVitals = useMemo<PatientVitals>(() => {
    if (outcomeStatus === 'arrest') {
      return { ...displayedVitals, hr: 0, sbp: 0, dbp: 0, rr: 0, spo2: Math.min(68, displayedVitals.spo2) };
    }
    const wave = [0, 1, -1, 1, 0, -1, 2, -1][monitorTick % 8];
    const isIrregular = scenario.ecgRhythm === 'afib';
    const hrOsc = isIrregular ? wave * 2 : wave === 2 ? 1 : wave;
    const liveHr = Math.min(230, Math.max(25, displayedVitals.hr + hrOsc));
    const spo2Osc =
      displayedVitals.spo2 < 99 && monitorTick % 4 === 2
        ? displayedVitals.spo2 > 60
          ? -1
          : 0
        : 0;
    const liveSpo2 = Math.min(100, Math.max(50, displayedVitals.spo2 + spo2Osc));
    return {
      ...displayedVitals,
      hr: liveHr,
      spo2: liveSpo2,
    };
  }, [displayedVitals, monitorTick, outcomeStatus, scenario.ecgRhythm]);

  const scheduleTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(() => {
      pendingTimersRef.current = pendingTimersRef.current.filter((t) => t !== id);
      fn();
    }, ms);
    pendingTimersRef.current.push(id);
    return id;
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      if (flashTimerRef.current) window.clearTimeout(flashTimerRef.current);
      for (const id of pendingTimersRef.current) window.clearTimeout(id);
      pendingTimersRef.current = [];
    };
  }, []);

  const showToast = (label: string, tone: StageFeedbackToast['tone']) => {
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    setFeedbackToast({ id: Date.now(), label, tone });
    toastTimerRef.current = window.setTimeout(() => {
      setFeedbackToast(null);
    }, 2100);
  };

  // Deterministic per-session shuffle
  const shuffleSeed = `${scenario.id}-${session.startedAtMs}`;
  const shuffledQuestions = useMemo(
    () => deterministicShuffle(scenario.anamnesisQuestions, `${shuffleSeed}-q`),
    [scenario.anamnesisQuestions, shuffleSeed]
  );
  const shuffledExams = useMemo(
    () => deterministicShuffle(scenario.physicalExams, `${shuffleSeed}-e`),
    [scenario.physicalExams, shuffleSeed]
  );
  const shuffledTests = useMemo(
    () => deterministicShuffle(scenario.diagnosticTests, `${shuffleSeed}-t`),
    [scenario.diagnosticTests, shuffleSeed]
  );
  const shuffledDiagnoses = useMemo(
    () => deterministicShuffle(scenario.diagnosisOptions, `${shuffleSeed}-dx`),
    [scenario.diagnosisOptions, shuffleSeed]
  );
  const shuffledTreatments = useMemo(
    () => deterministicShuffle(scenario.treatmentOptions, `${shuffleSeed}-tx`),
    [scenario.treatmentOptions, shuffleSeed]
  );

  const latestEvent =
    previewEvent || session.events[session.events.length - 1];
  const isAlarmState = Boolean(
    outcomeStatus === 'arrest' ||
      alarmBanner ||
      session.stability <= 15 ||
      latestEvent?.kind === 'treatment_alarm'
  );

  const cardSurface = isLight
    ? 'bg-white border-slate-200/95 text-slate-900 shadow-[0_3px_0_rgba(15,23,42,0.04)]'
    : 'bg-[#12192B] border-white/12 text-slate-100 shadow-[0_3px_0_rgba(0,0,0,0.35)]';

  const appendEvent = (
    cur: ActiveMedCaseSession,
    ev: Omit<MedCaseTimelineEvent, 'id' | 'simMinute'>,
    simMinute: number
  ): MedCaseTimelineEvent[] => [
    ...cur.events,
    {
      ...ev,
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      simMinute,
    },
  ];

  const handleAskQuestion = (qId: string) => {
    if (outcomeStatus !== 'active') return;
    const q = scenario.anamnesisQuestions.find((x) => x.id === qId);
    if (!q) return;
    if (session.askedQuestionIds.includes(qId)) {
      triggerHaptic('selection');
      setPreviewEvent({
        id: `preview-q-${q.id}`,
        simMinute: session.elapsedMinutes,
        kind: 'question',
        title: q.label,
        body: `"${q.patientReply}"`,
        subNote: q.clinicalNote,
      });
      return;
    }
    triggerHaptic(q.relevance === 'critical' ? 'success' : 'light');
    setAlarmBanner(null);
    setPreviewEvent(null);
    if (q.relevance === 'critical') {
      showToast('Kritik Öykü İpucu ✓', 'emerald');
    }
    onUpdateSession((prev) => {
      if (prev.askedQuestionIds.includes(q.id)) return prev;
      const nextMin = prev.elapsedMinutes + q.timeCostMin;
      const driftedVitals = applyTimeCourseVitalDrift(
        prev.currentVitals,
        scenario.initialVitals,
        scenario,
        prev.elapsedMinutes,
        nextMin,
        ageGroup
      );
      return {
        ...prev,
        elapsedMinutes: nextMin,
        currentVitals: driftedVitals,
        askedQuestionIds: [...prev.askedQuestionIds, q.id],
        events: appendEvent(
          prev,
          {
            kind: 'question',
            title: q.label,
            body: `"${q.patientReply}"`,
            subNote: q.clinicalNote,
            badge: q.relevance === 'critical' ? 'Kritik' : `+${q.timeCostMin}dk`,
          },
          nextMin
        ),
      };
    });
  };

  const handlePerformExam = (eId: string) => {
    if (outcomeStatus !== 'active') return;
    const ex = scenario.physicalExams.find((x) => x.id === eId);
    if (!ex) return;
    if (session.performedExamIds.includes(eId)) {
      triggerHaptic('selection');
      setPreviewEvent({
        id: `preview-e-${ex.id}`,
        simMinute: session.elapsedMinutes,
        kind: 'exam',
        title: `${ex.system}: ${ex.title}`,
        body: ex.finding,
      });
      return;
    }
    if (isExamining) return;
    triggerHaptic(ex.isPathognomonic ? 'success' : 'light');
    setAlarmBanner(null);
    setPreviewEvent(null);
    setIsExamining(true);

    scheduleTimer(() => {
      setIsExamining(false);
      if (ex.isPathognomonic) {
        showToast('Patognomonik Bulgu!', 'emerald');
      } else if (ex.relevance === 'critical') {
        showToast('Kritik Muayene ✓', 'cyan');
      }
      onUpdateSession((prev) => {
        if (prev.performedExamIds.includes(ex.id)) return prev;
        const nextMin = prev.elapsedMinutes + ex.timeCostMin;
        const driftedVitals = applyTimeCourseVitalDrift(
          prev.currentVitals,
          scenario.initialVitals,
          scenario,
          prev.elapsedMinutes,
          nextMin,
          ageGroup
        );
        return {
          ...prev,
          elapsedMinutes: nextMin,
          currentVitals: driftedVitals,
          performedExamIds: [...prev.performedExamIds, ex.id],
          events: appendEvent(
            prev,
            {
              kind: 'exam',
              title: `${ex.system}: ${ex.title}`,
              body: ex.finding,
              badge: ex.isPathognomonic ? 'Patognomonik' : `+${ex.timeCostMin}dk`,
            },
            nextMin
          ),
        };
      });
    }, 220);
  };

  const handleOrderTest = (tId: string) => {
    if (outcomeStatus !== 'active') return;
    const test = scenario.diagnosticTests.find((x) => x.id === tId);
    if (!test) return;
    if (session.orderedTestIds.includes(tId)) {
      triggerHaptic('selection');
      setPreviewEvent({
        id: `preview-t-${test.id}`,
        simMinute: session.elapsedMinutes,
        kind: 'test',
        title: test.name,
        body: test.resultSummary,
        subNote: test.abnormalHighlight || test.resultSummary,
      });
      return;
    }
    if (analyzingTestName) return;

    triggerHaptic('medium');
    setAlarmBanner(null);
    setPreviewEvent(null);
    setAnalyzingTestName(test.name);

    scheduleTimer(() => {
      setAnalyzingTestName(null);
      const delayDrop =
        test.relevance === 'unnecessary'
          ? -(
              test.stabilityImpactIfDelayed ||
              Math.min(12, Math.max(6, Math.round(test.timeCostMin * 0.7)))
            )
          : 0;

      if (delayDrop < 0) {
        triggerHaptic('warning');
        showToast(`Gereksiz Tetkik (${delayDrop} Stab)`, 'rose');
        setAlarmBanner(
          `Zaman kaybı! Gereksiz tetkik (${test.name}) stabiliteyi ${delayDrop} düşürdü ve vitalleri bozdu.`
        );
        scheduleTimer(() => setAlarmBanner(null), 3200);
      } else if (test.abnormalHighlight) {
        triggerHaptic('success');
        showToast('Anormal Tetkik Bulgusu ✓', 'cyan');
      }

      onUpdateSession((prev) => {
        if (prev.orderedTestIds.includes(test.id)) return prev;
        const nextMin = prev.elapsedMinutes + test.timeCostMin;
        // Workup delays floor at 10% so patient cannot unfairly arrest during testing
        const nextStability = clampStability(prev.stability + delayDrop, 10);
        const driftedVitals =
          delayDrop < 0
            ? applyDelayDeterioration(prev.currentVitals, ageGroup)
            : applyTimeCourseVitalDrift(
                prev.currentVitals,
                scenario.initialVitals,
                scenario,
                prev.elapsedMinutes,
                nextMin,
                ageGroup
              );

        return {
          ...prev,
          elapsedMinutes: nextMin,
          stability: nextStability,
          currentVitals: driftedVitals,
          orderedTestIds: [...prev.orderedTestIds, test.id],
          events: appendEvent(
            prev,
            {
              kind: 'test',
              title: test.name,
              body: test.resultSummary,
              subNote: test.abnormalHighlight || undefined,
              badge:
                test.relevance === 'unnecessary'
                  ? 'Gereksiz'
                  : `+${test.timeCostMin}dk`,
            },
            nextMin
          ),
        };
      });
    }, 300);
  };

  const handleGuessDiagnosis = (dxId: string) => {
    if (outcomeStatus !== 'active') return;
    if (session.diagnosisSolved || session.wrongDiagnosisIds.includes(dxId)) return;
    const dx = scenario.diagnosisOptions.find((x) => x.id === dxId);
    if (!dx) return;

    setPreviewEvent(null);
    if (dx.isCorrect) {
      triggerHaptic('success');
      setAlarmBanner(null);
      showToast('Kesin Tanı Doğrulandı ✓', 'emerald');
      onUpdateSession((prev) => {
        if (prev.diagnosisSolved) return prev;
        const nextMin = prev.elapsedMinutes + 1;
        return {
          ...prev,
          elapsedMinutes: nextMin,
          diagnosisSolved: true,
          phase: 'treatment',
          events: appendEvent(
            prev,
            {
              kind: 'diagnosis_correct',
              title: dx.title,
              body: `Kesin tanı doğrulandı: ${dx.title}. Şimdi son adımda ilk tercih acil müdahaleyi uygula!`,
              badge: 'Doğru',
            },
            nextMin
          ),
        };
      });
    } else {
      triggerHaptic('warning');
      showToast('Yanlış Tanı (-6 Stab)', 'amber');
      onUpdateSession((prev) => {
        if (prev.diagnosisSolved || prev.wrongDiagnosisIds.includes(dx.id)) return prev;
        const nextMin = prev.elapsedMinutes + 1;
        const nextStability = clampStability(prev.stability - 6, 10);
        return {
          ...prev,
          elapsedMinutes: nextMin,
          stability: nextStability,
          wrongDiagnosisIds: [...prev.wrongDiagnosisIds, dx.id],
          events: appendEvent(
            prev,
            {
              kind: 'diagnosis_wrong',
              title: dx.title,
              body: dx.clueIfWrong,
              badge: '-6 Stab',
            },
            nextMin
          ),
        };
      });
    }
  };

  const handleSelectTreatment = (txId: string) => {
    if (outcomeStatus !== 'active' || completingRef.current) return;
    const tx = scenario.treatmentOptions.find((x) => x.id === txId);
    if (!tx) return;
    if (
      session.triggeredContraindicatedIds.includes(txId) ||
      session.suboptimalTreatmentIds.includes(txId)
    ) {
      return;
    }

    setPreviewEvent(null);
    const preTreatmentVitals = { ...session.currentVitals };
    const nextVitals = applyVitalDelta(session.currentVitals, tx.vitalDelta);
    const nextStability = clampStability(session.stability + tx.stabilityDelta, 0);

    if (tx.outcome === 'contraindicated') {
      triggerHaptic('error');
      const arrested = nextStability <= 0;
      const codeBlue = nextStability <= 15;
      showToast(
        arrested
          ? 'MAVİ KOD • ARREST!'
          : codeBlue
          ? `MAVİ KOD! (${tx.stabilityDelta} Stab)`
          : `KONTRENDİKE! (${tx.stabilityDelta} Stab)`,
        'rose'
      );
      setAlarmBanner(
        arrested
          ? `MAVİ KOD • HASTA ARREST OLDU! ${tx.patientReaction}`
          : codeBlue
          ? `MAVİ KOD • KRİTİK! ${tx.patientReaction} Acil doğru müdahale şart!`
          : `KIRMIZI BAYRAK! ${tx.patientReaction}`
      );
      onUpdateSession((prev) => {
        if (prev.triggeredContraindicatedIds.includes(tx.id)) return prev;
        const nMin = prev.elapsedMinutes + 1;
        const nVit = applyVitalDelta(prev.currentVitals, tx.vitalDelta);
        const nStab = clampStability(prev.stability + tx.stabilityDelta, 0);
        const isArrest = nStab <= 0;
        return {
          ...prev,
          elapsedMinutes: nMin,
          stability: nStab,
          currentVitals: nVit,
          lastVitalSnapshot: { ...prev.currentVitals },
          lastVitalChangedAtMs: Date.now(),
          outcomeStatus: isArrest ? 'arrest' : 'active',
          triggeredContraindicatedIds: [...prev.triggeredContraindicatedIds, tx.id],
          events: appendEvent(
            prev,
            {
              kind: 'treatment_alarm',
              title: tx.title,
              body: `${tx.patientReaction} — ${tx.explanation}`,
              badge: isArrest ? 'ARREST' : `${tx.stabilityDelta} Stab`,
            },
            nMin
          ),
        };
      });
      return;
    }

    if (tx.outcome === 'suboptimal') {
      triggerHaptic('warning');
      const arrested = nextStability <= 0;
      const codeBlue = nextStability <= 15;
      showToast(
        arrested
          ? 'MAVİ KOD • ARREST!'
          : codeBlue
          ? `MAVİ KOD! (${tx.stabilityDelta})`
          : `Yetersiz Müdahale (${tx.stabilityDelta})`,
        codeBlue || arrested ? 'rose' : 'amber'
      );
      setAlarmBanner(
        arrested
          ? `MAVİ KOD • HASTA ARREST OLDU! ${tx.patientReaction}`
          : codeBlue
          ? `MAVİ KOD • KRİTİK! ${tx.patientReaction}`
          : `Yetersiz tedavi: ${tx.patientReaction}`
      );
      onUpdateSession((prev) => {
        if (prev.suboptimalTreatmentIds.includes(tx.id)) return prev;
        const nMin = prev.elapsedMinutes + 1;
        const nVit = applyVitalDelta(prev.currentVitals, tx.vitalDelta);
        const nStab = clampStability(prev.stability + tx.stabilityDelta, 0);
        const isArrest = nStab <= 0;
        return {
          ...prev,
          elapsedMinutes: nMin,
          stability: nStab,
          currentVitals: nVit,
          lastVitalSnapshot: { ...prev.currentVitals },
          lastVitalChangedAtMs: Date.now(),
          outcomeStatus: isArrest ? 'arrest' : 'active',
          suboptimalTreatmentIds: [...prev.suboptimalTreatmentIds, tx.id],
          events: appendEvent(
            prev,
            {
              kind: 'treatment_suboptimal',
              title: tx.title,
              body: `${tx.patientReaction} — ${tx.explanation}`,
              badge: isArrest ? 'ARREST' : `${tx.stabilityDelta} Stab`,
            },
            nMin
          ),
        };
      });
      return;
    }

    // OPTIMAL TREATMENT -> Show LIVE Vitals Stabilization Response inside the clinical room!
    triggerHaptic('success');
    setAlarmBanner(null);
    showToast('Hasta Stabilize Oldu! ✓', 'emerald');
    onUpdateSession((prev) => {
      if (prev.outcomeStatus === 'stabilized') return prev;
      const nMin = prev.elapsedMinutes + 1;
      const nVit = applyVitalDelta(prev.currentVitals, tx.vitalDelta);
      const nStab = clampStability(prev.stability + tx.stabilityDelta, 0);
      return {
        ...prev,
        elapsedMinutes: nMin,
        stability: nStab,
        currentVitals: nVit,
        lastVitalSnapshot: preTreatmentVitals,
        lastVitalChangedAtMs: Date.now(),
        finalTreatmentId: tx.id,
        outcomeStatus: 'stabilized',
        events: appendEvent(
          prev,
          {
            kind: 'treatment_optimal',
            title: tx.title,
            body: tx.patientReaction,
            subNote: tx.explanation,
            badge: `+${tx.stabilityDelta} Stab`,
          },
          nMin
        ),
      };
    });
  };

  const handleFinishToDebrief = () => {
    if (completingRef.current) return;
    completingRef.current = true;
    triggerHaptic('medium');
    onCompleteSession(session);
  };

  const setStep = (step: CanonicalStep) => {
    if (outcomeStatus !== 'active') return;
    if (step === 'treatment' && !session.diagnosisSolved) {
      triggerHaptic('warning');
      showToast('Önce 4. Adım: Kesin Tanı’yı koy!', 'amber');
      onUpdateSession((prev) => ({ ...prev, phase: 'diagnosis' }));
      return;
    }
    triggerHaptic('selection');
    onUpdateSession((prev) => ({ ...prev, phase: step }));
  };

  const stabilityState =
    outcomeStatus === 'arrest' || session.stability < 45
      ? {
          label: outcomeStatus === 'arrest' ? 'ARREST' : 'KRİTİK',
          pill: isLight
            ? 'bg-rose-100 text-rose-700 border-rose-300'
            : 'bg-rose-500/20 text-rose-300 border-rose-400/40',
        }
      : session.stability >= 75
      ? {
          label: 'STABİL',
          pill: isLight
            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
            : 'bg-emerald-500/15 text-emerald-300 border-emerald-400/35',
        }
      : {
          label: 'DİKKAT',
          pill: isLight
            ? 'bg-amber-50 text-amber-800 border-amber-300'
            : 'bg-amber-500/15 text-amber-300 border-amber-400/35',
        };

  const liveEcgRhythm = resolveLiveEcgRhythm(
    scenario.ecgRhythm,
    liveMonitorVitals.hr,
    ageGroup
  );
  const ecgColor =
    outcomeStatus === 'arrest'
      ? '#FB7185'
      : outcomeStatus === 'stabilized'
      ? '#34D399'
      : isAlarmState ||
        getVitalSeverity('hr', liveMonitorVitals.hr, ageGroup) === 'critical' ||
        liveEcgRhythm === 'st_elevation' ||
        liveEcgRhythm === 'hyperkalemia'
      ? '#FB7185'
      : getVitalSeverity('hr', liveMonitorVitals.hr, ageGroup) === 'warning' ||
        liveEcgRhythm === 'afib' ||
        liveEcgRhythm === 'svt'
      ? '#FBBF24'
      : '#34D399';
  const miniEcgPath =
    outcomeStatus === 'arrest'
      ? 'M0 8 L36 8'
      : MINI_ECG_PATHS[liveEcgRhythm] || MINI_ECG_PATHS.normal;
  const ecgDurationSec = Math.max(
    0.52,
    Math.min(2.2, 60 / Math.max(35, liveMonitorVitals.hr || 60))
  );

  const oledVitalText = (sev: 'normal' | 'warning' | 'critical') =>
    sev === 'critical'
      ? 'text-rose-400'
      : sev === 'warning'
      ? 'text-amber-300'
      : 'text-emerald-300';

  const trendBadge = (key: keyof PatientVitals) => {
    const cur = session.currentVitals[key];
    const init = scenario.initialVitals[key];
    const diff = cur - init;
    if (Math.abs(diff) < 0.2) return null;
    const dir = getVitalTrendDirection(key, cur, init, ageGroup);
    const arrow = diff > 0 ? '▲' : '▼';
    const cls =
      dir === 'improved'
        ? 'text-emerald-400'
        : dir === 'worsened'
        ? 'text-rose-400'
        : 'text-slate-400';
    return <span className={`text-[9px] ml-0.5 ${cls}`}>{arrow}</span>;
  };

  const stepBadge = (step: CanonicalStep): string | null => {
    if (step === 'anamnesis' && session.askedQuestionIds.length > 0) {
      return `${session.askedQuestionIds.length}`;
    }
    if (step === 'exam' && session.performedExamIds.length > 0) {
      return `${session.performedExamIds.length}`;
    }
    if (step === 'tests' && session.orderedTestIds.length > 0) {
      return `${session.orderedTestIds.length}`;
    }
    if (step === 'diagnosis' && session.diagnosisSolved) {
      return '✓';
    }
    if (step === 'treatment' && outcomeStatus === 'stabilized') {
      return '✓';
    }
    return null;
  };

  const testIcon = (category: string) => {
    if (category === 'Görüntüleme') return <ScanLine className="w-3.5 h-3.5 text-cyan-500 shrink-0" />;
    if (category === 'EKG / Monitör') return <Activity className="w-3.5 h-3.5 text-emerald-500 shrink-0" />;
    return <FlaskConical className="w-3.5 h-3.5 text-blue-500 shrink-0" />;
  };

  const collectedWorkupCount =
    session.askedQuestionIds.length +
    session.performedExamIds.length +
    session.orderedTestIds.length;

  // Compute clean before -> after vital deltas for the Live Clinical Response card
  const outcomeDeltaChips = useMemo(() => {
    if (outcomeStatus === 'active') return [];
    const before = session.lastVitalSnapshot || scenario.initialVitals;
    const after = session.currentVitals;
    const items: Array<{ label: string; before: string; after: string; tone: 'emerald' | 'rose' | 'slate' }> = [];

    if (before.hr !== after.hr) {
      const dir = getVitalTrendDirection('hr', after.hr, before.hr, ageGroup);
      items.push({
        label: 'Nabız (KTA)',
        before: `${before.hr}`,
        after: `${after.hr}/dk`,
        tone: dir === 'improved' ? 'emerald' : dir === 'worsened' ? 'rose' : 'slate',
      });
    }
    if (before.sbp !== after.sbp || before.dbp !== after.dbp) {
      const dir = getVitalTrendDirection('sbp', after.sbp, before.sbp, ageGroup);
      items.push({
        label: 'Tansiyon',
        before: `${before.sbp}/${before.dbp}`,
        after: `${after.sbp}/${after.dbp}`,
        tone: dir === 'improved' ? 'emerald' : dir === 'worsened' ? 'rose' : 'slate',
      });
    }
    if (before.spo2 !== after.spo2) {
      const dir = getVitalTrendDirection('spo2', after.spo2, before.spo2, ageGroup);
      items.push({
        label: 'SpO₂',
        before: `%${before.spo2}`,
        after: `%${after.spo2}`,
        tone: dir === 'improved' ? 'emerald' : dir === 'worsened' ? 'rose' : 'slate',
      });
    }
    if (before.rr !== after.rr) {
      const dir = getVitalTrendDirection('rr', after.rr, before.rr, ageGroup);
      items.push({
        label: 'Solunum',
        before: `${before.rr}`,
        after: `${after.rr}/dk`,
        tone: dir === 'improved' ? 'emerald' : dir === 'worsened' ? 'rose' : 'slate',
      });
    }
    if (Math.abs(before.temp - after.temp) >= 0.1) {
      const dir = getVitalTrendDirection('temp', after.temp, before.temp, ageGroup);
      items.push({
        label: 'Ateş',
        before: `${before.temp.toFixed(1)}°`,
        after: `${after.temp.toFixed(1)}°C`,
        tone: dir === 'improved' ? 'emerald' : dir === 'worsened' ? 'rose' : 'slate',
      });
    }
    if (before.gcs !== after.gcs) {
      const dir = getVitalTrendDirection('gcs', after.gcs, before.gcs, ageGroup);
      items.push({
        label: 'GKS',
        before: `${before.gcs}`,
        after: `${after.gcs}/15`,
        tone: dir === 'improved' ? 'emerald' : dir === 'worsened' ? 'rose' : 'slate',
      });
    }
    return items;
  }, [outcomeStatus, session.lastVitalSnapshot, scenario.initialVitals, session.currentVitals, ageGroup]);

  const finalTx = scenario.treatmentOptions.find(
    (t) => t.id === session.finalTreatmentId
  );

  return (
    <div className="space-y-2.5 pb-6">
      {/* Unified Clinical Top Console + Single Authoritative Live OLED Bedside Monitor */}
      <div className={`rounded-3xl border-2 overflow-hidden ${cardSurface}`}>
        {/* Row 1: Back | Step X/5 | Stability | Clock | EHR File */}
        <div className="px-2.5 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => {
                triggerHaptic('light');
                onExit();
              }}
              aria-label="Triyaja Dön"
              className={`game-tactile w-8 h-8 rounded-xl border border-b-2 inline-flex items-center justify-center shrink-0 ${
                isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                  : 'bg-white/8 border-white/12 text-slate-200 hover:bg-white/12'
              }`}
            >
              <ArrowLeft className="w-4 h-4" />
            </button>

            <div className="min-w-0">
              <div className="text-[10px] font-black uppercase tracking-wider opacity-60 leading-none">
                {outcomeStatus === 'stabilized'
                  ? 'Vaka Tamamlandı'
                  : outcomeStatus === 'arrest'
                  ? 'Mavi Kod • Sonuç'
                  : `Adım ${currentStepMeta.stepNum}/5`}
              </div>
              <div className="text-xs font-extrabold truncate leading-tight mt-0.5">
                {outcomeStatus === 'stabilized'
                  ? 'Stabilize ✓'
                  : outcomeStatus === 'arrest'
                  ? 'Mavi Kod'
                  : currentStepMeta.fullLabel}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Live Stability Pill */}
            <span
              className={`h-8 px-2 rounded-xl border text-[10.5px] font-extrabold tabular-nums inline-flex items-center gap-1 ${stabilityState.pill}`}
            >
              <HeartPulse
                className="w-3.5 h-3.5 shrink-0"
                style={
                  outcomeStatus !== 'arrest'
                    ? {
                        animation: `pulse ${Math.max(0.45, 60 / Math.max(40, liveMonitorVitals.hr)).toFixed(2)}s ease-in-out infinite`,
                      }
                    : undefined
                }
              />
              <span>%{session.stability}</span>
            </span>

            {/* Simulated Clock */}
            <span
              className={`h-8 px-2 rounded-xl border font-mono text-[10.5px] font-extrabold tabular-nums inline-flex items-center gap-1 ${
                isLight
                  ? 'bg-slate-50 border-slate-200 text-slate-600'
                  : 'bg-white/6 border-white/10 text-slate-300'
              }`}
            >
              <Clock className="w-3 h-3 opacity-70" />
              <span>{String(session.elapsedMinutes).padStart(2, '0')}dk</span>
            </span>

            {/* Structured EHR Patient File Button */}
            <button
              type="button"
              onClick={() => {
                triggerHaptic('selection');
                setFileOpen(true);
              }}
              aria-label="Hasta Dosyası"
              className={`game-tactile h-8 px-2 rounded-xl border border-b-2 text-[10.5px] font-extrabold inline-flex items-center gap-1 ${
                isLight
                  ? 'bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100/70'
                  : 'bg-blue-500/15 border-blue-400/35 text-blue-200 hover:bg-blue-500/25'
              }`}
            >
              <ClipboardList className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Dosya</span>
              {collectedWorkupCount > 0 && (
                <span className="px-1 rounded bg-blue-600 text-white text-[9px] font-black tabular-nums">
                  {collectedWorkupCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Row 2: Crisp 5-Segment Clinical Progress Rail */}
        <div className="px-2.5 pb-2 grid grid-cols-5 gap-1">
          {STEPS.map((st) => {
            const done =
              (st.id === 'anamnesis' && session.askedQuestionIds.length > 0) ||
              (st.id === 'exam' && session.performedExamIds.length > 0) ||
              (st.id === 'tests' && session.orderedTestIds.length > 0) ||
              (st.id === 'diagnosis' && session.diagnosisSolved) ||
              (st.id === 'treatment' && outcomeStatus === 'stabilized');
            const isCurrent = activeStep === st.id && outcomeStatus === 'active';
            return (
              <div
                key={st.id}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  outcomeStatus === 'arrest' && st.id === 'treatment'
                    ? 'bg-rose-500'
                    : done
                    ? 'bg-emerald-500'
                    : isCurrent
                    ? 'bg-blue-600'
                    : isLight
                    ? 'bg-slate-200'
                    : 'bg-white/10'
                }`}
              />
            );
          })}
        </div>

        {/* Row 3: Single Authoritative Live ICU OLED Monitor Strip (Animated ECG + Pulsing Live Vitals!) */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            setMonitorOpen(true);
          }}
          aria-label="Tam Hasta Monitörünü Aç"
          className={`w-full px-2.5 py-2 bg-[#09111F] border-t flex items-center justify-between gap-1.5 font-mono text-[10.5px] font-extrabold tabular-nums transition-all duration-300 ${
            vitalFlashTone === 'improved'
              ? 'border-emerald-400/80 shadow-[inset_0_0_24px_rgba(16,185,129,0.28)]'
              : vitalFlashTone === 'worsened'
              ? 'border-rose-500/80 shadow-[inset_0_0_24px_rgba(244,63,94,0.3)]'
              : 'border-slate-800/90'
          }`}
        >
          {/* Live Animated Mini-ECG + Pulsing HR */}
          <span className="inline-flex items-center gap-1.5 shrink-0">
            <svg
              width="30"
              height="13"
              viewBox="0 0 36 14"
              className="shrink-0 overflow-visible"
              aria-hidden="true"
            >
              <path
                d={miniEcgPath}
                fill="none"
                stroke={ecgColor}
                strokeOpacity="0.3"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {outcomeStatus !== 'arrest' && (
                <path
                  d={miniEcgPath}
                  fill="none"
                  stroke={ecgColor}
                  strokeWidth="1.9"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeDasharray="24 28"
                >
                  <animate
                    attributeName="stroke-dashoffset"
                    from="52"
                    to="0"
                    dur={`${ecgDurationSec.toFixed(2)}s`}
                    repeatCount="indefinite"
                  />
                </path>
              )}
            </svg>
            <span
              className={oledVitalText(
                outcomeStatus === 'arrest'
                  ? 'critical'
                  : getVitalSeverity('hr', liveMonitorVitals.hr, ageGroup)
              )}
            >
              KTA {liveMonitorVitals.hr}
              {trendBadge('hr')}
            </span>
          </span>

          <span className="text-slate-700">|</span>

          <span
            className={oledVitalText(
              outcomeStatus === 'arrest' ||
                getVitalSeverity('sbp', liveMonitorVitals.sbp, ageGroup) === 'critical' ||
                getVitalSeverity('dbp', liveMonitorVitals.dbp, ageGroup) === 'critical'
                ? 'critical'
                : getVitalSeverity('sbp', liveMonitorVitals.sbp, ageGroup) === 'warning' ||
                  getVitalSeverity('dbp', liveMonitorVitals.dbp, ageGroup) === 'warning'
                ? 'warning'
                : 'normal'
            )}
          >
            TA {liveMonitorVitals.sbp}/{liveMonitorVitals.dbp}
            {trendBadge('sbp')}
          </span>

          <span className="text-slate-700">|</span>

          <span
            className={oledVitalText(
              getVitalSeverity('spo2', liveMonitorVitals.spo2, ageGroup)
            )}
          >
            O₂ %{liveMonitorVitals.spo2}
            {trendBadge('spo2')}
          </span>

          <span className="text-slate-700 hidden xs:inline">|</span>

          <span
            className={`hidden xs:inline ${oledVitalText(
              liveMonitorVitals.gcs < 15
                ? getVitalSeverity('gcs', liveMonitorVitals.gcs, ageGroup)
                : getVitalSeverity('temp', liveMonitorVitals.temp, ageGroup)
            )}`}
          >
            {liveMonitorVitals.gcs < 15
              ? `GKS ${liveMonitorVitals.gcs}`
              : `${liveMonitorVitals.temp.toFixed(1)}°`}
          </span>

          <Activity className="w-3.5 h-3.5 text-slate-400 shrink-0" />
        </button>
      </div>

      {/* Centerpiece: Cozy 3/4 Pixel Art Patient Stage (Clean, Zero Duplicate Overlays!) */}
      <PixelPatientStage
        scenario={scenario}
        phase={activeStep}
        currentVitals={liveMonitorVitals}
        stability={session.stability}
        diagnosisSolved={session.diagnosisSolved}
        outcomeStatus={outcomeStatus}
        isLight={isLight}
        alarmActive={isAlarmState}
        isExamining={isExamining}
        isAnalyzingTest={Boolean(analyzingTestName)}
        analyzingTestLabel={analyzingTestName}
        feedbackToast={feedbackToast}
        latestEvent={latestEvent}
      />

      {/* Transient Red-Flag Clinical Alarm */}
      {alarmBanner && outcomeStatus === 'active' && (
        <div className="rounded-2xl bg-rose-600 border-2 border-rose-400 text-white px-3 py-2 text-xs font-extrabold flex items-center gap-2 shadow-md">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span className="leading-snug">{alarmBanner}</span>
        </div>
      )}

      {/* LIVE CLINICAL RESPONSE CARD (Shown after Stabilization or Mavi Kod Arrest — Before Debrief!) */}
      {outcomeStatus !== 'active' ? (
        <div
          className={`rounded-3xl border-2 p-4 space-y-3.5 ${
            outcomeStatus === 'stabilized'
              ? isLight
                ? 'bg-emerald-50/90 border-emerald-300 text-emerald-950'
                : 'bg-emerald-950/55 border-emerald-500/45 text-emerald-50'
              : isLight
              ? 'bg-rose-50/95 border-rose-300 text-rose-950'
              : 'bg-rose-950/60 border-rose-500/45 text-rose-50'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <div
              className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 text-white shadow-sm ${
                outcomeStatus === 'stabilized' ? 'bg-emerald-600' : 'bg-rose-600'
              }`}
            >
              {outcomeStatus === 'stabilized' ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[10.5px] font-black uppercase tracking-wider opacity-75">
                {outcomeStatus === 'stabilized'
                  ? 'Klinik Yanıt • Hasta Stabilize Oldu'
                  : 'Mavi Kod • Kardiyak Arrest'}
              </div>
              <h3 className="text-sm font-extrabold leading-snug mt-0.5">
                {outcomeStatus === 'stabilized'
                  ? finalTx?.title || scenario.tusDebrief.firstLineManagement
                  : 'Kritik hemodinamik çöküş — Resüsitasyon başlatıldı'}
              </h3>
            </div>
          </div>

          {/* Live Before -> After Monitor Vital Deltas */}
          {outcomeDeltaChips.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {outcomeDeltaChips.map((item) => (
                <div
                  key={item.label}
                  className={`rounded-2xl border px-2.5 py-2 ${
                    item.tone === 'emerald'
                      ? isLight
                        ? 'bg-white border-emerald-200'
                        : 'bg-[#0C1822] border-emerald-500/35'
                      : item.tone === 'rose'
                      ? isLight
                        ? 'bg-white border-rose-200'
                        : 'bg-[#1D1018] border-rose-500/35'
                      : isLight
                      ? 'bg-white border-slate-200'
                      : 'bg-white/5 border-white/10'
                  }`}
                >
                  <div className="text-[9.5px] font-extrabold uppercase opacity-65">
                    {item.label}
                  </div>
                  <div className="text-xs font-mono font-black tabular-nums mt-0.5 flex items-center gap-1">
                    <span className="opacity-55 line-through">{item.before}</span>
                    <span className="opacity-40">→</span>
                    <span
                      className={
                        item.tone === 'emerald'
                          ? isLight
                            ? 'text-emerald-700'
                            : 'text-emerald-300'
                          : item.tone === 'rose'
                          ? isLight
                            ? 'text-rose-700'
                            : 'text-rose-300'
                          : ''
                      }
                    >
                      {item.after}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          <p className="text-xs font-semibold leading-relaxed opacity-90">
            {outcomeStatus === 'stabilized'
              ? finalTx?.explanation || scenario.tusDebrief.firstLineManagement
              : scenario.tusDebrief.redFlagContraindication}
          </p>

          <button
            type="button"
            onClick={handleFinishToDebrief}
            className={`game-tactile w-full h-12 rounded-2xl border-b-[4px] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-md ${
              outcomeStatus === 'stabilized'
                ? 'bg-emerald-600 hover:bg-emerald-500 border-emerald-800'
                : 'bg-rose-600 hover:bg-rose-500 border-rose-800'
            }`}
          >
            <span>Vaka Karnesini & TUS Özetini Gör</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <>
          {/* Crystal-Clear 5-Step Segmented Phase Bar (Öykü -> Muayene -> Tetkik -> Tanı -> Tedavi) */}
          <div
            className={`grid grid-cols-5 gap-1 rounded-2xl p-1 border ${
              isLight
                ? 'bg-slate-200/75 border-slate-200/90'
                : 'bg-white/[0.05] border-white/10'
            }`}
          >
            {STEPS.map((st) => {
              const active = activeStep === st.id;
              const badge = stepBadge(st.id);
              const locked = st.id === 'treatment' && !session.diagnosisSolved;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStep(st.id)}
                  className={`game-tactile h-10 rounded-xl text-[10.5px] font-extrabold flex flex-col items-center justify-center leading-none gap-0.5 px-0.5 transition ${
                    active
                      ? 'bg-blue-600 border-b-[3px] border-blue-800 text-white shadow-xs'
                      : locked
                      ? isLight
                        ? 'text-slate-400 hover:bg-white/40'
                        : 'text-slate-500 hover:bg-white/5'
                      : isLight
                      ? 'text-slate-700 hover:bg-white/75'
                      : 'text-slate-300 hover:bg-white/8'
                  }`}
                >
                  <span className="inline-flex items-center gap-0.5">
                    {locked ? (
                      <Lock className="w-2.5 h-2.5 opacity-75" />
                    ) : (
                      <span className="opacity-75 text-[9.5px]">{st.stepNum}.</span>
                    )}
                    <span className="truncate">{st.shortLabel}</span>
                  </span>
                  {badge && (
                    <span
                      className={`px-1 rounded text-[8.5px] font-black leading-tight ${
                        active
                          ? 'bg-white/25 text-white'
                          : badge === '✓'
                          ? 'bg-emerald-500/20 text-emerald-600'
                          : isLight
                          ? 'bg-slate-300/90 text-slate-700'
                          : 'bg-white/12 text-slate-300'
                      }`}
                    >
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Focused Single-Phase Clinical Action Deck */}
          <div className={`rounded-3xl border-2 p-3 space-y-2.5 ${cardSurface}`}>
            {/* Compact 1-Line Step Objective Bar (Eliminates Uncertainty!) */}
            <div
              className={`rounded-2xl px-3 py-2 flex items-center justify-between gap-2 text-[11px] ${
                isLight ? 'bg-slate-50 border border-slate-200/80' : 'bg-white/[0.04] border border-white/8'
              }`}
            >
              <div className="min-w-0">
                <div className="font-extrabold leading-tight">
                  {currentStepMeta.stepNum}. {currentStepMeta.guideTitle}
                </div>
                <div className="text-[10.5px] opacity-70 leading-snug mt-0.5">
                  {currentStepMeta.guideHint}
                </div>
              </div>
              {activeStep === 'diagnosis' && session.diagnosisSolved && (
                <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-black shrink-0">
                  TAMAM ✓
                </span>
              )}
            </div>

            {/* STEP 1: ANAMNESIS */}
            {activeStep === 'anamnesis' && (
              <>
                <div className="space-y-1.5">
                  {shuffledQuestions.map((q) => {
                    const asked = session.askedQuestionIds.includes(q.id);
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => handleAskQuestion(q.id)}
                        className={`game-tactile w-full rounded-2xl border border-b-[3px] px-3 py-2.5 text-left text-xs font-bold space-y-1 ${
                          asked
                            ? isLight
                              ? 'bg-emerald-50/85 border-emerald-200 text-emerald-900'
                              : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-100'
                            : isLight
                            ? 'bg-slate-50/90 border-slate-200/95 hover:border-blue-400 hover:bg-blue-50/50 text-slate-800'
                            : 'bg-white/[0.04] border-white/12 hover:border-blue-400 text-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="leading-snug">{q.label}</span>
                          {asked ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
                          ) : (
                            <span
                              className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono font-extrabold shrink-0 ${
                                isLight
                                  ? 'bg-white border border-slate-200 text-slate-500'
                                  : 'bg-white/8 text-slate-400'
                              }`}
                            >
                              +{q.timeCostMin}dk
                            </span>
                          )}
                        </div>
                        {asked && (
                          <p className="text-[11px] font-medium leading-snug opacity-85">
                            “{q.patientReply}”
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setStep('exam')}
                  className="game-tactile w-full h-11 rounded-2xl bg-blue-600 hover:bg-blue-500 border-b-[3px] border-blue-800 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1"
                >
                  <span>2. Fizik Muayeneye Geç</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}

            {/* STEP 2: PHYSICAL EXAM */}
            {activeStep === 'exam' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {shuffledExams.map((ex) => {
                    const done = session.performedExamIds.includes(ex.id);
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        disabled={!done && isExamining}
                        onClick={() => handlePerformExam(ex.id)}
                        className={`game-tactile rounded-2xl border border-b-[3px] p-2.5 text-left text-xs font-bold flex flex-col justify-between gap-1.5 ${
                          done
                            ? isLight
                              ? 'bg-emerald-50/85 border-emerald-200 text-emerald-900 col-span-2'
                              : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-100 col-span-2'
                            : isLight
                            ? 'bg-slate-50/90 border-slate-200/95 hover:border-indigo-400 hover:bg-indigo-50/40 text-slate-800'
                            : 'bg-white/[0.04] border-white/12 hover:border-indigo-400 text-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`text-[9.5px] font-extrabold uppercase tracking-wide inline-flex items-center gap-1 truncate ${
                              isLight ? 'text-indigo-700' : 'text-indigo-300'
                            }`}
                          >
                            <Stethoscope className="w-3 h-3 shrink-0" />
                            <span className="truncate">{ex.system}</span>
                          </span>
                          {done ? (
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                          ) : (
                            <span className="text-[9.5px] font-mono opacity-60 shrink-0">
                              +{ex.timeCostMin}dk
                            </span>
                          )}
                        </div>
                        <span className="leading-snug text-[11.5px]">{ex.title}</span>
                        {done && (
                          <p className="text-[11px] font-medium leading-snug opacity-90">
                            {ex.finding}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setStep('tests')}
                  className="game-tactile w-full h-11 rounded-2xl bg-blue-600 hover:bg-blue-500 border-b-[3px] border-blue-800 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1"
                >
                  <span>3. Tetkik İstemine Geç</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}

            {/* STEP 3: DIAGNOSTIC TESTS */}
            {activeStep === 'tests' && (
              <>
                <div className="grid grid-cols-2 gap-2">
                  {shuffledTests.map((t) => {
                    const ordered = session.orderedTestIds.includes(t.id);
                    return (
                      <button
                        key={t.id}
                        type="button"
                        disabled={!ordered && Boolean(analyzingTestName)}
                        onClick={() => handleOrderTest(t.id)}
                        className={`game-tactile rounded-2xl border border-b-[3px] p-2.5 text-left text-xs font-bold flex flex-col justify-between gap-1.5 ${
                          ordered
                            ? t.relevance === 'unnecessary'
                              ? isLight
                                ? 'bg-rose-50/85 border-rose-200 text-rose-900 col-span-2'
                                : 'bg-rose-500/12 border-rose-500/35 text-rose-100 col-span-2'
                              : isLight
                              ? 'bg-emerald-50/85 border-emerald-200 text-emerald-900 col-span-2'
                              : 'bg-emerald-500/12 border-emerald-500/35 text-emerald-100 col-span-2'
                            : isLight
                            ? 'bg-slate-50/90 border-slate-200/95 hover:border-cyan-500 hover:bg-cyan-50/40 text-slate-800'
                            : 'bg-white/[0.04] border-white/12 hover:border-cyan-400 text-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-[9.5px] font-extrabold uppercase tracking-wide opacity-70 inline-flex items-center gap-1 truncate">
                            {testIcon(t.category)}
                            <span className="truncate">{t.category}</span>
                          </span>
                          {ordered ? (
                            <CheckCircle2
                              className={`w-3.5 h-3.5 shrink-0 ${
                                t.relevance === 'unnecessary'
                                  ? 'text-rose-500'
                                  : 'text-emerald-500'
                              }`}
                            />
                          ) : (
                            <span
                              className={`px-1 py-0.5 rounded text-[9.5px] font-mono font-extrabold shrink-0 ${
                                isLight
                                  ? 'bg-blue-50 text-blue-700'
                                  : 'bg-blue-500/15 text-blue-300'
                              }`}
                            >
                              +{t.timeCostMin}dk
                            </span>
                          )}
                        </div>
                        <span className="leading-snug text-[11.5px]">{t.name}</span>
                        {ordered && (
                          <p className="text-[11px] font-medium leading-snug opacity-90">
                            {t.resultSummary}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setStep('diagnosis')}
                  className="game-tactile w-full h-11 rounded-2xl bg-blue-600 hover:bg-blue-500 border-b-[3px] border-blue-800 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1"
                >
                  <span>4. Kesin Tanıya Geç</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}

            {/* STEP 4: DEFINITIVE DIAGNOSIS */}
            {activeStep === 'diagnosis' && (
              <div className="space-y-2">
                {session.diagnosisSolved ? (
                  <>
                    <div className="rounded-2xl bg-emerald-600 border border-b-[3px] border-emerald-800 text-white px-3.5 py-3 text-xs font-extrabold flex items-center justify-between gap-2 shadow-sm">
                      <span>
                        {scenario.diagnosisOptions.find((d) => d.isCorrect)?.title}
                      </span>
                      <CheckCircle2 className="w-4.5 h-4.5 shrink-0" />
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep('treatment')}
                      className="game-tactile w-full h-11 rounded-2xl bg-blue-600 hover:bg-blue-500 border-b-[3px] border-blue-800 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1"
                    >
                      <span>5. Acil Müdahaleye Geç (Son Adım)</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </>
                ) : (
                  <div className="space-y-1.5">
                    {shuffledDiagnoses.map((dx) => {
                      const isWrong = session.wrongDiagnosisIds.includes(dx.id);
                      return (
                        <button
                          key={dx.id}
                          type="button"
                          disabled={isWrong}
                          onClick={() => handleGuessDiagnosis(dx.id)}
                          className={`game-tactile w-full rounded-2xl border border-b-[3px] px-3 py-2.5 text-left text-xs font-bold space-y-1 ${
                            isWrong
                              ? isLight
                                ? 'bg-rose-50/85 border-rose-200 text-rose-700'
                                : 'bg-rose-500/10 border-rose-500/30 text-rose-200'
                              : isLight
                              ? 'bg-slate-50/90 border-slate-200/95 hover:border-blue-500 text-slate-800'
                              : 'bg-white/[0.04] border-white/12 hover:border-blue-400 text-slate-100'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className={isWrong ? 'line-through opacity-75' : ''}>
                              {dx.title}
                            </span>
                            {isWrong && (
                              <XCircle className="w-4 h-4 shrink-0 text-rose-500" />
                            )}
                          </div>
                          {isWrong && (
                            <p className="text-[11px] font-medium leading-snug opacity-90">
                              {dx.clueIfWrong}
                            </p>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* STEP 5: EMERGENCY FIRST-LINE TREATMENT (FINAL STEP!) */}
            {activeStep === 'treatment' && (
              <div className="space-y-2">
                {/* Confirmed Diagnosis Reminder Pill */}
                <div
                  className={`rounded-xl px-3 py-1.5 text-[11px] font-extrabold flex items-center justify-between gap-2 ${
                    isLight
                      ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                      : 'bg-emerald-500/12 border border-emerald-500/30 text-emerald-200'
                  }`}
                >
                  <span className="truncate">
                    Tanı: {scenario.diagnosisOptions.find((d) => d.isCorrect)?.title}
                  </span>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                </div>

                <div className="space-y-1.5">
                  {shuffledTreatments.map((tx) => {
                    const hitContra = session.triggeredContraindicatedIds.includes(tx.id);
                    const hitSub = session.suboptimalTreatmentIds.includes(tx.id);
                    return (
                      <button
                        key={tx.id}
                        type="button"
                        disabled={hitContra || hitSub}
                        onClick={() => handleSelectTreatment(tx.id)}
                        className={`game-tactile w-full rounded-2xl border border-b-[3px] px-3 py-2.5 text-left space-y-1 ${
                          hitContra
                            ? isLight
                              ? 'bg-rose-50 border-rose-400 text-rose-900'
                              : 'bg-rose-500/15 border-rose-500/60 text-rose-100'
                            : hitSub
                            ? isLight
                              ? 'bg-amber-50 border-amber-300 text-amber-900'
                              : 'bg-amber-500/12 border-amber-500/40 text-amber-100'
                            : isLight
                            ? 'bg-white border-slate-200/95 hover:border-blue-600 hover:bg-blue-50/40 text-slate-900'
                            : 'bg-white/[0.04] border-white/14 hover:border-blue-400 text-slate-100'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div className="text-xs font-extrabold leading-snug">
                              {tx.title}
                            </div>
                            <div
                              className={`text-[10.5px] mt-0.5 ${
                                isLight ? 'text-slate-500' : 'text-slate-400'
                              }`}
                            >
                              {tx.subtitle}
                            </div>
                          </div>
                          {hitContra && (
                            <span className="px-1.5 py-0.5 rounded bg-rose-600 text-white text-[9.5px] font-extrabold shrink-0">
                              KONTRENDİKE
                            </span>
                          )}
                          {hitSub && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500 text-white text-[9.5px] font-extrabold shrink-0">
                              YETERSİZ
                            </span>
                          )}
                        </div>
                        {(hitContra || hitSub) && (
                          <p className="text-[11px] font-medium leading-snug opacity-90 pt-0.5">
                            {tx.explanation}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* Structured EHR Hasta Dosyası Modal (Cleanly Organized by Clinical Section!) */}
      {fileOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
          onClick={() => setFileOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md max-h-[78vh] rounded-3xl border-2 overflow-hidden flex flex-col ${
              isLight
                ? 'bg-white border-slate-200 text-slate-900'
                : 'bg-[#121826] border-white/15 text-slate-100'
            }`}
          >
            <div
              className={`px-4 py-3 border-b flex items-center justify-between ${
                isLight ? 'border-slate-200/80' : 'border-white/10'
              }`}
            >
              <span className="text-sm font-extrabold inline-flex items-center gap-1.5">
                <ClipboardList className="w-4 h-4 text-blue-500" />
                <span>Hasta Dosyası • {scenario.code}</span>
              </span>
              <button
                type="button"
                onClick={() => setFileOpen(false)}
                className={`w-8 h-8 rounded-xl inline-flex items-center justify-center ${
                  isLight ? 'bg-slate-100 text-slate-600' : 'bg-white/10 text-slate-300'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto p-3.5 space-y-3 text-xs">
              {/* Section 1: Triage */}
              <div
                className={`rounded-2xl border p-3 space-y-1 ${
                  isLight ? 'bg-slate-50 border-slate-200/80' : 'bg-white/[0.04] border-white/10'
                }`}
              >
                <div className="text-[10px] font-black uppercase tracking-wider text-blue-500">
                  Başvuru & Triyaj
                </div>
                <div className="font-extrabold">
                  {scenario.patientProfile.ageLabel} {scenario.patientProfile.sex} • {scenario.patientProfile.setting}
                </div>
                <p className="opacity-85 leading-snug">
                  {scenario.patientProfile.chiefComplaint}. {scenario.patientProfile.triageSummary}
                </p>
              </div>

              {/* Section 2: Collected Anamnesis */}
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-black uppercase tracking-wider opacity-65 px-0.5">
                  Öykü ({session.askedQuestionIds.length}/{scenario.anamnesisQuestions.length})
                </div>
                {session.askedQuestionIds.length === 0 ? (
                  <p className="text-[11px] opacity-60 px-0.5">Henüz soru sorulmadı.</p>
                ) : (
                  session.askedQuestionIds.map((id) => {
                    const q = scenario.anamnesisQuestions.find((x) => x.id === id);
                    if (!q) return null;
                    return (
                      <div
                        key={id}
                        className={`rounded-xl border p-2.5 space-y-0.5 ${
                          isLight ? 'bg-blue-50/50 border-blue-200/70' : 'bg-blue-500/10 border-blue-500/25'
                        }`}
                      >
                        <div className="font-extrabold text-[11px]">{q.label}</div>
                        <p className="opacity-90 leading-snug">“{q.patientReply}”</p>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Section 3: Physical Exams */}
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-black uppercase tracking-wider opacity-65 px-0.5">
                  Fizik Muayene ({session.performedExamIds.length}/{scenario.physicalExams.length})
                </div>
                {session.performedExamIds.length === 0 ? (
                  <p className="text-[11px] opacity-60 px-0.5">Henüz muayene yapılmadı.</p>
                ) : (
                  session.performedExamIds.map((id) => {
                    const ex = scenario.physicalExams.find((x) => x.id === id);
                    if (!ex) return null;
                    return (
                      <div
                        key={id}
                        className={`rounded-xl border p-2.5 space-y-0.5 ${
                          isLight ? 'bg-indigo-50/50 border-indigo-200/70' : 'bg-indigo-500/10 border-indigo-500/25'
                        }`}
                      >
                        <div className="font-extrabold text-[11px]">
                          {ex.system}: {ex.title}
                        </div>
                        <p className="opacity-90 leading-snug">{ex.finding}</p>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Section 4: Diagnostic Tests */}
              <div className="space-y-1.5">
                <div className="text-[10.5px] font-black uppercase tracking-wider opacity-65 px-0.5">
                  Tetkikler ({session.orderedTestIds.length}/{scenario.diagnosticTests.length})
                </div>
                {session.orderedTestIds.length === 0 ? (
                  <p className="text-[11px] opacity-60 px-0.5">Henüz tetkik istenmedi.</p>
                ) : (
                  session.orderedTestIds.map((id) => {
                    const t = scenario.diagnosticTests.find((x) => x.id === id);
                    if (!t) return null;
                    return (
                      <div
                        key={id}
                        className={`rounded-xl border p-2.5 space-y-0.5 ${
                          t.relevance === 'unnecessary'
                            ? isLight
                              ? 'bg-rose-50 border-rose-200'
                              : 'bg-rose-500/12 border-rose-500/30'
                            : isLight
                            ? 'bg-cyan-50/60 border-cyan-200/80'
                            : 'bg-cyan-500/10 border-cyan-500/25'
                        }`}
                      >
                        <div className="font-extrabold text-[11px]">{t.name}</div>
                        <p className="opacity-90 leading-snug">{t.resultSummary}</p>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Collapsible Full Minute-by-Minute Log */}
              <details
                className={`rounded-2xl border p-2.5 ${
                  isLight ? 'bg-slate-50 border-slate-200/80' : 'bg-white/[0.03] border-white/10'
                }`}
              >
                <summary className="text-[11px] font-extrabold cursor-pointer list-none flex items-center justify-between">
                  <span>Dakika Dakika Olay Günlüğü ({session.events.length})</span>
                  <span className="opacity-60">Aç/Kapat</span>
                </summary>
                <div className="space-y-1.5 pt-2">
                  {session.events.map((ev) => (
                    <div
                      key={ev.id}
                      className={`text-[11px] flex items-start justify-between gap-2 border-t pt-1.5 ${
                        isLight ? 'border-slate-200/70' : 'border-white/10'
                      }`}
                    >
                      <span className="font-semibold leading-snug">
                        <strong>{ev.title}:</strong> {ev.body}
                      </span>
                      <span className="font-mono text-[10px] opacity-60 shrink-0">
                        {String(ev.simMinute).padStart(2, '0')}dk
                      </span>
                    </div>
                  ))}
                </div>
              </details>
            </div>
          </div>
        </div>
      )}

      <PatientMonitorModal
        isOpen={monitorOpen}
        onClose={() => setMonitorOpen(false)}
        patientLabel={`${scenario.patientProfile.ageLabel} ${scenario.patientProfile.sex} • ${scenario.patientProfile.setting}`}
        ageLabel={scenario.patientProfile.ageLabel}
        ecgRhythm={scenario.ecgRhythm}
        initialVitals={scenario.initialVitals}
        currentVitals={liveMonitorVitals}
        stability={session.stability}
        elapsedMinutes={session.elapsedMinutes}
      />
    </div>
  );
};

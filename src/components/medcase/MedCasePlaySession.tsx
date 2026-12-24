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
  MessageSquareText,
  ScanLine,
  ShieldAlert,
  Sparkles,
  Stethoscope,
  Syringe,
  X,
  XCircle,
} from 'lucide-react';
import {
  ActiveMedCaseSession,
  MedCasePhase,
  MedCaseScenario,
  MedCaseTimelineEvent,
} from '../../data/medcase/medcaseTypes';
import {
  applyDelayDeterioration,
  applyVitalDelta,
  clampStability,
  deterministicShuffle,
  getPatientAgeGroup,
  getVitalSeverity,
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

const PHASES: Array<{
  id: MedCasePhase;
  label: string;
  icon: React.ReactNode;
}> = [
  { id: 'anamnesis', label: 'Sor', icon: <MessageSquareText className="w-3.5 h-3.5" /> },
  { id: 'exam', label: 'Bak', icon: <Stethoscope className="w-3.5 h-3.5" /> },
  { id: 'tests', label: 'Tetkik', icon: <FlaskConical className="w-3.5 h-3.5" /> },
  { id: 'decision', label: 'Karar', icon: <Syringe className="w-3.5 h-3.5" /> },
];

export const MedCasePlaySession: React.FC<MedCasePlaySessionProps> = ({
  scenario,
  session,
  isLight,
  onUpdateSession,
  onCompleteSession,
  onExit,
}) => {
  const [monitorOpen, setMonitorOpen] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [isExamining, setIsExamining] = useState(false);
  const [analyzingTestName, setAnalyzingTestName] = useState<string | null>(null);
  const [alarmBanner, setAlarmBanner] = useState<string | null>(null);
  const [previewEvent, setPreviewEvent] = useState<MedCaseTimelineEvent | null>(
    null
  );
  const [feedbackToast, setFeedbackToast] = useState<StageFeedbackToast | null>(
    null
  );
  const toastTimerRef = useRef<number | null>(null);
  const pendingTimersRef = useRef<number[]>([]);
  const completingRef = useRef<boolean>(false);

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

  // Deterministic per-session shuffle so correct diagnosis/treatment/traps are NEVER locked to index 0 or last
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
    alarmBanner ||
      session.stability <= 15 ||
      latestEvent?.kind === 'treatment_alarm'
  );
  const ageGroup = useMemo(
    () => getPatientAgeGroup(scenario.patientProfile.ageLabel),
    [scenario.patientProfile.ageLabel]
  );

  // Build live clinical evidence chips from key discovered findings
  const keyEvidenceChips = useMemo(() => {
    const chips: Array<{ id: string; text: string; tone: 'blue' | 'indigo' | 'cyan' }> = [];
    for (const qId of session.askedQuestionIds) {
      const q = scenario.anamnesisQuestions.find((x) => x.id === qId);
      if (q && q.relevance === 'critical') {
        chips.push({ id: `q-${q.id}`, text: q.label, tone: 'blue' });
      }
    }
    for (const eId of session.performedExamIds) {
      const ex = scenario.physicalExams.find((x) => x.id === eId);
      if (ex && (ex.isPathognomonic || ex.relevance === 'critical')) {
        chips.push({ id: `e-${ex.id}`, text: ex.title, tone: 'indigo' });
      }
    }
    for (const tId of session.orderedTestIds) {
      const t = scenario.diagnosticTests.find((x) => x.id === tId);
      if (t && t.abnormalHighlight) {
        chips.push({ id: `t-${t.id}`, text: t.abnormalHighlight, tone: 'cyan' });
      }
    }
    return chips;
  }, [
    scenario.anamnesisQuestions,
    scenario.physicalExams,
    scenario.diagnosticTests,
    session.askedQuestionIds,
    session.performedExamIds,
    session.orderedTestIds,
  ]);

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
    const q = scenario.anamnesisQuestions.find((x) => x.id === qId);
    if (!q) return;
    // Allow re-reading an already asked question on the stage at 0dk cost!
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
      return {
        ...prev,
        elapsedMinutes: nextMin,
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
        return {
          ...prev,
          elapsedMinutes: nextMin,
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
    }, 240);
  };

  const handleOrderTest = (tId: string) => {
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
        subNote: test.resultSummary,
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
        showToast(`Zaman Kaybı (${delayDrop} Stab • Vitaller Bozuldu)`, 'rose');
        setAlarmBanner(
          `Zaman kaybı! Gereksiz tetkik (${test.name}) stabiliteyi ${delayDrop} düşürdü ve vitalleri kötüleştirdi.`
        );
        scheduleTimer(() => setAlarmBanner(null), 3200);
      } else if (test.abnormalHighlight) {
        triggerHaptic('success');
        showToast('Anormal Tetkik Bulgusu ✓', 'cyan');
      }

      onUpdateSession((prev) => {
        if (prev.orderedTestIds.includes(test.id)) return prev;
        const nextMin = prev.elapsedMinutes + test.timeCostMin;
        const nextStability = clampStability(prev.stability + delayDrop);
        const nextVitals =
          delayDrop < 0
            ? applyDelayDeterioration(prev.currentVitals, ageGroup)
            : prev.currentVitals;

        return {
          ...prev,
          elapsedMinutes: nextMin,
          stability: nextStability,
          currentVitals: nextVitals,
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
    }, 340);
  };

  const handleGuessDiagnosis = (dxId: string) => {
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
          events: appendEvent(
            prev,
            {
              kind: 'diagnosis_correct',
              title: dx.title,
              body: `Kesin tanı doğrulandı: ${dx.title}. İlk tercih acil müdahaleyi başlat!`,
              badge: 'Doğru',
            },
            nextMin
          ),
        };
      });
    } else {
      triggerHaptic('warning');
      showToast('Yanlış Tanı (-6 Stabilite)', 'amber');
      onUpdateSession((prev) => {
        if (prev.diagnosisSolved || prev.wrongDiagnosisIds.includes(dx.id)) return prev;
        const nextMin = prev.elapsedMinutes + 1;
        const nextStability = clampStability(prev.stability - 6);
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
    if (completingRef.current) return;
    const tx = scenario.treatmentOptions.find((x) => x.id === txId);
    if (!tx) return;
    if (
      session.triggeredContraindicatedIds.includes(txId) ||
      session.suboptimalTreatmentIds.includes(txId)
    ) {
      return;
    }

    setPreviewEvent(null);
    const nextMin = session.elapsedMinutes + 1;
    const nextVitals = applyVitalDelta(session.currentVitals, tx.vitalDelta);
    const nextStability = clampStability(session.stability + tx.stabilityDelta);

    if (tx.outcome === 'contraindicated') {
      triggerHaptic('error');
      const codeBlue = nextStability <= 15;
      showToast(
        codeBlue
          ? `MAVİ KOD! (${tx.stabilityDelta} Stab)`
          : `KONTRENDİKE! (${tx.stabilityDelta} Stab)`,
        'rose'
      );
      setAlarmBanner(
        codeBlue
          ? `MAVİ KOD • KRİTİK ARREST RİSKİ! ${tx.patientReaction} Acil doğru müdahale şart!`
          : `KIRMIZI BAYRAK! ${tx.patientReaction}`
      );
      onUpdateSession((prev) => {
        if (prev.triggeredContraindicatedIds.includes(tx.id)) return prev;
        const nMin = prev.elapsedMinutes + 1;
        const nVit = applyVitalDelta(prev.currentVitals, tx.vitalDelta);
        const nStab = clampStability(prev.stability + tx.stabilityDelta);
        return {
          ...prev,
          elapsedMinutes: nMin,
          stability: nStab,
          currentVitals: nVit,
          triggeredContraindicatedIds: [...prev.triggeredContraindicatedIds, tx.id],
          events: appendEvent(
            prev,
            {
              kind: 'treatment_alarm',
              title: tx.title,
              body: `${tx.patientReaction} — ${tx.explanation}`,
              badge: `${tx.stabilityDelta} Stab`,
            },
            nMin
          ),
        };
      });
      return;
    }

    if (tx.outcome === 'suboptimal') {
      triggerHaptic('warning');
      const codeBlue = nextStability <= 15;
      showToast(
        codeBlue ? `MAVİ KOD! (${tx.stabilityDelta})` : `Yetersiz Müdahale (${tx.stabilityDelta})`,
        codeBlue ? 'rose' : 'amber'
      );
      setAlarmBanner(
        codeBlue
          ? `MAVİ KOD • KRİTİK ARREST RİSKİ! ${tx.patientReaction}`
          : `Yetersiz tedavi: ${tx.patientReaction}`
      );
      onUpdateSession((prev) => {
        if (prev.suboptimalTreatmentIds.includes(tx.id)) return prev;
        const nMin = prev.elapsedMinutes + 1;
        const nVit = applyVitalDelta(prev.currentVitals, tx.vitalDelta);
        const nStab = clampStability(prev.stability + tx.stabilityDelta);
        return {
          ...prev,
          elapsedMinutes: nMin,
          stability: nStab,
          currentVitals: nVit,
          suboptimalTreatmentIds: [...prev.suboptimalTreatmentIds, tx.id],
          events: appendEvent(
            prev,
            {
              kind: 'treatment_suboptimal',
              title: tx.title,
              body: `${tx.patientReaction} — ${tx.explanation}`,
              badge: `${tx.stabilityDelta} Stab`,
            },
            nMin
          ),
        };
      });
      return;
    }

    // Optimal treatment stabilizes the patient and completes the case (idempotent lock!)
    completingRef.current = true;
    triggerHaptic('success');
    setAlarmBanner(null);
    const completed: ActiveMedCaseSession = {
      ...session,
      elapsedMinutes: nextMin,
      stability: nextStability,
      currentVitals: nextVitals,
      finalTreatmentId: tx.id,
      events: appendEvent(
        session,
        {
          kind: 'treatment_optimal',
          title: tx.title,
          body: `${tx.patientReaction} — ${tx.explanation}`,
          badge: `+${tx.stabilityDelta} Stab`,
        },
        nextMin
      ),
    };
    onCompleteSession(completed);
  };

  const setPhase = (p: MedCasePhase) => {
    triggerHaptic('selection');
    onUpdateSession((prev) => ({ ...prev, phase: p }));
  };

  const vitals = session.currentVitals;

  const stabilityState =
    session.stability >= 75
      ? {
          label: 'STABİL',
          bar: 'bg-emerald-500',
          text: isLight ? 'text-emerald-700' : 'text-emerald-300',
        }
      : session.stability >= 45
      ? {
          label: 'DİKKAT',
          bar: 'bg-amber-400',
          text: isLight ? 'text-amber-700' : 'text-amber-300',
        }
      : {
          label: 'KRİTİK',
          bar: 'bg-rose-500',
          text: isLight ? 'text-rose-700' : 'text-rose-300',
        };

  const oledVitalText = (sev: 'normal' | 'warning' | 'critical') =>
    sev === 'critical'
      ? 'text-rose-400 animate-pulse'
      : sev === 'warning'
      ? 'text-amber-300'
      : 'text-emerald-300';

  const phaseBadge = (p: MedCasePhase): string | null => {
    if (p === 'anamnesis' && session.askedQuestionIds.length > 0) {
      return `${session.askedQuestionIds.length}`;
    }
    if (p === 'exam' && session.performedExamIds.length > 0) {
      return `${session.performedExamIds.length}`;
    }
    if (p === 'tests' && session.orderedTestIds.length > 0) {
      return `${session.orderedTestIds.length}`;
    }
    if (p === 'decision' && session.diagnosisSolved) {
      return '✓';
    }
    return null;
  };

  const testIcon = (category: string) => {
    if (category === 'Görüntüleme') return <ScanLine className="w-3.5 h-3.5 text-cyan-500 shrink-0" />;
    if (category === 'EKG / Monitör') return <Activity className="w-3.5 h-3.5 text-emerald-500 shrink-0" />;
    return <FlaskConical className="w-3.5 h-3.5 text-blue-500 shrink-0" />;
  };

  return (
    <div className="space-y-2.5 pb-6">
      {/* Realistic Clinical Telemetry & Stability Console HUD */}
      <div className={`rounded-3xl border-2 overflow-hidden ${cardSurface}`}>
        {/* Top Row: Back + Segmented Stability Gauge + Shift Clock + Monitor */}
        <div className="p-2.5 flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onExit();
            }}
            aria-label="Lobiye Dön"
            className={`game-tactile w-9 h-9 rounded-xl border border-b-2 inline-flex items-center justify-center shrink-0 ${
              isLight
                ? 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
                : 'bg-white/8 border-white/12 text-slate-200 hover:bg-white/12'
            }`}
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          {/* Realistic Stability Bar */}
          <div className="flex-1 min-w-0 space-y-1">
            <div className="flex items-center justify-between text-[10.5px] font-extrabold tabular-nums leading-none">
              <span className={`inline-flex items-center gap-1 ${stabilityState.text}`}>
                <HeartPulse className="w-3.5 h-3.5" />
                <span>{stabilityState.label}</span>
                <span>%{session.stability}</span>
              </span>
              <span
                className={`inline-flex items-center gap-1 font-mono ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                <Clock className="w-3 h-3" />
                <span>{String(session.elapsedMinutes).padStart(2, '0')} dk</span>
              </span>
            </div>
            <div
              className={`h-2.5 rounded-full overflow-hidden p-0.5 ${
                isLight ? 'bg-slate-100 border border-slate-200/80' : 'bg-white/10'
              }`}
            >
              <div
                className={`h-full rounded-full transition-all duration-300 ${stabilityState.bar}`}
                style={{ width: `${session.stability}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('selection');
              setMonitorOpen(true);
            }}
            aria-label="Tam Monitör"
            className="game-tactile h-9 px-2.5 rounded-xl bg-[#0B1524] border border-b-2 border-slate-700 text-emerald-300 text-[10.5px] font-extrabold inline-flex items-center gap-1 shrink-0"
          >
            <Activity className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">EKG</span>
          </button>
        </div>

        {/* Realistic Dark-OLED Bedside Monitor Readout Strip */}
        <button
          type="button"
          onClick={() => {
            triggerHaptic('selection');
            setMonitorOpen(true);
          }}
          className="w-full px-3 py-1.5 bg-[#0A1322] border-t border-slate-800/90 flex items-center justify-between gap-2 font-mono text-[10.5px] font-extrabold tabular-nums"
        >
          <span className={oledVitalText(getVitalSeverity('hr', vitals.hr, ageGroup))}>
            KTA {vitals.hr}
          </span>
          <span className="text-slate-700">|</span>
          <span
            className={oledVitalText(
              getVitalSeverity('sbp', vitals.sbp, ageGroup) === 'critical' ||
                getVitalSeverity('dbp', vitals.dbp, ageGroup) === 'critical'
                ? 'critical'
                : getVitalSeverity('sbp', vitals.sbp, ageGroup) === 'warning' ||
                  getVitalSeverity('dbp', vitals.dbp, ageGroup) === 'warning'
                ? 'warning'
                : 'normal'
            )}
          >
            TA {vitals.sbp}/{vitals.dbp}
          </span>
          <span className="text-slate-700">|</span>
          <span className={oledVitalText(getVitalSeverity('spo2', vitals.spo2, ageGroup))}>
            SpO₂ %{vitals.spo2}
          </span>
          <span className="text-slate-700">|</span>
          <span className={oledVitalText(getVitalSeverity('temp', vitals.temp, ageGroup))}>
            {vitals.temp.toFixed(1)}°C
          </span>
          {vitals.gcs < 15 && (
            <>
              <span className="text-slate-700">|</span>
              <span className={oledVitalText(getVitalSeverity('gcs', vitals.gcs, ageGroup))}>
                GKS {vitals.gcs}
              </span>
            </>
          )}
        </button>
      </div>

      {/* Centerpiece: Cozy 3/4 Pixel Art Patient Stage + RPG Clinical Dialogue */}
      <PixelPatientStage
        scenario={scenario}
        phase={session.phase}
        currentVitals={vitals}
        stability={session.stability}
        diagnosisSolved={session.diagnosisSolved}
        clueCount={session.events.length}
        isLight={isLight}
        alarmActive={isAlarmState}
        isExamining={isExamining}
        isAnalyzingTest={Boolean(analyzingTestName)}
        analyzingTestLabel={analyzingTestName}
        feedbackToast={feedbackToast}
        latestEvent={latestEvent}
        onOpenMonitor={() => {
          triggerHaptic('selection');
          setMonitorOpen(true);
        }}
        onOpenNotes={() => setNotesOpen(true)}
      />

      {/* Live Discovered Key Evidence Chips (Builds up as doctor uncovers clues!) */}
      {keyEvidenceChips.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
          {keyEvidenceChips.map((chip) => (
            <span
              key={chip.id}
              className={`shrink-0 px-2.5 py-1 rounded-xl border text-[10px] font-extrabold inline-flex items-center gap-1 max-w-[220px] ${
                chip.tone === 'cyan'
                  ? isLight
                    ? 'bg-cyan-50 border-cyan-200 text-cyan-800'
                    : 'bg-cyan-500/15 border-cyan-500/30 text-cyan-200'
                  : chip.tone === 'indigo'
                  ? isLight
                    ? 'bg-indigo-50 border-indigo-200 text-indigo-800'
                    : 'bg-indigo-500/15 border-indigo-500/30 text-indigo-200'
                  : isLight
                  ? 'bg-blue-50 border-blue-200 text-blue-800'
                  : 'bg-blue-500/15 border-blue-500/30 text-blue-200'
              }`}
            >
              <CheckCircle2 className="w-3 h-3 shrink-0" />
              <span className="truncate">{chip.text}</span>
            </span>
          ))}
        </div>
      )}

      {/* Transient Red-Flag Clinical Alarm */}
      {alarmBanner && (
        <div className="rounded-2xl bg-rose-600 border-2 border-rose-400 text-white px-3 py-2 text-xs font-extrabold flex items-center gap-2 shadow-md">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span className="leading-snug">{alarmBanner}</span>
        </div>
      )}

      {/* Tactile 4-Station Clinical Console Tabs */}
      <div
        className={`grid grid-cols-4 gap-1.5 rounded-2xl p-1 border ${
          isLight
            ? 'bg-slate-200/75 border-slate-200/90'
            : 'bg-white/[0.05] border-white/10'
        }`}
      >
        {PHASES.map((p) => {
          const active = session.phase === p.id;
          const badge = phaseBadge(p.id);
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setPhase(p.id)}
              className={`game-tactile h-10 rounded-xl text-[11px] font-extrabold inline-flex items-center justify-center gap-1 px-1 transition ${
                active
                  ? 'bg-blue-600 border-b-[3px] border-blue-800 text-white shadow-xs'
                  : isLight
                  ? 'text-slate-600 hover:bg-white/70 hover:text-slate-900'
                  : 'text-slate-400 hover:bg-white/6 hover:text-slate-200'
              }`}
            >
              {p.icon}
              <span className="truncate">{p.label}</span>
              {badge && (
                <span
                  className={`px-1 rounded text-[9px] font-black ${
                    active
                      ? 'bg-white/25 text-white'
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

      {/* Tactile Game Action Deck */}
      <div className={`rounded-3xl border-2 p-3 space-y-2.5 ${cardSurface}`}>
        {session.phase === 'anamnesis' && (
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
                        {q.patientReply}
                      </p>
                    )}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => setPhase('exam')}
              className="game-tactile w-full h-11 rounded-2xl bg-blue-600 hover:bg-blue-500 border-b-[3px] border-blue-800 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1"
            >
              <span>Fizik Muayeneye Geç</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}

        {session.phase === 'exam' && (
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
              onClick={() => setPhase('tests')}
              className="game-tactile w-full h-11 rounded-2xl bg-blue-600 hover:bg-blue-500 border-b-[3px] border-blue-800 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1"
            >
              <span>Tetkik İstemine Geç</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}

        {session.phase === 'tests' && (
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
                          {t.timeCostMin}dk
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
              onClick={() => setPhase('decision')}
              className="game-tactile w-full h-11 rounded-2xl bg-blue-600 hover:bg-blue-500 border-b-[3px] border-blue-800 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1"
            >
              <span>Tanı & Müdahale Kararı</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}

        {session.phase === 'decision' && (
          <div className="space-y-3">
            {/* Step 1: Definitive Diagnosis (Auto-collapses distractors once solved so Step 2 sits above the fold!) */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-xs font-extrabold inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-blue-500" />
                  <span>{session.diagnosisSolved ? 'Kesin Tanı ✓' : '1. Kesin Tanı'}</span>
                </span>
                {!session.diagnosisSolved && (
                  <span
                    className={`text-[10px] font-extrabold ${
                      isLight ? 'text-amber-700' : 'text-amber-300'
                    }`}
                  >
                    Yanlış = -6 Stab
                  </span>
                )}
              </div>

              {session.diagnosisSolved ? (
                <div className="rounded-2xl bg-emerald-600 border border-b-[3px] border-emerald-800 text-white px-3 py-2.5 text-xs font-extrabold flex items-center justify-between gap-2 shadow-sm">
                  <span>
                    {scenario.diagnosisOptions.find((d) => d.isCorrect)?.title}
                  </span>
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                </div>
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
                        className={`game-tactile w-full rounded-2xl border border-b-[3px] px-3 py-2.5 text-left text-xs font-bold flex items-center justify-between gap-2 ${
                          isWrong
                            ? isLight
                              ? 'bg-rose-50 border-rose-200 text-rose-400 line-through'
                              : 'bg-rose-500/10 border-rose-500/30 text-rose-300/70 line-through'
                            : isLight
                            ? 'bg-slate-50/90 border-slate-200/95 hover:border-blue-500 text-slate-800'
                            : 'bg-white/[0.04] border-white/12 hover:border-blue-400 text-slate-100'
                        }`}
                      >
                        <span>{dx.title}</span>
                        {isWrong && <XCircle className="w-4 h-4 shrink-0 text-rose-500" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Step 2: Emergency First-Line Treatment */}
            {session.diagnosisSolved && (
              <div
                className={`space-y-1.5 pt-2.5 border-t ${
                  isLight ? 'border-slate-200/80' : 'border-white/10'
                }`}
              >
                <span className="text-xs font-extrabold inline-flex items-center gap-1.5 px-0.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                  <span>2. İlk Tercih Acil Müdahale</span>
                </span>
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
                        className={`game-tactile w-full rounded-2xl border border-b-[3px] px-3 py-2.5 text-left ${
                          hitContra
                            ? isLight
                              ? 'bg-rose-50 border-rose-400 text-rose-800'
                              : 'bg-rose-500/15 border-rose-500/60 text-rose-200'
                            : hitSub
                            ? isLight
                              ? 'bg-amber-50 border-amber-300 text-amber-800 opacity-85'
                              : 'bg-amber-500/12 border-amber-500/40 text-amber-200 opacity-80'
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
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 1-Tap Full Clinical Epikriz / Case Log Sheet */}
      {notesOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-3"
          onClick={() => setNotesOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-w-md max-h-[72vh] rounded-3xl border-2 overflow-hidden flex flex-col ${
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
                <span>Klinik Epikriz ({session.events.length})</span>
              </span>
              <button
                type="button"
                onClick={() => setNotesOpen(false)}
                className={`w-8 h-8 rounded-xl inline-flex items-center justify-center ${
                  isLight ? 'bg-slate-100 text-slate-600' : 'bg-white/10 text-slate-300'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-3 space-y-2">
              {session.events.map((ev) => (
                <div
                  key={ev.id}
                  className={`rounded-2xl border p-2.5 text-xs space-y-0.5 ${
                    ev.kind === 'treatment_alarm'
                      ? isLight
                        ? 'bg-rose-50 border-rose-200 text-rose-900'
                        : 'bg-rose-500/15 border-rose-500/35 text-rose-100'
                      : isLight
                      ? 'bg-slate-50 border-slate-200/80'
                      : 'bg-white/[0.04] border-white/10'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-extrabold text-[11px] truncate">
                      {ev.title}
                    </span>
                    <span className="font-mono text-[10px] opacity-60 shrink-0">
                      {String(ev.simMinute).padStart(2, '0')}dk
                    </span>
                  </div>
                  <p className="font-medium leading-snug opacity-90">{ev.body}</p>
                  {ev.subNote && (
                    <p
                      className={`text-[11px] font-bold ${
                        isLight ? 'text-blue-700' : 'text-blue-300'
                      }`}
                    >
                      {ev.subNote}
                    </p>
                  )}
                </div>
              ))}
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
        currentVitals={vitals}
        stability={session.stability}
        elapsedMinutes={session.elapsedMinutes}
      />
    </div>
  );
};

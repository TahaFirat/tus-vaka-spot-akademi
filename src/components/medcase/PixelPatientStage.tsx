import React, { useMemo } from 'react';
import { Sparkles, Stethoscope } from 'lucide-react';
import {
  MedCaseOutcomeStatus,
  MedCasePhase,
  MedCaseScenario,
  MedCaseTimelineEvent,
  PatientVitals,
} from '../../data/medcase/medcaseTypes';
import {
  getPatientAgeGroup,
  getScenarioTriageLevel,
} from '../../services/medcaseEngine';
import {
  AVATAR_PASTEL_BG,
  getPatientAvatarPath,
  getPatientPortraitPath,
  PatientAvatarKey,
  resolvePatientAvatarKey,
} from '../../data/medcase/medcaseAvatars';

export {
  getPatientAvatarPath,
  getPatientPortraitPath,
  resolvePatientAvatarKey,
};
export type { PatientAvatarKey };

export interface StageFeedbackToast {
  id: number;
  label: string;
  tone: 'emerald' | 'amber' | 'rose' | 'cyan';
}

interface PixelPatientStageProps {
  scenario: MedCaseScenario;
  phase: MedCasePhase;
  currentVitals: PatientVitals;
  stability: number;
  diagnosisSolved: boolean;
  outcomeStatus?: MedCaseOutcomeStatus;
  isLight: boolean;
  alarmActive: boolean;
  isExamining?: boolean;
  isAnalyzingTest?: boolean;
  analyzingTestLabel?: string | null;
  feedbackToast?: StageFeedbackToast | null;
  latestEvent?: MedCaseTimelineEvent;
}

export const PixelPatientStage: React.FC<PixelPatientStageProps> = ({
  scenario,
  currentVitals,
  stability,
  diagnosisSolved,
  outcomeStatus = 'active',
  isLight,
  alarmActive,
  isExamining = false,
  isAnalyzingTest = false,
  analyzingTestLabel = null,
  feedbackToast = null,
  latestEvent,
}) => {
  const avatarKey = useMemo(() => resolvePatientAvatarKey(scenario), [scenario]);
  const portraitSrc = getPatientPortraitPath(avatarKey);
  const ageGroup = useMemo(
    () => getPatientAgeGroup(scenario.patientProfile.ageLabel),
    [scenario.patientProfile.ageLabel]
  );
  const triageLevel = useMemo(
    () => getScenarioTriageLevel(scenario),
    [scenario]
  );

  const compactAge = scenario.patientProfile.ageLabel
    .replace(' yaş', 'Y')
    .replace(' aylık', 'A')
    .replace(' haftalık', 'H')
    .replace(' günlük', 'G');

  const resolveQuestionSpeaker = (bodyText?: string): string => {
    const raw = (bodyText || '').trim();
    if (/^\(?\s*"?\(?(Paramedik|112)/i.test(raw)) return '112 EKİP';
    if (/^\(?\s*"?\(?(Anne|Annesi)/i.test(raw)) return 'ANNE';
    if (/^\(?\s*"?\(?(Baba|Babası|Ebeveyn)/i.test(raw)) return 'AİLE';
    if (/^\(?\s*"?\(?(Eşi|Yakın|Arkadaş)/i.test(raw)) return 'YAKINI';
    if (/^\(?\s*"?\(?(Hemşire|Ebe)/i.test(raw)) return 'HEMŞİRE';
    if (ageGroup === 'newborn' || ageGroup === 'infant') return 'AİLE';
    if (currentVitals.gcs <= 9) return 'YAKINI';
    return 'HASTA';
  };

  const speakerTag =
    outcomeStatus === 'arrest'
      ? 'RESÜSİTASYON'
      : outcomeStatus === 'stabilized'
      ? 'YANIT'
      : latestEvent?.kind === 'treatment_alarm'
      ? 'ACİL ALARM'
      : latestEvent?.kind === 'treatment_suboptimal'
      ? 'YETERSİZ'
      : latestEvent?.kind === 'question'
      ? resolveQuestionSpeaker(latestEvent.body)
      : latestEvent?.kind === 'exam'
      ? 'MUAYENE'
      : latestEvent?.kind === 'test'
      ? 'TETKİK'
      : latestEvent?.kind === 'diagnosis_correct'
      ? 'TANI ✓'
      : latestEvent?.kind === 'diagnosis_wrong'
      ? 'AYIRICI'
      : 'TRİYAJ';

  const dialogueText =
    latestEvent?.kind === 'triage'
      ? `${scenario.patientProfile.chiefComplaint}. ${scenario.patientProfile.triageSummary}`
      : latestEvent?.subNote && latestEvent.kind === 'test'
      ? `${latestEvent.title}: ${latestEvent.subNote}`
      : latestEvent?.body || scenario.patientProfile.chiefComplaint;

  const toastClasses =
    feedbackToast?.tone === 'emerald'
      ? 'bg-emerald-600 text-white border-emerald-300/80'
      : feedbackToast?.tone === 'rose'
      ? 'bg-rose-600 text-white border-rose-300/80'
      : feedbackToast?.tone === 'cyan'
      ? 'bg-cyan-600 text-white border-cyan-300/80'
      : 'bg-amber-500 text-white border-amber-200/90';

  const statusPill =
    outcomeStatus === 'arrest'
      ? { text: 'MAVİ KOD', cls: 'bg-rose-600 text-white border-rose-300/70' }
      : outcomeStatus === 'stabilized'
      ? { text: 'STABİLİZE ✓', cls: 'bg-emerald-600 text-white border-emerald-300/70' }
      : triageLevel === 'KIRMIZI'
      ? {
          text: 'KIRMIZI TRİYAJ',
          cls: isLight
            ? 'bg-rose-600/92 text-white border-rose-300/70'
            : 'bg-rose-600/90 text-white border-rose-400/50',
        }
      : triageLevel === 'SARI'
      ? {
          text: 'SARI TRİYAJ',
          cls: isLight
            ? 'bg-amber-500/92 text-white border-amber-200/80'
            : 'bg-amber-500/85 text-white border-amber-300/45',
        }
      : {
          text: 'POLİKLİNİK',
          cls: isLight
            ? 'bg-emerald-600/90 text-white border-emerald-200/80'
            : 'bg-emerald-600/85 text-white border-emerald-300/45',
        };

  return (
    <div
      className={`relative h-[188px] sm:h-[214px] rounded-3xl border-2 overflow-hidden select-none transition-all duration-300 ${
        outcomeStatus === 'arrest' || alarmActive
          ? 'border-rose-500 ring-2 ring-rose-500/40 medcase-alarm-shake'
          : outcomeStatus === 'stabilized' || diagnosisSolved
          ? 'border-emerald-500/85 ring-2 ring-emerald-400/25'
          : isLight
          ? 'border-slate-200/95 shadow-[0_4px_0_rgba(15,23,42,0.04)]'
          : 'border-white/14 shadow-[0_4px_0_rgba(0,0,0,0.38)]'
      }`}
      style={{
        backgroundColor: isLight ? AVATAR_PASTEL_BG[avatarKey] : '#162033',
      }}
    >
      {/* Subtle Clinical Dot Backdrop */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.2]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(100,116,139,0.22) 1px, transparent 1px)',
          backgroundSize: '14px 14px',
        }}
      />

      {/* Cozy 3/4 Pixel Art Patient Character */}
      <img
        key={portraitSrc}
        src={portraitSrc}
        alt={`${compactAge} ${scenario.patientProfile.sex}`}
        decoding="async"
        className={`relative w-full h-full object-cover object-[50%_22%] transition-[filter] duration-500 ${
          outcomeStatus === 'arrest'
            ? 'grayscale-[0.45] brightness-[0.82]'
            : 'medcase-stage-breathe'
        } ${!isLight && outcomeStatus !== 'arrest' ? 'brightness-[0.88] contrast-[1.04]' : ''}`}
      />

      {!isLight && (
        <div className="pointer-events-none absolute inset-0 bg-[#0F172A]/14" />
      )}

      {/* Critical Alarm Red Rim Pulse */}
      {(alarmActive || outcomeStatus === 'arrest') && (
        <div
          className="pointer-events-none absolute inset-0 animate-pulse"
          style={{
            boxShadow: 'inset 0 0 36px rgba(244, 63, 94, 0.48)',
          }}
        />
      )}

      {/* Stabilized Calm Emerald Rim */}
      {outcomeStatus === 'stabilized' && (
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            boxShadow: 'inset 0 0 32px rgba(16, 185, 129, 0.32)',
          }}
        />
      )}

      {/* Live Stethoscope Exam Pulse Overlay */}
      {isExamining && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
          <div className="relative flex items-center justify-center">
            <span className="medcase-pulse-ring absolute w-16 h-16 rounded-full border-2 border-indigo-500/70" />
            <div className="px-3 py-1.5 rounded-2xl bg-indigo-600/92 text-white border border-indigo-300/60 shadow-lg text-[11px] font-extrabold inline-flex items-center gap-1.5">
              <Stethoscope className="w-3.5 h-3.5" />
              <span>Muayene ediliyor...</span>
            </div>
          </div>
        </div>
      )}

      {/* Diagnostic Scan Sweep Overlay */}
      {isAnalyzingTest && (
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div className="medcase-scan-sweep absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-cyan-300/38 to-transparent skew-x-[-14deg]" />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 px-3 py-1.5 rounded-2xl bg-slate-900/88 text-cyan-200 border border-cyan-400/45 backdrop-blur-md text-[11px] font-extrabold inline-flex items-center gap-1.5 shadow-lg">
            <Sparkles className="w-3.5 h-3.5 animate-spin text-cyan-300" />
            <span>{analyzingTestLabel || 'Sonuç hazırlanıyor...'}</span>
          </div>
        </div>
      )}

      {/* Floating Discovery Feedback Toast */}
      {feedbackToast && (
        <div
          key={feedbackToast.id}
          className={`medcase-float-pop pointer-events-none absolute top-11 left-2.5 px-2.5 py-1 rounded-xl border text-[10.5px] font-extrabold shadow-md ${toastClasses}`}
        >
          {feedbackToast.label}
        </div>
      )}

      {/* Top-Left Clean Patient Wristband */}
      <div
        className={`pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-1 rounded-xl text-[10.5px] font-extrabold backdrop-blur-md border inline-flex items-center gap-1.5 max-w-[60%] ${
          isLight
            ? 'bg-white/90 border-slate-200/90 text-slate-800 shadow-xs'
            : 'bg-[#0C1424]/86 border-white/15 text-slate-100'
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            outcomeStatus === 'arrest' || alarmActive || stability < 45
              ? 'bg-rose-500 animate-pulse'
              : outcomeStatus === 'stabilized' || stability >= 75
              ? 'bg-emerald-500'
              : 'bg-amber-400'
          }`}
        />
        <span className="truncate">
          {compactAge} {scenario.patientProfile.sex} • {scenario.patientProfile.setting}
        </span>
      </div>

      {/* Top-Right Single Authoritative Triage / Outcome Badge (No Duplicate Monitor!) */}
      <div
        className={`pointer-events-none absolute top-2.5 right-2.5 px-2 py-1 rounded-xl text-[9.5px] font-black tracking-wide border backdrop-blur-md shadow-xs ${statusPill.cls}`}
      >
        {statusPill.text}
      </div>

      {/* Bottom Clean Dialogue / Finding Bubble */}
      <div
        className={`pointer-events-none absolute bottom-2 left-2.5 right-2.5 px-3 py-2 rounded-2xl border backdrop-blur-md text-[11px] leading-[1.34] flex items-start gap-2 ${
          outcomeStatus === 'arrest' || latestEvent?.kind === 'treatment_alarm'
            ? 'bg-rose-600/95 border-rose-300 text-white font-extrabold shadow-lg'
            : outcomeStatus === 'stabilized' || latestEvent?.kind === 'diagnosis_correct'
            ? 'bg-emerald-600/95 border-emerald-300 text-white font-extrabold shadow-lg'
            : isLight
            ? 'bg-white/94 border-slate-200/95 text-slate-800 shadow-[0_4px_14px_rgba(15,23,42,0.09)]'
            : 'bg-[#0C1424]/92 border-white/16 text-slate-100 shadow-lg'
        }`}
      >
        <span
          className={`px-1.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-wide shrink-0 mt-0.5 ${
            outcomeStatus === 'arrest' ||
            outcomeStatus === 'stabilized' ||
            latestEvent?.kind === 'treatment_alarm' ||
            latestEvent?.kind === 'diagnosis_correct'
              ? 'bg-white/22 text-white'
              : latestEvent?.kind === 'test'
              ? isLight
                ? 'bg-cyan-100 text-cyan-800'
                : 'bg-cyan-500/25 text-cyan-200'
              : latestEvent?.kind === 'exam'
              ? isLight
                ? 'bg-indigo-100 text-indigo-800'
                : 'bg-indigo-500/25 text-indigo-200'
              : isLight
              ? 'bg-blue-100 text-blue-700'
              : 'bg-blue-500/25 text-blue-200'
          }`}
        >
          {speakerTag}
        </span>

        <p className="font-semibold line-clamp-2 min-w-0 flex-1">
          {dialogueText}
        </p>
      </div>
    </div>
  );
};

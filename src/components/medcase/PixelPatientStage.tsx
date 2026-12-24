import React, { useMemo } from 'react';
import { Activity, ClipboardList, Sparkles, Stethoscope } from 'lucide-react';
import {
  EcgRhythmType,
  MedCasePhase,
  MedCaseScenario,
  MedCaseTimelineEvent,
  PatientVitals,
} from '../../data/medcase/medcaseTypes';
import {
  getPatientAgeGroup,
  getVitalSeverity,
  resolveLiveEcgRhythm,
} from '../../services/medcaseEngine';
import { triggerHaptic } from '../../services/nativeBridge';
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
  clueCount: number;
  isLight: boolean;
  alarmActive: boolean;
  isExamining?: boolean;
  isAnalyzingTest?: boolean;
  analyzingTestLabel?: string | null;
  feedbackToast?: StageFeedbackToast | null;
  latestEvent?: MedCaseTimelineEvent;
  onOpenMonitor: () => void;
  onOpenNotes: () => void;
}

export const PixelPatientStage: React.FC<PixelPatientStageProps> = ({
  scenario,
  currentVitals,
  stability,
  diagnosisSolved,
  clueCount,
  isLight,
  alarmActive,
  isExamining = false,
  isAnalyzingTest = false,
  analyzingTestLabel = null,
  feedbackToast = null,
  latestEvent,
  onOpenMonitor,
  onOpenNotes,
}) => {
  const avatarKey = useMemo(() => resolvePatientAvatarKey(scenario), [scenario]);
  const portraitSrc = getPatientPortraitPath(avatarKey);
  const ageGroup = useMemo(
    () => getPatientAgeGroup(scenario.patientProfile.ageLabel),
    [scenario.patientProfile.ageLabel]
  );

  const hrSeverity = getVitalSeverity('hr', currentVitals.hr, ageGroup);
  const spo2Severity = getVitalSeverity('spo2', currentVitals.spo2, ageGroup);
  const liveEcgRhythm = resolveLiveEcgRhythm(
    scenario.ecgRhythm,
    currentVitals.hr,
    ageGroup
  );
  const ecgColor =
    alarmActive ||
    hrSeverity === 'critical' ||
    liveEcgRhythm === 'st_elevation' ||
    liveEcgRhythm === 'hyperkalemia'
      ? '#FB7185'
      : hrSeverity === 'warning' ||
        liveEcgRhythm === 'afib' ||
        liveEcgRhythm === 'svt'
      ? '#FBBF24'
      : '#34D399';
  const miniEcgPath = MINI_ECG_PATHS[liveEcgRhythm] || MINI_ECG_PATHS.normal;

  const ecgDurationSec = Math.max(
    0.55,
    Math.min(2.3, 60 / Math.max(35, currentVitals.hr))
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
    latestEvent?.kind === 'treatment_alarm'
      ? 'ACİL ALARM'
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

  return (
    <div
      className={`relative h-[248px] sm:h-[272px] rounded-3xl border-2 overflow-hidden select-none transition-all duration-300 ${
        alarmActive
          ? 'border-rose-500 ring-2 ring-rose-500/40 medcase-alarm-shake'
          : diagnosisSolved
          ? 'border-emerald-500/85 ring-2 ring-emerald-400/25'
          : isLight
          ? 'border-slate-200/95 shadow-[0_6px_0_rgba(15,23,42,0.05)]'
          : 'border-white/14 shadow-[0_6px_0_rgba(0,0,0,0.4)]'
      }`}
      style={{
        backgroundColor: isLight ? AVATAR_PASTEL_BG[avatarKey] : '#162033',
      }}
    >
      {/* Subtle Clean Clinical Pixel Grid Texture */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.22]"
        style={{
          backgroundImage:
            'radial-gradient(rgba(100,116,139,0.22) 1px, transparent 1px)',
          backgroundSize: '14px 14px',
        }}
      />

      {/* Centered Cozy 3/4 Pixel Art Patient Character */}
      <img
        key={portraitSrc}
        src={portraitSrc}
        alt={`${compactAge} ${scenario.patientProfile.sex}`}
        decoding="async"
        className={`relative w-full h-full object-cover object-[50%_24%] medcase-stage-breathe transition-[filter] duration-500 ${
          !isLight ? 'brightness-[0.88] contrast-[1.04]' : ''
        }`}
      />

      {/* Uniform Gentle Night Tint (No Harsh Interrogation Spotlight) */}
      {!isLight && (
        <div className="pointer-events-none absolute inset-0 bg-[#0F172A]/14" />
      )}

      {/* Critical Alarm Red Rim Pulse */}
      {alarmActive && (
        <div
          className="pointer-events-none absolute inset-0 animate-pulse"
          style={{
            boxShadow: 'inset 0 0 38px rgba(244, 63, 94, 0.45)',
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

      {/* Floating Clinical Discovery Feedback Toast */}
      {feedbackToast && (
        <div
          key={feedbackToast.id}
          className={`medcase-float-pop pointer-events-none absolute top-12 left-2.5 px-2.5 py-1 rounded-xl border text-[10.5px] font-extrabold shadow-md ${toastClasses}`}
        >
          {feedbackToast.label}
        </div>
      )}

      {/* Top-Left Realistic Patient Wristband Badge */}
      <div
        className={`pointer-events-none absolute top-2.5 left-2.5 px-2.5 py-1 rounded-xl text-[10.5px] font-extrabold backdrop-blur-md border inline-flex items-center gap-1.5 max-w-[60%] ${
          isLight
            ? 'bg-white/90 border-slate-200/90 text-slate-800 shadow-xs'
            : 'bg-[#0C1424]/85 border-white/15 text-slate-100'
        }`}
      >
        <span
          className={`w-2 h-2 rounded-full shrink-0 ${
            alarmActive || stability < 45
              ? 'bg-rose-500 animate-pulse'
              : stability < 75
              ? 'bg-amber-400'
              : 'bg-emerald-500'
          }`}
        />
        <span className="truncate">
          {compactAge} {scenario.patientProfile.sex} • {scenario.patientProfile.setting}
        </span>
      </div>

      {/* Top-Right Live Bedside Mini-ECG Chip */}
      <button
        type="button"
        onClick={() => {
          triggerHaptic('selection');
          onOpenMonitor();
        }}
        aria-label="Hasta Monitörü"
        className={`game-tactile absolute top-2.5 right-2.5 rounded-xl px-2 py-1 border border-b-2 backdrop-blur-md flex items-center gap-1.5 ${
          alarmActive
            ? 'bg-rose-950/95 border-rose-400/70 text-rose-100 shadow-md'
            : 'bg-[#0B1626]/90 border-emerald-400/35 text-slate-100 shadow-sm'
        }`}
      >
        <svg
          width="34"
          height="14"
          viewBox="0 0 36 14"
          className="shrink-0 overflow-visible"
          aria-hidden="true"
        >
          <path
            d={miniEcgPath}
            fill="none"
            stroke={ecgColor}
            strokeOpacity="0.32"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={miniEcgPath}
            fill="none"
            stroke={ecgColor}
            strokeWidth="1.8"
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
        </svg>
        <div className="flex flex-col items-end leading-none tabular-nums">
          <span className="text-[10.5px] font-black" style={{ color: ecgColor }}>
            {currentVitals.hr}
          </span>
          <span
            className={`text-[8.5px] font-bold ${
              spo2Severity === 'critical'
                ? 'text-rose-300'
                : spo2Severity === 'warning'
                ? 'text-amber-300'
                : 'text-sky-300'
            }`}
          >
            %{currentVitals.spo2}
          </span>
        </div>
        <Activity className="w-3 h-3 text-slate-400 shrink-0" />
      </button>

      {/* Bottom Cozy Handheld RPG Dialogue Box + 1-Tap Clinical Log Button */}
      <div
        role="button"
        tabIndex={0}
        onClick={() => {
          triggerHaptic('selection');
          onOpenNotes();
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            onOpenNotes();
          }
        }}
        aria-label="Klinik Epikriz Kayıtlarını Aç"
        className={`cursor-pointer absolute bottom-2.5 left-2.5 right-2.5 px-3 py-2 rounded-2xl border-2 backdrop-blur-md text-[11px] leading-[1.32] flex items-start gap-2 ${
          latestEvent?.kind === 'treatment_alarm'
            ? 'bg-rose-600/95 border-rose-300 text-white font-extrabold shadow-lg'
            : latestEvent?.kind === 'diagnosis_correct'
            ? 'bg-emerald-600/95 border-emerald-300 text-white font-extrabold shadow-lg'
            : isLight
            ? 'bg-white/95 border-slate-200/95 text-slate-800 shadow-[0_4px_14px_rgba(15,23,42,0.1)]'
            : 'bg-[#0C1424]/93 border-white/18 text-slate-100 shadow-lg'
        }`}
      >
        <span
          className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-black uppercase tracking-wide shrink-0 mt-0.5 ${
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

        <p className="font-semibold line-clamp-3 min-w-0 flex-1">
          {dialogueText}
        </p>

        {clueCount > 1 && (
          <span
            className={`shrink-0 px-2 py-1 rounded-xl border text-[10px] font-extrabold inline-flex items-center gap-1 ${
              latestEvent?.kind === 'treatment_alarm' ||
              latestEvent?.kind === 'diagnosis_correct'
                ? 'bg-white/20 border-white/30 text-white'
                : isLight
                ? 'bg-slate-100 border-slate-200 text-slate-700'
                : 'bg-white/10 border-white/15 text-slate-200'
            }`}
          >
            <ClipboardList className="w-3 h-3" />
            <span>{clueCount}</span>
          </span>
        )}
      </div>
    </div>
  );
};

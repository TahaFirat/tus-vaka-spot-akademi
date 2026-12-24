import React from 'react';
import { Activity, AlertTriangle, HeartPulse, ShieldCheck, X } from 'lucide-react';
import { EcgRhythmType, PatientVitals } from '../../data/medcase/medcaseTypes';
import {
  calculateMAP,
  getPatientAgeGroup,
  getVitalReferenceRange,
  getVitalSeverity,
  getVitalTrendDirection,
  resolveLiveEcgRhythm,
  VitalSeverity,
} from '../../services/medcaseEngine';
import { triggerHaptic } from '../../services/nativeBridge';

interface PatientMonitorModalProps {
  isOpen: boolean;
  onClose: () => void;
  patientLabel: string;
  ageLabel?: string;
  ecgRhythm: EcgRhythmType;
  initialVitals: PatientVitals;
  currentVitals: PatientVitals;
  stability: number;
  elapsedMinutes: number;
}

const ECG_PATHS: Record<EcgRhythmType, { label: string; color: string; path: string }> = {
  normal: {
    label: 'Sinüs Ritmi',
    color: '#22c55e',
    path: 'M0,36 L24,36 Q29,30 34,36 L44,36 L48,40 L54,10 L60,46 L65,36 L78,36 Q86,24 94,36 L124,36 Q129,30 134,36 L144,36 L148,40 L154,10 L160,46 L165,36 L178,36 Q186,24 194,36 L224,36 Q229,30 234,36 L244,36 L248,40 L254,10 L260,46 L265,36 L278,36 Q286,24 294,36 L320,36',
  },
  bradycardia: {
    label: 'Sinüs Bradikardisi',
    color: '#38bdf8',
    path: 'M0,36 L42,36 Q48,30 54,36 L66,36 L70,40 L76,10 L82,46 L87,36 L104,36 Q113,24 122,36 L202,36 Q208,30 214,36 L226,36 L230,40 L236,10 L242,46 L247,36 L264,36 Q273,24 282,36 L320,36',
  },
  svt: {
    label: 'SVT (Düzenli Dar QRS • P Yok)',
    color: '#f43f5e',
    path: 'M0,36 L6,36 L9,10 L12,44 L16,36 L24,36 L27,10 L30,44 L34,36 L42,36 L45,10 L48,44 L52,36 L60,36 L63,10 L66,44 L70,36 L78,36 L81,10 L84,44 L88,36 L96,36 L99,10 L102,44 L106,36 L114,36 L117,10 L120,44 L124,36 L132,36 L135,10 L138,44 L142,36 L150,36 L153,10 L156,44 L160,36 L168,36 L171,10 L174,44 L178,36 L186,36 L189,10 L192,44 L196,36 L204,36 L207,10 L210,44 L214,36 L222,36 L225,10 L228,44 L232,36 L240,36 L243,10 L246,44 L250,36 L258,36 L261,10 L264,44 L268,36 L276,36 L279,10 L282,44 L286,36 L294,36 L297,10 L300,44 L304,36 L320,36',
  },
  st_elevation: {
    label: 'ST Elevasyonu (AKS / V4R)',
    color: '#f43f5e',
    path: 'M0,38 L20,38 Q25,32 30,38 L40,38 L44,41 L50,12 L55,34 L62,22 L78,24 Q86,18 94,38 L120,38 Q125,32 130,38 L140,38 L144,41 L150,12 L155,34 L162,22 L178,24 Q186,18 194,38 L220,38 Q225,32 230,38 L240,38 L244,41 L250,12 L255,34 L262,22 L278,24 Q286,18 294,38 L320,38',
  },
  tachycardia: {
    label: 'Sinüs Taşikardisi',
    color: '#f59e0b',
    path: 'M0,36 L10,36 Q14,30 18,36 L24,36 L28,40 L33,10 L38,44 L42,36 L49,36 Q54,26 59,36 L68,36 Q72,30 76,36 L82,36 L86,40 L91,10 L96,44 L100,36 L107,36 Q112,26 117,36 L126,36 Q130,30 134,36 L140,36 L144,40 L149,10 L154,44 L158,36 L165,36 Q170,26 175,36 L184,36 Q188,30 192,36 L198,36 L202,40 L207,10 L212,44 L216,36 L223,36 Q228,26 233,36 L242,36 Q246,30 250,36 L256,36 L260,40 L265,10 L270,44 L274,36 L281,36 Q286,26 291,36 L300,36 Q304,30 308,36 L320,36',
  },
  afib: {
    label: 'Atriyal Fibrilasyon (Düzensiz)',
    color: '#f59e0b',
    path: 'M0,36 Q5,34 10,37 Q15,35 20,36 L24,10 L29,46 L34,36 Q42,38 50,34 Q58,37 66,36 L70,11 L75,45 L80,36 Q86,33 92,38 L96,10 L101,46 L106,36 Q118,35 130,38 Q140,34 150,36 L154,10 L159,46 L164,36 Q172,38 180,35 L184,11 L189,45 L194,36 Q204,34 214,38 Q224,35 234,36 L238,10 L243,46 L248,36 Q256,38 264,35 Q272,37 280,36 L284,11 L289,45 L294,36 Q308,34 320,36',
  },
  hyperkalemia: {
    label: 'Sivri T + Geniş QRS (Hiperkalemi)',
    color: '#ef4444',
    path: 'M0,40 L22,40 L28,44 L36,16 L46,48 L56,38 L66,6 L76,40 L108,40 L114,44 L122,16 L132,48 L142,38 L152,6 L162,40 L194,40 L200,44 L208,16 L218,48 L228,38 L238,6 L248,40 L280,40 L286,44 L294,16 L304,48 L314,38 L320,26',
  },
  alternans: {
    label: 'Düşük Voltaj / Elektriksel Alternans',
    color: '#38bdf8',
    path: 'M0,36 L20,36 L24,20 L28,41 L32,36 L48,36 Q53,31 58,36 L76,36 L80,29 L84,39 L88,36 L104,36 Q109,32 114,36 L132,36 L136,19 L140,42 L144,36 L160,36 Q165,31 170,36 L188,36 L192,29 L196,39 L200,36 L216,36 Q221,32 226,36 L244,36 L248,19 L252,42 L256,36 L272,36 Q277,31 282,36 L300,36 L304,29 L308,39 L312,36 L320,36',
  },
};

function severityStyles(sev: VitalSeverity): {
  text: string;
  border: string;
  bg: string;
  badge: string;
} {
  if (sev === 'critical') {
    return {
      text: 'text-rose-400',
      border: 'border-rose-500/50',
      bg: 'bg-rose-500/12',
      badge: 'KRİTİK',
    };
  }
  if (sev === 'warning') {
    return {
      text: 'text-amber-300',
      border: 'border-amber-400/40',
      bg: 'bg-amber-500/10',
      badge: 'UYARI',
    };
  }
  return {
    text: 'text-emerald-400',
    border: 'border-emerald-500/30',
    bg: 'bg-emerald-500/8',
    badge: 'NORMAL',
  };
}

function trendArrow(
  key: keyof PatientVitals,
  current: number,
  initial: number,
  ageGroup: ReturnType<typeof getPatientAgeGroup>
): { symbol: string; cls: string } | null {
  const diff = current - initial;
  if (Math.abs(diff) < 0.2) return null;
  const dir = getVitalTrendDirection(key, current, initial, ageGroup);
  const cls =
    dir === 'improved'
      ? 'text-emerald-400'
      : dir === 'worsened'
      ? 'text-rose-400'
      : 'text-slate-300';
  return diff > 0
    ? { symbol: `▲ +${Number.isInteger(diff) ? diff : diff.toFixed(1)}`, cls }
    : { symbol: `▼ ${Number.isInteger(diff) ? diff : diff.toFixed(1)}`, cls };
}

export const PatientMonitorModal: React.FC<PatientMonitorModalProps> = ({
  isOpen,
  onClose,
  patientLabel,
  ageLabel,
  ecgRhythm,
  initialVitals,
  currentVitals,
  stability,
  elapsedMinutes,
}) => {
  if (!isOpen) return null;

  const ageGroup = getPatientAgeGroup(ageLabel || patientLabel);
  const isArrest = stability <= 0 || currentVitals.hr <= 0;
  const liveRhythm = resolveLiveEcgRhythm(ecgRhythm, currentVitals.hr, ageGroup);
  const ecg = isArrest
    ? { label: 'Asistol / Mavi Kod', color: '#f43f5e', path: 'M0,36 L320,36' }
    : ECG_PATHS[liveRhythm] || ECG_PATHS.normal;
  const mapValue = isArrest ? 0 : calculateMAP(currentVitals.sbp, currentVitals.dbp);
  const sweepSec = Math.max(1.4, Math.min(3.8, (60 / Math.max(35, currentVitals.hr || 60)) * 3.2));

  const bpSeverity: VitalSeverity =
    getVitalSeverity('sbp', currentVitals.sbp, ageGroup) === 'critical' ||
    getVitalSeverity('dbp', currentVitals.dbp, ageGroup) === 'critical'
      ? 'critical'
      : getVitalSeverity('sbp', currentVitals.sbp, ageGroup) === 'warning' ||
        getVitalSeverity('dbp', currentVitals.dbp, ageGroup) === 'warning'
      ? 'warning'
      : 'normal';

  const tiles: Array<{
    key: string;
    label: string;
    value: string;
    unit: string;
    refLabel: string;
    sev: VitalSeverity;
    trend: { symbol: string; cls: string } | null;
  }> = [
    {
      key: 'hr',
      label: 'KTA (NABIZ)',
      value: String(currentVitals.hr),
      unit: '/dk',
      refLabel: `Ref: ${getVitalReferenceRange('hr', ageGroup)}`,
      sev: getVitalSeverity('hr', currentVitals.hr, ageGroup),
      trend: trendArrow('hr', currentVitals.hr, initialVitals.hr, ageGroup),
    },
    {
      key: 'bp',
      label: 'KAN BASINCI',
      value: `${currentVitals.sbp}/${currentVitals.dbp}`,
      unit: `OAB ${mapValue}`,
      refLabel: `Ref: ${getVitalReferenceRange('sbp', ageGroup)}`,
      sev: bpSeverity,
      trend: trendArrow('sbp', currentVitals.sbp, initialVitals.sbp, ageGroup),
    },
    {
      key: 'spo2',
      label: 'SpO2',
      value: `${currentVitals.spo2}`,
      unit: '%',
      refLabel: `Ref: ${getVitalReferenceRange('spo2', ageGroup)}`,
      sev: getVitalSeverity('spo2', currentVitals.spo2, ageGroup),
      trend: trendArrow('spo2', currentVitals.spo2, initialVitals.spo2, ageGroup),
    },
    {
      key: 'rr',
      label: 'SOLUNUM',
      value: String(currentVitals.rr),
      unit: '/dk',
      refLabel: `Ref: ${getVitalReferenceRange('rr', ageGroup)}`,
      sev: getVitalSeverity('rr', currentVitals.rr, ageGroup),
      trend: trendArrow('rr', currentVitals.rr, initialVitals.rr, ageGroup),
    },
    {
      key: 'temp',
      label: 'ATEŞ',
      value: currentVitals.temp.toFixed(1),
      unit: '°C',
      refLabel: `Ref: ${getVitalReferenceRange('temp', ageGroup)}`,
      sev: getVitalSeverity('temp', currentVitals.temp, ageGroup),
      trend: trendArrow('temp', currentVitals.temp, initialVitals.temp, ageGroup),
    },
    {
      key: 'gcs',
      label: 'GKS',
      value: `${currentVitals.gcs}/15`,
      unit: 'skor',
      refLabel: `Ref: ${getVitalReferenceRange('gcs', ageGroup)}`,
      sev: getVitalSeverity('gcs', currentVitals.gcs, ageGroup),
      trend: trendArrow('gcs', currentVitals.gcs, initialVitals.gcs, ageGroup),
    },
  ];

  const stabilityColor =
    stability >= 75
      ? 'from-emerald-500 to-teal-400'
      : stability >= 45
      ? 'from-amber-500 to-orange-400'
      : 'from-rose-600 to-red-500';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Canlı Hasta Monitörü"
    >
      <div className="w-full max-w-md rounded-3xl bg-[#070B12] border border-slate-700/80 text-slate-100 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between gap-2 bg-[#0B111C]">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold tracking-wider uppercase text-emerald-400 flex items-center gap-1.5">
                <HeartPulse className="w-3.5 h-3.5" />
                <span>HASTA MONİTÖRÜ • CANLI</span>
              </div>
              <div className="text-[11px] text-slate-400 truncate mt-0.5">
                {patientLabel} • T+{String(elapsedMinutes).padStart(2, '0')} dk
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onClose();
            }}
            aria-label="Monitörü Kapat"
            className="w-8 h-8 rounded-full bg-white/8 hover:bg-white/15 border border-white/10 flex items-center justify-center text-slate-300 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3.5">
          {/* Animated ECG Trace */}
          <div className="rounded-2xl bg-[#04070C] border border-slate-800 p-3 relative overflow-hidden">
            <div className="flex items-center justify-between text-[10.5px] font-bold mb-1.5">
              <span className="inline-flex items-center gap-1 text-slate-300">
                <Activity className="w-3.5 h-3.5" style={{ color: ecg.color }} />
                <span>DII / Monitör İzi • {ecg.label}</span>
              </span>
              <span className="font-mono text-slate-400 tabular-nums">
                25 mm/s
              </span>
            </div>

            <div className="relative h-14 overflow-hidden">
              <svg
                viewBox="0 0 320 56"
                className="w-full h-full"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <defs>
                  <pattern
                    id="ecg-grid"
                    width="16"
                    height="16"
                    patternUnits="userSpaceOnUse"
                  >
                    <path
                      d="M 16 0 L 0 0 0 16"
                      fill="none"
                      stroke="rgba(34,197,94,0.08)"
                      strokeWidth="0.7"
                    />
                  </pattern>
                </defs>
                <rect width="320" height="56" fill="url(#ecg-grid)" />
                <path
                  d={ecg.path}
                  fill="none"
                  stroke={ecg.color}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{
                    filter: `drop-shadow(0 0 4px ${ecg.color})`,
                    strokeDasharray: 520,
                    animation: `medcase-ecg-sweep ${sweepSec.toFixed(2)}s linear infinite`,
                  }}
                />
              </svg>
            </div>
            <style>{`
              @keyframes medcase-ecg-sweep {
                0% { stroke-dashoffset: 520; opacity: 0.85; }
                75% { stroke-dashoffset: 0; opacity: 1; }
                100% { stroke-dashoffset: 0; opacity: 0.65; }
              }
            `}</style>
          </div>

          {/* 2x3 Vital Sign Tiles */}
          <div className="grid grid-cols-2 gap-2.5">
            {tiles.map((t) => {
              const st = severityStyles(t.sev);
              return (
                <div
                  key={t.key}
                  className={`rounded-2xl border p-3 ${st.bg} ${st.border}`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-extrabold tracking-wider text-slate-400">
                      {t.label}
                    </span>
                    <span
                      className={`text-[9px] font-extrabold px-1.5 py-0.5 rounded-md bg-black/30 ${st.text}`}
                    >
                      {st.badge}
                    </span>
                  </div>
                  <div className="flex items-baseline gap-1 mt-1.5">
                    <span className={`text-2xl font-black font-mono tabular-nums ${st.text}`}>
                      {t.value}
                    </span>
                    <span className="text-[11px] font-semibold text-slate-400">
                      {t.unit}
                    </span>
                  </div>
                  {t.trend ? (
                    <div className="flex items-center justify-between gap-1 text-[10px] font-mono mt-0.5">
                      <span className={`font-bold whitespace-nowrap shrink-0 ${t.trend.cls}`}>
                        {t.trend.symbol}
                      </span>
                      <span className="text-slate-500 truncate">{t.refLabel}</span>
                    </div>
                  ) : (
                    <div className="text-[10px] font-mono font-semibold text-slate-500 mt-0.5">
                      {t.refLabel}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* Patient Stability Bar */}
          <div className="rounded-2xl bg-[#0D1420] border border-white/8 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="inline-flex items-center gap-1.5">
                {stability < 45 ? (
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                ) : (
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                )}
                <span>Genel Hasta Stabilitesi</span>
              </span>
              <span className="font-mono tabular-nums text-sm">%{stability}</span>
            </div>
            <div className="h-2.5 rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full bg-gradient-to-r ${stabilityColor} transition-all duration-300`}
                style={{ width: `${Math.max(4, stability)}%` }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onClose();
            }}
            className="w-full h-11 rounded-2xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-extrabold transition"
          >
            Müdahale Odasına Dön
          </button>
        </div>
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  CheckCircle2,
  Crown,
  Share2,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  XCircle,
} from 'lucide-react';
import {
  MedCaseAttemptRecord,
  MedCaseScenario,
} from '../../data/medcase/medcaseTypes';
import {
  buildShareableMedCaseCard,
  getDoctorRank,
  MEDCASE_BADGES,
} from '../../services/medcaseEngine';
import { ProTier, shareClinicalSummary, triggerHaptic } from '../../services/nativeBridge';
import {
  getPatientAvatarPath,
  resolvePatientAvatarKey,
} from './PixelPatientStage';

interface MedCaseDebriefViewProps {
  scenario: MedCaseScenario;
  attempt: MedCaseAttemptRecord;
  totalXp: number;
  streakDays: number;
  proTier: ProTier;
  isLight: boolean;
  isReviewMode?: boolean;
  nextExtraSlotLabel?: string | null;
  onStartNextExtra?: () => void;
  onBackToLobby: () => void;
  onOpenPaywall?: () => void;
}

export const MedCaseDebriefView: React.FC<MedCaseDebriefViewProps> = ({
  scenario,
  attempt,
  totalXp,
  streakDays,
  proTier,
  isLight,
  isReviewMode = false,
  nextExtraSlotLabel = null,
  onStartNextExtra,
  onBackToLobby,
  onOpenPaywall,
}) => {
  const [sharedOk, setSharedOk] = useState(false);
  const rank = getDoctorRank(totalXp);
  const s = attempt.scores;
  const avatarSrc = getPatientAvatarPath(resolvePatientAvatarKey(scenario));
  const wasArrest = attempt.finalStability <= 0;

  const gradeBadgeStyle =
    s.grade === 'S'
      ? 'from-amber-400 to-orange-500 text-white shadow-amber-500/30'
      : s.grade === 'A+' || s.grade === 'A'
      ? 'from-emerald-500 to-teal-500 text-white shadow-emerald-500/25'
      : s.grade === 'B+' || s.grade === 'B'
      ? 'from-blue-600 to-indigo-500 text-white shadow-blue-500/25'
      : 'from-rose-600 to-red-500 text-white shadow-rose-500/25';

  const cardSurface = isLight
    ? 'bg-white border-slate-200/90 text-slate-900 shadow-[0_1px_3px_rgba(15,23,42,0.04)]'
    : 'bg-[#121826] border-white/10 text-slate-100';

  const metrics = [
    { label: 'Anamnez & Muayene', score: s.anamnesisExam, color: 'bg-blue-500' },
    { label: 'Tetkik Verimliliği', score: s.diagnosticEfficiency, color: 'bg-cyan-500' },
    { label: 'Tanı Keskinliği', score: s.diagnosisAccuracy, color: 'bg-violet-500' },
    { label: 'Tedavi & Hasta Güvenliği', score: s.treatmentSafety, color: 'bg-emerald-500' },
  ];

  const handleShare = async () => {
    triggerHaptic('light');
    const text = buildShareableMedCaseCard(attempt, streakDays, rank.title);
    await shareClinicalSummary(text);
    setSharedOk(true);
    window.setTimeout(() => setSharedOk(false), 2000);
  };

  const newlyBadges = MEDCASE_BADGES.filter((b) =>
    attempt.newlyUnlockedBadgeIds.includes(b.id)
  );
  const totalMissed =
    s.missedCriticalQuestions.length +
    s.missedCriticalExams.length +
    s.missedCriticalTests.length;

  return (
    <div className="space-y-3 pb-6">
      {/* Clean Distraction-Free Top Return Bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onBackToLobby();
          }}
          className={`game-tactile h-9 px-3 rounded-xl border border-b-2 text-xs font-extrabold inline-flex items-center gap-1.5 ${
            isLight
              ? 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
              : 'bg-white/8 border-white/12 text-slate-200 hover:bg-white/12'
          }`}
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Triyaja Dön</span>
        </button>

        <span
          className={`text-[11px] font-extrabold px-2.5 py-1 rounded-xl border ${
            isLight
              ? 'bg-white border-slate-200 text-slate-600'
              : 'bg-white/6 border-white/10 text-slate-300'
          }`}
        >
          {isReviewMode ? 'Arşiv Karnesi' : 'Vaka Karnesi'} • {scenario.code}
        </span>
      </div>

      {/* Hero Scorecard */}
      <div className={`rounded-3xl border p-4 space-y-4 ${cardSurface}`}>
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <img
              src={avatarSrc}
              alt="Hasta"
              className={`w-14 h-14 rounded-2xl border object-cover shrink-0 ${
                isLight ? 'border-slate-200' : 'border-white/15'
              }`}
            />
            <div className="space-y-1 min-w-0">
              <span
                className={`text-[10px] font-extrabold uppercase tracking-wider block ${
                  isReviewMode
                    ? isLight
                      ? 'text-blue-600'
                      : 'text-blue-400'
                    : wasArrest || s.hitContraindication || attempt.finalStability < 55
                    ? isLight
                      ? 'text-rose-600'
                      : 'text-rose-400'
                    : attempt.finalStability >= 70
                    ? isLight
                      ? 'text-emerald-600'
                      : 'text-emerald-400'
                    : isLight
                    ? 'text-blue-600'
                    : 'text-blue-400'
                }`}
              >
                {isReviewMode
                  ? 'Arşiv'
                  : wasArrest
                  ? 'Mavi Kod • Hasta Arrest Oldu'
                  : s.hitContraindication || attempt.finalStability < 55
                  ? 'Komplikasyonla Yoğun Bakıma Alındı'
                  : attempt.finalStability >= 70
                  ? 'Hasta Stabilize Edildi!'
                  : 'Vaka Tamamlandı'}{' '}
                • {scenario.code}
              </span>
              <h2 className="text-sm font-extrabold leading-snug line-clamp-2">
                {scenario.tusDebrief.goldStandardDiagnosis}
              </h2>
              <div className="flex flex-wrap items-center gap-1 pt-0.5">
                <span
                  className={`px-2 py-0.5 rounded-lg text-[10.5px] font-extrabold tabular-nums ${
                    isLight
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-emerald-500/15 text-emerald-300'
                  }`}
                >
                  +{s.xpEarned} XP
                </span>
                <span
                  className={`px-2 py-0.5 rounded-lg text-[10.5px] font-extrabold tabular-nums ${
                    isLight
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'bg-blue-500/15 text-blue-300'
                  }`}
                >
                  {s.totalScore}/100
                </span>
                <span
                  className={`px-2 py-0.5 rounded-lg text-[10.5px] font-bold tabular-nums ${
                    isLight
                      ? 'bg-slate-100 text-slate-700'
                      : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {attempt.elapsedMinutes}dk • ♥%{attempt.finalStability}
                </span>
              </div>
            </div>
          </div>

          <div
            className={`w-15 h-15 rounded-2xl bg-gradient-to-br ${gradeBadgeStyle} shadow-lg flex flex-col items-center justify-center shrink-0`}
          >
            <span className="text-2xl font-black leading-none">{s.grade}</span>
            <span className="text-[9px] font-extrabold opacity-90 mt-0.5">NOT</span>
          </div>
        </div>

        {/* Bonus XP Chips */}
        {s.bonusLabels.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {s.bonusLabels.map((lbl) => (
              <span
                key={lbl}
                className={`px-2 py-0.5 rounded-full text-[10.5px] font-extrabold inline-flex items-center gap-1 ${
                  isLight
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-amber-500/15 text-amber-300'
                }`}
              >
                <Sparkles className="w-3 h-3" />
                {lbl}
              </span>
            ))}
          </div>
        )}

        {/* Rank Bar */}
        <div
          className={`rounded-2xl p-3 space-y-1.5 ${
            isLight ? 'bg-slate-50' : 'bg-white/[0.04]'
          }`}
        >
          <div className="flex items-center justify-between text-xs font-extrabold">
            <span className="inline-flex items-center gap-1.5">
              <Stethoscope className="w-3.5 h-3.5 text-blue-500" />
              Lv.{rank.level} {rank.title}
            </span>
            <span className="tabular-nums text-[11px] opacity-75">
              {totalXp} XP {rank.nextXp ? `/ ${rank.nextXp}` : '(MAKS)'}
            </span>
          </div>
          <div
            className={`h-2 rounded-full overflow-hidden ${
              isLight ? 'bg-slate-200' : 'bg-white/10'
            }`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-blue-600 to-emerald-500 transition-all duration-500"
              style={{ width: `${rank.progressPct}%` }}
            />
          </div>
        </div>

        {/* Newly Unlocked Badges */}
        {!isReviewMode && newlyBadges.length > 0 && (
          <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 p-3 space-y-1.5">
            <div
              className={`text-[11px] font-extrabold flex items-center gap-1.5 ${
                isLight ? 'text-amber-800' : 'text-amber-300'
              }`}
            >
              <Award className="w-4 h-4" />
              <span>Yeni Rozet Kazanıldı!</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {newlyBadges.map((b) => (
                <span
                  key={b.id}
                  className="px-2.5 py-1 rounded-xl bg-amber-500 text-white text-[11px] font-extrabold"
                >
                  {b.title}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* 4-Dimension Performance Bars */}
        <div className="space-y-2.5">
          {metrics.map((m) => (
            <div key={m.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>{m.label}</span>
                <span className="tabular-nums font-extrabold">%{m.score}</span>
              </div>
              <div
                className={`h-2 rounded-full overflow-hidden ${
                  isLight ? 'bg-slate-100' : 'bg-white/8'
                }`}
              >
                <div
                  className={`h-full rounded-full ${m.color} transition-all duration-500`}
                  style={{ width: `${Math.max(4, m.score)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Missed Critical Actions (Clinical Blind Spots) */}
      {(totalMissed > 0 || s.hitContraindication || s.unnecessaryTestCount > 0) && (
        <div
          className={`rounded-2xl border p-3.5 space-y-2 text-xs ${
            isLight
              ? 'bg-amber-50/80 border-amber-200 text-amber-950'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-100'
          }`}
        >
          <div
            className={`font-extrabold flex items-center gap-1.5 ${
              isLight ? 'text-amber-800' : 'text-amber-300'
            }`}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Klinik Kör Noktalar</span>
          </div>
          {s.hitContraindication && (
            <p
              className={`font-bold ${
                isLight ? 'text-rose-700' : 'text-rose-300'
              }`}
            >
              • Kontrendikasyon tuzağı tetiklendi! Sınavda bu hatayı mutlaka önle.
            </p>
          )}
          {s.unnecessaryTestCount > 0 && (
            <p className="font-semibold">
              • {s.unnecessaryTestCount} adet gereksiz/yavaş tetkik istendi.
            </p>
          )}
          {s.missedCriticalQuestions.map((x) => (
            <p key={x}>• Kaçırılan kritik anamnez: <strong>{x}</strong></p>
          ))}
          {s.missedCriticalExams.map((x) => (
            <p key={x}>• Kaçırılan kritik muayene: <strong>{x}</strong></p>
          ))}
          {s.missedCriticalTests.map((x) => (
            <p key={x}>• İstenmeyen kritik tetkik: <strong>{x}</strong></p>
          ))}
        </div>
      )}

      {/* TUS Gold Debrief */}
      <div className={`rounded-2xl border p-4 space-y-2.5 text-xs leading-relaxed ${cardSurface}`}>
        <div className="text-sm font-extrabold flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <span>TUS Klinik Altın Özeti</span>
        </div>

        <div className={`rounded-xl p-3 space-y-1 ${isLight ? 'bg-emerald-50 border border-emerald-200/80' : 'bg-emerald-500/10'}`}>
          <div className={`font-extrabold ${isLight ? 'text-emerald-700' : 'text-emerald-300'}`}>
            İlk Tercih Yönetim
          </div>
          <p className="font-semibold">{scenario.tusDebrief.firstLineManagement}</p>
        </div>

        <div className={`rounded-xl p-3 space-y-1 ${isLight ? 'bg-rose-50 border border-rose-200/80' : 'bg-rose-500/10'}`}>
          <div className={`font-extrabold ${isLight ? 'text-rose-700' : 'text-rose-300'}`}>
            Kırmızı Bayrak / Kontrendikasyon
          </div>
          <p className="font-semibold">{scenario.tusDebrief.redFlagContraindication}</p>
        </div>

        <div className={`rounded-xl p-3 space-y-1 ${isLight ? 'bg-blue-50 border border-blue-200/80' : 'bg-blue-500/10'}`}>
          <div className={`font-extrabold ${isLight ? 'text-blue-700' : 'text-blue-300'}`}>
            TUS Altın Kuralı
          </div>
          <p className="font-semibold">{scenario.tusDebrief.highYieldPearl}</p>
        </div>

        <div className={`rounded-xl p-3 space-y-1 ${isLight ? 'bg-slate-50' : 'bg-white/[0.04]'}`}>
          <div className="font-extrabold opacity-80">ÖSYM İpucu</div>
          <p>{scenario.tusDebrief.osymTip}</p>
        </div>
      </div>

      {/* Collapsible 5-Option Differential Table */}
      <details className={`rounded-2xl border p-3.5 group ${cardSurface}`}>
        <summary className="text-xs font-extrabold cursor-pointer list-none flex items-center justify-between">
          <span>Ayırıcı Tanı Özeti (5 Şık)</span>
          <span className="text-[10.5px] font-bold opacity-60 group-open:hidden">
            Göster
          </span>
          <span className="text-[10.5px] font-bold opacity-60 hidden group-open:inline">
            Gizle
          </span>
        </summary>
        <div className="space-y-1.5 pt-2.5">
          {scenario.diagnosisOptions.map((dx) => (
            <div
              key={dx.id}
              className={`rounded-xl border p-2.5 text-xs flex items-start gap-2 ${
                dx.isCorrect
                  ? isLight
                    ? 'bg-emerald-50 border-emerald-200'
                    : 'bg-emerald-500/10 border-emerald-500/30'
                  : isLight
                  ? 'bg-slate-50 border-slate-200/80'
                  : 'bg-white/[0.03] border-white/8'
              }`}
            >
              {dx.isCorrect ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" />
              ) : (
                <XCircle className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-extrabold">{dx.title}</div>
                <p className="opacity-80 mt-0.5 leading-snug">{dx.differentialReason}</p>
              </div>
            </div>
          ))}
        </div>
      </details>

      {/* Free Demo Post-Case Soft PRO Prompt (Shown ONLY for free users — NEVER for PRO subscribers!) */}
      {proTier === 'free' && onOpenPaywall && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic('medium');
            onOpenPaywall();
          }}
          className="w-full rounded-2xl bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white p-3.5 text-left flex items-center justify-between gap-3 shadow-md shadow-blue-600/20 transition"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Crown className="w-5 h-5 shrink-0" />
            <div>
              <div className="text-xs font-extrabold">
                TUS Akademi PRO ile Her Gün 3 Klinik Vaka!
              </div>
              <div className="text-[11px] opacity-90 font-semibold">
                Tüm abonelik ve Ömür Boyu PRO planlarına dahil
              </div>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-white/20 text-[11px] font-extrabold shrink-0">
            PRO Aç
          </span>
        </button>
      )}

      {/* Optional "+1 Ek Vaka" Button for ALL PRO Users (Monthly, 6-Month & Lifetime!) */}
      {!isReviewMode && nextExtraSlotLabel && onStartNextExtra && (
        <button
          type="button"
          onClick={() => {
            triggerHaptic('medium');
            onStartNextExtra();
          }}
          className="game-tactile w-full rounded-2xl bg-emerald-600 hover:bg-emerald-500 border-b-[4px] border-emerald-800 text-white p-3.5 text-left flex items-center justify-between gap-3 shadow-md"
        >
          <div>
            <div className="text-xs font-extrabold">
              Enerjin Varsa Devam Et: {nextExtraSlotLabel}
            </div>
            <div className="text-[11px] opacity-90 font-medium">
              İstersen hemen yeni bir hasta al, istersen bugünlük burada bırak
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-xl bg-white/20 text-[11px] font-extrabold shrink-0">
            Al →
          </span>
        </button>
      )}

      {/* Actions */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleShare}
          className={`game-tactile h-12 rounded-2xl border-2 border-b-[4px] font-extrabold text-xs inline-flex items-center justify-center gap-1.5 ${
            isLight
              ? 'bg-white border-slate-200 hover:bg-slate-50 text-slate-800'
              : 'bg-white/[0.06] border-white/14 hover:bg-white/10 text-slate-100'
          }`}
        >
          <Share2 className="w-4 h-4" />
          <span>{sharedOk ? 'Kopyalandı!' : 'Skoru Paylaş'}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            triggerHaptic('light');
            onBackToLobby();
          }}
          className="game-tactile h-12 rounded-2xl bg-blue-600 hover:bg-blue-500 border-b-[4px] border-blue-800 text-white font-extrabold text-xs"
        >
          Triyaja Dön
        </button>
      </div>
    </div>
  );
};

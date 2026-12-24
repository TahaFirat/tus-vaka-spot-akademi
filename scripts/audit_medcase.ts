import fs from 'node:fs';
import path from 'node:path';
import {
  ALL_MEDCASE_SCENARIOS,
  ALL_PATIENT_AVATAR_KEYS,
  getDailyMedCaseSlate,
  resolvePatientAvatarKey,
  SCENARIO_AVATAR_MAP,
} from '../src/data/medcase';
import {
  applyDelayDeterioration,
  applyTimeCourseVitalDrift,
  applyVitalDelta,
  calculateMAP,
  clampStability,
  createInitialSession,
  DEFAULT_MEDCASE_STATE,
  deterministicShuffle,
  evaluateUnlockedBadges,
  getMedCaseQuotaStatus,
  getPatientAgeGroup,
  getScenarioTriageLevel,
  getVitalSeverity,
  getVitalTrendDirection,
  resolveLiveEcgRhythm,
  scoreMedCaseSession,
} from '../src/services/medcaseEngine';
import {
  mergeProTiers,
  PRO_MONTHLY_PRODUCT_ID,
  PRO_PRODUCT_ID,
  PRO_SIXMONTH_PRODUCT_ID,
  resolveProTierFromProductId,
} from '../src/services/nativeBridge';

function assert(cond: boolean, msg: string, errors: string[]) {
  if (!cond) errors.push(msg);
}

function runAudit() {
  const errors: string[] = [];
  const validBranches = new Set(['dahiliye', 'pediatri', 'cerrahi', 'kadindogum']);
  const validRhythms = new Set([
    'normal',
    'st_elevation',
    'tachycardia',
    'bradycardia',
    'svt',
    'afib',
    'hyperkalemia',
    'alternans',
  ]);
  const seenIds = new Set<string>();
  const seenCodes = new Set<string>();
  const branchCounts: Record<string, number> = {};
  const avatarUsage: Record<string, number> = {};
  let totalTreatmentsSimulated = 0;

  assert(
    ALL_MEDCASE_SCENARIOS.length === 50,
    `Expected 50 scenarios, found ${ALL_MEDCASE_SCENARIOS.length}`,
    errors
  );

  assert(
    ALL_PATIENT_AVATAR_KEYS.length === 26,
    `Expected 26 unique patient avatars, found ${ALL_PATIENT_AVATAR_KEYS.length}`,
    errors
  );

  // Verify every single one of the 26 cozy pixel characters has both portrait & face avatar WebP files on disk
  const publicMedcaseDir = path.resolve(process.cwd(), 'public', 'medcase');
  for (const key of ALL_PATIENT_AVATAR_KEYS) {
    const pFile = path.join(publicMedcaseDir, `patient_${key}.webp`);
    const aFile = path.join(publicMedcaseDir, `avatar_${key}.webp`);
    assert(fs.existsSync(pFile) && fs.statSync(pFile).size > 2000, `Missing/empty portrait WebP: ${pFile}`, errors);
    assert(fs.existsSync(aFile) && fs.statSync(aFile).size > 1000, `Missing/empty avatar WebP: ${aFile}`, errors);
  }

  for (const sc of ALL_MEDCASE_SCENARIOS) {
    const tag = `[${sc.code || sc.id}]`;
    assert(!seenIds.has(sc.id), `${tag} duplicate id: ${sc.id}`, errors);
    assert(!seenCodes.has(sc.code), `${tag} duplicate code: ${sc.code}`, errors);
    seenIds.add(sc.id);
    seenCodes.add(sc.code);

    assert(validBranches.has(sc.branchId), `${tag} invalid branchId ${sc.branchId}`, errors);
    branchCounts[sc.branchId] = (branchCounts[sc.branchId] || 0) + 1;
    assert(validRhythms.has(sc.ecgRhythm), `${tag} invalid ecgRhythm ${sc.ecgRhythm}`, errors);

    const v = sc.initialVitals;
    const ageGroup = getPatientAgeGroup(sc.patientProfile.ageLabel);
    const avatarKey = resolvePatientAvatarKey(sc);
    assert(Boolean(SCENARIO_AVATAR_MAP[sc.id]), `${tag} missing explicit entry in SCENARIO_AVATAR_MAP`, errors);
    avatarUsage[avatarKey] = (avatarUsage[avatarKey] || 0) + 1;

    // Verify visual gender & age-group fidelity against patientProfile
    const isFemaleAvatar =
      avatarKey.includes('female') || avatarKey.startsWith('pregnant') || avatarKey === 'baby_girl';
    const isMaleAvatar =
      avatarKey.includes('male') || avatarKey === 'child' || avatarKey === 'child_2' || avatarKey === 'baby';
    if (sc.patientProfile.sex === 'Kadın') {
      assert(isFemaleAvatar, `${tag} Kadın patient mapped to non-female avatar: ${avatarKey}`, errors);
    } else {
      assert(isMaleAvatar, `${tag} Erkek patient mapped to non-male avatar: ${avatarKey}`, errors);
    }
    if (ageGroup === 'newborn' || ageGroup === 'infant') {
      assert(avatarKey === 'baby' || avatarKey === 'baby_girl', `${tag} infant mapped to non-baby avatar: ${avatarKey}`, errors);
    } else if (ageGroup === 'child') {
      assert(avatarKey === 'child' || avatarKey === 'child_2', `${tag} child mapped to non-child avatar: ${avatarKey}`, errors);
    } else {
      assert(
        avatarKey !== 'baby' && avatarKey !== 'baby_girl' && avatarKey !== 'child' && avatarKey !== 'child_2',
        `${tag} adult mapped to pediatric avatar: ${avatarKey}`,
        errors
      );
    }

    assert(v.hr >= 30 && v.hr <= 210, `${tag} hr out of range: ${v.hr}`, errors);
    assert(v.sbp >= 50 && v.sbp <= 230, `${tag} sbp out of range: ${v.sbp}`, errors);
    assert(
      v.dbp >= 25 && v.dbp <= 140 && v.sbp - v.dbp >= 18,
      `${tag} bp/pulse-pressure invalid: ${v.sbp}/${v.dbp}`,
      errors
    );
    assert(v.spo2 >= 60 && v.spo2 <= 100, `${tag} spo2 out of range: ${v.spo2}`, errors);
    assert(v.rr >= 6 && v.rr <= 55, `${tag} rr out of range: ${v.rr}`, errors);
    assert(v.temp >= 34.0 && v.temp <= 42.0, `${tag} temp out of range: ${v.temp}`, errors);
    assert(v.gcs >= 3 && v.gcs <= 15, `${tag} gcs out of range: ${v.gcs}`, errors);
    assert(sc.initialStability >= 40 && sc.initialStability <= 90, `${tag} stability out of range`, errors);

    // Real-world ECG rhythm vs HR consistency
    if (ageGroup === 'adult' && v.hr < 60) {
      assert(
        sc.ecgRhythm !== 'normal' && sc.ecgRhythm !== 'tachycardia',
        `${tag} adult HR=${v.hr} cannot have ecgRhythm=${sc.ecgRhythm}`,
        errors
      );
    }
    if ((ageGroup === 'infant' || ageGroup === 'newborn') && v.hr <= 162) {
      assert(
        sc.ecgRhythm !== 'tachycardia',
        `${tag} ${sc.patientProfile.ageLabel} HR=${v.hr} should not be labeled tachycardia`,
        errors
      );
    }

    assert(sc.anamnesisQuestions.length >= 4, `${tag} needs >=4 anamnesis questions`, errors);
    assert(
      sc.anamnesisQuestions.filter((q) => q.relevance === 'critical').length >= 2,
      `${tag} needs >=2 critical anamnesis questions`,
      errors
    );
    assert(sc.physicalExams.length >= 3, `${tag} needs >=3 physical exams`, errors);
    assert(
      sc.physicalExams.some((e) => e.isPathognomonic),
      `${tag} needs >=1 pathognomonic exam`,
      errors
    );
    assert(sc.diagnosticTests.length >= 3, `${tag} needs >=3 diagnostic tests`, errors);
    assert(
      sc.diagnosticTests.filter((t) => t.relevance === 'critical').length >= 1,
      `${tag} needs >=1 critical test`,
      errors
    );
    assert(
      sc.diagnosticTests.filter((t) => t.relevance === 'unnecessary').length >= 1,
      `${tag} needs >=1 unnecessary test`,
      errors
    );
    for (const t of sc.diagnosticTests) {
      if (t.relevance === 'unnecessary') {
        assert(
          t.timeCostMin >= 8 && (t.stabilityImpactIfDelayed ?? 0) >= 6,
          `${tag} unnecessary test ${t.id} needs realistic timeCostMin>=8 and stabilityImpactIfDelayed>=6`,
          errors
        );
      }
      if (t.relevance === 'critical') {
        assert(
          !t.stabilityImpactIfDelayed,
          `${tag} critical test ${t.id} should not carry stabilityImpactIfDelayed`,
          errors
        );
      }
    }

    // Zero raw markdown tokens (** or backticks) in any UI-rendered clinical string
    const serialized = JSON.stringify(sc);
    assert(
      !serialized.includes('**') && !serialized.includes('`'),
      `${tag} contains raw markdown (** or backtick) that renders literally in UI`,
      errors
    );

    // Real-world ESI triage: no critical-vital or acute ER case may be labeled YEŞİL
    const esi = getScenarioTriageLevel(sc);
    assert(
      esi !== 'YEŞİL',
      `${tag} acute clinical case must not be labeled YEŞİL triage`,
      errors
    );

    assert(sc.diagnosisOptions.length === 5, `${tag} must have exact 5 diagnosis options`, errors);
    const correctDx = sc.diagnosisOptions.filter((d) => d.isCorrect);
    assert(correctDx.length === 1, `${tag} must have exact 1 correct diagnosis`, errors);
    for (const dx of sc.diagnosisOptions) {
      if (!dx.isCorrect) {
        assert(dx.clueIfWrong.trim().length > 10, `${tag} wrong dx ${dx.id} missing clueIfWrong`, errors);
      }
      assert(dx.differentialReason.trim().length > 10, `${tag} dx ${dx.id} missing differentialReason`, errors);
    }

    assert(sc.treatmentOptions.length === 4, `${tag} must have exact 4 treatment options`, errors);
    assert(
      sc.treatmentOptions.filter((t) => t.outcome === 'optimal').length === 1,
      `${tag} must have exact 1 optimal treatment`,
      errors
    );
    assert(
      sc.treatmentOptions.filter((t) => t.outcome === 'contraindicated').length === 1,
      `${tag} must have exact 1 contraindicated treatment`,
      errors
    );

    // Simulate EVERY single treatment option's vital physiology!
    for (const tx of sc.treatmentOptions) {
      totalTreatmentsSimulated++;
      const nextV = applyVitalDelta(v, tx.vitalDelta);
      assert(
        nextV.sbp - nextV.dbp >= 16,
        `${tag} ${tx.id} post-tx pulse pressure collapsed: ${nextV.sbp}/${nextV.dbp}`,
        errors
      );
      assert(
        nextV.spo2 >= 50 && nextV.spo2 <= 100 && nextV.gcs >= 3 && nextV.gcs <= 15,
        `${tag} ${tx.id} invalid post-tx vitals`,
        errors
      );
      if (tx.outcome === 'optimal') {
        assert(tx.stabilityDelta > 0, `${tag} optimal ${tx.id} must raise stability`, errors);
      }
      if (tx.outcome === 'contraindicated') {
        assert(tx.stabilityDelta < 0, `${tag} contra ${tx.id} must drop stability`, errors);
      }
    }

    // End-to-end optimal & contraindicated scoring simulation for EVERY scenario!
    const optSess = {
      ...createInitialSession(sc, '2026-12-24'),
      askedQuestionIds: sc.anamnesisQuestions.filter((q) => q.relevance === 'critical').map((q) => q.id),
      performedExamIds: sc.physicalExams.filter((e) => e.relevance === 'critical').map((e) => e.id),
      orderedTestIds: sc.diagnosticTests.filter((t) => t.relevance === 'critical').map((t) => t.id),
      diagnosisSolved: true,
      finalTreatmentId: sc.treatmentOptions.find((t) => t.outcome === 'optimal')!.id,
    };
    const optScore = scoreMedCaseSession(sc, optSess, 1);
    assert(
      optScore.grade === 'S' && optScore.totalScore === 100,
      `${tag} perfect playthrough got ${optScore.grade}/${optScore.totalScore}`,
      errors
    );

    const badSess = {
      ...optSess,
      triggeredContraindicatedIds: [sc.treatmentOptions.find((t) => t.outcome === 'contraindicated')!.id],
    };
    const badScore = scoreMedCaseSession(sc, badSess, 1);
    assert(
      badScore.treatmentSafety <= 45,
      `${tag} contraindication penalty too weak: ${badScore.treatmentSafety}`,
      errors
    );

    const d = sc.tusDebrief;
    assert(Boolean(d.goldStandardDiagnosis.trim()), `${tag} empty goldStandardDiagnosis`, errors);
    assert(Boolean(d.firstLineManagement.trim()), `${tag} empty firstLineManagement`, errors);
    assert(Boolean(d.redFlagContraindication.trim()), `${tag} empty redFlagContraindication`, errors);
    assert(Boolean(d.highYieldPearl.trim()), `${tag} empty highYieldPearl`, errors);
    assert(Boolean(d.osymTip.trim()), `${tag} empty osymTip`, errors);
  }

  // Pediatric vs Adult PALS/AHA vital severity verification
  assert(getVitalSeverity('sbp', 68, 'newborn') === 'normal', 'Newborn SBP 68 must be normal', errors);
  assert(getVitalSeverity('hr', 136, 'infant') === 'normal', 'Infant HR 136 must be normal', errors);
  assert(getVitalSeverity('sbp', 90, 'infant') === 'normal', 'Infant SBP 90 must be normal', errors);
  assert(getVitalSeverity('rr', 28, 'infant') === 'normal', 'Infant RR 28 must be normal', errors);
  assert(getVitalSeverity('sbp', 72, 'child') === 'critical', 'Child SBP 72 shock must be critical', errors);
  assert(getVitalSeverity('sbp', 82, 'adult') === 'critical', 'Adult SBP 82 shock must be critical', errors);
  assert(calculateMAP(120, 80) === 93, 'MAP(120/80) must be 93', errors);
  assert(clampStability(-20) === 0, 'Stability floor must allow 0% Mavi Kod arrest', errors);

  // Live ECG adaptation, clinical trend direction, hypertensive delay & deterministic shuffle
  assert(resolveLiveEcgRhythm('svt', 192, 'adult') === 'svt', 'SVT at 192 must remain svt', errors);
  assert(resolveLiveEcgRhythm('svt', 84, 'adult') === 'normal', 'SVT converted to 84 must become normal sinus', errors);
  assert(resolveLiveEcgRhythm('normal', 118, 'adult') === 'tachycardia', 'Normal sinus accelerating to 118 must become tachycardia', errors);
  assert(resolveLiveEcgRhythm('tachycardia', 52, 'adult') === 'bradycardia', 'Adult HR 52 must become bradycardia', errors);
  assert(getVitalTrendDirection('spo2', 78, 96, 'adult') === 'worsened', 'SpO2 96->78 must be worsened', errors);
  assert(getVitalTrendDirection('sbp', 108, 74, 'adult') === 'improved', 'Shock SBP 74->108 must be improved', errors);
  const htnAfterDelay = applyDelayDeterioration({ hr: 112, sbp: 196, dbp: 108, spo2: 97, rr: 22, temp: 36.8, gcs: 15 }, 'adult');
  assert(htnAfterDelay.sbp >= 196, 'Delay on hypertensive emergency must NOT artificially improve SBP', errors);

  // Verify deterministic shuffle breaks the index-0 lock across all 50 scenarios
  const shuffledCorrectIndices = new Set(
    ALL_MEDCASE_SCENARIOS.map((s) =>
      deterministicShuffle(s.diagnosisOptions, `${s.id}-1700000000000-dx`).findIndex((d) => d.isCorrect)
    )
  );
  assert(
    shuffledCorrectIndices.size >= 4,
    `Deterministic shuffle should spread correct diagnosis across positions, got ${[...shuffledCorrectIndices].join(',')}`,
    errors
  );

  // Anti-cheat badge guard: blind guess (0 workup) or suboptimal hit must NOT unlock red_flag_shield
  const sampleSc = ALL_MEDCASE_SCENARIOS[0];
  const blindSess = {
    ...createInitialSession(sampleSc, '2026-12-24'),
    diagnosisSolved: true,
    finalTreatmentId: sampleSc.treatmentOptions.find((t) => t.outcome === 'optimal')!.id,
  };
  const blindScore = scoreMedCaseSession(sampleSc, blindSess, 1);
  const blindBadges = evaluateUnlockedBadges(
    [],
    [],
    {
      id: 't',
      caseId: sampleSc.id,
      caseCode: sampleSc.code,
      branchId: sampleSc.branchId,
      subTopic: sampleSc.subTopic,
      difficulty: sampleSc.difficulty,
      date: '2026-12-24',
      completedAtMs: 1,
      elapsedMinutes: 2,
      finalStability: 94,
      scores: blindScore,
      newlyUnlockedBadgeIds: [],
    },
    1,
    3
  );
  assert(
    !blindBadges.includes('red_flag_shield') && !blindBadges.includes('sharpshooter_3'),
    'Zero-workup blind guess must NOT unlock red_flag_shield or sharpshooter_3',
    errors
  );

  // Verify every single one of the 26 cozy pixel art characters is actively used!
  for (const key of ALL_PATIENT_AVATAR_KEYS) {
    assert((avatarUsage[key] || 0) >= 1, `Unused patient avatar character: ${key}`, errors);
  }

  // Daily slate uniqueness check across 30 days (3 distinct cases, 3 distinct branches, 3 distinct faces!)
  for (let day = 1; day <= 30; day++) {
    const dateStr = `2026-12-${String(day).padStart(2, '0')}`;
    const slate = getDailyMedCaseSlate(dateStr, [], []);
    assert(slate.length === 3, `Slate for ${dateStr} should have 3 cases`, errors);
    assert(new Set(slate.map((s) => s.id)).size === 3, `Slate for ${dateStr} has duplicate cases`, errors);
    assert(new Set(slate.map((s) => s.branchId)).size === 3, `Slate for ${dateStr} should span 3 branches`, errors);
    assert(
      new Set(slate.map((s) => resolvePatientAvatarKey(s))).size === 3,
      `Slate for ${dateStr} has duplicate patient faces!`,
      errors
    );
  }

  // Tier resolution & merging checks
  assert(resolveProTierFromProductId(PRO_PRODUCT_ID) === 'lifetime', 'lifetime pid mismatch', errors);
  assert(resolveProTierFromProductId(PRO_MONTHLY_PRODUCT_ID) === 'subscriber', 'monthly pid mismatch', errors);
  assert(resolveProTierFromProductId(PRO_SIXMONTH_PRODUCT_ID) === 'subscriber', 'sixmonths pid mismatch', errors);
  assert(mergeProTiers('lifetime', 'subscriber') === 'lifetime', 'lifetime must beat subscriber', errors);
  assert(mergeProTiers('subscriber', 'lifetime') === 'lifetime', 'lifetime must beat subscriber (rev)', errors);
  assert(mergeProTiers('free', 'subscriber') === 'subscriber', 'subscriber must beat free', errors);

  // Quota logic checks
  const today = '2026-12-24';
  const slate = getDailyMedCaseSlate(today, [], []);

  const freeFresh = getMedCaseQuotaStatus(DEFAULT_MEDCASE_STATE, 'free', today);
  assert(freeFresh.limit === 1 && freeFresh.remaining === 1, 'free limit/remaining wrong', errors);
  assert(freeFresh.getSlotAccess(0, slate[0].id).allowed, 'free slot 0 should be allowed', errors);
  assert(!freeFresh.getSlotAccess(1, slate[1].id).allowed, 'free slot 1 must be locked', errors);
  const freeUsed = getMedCaseQuotaStatus(
    { ...DEFAULT_MEDCASE_STATE, freeDemoUsed: true },
    'free',
    today
  );
  assert(!freeUsed.getSlotAccess(0, slate[0].id).allowed, 'free demo after use must lock', errors);

  const subFresh = getMedCaseQuotaStatus(DEFAULT_MEDCASE_STATE, 'subscriber', today);
  assert(subFresh.limit === 3 && subFresh.remaining === 3, 'subscriber limit must be unified to 3', errors);
  assert(
    subFresh.getSlotAccess(0, slate[0].id).allowed &&
      subFresh.getSlotAccess(1, slate[1].id).allowed &&
      subFresh.getSlotAccess(2, slate[2].id).allowed,
    'subscriber must access all 3 slots identically to lifetime PRO',
    errors
  );
  const subResume = getMedCaseQuotaStatus(
    {
      ...DEFAULT_MEDCASE_STATE,
      dailyStartedCaseIdsByDate: { [today]: [slate[0].id] },
      activeSession: createInitialSession(slate[0], today),
    },
    'subscriber',
    today
  );
  assert(subResume.getSlotAccess(0, slate[0].id).reason === 'resume', 'subscriber resume must be allowed', errors);

  const subNextDay = getMedCaseQuotaStatus(
    {
      ...DEFAULT_MEDCASE_STATE,
      highestSeenDate: today,
      dailyStartedCaseIdsByDate: { [today]: [slate[0].id, slate[1].id, slate[2].id] },
    },
    'subscriber',
    '2026-12-25'
  );
  assert(subNextDay.remaining === 3, 'subscriber quota must reset to 3 next day', errors);

  const subBackdated = getMedCaseQuotaStatus(
    {
      ...DEFAULT_MEDCASE_STATE,
      highestSeenDate: '2026-12-25',
      dailyStartedCaseIdsByDate: { '2026-12-25': [slate[0].id, slate[1].id, slate[2].id] },
    },
    'subscriber',
    '2026-12-24'
  );
  assert(subBackdated.remaining === 0, 'clock rollback must NOT reset quota', errors);

  // Verify live physiological time-course vital drift across all 50 scenarios
  for (const sc of ALL_MEDCASE_SCENARIOS) {
    const ag = getPatientAgeGroup(sc.patientProfile.ageLabel);
    const drifted = applyTimeCourseVitalDrift(sc.initialVitals, sc.initialVitals, sc, 0, 9, ag);
    assert(drifted.sbp - drifted.dbp >= 14, `${sc.code}: time-drift pulse pressure invariant broken`, errors);
    assert(drifted.hr >= 25 && drifted.hr <= 230, `${sc.code}: time-drift HR out of bounds`, errors);
    assert(drifted.spo2 >= 50 && drifted.spo2 <= 100, `${sc.code}: time-drift SpO2 out of bounds`, errors);
    if (getScenarioTriageLevel(sc) !== 'YEŞİL') {
      const anyChanged =
        drifted.hr !== sc.initialVitals.hr ||
        drifted.sbp !== sc.initialVitals.sbp ||
        drifted.spo2 !== sc.initialVitals.spo2 ||
        drifted.rr !== sc.initialVitals.rr ||
        drifted.temp !== sc.initialVitals.temp;
      assert(anyChanged, `${sc.code}: acute case vitals must visibly evolve over 9 clinical minutes`, errors);
    }
  }
  assert(clampStability(-10, 0) === 0, 'clampStability must support 0% Mavi Kod arrest', errors);
  assert(clampStability(-10, 10) === 10, 'clampStability workup floor must hold at 10%', errors);

  const lifeFresh = getMedCaseQuotaStatus(DEFAULT_MEDCASE_STATE, 'lifetime', today);
  assert(lifeFresh.limit === 3 && lifeFresh.remaining === 3, 'lifetime limit must be 3', errors);
  assert(
    lifeFresh.getSlotAccess(0, slate[0].id).allowed &&
      lifeFresh.getSlotAccess(1, slate[1].id).allowed &&
      lifeFresh.getSlotAccess(2, slate[2].id).allowed,
    'lifetime must access all 3 slots',
    errors
  );

  console.log('Branch counts:', branchCounts);
  console.log('Total scenarios verified:', ALL_MEDCASE_SCENARIOS.length);
  console.log('Unique patient characters verified:', Object.keys(avatarUsage).length, '(52 WebP assets on disk)');
  console.log('Max cases sharing any character:', Math.max(...Object.values(avatarUsage)));
  console.log('Total treatment vital simulations verified:', totalTreatmentsSimulated);
  if (errors.length > 0) {
    console.error(`AUDIT FAILED with ${errors.length} error(s):`);
    for (const err of errors) console.error(' -', err);
    process.exit(1);
  }
  console.log(
    'AUDIT PASSED: All 50 scenarios, 200 treatment vital simulations, 26 cozy pixel characters (52 WebP), gender/age visual fidelity, PALS/AHA thresholds, ECG consistency, 30-day slates, quotas & scoring verified.'
  );
}

runAudit();

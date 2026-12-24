import { MedCaseScenario } from './medcaseTypes';
import { resolvePatientAvatarKey } from './medcaseAvatars';
import { MEDCASE_DAHILIYE_SCENARIOS } from './medcaseDahiliye';
import { MEDCASE_PEDIATRI_SCENARIOS } from './medcasePediatri';
import { MEDCASE_CERRAHI_SCENARIOS } from './medcaseCerrahi';
import { MEDCASE_KADINDOGUM_SCENARIOS } from './medcaseKadinDogum';
import { MEDCASE_EXPANSION_SCENARIOS } from './medcaseExpansion';
import { MEDCASE_SMALL_ROTATION_SCENARIOS } from './medcaseSmallRotations';

export * from './medcaseTypes';
export * from './medcaseAvatars';

export const ALL_MEDCASE_SCENARIOS: MedCaseScenario[] = [
  ...MEDCASE_DAHILIYE_SCENARIOS,
  ...MEDCASE_PEDIATRI_SCENARIOS,
  ...MEDCASE_CERRAHI_SCENARIOS,
  ...MEDCASE_KADINDOGUM_SCENARIOS,
  ...MEDCASE_EXPANSION_SCENARIOS,
  ...MEDCASE_SMALL_ROTATION_SCENARIOS,
];

export const MEDCASE_BY_ID = new Map<string, MedCaseScenario>(
  ALL_MEDCASE_SCENARIOS.map((s) => [s.id, s])
);

function hashString(input: string): number {
  let h = 0x811c9dc5 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

/**
 * Deterministically picks today's 3-slot Klinik Nöbet slate across distinct branches & difficulties.
 * Slot 0 (Standart / Açık): Available to free (1x demo), subscriber (1/day), lifetime (3/day).
 * Slot 1 & 2 (Konsültasyon / İleri): Available to lifetime (3/day) and gift coupon users.
 */
export function getDailyMedCaseSlate(
  dateStr: string,
  completedIds: string[] = [],
  pinnedStartedIds: string[] = []
): MedCaseScenario[] {
  const completedSet = new Set(completedIds);
  const picked: MedCaseScenario[] = [];
  const pickedIds = new Set<string>();
  const pickedBranches = new Set<string>();
  const pickedAvatars = new Set<string>();

  const pickOne = (
    preferredDifficulty: MedCaseScenario['difficulty'],
    seedOffset: number
  ) => {
    const remainingPool = ALL_MEDCASE_SCENARIOS.filter((s) => !pickedIds.has(s.id));
    if (remainingPool.length === 0) return;

    const unseen = remainingPool.filter((s) => !completedSet.has(s.id));
    const basePool = unseen.length > 0 ? unseen : remainingPool;

    const freshFacePool = basePool.filter(
      (s) => !pickedAvatars.has(resolvePatientAvatarKey(s))
    );
    const faceSafePool = freshFacePool.length > 0 ? freshFacePool : basePool;

    const diffBranchMatch = faceSafePool.filter(
      (s) => s.difficulty === preferredDifficulty && !pickedBranches.has(s.branchId)
    );
    const branchMatch = faceSafePool.filter((s) => !pickedBranches.has(s.branchId));
    const diffMatch = faceSafePool.filter((s) => s.difficulty === preferredDifficulty);

    const candidates =
      diffBranchMatch.length > 0
        ? diffBranchMatch
        : branchMatch.length > 0
        ? branchMatch
        : diffMatch.length > 0
        ? diffMatch
        : faceSafePool;

    const sorted = [...candidates].sort((a, b) => a.id.localeCompare(b.id));
    const idx = hashString(`${dateStr}-slot-${seedOffset}`) % sorted.length;
    const chosen = sorted[idx];
    picked.push(chosen);
    pickedIds.add(chosen.id);
    pickedBranches.add(chosen.branchId);
    pickedAvatars.add(resolvePatientAvatarKey(chosen));
  };

  // Preserve cases already started today so today's slate never reshuffles mid-day
  for (const pid of pinnedStartedIds) {
    if (picked.length >= 3) break;
    const found = MEDCASE_BY_ID.get(pid);
    if (found && !pickedIds.has(found.id)) {
      picked.push(found);
      pickedIds.add(found.id);
      pickedBranches.add(found.branchId);
      pickedAvatars.add(resolvePatientAvatarKey(found));
    }
  }

  const slotDifficulties: MedCaseScenario['difficulty'][] = [
    'Standart Nöbet',
    'Acil Konsültasyon',
    'İleri Ayırıcı Tanı',
  ];

  while (picked.length < 3 && picked.length < ALL_MEDCASE_SCENARIOS.length) {
    const slotIdx = picked.length;
    pickOne(slotDifficulties[slotIdx] || 'Acil Konsültasyon', slotIdx);
  }

  return picked;
}

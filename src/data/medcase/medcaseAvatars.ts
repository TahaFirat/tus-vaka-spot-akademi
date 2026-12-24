import { MedCaseScenario } from './medcaseTypes';

export type PatientAvatarKey =
  | 'young_male'
  | 'young_male_2'
  | 'young_male_3'
  | 'young_male_4'
  | 'teen_male'
  | 'middle_male'
  | 'middle_male_2'
  | 'middle_male_3'
  | 'senior_male'
  | 'senior_male_2'
  | 'senior_male_3'
  | 'young_female'
  | 'young_female_2'
  | 'young_female_3'
  | 'young_female_4'
  | 'middle_female'
  | 'middle_female_2'
  | 'middle_female_3'
  | 'senior_female'
  | 'senior_female_2'
  | 'pregnant'
  | 'pregnant_2'
  | 'child'
  | 'child_2'
  | 'baby'
  | 'baby_girl';

export const ALL_PATIENT_AVATAR_KEYS: PatientAvatarKey[] = [
  'young_male',
  'young_male_2',
  'young_male_3',
  'young_male_4',
  'teen_male',
  'middle_male',
  'middle_male_2',
  'middle_male_3',
  'senior_male',
  'senior_male_2',
  'senior_male_3',
  'young_female',
  'young_female_2',
  'young_female_3',
  'young_female_4',
  'middle_female',
  'middle_female_2',
  'middle_female_3',
  'senior_female',
  'senior_female_2',
  'pregnant',
  'pregnant_2',
  'child',
  'child_2',
  'baby',
  'baby_girl',
];

export const AVATAR_PASTEL_BG: Record<PatientAvatarKey, string> = {
  young_male: '#EAF5F1',
  young_male_2: '#EDF2F9',
  young_male_3: '#F7EDE1',
  young_male_4: '#F9F3E3',
  teen_male: '#EBF5ED',
  middle_male: '#F2F2E8',
  middle_male_2: '#E9F0F8',
  middle_male_3: '#ECF1F5',
  senior_male: '#EAF5F0',
  senior_male_2: '#F4F1EB',
  senior_male_3: '#EDF4ED',
  young_female: '#EBF4F8',
  young_female_2: '#EAF5F0',
  young_female_3: '#EEF4F0',
  young_female_4: '#F3EDF9',
  middle_female: '#EBF4F3',
  middle_female_2: '#EEF1F6',
  middle_female_3: '#FAF0EF',
  senior_female: '#F4EFF8',
  senior_female_2: '#F4EADE',
  pregnant: '#FAF1EC',
  pregnant_2: '#FBF2EB',
  child: '#FDF6E8',
  child_2: '#EEF4FA',
  baby: '#FDF6EA',
  baby_girl: '#FCF1EF',
};

/**
 * Explicit age-, sex-, and symptom-matched mapping across all 50 scenarios
 * using 26 distinct cozy 3/4 pixel art patients (1–3 cases per character max).
 */
export const SCENARIO_AVATAR_MAP: Record<string, PatientAvatarKey> = {
  // Dahiliye (23)
  'mc-dah-01': 'senior_male',     // 61Y E • Sağ Ventrikül MI (göğüs tutan)
  'mc-dah-02': 'senior_female',   // 67Y K • Masif Pulmoner Emboli (mendil)
  'mc-dah-03': 'middle_male',     // 54Y E • Kardiyak Tamponad
  'mc-dah-04': 'young_female',    // 22Y K • DKA
  'mc-dah-05': 'middle_female_2', // 38Y K • Tiroid Fırtınası
  'mc-dah-06': 'middle_male_2',   // 44Y E • Akut Bakteriyel Menenjit (alın tutan)
  'mc-dah-07': 'senior_male_2',   // 69Y E • Şiddetli Hiperkalemi
  'mc-dah-08': 'young_female_2',  // 29Y K • Anafilaktik Şok
  'mc-dah-09': 'senior_male_3',   // 59Y E • Akut Aort Diseksiyonu (göğüs tutan)
  'mc-dah-10': 'young_male_4',    // 31Y E • Status Epileptikus (şakak tutan)
  'mc-dah-11': 'middle_male',     // 56Y E • Özofagus Varis Kanaması
  'mc-dah-12': 'middle_female_3', // 41Y K • Akut Adrenal Kriz
  'mc-dah-13': 'middle_male_2',   // 51Y E • Organofosfat Zehirlenmesi
  'mc-dah-14': 'senior_male_3',   // 63Y E • Akut İskemik İnme
  'mc-dah-15': 'young_female_3',  // 29Y K • Paroksismal SVT (kalp üstü el)
  'mc-dah-16': 'young_male_2',    // 22Y E • Akut Ağır Astım Atağı
  'mc-dah-17': 'young_male_4',    // 34Y E • Psikiyatri • NMS (ateş/şakak)
  'mc-dah-18': 'young_female_4',  // 27Y K • Psikiyatri • Serotonin Sendromu (titreme)
  'mc-dah-19': 'young_female_4',  // 36Y K • Dermatoloji • SJS / TEN (üşüme/ateş)
  'mc-dah-20': 'middle_female_2', // 39Y K • Hematoloji • TTP (baş dönmesi)
  'mc-dah-21': 'middle_male_3',   // 55Y E • Hematoloji • Febril Nötropeni (bere/üşüme)
  'mc-dah-22': 'senior_female_2', // 71Y K • Romatoloji • Temporal Arterit (başörtülü şakak)
  'mc-dah-23': 'middle_male',     // 49Y E • Psikiyatri • Deliryum Tremens

  // Pediatri (8)
  'mc-ped-01': 'child',           // 3Y E • Kawasaki (alın ateş bandı)
  'mc-ped-02': 'baby',            // 9A E • Fallot Hipoksik Spell
  'mc-ped-03': 'child_2',         // 4Y E • Akut Epiglottit (boğaz tutan çocuk)
  'mc-ped-04': 'baby',            // 5H E • Pilor Stenozu
  'mc-ped-05': 'baby',            // 10A E • İleokolik İnvajinasyon
  'mc-ped-06': 'baby_girl',       // 2G K • Akut Bilirubin Ensefalopatisi
  'mc-ped-07': 'child_2',         // 3Y E • Akut Viral Krup (atkılı öksürük)
  'mc-ped-08': 'child',           // 4Y E • Meningokoksemi (ateş bandı)

  // Cerrahi & Küçük Cerrahi Stajlar (12)
  'mc-cer-01': 'senior_female',   // 64Y K • Akut Kolanjit
  'mc-cer-02': 'young_male',      // 26Y E • Tansiyon Pnömotoraks
  'mc-cer-03': 'senior_male_2',   // 74Y E • Akut Mezenter İskemi
  'mc-cer-04': 'teen_male',       // 23Y E • Perfore Apandisit (karın tutan)
  'mc-cer-05': 'middle_female',   // 48Y K • Akut Biliyer Pankreatit (üst karın tutan)
  'mc-cer-06': 'young_male_2',    // 21Y E • Akut Epidural Hematom
  'mc-cer-07': 'teen_male',       // 16Y E • Akut Testis Torsiyonu (alt karın tutan)
  'mc-cer-08': 'young_male',      // 26Y E • Akut Kompartman Sendromu
  'mc-cer-09': 'middle_female_3', // 48Y K • Subaraknoid Kanama (şakak/baş ağrısı)
  'mc-cer-10': 'senior_female_2', // 64Y K • Göz • Akut Açı Kapanması Glokomu (sağ şakak/göz)
  'mc-cer-11': 'young_male_3',    // 24Y E • KBB • Peritonsiller Apse (boğaz tutan)
  'mc-cer-12': 'middle_male_3',   // 58Y E • Cerrahi & Derma • Nekrotizan Fasiit (titreme/şok)

  // Kadın Hastalıkları ve Doğum (7)
  'mc-kad-01': 'young_female',    // 27Y K • Rüptüre Ektopik Gebelik
  'mc-kad-02': 'pregnant_2',      // 30Y K • Eklampsi & MgSO4 Toksisitesi
  'mc-kad-03': 'pregnant',        // 33Y K • Plasenta Previa
  'mc-kad-04': 'pregnant_2',      // 36Y K • Ablasyo Plasenta
  'mc-kad-05': 'pregnant',        // 28Y K • Postpartum Atoni
  'mc-kad-06': 'pregnant_2',      // 34Y K • Eklampsi Nöbeti
  'mc-kad-07': 'young_female_3',  // 25Y K • Akut Over Torsiyonu
};

function parseAgeYears(ageLabel: string): number {
  const lower = ageLabel.toLowerCase();
  if (lower.includes('gün') || lower.includes('hafta') || lower.includes('ay')) {
    return 0;
  }
  const m = lower.match(/\d+/);
  return m ? Number(m[0]) : 30;
}

export function resolvePatientAvatarKey(
  scenario: MedCaseScenario
): PatientAvatarKey {
  const mapped = SCENARIO_AVATAR_MAP[scenario.id];
  if (mapped) return mapped;

  const { ageLabel, sex, setting } = scenario.patientProfile;
  const lowerAge = ageLabel.toLowerCase();

  if (
    lowerAge.includes('gün') ||
    lowerAge.includes('hafta') ||
    lowerAge.includes('ay')
  ) {
    return sex === 'Kadın' ? 'baby_girl' : 'baby';
  }

  const years = parseAgeYears(ageLabel);
  if (scenario.branchId === 'pediatri' || years <= 12) {
    return 'child';
  }
  if (setting === 'Doğumhane') {
    return 'pregnant';
  }
  if (sex === 'Kadın') {
    if (years >= 60) return 'senior_female';
    if (years >= 40) return 'middle_female';
    return 'young_female';
  }
  if (years >= 68) return 'senior_male_2';
  if (years >= 58) return 'senior_male';
  if (years >= 40) return 'middle_male';
  return years <= 18 ? 'teen_male' : years <= 24 ? 'young_male_2' : 'young_male';
}

export function getPatientPortraitPath(key: PatientAvatarKey): string {
  return `/medcase/patient_${key}.webp`;
}

export function getPatientAvatarPath(key: PatientAvatarKey): string {
  return `/medcase/avatar_${key}.webp`;
}

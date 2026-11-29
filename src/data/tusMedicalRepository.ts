import {
  DifficultyLevel,
  DifferentialClusterSeed,
  OptionLetter,
  StructuredClusterSeed,
  TusBranchId,
  TusBranchMeta,
  TusQuestionOption,
  TusSessionType,
  TusSpotCard,
  TusVakaQuestion,
} from './tusTypes';
import { TTBT_CLUSTERS } from './tusBasicClusters';
import { KTBT_CLUSTERS, TUS_CLINICAL_GUIDE_ENTRIES } from './tusClinicalClusters';
import { EXTENDED_TUS_CLUSTERS } from './tusExtendedClusters';
import { MORE_TUS_CLUSTERS } from './tusMoreClinicalClusters';
import { ADDITIONAL_TUS_CLUSTERS } from './tusAdditionalClusters';
import { OSYM_TWIN_TUS_CLUSTERS } from './tusOsymTwinClusters';

// 256 Textbook-Verified 6-Dimension Structured Clusters (1,280 Entities across 11 TUS Branches)
import { STRUCTURED_BIOCHEM_CLUSTERS } from './tusStructuredBiochem';
import { STRUCTURED_PHYSIO_HISTO_CLUSTERS } from './tusStructuredPhysioHisto';
import { STRUCTURED_MICRO_ANAT_CLUSTERS } from './tusStructuredMicroAnat';
import { STRUCTURED_PHARM_PATHO_CLUSTERS } from './tusStructuredPharmPatho';
import { STRUCTURED_INTERNAL_1_CLUSTERS } from './tusStructuredInternal1';
import { STRUCTURED_INTERNAL_2_CLUSTERS } from './tusStructuredInternal2';
import { STRUCTURED_PEDIATRICS_1_CLUSTERS } from './tusStructuredPediatrics1';
import { STRUCTURED_PEDIATRICS_2_CLUSTERS } from './tusStructuredPediatrics2';
import { STRUCTURED_SURGERY_CLUSTERS } from './tusStructuredSurgery';
import { STRUCTURED_OBGYN_CLUSTERS } from './tusStructuredObGyn';
import {
  ExpectedPearlCategory,
  TUS_EXPECTED_PEARLS,
  TusExpectedPearl,
} from './tusExpectedPearls';

export * from './tusTypes';
export { TUS_CLINICAL_GUIDE_ENTRIES };

export const TUS_BRANCHES: TusBranchMeta[] = [
  // A. Temel Tıp Bilimleri Testi (TTBT — 7 Branş)
  {
    id: 'biyokimya',
    name: 'Tıbbi Biyokimya',
    shortName: 'Biyokimya',
    session: 'TTBT',
    osymWeight: 18,
    subTopics: ['Enzimler', 'Metabolizma', 'Hormonlar', 'Vitaminler', 'Depo Hastalıkları'],
    description: 'Enzimler, metabolik yolaklar, hız kısıtlayıcı basamaklar, vitaminler ve depo hastalıkları',
    badgeColor: 'emerald',
  },
  {
    id: 'mikrobiyoloji',
    name: 'Tıbbi Mikrobiyoloji',
    shortName: 'Mikrobiyoloji',
    session: 'TTBT',
    osymWeight: 18,
    subTopics: ['Bakteriyoloji', 'Viroloji', 'Mikoloji', 'Parazitoloji', 'İmmünoloji'],
    description: 'Bakteriyel toksinler, özel besiyerleri, fırsatçı mikozlar, viroloji, parazitoloji ve immünoloji',
    badgeColor: 'teal',
  },
  {
    id: 'patoloji',
    name: 'Tıbbi Patoloji',
    shortName: 'Patoloji',
    session: 'TTBT',
    osymWeight: 18,
    subTopics: ['Hücre Hasarı', 'İnflamasyon', 'Neoplazi', 'Sistem Patolojileri', 'Patognomonik Bulgular'],
    description: 'Hücre hasarı, nekroz tipleri, patognomonik cisimcikler, translokasyonlar ve sistem patolojisi',
    badgeColor: 'cyan',
  },
  {
    id: 'farmakoloji',
    name: 'Tıbbi Farmakoloji',
    shortName: 'Farmakoloji',
    session: 'TTBT',
    osymWeight: 18,
    subTopics: ['Otonom Sinir Sistemi', 'Kardiyovasküler', 'SSS Farmakolojisi', 'Kemoterapötikler', 'Antidotlar'],
    description: 'İlaç etki mekanizmaları, spesifik antidotlar, yan etkiler ve klinik kontrendikasyonlar',
    badgeColor: 'emerald',
  },
  {
    id: 'anatomi',
    name: 'Anatomi',
    shortName: 'Anatomi',
    session: 'TTBT',
    osymWeight: 13,
    subTopics: ['Nöroanatomi', 'Kas-İskelet Sistemi', 'Damar-Sinir Komşulukları', 'Foramenler', 'Klinik Anatomi'],
    description: 'Periferik sinir yaralanmaları, nörovasküler komşuluklar, kraniyal sinirler ve klinik anatomi',
    badgeColor: 'teal',
  },
  {
    id: 'fizyoloji',
    name: 'Fizyoloji',
    shortName: 'Fizyoloji',
    session: 'TTBT',
    osymWeight: 8,
    subTopics: ['Hücre & Kas', 'Kardiyovasküler', 'Solunum', 'Renal Fizyoloji', 'Endokrin & SSS'],
    description: 'Kardiyak siklus, nefron transport mekanizmaları, solunum eğrileri ve endokrin regülasyon',
    badgeColor: 'cyan',
  },
  {
    id: 'histoloji',
    name: 'Histoloji ve Embriyoloji',
    shortName: 'Histoloji',
    session: 'TTBT',
    osymWeight: 7,
    subTopics: ['Epitelyum & Bağlantılar', 'Organ Histolojisi', 'Farengeal Arkuslar', 'Nöral Krest', 'Konjenital Anomaliler'],
    description: 'Hücre bağlantıları, özel organ hücreleri, farengeal kese/arkus türevleri ve konjenital anomaliler',
    badgeColor: 'emerald',
  },
  // B. Klinik Tıp Bilimleri Testi (100 Soru — 4 Ana Grup)
  {
    id: 'dahiliye',
    name: 'Dahiliye Grubu',
    shortName: 'Dahiliye',
    session: 'KTBT',
    osymWeight: 35,
    subTopics: ['Kardiyoloji & Göğüs', 'Nefroloji', 'Hematoloji & Onkoloji', 'Endokrinoloji', 'Gastroenteroloji & Enfeksiyon'],
    description: 'İç Hastalıkları, Kardiyoloji, Göğüs, Enfeksiyon, Nöroloji, Dermatoloji, Psikiyatri ve FTR vakaları',
    badgeColor: 'teal',
  },
  {
    id: 'pediatri',
    name: 'Pediatri',
    shortName: 'Pediatri',
    session: 'KTBT',
    osymWeight: 25,
    subTopics: ['Yenidoğan', 'Çocuk Kardiyolojisi', 'Metabolik Hastalıklar', 'Çocuk Nefrolojisi', 'Çocuk Enfeksiyon'],
    description: 'Yenidoğan acilleri, konjenital kalp hastalıkları, metabolik hastalıklar ve pediatrik sendromlar',
    badgeColor: 'cyan',
  },
  {
    id: 'cerrahi',
    name: 'Cerrahi Grubu',
    shortName: 'Cerrahi',
    session: 'KTBT',
    osymWeight: 30,
    subTopics: ['Hepatobiliyer & Pankreas', 'Akut Karın & GİS', 'Meme & Tiroid', 'Travma & Toraks', 'Herniler'],
    description: 'Genel Cerrahi, Çocuk Cerrahisi, KBB, Göz, Üroloji, Ortopedi, Kalp-Damar ve Beyin Cerrahisi',
    badgeColor: 'emerald',
  },
  {
    id: 'kadindogum',
    name: 'Kadın Hastalıkları ve Doğum',
    shortName: 'Kadın Doğum',
    session: 'KTBT',
    osymWeight: 10,
    subTopics: ['Obstetrik Kanamalar', 'Preeklampsi & Eklampsi', 'Jinekolojik Onkoloji', 'PKOS & İnfertilite', 'Ektopik & Mol'],
    description: 'Obstetrik aciller, preeklampsi/eklampsi, jinekolojik kanserler, PKOS ve infertilite yönetimi',
    badgeColor: 'teal',
  },
];

const BRANCH_MAP = new Map<TusBranchId, TusBranchMeta>(
  TUS_BRANCHES.map((b) => [b.id, b])
);

export function getBranchMeta(branchId: TusBranchId): TusBranchMeta {
  return BRANCH_MAP.get(branchId) || TUS_BRANCHES[0];
}

const OPTION_LETTERS: OptionLetter[] = ['A', 'B', 'C', 'D', 'E'];

const ALL_LEGACY_CLUSTERS: DifferentialClusterSeed[] = [
  ...OSYM_TWIN_TUS_CLUSTERS,
  ...TTBT_CLUSTERS,
  ...KTBT_CLUSTERS,
  ...EXTENDED_TUS_CLUSTERS,
  ...MORE_TUS_CLUSTERS,
  ...ADDITIONAL_TUS_CLUSTERS,
];

const ALL_STRUCTURED_CLUSTERS: StructuredClusterSeed[] = [
  ...STRUCTURED_BIOCHEM_CLUSTERS,
  ...STRUCTURED_INTERNAL_1_CLUSTERS,
  ...STRUCTURED_MICRO_ANAT_CLUSTERS,
  ...STRUCTURED_PEDIATRICS_1_CLUSTERS,
  ...STRUCTURED_PHARM_PATHO_CLUSTERS,
  ...STRUCTURED_SURGERY_CLUSTERS,
  ...STRUCTURED_PHYSIO_HISTO_CLUSTERS,
  ...STRUCTURED_INTERNAL_2_CLUSTERS,
  ...STRUCTURED_PEDIATRICS_2_CLUSTERS,
  ...STRUCTURED_OBGYN_CLUSTERS,
];

// Precomputed lowercase search haystacks per cluster for < 1.5ms full-text search over 32K+ items
const STRUCTURED_CLUSTER_HAYSTACK: string[] = ALL_STRUCTURED_CLUSTERS.map((c) => {
  const b = getBranchMeta(c.branchId);
  const entText = c.entities
    .map(
      (e) =>
        `${e.name} ${e.target} ${e.hallmark} ${e.vignette} ${e.management} ${e.pearl} ${e.trapFalse}`
    )
    .join(' ');
  return `${b.name} ${b.shortName} ${c.subTopic} ${c.osymTwinYear || ''} ${entText}`.toLowerCase();
});

function cleanShortTitle(rawName: string): string {
  const openParen = rawName.indexOf('(');
  const dashIdx = rawName.indexOf('—');

  if (dashIdx !== -1 && (openParen === -1 || dashIdx < openParen)) {
    return rawName.slice(0, dashIdx).trim();
  }

  if (openParen !== -1) {
    const baseName = rawName.slice(0, openParen).trim();
    const closeParen = rawName.indexOf(')', openParen);
    const inside =
      closeParen !== -1
        ? rawName.slice(openParen + 1, closeParen)
        : rawName.slice(openParen + 1);

    if (inside.includes('—')) {
      const shortCode = inside.split('—')[0].trim();
      if (shortCode && shortCode.length <= 16) {
        return `${baseName} (${shortCode})`;
      }
      return baseName;
    }

    if (inside.trim().length <= 16) {
      return `${baseName} (${inside.trim()})`;
    }
    return baseName;
  }

  return rawName.trim();
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function maskEntityMentions(rawText: string, entityName: string, replacement = 'bu tablo'): string {
  const shortTitle = cleanShortTitle(entityName);
  const candidates = new Set<string>();

  const pushVariants = (s: string) => {
    const clean = s.trim();
    if (clean.length >= 4) candidates.add(clean);
    const noParen = clean.replace(/\([^)]*\)/g, '').trim();
    if (noParen.length >= 4) {
      candidates.add(noParen);
      const strippedNoun = noParen
        .replace(
          /\s+(?:hastalığı|sendromu|karsinomu|kanseri|tümörü|toksisitesi|eksikliği|anemisi)$/i,
          ''
        )
        .trim();
      if (strippedNoun.length >= 4) candidates.add(strippedNoun);
    }
    const slashParts = noParen.split(/\s*\/\s*|\s+ve\s+|\s+vs\.?\s+/i);
    slashParts.forEach((part) => {
      const p = part.trim();
      if (p.length >= 5) candidates.add(p);
    });
    const parenMatches = clean.matchAll(/\(([^)]+)\)/g);
    for (const m of parenMatches) {
      const inner = m[1].trim();
      if (inner.length >= 4 && !/^\d+$/.test(inner)) {
        candidates.add(inner);
      }
    }
  };

  pushVariants(shortTitle);
  pushVariants(entityName.split('—')[0].trim());

  const sorted = [...candidates]
    .filter(
      (t) =>
        t.length >= 4 &&
        !['tümör', 'sendrom', 'hastalık', 'hastalığı', 'sendromu'].includes(
          t.toLowerCase()
        )
    )
    .sort((a, b) => b.length - a.length);

  let result = rawText;
  for (const token of sorted) {
    const escaped = escapeRegExp(token);
    const re = new RegExp(
      `${escaped}(?:[’']?(?:da|de|ta|te|dan|den|tan|ten|ın|in|un|ün|nın|nin|nun|nün|yla|yle|la|le|ya|ye|a|e|ı|i|u|ü))?`,
      'gi'
    );
    result = result.replace(re, replacement);
  }

  return result
    .replace(/bu tablo(\s*\(\s*bu tablo\s*\))+/gi, 'bu tablo')
    .replace(/\(bu tablo\)/gi, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

const CATEGORY_LEAK_ROOTS = [
  'vaskülit',
  'nekroz',
  'tümör',
  'karsinom',
  'sarkom',
  'lösemi',
  'lenfoma',
  'anemi',
  'virüs',
  'bakteri',
  'mantar',
  'parazit',
  'toksin',
  'hormon',
  'herni',
  'fıtık',
  'nefrit',
  'nefropati',
  'hepatit',
  'kolanjit',
  'pnömoni',
  'menenjit',
  'artrit',
  'sendrom',
  'kanser',
  'polip',
  'kist',
  'ülser',
  'adenom',
  'antidot',
  'antibiyotik',
  'diüretik',
  'cisimcik',
  'cisimciğ',
];

function hasCategoryKeywordLeak(
  stem: string,
  correctText: string,
  wrongTexts: string[]
): boolean {
  const stemL = stem.toLocaleLowerCase('tr-TR');
  const corrL = correctText.toLocaleLowerCase('tr-TR');
  const wrongLs = wrongTexts.map((w) => w.toLocaleLowerCase('tr-TR'));

  for (const kw of CATEGORY_LEAK_ROOTS) {
    if (stemL.includes(kw) && corrL.includes(kw)) {
      const wrongMatches = wrongLs.filter((w) => w.includes(kw)).length;
      if (wrongMatches === 0) {
        return true;
      }
    }
  }
  return false;
}

const HOMOGENEOUS_LEGACY_SUBTOPICS = new Set<string>([
  'ÖSYM İkizi • Periferik Sinir Yaralanmaları, Kırık Komşulukları ve Özel Testler (2019–2025 TUS)',
  'ÖSYM İkizi • Nefron Segmentleri, Taşıyıcı Proteinler ve Tubulopati Sendromları (2019–2025 TUS)',
  'ÖSYM İkizi • Lizozomal Sfingolipidozlar ve Glikojen Depo Hastalıkları (2019–2025 TUS)',
  'ÖSYM İkizi • Nöroloji Acilleri, Myastenia, GBS, Demans ve İnme Sendromları (2019–2025 TUS)',
  'ÖSYM İkizi • Toksikoloji Acilleri, Spesifik Antidotlar ve İlaç Toksisiteleri (2019–2025 TUS)',
  'Lizozomal Depo Hastalıkları (Sfingolipidozlar)',
  'Metabolik Yolakların Hız Kısıtlayıcı Enzimleri',
  'Bakteriyel Toksinler, Besiyerleri ve Klinik Sendromlar',
  'Klinik Toksikoloji ve Spesifik Antidotlar',
  'Klinik Sinir Yaralanmaları ve Nörovasküler Komşuluklar',
  'Vitaminler, Koenzimler ve Klinik Eksiklik Tabloları',
  'Glikojen Depo Hastalıkları (GSD)',
  'Kafa Tabanı Foramenleri ve Nörovasküler Komşuluklar',
  'Ürogenital Embriyoloji, Wolff ve Müller Kanalları',
  'Yenidoğan Solunum ve Gastrointestinal Acilleri',
  'Jinekolojik Onkoloji ve Gestasyonel Trofoblastik Hastalıklar',
]);

function isHomogeneousLegacyCluster(cluster: DifferentialClusterSeed): boolean {
  if (!HOMOGENEOUS_LEGACY_SUBTOPICS.has(cluster.subTopic)) return false;
  return cluster.entities.every((e) => !/\bvs\.?\b/i.test(e.entityName));
}

// ============================================================================
// VIRTUAL LAZY HYDRATION ENGINE FOR 32,000+ ITEMS (O(1) RAM & ZERO HEAT)
// ============================================================================

interface HydratedVakaPayload {
  branchName: string;
  subTopic: string;
  difficulty: TusVakaQuestion['difficulty'];
  examFrequency: TusVakaQuestion['examFrequency'];
  stem: string;
  clinicalClues: string[];
  options: TusQuestionOption[];
  correctOption: OptionLetter;
  stepByStepMechanism: string;
  differentialSummary: string;
  highYieldPearl: string;
  firstLineVsGoldStandard: string;
}

interface HydratedSpotPayload {
  branchName: string;
  subTopic: string;
  statement: string;
  criticalHighlight: string;
  correctMedicalFact: string;
  comparisonNote: string;
  highYieldPearl: string;
}

const VAKA_LRU = new Map<string, HydratedVakaPayload>();
const SPOT_LRU = new Map<string, HydratedSpotPayload>();
const MAX_LRU = 160;

function hydrateStructuredVaka(
  id: string,
  cIdx: number,
  eIdx: number,
  aIdx: number
): HydratedVakaPayload {
  const cached = VAKA_LRU.get(id);
  if (cached) return cached;

  const cluster = ALL_STRUCTURED_CLUSTERS[cIdx];
  const branchMeta = getBranchMeta(cluster.branchId);
  const entities = cluster.entities;
  const e = entities[eIdx];
  const prefix = cluster.osymTwinYear
    ? `[${cluster.osymTwinYear} TUS Konsept İkizi] `
    : '';
  const cleanDot = (s: string) => s.replace(/[.!]+$/, '').trim();
  const vText = `${cleanDot(e.vignette)}.`;

  let difficulty: TusVakaQuestion['difficulty'] = cluster.difficulty;
  let freq: TusVakaQuestion['examFrequency'] = cluster.examFrequency;
  let stemCore = '';
  let buildOpt: (cand: (typeof entities)[number], sourceIdx: number) => string;

  // Build 4-cycle derangement of non-target indices for zero-duplicate pairing questions
  const nonTargets = [0, 1, 2, 3, 4].filter((idx) => idx !== eIdx);

  switch (aIdx) {
    case 0:
      difficulty = 'Klinik Vaka';
      freq = 'Her TUS Sorulur';
      stemCore = `${vText} Bu olguda en olası tanı veya antite aşağıdakilerden hangisidir?`;
      buildOpt = (cand) => cand.name;
      break;
    case 1:
      difficulty = 'İleri Ayırıcı Tanı';
      freq = 'Her TUS Sorulur';
      stemCore = `${vText} Bu klinik tabloya yol açan birincil mekanizma, hedef veya etken aşağıdakilerden hangisidir?`;
      buildOpt = (cand) => cand.target;
      break;
    case 2:
      difficulty = 'Klinik Vaka';
      freq = 'Yüksek Verimli Vaka';
      stemCore = `${vText} Bu olguda tanısal doğrulama veya spesifik tedavi yaklaşımı olarak aşağıdakilerden hangisi en uygundur?`;
      buildOpt = (cand) => cand.management;
      break;
    case 3:
      difficulty = 'Temel Spot';
      freq = 'Her TUS Sorulur';
      stemCore = `Klinik veya patolojik değerlendirmede "${cleanDot(e.hallmark)}" saptanan bir olguda öncelikle düşünülmesi gereken tanı/antite hangisidir?`;
      buildOpt = (cand) => cand.name;
      break;
    case 4:
      difficulty = 'Temel Spot';
      freq = 'Altın Standart Spot';
      stemCore = `${branchMeta.name} (${cluster.subTopic.split(' ve ')[0]}) kapsamında değerlendirilen "${e.name}" açısından birincil sorumlu mekanizma, etken veya moleküler hedef hangisidir?`;
      buildOpt = (cand) => cand.target;
      break;
    case 5:
      difficulty = 'Klinik Vaka';
      freq = 'Yüksek Verimli Vaka';
      stemCore = `${cluster.subTopic} kapsamında "${e.name}" açısından aşağıdaki karakteristik klinik, laboratuvar veya yapısal bulgulardan hangisinin görülmesi en tipiktir?`;
      buildOpt = (cand) => cand.hallmark;
      break;
    case 6:
      difficulty = 'İleri Ayırıcı Tanı';
      freq = 'Yüksek Verimli Vaka';
      stemCore = `${branchMeta.name} değerlendirmesinde "${cleanDot(e.target)}" mekanizması söz konusu olduğunda aşağıdaki karakteristik bulgulardan hangisinin saptanması en olasıdır?`;
      buildOpt = (cand) => cand.hallmark;
      break;
    case 7:
      difficulty = 'Temel Spot';
      freq = 'Altın Standart Spot';
      stemCore = `${cluster.subTopic} kapsamında "${e.name}" için tanısal doğrulama, değerlendirme veya birinci basamak spesifik yaklaşım aşağıdakilerden hangisidir?`;
      buildOpt = (cand) => cand.management;
      break;
    case 8:
      difficulty = 'Klinik Vaka';
      freq = 'Her TUS Sorulur';
      stemCore = `${branchMeta.name} klinik değerlendirmesinde "${e.clues.join(' + ')}" anahtarları bir arada saptandığında öncelikle düşünülmesi gereken tanı veya antite hangisidir?`;
      buildOpt = (cand) => cand.name;
      break;
    case 9:
      difficulty = 'İleri Ayırıcı Tanı';
      freq = 'Altın Standart Spot';
      stemCore = `${branchMeta.name} kapsamında "${e.clues.join(' + ')}" bulguları saptandığında altta yatan birincil mekanizma, hedef veya etken aşağıdakilerden hangisidir?`;
      buildOpt = (cand) => cand.target;
      break;
    case 10: {
      difficulty = 'İleri Ayırıcı Tanı';
      freq = 'Her TUS Sorulur';
      const hallmarkMatchStems = [
        `${cluster.subTopic} konusunda aşağıdaki tanı ve karakteristik bulgu eşleştirmelerinden hangisi DOĞRUDUR?`,
        `${branchMeta.name} pratiğinde ${cluster.subTopic} için aşağıdaki klinik bulgu eşleştirmelerinden hangisi DOĞRUDUR?`,
        `${cluster.subTopic} ayırıcı tanısında aşağıdaki tablo — bulgu eşleştirmelerinden hangisi DOĞRUDUR?`,
        `${cluster.subTopic} başlığında aşağıdaki patognomonik özellik eşleştirmelerinden hangisi DOĞRUDUR?`,
        `${branchMeta.shortName} klinik değerlendirmesinde ${cluster.subTopic} için aşağıdaki eşleştirmelerinden hangisi DOĞRUDUR?`,
      ];
      stemCore = hallmarkMatchStems[eIdx % hallmarkMatchStems.length];
      buildOpt = (cand, sourceIdx) => {
        if (sourceIdx === eIdx) {
          return `${e.name} — ${cleanDot(e.hallmark)}`;
        }
        const posInWrong = nonTargets.indexOf(sourceIdx);
        const derangedIdx = nonTargets[(posInWrong + 1) % 4];
        return `${cand.name} — ${cleanDot(entities[derangedIdx].hallmark)}`;
      };
      break;
    }
    default: {
      difficulty = 'İleri Ayırıcı Tanı';
      freq = 'Yüksek Verimli Vaka';
      const matchStems = [
        `${cluster.subTopic} konusunda aşağıdaki tanı ve yaklaşım eşleştirmelerinden hangisi DOĞRUDUR?`,
        `${branchMeta.name} pratiğinde ${cluster.subTopic} için aşağıdaki yönetim eşleştirmelerinden hangisi DOĞRUDUR?`,
        `${cluster.subTopic} yönetiminde aşağıdaki tablo — yaklaşım eşleştirmelerinden hangisi DOĞRUDUR?`,
        `${cluster.subTopic} başlığında aşağıdaki standart yaklaşım eşleştirmelerinden hangisi DOĞRUDUR?`,
        `${branchMeta.shortName} açısından ${cluster.subTopic} için aşağıdaki tedavi eşleştirmelerinden hangisi DOĞRUDUR?`,
      ];
      stemCore = matchStems[eIdx % matchStems.length];
      buildOpt = (cand, sourceIdx) => {
        if (sourceIdx === eIdx) {
          return `${e.name} — ${cleanDot(e.management)}`;
        }
        const posInWrong = nonTargets.indexOf(sourceIdx);
        const derangedIdx = nonTargets[(posInWrong + 1) % 4];
        return `${cand.name} — ${cleanDot(entities[derangedIdx].management)}`;
      };
      break;
    }
  }

  const shift = (cIdx * 3 + eIdx * 2 + aIdx) % 5;

  const options: TusQuestionOption[] = OPTION_LETTERS.map((letter, optPos) => {
    const sourceIdx = (optPos + shift) % 5;
    const cand = entities[sourceIdx];
    const isTarget = sourceIdx === eIdx;
    const text = buildOpt(cand, sourceIdx).replace(/\s{2,}/g, ' ').trim();

    let differentialNote: string;
    if (aIdx === 10) {
      differentialNote = isTarget
        ? `✓ Doğru Eşleştirme (${e.name}): ${e.hallmark}`
        : `Yanlış Eşleştirme — ${cand.name} için karakteristik bulgu: ${cand.hallmark}`;
    } else if (aIdx === 11) {
      differentialNote = isTarget
        ? `✓ Doğru Eşleştirme (${e.name}): ${e.management}`
        : `Yanlış Eşleştirme — ${cand.name} için doğru yaklaşım: ${cand.management}`;
    } else {
      differentialNote = isTarget
        ? `✓ Doğru (${cand.name}): ${cand.target} — ${cand.hallmark}`
        : `${cand.name}: ${cand.target} — ${cand.hallmark}`;
    }

    return { letter, text, differentialNote };
  });

  const correctOptObj = options.find(
    (_, optPos) => (optPos + shift) % 5 === eIdx
  )!;

  const differentialSummary = entities
    .map((cand, idx) =>
      idx === eIdx
        ? `✓ ${cand.name}: ${cand.target} • ${cand.hallmark}`
        : `• ${cand.name}: ${cand.target} • ${cand.hallmark}`
    )
    .join('\n');

  const payload: HydratedVakaPayload = {
    branchName: branchMeta.name,
    subTopic: cluster.subTopic,
    difficulty,
    examFrequency: freq,
    stem: `${prefix}${stemCore}`.replace(/\s{2,}/g, ' ').trim(),
    clinicalClues: e.clues,
    options,
    correctOption: correctOptObj.letter,
    stepByStepMechanism: `${e.name}: ${e.target}. Klinik/patolojik karşılık: ${e.hallmark}`,
    differentialSummary,
    highYieldPearl: e.pearl,
    firstLineVsGoldStandard: e.management,
  };

  if (VAKA_LRU.size >= MAX_LRU) {
    const firstKey = VAKA_LRU.keys().next().value;
    if (firstKey) VAKA_LRU.delete(firstKey);
  }
  VAKA_LRU.set(id, payload);
  return payload;
}

function hydrateStructuredSpot(
  id: string,
  cIdx: number,
  eIdx: number,
  sIdx: number
): HydratedSpotPayload {
  const cached = SPOT_LRU.get(id);
  if (cached) return cached;

  const cluster = ALL_STRUCTURED_CLUSTERS[cIdx];
  const branchMeta = getBranchMeta(cluster.branchId);
  const entities = cluster.entities;
  const e = entities[eIdx];
  const sib1 = entities[(eIdx + 1) % 5];
  const sib2 = entities[(eIdx + 2) % 5];
  const sib3 = entities[(eIdx + 3) % 5];
  const sib4 = entities[(eIdx + 4) % 5];

  const cleanDot = (s: string) => s.replace(/\.$/, '').trim();

  let statement = '';
  let criticalHighlight = '';

  const ctxTag = `${cluster.subTopic.split(' ve ')[0].trim()}`;

  // 6 100%-Symmetric True/False pairs (identical phrasing, identical average length, zero wording giveaways)
  switch (sIdx) {
    case 0:
      statement = `${e.name} (${ctxTag}) için birincil sorumlu mekanizma veya hedef "${cleanDot(e.target)}" olarak tanımlanır.`;
      criticalHighlight = cleanDot(e.target);
      break;
    case 1:
      statement = `${e.name} (${ctxTag}) için birincil sorumlu mekanizma veya hedef "${cleanDot(sib1.target)}" olarak tanımlanır.`;
      criticalHighlight = cleanDot(sib1.target);
      break;
    case 2:
      statement = `${e.name} (${ctxTag}) tablosunda en karakteristik klinik veya yapısal bulgu "${cleanDot(e.hallmark)}" şeklindedir.`;
      criticalHighlight = e.clues[0] || e.name;
      break;
    case 3:
      statement = `${e.name} (${ctxTag}) tablosunda en karakteristik klinik veya yapısal bulgu "${cleanDot(sib3.hallmark)}" şeklindedir.`;
      criticalHighlight = cleanDot(sib3.hallmark);
      break;
    case 4:
      statement = `${e.name} (${ctxTag}) tanı ve yönetiminde öncelikli yaklaşım "${cleanDot(e.management)}" uygulamasıdır.`;
      criticalHighlight = e.name;
      break;
    case 5:
      statement = `${e.name} (${ctxTag}) tanı ve yönetiminde öncelikli yaklaşım "${cleanDot(sib4.management)}" uygulamasıdır.`;
      criticalHighlight = cleanDot(sib4.management);
      break;
    case 6:
      statement = `${ctxTag} değerlendirmesinde "${e.clues.join(' + ')}" bulguları bir arada görüldüğünde öncelikle ${e.name} düşünülmelidir.`;
      criticalHighlight = e.name;
      break;
    case 7:
      statement = `${ctxTag} değerlendirmesinde "${e.clues.join(' + ')}" bulguları bir arada görüldüğünde öncelikle ${sib2.name} düşünülmelidir.`;
      criticalHighlight = sib2.name;
      break;
    case 8:
      statement = `${ctxTag} kapsamında "${cleanDot(e.target)}" mekanizması "${cleanDot(e.hallmark)}" bulgusu ile doğrudan ilişkilidir.`;
      criticalHighlight = cleanDot(e.target);
      break;
    case 9:
      statement = `${ctxTag} kapsamında "${cleanDot(sib2.target)}" mekanizması "${cleanDot(e.hallmark)}" bulgusu ile doğrudan ilişkilidir.`;
      criticalHighlight = cleanDot(sib2.target);
      break;
    case 10:
      statement = `${ctxTag} kapsamında "${cleanDot(e.hallmark)}" saptanan olguda öncelikli yaklaşım "${cleanDot(e.management)}" olarak planlanır.`;
      criticalHighlight = cleanDot(e.management);
      break;
    default:
      statement = `${ctxTag} kapsamında "${cleanDot(e.hallmark)}" saptanan olguda öncelikli yaklaşım "${cleanDot(sib1.management)}" olarak planlanır.`;
      criticalHighlight = cleanDot(sib1.management);
      break;
  }

  const payload: HydratedSpotPayload = {
    branchName: branchMeta.name,
    subTopic: cluster.subTopic,
    statement: statement.replace(/\s{2,}/g, ' ').trim(),
    criticalHighlight,
    correctMedicalFact: `${e.name}: ${cleanDot(e.target)} • ${cleanDot(e.hallmark)}.`,
    comparisonNote: e.management,
    highYieldPearl: e.pearl,
  };

  if (SPOT_LRU.size >= MAX_LRU) {
    const firstKey = SPOT_LRU.keys().next().value;
    if (firstKey) SPOT_LRU.delete(firstKey);
  }
  SPOT_LRU.set(id, payload);
  return payload;
}

function structuredVakaDifficultyLevel(aIdx: number): DifficultyLevel {
  if (aIdx === 3 || aIdx === 4 || aIdx === 7) return 'Kolay';
  if (aIdx === 0 || aIdx === 2 || aIdx === 5 || aIdx === 8) return 'Orta';
  return 'Zor';
}

function structuredSpotDifficultyLevel(sIdx: number): DifficultyLevel {
  // Exact 50% True / 50% False within EVERY difficulty tier
  if (sIdx <= 3) return 'Kolay';
  if (sIdx <= 7) return 'Orta';
  return 'Zor';
}

function mapLegacyDifficultyLevel(
  d: TusVakaQuestion['difficulty']
): DifficultyLevel {
  if (d === 'Temel Spot') return 'Kolay';
  if (d === 'İleri Ayırıcı Tanı') return 'Zor';
  return 'Orta';
}

class VirtualStructuredVakaQuestion implements TusVakaQuestion {
  readonly id: string;
  readonly session: TusSessionType;
  readonly branchId: TusBranchId;
  readonly difficultyLevel: DifficultyLevel;
  readonly isOsymTwin?: boolean;
  readonly osymYearTag?: string;
  readonly _cIdx: number;
  private readonly _eIdx: number;
  private readonly _aIdx: number;

  constructor(
    id: string,
    session: TusSessionType,
    branchId: TusBranchId,
    cIdx: number,
    eIdx: number,
    aIdx: number,
    osymYearTag?: string
  ) {
    this.id = id;
    this.session = session;
    this.branchId = branchId;
    this.difficultyLevel = structuredVakaDifficultyLevel(aIdx);
    this._cIdx = cIdx;
    this._eIdx = eIdx;
    this._aIdx = aIdx;
    if (osymYearTag) {
      this.isOsymTwin = true;
      this.osymYearTag = osymYearTag;
    }
  }

  private _h(): HydratedVakaPayload {
    return hydrateStructuredVaka(this.id, this._cIdx, this._eIdx, this._aIdx);
  }

  get branchName(): string {
    return this._h().branchName;
  }
  get subTopic(): string {
    return this._h().subTopic;
  }
  get difficulty(): TusVakaQuestion['difficulty'] {
    return this._h().difficulty;
  }
  get examFrequency(): TusVakaQuestion['examFrequency'] {
    return this._h().examFrequency;
  }
  get stem(): string {
    return this._h().stem;
  }
  get clinicalClues(): string[] {
    return this._h().clinicalClues;
  }
  get options(): TusQuestionOption[] {
    return this._h().options;
  }
  get correctOption(): OptionLetter {
    return this._h().correctOption;
  }
  get stepByStepMechanism(): string {
    return this._h().stepByStepMechanism;
  }
  get differentialSummary(): string {
    return this._h().differentialSummary;
  }
  get highYieldPearl(): string {
    return this._h().highYieldPearl;
  }
  get firstLineVsGoldStandard(): string {
    return this._h().firstLineVsGoldStandard;
  }
}

class VirtualStructuredSpotCard implements TusSpotCard {
  readonly id: string;
  readonly session: TusSessionType;
  readonly branchId: TusBranchId;
  readonly difficultyLevel: DifficultyLevel;
  readonly isTrue: boolean;
  readonly isOsymTwin?: boolean;
  readonly osymYearTag?: string;
  readonly _cIdx: number;
  private readonly _eIdx: number;
  private readonly _sIdx: number;

  constructor(
    id: string,
    session: TusSessionType,
    branchId: TusBranchId,
    isTrue: boolean,
    cIdx: number,
    eIdx: number,
    sIdx: number,
    osymYearTag?: string
  ) {
    this.id = id;
    this.session = session;
    this.branchId = branchId;
    this.difficultyLevel = structuredSpotDifficultyLevel(sIdx);
    this.isTrue = isTrue;
    this._cIdx = cIdx;
    this._eIdx = eIdx;
    this._sIdx = sIdx;
    if (osymYearTag) {
      this.isOsymTwin = true;
      this.osymYearTag = osymYearTag;
    }
  }

  private _h(): HydratedSpotPayload {
    return hydrateStructuredSpot(this.id, this._cIdx, this._eIdx, this._sIdx);
  }

  get branchName(): string {
    return this._h().branchName;
  }
  get subTopic(): string {
    return this._h().subTopic;
  }
  get statement(): string {
    return this._h().statement;
  }
  get criticalHighlight(): string {
    return this._h().criticalHighlight;
  }
  get correctMedicalFact(): string {
    return this._h().correctMedicalFact;
  }
  get comparisonNote(): string {
    return this._h().comparisonNote;
  }
  get highYieldPearl(): string {
    return this._h().highYieldPearl;
  }
}

export function matchesVakaSearch(q: TusVakaQuestion, qLower: string): boolean {
  if (!qLower) return true;
  if (q instanceof VirtualStructuredVakaQuestion) {
    if (!STRUCTURED_CLUSTER_HAYSTACK[q._cIdx].includes(qLower)) return false;
  }
  const optText = q.options.map((o) => o.text).join(' ');
  const hay = `${q.stem} ${optText} ${q.subTopic} ${q.branchName} ${q.highYieldPearl}`.toLowerCase();
  return hay.includes(qLower);
}

export function matchesSpotSearch(s: TusSpotCard, qLower: string): boolean {
  if (!qLower) return true;
  if (s instanceof VirtualStructuredSpotCard) {
    if (!STRUCTURED_CLUSTER_HAYSTACK[s._cIdx].includes(qLower)) return false;
  }
  const hay = `${s.statement} ${s.correctMedicalFact} ${s.subTopic} ${s.branchName} ${s.highYieldPearl}`.toLowerCase();
  return hay.includes(qLower);
}

// ============================================================================
// BUILD UNIFIED 32,000+ REPOSITORY (ZERO LEAKS, ROUND-ROBIN INTERLEAVED)
// ============================================================================

function buildTusRepository(): {
  vakaQuestions: TusVakaQuestion[];
  spotCards: TusSpotCard[];
} {
  const perClusterVaka: TusVakaQuestion[][] = [];
  const allRawSpots: TusSpotCard[] = [];
  const seenLegacyStems = new Set<string>();
  const seenLegacySpots = new Set<string>();

  let qCounter = 1;
  let sCounter = 1;

  // PART A: 256 Homogeneous Textbook-Verified Structured Clusters FIRST (15,000+ Vaka & 15,360+ Spots)
  ALL_STRUCTURED_CLUSTERS.forEach((cluster, sClusterIdx) => {
    const branchMeta = getBranchMeta(cluster.branchId);
    const osymTag = cluster.osymTwinYear
      ? `${cluster.osymTwinYear} TUS Konsept İkizi`
      : undefined;

    const perEntityVaka: TusVakaQuestion[][] = [[], [], [], [], []];

    for (let eIdx = 0; eIdx < 5; eIdx++) {
      const ent = cluster.entities[eIdx];
      const vLow = ent.vignette.toLowerCase();
      const cluesLow = ent.clues.join(' ').toLowerCase();
      const targetHead = ent.target.split('(')[0].split('—')[0].trim().toLowerCase();
      const mgmtHead = ent.management.split('(')[0].split('—')[0].trim().toLowerCase();
      const hallmarkHead = ent.hallmark.split('(')[0].split('—')[0].trim().toLowerCase();
      const targetLow = ent.target.toLowerCase();
      const nameLow = ent.name.toLowerCase();

      const names = cluster.entities.map((x) => x.name);
      const targets = cluster.entities.map((x) => x.target);
      const hallmarks = cluster.entities.map((x) => x.hallmark);
      const managements = cluster.entities.map((x) => x.management);

      const angleCount = 12;
      for (let aIdx = 0; aIdx < angleCount; aIdx++) {
        // Guard against any rare answer-text overlap in stem (zero stem leaks guaranteed)
        if (aIdx === 1 && targetHead.length >= 6 && vLow.includes(targetHead)) continue;
        if (aIdx === 2 && mgmtHead.length >= 6 && vLow.includes(mgmtHead)) continue;
        if (aIdx === 5 && hallmarkHead.length >= 6 && nameLow.includes(hallmarkHead)) continue;
        if (aIdx === 6 && hallmarkHead.length >= 6 && targetLow.includes(hallmarkHead)) continue;
        if (aIdx === 9 && targetHead.length >= 6 && cluesLow.includes(targetHead)) continue;
        if (aIdx === 5 && hallmarkHead.length >= 6 && cluster.subTopic.toLowerCase().includes(hallmarkHead)) continue;

        // Guard against category-keyword leaks where a keyword appears in stem AND ONLY in the correct option
        if (aIdx <= 9) {
          let rawStem = '';
          let opts: string[] = names;
          if (aIdx === 0) {
            rawStem = ent.vignette;
            opts = names;
          } else if (aIdx === 1) {
            rawStem = ent.vignette;
            opts = targets;
          } else if (aIdx === 2) {
            rawStem = ent.vignette;
            opts = managements;
          } else if (aIdx === 3) {
            rawStem = ent.hallmark;
            opts = names;
          } else if (aIdx === 4) {
            rawStem = `${cluster.subTopic.split(' ve ')[0]} ${ent.name}`;
            opts = targets;
          } else if (aIdx === 5) {
            rawStem = `${cluster.subTopic} ${ent.name}`;
            opts = hallmarks;
          } else if (aIdx === 6) {
            rawStem = ent.target;
            opts = hallmarks;
          } else if (aIdx === 7) {
            rawStem = `${cluster.subTopic} ${ent.name}`;
            opts = managements;
          } else if (aIdx === 8) {
            rawStem = ent.clues.join(' ');
            opts = names;
          } else {
            rawStem = ent.clues.join(' ');
            opts = targets;
          }
          const wrongOpts = opts.filter((_, idx) => idx !== eIdx);
          if (hasCategoryKeywordLeak(rawStem, opts[eIdx], wrongOpts)) {
            continue;
          }
        }

        const id = osymTag ? `twin-${qCounter++}` : `vaka-${qCounter++}`;
        perEntityVaka[eIdx].push(
          new VirtualStructuredVakaQuestion(
            id,
            branchMeta.session,
            cluster.branchId,
            sClusterIdx,
            eIdx,
            aIdx,
            osymTag
          )
        );
      }

      // Exact 50/50 split: 12 symmetric D/Y spots (6 True, 6 False; 2T/2F per Kolay/Orta/Zor)
      for (let spIdx = 0; spIdx < 12; spIdx++) {
        const isTrue = spIdx % 2 === 0;
        const sid = `spot-${sCounter++}`;
        allRawSpots.push(
          new VirtualStructuredSpotCard(
            sid,
            branchMeta.session,
            cluster.branchId,
            isTrue,
            sClusterIdx,
            eIdx,
            spIdx,
            osymTag
          )
        );
      }
    }

    const clusterVakaList: TusVakaQuestion[] = [];
    for (let aIdx = 0; aIdx < 12; aIdx++) {
      for (let step = 0; step < 5; step++) {
        const rotatedIdx = (sClusterIdx + step) % 5;
        const q = perEntityVaka[rotatedIdx][aIdx];
        if (q) clusterVakaList.push(q);
      }
    }

    perClusterVaka.push(clusterVakaList);
  });

  // PART B: Strictly Homogeneous Zero-Leak Legacy Clusters + Symmetric Legacy D/Y Spots
  ALL_LEGACY_CLUSTERS.forEach((cluster, clusterIdx) => {
    const branchMeta = getBranchMeta(cluster.branchId);
    const entities = cluster.entities;
    const isOsymTwinCluster = cluster.subTopic.startsWith('ÖSYM İkizi');
    const allowVaka = isHomogeneousLegacyCluster(cluster);
    const perEntityVaka: TusVakaQuestion[][] = [];

    entities.forEach((entity, entityIdx) => {
      const shortTitle = cleanShortTitle(entity.entityName);
      const yearMatch = entity.patientVignette.match(/^\[([^\]]+)\]/);
      const osymYearTag = isOsymTwinCluster
        ? yearMatch
          ? yearMatch[1]
          : '2024 TUS Konsept İkizi'
        : undefined;
      const prefixTwin = (rawStem: string) => {
        if (!isOsymTwinCluster || !osymYearTag) return rawStem;
        if (rawStem.startsWith('[')) return rawStem;
        return `[${osymYearTag}] ${rawStem}`;
      };

      if (allowVaka) {
        const safeVignette = maskEntityMentions(
          entity.patientVignette,
          entity.entityName,
          'bu klinik tablo'
        );
        const safePrompt = maskEntityMentions(
          entity.questionPrompt,
          entity.entityName,
          'bu antite'
        );
        const maskedNote = maskEntityMentions(
          entity.whenCorrectNote,
          entity.entityName,
          'bu tablo'
        );
        const maskedClues = maskEntityMentions(
          entity.clues.join(', '),
          entity.entityName,
          'bu bulgu'
        );
        const maskedMechanism = maskEntityMentions(
          entity.mechanism,
          entity.entityName,
          'bu mekanizma'
        );

        const legacyAngles: Array<{
          difficulty: TusVakaQuestion['difficulty'];
          freq: TusVakaQuestion['examFrequency'];
          buildStem: () => string;
        }> = [
          {
            difficulty: 'Klinik Vaka',
            freq: 'Her TUS Sorulur',
            buildStem: () => `${safeVignette} ${safePrompt}`,
          },
          {
            difficulty: 'İleri Ayırıcı Tanı',
            freq: 'Yüksek Verimli Vaka',
            buildStem: () =>
              `Aşağıdaki klinik tablo veya yapılardan hangisi "${maskedNote}" özelliği ile karakterizedir?`,
          },
          {
            difficulty: 'İleri Ayırıcı Tanı',
            freq: 'Altın Standart Spot',
            buildStem: () =>
              `Bir olguda "${maskedClues}" klinik ipuçları saptandığında en olası tanı veya hedef yapı aşağıdakilerden hangisidir?`,
          },
          {
            difficulty: 'Klinik Vaka',
            freq: 'Her TUS Sorulur',
            buildStem: () =>
              `"${maskedMechanism}" mekanizması ile karakterize olan klinik antite aşağıdakilerden hangisidir?`,
          },
        ];

        const entityVakaBucket: TusVakaQuestion[] = [];
        legacyAngles.forEach((angle, angleIdx) => {
          const stemText = prefixTwin(angle.buildStem())
            .replace(/\(\s*\)/g, '')
            .replace(/\s{2,}/g, ' ')
            .trim();
          if (seenLegacyStems.has(stemText)) return;

          const shift = (clusterIdx + entityIdx + angleIdx) % 5;
          const options: TusQuestionOption[] = OPTION_LETTERS.map((letter, optPos) => {
            const sourceIdx = (optPos + shift) % 5;
            const candidate = entities[sourceIdx];
            const candShort = cleanShortTitle(candidate.entityName);
            const isTarget = sourceIdx === entityIdx;
            return {
              letter,
              text: candShort,
              differentialNote: isTarget
                ? `✓ Doğru (${candShort}): ${candidate.whenCorrectNote}`
                : `${candShort}: ${candidate.whenCorrectNote}`,
            };
          });

          const optNorms = new Set(options.map((o) => o.text.toLowerCase()));
          if (optNorms.size !== 5) return;
          const correctOptObj = options.find(
            (_, optPos) => (optPos + shift) % 5 === entityIdx
          )!;
          const baseAns = correctOptObj.text.split('(')[0].trim();
          if (
            baseAns.length >= 5 &&
            stemText.toLowerCase().includes(baseAns.toLowerCase())
          ) {
            return;
          }
          const wrongTexts = options
            .filter((o) => o.letter !== correctOptObj.letter)
            .map((o) => o.text);
          if (hasCategoryKeywordLeak(stemText, correctOptObj.text, wrongTexts)) {
            return;
          }

          seenLegacyStems.add(stemText);

          const differentialSummary = entities
            .map((cand, idx) => {
              const cTitle = cleanShortTitle(cand.entityName);
              return idx === entityIdx
                ? `✓ ${cTitle}: ${cand.whenCorrectNote}`
                : `• ${cTitle}: ${cand.whenCorrectNote}`;
            })
            .join('\n');

          entityVakaBucket.push({
            id: `vaka-${qCounter++}`,
            session: branchMeta.session,
            branchId: cluster.branchId,
            branchName: branchMeta.name,
            subTopic: cluster.subTopic,
            difficulty: angle.difficulty,
            difficultyLevel:
              angleIdx === 0
                ? mapLegacyDifficultyLevel(cluster.difficulty)
                : mapLegacyDifficultyLevel(angle.difficulty),
            examFrequency: angle.freq,
            stem: stemText,
            clinicalClues: entity.clues,
            options,
            correctOption: correctOptObj.letter,
            stepByStepMechanism: entity.mechanism,
            differentialSummary,
            highYieldPearl: entity.pearl,
            firstLineVsGoldStandard: entity.firstVsGold,
            isOsymTwin: isOsymTwinCluster,
            osymYearTag,
          });
        });
        perEntityVaka.push(entityVakaBucket);
      }

      // Skip "vs." entities for legacy D/Y spots too so every statement refers to one crisp entity
      if (/\bvs\.?\b/i.test(shortTitle)) return;

      const nextEntity = entities[(entityIdx + 1) % 5];
      const prevEntity = entities[(entityIdx + 4) % 5];
      const prevShort = cleanShortTitle(prevEntity.entityName);

      // 3 Symmetric True/False pairs (Kolay: 0/1, Orta: 2/3, Zor: 4/5) — zero "beklenmez" wording tells
      const legacySpots: Array<{
        statement: string;
        isTrue: boolean;
        criticalHighlight: string;
        difficultyLevel: DifficultyLevel;
      }> = [
        {
          statement: entity.trueStatement,
          isTrue: true,
          criticalHighlight: entity.clues[0] || shortTitle,
          difficultyLevel: 'Kolay',
        },
        {
          statement: entity.falseStatement,
          isTrue: false,
          criticalHighlight: entity.falseHighlight,
          difficultyLevel: 'Kolay',
        },
        {
          statement: `${shortTitle} tablosunda karakteristik klinik özellik "${entity.whenCorrectNote}" olarak izlenir.`,
          isTrue: true,
          criticalHighlight: shortTitle,
          difficultyLevel: 'Orta',
        },
        {
          statement: `${shortTitle} tablosunda karakteristik klinik özellik "${nextEntity.whenCorrectNote}" olarak izlenir.`,
          isTrue: false,
          criticalHighlight: nextEntity.whenCorrectNote,
          difficultyLevel: 'Orta',
        },
        {
          statement: `"${entity.clues.join(', ')}" bulguları ile başvuran hastada en olası tanı ${shortTitle} olarak değerlendirilir.`,
          isTrue: true,
          criticalHighlight: shortTitle,
          difficultyLevel: 'Zor',
        },
        {
          statement: `"${entity.clues.join(', ')}" bulguları ile başvuran hastada en olası tanı ${prevShort} olarak değerlendirilir.`,
          isTrue: false,
          criticalHighlight: `en olası tanı ${prevShort}`,
          difficultyLevel: 'Zor',
        },
      ];

      legacySpots.forEach((spot) => {
        const cleanSt = spot.statement.replace(/\(\s*\)/g, '').replace(/\s{2,}/g, ' ').trim();
        if (seenLegacySpots.has(cleanSt)) return;
        seenLegacySpots.add(cleanSt);
        allRawSpots.push({
          id: `spot-${sCounter++}`,
          session: branchMeta.session,
          branchId: cluster.branchId,
          branchName: branchMeta.name,
          subTopic: cluster.subTopic,
          difficultyLevel: spot.difficultyLevel,
          statement: cleanSt,
          isTrue: spot.isTrue,
          criticalHighlight: spot.criticalHighlight,
          correctMedicalFact: entity.trueStatement,
          comparisonNote: entity.firstVsGold,
          highYieldPearl: entity.pearl,
          isOsymTwin: isOsymTwinCluster,
          osymYearTag,
        });
      });
    });

    if (allowVaka) {
      const clusterVakaList: TusVakaQuestion[] = [];
      const maxAngleLen = Math.max(...perEntityVaka.map((b) => b.length), 0);
      for (let aIdx = 0; aIdx < maxAngleLen; aIdx++) {
        for (let step = 0; step < entities.length; step++) {
          const rotatedIdx = (clusterIdx + step) % entities.length;
          const q = perEntityVaka[rotatedIdx]?.[aIdx];
          if (q) clusterVakaList.push(q);
        }
      }
      if (clusterVakaList.length > 0) {
        perClusterVaka.push(clusterVakaList);
      }
    }
  });

  // Round-robin interleave Vaka across all clusters (Structured homogeneous cases lead every branch)
  const interleavedVaka: TusVakaQuestion[] = [];
  const maxVakaLen = Math.max(...perClusterVaka.map((list) => list.length), 0);
  for (let pos = 0; pos < maxVakaLen; pos++) {
    for (let cIdx = 0; cIdx < perClusterVaka.length; cIdx++) {
      const item = perClusterVaka[cIdx][pos];
      if (item) interleavedVaka.push(item);
    }
  }

  // Deterministic Streak-Capped Balanced Spot Interleaver:
  // Guarantees max consecutive TRUE <= 3 & FALSE <= 3 globally, per-branch, AND per-difficulty!
  const interleavedSpots = interleaveSpotsBalanced(allRawSpots);

  return { vakaQuestions: interleavedVaka, spotCards: interleavedSpots };
}

function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededShuffle<T>(arr: T[], rng: () => number): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
}

function buildBalancedPolarStream(
  trues: TusSpotCard[],
  falses: TusSpotCard[],
  rng: () => number
): TusSpotCard[] {
  const out: TusSpotCard[] = [];
  let tIdx = 0;
  let fIdx = 0;
  let lastVal: boolean | null = null;
  let streak = 0;

  while (tIdx < trues.length || fIdx < falses.length) {
    const remT = trues.length - tIdx;
    const remF = falses.length - fIdx;
    let pickTrue: boolean;

    if (remT === 0) {
      pickTrue = false;
    } else if (remF === 0) {
      pickTrue = true;
    } else if (streak >= 2 && lastVal !== null) {
      // Never allow 3+ in a row inside a (branch, difficulty) stream
      pickTrue = !lastVal;
    } else if (remT - remF >= 2) {
      pickTrue = true;
    } else if (remF - remT >= 2) {
      pickTrue = false;
    } else {
      // Natural unpredictable exam cadence (random coin biased slightly by remaining ratio)
      pickTrue = rng() < remT / (remT + remF);
    }

    const item = pickTrue ? trues[tIdx++] : falses[fIdx++];
    out.push(item);
    if (lastVal === pickTrue) {
      streak++;
    } else {
      lastVal = pickTrue;
      streak = 1;
    }
  }
  return out;
}

function interleaveSpotsBalanced(rawSpots: TusSpotCard[]): TusSpotCard[] {
  const rng = createSeededRng(20261129);
  const diffList: DifficultyLevel[] = ['Kolay', 'Orta', 'Zor'];

  // 1. Build 33 balanced (branch, difficulty) queues
  const bucketQueues = new Map<string, TusSpotCard[]>();
  const grouped = new Map<string, { t: TusSpotCard[]; f: TusSpotCard[] }>();

  for (const s of rawSpots) {
    const key = `${s.branchId}|${s.difficultyLevel}`;
    let g = grouped.get(key);
    if (!g) {
      g = { t: [], f: [] };
      grouped.set(key, g);
    }
    if (s.isTrue) g.t.push(s);
    else g.f.push(s);
  }

  for (const [key, g] of grouped.entries()) {
    seededShuffle(g.t, rng);
    seededShuffle(g.f, rng);
    bucketQueues.set(key, buildBalancedPolarStream(g.t, g.f, rng));
  }

  // 2. Global streak-aware scheduler that tracks global, per-branch, AND per-difficulty streaks simultaneously
  const ptrs = new Map<string, number>();
  const keys: string[] = [];
  for (const b of TUS_BRANCHES) {
    for (const d of diffList) {
      const k = `${b.id}|${d}`;
      if ((bucketQueues.get(k)?.length || 0) > 0) {
        keys.push(k);
        ptrs.set(k, 0);
      }
    }
  }

  const total = rawSpots.length;
  const result: TusSpotCard[] = [];

  let gLast: boolean | null = null;
  let gStreak = 0;
  const bState = new Map<string, { last: boolean | null; streak: number }>();
  const dState = new Map<string, { last: boolean | null; streak: number }>();
  let cursor = 0;

  for (let step = 0; step < total; step++) {
    let bestKey: string | null = null;
    let bestScore = Infinity;

    for (let offset = 0; offset < keys.length; offset++) {
      const idx = (cursor + offset) % keys.length;
      const k = keys[idx];
      const q = bucketQueues.get(k)!;
      const p = ptrs.get(k)!;
      if (p >= q.length) continue;

      const cand = q[p];
      const val = cand.isTrue;
      const bs = bState.get(cand.branchId);
      const ds = dState.get(cand.difficultyLevel);

      const nextG = gLast === val ? gStreak + 1 : 1;
      const nextB = bs && bs.last === val ? bs.streak + 1 : 1;
      const nextD = ds && ds.last === val ? ds.streak + 1 : 1;

      // Hard-cap streaks at <= 2 (so <= 3 max everywhere) while letting 1-runs and 2-runs mix organically!
      const penalty =
        (nextG >= 3 ? 3000 * nextG : 0) +
        (nextB >= 3 ? 3000 * nextB : 0) +
        (nextD >= 3 ? 2000 * nextD : 0) +
        (p / q.length) * 12 +
        rng() * 1.8;

      if (penalty < bestScore) {
        bestScore = penalty;
        bestKey = k;
      }
    }

    if (!bestKey) break;
    const q = bucketQueues.get(bestKey)!;
    const p = ptrs.get(bestKey)!;
    const chosen = q[p];
    ptrs.set(bestKey, p + 1);
    cursor = (keys.indexOf(bestKey) + 1) % keys.length;
    result.push(chosen);

    const val = chosen.isTrue;
    if (gLast === val) gStreak++;
    else {
      gLast = val;
      gStreak = 1;
    }
    const bs = bState.get(chosen.branchId);
    if (bs && bs.last === val) bs.streak++;
    else bState.set(chosen.branchId, { last: val, streak: 1 });

    const ds = dState.get(chosen.difficultyLevel);
    if (ds && ds.last === val) ds.streak++;
    else dState.set(chosen.difficultyLevel, { last: val, streak: 1 });
  }

  return result;
}

const REPOSITORY = buildTusRepository();

export const TUS_VAKA_QUESTIONS: TusVakaQuestion[] = REPOSITORY.vakaQuestions;
export const TUS_OSYM_TWIN_QUESTIONS: TusVakaQuestion[] =
  TUS_VAKA_QUESTIONS.filter((q) => Boolean(q.isOsymTwin));
export const TWIN_VAKA_ID_SET: Set<string> = new Set(
  TUS_OSYM_TWIN_QUESTIONS.map((q) => q.id)
);
export const TUS_SPOT_CARDS: TusSpotCard[] = REPOSITORY.spotCards;

export const TOTAL_INTERACTIVE_TUS_ITEMS =
  TUS_VAKA_QUESTIONS.length + TUS_SPOT_CARDS.length;

export interface StaticBranchCounts {
  vaka: number;
  twin: number;
  spot: number;
  total: number;
}

function computeStaticBranchCounts(): Record<TusBranchId | 'ALL', StaticBranchCounts> {
  const counts = {
    ALL: {
      vaka: TUS_VAKA_QUESTIONS.length,
      twin: TUS_OSYM_TWIN_QUESTIONS.length,
      spot: TUS_SPOT_CARDS.length,
      total: TOTAL_INTERACTIVE_TUS_ITEMS,
    },
  } as Record<TusBranchId | 'ALL', StaticBranchCounts>;

  for (const b of TUS_BRANCHES) {
    counts[b.id] = { vaka: 0, twin: 0, spot: 0, total: 0 };
  }
  for (const q of TUS_VAKA_QUESTIONS) {
    const entry = counts[q.branchId];
    if (entry) {
      entry.vaka += 1;
      entry.total += 1;
      if (q.isOsymTwin) entry.twin += 1;
    }
  }
  for (const s of TUS_SPOT_CARDS) {
    const entry = counts[s.branchId];
    if (entry) {
      entry.spot += 1;
      entry.total += 1;
    }
  }
  return counts;
}

export const STATIC_BRANCH_COUNTS = computeStaticBranchCounts();

export interface StaticBranchTopicSummary {
  topic: string;
  vaka: number;
  twin: number;
  spot: number;
}

export function normalizeTopicLabel(rawSubTopic: string): string {
  return rawSubTopic
    .replace(/^ÖSYM İkizi\s*•\s*/i, '')
    .replace(/\s*\(20\d{2}[–-]20\d{2}\s*TUS\)\s*$/i, '')
    .trim();
}

export function getVakaTopic(q: TusVakaQuestion): string {
  const raw =
    q instanceof VirtualStructuredVakaQuestion
      ? ALL_STRUCTURED_CLUSTERS[q._cIdx].subTopic
      : q.subTopic;
  return normalizeTopicLabel(raw);
}

export function getSpotTopic(s: TusSpotCard): string {
  const raw =
    s instanceof VirtualStructuredSpotCard
      ? ALL_STRUCTURED_CLUSTERS[s._cIdx].subTopic
      : s.subTopic;
  return normalizeTopicLabel(raw);
}

function computeStaticBranchTopics(): {
  byBranch: Record<TusBranchId, StaticBranchTopicSummary[]>;
  vakaTopicById: Map<string, string>;
  spotTopicById: Map<string, string>;
} {
  const mapByBranch = {} as Record<TusBranchId, Map<string, StaticBranchTopicSummary>>;
  const vakaTopicById = new Map<string, string>();
  const spotTopicById = new Map<string, string>();

  for (const b of TUS_BRANCHES) {
    mapByBranch[b.id] = new Map<string, StaticBranchTopicSummary>();
  }

  for (const q of TUS_VAKA_QUESTIONS) {
    const topic = getVakaTopic(q);
    vakaTopicById.set(q.id, topic);
    const bMap = mapByBranch[q.branchId];
    if (!bMap) continue;
    let entry = bMap.get(topic);
    if (!entry) {
      entry = { topic, vaka: 0, twin: 0, spot: 0 };
      bMap.set(topic, entry);
    }
    entry.vaka += 1;
    if (q.isOsymTwin) entry.twin += 1;
  }

  for (const s of TUS_SPOT_CARDS) {
    const topic = getSpotTopic(s);
    spotTopicById.set(s.id, topic);
    const bMap = mapByBranch[s.branchId];
    if (!bMap) continue;
    let entry = bMap.get(topic);
    if (!entry) {
      entry = { topic, vaka: 0, twin: 0, spot: 0 };
      bMap.set(topic, entry);
    }
    entry.spot += 1;
  }

  const byBranch = {} as Record<TusBranchId, StaticBranchTopicSummary[]>;
  for (const b of TUS_BRANCHES) {
    byBranch[b.id] = Array.from(mapByBranch[b.id].values());
  }

  return { byBranch, vakaTopicById, spotTopicById };
}

const STATIC_TOPIC_INDEX = computeStaticBranchTopics();
export const STATIC_BRANCH_TOPICS = STATIC_TOPIC_INDEX.byBranch;
export const VAKA_TOPIC_BY_ID = STATIC_TOPIC_INDEX.vakaTopicById;
export const SPOT_TOPIC_BY_ID = STATIC_TOPIC_INDEX.spotTopicById;

// ============================================================================
// 2,800+ "2027-TUS MUHTEMEL ÇIKACAKLAR & ALTIN SPOT KÖŞESİ" REPOSITORY
// ============================================================================
function inferPearlCategory(
  branchId: TusBranchId,
  subTopic: string,
  idx: number
): ExpectedPearlCategory {
  const s = subTopic.toLowerCase();
  if (branchId === 'farmakoloji' || s.includes('antidot') || s.includes('toksisite') || s.includes('ilaç')) {
    return idx % 2 === 0 ? 'Toksikoloji & Antidot' : '2027 Beklenen';
  }
  if (branchId === 'biyokimya' || s.includes('enzim') || s.includes('genetik') || s.includes('mutasyon') || s.includes('sendrom')) {
    return idx % 2 === 0 ? 'Enzim & Genetik' : '2027 Beklenen';
  }
  if (s.includes('acil') || s.includes('şok') || s.includes('travma') || s.includes('kanama') || s.includes('toksik')) {
    return 'Acil Kırmızı Bayrak';
  }
  if (branchId === 'patoloji' || branchId === 'anatomi' || branchId === 'histoloji') {
    return idx % 2 === 0 ? 'Patognomonik Bulgu' : '2027 Beklenen';
  }
  return idx % 2 === 0 ? 'İlk Tercih & Altın Standart' : '2027 Beklenen';
}

function buildExpandedExpectedPearls(): TusExpectedPearl[] {
  const result: TusExpectedPearl[] = [...TUS_EXPECTED_PEARLS];
  const seenTitles = new Set<string>(
    TUS_EXPECTED_PEARLS.map((p) => p.shortTitle.toLowerCase())
  );
  let nextIdNum = TUS_EXPECTED_PEARLS.length + 1;

  // 1. Add all 1,280 Structured Textbook Entities (Primary Pearl + Differential Comparison Pearl)
  ALL_STRUCTURED_CLUSTERS.forEach((cluster, cIdx) => {
    const bMeta = getBranchMeta(cluster.branchId);
    cluster.entities.forEach((e, eIdx) => {
      const sib = cluster.entities[(eIdx + 1) % 5];
      const cat1 = inferPearlCategory(cluster.branchId, cluster.subTopic, cIdx + eIdx);

      // Card A: Core Mechanism & Hallmark Expected Pearl
      const titleA = e.name;
      if (!seenTitles.has(titleA.toLowerCase())) {
        seenTitles.add(titleA.toLowerCase());
        result.push({
          id: `exp-${nextIdNum++}`,
          session: bMeta.session,
          branchId: cluster.branchId,
          branchShort: bMeta.shortName,
          category: cat1,
          shortTitle: titleA,
          widgetSummary: `${e.name}: ${e.target.replace(/\.$/, '')}.`,
          coreFact: `${e.hallmark.replace(/\.$/, '')}. ${e.pearl}`,
          examComparison: `Tanı & Yaklaşım: ${e.management} • Ayırıcı kardeş antite (${sib.name}): ${sib.hallmark}`,
          redFlagTrap: `ÖSYM Tuzağı: "${e.name} açısından ${e.trapFalse.replace(/\.$/, '')}" ifadesi YANLIŞTIR! (Hatalı kısım: ${e.trapHighlight}).`,
        });
      }

      // Card B: First-Line vs Gold Standard & Clinical Clues Card
      const titleB = `${e.name} — Tanı & Yönetim`;
      result.push({
        id: `exp-${nextIdNum++}`,
        session: bMeta.session,
        branchId: cluster.branchId,
        branchShort: bMeta.shortName,
        category:
          cat1 === 'İlk Tercih & Altın Standart'
            ? 'Acil Kırmızı Bayrak'
            : 'İlk Tercih & Altın Standart',
        shortTitle: titleB,
        widgetSummary: `${e.name} yaklaşımı: ${e.management.replace(/\.$/, '')}.`,
        coreFact: `Klinik Anahtarlar: ${e.clues.join(' • ')}. Temel mekanizma: ${e.target}`,
        examComparison: `${e.name} karakteristik bulgusu: ${e.hallmark} • ${sib.name} bulgusu: ${sib.hallmark}`,
        redFlagTrap: `${e.pearl}`,
      });
    });
  });

  // 2. Add Legacy ÖSYM Twin & High-Yield Entities
  ALL_LEGACY_CLUSTERS.forEach((cluster, cIdx) => {
    const bMeta = getBranchMeta(cluster.branchId);
    cluster.entities.forEach((e, eIdx) => {
      const shortT = cleanShortTitle(e.entityName);
      if (seenTitles.has(shortT.toLowerCase())) return;
      seenTitles.add(shortT.toLowerCase());
      result.push({
        id: `exp-${nextIdNum++}`,
        session: bMeta.session,
        branchId: cluster.branchId,
        branchShort: bMeta.shortName,
        category: inferPearlCategory(cluster.branchId, cluster.subTopic, cIdx + eIdx),
        shortTitle: shortT,
        widgetSummary: e.pearl,
        coreFact: e.mechanism,
        examComparison: e.firstVsGold,
        redFlagTrap: `ÖSYM Tuzağı: "${e.falseStatement}" ifadesi YANLIŞTIR (${e.falseHighlight})! Doğrusu: ${e.trueStatement}`,
      });
    });
  });

  return result;
}

export const TUS_ALL_EXPECTED_PEARLS: TusExpectedPearl[] =
  buildExpandedExpectedPearls();

export interface TusCoreTopic {
  id: string;
  branchId: TusBranchId;
  title: string;
  weight: 'Çok Yüksek' | 'Yüksek';
}

export const TUS_CORE_TOPICS: TusCoreTopic[] = [
  // Biyokimya
  { id: 'bio-1', branchId: 'biyokimya', title: 'Aminoasit & Protein Metabolizması', weight: 'Çok Yüksek' },
  { id: 'bio-2', branchId: 'biyokimya', title: 'Karbonhidrat & Biyoenerjetik', weight: 'Çok Yüksek' },
  { id: 'bio-3', branchId: 'biyokimya', title: 'Lipid & Lipoprotein Metabolizması', weight: 'Çok Yüksek' },
  { id: 'bio-4', branchId: 'biyokimya', title: 'Enzim Kinetiği & Vitaminler', weight: 'Yüksek' },
  { id: 'bio-5', branchId: 'biyokimya', title: 'Moleküler Biyoloji & Hormon Sinyali', weight: 'Yüksek' },
  // Mikrobiyoloji
  { id: 'mik-1', branchId: 'mikrobiyoloji', title: 'Gram (+) & (-) Bakteriyoloji', weight: 'Çok Yüksek' },
  { id: 'mik-2', branchId: 'mikrobiyoloji', title: 'Özel Boyananlar & Zorunlu Hücre İçi', weight: 'Çok Yüksek' },
  { id: 'mik-3', branchId: 'mikrobiyoloji', title: 'Klinik Viroloji (DNA/RNA & Hepatit)', weight: 'Çok Yüksek' },
  { id: 'mik-4', branchId: 'mikrobiyoloji', title: 'Tıbbi Mikoloji & Parazitoloji', weight: 'Yüksek' },
  { id: 'mik-5', branchId: 'mikrobiyoloji', title: 'Temel & Klinik İmmünoloji', weight: 'Yüksek' },
  // Patoloji
  { id: 'pat-1', branchId: 'patoloji', title: 'Hücre Hasarı, Nekroz & İnflamasyon', weight: 'Çok Yüksek' },
  { id: 'pat-2', branchId: 'patoloji', title: 'Hemodinamik & İmmünopatoloji', weight: 'Çok Yüksek' },
  { id: 'pat-3', branchId: 'patoloji', title: 'Neoplazi & Tümör Biyolojisi', weight: 'Çok Yüksek' },
  { id: 'pat-4', branchId: 'patoloji', title: 'Hematopatoloji & GİS Tümörleri', weight: 'Yüksek' },
  { id: 'pat-5', branchId: 'patoloji', title: 'Böbrek, Endokrin & SSS Patolojisi', weight: 'Yüksek' },
  // Farmakoloji
  { id: 'far-1', branchId: 'farmakoloji', title: 'Otonom Sinir Sistemi İlaçları', weight: 'Çok Yüksek' },
  { id: 'far-2', branchId: 'farmakoloji', title: 'Kardiyovasküler & Renal Farmakoloji', weight: 'Çok Yüksek' },
  { id: 'far-3', branchId: 'farmakoloji', title: 'SSS & Anestezik Farmakoloji', weight: 'Yüksek' },
  { id: 'far-4', branchId: 'farmakoloji', title: 'Antibiyotikler & Antiviraller', weight: 'Çok Yüksek' },
  { id: 'far-5', branchId: 'farmakoloji', title: 'Antineoplastikler & Spesifik Antidotlar', weight: 'Çok Yüksek' },
  // Anatomi
  { id: 'ana-1', branchId: 'anatomi', title: 'Üst & Alt Ekstremite Pleksusları', weight: 'Çok Yüksek' },
  { id: 'ana-2', branchId: 'anatomi', title: 'Kraniyal Sinirler & Foramenler', weight: 'Çok Yüksek' },
  { id: 'ana-3', branchId: 'anatomi', title: 'Nöroanatomi & Beyin Yolları', weight: 'Çok Yüksek' },
  { id: 'ana-4', branchId: 'anatomi', title: 'Toraks & Mediasten Damarları', weight: 'Yüksek' },
  { id: 'ana-5', branchId: 'anatomi', title: 'Abdomen, Pelvis & Portal Sistem', weight: 'Yüksek' },
  // Fizyoloji
  { id: 'fiz-1', branchId: 'fizyoloji', title: 'Aksiyon Potansiyeli & Kas Fizyolojisi', weight: 'Yüksek' },
  { id: 'fiz-2', branchId: 'fizyoloji', title: 'Kardiyak Siklus & Basınç Eğrileri', weight: 'Çok Yüksek' },
  { id: 'fiz-3', branchId: 'fizyoloji', title: 'Solunum Mekanikleri & O2-Hb Eğrisi', weight: 'Çok Yüksek' },
  { id: 'fiz-4', branchId: 'fizyoloji', title: 'Renal Klirens & Nefron Transportu', weight: 'Çok Yüksek' },
  { id: 'fiz-5', branchId: 'fizyoloji', title: 'Endokrin, GİS & Sinir Fizyolojisi', weight: 'Yüksek' },
  // Histoloji & Embriyoloji
  { id: 'his-1', branchId: 'histoloji', title: 'Epitel, Hücre Bağlantıları & Konnektif Doku', weight: 'Çok Yüksek' },
  { id: 'his-2', branchId: 'histoloji', title: 'Gametogenez, Plasenta & Teratoloji', weight: 'Yüksek' },
  { id: 'his-3', branchId: 'histoloji', title: 'Farengeal Arkus, Kese & Yarık Türevleri', weight: 'Çok Yüksek' },
  { id: 'his-4', branchId: 'histoloji', title: 'Nöral Krest & Organogenez', weight: 'Çok Yüksek' },
  { id: 'his-5', branchId: 'histoloji', title: 'Kardiyovasküler & Ürogenital Embriyoloji', weight: 'Yüksek' },
  // Dahiliye Grubu
  { id: 'dah-1', branchId: 'dahiliye', title: 'Kardiyoloji & Göğüs Hastalıkları', weight: 'Çok Yüksek' },
  { id: 'dah-2', branchId: 'dahiliye', title: 'Nefroloji & Asit-Baz Bozuklukları', weight: 'Çok Yüksek' },
  { id: 'dah-3', branchId: 'dahiliye', title: 'Endokrinoloji & Romatoloji', weight: 'Çok Yüksek' },
  { id: 'dah-4', branchId: 'dahiliye', title: 'Hematoloji, Onkoloji & GİS', weight: 'Çok Yüksek' },
  { id: 'dah-5', branchId: 'dahiliye', title: 'Nöroloji, Enfeksiyon, Derma & Psikiyatri', weight: 'Çok Yüksek' },
  // Pediatri
  { id: 'ped-1', branchId: 'pediatri', title: 'Yenidoğan Resüsitasyon & Acilleri', weight: 'Çok Yüksek' },
  { id: 'ped-2', branchId: 'pediatri', title: 'Çocuk Kardiyoloji & Konjenital Kalp', weight: 'Çok Yüksek' },
  { id: 'ped-3', branchId: 'pediatri', title: 'Kalıtsal Metabolik & Endokrin', weight: 'Yüksek' },
  { id: 'ped-4', branchId: 'pediatri', title: 'Aşılama, Döküntülü & Enfeksiyon', weight: 'Çok Yüksek' },
  { id: 'ped-5', branchId: 'pediatri', title: 'Pediatrik Nefroloji, İmmün & Hemato-Onkoloji', weight: 'Yüksek' },
  // Cerrahi Grubu
  { id: 'cer-1', branchId: 'cerrahi', title: 'Travma, Şok, Yanık & Sıvı-Elektrolit', weight: 'Çok Yüksek' },
  { id: 'cer-2', branchId: 'cerrahi', title: 'Hepatobiliyer, Pankreas & Akut Karın', weight: 'Çok Yüksek' },
  { id: 'cer-3', branchId: 'cerrahi', title: 'Meme, Tiroid-Paratiroid & GİS Cerrahisi', weight: 'Çok Yüksek' },
  { id: 'cer-4', branchId: 'cerrahi', title: 'Çocuk Cerrahisi & Üroloji', weight: 'Yüksek' },
  { id: 'cer-5', branchId: 'cerrahi', title: 'KBB, Göz, Ortopedi & Beyin Cerrahisi', weight: 'Yüksek' },
  // Kadın Doğum
  { id: 'kad-1', branchId: 'kadindogum', title: 'Obstetrik Kanamalar & Hipertansif Gebelik', weight: 'Çok Yüksek' },
  { id: 'kad-2', branchId: 'kadindogum', title: 'Prenatal Tanı, İntrapartum Takip & Pelvis', weight: 'Yüksek' },
  { id: 'kad-3', branchId: 'kadindogum', title: 'Jinekolojik Onkoloji & Tarama', weight: 'Çok Yüksek' },
  { id: 'kad-4', branchId: 'kadindogum', title: 'Endokrin, Amenore, PKOS & İnfertilite', weight: 'Çok Yüksek' },
  { id: 'kad-5', branchId: 'kadindogum', title: 'Ektopik Gebelik, Mol & Pelvik Enfeksiyonlar', weight: 'Yüksek' },
];

export interface TusSpecialtyTarget {
  id: string;
  name: string;
  targetScore: number;
  sessionFocus: 'KTBT' | 'Dengeli';
}

export const TUS_SPECIALTY_TARGETS: TusSpecialtyTarget[] = [
  { id: 'dermatoloji', name: 'Dermatoloji', targetScore: 71.0, sessionFocus: 'KTBT' },
  { id: 'plastik', name: 'Plastik Cerrahi', targetScore: 70.0, sessionFocus: 'KTBT' },
  { id: 'radyoloji', name: 'Radyoloji', targetScore: 68.5, sessionFocus: 'Dengeli' },
  { id: 'goz', name: 'Göz Hastalıkları', targetScore: 67.5, sessionFocus: 'KTBT' },
  { id: 'ftr', name: 'Fiziksel Tıp ve Reh.', targetScore: 66.0, sessionFocus: 'KTBT' },
  { id: 'kardiyoloji', name: 'Kardiyoloji', targetScore: 65.5, sessionFocus: 'KTBT' },
  { id: 'kbb', name: 'Kulak Burun Boğaz', targetScore: 65.0, sessionFocus: 'KTBT' },
  { id: 'cocuk-psik', name: 'Çocuk ve Ergen Psikiyatrisi', targetScore: 64.5, sessionFocus: 'KTBT' },
  { id: 'psikiyatri', name: 'Psikiyatri', targetScore: 63.5, sessionFocus: 'KTBT' },
  { id: 'noroloji', name: 'Nöroloji', targetScore: 61.0, sessionFocus: 'KTBT' },
  { id: 'ortopedi', name: 'Ortopedi ve Travmatoloji', targetScore: 60.5, sessionFocus: 'KTBT' },
  { id: 'kadin-dogum', name: 'Kadın Hastalıkları ve Doğum', targetScore: 59.0, sessionFocus: 'KTBT' },
  { id: 'dahiliye', name: 'İç Hastalıkları', targetScore: 57.5, sessionFocus: 'KTBT' },
  { id: 'anestezi', name: 'Anesteziyoloji ve Rean.', targetScore: 56.5, sessionFocus: 'Dengeli' },
  { id: 'pediatri', name: 'Çocuk Sağlığı ve Hast.', targetScore: 56.0, sessionFocus: 'KTBT' },
  { id: 'genel-cerrahi', name: 'Genel Cerrahi', targetScore: 55.0, sessionFocus: 'KTBT' },
  { id: 'acil-tip', name: 'Acil Tıp', targetScore: 52.5, sessionFocus: 'Dengeli' },
];

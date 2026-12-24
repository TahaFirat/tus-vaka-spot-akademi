import { savePersistedProStatus, savePersistedProTier } from './nativeBridge';

const REDEEMED_COUPON_KEY = 'tus_akademi_redeemed_coupon_v1';

// Deterministic non-reversible digest of the 10 official VIP friend PRO gift coupons
const VALID_COUPON_DIGESTS = new Set<string>([
  '3e4e45a2-c9e10991',
  'd551f96e-d5726e71',
  'ac6e0b0a-4be9016e',
  '2f7cf1f6-0f9e356c',
  '0bc37271-beac7ff4',
  '6422597f-88adc89a',
  '44c2e041-b6a374fc',
  'f5a73b67-807ee470',
  '3a2bcbee-f0a6df8f',
  '09ea1d5b-cc7d6d26',
]);

function normalizeCouponInput(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function digestCoupon(raw: string): string {
  const norm = normalizeCouponInput(raw);
  let h1 = 0x811c9dc5 >>> 0;
  let h2 = 0x9e3779b9 >>> 0;
  for (let i = 0; i < norm.length; i++) {
    const c = norm.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= c + i * 31;
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `${h1.toString(16).padStart(8, '0')}-${h2.toString(16).padStart(8, '0')}`;
}

export function hasRedeemedGiftCoupon(): boolean {
  try {
    const saved = localStorage.getItem(REDEEMED_COUPON_KEY);
    return Boolean(saved && VALID_COUPON_DIGESTS.has(saved));
  } catch {
    return false;
  }
}

export function redeemGiftCoupon(rawCode: string): {
  ok: boolean;
  message: string;
} {
  const cleaned = normalizeCouponInput(rawCode);
  if (cleaned.length < 8) {
    return {
      ok: false,
      message: 'Lütfen geçerli bir hediye kupon kodu girin.',
    };
  }

  const digest = digestCoupon(cleaned);
  if (!VALID_COUPON_DIGESTS.has(digest)) {
    return {
      ok: false,
      message: 'Geçersiz hediye kodu. Kodu kontrol edip tekrar deneyin.',
    };
  }

  try {
    localStorage.setItem(REDEEMED_COUPON_KEY, digest);
  } catch {
    // Ignore private-mode storage errors
  }
  savePersistedProStatus(true);
  savePersistedProTier('lifetime');

  return {
    ok: true,
    message:
      'Hediye kodunuz doğrulandı! Ömür Boyu PRO (Günde 3 Klinik Nöbet) sınırsız aktif edildi.',
  };
}

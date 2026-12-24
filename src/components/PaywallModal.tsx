import React, { useEffect, useState } from 'react';
import {
  Check,
  Crown,
  Gift,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import {
  TOTAL_INTERACTIVE_TUS_ITEMS,
} from '../data/tusMedicalRepository';
import {
  FREE_QUESTION_LIMIT,
  PRO_MONTHLY_PRICE_LABEL,
  PRO_MONTHLY_PRODUCT_ID,
  PRO_PRICE_LABEL,
  PRO_PRODUCT_ID,
  PRO_SIXMONTH_PRICE_LABEL,
  PRO_SIXMONTH_PRODUCT_ID,
  ProTier,
  getNativePlatform,
  purchaseLifetimePro,
  refreshNativeProPrice,
  resolveProTierFromProductId,
  restoreLifetimePro,
  triggerHaptic,
} from '../services/nativeBridge';
import { redeemGiftCoupon } from '../services/couponService';

interface PaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUnlocked: (unlockedTier: ProTier) => void;
  currentProTier?: ProTier;
  preferredPlan?: PlanKey;
  totalSolvedCount: number;
  reasonMessage?: string;
  priceLabel?: string;
  monthlyPriceLabel?: string;
  sixMonthPriceLabel?: string;
  availableProductIds?: string[] | null;
  isLight?: boolean;
}

type PlanKey = 'sixmonths' | 'monthly' | 'lifetime';

export const PaywallModal: React.FC<PaywallModalProps> = ({
  isOpen,
  onClose,
  onUnlocked,
  currentProTier = 'free',
  preferredPlan,
  totalSolvedCount,
  reasonMessage,
  priceLabel = PRO_PRICE_LABEL,
  monthlyPriceLabel = PRO_MONTHLY_PRICE_LABEL,
  sixMonthPriceLabel = PRO_SIXMONTH_PRICE_LABEL,
  availableProductIds = null,
  isLight = true,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<PlanKey>(
    preferredPlan || (currentProTier === 'subscriber' ? 'lifetime' : 'sixmonths')
  );
  const [loading, setLoading] = useState<'purchase' | 'restore' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<'success' | 'error'>('success');
  const [showCouponBox, setShowCouponBox] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const platform = getNativePlatform();
  const isAndroid = platform === 'android';
  const isUpgradeToLifetime = currentProTier === 'subscriber';
  const showGiftCouponOption = platform !== 'ios';

  const handleRedeemCoupon = () => {
    const res = redeemGiftCoupon(couponCode);
    setStatusTone(res.ok ? 'success' : 'error');
    setStatusMessage(res.message);
    if (res.ok) {
      triggerHaptic('success');
      setCouponCode('');
      onUnlocked('lifetime');
      window.setTimeout(() => onClose(), 650);
    } else {
      triggerHaptic('error');
    }
  };

  const isPlanAvailable = (productId: string) => {
    if (!availableProductIds || availableProductIds.length === 0) return true;
    return availableProductIds.includes(productId);
  };

  useEffect(() => {
    if (isOpen) {
      setStatusMessage(null);
      if (currentProTier === 'subscriber') {
        setSelectedPlan('lifetime');
      } else if (preferredPlan) {
        setSelectedPlan(preferredPlan);
      }
      refreshNativeProPrice();
    }
  }, [isOpen, currentProTier, preferredPlan]);

  // If StoreKit reports live availableProductIds, ensure selectedPlan points to an active product
  useEffect(() => {
    if (!availableProductIds || availableProductIds.length === 0) return;
    const currentId =
      selectedPlan === 'sixmonths'
        ? PRO_SIXMONTH_PRODUCT_ID
        : selectedPlan === 'monthly'
        ? PRO_MONTHLY_PRODUCT_ID
        : PRO_PRODUCT_ID;
    if (!availableProductIds.includes(currentId)) {
      if (availableProductIds.includes(PRO_SIXMONTH_PRODUCT_ID)) {
        setSelectedPlan('sixmonths');
      } else if (availableProductIds.includes(PRO_MONTHLY_PRODUCT_ID)) {
        setSelectedPlan('monthly');
      } else if (availableProductIds.includes(PRO_PRODUCT_ID)) {
        setSelectedPlan('lifetime');
      }
    }
  }, [availableProductIds, selectedPlan]);

  if (!isOpen) return null;

  // Compute accurate per-month equivalent from live StoreKit / Play Billing price
  const parsePriceNumber = (label: string): number | null => {
    const cleaned = label.replace(/[^\d.,]/g, '');
    if (!cleaned) return null;
    // Handle Turkish format "1.199,99" or "599,99" vs US "14.99"
    const normalized =
      cleaned.includes(',') && cleaned.includes('.')
        ? cleaned.replace(/\./g, '').replace(',', '.')
        : cleaned.includes(',')
        ? cleaned.replace(',', '.')
        : cleaned;
    const val = Number.parseFloat(normalized);
    return Number.isFinite(val) && val > 0 ? val : null;
  };

  const sixNum = parsePriceNumber(sixMonthPriceLabel);
  const monthlyNum = parsePriceNumber(monthlyPriceLabel);
  const currencySymbol = sixMonthPriceLabel.includes('₺')
    ? '₺'
    : sixMonthPriceLabel.includes('$')
    ? '$'
    : sixMonthPriceLabel.includes('€')
    ? '€'
    : '₺';

  const perMonthValue =
    sixNum !== null ? Math.floor((sixNum / 6) * 100) / 100 : null;
  const perMonthLabel =
    perMonthValue !== null
      ? currencySymbol === '₺'
        ? `${perMonthValue.toLocaleString('tr-TR', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          })} ₺`
        : `${currencySymbol}${perMonthValue.toFixed(2)}`
      : '99,99 ₺';

  const savingsPct =
    sixNum !== null && monthlyNum !== null && monthlyNum * 6 > sixNum
      ? Math.round(((monthlyNum * 6 - sixNum) / (monthlyNum * 6)) * 100)
      : 33;

  const plans: Array<{
    key: PlanKey;
    productId: string;
    title: string;
    sub: string;
    price: string;
    unit: string;
    badge?: string;
    badgeTone?: 'emerald' | 'blue' | 'amber';
  }> = [
    {
      key: 'sixmonths',
      productId: PRO_SIXMONTH_PRODUCT_ID,
      title: '6 Aylık TUS Dönemi',
      sub: `Aylık ${perMonthLabel} • Günde 1 Klinik Nöbet`,
      price: sixMonthPriceLabel,
      unit: '6 ayda bir',
      badge: `EN POPÜLER • %${savingsPct} İNDİRİM`,
      badgeTone: 'emerald',
    },
    {
      key: 'monthly',
      productId: PRO_MONTHLY_PRODUCT_ID,
      title: 'Aylık Plan',
      sub: 'İstediğin an iptal • Günde 1 Klinik Nöbet',
      price: monthlyPriceLabel,
      unit: 'her ay',
      badge: 'LANSMAN ÖZEL',
      badgeTone: 'blue',
    },
    {
      key: 'lifetime',
      productId: PRO_PRODUCT_ID,
      title: 'Ömür Boyu PRO',
      sub: 'Tek ödeme • Günde 3 Klinik Nöbet (3× Hak)',
      price: priceLabel,
      unit: 'tek ödeme',
      badge: '3× KLİNİK NÖBET',
      badgeTone: 'amber',
    },
  ];

  const activePlan = plans.find((p) => p.key === selectedPlan) || plans[0];
  const activeIsAvailable = isPlanAvailable(activePlan.productId);

  const handlePurchase = async () => {
    if (loading) return;
    if (!activeIsAvailable) {
      setStatusTone('error');
      setStatusMessage(
        isAndroid
          ? 'Bu abonelik paketi şu anda Google Play onay aşamasında. Aktif başka bir plan seçebilir veya kısa süre sonra tekrar deneyebilirsiniz.'
          : 'Bu abonelik paketi şu anda Apple onay aşamasında. Aktif başka bir plan seçebilir veya kısa süre sonra tekrar deneyebilirsiniz.'
      );
      return;
    }
    await triggerHaptic('medium');
    setLoading('purchase');
    setStatusMessage(null);
    const res = await purchaseLifetimePro(activePlan.productId);
    setLoading(null);
    if (res.success) {
      const unlockedTier: ProTier =
        res.proTier || resolveProTierFromProductId(activePlan.productId);
      setStatusTone('success');
      setStatusMessage(res.message);
      onUnlocked(unlockedTier === 'free' ? 'subscriber' : unlockedTier);
      setTimeout(() => {
        onClose();
      }, 450);
    } else if (!res.cancelled) {
      setStatusTone('error');
      setStatusMessage(res.message);
    }
  };

  const handleRestore = async () => {
    if (loading) return;
    await triggerHaptic('light');
    setLoading('restore');
    setStatusMessage(null);
    const res = await restoreLifetimePro();
    setLoading(null);
    setStatusTone(res.success ? 'success' : 'error');
    setStatusMessage(res.message);
    if (res.success) {
      onUnlocked(res.proTier && res.proTier !== 'free' ? res.proTier : 'subscriber');
      setTimeout(() => {
        onClose();
      }, 600);
    }
  };

  const totalFmt = TOTAL_INTERACTIVE_TUS_ITEMS.toLocaleString('tr-TR');

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="paywall-title"
    >
      <div
        className={`w-full max-w-md max-h-[92vh] overflow-y-auto rounded-3xl border shadow-2xl p-4 sm:p-5 space-y-3.5 ${
          isLight
            ? 'bg-white border-slate-200/90 text-slate-900'
            : 'bg-[#101624] border-white/12 text-slate-100'
        }`}
      >
        {/* Top Row */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-blue-600 to-emerald-500 flex items-center justify-center text-white shrink-0 shadow-xs">
              <Crown className="w-4.5 h-4.5" />
            </div>
            <div className="min-w-0">
              <h2
                id="paywall-title"
                className="text-base font-extrabold tracking-tight leading-tight truncate"
              >
                {isUpgradeToLifetime
                  ? 'Ömür Boyu PRO’ya Yükselt'
                  : 'TUS Akademi PRO'}
              </h2>
              <p
                className={`text-[11px] font-medium leading-snug ${
                  isLight ? 'text-slate-500' : 'text-slate-400'
                }`}
              >
                {reasonMessage ||
                  (totalSolvedCount >= FREE_QUESTION_LIMIT
                    ? `${FREE_QUESTION_LIMIT} ücretsiz başlangıç soru hakkın doldu`
                    : `${totalFmt}+ soru, ikiz ve altın spot sınırsız`)}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('light');
              onClose();
            }}
            aria-label="Kapat"
            className={`shrink-0 w-8 h-8 rounded-full border flex items-center justify-center transition ${
              isLight
                ? 'bg-slate-100 hover:bg-slate-200 border-slate-200 text-slate-600'
                : 'bg-white/6 hover:bg-white/12 border-white/12 text-slate-300'
            }`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* İlk Kullanıcılara Özel Lansman Kampanya Şeridi */}
        <div
          className={`rounded-2xl border px-3 py-2 flex items-center justify-between gap-2 ${
            isLight
              ? 'bg-gradient-to-r from-emerald-50 via-blue-50/80 to-indigo-50/70 border-emerald-200/90 text-emerald-950'
              : 'bg-gradient-to-r from-emerald-500/15 via-blue-500/15 to-indigo-500/15 border-emerald-400/30 text-emerald-100'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </span>
            <div className="min-w-0">
              <div className="text-[11.5px] font-extrabold leading-tight">
                İlk Kullanıcılara Özel Lansman Fiyatı
              </div>
              <div
                className={`text-[10px] font-semibold leading-tight mt-0.5 ${
                  isLight ? 'text-slate-600' : 'text-slate-300'
                }`}
              >
                Erken dönem hekimlerimize özel başlangıç tarifesi
              </div>
            </div>
          </div>
          <span className="px-2 py-0.5 rounded-lg bg-emerald-600 text-white text-[10px] font-extrabold whitespace-nowrap shrink-0">
            LANSMAN
          </span>
        </div>

        {/* Ultra-Compact 3-Point Value Strip */}
        <div
          className={`rounded-2xl border p-3 grid grid-cols-1 gap-1.5 text-xs font-semibold ${
            isLight
              ? 'bg-slate-50/90 border-slate-200/80 text-slate-700'
              : 'bg-white/[0.03] border-white/8 text-slate-200'
          }`}
        >
          {[
            `${totalFmt}+ soru & spot • 11 TUS dersi sınırsız`,
            'Klinik Nöbet oyunu: Abone 1/gün • Ömür Boyu 3/gün',
            '2019–2025 ikizler, denemeler & %100 çevrimdışı',
          ].map((line) => (
            <div key={line} className="flex items-center gap-2">
              <Check className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
              <span>{line}</span>
            </div>
          ))}
        </div>

        {/* Strict 1:1 StoreKit Plan Selector */}
        <div className="space-y-2">
          {plans.map((plan) => {
            const isCurrentSub =
              isUpgradeToLifetime && plan.key !== 'lifetime';
            const selected = selectedPlan === plan.key;
            const available = isPlanAvailable(plan.productId) && !isCurrentSub;
            return (
              <button
                key={plan.key}
                type="button"
                disabled={isCurrentSub}
                onClick={() => {
                  triggerHaptic('selection');
                  setSelectedPlan(plan.key);
                  setStatusMessage(null);
                }}
                className={`w-full rounded-2xl border p-3 text-left transition flex items-center justify-between gap-2.5 ${
                  !available
                    ? isLight
                      ? 'bg-slate-50 border-slate-200 opacity-60'
                      : 'bg-white/[0.02] border-white/8 opacity-55'
                    : selected
                    ? isLight
                      ? 'bg-blue-50/70 border-blue-600 ring-2 ring-blue-600/15'
                      : 'bg-blue-500/15 border-blue-400 ring-2 ring-blue-400/20'
                    : isLight
                    ? 'bg-white border-slate-200 hover:border-slate-300'
                    : 'bg-white/[0.03] border-white/10 hover:border-white/20'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs sm:text-[13px] font-extrabold">
                      {plan.title}
                    </span>
                    {isCurrentSub && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold ${
                          isLight
                            ? 'bg-blue-100 text-blue-700'
                            : 'bg-blue-500/20 text-blue-300'
                        }`}
                      >
                        Abonelik (1/gün)
                      </span>
                    )}
                    {!isCurrentSub && plan.badge && available && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold tracking-wide ${
                          plan.badgeTone === 'emerald'
                            ? 'bg-emerald-600 text-white'
                            : plan.badgeTone === 'amber'
                            ? isLight
                              ? 'bg-amber-500/15 text-amber-800'
                              : 'bg-amber-400/20 text-amber-200'
                            : isLight
                            ? 'bg-blue-600/12 text-blue-700'
                            : 'bg-blue-400/20 text-blue-200'
                        }`}
                      >
                        {plan.badge}
                      </span>
                    )}
                    {!isCurrentSub && !available && (
                      <span
                        className={`px-1.5 py-0.5 rounded-md text-[9.5px] font-extrabold ${
                          isLight
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        Onay Aşamasında
                      </span>
                    )}
                  </div>
                  <div
                    className={`text-[11px] mt-0.5 ${
                      selected
                        ? isLight
                          ? 'text-blue-700 font-semibold'
                          : 'text-blue-300 font-semibold'
                        : isLight
                        ? 'text-slate-500'
                        : 'text-slate-400'
                    }`}
                  >
                    {plan.sub}
                  </div>
                </div>

                <div className="text-right shrink-0 flex items-center gap-2.5">
                  <div>
                    <div className="text-sm sm:text-base font-extrabold whitespace-nowrap tabular-nums">
                      {plan.price}
                    </div>
                    <div
                      className={`text-[10px] font-semibold whitespace-nowrap ${
                        isLight ? 'text-slate-500' : 'text-slate-400'
                      }`}
                    >
                      {plan.unit}
                    </div>
                  </div>
                  <span
                    className={`w-4.5 h-4.5 rounded-full border-2 flex items-center justify-center shrink-0 ${
                      selected && available
                        ? 'border-blue-600 bg-blue-600'
                        : isLight
                        ? 'border-slate-300'
                        : 'border-slate-600'
                    }`}
                  >
                    {selected && available && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white" />
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {statusMessage && (
          <div
            className={`rounded-xl border px-3 py-2 text-xs text-center font-semibold ${
              statusTone === 'error'
                ? isLight
                  ? 'bg-rose-50 border-rose-200 text-rose-700'
                  : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                : isLight
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-emerald-500/15 border-emerald-400/30 text-emerald-200'
            }`}
          >
            {statusMessage}
          </div>
        )}

        {/* Primary Purchase CTA Button */}
        <button
          type="button"
          disabled={loading !== null || !activeIsAvailable}
          onClick={handlePurchase}
          data-product-id={activePlan.productId}
          className="w-full rounded-2xl bg-blue-600 hover:bg-blue-500 active:scale-[0.99] text-white font-extrabold text-xs sm:text-sm py-3.5 px-4 shadow-md shadow-blue-600/20 flex items-center justify-center gap-2 transition disabled:opacity-50"
        >
          <Sparkles className="w-4 h-4 shrink-0" />
          <span>
            {loading === 'purchase'
              ? isAndroid
                ? 'Google Play Onaylanıyor...'
                : 'Apple StoreKit Onaylanıyor...'
              : !activeIsAvailable
              ? 'Bu Plan Onay Aşamasında'
              : `${activePlan.title} • ${activePlan.price}`}
          </span>
        </button>

        {/* Auto-Renewal Disclosure + Restore + Legal */}
        <div className="space-y-2 pt-1">
          {selectedPlan !== 'lifetime' && (
            <p
              className={`text-[10px] leading-snug text-center ${
                isLight ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              {isAndroid
                ? `Abonelik (${activePlan.price} / ${activePlan.unit}), dönem bitiminden önce iptal edilmedikçe otomatik yenilenir. Google Play > Ödemeler ve abonelikler bölümünden istediğiniz an iptal edebilirsiniz.`
                : `Abonelik (${activePlan.price} / ${activePlan.unit}), dönem bitiminden en az 24 saat önce iptal edilmedikçe otomatik yenilenir. Apple ID Ayarlarından istediğiniz an iptal edebilirsiniz.`}
            </p>
          )}

          <div
            className={`pt-2 border-t flex flex-col items-center gap-2 ${
              isLight ? 'border-slate-100' : 'border-white/8'
            }`}
          >
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
              <button
                type="button"
                disabled={loading !== null}
                onClick={handleRestore}
                className={`inline-flex items-center gap-1.5 text-xs font-bold transition ${
                  isLight
                    ? 'text-blue-600 hover:text-blue-700'
                    : 'text-blue-400 hover:text-blue-300'
                }`}
              >
                <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                <span>
                  {loading === 'restore'
                    ? 'Kontrol Ediliyor...'
                    : 'Satın Alımları Geri Yükle'}
                </span>
              </button>

              {showGiftCouponOption && (
                <button
                  type="button"
                  onClick={() => {
                    triggerHaptic('light');
                    setShowCouponBox((v) => !v);
                  }}
                  className={`inline-flex items-center gap-1.5 text-xs font-bold transition ${
                    isLight
                      ? 'text-emerald-600 hover:text-emerald-700'
                      : 'text-emerald-400 hover:text-emerald-300'
                  }`}
                >
                  <Gift className="w-3.5 h-3.5 shrink-0" />
                  <span>Hediye Kuponu Gir</span>
                </button>
              )}
            </div>

            {showGiftCouponOption && showCouponBox && (
              <div className="w-full flex items-center gap-1.5 pt-0.5">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleRedeemCoupon();
                  }}
                  placeholder="Kupon kodu (örn: TUS2027-...)"
                  autoCapitalize="characters"
                  className={`flex-1 min-w-0 h-10 rounded-xl px-3 text-xs font-bold tracking-wide border outline-none transition ${
                    isLight
                      ? 'bg-slate-50 border-slate-200 text-slate-900 placeholder:text-slate-400 focus:border-emerald-500'
                      : 'bg-white/[0.05] border-white/12 text-slate-100 placeholder:text-slate-500 focus:border-emerald-400'
                  }`}
                />
                <button
                  type="button"
                  onClick={handleRedeemCoupon}
                  className="h-10 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold shrink-0 transition active:scale-[0.98]"
                >
                  Uygula
                </button>
              </div>
            )}

            <div
              className={`flex flex-wrap items-center justify-center gap-x-2 text-[10.5px] ${
                isLight ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-500" />
                {isAndroid ? 'Google Play' : 'Apple StoreKit'}
              </span>
              <span>•</span>
              <a
                href="/privacy-policy.html"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                Gizlilik
              </a>
              <span>•</span>
              <a
                href="/terms-of-service.html"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:underline"
              >
                Koşullar (EULA)
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

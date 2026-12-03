export const FREE_TOTAL_QUESTION_LIMIT = 30;
export const FREE_TOTAL_PEARL_LIMIT = 5;
export const FREE_TOTAL_EXAM_LIMIT = 1;
export const DAILY_FREE_VAKA_LIMIT = FREE_TOTAL_QUESTION_LIMIT;
export const DAILY_FREE_SPOT_LIMIT = FREE_TOTAL_QUESTION_LIMIT;
export const DAILY_FREE_PEARL_LIMIT = FREE_TOTAL_PEARL_LIMIT;
export const DAILY_FREE_EXAM_LIMIT = FREE_TOTAL_EXAM_LIMIT;
export const FREE_QUESTION_LIMIT = FREE_TOTAL_QUESTION_LIMIT;
export const PRO_PRODUCT_ID = 'com.tus.akademi.lifetime.pro';
export const PRO_MONTHLY_PRODUCT_ID = 'com.tus.akademi.pro.monthly';
export const PRO_SIXMONTH_PRODUCT_ID = 'com.tus.akademi.pro.sixmonths';
export const PRO_PRICE_LABEL = '999,99 ₺';
export const PRO_SIXMONTH_PRICE_LABEL = '599,99 ₺';
export const PRO_MONTHLY_PRICE_LABEL = '149,99 ₺';
export const PRO_STORAGE_KEY = 'tus_akademi_pro_unlocked_v1';

export type NativePlatform = 'ios' | 'android' | 'web';

interface WebKitMessageHandler {
  postMessage: (message: Record<string, unknown>) => void;
}

interface AndroidNativeBridge {
  postMessage: (jsonPayload: string) => void;
}

interface WindowWithNative extends Window {
  webkit?: {
    messageHandlers?: {
      tusNative?: WebKitMessageHandler;
    };
  };
  TusAndroidBridge?: AndroidNativeBridge;
}

/** Returns which native shell hosts the web app ('android', 'ios', or 'web'). */
export function getNativePlatform(): NativePlatform {
  if (typeof window === 'undefined') return 'web';
  const w = window as unknown as WindowWithNative;
  if (w.TusAndroidBridge && typeof w.TusAndroidBridge.postMessage === 'function') {
    return 'android';
  }
  if (w.webkit?.messageHandlers?.tusNative) {
    return 'ios';
  }
  return 'web';
}

function getNativeHandler(): WebKitMessageHandler | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as WindowWithNative;
  if (w.TusAndroidBridge && typeof w.TusAndroidBridge.postMessage === 'function') {
    return {
      postMessage: (message: Record<string, unknown>) => {
        w.TusAndroidBridge?.postMessage(JSON.stringify(message));
      },
    };
  }
  return w.webkit?.messageHandlers?.tusNative ?? null;
}

export async function triggerHaptic(
  type: 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error' | 'selection' = 'light'
): Promise<void> {
  try {
    const handler = getNativeHandler();
    if (handler) {
      handler.postMessage({ action: 'haptic', style: type });
      return;
    }
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(type === 'heavy' ? 18 : 8);
    }
  } catch {
    // Ignore haptic errors on desktop browsers
  }
}

export async function loadPersistedProStatus(): Promise<boolean> {
  try {
    if (typeof window !== 'undefined' && localStorage.getItem(PRO_STORAGE_KEY) === 'true') {
      return true;
    }
  } catch {
    // Fallback
  }
  return false;
}

export async function savePersistedProStatus(unlocked: boolean): Promise<void> {
  try {
    if (typeof window !== 'undefined') {
      localStorage.setItem(PRO_STORAGE_KEY, unlocked ? 'true' : 'false');
    }
  } catch {
    // Ignore storage errors
  }
}

export function requestNativeEntitlementCheck(): void {
  const handler = getNativeHandler();
  if (handler) {
    handler.postMessage({
      action: 'checkEntitlement',
      productId: PRO_PRODUCT_ID,
    });
  }
}

export function syncNativeTheme(theme: 'light' | 'dark'): void {
  try {
    const bgColor = theme === 'light' ? '#F6F8FC' : '#0A0E17';
    if (typeof document !== 'undefined') {
      document.documentElement.style.backgroundColor = bgColor;
      document.body.style.backgroundColor = bgColor;
      const metaTheme = document.querySelector('meta[name="theme-color"]');
      if (metaTheme) {
        metaTheme.setAttribute('content', bgColor);
      }
    }
    const handler = getNativeHandler();
    if (handler) {
      handler.postMessage({
        action: 'setTheme',
        theme,
      });
    }
  } catch {
    // Ignore
  }
}

export interface WidgetSnapshotPayload {
  targetTusDate: string;
  examLabel: string;
  streakDays: number;
  todaySolved: number;
  dailyTarget: number;
  todayStudyMinutes: number;
  dailyGoalMinutes: number;
  topicTourPct?: number;
  pinnedPearlId?: string | null;
  customPinnedPearl?: {
    id: string;
    branch: string;
    category: string;
    title: string;
    summary: string;
    comparison: string;
    trap: string;
  } | null;
}

export function notifyNativeAppReady(): void {
  try {
    const handler = getNativeHandler();
    if (handler) {
      handler.postMessage({ action: 'appReady' });
    }
  } catch {
    // Ignore on web
  }
}

export function syncNativeWidgetSnapshot(payload: WidgetSnapshotPayload): void {
  try {
    const handler = getNativeHandler();
    if (handler) {
      handler.postMessage({
        action: 'syncWidgetData',
        ...payload,
      });
    }
  } catch {
    // Ignore on non-iOS environments
  }
}

export interface StudyLiveActivityPayload {
  branchName: string;
  modeTitle: string;
  durationSeconds: number;
  elapsedSeconds: number;
  todaySolved: number;
  dailyTarget: number;
}

export function startNativeStudyLiveActivity(payload: StudyLiveActivityPayload): void {
  try {
    const handler = getNativeHandler();
    if (handler) {
      handler.postMessage({
        action: 'startStudyLiveActivity',
        ...payload,
      });
    }
  } catch {
    // Ignore on non-iOS environments
  }
}

export function stopNativeStudyLiveActivity(): void {
  try {
    const handler = getNativeHandler();
    if (handler) {
      handler.postMessage({
        action: 'stopStudyLiveActivity',
      });
    }
  } catch {
    // Ignore
  }
}

export function scheduleDailyTusReminder(
  hour: number,
  minute: number,
  daysLeft: number,
  dailyTarget: number
): void {
  const handler = getNativeHandler();
  if (handler) {
    handler.postMessage({
      action: 'scheduleReminder',
      hour,
      minute,
      daysLeft,
      dailyTarget,
    });
    return;
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('tus:reminderStatus', {
        detail: {
          enabled: true,
          hour,
          minute,
          message: `Her gün ${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')} için çalışma hatırlatıcısı kaydedildi.`,
        },
      })
    );
  }
}

export function cancelDailyTusReminder(): void {
  const handler = getNativeHandler();
  if (handler) {
    handler.postMessage({
      action: 'cancelReminder',
    });
    return;
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('tus:reminderStatus', {
        detail: {
          enabled: false,
          message: 'Günlük TUS çalışma hatırlatıcısı kapatıldı.',
        },
      })
    );
  }
}

export async function shareClinicalSummary(text: string): Promise<void> {
  const handler = getNativeHandler();
  if (handler) {
    handler.postMessage({
      action: 'shareClinicalText',
      text,
    });
    return;
  }
  if (typeof navigator !== 'undefined' && navigator.share) {
    try {
      await navigator.share({
        title: 'TUS Vaka & Spot Akademi',
        text,
      });
      return;
    } catch {
      // Fallback to clipboard
    }
  }
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // Ignore
    }
  }
}

export function refreshNativeProPrice(): void {
  const handler = getNativeHandler();
  if (handler) {
    handler.postMessage({
      action: 'refreshPrice',
      productId: PRO_PRODUCT_ID,
    });
  }
}

export async function purchaseLifetimePro(
  selectedProductId: string = PRO_PRODUCT_ID
): Promise<{
  success: boolean;
  cancelled?: boolean;
  message: string;
}> {
  const handler = getNativeHandler();
  const storeName = getNativePlatform() === 'android' ? 'Google Play' : 'Apple StoreKit';

  if (handler) {
    return new Promise((resolve) => {
      let settled = false;
      const timeoutId = window.setTimeout(async () => {
        if (settled) return;
        settled = true;
        window.removeEventListener('tus:proStatus', onProEvent as EventListener);
        resolve({
          success: false,
          cancelled: true,
          message: `${storeName} yanıt süresi aşıldı. Lütfen tekrar deneyin.`,
        });
      }, 120000);

      const onProEvent = async (e: Event) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        window.removeEventListener('tus:proStatus', onProEvent as EventListener);
        const detail = (e as CustomEvent).detail || {};
        if (detail.isPro) {
          await savePersistedProStatus(true);
          await triggerHaptic('success');
          resolve({
            success: true,
            message:
              detail.message ||
              'TUS Vaka & Spot Akademi PRO erişiminiz başarıyla aktif edildi!',
          });
        } else {
          resolve({
            success: false,
            cancelled: Boolean(detail.cancelled),
            message: detail.message || 'Satın alma işlemi tamamlanmadı.',
          });
        }
      };

      window.addEventListener('tus:proStatus', onProEvent as EventListener);
      handler.postMessage({
        action: 'purchasePro',
        productId: selectedProductId,
      });
    });
  }

  // Web / Desktop Preview Simulation
  await new Promise((r) => setTimeout(r, 650));
  await savePersistedProStatus(true);
  await triggerHaptic('success');
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('tus:proStatus', {
        detail: {
          isPro: true,
          productId: selectedProductId,
          message: 'TUS Akademi PRO tam erişim başarıyla açıldı!',
        },
      })
    );
  }
  return {
    success: true,
    message: 'TUS Vaka & Spot Akademi PRO erişiminiz başarıyla aktif edildi!',
  };
}

export async function restoreLifetimePro(): Promise<{
  success: boolean;
  message: string;
}> {
  const handler = getNativeHandler();
  const accountName = getNativePlatform() === 'android' ? 'Google Play' : 'Apple';

  if (handler) {
    return new Promise((resolve) => {
      let settled = false;
      const timeoutId = window.setTimeout(async () => {
        if (settled) return;
        settled = true;
        window.removeEventListener('tus:proStatus', onRestoreEvent as EventListener);
        const alreadyPro = await loadPersistedProStatus();
        resolve({
          success: alreadyPro,
          message: alreadyPro
            ? 'Önceki satın alımınız başarıyla geri yüklendi!'
            : `Bu ${accountName} hesabında daha önce yapılmış bir satın alım bulunamadı.`,
        });
      }, 30000);

      const onRestoreEvent = async (e: Event) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeoutId);
        window.removeEventListener('tus:proStatus', onRestoreEvent as EventListener);
        const detail = (e as CustomEvent).detail || {};
        if (detail.isPro) {
          await savePersistedProStatus(true);
          await triggerHaptic('success');
          resolve({
            success: true,
            message: detail.message || 'Ömür Boyu Pro erişiminiz başarıyla geri yüklendi!',
          });
        } else {
          resolve({
            success: false,
            message:
              detail.message ||
              `Bu ${accountName} hesabı ile ilişkili aktif bir satın alım bulunamadı.`,
          });
        }
      };

      window.addEventListener('tus:proStatus', onRestoreEvent as EventListener);
      handler.postMessage({
        action: 'restorePurchases',
        productId: PRO_PRODUCT_ID,
      });
    });
  }

  // Web fallback check
  const persisted = await loadPersistedProStatus();
  if (persisted) {
    return {
      success: true,
      message: 'Ömür Boyu Pro erişiminiz başarıyla doğrulandı ve geri yüklendi.',
    };
  }
  return {
    success: false,
    message: 'Daha önce kaydedilmiş bir satın alım bulunamadı.',
  };
}

export function speakMedicalText(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'tr-TR';
    utterance.rate = 1.03;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors
  }
}

export function stopSpeaking(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}

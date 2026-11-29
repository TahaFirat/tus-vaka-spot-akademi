package com.tus.akademi;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.util.Log;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.Window;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;

import com.getcapacitor.BridgeActivity;

import org.json.JSONObject;

import java.util.Calendar;

public class MainActivity extends BridgeActivity {
    private static final String TAG = "TusMainActivity";
    private static final int REQ_NOTIF_PERMISSION = 8842;

    private TusBillingManager billingManager;
    private float safeTopDp = 0f;
    private float safeBottomDp = 0f;
    private boolean currentIsLight = true;

    @SuppressLint("SetJavaScriptEnabled")
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        WindowCompat.setDecorFitsSystemWindows(window, false);
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);

        billingManager = new TusBillingManager(this);

        if (getBridge() != null && getBridge().getWebView() != null) {
            WebView webView = getBridge().getWebView();
            webView.setVerticalScrollBarEnabled(true);
            webView.setHorizontalScrollBarEnabled(false);
            webView.setOverScrollMode(View.OVER_SCROLL_IF_CONTENT_SCROLLS);
            webView.setNestedScrollingEnabled(true);
            webView.addJavascriptInterface(new TusAndroidBridge(), "TusAndroidBridge");
        }

        View rootContent = findViewById(android.R.id.content);
        if (rootContent != null) {
            setupInsetsListener(rootContent);
        }

        applySystemBarAppearance(true);
    }

    @Override
    public void onResume() {
        super.onResume();
        if (billingManager != null) {
            billingManager.refreshEntitlements(false);
        }
        injectSafeAreaInsetsToWeb();
    }

    @Override
    public void onDestroy() {
        if (billingManager != null) {
            billingManager.destroy();
        }
        super.onDestroy();
    }

    private void setupInsetsListener(View target) {
        ViewCompat.setOnApplyWindowInsetsListener(target, (v, windowInsets) -> {
            Insets bars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout()
            );
            // Reserve exact native status bar & navigation bar height so WebView NEVER overlaps system bars
            v.setPadding(bars.left, bars.top, bars.right, bars.bottom);
            safeTopDp = 0f;
            safeBottomDp = 0f;
            injectSafeAreaInsetsToWeb();
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(target);
    }

    private void injectSafeAreaInsetsToWeb() {
        final String js = String.format(
            java.util.Locale.US,
            "document.documentElement.style.setProperty('--safe-top','%.2fpx');document.documentElement.style.setProperty('--safe-bottom','%.2fpx');",
            safeTopDp,
            safeBottomDp
        );
        runOnUiThread(() -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().evaluateJavascript(js, null);
            }
        });
    }

    private void applySystemBarAppearance(boolean isLight) {
        currentIsLight = isLight;
        runOnUiThread(() -> {
            Window window = getWindow();
            View decor = window.getDecorView();
            decor.setBackgroundColor(Color.parseColor(isLight ? "#F6F8FC" : "#0A0E17"));
            WindowInsetsControllerCompat ctrl = WindowCompat.getInsetsController(window, decor);
            if (ctrl != null) {
                ctrl.setAppearanceLightStatusBars(isLight);
                ctrl.setAppearanceLightNavigationBars(isLight);
            }
        });
    }

    public void dispatchWebEvent(String eventName, JSONObject detail) {
        final String json = detail != null ? detail.toString() : "{}";
        final String js = "window.dispatchEvent(new CustomEvent(" + JSONObject.quote(eventName) + ",{detail:" + json + "}));";
        runOnUiThread(() -> {
            if (getBridge() != null && getBridge().getWebView() != null) {
                getBridge().getWebView().evaluateJavascript(js, null);
            }
        });
    }

    public void triggerNativeHaptic(String style) {
        runOnUiThread(() -> {
            try {
                if (getBridge() != null && getBridge().getWebView() != null) {
                    int flag = "heavy".equals(style) || "success".equals(style)
                        ? HapticFeedbackConstants.LONG_PRESS
                        : HapticFeedbackConstants.KEYBOARD_TAP;
                    getBridge().getWebView().performHapticFeedback(flag);
                }
                Vibrator vibrator;
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    VibratorManager vm = (VibratorManager) getSystemService(Context.VIBRATOR_MANAGER_SERVICE);
                    vibrator = vm != null ? vm.getDefaultVibrator() : null;
                } else {
                    vibrator = (Vibrator) getSystemService(Context.VIBRATOR_SERVICE);
                }
                if (vibrator != null && vibrator.hasVibrator() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    long ms = "heavy".equals(style) ? 18L : ("success".equals(style) ? 14L : 8L);
                    vibrator.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE));
                }
            } catch (Exception ignored) {
            }
        });
    }

    private void handleShareText(String text) {
        if (text == null || text.trim().isEmpty()) return;
        runOnUiThread(() -> {
            Intent sendIntent = new Intent(Intent.ACTION_SEND);
            sendIntent.setType("text/plain");
            sendIntent.putExtra(Intent.EXTRA_SUBJECT, "TUS Vaka & Spot Akademi");
            sendIntent.putExtra(Intent.EXTRA_TEXT, text);
            startActivity(Intent.createChooser(sendIntent, "Klinik Özeti Paylaş"));
        });
    }

    private void handleScheduleReminder(int hour, int minute, int daysLeft, int dailyTarget) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            if (ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
                ActivityCompat.requestPermissions(this, new String[]{Manifest.permission.POST_NOTIFICATIONS}, REQ_NOTIF_PERMISSION);
            }
        }

        AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            Intent intent = new Intent(this, TusReminderReceiver.class);
            intent.putExtra("daysLeft", daysLeft);
            intent.putExtra("dailyTarget", dailyTarget);
            PendingIntent pi = PendingIntent.getBroadcast(
                this,
                4109,
                intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
            );

            Calendar cal = Calendar.getInstance();
            cal.set(Calendar.HOUR_OF_DAY, Math.max(0, Math.min(23, hour)));
            cal.set(Calendar.MINUTE, Math.max(0, Math.min(59, minute)));
            cal.set(Calendar.SECOND, 0);
            if (cal.getTimeInMillis() <= System.currentTimeMillis()) {
                cal.add(Calendar.DAY_OF_YEAR, 1);
            }

            am.setInexactRepeating(
                AlarmManager.RTC_WAKEUP,
                cal.getTimeInMillis(),
                AlarmManager.INTERVAL_DAY,
                pi
            );
        }

        try {
            JSONObject detail = new JSONObject();
            detail.put("enabled", true);
            detail.put("hour", hour);
            detail.put("minute", minute);
            detail.put("message", String.format(
                java.util.Locale.US,
                "Her gün %02d:%02d için TUS çalışma hatırlatıcısı kuruldu.",
                hour,
                minute
            ));
            dispatchWebEvent("tus:reminderStatus", detail);
        } catch (Exception ignored) {
        }
    }

    private void handleCancelReminder() {
        AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
        if (am != null) {
            Intent intent = new Intent(this, TusReminderReceiver.class);
            PendingIntent pi = PendingIntent.getBroadcast(
                this,
                4109,
                intent,
                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE
            );
            if (pi != null) {
                am.cancel(pi);
                pi.cancel();
            }
        }
        try {
            JSONObject detail = new JSONObject();
            detail.put("enabled", false);
            detail.put("message", "Günlük TUS çalışma hatırlatıcısı kapatıldı.");
            dispatchWebEvent("tus:reminderStatus", detail);
        } catch (Exception ignored) {
        }
    }

    public class TusAndroidBridge {
        @JavascriptInterface
        public void postMessage(String jsonPayload) {
            if (jsonPayload == null) return;
            try {
                JSONObject obj = new JSONObject(jsonPayload);
                String action = obj.optString("action", "");

                switch (action) {
                    case "appReady":
                        injectSafeAreaInsetsToWeb();
                        applySystemBarAppearance(currentIsLight);
                        billingManager.refreshEntitlements(false);
                        break;

                    case "haptic":
                        triggerNativeHaptic(obj.optString("style", "light"));
                        break;

                    case "setTheme":
                        String theme = obj.optString("theme", "dark");
                        applySystemBarAppearance("light".equalsIgnoreCase(theme));
                        break;

                    case "checkEntitlement":
                        billingManager.refreshEntitlements(false);
                        break;

                    case "refreshPrice":
                        billingManager.queryAllProducts(null);
                        break;

                    case "purchasePro":
                        billingManager.launchPurchase(obj.optString("productId", TusBillingManager.LIFETIME_PRODUCT_ID));
                        break;

                    case "restorePurchases":
                        billingManager.refreshEntitlements(true);
                        break;

                    case "shareClinicalText":
                        handleShareText(obj.optString("text", ""));
                        break;

                    case "scheduleReminder":
                        handleScheduleReminder(
                            obj.optInt("hour", 20),
                            obj.optInt("minute", 0),
                            obj.optInt("daysLeft", 120),
                            obj.optInt("dailyTarget", 40)
                        );
                        break;

                    case "cancelReminder":
                        handleCancelReminder();
                        break;

                    case "syncWidgetData":
                        SharedPreferences prefs = getSharedPreferences("tus_widget_snapshot", Context.MODE_PRIVATE);
                        prefs.edit().putString("latest_json", obj.toString()).apply();
                        break;

                    case "startStudyLiveActivity":
                    case "stopStudyLiveActivity":
                        // Handled cleanly as no-op on Android
                        break;

                    default:
                        Log.d(TAG, "Unhandled bridge action: " + action);
                        break;
                }
            } catch (Exception e) {
                Log.e(TAG, "TusAndroidBridge.postMessage parse error", e);
            }
        }
    }
}

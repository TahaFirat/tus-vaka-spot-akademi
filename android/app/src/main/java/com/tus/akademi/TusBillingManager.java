package com.tus.akademi;

import android.app.Activity;
import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;

import androidx.annotation.NonNull;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.PurchasesUpdatedListener;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Native Google Play Billing Library v7.1.1 manager for TUS Vaka & Spot Akademi.
 * Mirrors the exact 3 StoreKit products:
 *  - com.tus.akademi.lifetime.pro   (INAPP)
 *  - com.tus.akademi.pro.monthly    (SUBS)
 *  - com.tus.akademi.pro.sixmonths  (SUBS)
 */
public class TusBillingManager implements PurchasesUpdatedListener {
    private static final String TAG = "TusBillingManager";
    public static final String LIFETIME_PRODUCT_ID = "com.tus.akademi.lifetime.pro";
    public static final String MONTHLY_PRODUCT_ID = "com.tus.akademi.pro.monthly";
    public static final String SIXMONTH_PRODUCT_ID = "com.tus.akademi.pro.sixmonths";

    private static final String PREFS_NAME = "tus_akademi_prefs";
    private static final String PREF_PRO_UNLOCKED = "tus_akademi_pro_unlocked_v1";
    private static final String PREF_PRO_TIER = "tus_akademi_pro_tier_v1";
    private volatile String lastRequestedProductId = null;

    private final MainActivity activity;
    private final BillingClient billingClient;
    private final Map<String, ProductDetails> cachedDetails = new ConcurrentHashMap<>();
    private volatile boolean isConnected = false;
    private volatile boolean isConnecting = false;
    private final List<Runnable> pendingConnectActions = Collections.synchronizedList(new ArrayList<>());

    public TusBillingManager(@NonNull MainActivity activity) {
        this.activity = activity;
        this.billingClient = BillingClient.newBuilder(activity.getApplicationContext())
            .setListener(this)
            .enablePendingPurchases(
                PendingPurchasesParams.newBuilder()
                    .enableOneTimeProducts()
                    .build()
            )
            .build();
    }

    public boolean isProUnlockedPersisted() {
        SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        return prefs.getBoolean(PREF_PRO_UNLOCKED, false);
    }

    public void setProUnlockedPersisted(boolean unlocked) {
        SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putBoolean(PREF_PRO_UNLOCKED, unlocked).apply();
    }

    public String getProTierPersisted() {
        SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        String tier = prefs.getString(PREF_PRO_TIER, null);
        if ("lifetime".equals(tier) || "subscriber".equals(tier) || "free".equals(tier)) {
            return tier;
        }
        return isProUnlockedPersisted() ? "subscriber" : "free";
    }

    public void setProTierPersisted(String tier) {
        String safe = ("lifetime".equals(tier) || "subscriber".equals(tier)) ? tier : "free";
        SharedPreferences prefs = activity.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
            .putString(PREF_PRO_TIER, safe)
            .putBoolean(PREF_PRO_UNLOCKED, !"free".equals(safe))
            .apply();
    }

    private String resolveTierFromProductId(String pid) {
        if (LIFETIME_PRODUCT_ID.equals(pid)) return "lifetime";
        if (SIXMONTH_PRODUCT_ID.equals(pid) || MONTHLY_PRODUCT_ID.equals(pid)) return "subscriber";
        return "free";
    }

    private String mergeTier(String existing, String incoming) {
        if ("lifetime".equals(existing) || "lifetime".equals(incoming)) return "lifetime";
        if ("subscriber".equals(existing) || "subscriber".equals(incoming)) return "subscriber";
        return "free";
    }

    private String extractBestProductId(Purchase purchase) {
        String best = null;
        for (String pid : purchase.getProducts()) {
            if (LIFETIME_PRODUCT_ID.equals(pid)) return LIFETIME_PRODUCT_ID;
            if (SIXMONTH_PRODUCT_ID.equals(pid) || MONTHLY_PRODUCT_ID.equals(pid)) {
                best = pid;
            }
        }
        return best;
    }

    private void ensureConnected(Runnable onConnected) {
        if (isConnected && billingClient.isReady()) {
            if (onConnected != null) onConnected.run();
            return;
        }
        if (onConnected != null) {
            pendingConnectActions.add(onConnected);
        }
        if (isConnecting) return;
        isConnecting = true;

        billingClient.startConnection(new BillingClientStateListener() {
            @Override
            public void onBillingSetupFinished(@NonNull BillingResult result) {
                isConnecting = false;
                if (result.getResponseCode() == BillingClient.BillingResponseCode.OK) {
                    isConnected = true;
                    List<Runnable> toRun;
                    synchronized (pendingConnectActions) {
                        toRun = new ArrayList<>(pendingConnectActions);
                        pendingConnectActions.clear();
                    }
                    for (Runnable r : toRun) {
                        r.run();
                    }
                } else {
                    isConnected = false;
                    Log.w(TAG, "Billing setup failed: " + result.getDebugMessage());
                    List<Runnable> toFail;
                    synchronized (pendingConnectActions) {
                        toFail = new ArrayList<>(pendingConnectActions);
                        pendingConnectActions.clear();
                    }
                    for (Runnable r : toFail) {
                        r.run();
                    }
                }
            }

            @Override
            public void onBillingServiceDisconnected() {
                isConnected = false;
                isConnecting = false;
            }
        });
    }

    public void queryAllProducts(Runnable afterQuery) {
        ensureConnected(() -> {
            if (!billingClient.isReady()) {
                if (afterQuery != null) afterQuery.run();
                return;
            }

            List<QueryProductDetailsParams.Product> inappList = Collections.singletonList(
                QueryProductDetailsParams.Product.newBuilder()
                    .setProductId(LIFETIME_PRODUCT_ID)
                    .setProductType(BillingClient.ProductType.INAPP)
                    .build()
            );

            List<QueryProductDetailsParams.Product> subsList = new ArrayList<>();
            subsList.add(QueryProductDetailsParams.Product.newBuilder()
                .setProductId(MONTHLY_PRODUCT_ID)
                .setProductType(BillingClient.ProductType.SUBS)
                .build());
            subsList.add(QueryProductDetailsParams.Product.newBuilder()
                .setProductId(SIXMONTH_PRODUCT_ID)
                .setProductType(BillingClient.ProductType.SUBS)
                .build());

            billingClient.queryProductDetailsAsync(
                QueryProductDetailsParams.newBuilder().setProductList(inappList).build(),
                (resInapp, resultInapp) -> {
                    if (resInapp.getResponseCode() == BillingClient.BillingResponseCode.OK && resultInapp != null) {
                        List<ProductDetails> detailsInapp = resultInapp.getProductDetailsList();
                        if (detailsInapp != null) {
                            for (ProductDetails pd : detailsInapp) {
                                cachedDetails.put(pd.getProductId(), pd);
                            }
                        }
                    }

                    billingClient.queryProductDetailsAsync(
                        QueryProductDetailsParams.newBuilder().setProductList(subsList).build(),
                        (resSubs, resultSubs) -> {
                            if (resSubs.getResponseCode() == BillingClient.BillingResponseCode.OK && resultSubs != null) {
                                List<ProductDetails> detailsSubs = resultSubs.getProductDetailsList();
                                if (detailsSubs != null) {
                                    for (ProductDetails pd : detailsSubs) {
                                        cachedDetails.put(pd.getProductId(), pd);
                                    }
                                }
                            }
                            dispatchPricesToWeb();
                            if (afterQuery != null) afterQuery.run();
                        }
                    );
                }
            );
        });
    }

    private String extractFormattedPrice(ProductDetails pd) {
        if (pd == null) return null;
        if (BillingClient.ProductType.INAPP.equals(pd.getProductType())) {
            ProductDetails.OneTimePurchaseOfferDetails otp = pd.getOneTimePurchaseOfferDetails();
            return otp != null ? otp.getFormattedPrice() : null;
        }
        List<ProductDetails.SubscriptionOfferDetails> offers = pd.getSubscriptionOfferDetails();
        if (offers != null && !offers.isEmpty()) {
            List<ProductDetails.PricingPhase> phases = offers.get(0).getPricingPhases().getPricingPhaseList();
            if (!phases.isEmpty()) {
                return phases.get(0).getFormattedPrice();
            }
        }
        return null;
    }

    private void dispatchPricesToWeb() {
        try {
            if (cachedDetails.isEmpty()) return;
            JSONObject payload = new JSONObject();
            payload.put("productId", LIFETIME_PRODUCT_ID);
            JSONArray avail = new JSONArray();
            for (String key : cachedDetails.keySet()) {
                avail.put(key);
            }
            payload.put("availableProductIds", avail);

            String lifePrice = extractFormattedPrice(cachedDetails.get(LIFETIME_PRODUCT_ID));
            if (lifePrice != null) payload.put("displayPrice", lifePrice);

            String monthlyPrice = extractFormattedPrice(cachedDetails.get(MONTHLY_PRODUCT_ID));
            if (monthlyPrice != null) payload.put("monthlyDisplayPrice", monthlyPrice);

            String sixPrice = extractFormattedPrice(cachedDetails.get(SIXMONTH_PRODUCT_ID));
            if (sixPrice != null) payload.put("sixMonthDisplayPrice", sixPrice);

            activity.dispatchWebEvent("tus:proPrice", payload);
        } catch (Exception e) {
            Log.e(TAG, "dispatchPricesToWeb error", e);
        }
    }

    public void refreshEntitlements(boolean notifyIfNotPro) {
        queryAllProducts(() -> {
            if (!billingClient.isReady()) {
                if (isProUnlockedPersisted()) {
                    String tier = getProTierPersisted();
                    String pid = "lifetime".equals(tier) ? LIFETIME_PRODUCT_ID : null;
                    notifyProStatus(true, false,
                        "lifetime".equals(tier)
                            ? "TUS Akademi Ömür Boyu PRO erişimi doğrulandı."
                            : "TUS Akademi PRO abonelik erişimi doğrulandı.",
                        pid, tier);
                } else if (notifyIfNotPro) {
                    notifyProStatus(false, false, "Google Play hesabında aktif bir satın alım bulunamadı.", null, "free");
                }
                return;
            }

            final boolean[] foundLifetime = { false };
            final boolean[] foundSub = { false };
            final String[] activeSubPid = { null };

            billingClient.queryPurchasesAsync(
                QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
                (resInapp, inappPurchases) -> {
                    if (resInapp.getResponseCode() == BillingClient.BillingResponseCode.OK && inappPurchases != null) {
                        for (Purchase p : inappPurchases) {
                            if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED && hasMatchingProduct(p)) {
                                String pid = extractBestProductId(p);
                                if (LIFETIME_PRODUCT_ID.equals(pid)) {
                                    foundLifetime[0] = true;
                                } else {
                                    foundSub[0] = true;
                                    if (activeSubPid[0] == null) activeSubPid[0] = pid;
                                }
                                acknowledgeIfNeeded(p);
                            }
                        }
                    }

                    billingClient.queryPurchasesAsync(
                        QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.SUBS).build(),
                        (resSubs, subsPurchases) -> {
                            if (resSubs.getResponseCode() == BillingClient.BillingResponseCode.OK && subsPurchases != null) {
                                for (Purchase p : subsPurchases) {
                                    if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED && hasMatchingProduct(p)) {
                                        String pid = extractBestProductId(p);
                                        if (LIFETIME_PRODUCT_ID.equals(pid)) {
                                            foundLifetime[0] = true;
                                        } else {
                                            foundSub[0] = true;
                                            if (activeSubPid[0] == null) activeSubPid[0] = pid;
                                        }
                                        acknowledgeIfNeeded(p);
                                    }
                                }
                            }

                            if (foundLifetime[0] || foundSub[0]) {
                                String resolvedTier = foundLifetime[0] ? "lifetime" : "subscriber";
                                String mergedTier = mergeTier(getProTierPersisted(), resolvedTier);
                                String emitPid = "lifetime".equals(mergedTier) ? LIFETIME_PRODUCT_ID : activeSubPid[0];
                                setProTierPersisted(mergedTier);
                                notifyProStatus(true, false,
                                    "lifetime".equals(mergedTier)
                                        ? "TUS Akademi Ömür Boyu PRO erişimi doğrulandı."
                                        : "TUS Akademi PRO abonelik erişimi doğrulandı.",
                                    emitPid, mergedTier);
                            } else if (isProUnlockedPersisted()) {
                                // Retain persisted entitlement only if Play couldn't verify offline; when online with empty result, honor local restore call cleanly
                                if (notifyIfNotPro) {
                                    notifyProStatus(false, false, "Bu Google Play hesabında aktif bir PRO abonelik veya Ömür Boyu paket bulunamadı.", null, "free");
                                }
                            } else if (notifyIfNotPro) {
                                notifyProStatus(false, false, "Bu Google Play hesabında daha önce yapılmış bir satın alım bulunamadı.", null, "free");
                            }
                        }
                    );
                }
            );
        });
    }

    public void launchPurchase(String requestedProductId) {
        final String targetId = (requestedProductId == null || requestedProductId.isEmpty())
            ? LIFETIME_PRODUCT_ID
            : requestedProductId;

        if (!LIFETIME_PRODUCT_ID.equals(targetId)
            && !MONTHLY_PRODUCT_ID.equals(targetId)
            && !SIXMONTH_PRODUCT_ID.equals(targetId)) {
            notifyProStatus(isProUnlockedPersisted(), false, "Geçersiz paket seçimi. Lütfen tekrar deneyin.");
            return;
        }

        queryAllProducts(() -> {
            if (!billingClient.isReady()) {
                notifyProStatus(
                    isProUnlockedPersisted(),
                    false,
                    "Google Play ödeme sunucusuna şu anda ulaşılamıyor. Lütfen internet bağlantınızı kontrol edip tekrar deneyin."
                );
                return;
            }

            // STRICT EXACT PRODUCT MATCH ONLY (never substitute another product!)
            ProductDetails targetDetails = cachedDetails.get(targetId);
            if (targetDetails == null || !targetId.equals(targetDetails.getProductId())) {
                notifyProStatus(
                    isProUnlockedPersisted(),
                    false,
                    "Seçtiğiniz paket şu anda Google Play üzerinde hazırlanıyor veya bölgenizde aktif değil."
                );
                return;
            }

            BillingFlowParams.ProductDetailsParams.Builder pdParams =
                BillingFlowParams.ProductDetailsParams.newBuilder()
                    .setProductDetails(targetDetails);

            if (BillingClient.ProductType.SUBS.equals(targetDetails.getProductType())) {
                List<ProductDetails.SubscriptionOfferDetails> offers = targetDetails.getSubscriptionOfferDetails();
                if (offers == null || offers.isEmpty()) {
                    notifyProStatus(isProUnlockedPersisted(), false, "Abonelik teklifi bulunamadı.");
                    return;
                }
                pdParams.setOfferToken(offers.get(0).getOfferToken());
            }

            BillingFlowParams flowParams = BillingFlowParams.newBuilder()
                .setProductDetailsParamsList(Collections.singletonList(pdParams.build()))
                .build();

            lastRequestedProductId = targetId;
            activity.runOnUiThread(() -> {
                BillingResult flowRes = billingClient.launchBillingFlow(activity, flowParams);
                int code = flowRes.getResponseCode();
                if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
                    String resolvedTier = resolveTierFromProductId(targetId);
                    String mergedTier = mergeTier(getProTierPersisted(), resolvedTier);
                    setProTierPersisted(mergedTier);
                    notifyProStatus(true, false,
                        "lifetime".equals(mergedTier)
                            ? "Bu paket hesabınızda zaten aktif! Ömür Boyu PRO (tüm sorular ve Klinik Nöbet) açıldı."
                            : "Bu abonelik Google Play hesabınızda zaten aktif! PRO erişiminiz açıldı.",
                        targetId, mergedTier);
                } else if (code != BillingClient.BillingResponseCode.OK) {
                    if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
                        notifyProStatus(isProUnlockedPersisted(), true, "Satın alma işlemi iptal edildi.");
                    } else {
                        notifyProStatus(
                            isProUnlockedPersisted(),
                            false,
                            "Google Play ödeme penceresi açılamadı (" + code + "). Lütfen Google Play oturumunuzu kontrol edin."
                        );
                    }
                }
            });
        });
    }

    @Override
    public void onPurchasesUpdated(@NonNull BillingResult billingResult, List<Purchase> purchases) {
        int code = billingResult.getResponseCode();
        if (code == BillingClient.BillingResponseCode.OK && purchases != null) {
            boolean unlockedAny = false;
            boolean unlockedLifetime = false;
            String unlockedPid = null;
            boolean pendingAny = false;
            for (Purchase purchase : purchases) {
                if (!hasMatchingProduct(purchase)) continue;
                if (purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                    acknowledgeIfNeeded(purchase);
                    String pid = extractBestProductId(purchase);
                    if (LIFETIME_PRODUCT_ID.equals(pid)) {
                        unlockedLifetime = true;
                        unlockedPid = LIFETIME_PRODUCT_ID;
                    } else if (unlockedPid == null) {
                        unlockedPid = pid;
                    }
                    unlockedAny = true;
                } else if (purchase.getPurchaseState() == Purchase.PurchaseState.PENDING) {
                    pendingAny = true;
                }
            }
            if (unlockedAny) {
                String resolvedTier = unlockedLifetime ? "lifetime" : "subscriber";
                String mergedTier = mergeTier(getProTierPersisted(), resolvedTier);
                setProTierPersisted(mergedTier);
                activity.triggerNativeHaptic("success");
                notifyProStatus(true, false,
                    "lifetime".equals(mergedTier)
                        ? "Tebrikler! TUS Akademi Ömür Boyu PRO (tüm sorular ve Klinik Nöbet) erişiminiz açıldı."
                        : "Tebrikler! TUS Akademi PRO aboneliğiniz (tüm sorular ve Klinik Nöbet) erişiminiz açıldı.",
                    unlockedPid, mergedTier);
            } else if (pendingAny) {
                notifyProStatus(isProUnlockedPersisted(), false, "Ödeme onayı bekleniyor. Google Play onayladığında erişiminiz otomatik açılacaktır.");
            }
        } else if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
            notifyProStatus(isProUnlockedPersisted(), true, "Satın alma işlemi iptal edildi.");
        } else if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
            String resolvedTier = resolveTierFromProductId(lastRequestedProductId);
            String mergedTier = mergeTier(getProTierPersisted(), resolvedTier);
            if ("free".equals(mergedTier)) mergedTier = "subscriber";
            setProTierPersisted(mergedTier);
            notifyProStatus(true, false, "Satın alımınız zaten mevcut! PRO erişiminiz aktif edildi.", lastRequestedProductId, mergedTier);
        } else {
            notifyProStatus(
                isProUnlockedPersisted(),
                false,
                "Google Play satın alma tamamlanamadı (" + code + "). Lütfen tekrar deneyin."
            );
        }
    }

    private boolean hasMatchingProduct(Purchase purchase) {
        for (String pid : purchase.getProducts()) {
            if (LIFETIME_PRODUCT_ID.equals(pid)
                || MONTHLY_PRODUCT_ID.equals(pid)
                || SIXMONTH_PRODUCT_ID.equals(pid)) {
                return true;
            }
        }
        return false;
    }

    private void acknowledgeIfNeeded(Purchase purchase) {
        if (purchase.isAcknowledged()) return;
        AcknowledgePurchaseParams params = AcknowledgePurchaseParams.newBuilder()
            .setPurchaseToken(purchase.getPurchaseToken())
            .build();
        billingClient.acknowledgePurchase(params, result -> {
            if (result.getResponseCode() != BillingClient.BillingResponseCode.OK) {
                Log.w(TAG, "acknowledgePurchase failed: " + result.getDebugMessage());
            }
        });
    }

    private void notifyProStatus(boolean isPro, boolean cancelled, String message) {
        notifyProStatus(isPro, cancelled, message, null, getProTierPersisted());
    }

    private void notifyProStatus(boolean isPro, boolean cancelled, String message, String productId, String proTier) {
        try {
            String resolvedTier = ("lifetime".equals(proTier) || "subscriber".equals(proTier) || "free".equals(proTier))
                ? proTier
                : (isPro ? "subscriber" : "free");
            JSONObject payload = new JSONObject();
            payload.put("isPro", isPro);
            payload.put("proTier", resolvedTier);
            payload.put("cancelled", cancelled);
            payload.put("message", message);
            if (productId != null && !productId.isEmpty()) {
                payload.put("productId", productId);
            }
            activity.dispatchWebEvent("tus:proStatus", payload);
        } catch (Exception e) {
            Log.e(TAG, "notifyProStatus error", e);
        }
    }

    public void destroy() {
        if (billingClient.isReady()) {
            billingClient.endConnection();
        }
    }
}

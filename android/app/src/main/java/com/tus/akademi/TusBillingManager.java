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
                    notifyProStatus(true, false, "TUS Akademi PRO erişimi doğrulandı.");
                } else if (notifyIfNotPro) {
                    notifyProStatus(false, false, "Google Play hesabında aktif bir satın alım bulunamadı.");
                }
                return;
            }

            final boolean[] foundActive = { false };

            billingClient.queryPurchasesAsync(
                QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(),
                (resInapp, inappPurchases) -> {
                    if (resInapp.getResponseCode() == BillingClient.BillingResponseCode.OK && inappPurchases != null) {
                        for (Purchase p : inappPurchases) {
                            if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED && hasMatchingProduct(p)) {
                                foundActive[0] = true;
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
                                        foundActive[0] = true;
                                        acknowledgeIfNeeded(p);
                                    }
                                }
                            }

                            if (foundActive[0]) {
                                setProUnlockedPersisted(true);
                                notifyProStatus(true, false, "TUS Akademi PRO erişimi doğrulandı.");
                            } else if (isProUnlockedPersisted()) {
                                // Retain persisted entitlement only if Play couldn't verify offline; when online with empty result, honor local restore call cleanly
                                if (notifyIfNotPro) {
                                    notifyProStatus(false, false, "Bu Google Play hesabında aktif bir PRO abonelik veya Ömür Boyu paket bulunamadı.");
                                }
                            } else if (notifyIfNotPro) {
                                notifyProStatus(false, false, "Bu Google Play hesabında daha önce yapılmış bir satın alım bulunamadı.");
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

            activity.runOnUiThread(() -> {
                BillingResult flowRes = billingClient.launchBillingFlow(activity, flowParams);
                int code = flowRes.getResponseCode();
                if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
                    setProUnlockedPersisted(true);
                    notifyProStatus(true, false, "Bu paket Google Play hesabınızda zaten aktif! Erişiminiz açıldı.");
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
            boolean pendingAny = false;
            for (Purchase purchase : purchases) {
                if (!hasMatchingProduct(purchase)) continue;
                if (purchase.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                    acknowledgeIfNeeded(purchase);
                    unlockedAny = true;
                } else if (purchase.getPurchaseState() == Purchase.PurchaseState.PENDING) {
                    pendingAny = true;
                }
            }
            if (unlockedAny) {
                setProUnlockedPersisted(true);
                activity.triggerNativeHaptic("success");
                notifyProStatus(true, false, "Tebrikler! TUS Vaka & Spot Akademi PRO erişiminiz başarıyla açıldı.");
            } else if (pendingAny) {
                notifyProStatus(isProUnlockedPersisted(), false, "Ödeme onayı bekleniyor. Google Play onayladığında erişiminiz otomatik açılacaktır.");
            }
        } else if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
            notifyProStatus(isProUnlockedPersisted(), true, "Satın alma işlemi iptal edildi.");
        } else if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
            setProUnlockedPersisted(true);
            notifyProStatus(true, false, "Satın alımınız zaten mevcut! PRO erişiminiz aktif edildi.");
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
        try {
            JSONObject payload = new JSONObject();
            payload.put("isPro", isPro);
            payload.put("cancelled", cancelled);
            payload.put("message", message);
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

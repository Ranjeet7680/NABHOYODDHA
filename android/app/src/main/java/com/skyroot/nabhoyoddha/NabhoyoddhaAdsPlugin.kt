package com.skyroot.nabhoyoddha

import android.graphics.Color
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.libraries.ads.mobile.sdk.banner.AdSize
import com.google.android.libraries.ads.mobile.sdk.banner.AdView
import com.google.android.libraries.ads.mobile.sdk.banner.BannerAd
import com.google.android.libraries.ads.mobile.sdk.banner.BannerAdRequest
import com.google.android.libraries.ads.mobile.sdk.common.AdLoadCallback
import com.google.android.libraries.ads.mobile.sdk.common.AdRequest
import com.google.android.libraries.ads.mobile.sdk.common.FullScreenContentError
import com.google.android.libraries.ads.mobile.sdk.common.LoadAdError
import com.google.android.libraries.ads.mobile.sdk.interstitial.InterstitialAd
import com.google.android.libraries.ads.mobile.sdk.interstitial.InterstitialAdEventCallback
import java.lang.ref.WeakReference

@CapacitorPlugin(name = "NabhoyoddhaAds")
class NabhoyoddhaAdsPlugin : Plugin() {

    private var bannerHost: FrameLayout? = null
    private var adView: AdView? = null
    private var currentBannerSize: AdSize? = null
    private var navBottomInsetPx: Int = 0
    private var wantBannerVisible: Boolean = false
    private var isBannerLoaded: Boolean = false
    private var isBannerLoading: Boolean = false

    private var interstitialAd: InterstitialAd? = null
    private var isInterstitialLoading: Boolean = false

    override fun load() {
        super.load()
        instanceRef = WeakReference(this)
        if (sdkInitialized) {
            preloadInterstitialInternal()
        }
    }

    @PluginMethod
    fun showBanner(call: PluginCall) {
        val currentActivity = activity ?: run {
            call.resolve(JSObject().put("visible", false))
            return
        }

        currentActivity.runOnUiThread {
            wantBannerVisible = true
            ensureBannerHost()

            if (isBannerLoaded) {
                applyBannerVisibility(true)
            } else if (!isBannerLoading) {
                loadBannerInternal()
            }

            call.resolve(JSObject().put("visible", isBannerLoaded))
        }
    }

    @PluginMethod
    fun hideBanner(call: PluginCall) {
        val currentActivity = activity ?: run {
            call.resolve()
            return
        }

        currentActivity.runOnUiThread {
            wantBannerVisible = false
            applyBannerVisibility(false)
            call.resolve()
        }
    }

    @PluginMethod
    fun preloadInterstitial(call: PluginCall) {
        val currentActivity = activity ?: run {
            call.resolve()
            return
        }

        currentActivity.runOnUiThread {
            if (sdkInitialized) {
                preloadInterstitialInternal()
            }
            call.resolve(JSObject().put("ready", interstitialAd != null))
        }
    }

    @PluginMethod
    fun showInterstitial(call: PluginCall) {
        val currentActivity = activity ?: run {
            call.resolve(JSObject().put("shown", false))
            return
        }

        currentActivity.runOnUiThread {
            val ad = interstitialAd
            if (ad == null) {
                if (sdkInitialized) {
                    preloadInterstitialInternal()
                }
                call.resolve(JSObject().put("shown", false))
                return@runOnUiThread
            }

            interstitialAd = null
            var callSettled = false
            fun settle(shown: Boolean) {
                if (!callSettled) {
                    callSettled = true
                    call.resolve(JSObject().put("shown", shown))
                }
            }

            ad.adEventCallback = object : InterstitialAdEventCallback {
                override fun onAdDismissedFullScreenContent() {
                    preloadInterstitialInternal()
                    settle(true)
                }

                override fun onAdFailedToShowFullScreenContent(error: FullScreenContentError) {
                    preloadInterstitialInternal()
                    settle(false)
                }
            }

            ad.show(currentActivity)
        }
    }

    override fun handleOnDestroy() {
        activity?.runOnUiThread {
            adView?.destroy()
            adView = null
            bannerHost?.let { host ->
                (host.parent as? ViewGroup)?.removeView(host)
            }
            bannerHost = null
            interstitialAd = null
        }
        instanceRef = null
        super.handleOnDestroy()
    }

    private fun ensureBannerHost() {
        val currentActivity = activity ?: return
        if (bannerHost != null) return

        val rootContent = currentActivity.findViewById<ViewGroup>(android.R.id.content) ?: return
        val host = FrameLayout(currentActivity).apply {
            setBackgroundColor(Color.parseColor("#040810"))
            visibility = View.GONE
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
            )
        }

        ViewCompat.setOnApplyWindowInsetsListener(host) { view, insets ->
            val bottom = insets.getInsets(
                WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout()
            ).bottom
            navBottomInsetPx = bottom
            view.setPadding(0, 0, 0, bottom)
            if (wantBannerVisible && isBannerLoaded) {
                updateWebViewBottomMargin(true)
            }
            insets
        }

        val bannerView = AdView(currentActivity).apply {
            layoutParams = FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT,
                Gravity.CENTER_HORIZONTAL
            )
        }

        host.addView(bannerView)
        rootContent.addView(host)
        ViewCompat.requestApplyInsets(host)

        bannerHost = host
        adView = bannerView
    }

    private fun loadBannerInternal() {
        val currentActivity = activity ?: return
        if (!sdkInitialized || isBannerLoading) return

        val bannerView = adView ?: return
        val metrics = currentActivity.resources.displayMetrics
        val widthPx = currentActivity.window?.decorView?.width?.takeIf { it > 0 } ?: metrics.widthPixels
        val adWidthDp = (widthPx / metrics.density).toInt().coerceAtLeast(320)
        val adSize = AdSize.getCurrentOrientationAnchoredAdaptiveBannerAdSize(currentActivity, adWidthDp)
        currentBannerSize = adSize

        isBannerLoading = true
        val request = BannerAdRequest.Builder(BuildConfig.BANNER_AD_UNIT_ID, adSize).build()
        bannerView.loadAd(
            request,
            object : AdLoadCallback<BannerAd> {
                override fun onAdLoaded(ad: BannerAd) {
                    isBannerLoading = false
                    isBannerLoaded = true
                    currentActivity.runOnUiThread {
                        applyBannerVisibility(wantBannerVisible)
                    }
                }

                override fun onAdFailedToLoad(adError: LoadAdError) {
                    isBannerLoading = false
                    isBannerLoaded = false
                    currentActivity.runOnUiThread {
                        applyBannerVisibility(false)
                    }
                }
            }
        )
    }

    private fun applyBannerVisibility(visible: Boolean) {
        val show = visible && isBannerLoaded
        bannerHost?.visibility = if (show) View.VISIBLE else View.GONE
        updateWebViewBottomMargin(show)
    }

    private fun updateWebViewBottomMargin(reserveSpace: Boolean) {
        val currentActivity = activity ?: return
        val webView = bridge?.webView ?: return
        val lp = webView.layoutParams as? ViewGroup.MarginLayoutParams ?: return
        val desiredBottom = if (reserveSpace) {
            val bannerHeightPx = currentBannerSize?.getHeightInPixels(currentActivity) ?: 0
            bannerHeightPx + navBottomInsetPx
        } else {
            0
        }
        if (lp.bottomMargin != desiredBottom) {
            lp.bottomMargin = desiredBottom
            webView.layoutParams = lp
        }
    }

    private fun preloadInterstitialInternal() {
        val currentActivity = activity ?: return
        if (!sdkInitialized || interstitialAd != null || isInterstitialLoading) return

        isInterstitialLoading = true
        val request = AdRequest.Builder(BuildConfig.INTERSTITIAL_AD_UNIT_ID).build()
        InterstitialAd.load(
            request,
            object : AdLoadCallback<InterstitialAd> {
                override fun onAdLoaded(ad: InterstitialAd) {
                    isInterstitialLoading = false
                    interstitialAd = ad
                }

                override fun onAdFailedToLoad(adError: LoadAdError) {
                    isInterstitialLoading = false
                    interstitialAd = null
                }
            }
        )
    }

    companion object {
        @Volatile
        private var sdkInitialized: Boolean = false

        @Volatile
        private var instanceRef: WeakReference<NabhoyoddhaAdsPlugin>? = null

        fun notifySdkInitialized() {
            sdkInitialized = true
            val plugin = instanceRef?.get() ?: return
            plugin.activity?.runOnUiThread {
                plugin.preloadInterstitialInternal()
                if (plugin.wantBannerVisible && !plugin.isBannerLoaded && !plugin.isBannerLoading) {
                    plugin.loadBannerInternal()
                }
            }
        }
    }
}

package com.skyroot.nabhoyoddha

import android.os.Bundle
import androidx.activity.enableEdgeToEdge
import com.getcapacitor.BridgeActivity
import com.google.android.libraries.ads.mobile.sdk.MobileAds
import com.google.android.libraries.ads.mobile.sdk.initialization.InitializationConfig
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

class MainActivity : BridgeActivity() {

    private val adsInitScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)

    override fun onCreate(savedInstanceState: Bundle?) {
        registerPlugin(NabhoyoddhaAdsPlugin::class.java)
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        val appId = getString(R.string.admob_app_id)
        adsInitScope.launch {
            // Initialize GMA Next-Gen SDK on a background thread.
            MobileAds.initialize(
                this@MainActivity,
                InitializationConfig.Builder(appId).build()
            ) {
                NabhoyoddhaAdsPlugin.notifySdkInitialized()
            }
        }
    }

    override fun onDestroy() {
        adsInitScope.cancel()
        super.onDestroy()
    }
}

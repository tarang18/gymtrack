package com.tribe.gymtrack

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.res.Configuration
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.view.View
import android.view.ViewGroup
import android.widget.FrameLayout
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceError
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.browser.customtabs.CustomTabColorSchemeParams
import androidx.browser.customtabs.CustomTabsIntent
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.lifecycle.lifecycleScope
import androidx.webkit.WebViewAssetLoader
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {

    private lateinit var rootContainer: FrameLayout
    private lateinit var webView: WebView
    private lateinit var stepBridge: PhoneStepBridge
    private lateinit var spotifyBridge: SpotifyMediaBridge
    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null
    private val liveAppUrl = "https://tarang18.github.io/gymtrack/"
    private val offlineFallbackUrl = "https://appassets.androidplatform.net/assets/www/index.html"
    private var loadedFallback = false
    private var hasPromptedHealthPermission = false
    private var pendingHealthUserTap = false
    private var pendingGoogleTicket: String? = null
    private var pendingGoogleError: String? = null
    private var pendingSpotifyStatus: String? = null
    private var pendingSpotifyError: String? = null

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.GetMultipleContents()
    ) { uris ->
        fileUploadCallback?.onReceiveValue(if (uris.isNotEmpty()) uris.toTypedArray() else null)
        fileUploadCallback = null
    }

    private val activityPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val wasUserTap = pendingHealthUserTap
        pendingHealthUserTap = false
        if (granted) {
            stepBridge.startHardwareSensorIfPermitted()
        }
        requestHealthConnectIfAvailable(fromUserTap = wasUserTap)
        stepBridge.refreshStepsAsync()
    }

    private val healthPermissionLauncher = registerForActivityResult(
        PermissionController.createRequestPermissionResultContract()
    ) { grantedPerms ->
        val wasUserTap = pendingHealthUserTap
        pendingHealthUserTap = false
        if (wasUserTap && grantedPerms.isEmpty()) {
            openHealthConnectSettingsOrStore()
        }
        stepBridge.refreshStepsAsync()
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, false)

        webView = WebView(this).apply {
            overScrollMode = View.OVER_SCROLL_NEVER
            isVerticalScrollBarEnabled = false
            isHorizontalScrollBarEnabled = false
            isScrollbarFadingEnabled = true
            isNestedScrollingEnabled = true
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.cacheMode = WebSettings.LOAD_DEFAULT
            settings.textZoom = 100
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
        }
        try {
            val prefs = getSharedPreferences("gymtrack_native_steps", MODE_PRIVATE)
            val curVer = androidx.core.content.pm.PackageInfoCompat.getLongVersionCode(
                packageManager.getPackageInfo(packageName, 0)
            )
            if (prefs.getLong("last_webview_ver", -1L) != curVer) {
                webView.clearCache(true)
                prefs.edit().putLong("last_webview_ver", curVer).apply()
            }
        } catch (_: Exception) {
            // Ignore cache cleanup error
        }
        rootContainer = FrameLayout(this).apply {
            addView(
                webView,
                FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT
                )
            )
        }
        ViewCompat.setOnApplyWindowInsetsListener(rootContainer) { view, windowInsets ->
            val bars = windowInsets.getInsets(
                WindowInsetsCompat.Type.systemBars() or
                    WindowInsetsCompat.Type.displayCutout() or
                    WindowInsetsCompat.Type.ime()
            )
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            WindowInsetsCompat.CONSUMED
        }
        applyThemeBars(isPhoneDarkMode())
        setContentView(rootContainer)
        ViewCompat.requestApplyInsets(rootContainer)

        stepBridge = PhoneStepBridge(this, webView, lifecycleScope)
        spotifyBridge = SpotifyMediaBridge(this, webView, lifecycleScope)
        webView.addJavascriptInterface(stepBridge, "TribeAndroidBridge")
        webView.addJavascriptInterface(spotifyBridge, "TribeSpotifyBridge")

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return if (request.url.host == "appassets.androidplatform.net") {
                    assetLoader.shouldInterceptRequest(request.url)
                } else {
                    null
                }
            }

            override fun shouldOverrideUrlLoading(
                view: WebView,
                request: WebResourceRequest
            ): Boolean {
                val uri = request.url
                val host = uri.host ?: ""
                val inAppHosts = setOf(
                    "tarang18.github.io",
                    "gymtrack-tribe.vercel.app",
                    "gymtrack.tribe-gymtrack.workers.dev",
                    "vite-react-shadcn-ts.tribe-gymtrack.workers.dev",
                    "appassets.androidplatform.net"
                )
                if (inAppHosts.contains(host)) {
                    return false
                }
                return try {
                    if (uri.scheme == "http" || uri.scheme == "https") {
                        val chromeBarHex = if (isPhoneDarkMode()) "#0e1015" else "#faf5ee"
                        val colorParams = CustomTabColorSchemeParams.Builder()
                            .setToolbarColor(Color.parseColor(chromeBarHex))
                            .build()
                        CustomTabsIntent.Builder()
                            .setDefaultColorSchemeParams(colorParams)
                            .setShowTitle(true)
                            .build()
                            .launchUrl(this@MainActivity, uri)
                    } else {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                    }
                    true
                } catch (_: Exception) {
                    try {
                        startActivity(Intent(Intent.ACTION_VIEW, uri))
                        true
                    } catch (_: Exception) {
                        false
                    }
                }
            }

            override fun onReceivedError(
                view: WebView,
                request: WebResourceRequest,
                error: WebResourceError
            ) {
                super.onReceivedError(view, request, error)
                if (request.isForMainFrame && !loadedFallback && request.url.toString() != offlineFallbackUrl) {
                    loadedFallback = true
                    view.loadUrl(offlineFallbackUrl)
                }
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                injectSystemThemeToWebView(isPhoneDarkMode())
                stepBridge.refreshStepsAsync()
                spotifyBridge.startSessionMonitorIfPermitted()
                spotifyBridge.refreshPlaybackAsync()
                dispatchPendingOAuthToWebView()
            }
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView?,
                filePathCallback: ValueCallback<Array<Uri>>?,
                fileChooserParams: FileChooserParams?
            ): Boolean {
                fileUploadCallback?.onReceiveValue(null)
                fileUploadCallback = filePathCallback
                val rawAccept = fileChooserParams?.acceptTypes?.joinToString(",") ?: ""
                val mime = if (rawAccept.contains("image")) "image/*" else "*/*"
                fileChooserLauncher.launch(mime)
                return true
            }
        }

        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                webView.evaluateJavascript(
                    "(function(){try{return !!(window.__tribeHandleAndroidBack && window.__tribeHandleAndroidBack());}catch(e){return false;}})()"
                ) { handled ->
                    if (handled == "true") return@evaluateJavascript
                    if (webView.canGoBack()) {
                        webView.goBack()
                    } else {
                        finish()
                    }
                }
            }
        })

        handleOAuthIntent(intent)
        webView.loadUrl(liveAppUrl)
        requestAllStepPermissions()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleOAuthIntent(intent)
        dispatchPendingOAuthToWebView()
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        val systemDark = (newConfig.uiMode and Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES
        injectSystemThemeToWebView(systemDark)
    }

    fun isPhoneDarkMode(): Boolean {
        val nightMask = resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK
        return nightMask == Configuration.UI_MODE_NIGHT_YES
    }

    private fun injectSystemThemeToWebView(isSystemDark: Boolean) {
        if (!::webView.isInitialized) return
        val js = """
            (function(){
              try {
                window.__tribeNativeSystemDark = $isSystemDark;
                window.dispatchEvent(new CustomEvent('tribe-system-theme', { detail: { isDark: $isSystemDark } }));
              } catch(e) {}
            })();
        """.trimIndent()
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }

    fun applyOnlineWebUpdate(targetUrl: String?) {
        if (!::webView.isInitialized) return
        val candidate = (targetUrl ?: "").trim()
        val allowedPrefixes = listOf(
            "https://tarang18.github.io/gymtrack/",
            "https://gymtrack-tribe.vercel.app/",
            "https://gymtrack.tribe-gymtrack.workers.dev/",
            "https://vite-react-shadcn-ts.tribe-gymtrack.workers.dev/"
        )
        val safeUrl = if (allowedPrefixes.any { candidate.startsWith(it) }) candidate else liveAppUrl
        runOnUiThread {
            try {
                loadedFallback = false
                webView.clearCache(true)
                webView.loadUrl(safeUrl)
            } catch (_: Exception) {
                webView.reload()
            }
        }
    }

    private fun handleOAuthIntent(intent: Intent?) {
        val data = intent?.data ?: return
        if (data.scheme == "tribe" && data.host == "auth") {
            data.getQueryParameter("googleTicket")?.let { pendingGoogleTicket = it }
            data.getQueryParameter("googleError")?.let { pendingGoogleError = it }
            data.getQueryParameter("spotify")?.let { pendingSpotifyStatus = it }
            data.getQueryParameter("spotifyError")?.let { pendingSpotifyError = it }
        }
    }

    private fun dispatchPendingOAuthToWebView() {
        val ticket = pendingGoogleTicket
        val err = pendingGoogleError
        if (ticket != null || err != null) {
            pendingGoogleTicket = null
            pendingGoogleError = null
            val jsonDetail = org.json.JSONObject().apply {
                if (ticket != null) put("ticket", ticket)
                if (err != null) put("error", err)
            }.toString()
            val js = """
                (function(){
                  var d = $jsonDetail;
                  window.__tribePendingOAuth = Object.assign(window.__tribePendingOAuth || {}, {
                    googleTicket: d.ticket || null,
                    googleError: d.error || null
                  });
                  window.dispatchEvent(new CustomEvent('tribe-oauth-ticket', { detail: d }));
                })();
            """.trimIndent()
            webView.post {
                webView.evaluateJavascript(js, null)
            }
        }

        val spStatus = pendingSpotifyStatus
        val spErr = pendingSpotifyError
        if (spStatus != null || spErr != null) {
            pendingSpotifyStatus = null
            pendingSpotifyError = null
            val spDetail = org.json.JSONObject().apply {
                if (spStatus != null) put("status", spStatus)
                if (spErr != null) put("error", spErr)
            }.toString()
            val js = """
                (function(){
                  var d = $spDetail;
                  window.__tribePendingOAuth = Object.assign(window.__tribePendingOAuth || {}, {
                    spotifyStatus: d.status || null,
                    spotifyError: d.error || null
                  });
                  window.dispatchEvent(new CustomEvent('tribe-spotify-callback', { detail: d }));
                })();
            """.trimIndent()
            webView.post {
                webView.evaluateJavascript(js, null)
            }
        }
    }

    fun applyThemeBars(isDark: Boolean) {
        val bg = Color.parseColor(if (isDark) "#0e1015" else "#faf5ee")
        window.statusBarColor = bg
        window.navigationBarColor = bg
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = !isDark
            isAppearanceLightNavigationBars = !isDark
        }
        if (::rootContainer.isInitialized) {
            rootContainer.setBackgroundColor(bg)
        }
        if (::webView.isInitialized) {
            webView.setBackgroundColor(bg)
        }
    }

    fun requestAllStepPermissions(fromUserTap: Boolean = false) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && !stepBridge.hasActivityPermission()) {
            pendingHealthUserTap = fromUserTap
            activityPermissionLauncher.launch(Manifest.permission.ACTIVITY_RECOGNITION)
            return
        }
        stepBridge.startHardwareSensorIfPermitted()
        requestHealthConnectIfAvailable(fromUserTap = fromUserTap)
    }

    private fun requestHealthConnectIfAvailable(fromUserTap: Boolean = false) {
        val status = HealthConnectClient.getSdkStatus(this)
        if (status == HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
            if (fromUserTap) openHealthConnectSettingsOrStore()
            stepBridge.refreshStepsAsync()
            return
        }
        if (status != HealthConnectClient.SDK_AVAILABLE) {
            if (fromUserTap) openHealthConnectSettingsOrStore()
            stepBridge.refreshStepsAsync()
            return
        }
        lifecycleScope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(this@MainActivity)
                val granted = client.permissionController.getGrantedPermissions()
                if (!granted.containsAll(PhoneStepBridge.HEALTH_PERMISSIONS)) {
                    if (fromUserTap && hasPromptedHealthPermission) {
                        openHealthConnectSettingsOrStore()
                    } else {
                        hasPromptedHealthPermission = true
                        pendingHealthUserTap = fromUserTap
                        healthPermissionLauncher.launch(PhoneStepBridge.HEALTH_PERMISSIONS)
                    }
                } else {
                    stepBridge.refreshStepsAsync()
                }
            } catch (_: Exception) {
                if (fromUserTap) openHealthConnectSettingsOrStore()
                stepBridge.refreshStepsAsync()
            }
        }
    }

    fun openHealthConnectSettingsOrStore() {
        val status = HealthConnectClient.getSdkStatus(this)
        if (status == HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED) {
            try {
                startActivity(
                    Intent(
                        Intent.ACTION_VIEW,
                        Uri.parse("market://details?id=com.google.android.apps.healthdata")
                    )
                )
                return
            } catch (_: Exception) {
                // Fallback below
            }
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            try {
                startActivity(
                    Intent(android.health.connect.HealthConnectManager.ACTION_MANAGE_HEALTH_PERMISSIONS).apply {
                        putExtra(Intent.EXTRA_PACKAGE_NAME, packageName)
                    }
                )
                return
            } catch (_: Exception) {
                // Fallback to general Health Connect settings below
            }
        }
        try {
            startActivity(Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS))
            return
        } catch (_: Exception) {
            // Fallback for app permissions
        }
        try {
            startActivity(
                Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
                    data = Uri.fromParts("package", packageName, null)
                }
            )
        } catch (_: Exception) {
            // Ignore if settings cannot be opened
        }
    }

    override fun onResume() {
        super.onResume()
        webView.onResume()
        stepBridge.startHardwareSensorIfPermitted()
        stepBridge.refreshStepsAsync()
        spotifyBridge.startSessionMonitorIfPermitted()
        spotifyBridge.refreshPlaybackAsync()
        dispatchPendingOAuthToWebView()
        webView.evaluateJavascript("window.dispatchEvent(new Event('focus'));", null)
    }

    override fun onPause() {
        super.onPause()
        webView.onPause()
        stepBridge.stopHardwareSensor()
    }

    override fun onDestroy() {
        super.onDestroy()
        spotifyBridge.stopSessionMonitor()
    }
}

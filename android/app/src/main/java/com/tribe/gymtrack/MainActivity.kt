package com.tribe.gymtrack

import android.Manifest
import android.annotation.SuppressLint
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.OnBackPressedCallback
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsControllerCompat
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.lifecycle.lifecycleScope
import androidx.webkit.WebViewAssetLoader
import kotlinx.coroutines.launch

class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView
    private lateinit var stepBridge: PhoneStepBridge
    private var fileUploadCallback: ValueCallback<Array<Uri>>? = null

    private val fileChooserLauncher = registerForActivityResult(
        ActivityResultContracts.GetMultipleContents()
    ) { uris ->
        fileUploadCallback?.onReceiveValue(if (uris.isNotEmpty()) uris.toTypedArray() else null)
        fileUploadCallback = null
    }

    private val activityPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) {
            stepBridge.startHardwareSensorIfPermitted()
        }
        requestHealthConnectIfAvailable()
        stepBridge.refreshStepsAsync()
    }

    private val healthPermissionLauncher = registerForActivityResult(
        PermissionController.createRequestPermissionResultContract()
    ) {
        stepBridge.refreshStepsAsync()
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        WindowCompat.setDecorFitsSystemWindows(window, true)
        window.statusBarColor = Color.parseColor("#090a0d")
        window.navigationBarColor = Color.parseColor("#090a0d")
        WindowInsetsControllerCompat(window, window.decorView).apply {
            isAppearanceLightStatusBars = false
            isAppearanceLightNavigationBars = false
        }

        webView = WebView(this).apply {
            setBackgroundColor(Color.parseColor("#090a0d"))
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.databaseEnabled = true
            settings.cacheMode = WebSettings.LOAD_DEFAULT
            settings.mediaPlaybackRequiresUserGesture = false
            settings.allowFileAccess = false
        }
        setContentView(webView)

        stepBridge = PhoneStepBridge(this, webView, lifecycleScope)
        webView.addJavascriptInterface(stepBridge, "TribeAndroidBridge")

        val assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? {
                return assetLoader.shouldInterceptRequest(request.url)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                stepBridge.refreshStepsAsync()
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
                if (webView.canGoBack()) {
                    webView.goBack()
                } else {
                    isEnabled = false
                    onBackPressedDispatcher.onBackPressed()
                }
            }
        })

        webView.loadUrl("https://appassets.androidplatform.net/assets/www/index.html")
        requestAllStepPermissions()
    }

    fun requestAllStepPermissions() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q && !stepBridge.hasActivityPermission()) {
            activityPermissionLauncher.launch(Manifest.permission.ACTIVITY_RECOGNITION)
            return
        }
        stepBridge.startHardwareSensorIfPermitted()
        requestHealthConnectIfAvailable()
    }

    private fun requestHealthConnectIfAvailable() {
        if (!stepBridge.isHealthConnectAvailable()) return
        lifecycleScope.launch {
            try {
                val client = HealthConnectClient.getOrCreate(this@MainActivity)
                val granted = client.permissionController.getGrantedPermissions()
                if (!granted.containsAll(PhoneStepBridge.HEALTH_PERMISSIONS)) {
                    healthPermissionLauncher.launch(PhoneStepBridge.HEALTH_PERMISSIONS)
                } else {
                    stepBridge.refreshStepsAsync()
                }
            } catch (_: Exception) {
                stepBridge.refreshStepsAsync()
            }
        }
    }

    override fun onResume() {
        super.onResume()
        stepBridge.startHardwareSensorIfPermitted()
        stepBridge.refreshStepsAsync()
    }

    override fun onPause() {
        super.onPause()
        stepBridge.stopHardwareSensor()
    }
}

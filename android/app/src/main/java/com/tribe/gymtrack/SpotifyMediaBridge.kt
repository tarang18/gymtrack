package com.tribe.gymtrack

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.media.AudioManager
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.net.Uri
import android.os.SystemClock
import android.provider.Settings
import android.util.Base64
import android.view.KeyEvent
import android.webkit.JavascriptInterface
import android.webkit.WebView
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.lang.ref.WeakReference

class SpotifyMediaBridge(
    private val activity: MainActivity,
    private val webView: WebView,
    private val scope: CoroutineScope
) {
    private val mediaSessionManager =
        activity.getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
    private val listenerComponent = ComponentName(activity, SpotifyListenerService::class.java)
    private var sessionListenerRegistered = false

    companion object {
        private var activeRef: WeakReference<SpotifyMediaBridge>? = null

        fun notifyActiveInstance() {
            activeRef?.get()?.refreshPlaybackAsync()
        }
    }

    init {
        activeRef = WeakReference(this)
    }

    private val activeSessionsListener = MediaSessionManager.OnActiveSessionsChangedListener {
        refreshPlaybackAsync()
    }

    @JavascriptInterface
    fun hasNotificationAccess(): Boolean {
        val enabled = Settings.Secure.getString(
            activity.contentResolver,
            "enabled_notification_listeners"
        ) ?: return false
        return enabled.split(":").any { part ->
            val comp = ComponentName.unflattenFromString(part)
            comp?.packageName == activity.packageName
        }
    }

    @JavascriptInterface
    fun openNotificationAccessSettings() {
        activity.runOnUiThread {
            try {
                activity.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
            } catch (_: Exception) {
                // Ignore if device restricts settings shortcut
            }
        }
    }

    @JavascriptInterface
    fun openSpotifyApp() {
        activity.runOnUiThread {
            try {
                val launch = activity.packageManager.getLaunchIntentForPackage("com.spotify.music")
                if (launch != null) {
                    launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    activity.startActivity(launch)
                } else {
                    val webIntent = Intent(Intent.ACTION_VIEW, Uri.parse("https://open.spotify.com"))
                    webIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    activity.startActivity(webIntent)
                }
            } catch (_: Exception) {
                // Spotify not installed
            }
        }
    }

    @JavascriptInterface
    fun openSpotifyUri(uriOrUrl: String?): Boolean {
        val raw = uriOrUrl?.trim().orEmpty()
        if (raw.isEmpty()) {
            openSpotifyApp()
            return true
        }
        activity.runOnUiThread {
            try {
                val spotifyIntent = Intent(Intent.ACTION_VIEW, Uri.parse(raw)).apply {
                    setPackage("com.spotify.music")
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                activity.startActivity(spotifyIntent)
            } catch (_: Exception) {
                try {
                    val fallback = Intent(Intent.ACTION_VIEW, Uri.parse(raw)).apply {
                        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    activity.startActivity(fallback)
                } catch (_: Exception) {
                    openSpotifyApp()
                }
            }
        }
        return true
    }

    @JavascriptInterface
    fun wakeSpotifyPlayback(): Boolean {
        val controller = findSpotifyController()
        if (controller != null) {
            controller.transportControls.play()
            scope.launch {
                delay(350)
                refreshPlaybackAsync()
            }
            return true
        }
        return try {
            val audioManager = activity.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val now = SystemClock.uptimeMillis()
            audioManager.dispatchMediaKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_MEDIA_PLAY, 0))
            audioManager.dispatchMediaKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_UP, KeyEvent.KEYCODE_MEDIA_PLAY, 0))
            scope.launch {
                delay(450)
                refreshPlaybackAsync()
            }
            true
        } catch (_: Exception) {
            openSpotifyApp()
            false
        }
    }

    fun startSessionMonitorIfPermitted() {
        if (sessionListenerRegistered || !hasNotificationAccess()) return
        try {
            mediaSessionManager.addOnActiveSessionsChangedListener(activeSessionsListener, listenerComponent)
            sessionListenerRegistered = true
        } catch (_: SecurityException) {
            // Permission not granted yet
        }
    }

    fun stopSessionMonitor() {
        if (!sessionListenerRegistered) return
        try {
            mediaSessionManager.removeOnActiveSessionsChangedListener(activeSessionsListener)
        } catch (_: Exception) {
            // Ignore
        }
        sessionListenerRegistered = false
    }

    private fun findSpotifyController(): MediaController? {
        if (!hasNotificationAccess()) return null
        return try {
            val controllers = mediaSessionManager.getActiveSessions(listenerComponent)
            controllers.firstOrNull { it.packageName == "com.spotify.music" }
        } catch (_: Exception) {
            null
        }
    }

    private fun encodeArtworkThumbnail(meta: MediaMetadata?): String {
        val rawBitmap =
            meta?.getBitmap(MediaMetadata.METADATA_KEY_ALBUM_ART)
                ?: meta?.getBitmap(MediaMetadata.METADATA_KEY_ART)
                ?: return ""
        return try {
            val maxDim = 160
            val w = rawBitmap.width
            val h = rawBitmap.height
            val scale = if (w > maxDim || h > maxDim) {
                maxDim.toFloat() / maxOf(w, h).toFloat()
            } else 1f
            val targetW = maxOf(1, (w * scale).toInt())
            val targetH = maxOf(1, (h * scale).toInt())
            val scaled = Bitmap.createScaledBitmap(rawBitmap, targetW, targetH, true)
            val baos = ByteArrayOutputStream()
            scaled.compress(Bitmap.CompressFormat.JPEG, 76, baos)
            "data:image/jpeg;base64," + Base64.encodeToString(baos.toByteArray(), Base64.NO_WRAP)
        } catch (_: Exception) {
            ""
        }
    }

    private fun buildStatusJson(): JSONObject {
        val granted = hasNotificationAccess()
        val controller = if (granted) findSpotifyController() else null
        val meta = controller?.metadata
        val pb = controller?.playbackState
        val title = meta?.getString(MediaMetadata.METADATA_KEY_TITLE) ?: ""
        val artist = meta?.getString(MediaMetadata.METADATA_KEY_ARTIST)
            ?: meta?.getString(MediaMetadata.METADATA_KEY_ALBUM_ARTIST)
            ?: ""
        val album = meta?.getString(MediaMetadata.METADATA_KEY_ALBUM) ?: ""
        val durationMs = (meta?.getLong(MediaMetadata.METADATA_KEY_DURATION) ?: 0L).coerceAtLeast(0L)
        val isPlaying = pb?.state == PlaybackState.STATE_PLAYING
        val rawPos = (pb?.position ?: 0L).coerceAtLeast(0L)
        val elapsedSinceUpdate = if (isPlaying && pb != null && pb.lastPositionUpdateTime > 0L) {
            (SystemClock.elapsedRealtime() - pb.lastPositionUpdateTime).coerceAtLeast(0L)
        } else 0L
        val progressMs = if (durationMs > 0L) {
            (rawPos + elapsedSinceUpdate).coerceIn(0L, durationMs)
        } else {
            rawPos + elapsedSinceUpdate
        }

        return JSONObject().apply {
            put("hasAccess", granted)
            put("connected", granted)
            put("hasTrack", title.isNotEmpty())
            put("title", title)
            put("artist", artist)
            put("album", album)
            put("durationMs", durationMs)
            put("progressMs", progressMs)
            put("isPlaying", isPlaying)
            put("albumArt", if (title.isNotEmpty()) encodeArtworkThumbnail(meta) else "")
            put("deviceName", "This Android Phone (Spotify)")
            put("source", "android-media-session")
        }
    }

    @JavascriptInterface
    fun getSpotifyPlaybackJson(): String {
        return buildStatusJson().toString()
    }

    @JavascriptInterface
    fun refreshPlaybackAsync() {
        scope.launch {
            val payload = withContext(Dispatchers.IO) {
                buildStatusJson()
            }
            emitToWeb(payload)
        }
    }

    @JavascriptInterface
    fun sendMediaAction(action: String): Boolean {
        val controller = findSpotifyController()
        if (controller != null) {
            val controls = controller.transportControls
            val isPlaying = controller.playbackState?.state == PlaybackState.STATE_PLAYING
            when (action) {
                "toggle" -> if (isPlaying) controls.pause() else controls.play()
                "next" -> controls.skipToNext()
                "previous" -> controls.skipToPrevious()
                else -> return false
            }
            scope.launch {
                delay(350)
                refreshPlaybackAsync()
            }
            return true
        }
        // Fallback when Spotify is paused/backgrounded without an active MediaController
        val keyCode = when (action) {
            "toggle" -> KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE
            "next" -> KeyEvent.KEYCODE_MEDIA_NEXT
            "previous" -> KeyEvent.KEYCODE_MEDIA_PREVIOUS
            else -> return false
        }
        return try {
            val audioManager = activity.getSystemService(Context.AUDIO_SERVICE) as AudioManager
            val now = SystemClock.uptimeMillis()
            audioManager.dispatchMediaKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_DOWN, keyCode, 0))
            audioManager.dispatchMediaKeyEvent(KeyEvent(now, now, KeyEvent.ACTION_UP, keyCode, 0))
            scope.launch {
                delay(450)
                refreshPlaybackAsync()
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    private fun emitToWeb(payload: JSONObject) {
        val escaped = JSONObject.quote(payload.toString())
        val js = "window.__onTribeNativeSpotify && window.__onTribeNativeSpotify($escaped);"
        webView.post {
            webView.evaluateJavascript(js, null)
        }
    }
}

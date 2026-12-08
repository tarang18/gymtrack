package com.tribe.gymtrack

import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification

class SpotifyListenerService : NotificationListenerService() {
    override fun onListenerConnected() {
        super.onListenerConnected()
        SpotifyMediaBridge.notifyActiveInstance()
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn?.packageName == "com.spotify.music") {
            SpotifyMediaBridge.notifyActiveInstance()
        }
    }

    override fun onNotificationRemoved(sbn: StatusBarNotification?) {
        if (sbn?.packageName == "com.spotify.music") {
            SpotifyMediaBridge.notifyActiveInstance()
        }
    }
}

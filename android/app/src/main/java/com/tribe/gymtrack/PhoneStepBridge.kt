package com.tribe.gymtrack

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.os.Build
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.content.ContextCompat
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.time.TimeRangeFilter
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

class PhoneStepBridge(
    private val activity: MainActivity,
    private val webView: WebView,
    private val scope: CoroutineScope
) : SensorEventListener {

    private val prefs = activity.getSharedPreferences("gymtrack_native_steps", Context.MODE_PRIVATE)
    private val sensorManager = activity.getSystemService(Context.SENSOR_SERVICE) as SensorManager
    private val stepSensor: Sensor? = sensorManager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER)
    private var sensorRegistered = false

    companion object {
        val HEALTH_PERMISSIONS = setOf(
            HealthPermission.getReadPermission(StepsRecord::class)
        )
    }

    fun startHardwareSensorIfPermitted() {
        if (stepSensor == null || sensorRegistered) return
        if (hasActivityPermission()) {
            sensorManager.registerListener(this, stepSensor, SensorManager.SENSOR_DELAY_UI)
            sensorRegistered = true
        }
    }

    fun stopHardwareSensor() {
        if (sensorRegistered) {
            sensorManager.unregisterListener(this)
            sensorRegistered = false
        }
    }

    fun hasActivityPermission(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContextCompat.checkSelfPermission(
                activity,
                Manifest.permission.ACTIVITY_RECOGNITION
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            true
        }
    }

    fun isHealthConnectAvailable(): Boolean {
        return HealthConnectClient.getSdkStatus(activity) == HealthConnectClient.SDK_AVAILABLE
    }

    override fun onSensorChanged(event: SensorEvent?) {
        if (event?.sensor?.type != Sensor.TYPE_STEP_COUNTER) return
        val totalBootSteps = event.values.firstOrNull()?.toLong() ?: return
        val today = LocalDate.now().toString()
        val storedDate = prefs.getString("date", null)

        val dailySteps: Long
        if (storedDate != today) {
            prefs.edit()
                .putString("date", today)
                .putLong("baseline_boot_steps", totalBootSteps)
                .putLong("carry_steps", 0L)
                .putLong("daily_steps", 0L)
                .apply()
            dailySteps = 0L
        } else {
            var baseline = prefs.getLong("baseline_boot_steps", -1L)
            var carry = prefs.getLong("carry_steps", 0L)
            val prevDaily = prefs.getLong("daily_steps", 0L)

            if (baseline < 0L) {
                baseline = totalBootSteps
                prefs.edit().putLong("baseline_boot_steps", baseline).apply()
            } else if (totalBootSteps < baseline) {
                // Device rebooted mid-day: carry over previously recorded steps
                carry = prevDaily
                baseline = totalBootSteps
                prefs.edit()
                    .putLong("carry_steps", carry)
                    .putLong("baseline_boot_steps", baseline)
                    .apply()
            }
            dailySteps = carry + (totalBootSteps - baseline).coerceAtLeast(0L)
            prefs.edit().putLong("daily_steps", dailySteps).apply()
        }

        val hcDate = prefs.getString("hc_date", null)
        val lastHcSteps = if (hcDate == today) prefs.getLong("last_hc_steps", -1L) else -1L
        val bestSteps = if (lastHcSteps >= 0L) maxOf(dailySteps, lastHcSteps) else dailySteps
        val activeSource = if (lastHcSteps >= dailySteps && lastHcSteps > 0L) "health-connect" else "hardware-step-counter"
        emitToWeb(buildStatusJson(steps = bestSteps, source = activeSource, hcGranted = lastHcSteps >= 0L))
    }

    override fun onAccuracyChanged(sensor: Sensor?, accuracy: Int) = Unit

    fun refreshStepsAsync() {
        scope.launch {
            val payload = withContext(Dispatchers.IO) {
                collectBestSteps()
            }
            emitToWeb(payload)
        }
    }

    private suspend fun collectBestSteps(): JSONObject {
        val today = LocalDate.now().toString()
        var hcGranted = false
        var hcSteps = -1L

        if (isHealthConnectAvailable()) {
            try {
                val client = HealthConnectClient.getOrCreate(activity)
                val granted = client.permissionController.getGrantedPermissions()
                hcGranted = granted.containsAll(HEALTH_PERMISSIONS)
                if (hcGranted) {
                    val zone = ZoneId.systemDefault()
                    val startOfDay = LocalDate.now().atStartOfDay(zone).toInstant()
                    val now = Instant.now()
                    val response = client.aggregate(
                        AggregateRequest(
                            metrics = setOf(StepsRecord.COUNT_TOTAL),
                            timeRangeFilter = TimeRangeFilter.between(startOfDay, now)
                        )
                    )
                    hcSteps = response[StepsRecord.COUNT_TOTAL] ?: 0L
                    prefs.edit()
                        .putString("hc_date", today)
                        .putLong("last_hc_steps", hcSteps)
                        .apply()
                }
            } catch (_: Exception) {
                // Fallback to hardware step counter below
            }
        }

        val hwSteps = if (prefs.getString("date", null) == today) {
            prefs.getLong("daily_steps", 0L)
        } else {
            0L
        }

        val finalSteps: Long
        val source: String
        if (hcGranted && hcSteps >= 0L) {
            finalSteps = maxOf(hcSteps, hwSteps)
            source = "health-connect"
        } else if (hasActivityPermission() && stepSensor != null) {
            finalSteps = hwSteps
            source = "hardware-step-counter"
        } else {
            finalSteps = -1L
            source = "permission-needed"
        }

        return buildStatusJson(steps = finalSteps, source = source, hcGranted = hcGranted)
    }

    private fun buildStatusJson(steps: Long, source: String, hcGranted: Boolean): JSONObject {
        return JSONObject().apply {
            put("isNativeAndroid", true)
            put("steps", steps)
            put("source", source)
            put("healthConnectAvailable", isHealthConnectAvailable())
            put("healthConnectGranted", hcGranted)
            put("activityPermissionGranted", hasActivityPermission())
            put("hardwareSensorAvailable", stepSensor != null)
            put("deviceModel", "${Build.MANUFACTURER} ${Build.MODEL}")
        }
    }

    private fun emitToWeb(payload: JSONObject) {
        val jsonStr = payload.toString()
        activity.runOnUiThread {
            webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('nativePhoneSteps', { detail: $jsonStr }));",
                null
            )
        }
    }

    @JavascriptInterface
    fun getStepStatusJson(): String {
        val today = LocalDate.now().toString()
        val hwSteps = if (prefs.getString("date", null) == today) prefs.getLong("daily_steps", 0L) else 0L
        val hcSteps = if (prefs.getString("hc_date", null) == today) prefs.getLong("last_hc_steps", -1L) else -1L
        val steps = if (hcSteps >= 0L) maxOf(hcSteps, hwSteps) else hwSteps
        return buildStatusJson(
            steps = steps,
            source = if (hcSteps >= 0L) "health-connect" else "hardware-step-counter",
            hcGranted = hcSteps >= 0L
        ).toString()
    }

    @JavascriptInterface
    fun requestStepPermissions() {
        activity.runOnUiThread {
            activity.requestAllStepPermissions()
        }
    }

    @JavascriptInterface
    fun refreshStepsNow() {
        refreshStepsAsync()
    }

    @JavascriptInterface
    fun setThemeMode(mode: String?) {
        val isDark = mode == "dark"
        activity.runOnUiThread {
            activity.applyThemeBars(isDark)
        }
    }
}

package com.tribe.gymtrack

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.webkit.JavascriptInterface
import android.webkit.WebView
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.core.content.pm.PackageInfoCompat
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.roundToInt
import kotlin.reflect.KClass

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
        val CORE_STEP_PERMISSION: String = HealthPermission.getReadPermission(StepsRecord::class)
        val PERM_DISTANCE: String = HealthPermission.getReadPermission(DistanceRecord::class)
        val PERM_ACTIVE_CAL: String = HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class)
        val PERM_TOTAL_CAL: String = HealthPermission.getReadPermission(TotalCaloriesBurnedRecord::class)
        val PERM_HEART_RATE: String = HealthPermission.getReadPermission(HeartRateRecord::class)
        val PERM_RESTING_HR: String = HealthPermission.getReadPermission(RestingHeartRateRecord::class)
        val PERM_EXERCISE: String = HealthPermission.getReadPermission(ExerciseSessionRecord::class)
        val PERM_SLEEP: String = HealthPermission.getReadPermission(SleepSessionRecord::class)
        val PERM_WEIGHT: String = HealthPermission.getReadPermission(WeightRecord::class)

        val HEALTH_PERMISSIONS: Set<String> = setOf(
            CORE_STEP_PERMISSION,
            PERM_DISTANCE,
            PERM_ACTIVE_CAL,
            PERM_TOTAL_CAL,
            PERM_HEART_RATE,
            PERM_RESTING_HR,
            PERM_EXERCISE,
            PERM_SLEEP,
            PERM_WEIGHT
        )
    }

    fun startHardwareSensorIfPermitted() {
        if (stepSensor == null) return
        if (hasActivityPermission()) {
            if (!sensorRegistered) {
                sensorManager.registerListener(this, stepSensor, SensorManager.SENSOR_DELAY_UI)
                sensorRegistered = true
            }
            try {
                sensorManager.flush(this)
            } catch (_: Exception) {
                // Ignore flush error on devices without batch FIFO
            }
        }
    }

    fun getHealthConnectStatusString(): String {
        return when (HealthConnectClient.getSdkStatus(activity)) {
            HealthConnectClient.SDK_AVAILABLE -> "available"
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "update_required"
            else -> "unavailable"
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
            withContext(Dispatchers.Main) {
                startHardwareSensorIfPermitted()
            }
            val payload = withContext(Dispatchers.IO) {
                collectBestHealthSnapshot()
            }
            emitToWeb(payload)
        }
    }

    private suspend fun <T : Record> readAllRecords(
        client: HealthConnectClient,
        recordType: KClass<T>,
        range: TimeRangeFilter
    ): List<T> {
        val collected = mutableListOf<T>()
        var pageToken: String? = null
        do {
            val response = client.readRecords(
                ReadRecordsRequest(
                    recordType = recordType,
                    timeRangeFilter = range,
                    pageToken = pageToken
                )
            )
            collected += response.records
            pageToken = response.pageToken
        } while (pageToken != null)
        return collected
    }

    private fun detectWatchBridgeSource(sources: Set<String>): String? {
        for (pkg in sources) {
            val lower = pkg.lowercase()
            if (lower.contains("merge")) return "merge"
            if (lower.contains("apple_watch") || lower.contains("applewatchandroid")) {
                return "apple_watch_connector"
            }
        }
        return null
    }

    private suspend fun readHealthStepsForRange(
        client: HealthConnectClient,
        range: TimeRangeFilter,
        collectedSources: MutableSet<String>? = null
    ): Long {
        val aggregated = try {
            client.aggregate(
                AggregateRequest(
                    metrics = setOf(StepsRecord.COUNT_TOTAL),
                    timeRangeFilter = range
                )
            )[StepsRecord.COUNT_TOTAL]
        } catch (_: Exception) {
            null
        }
        val records = try {
            readAllRecords(client, StepsRecord::class, range)
        } catch (_: Exception) {
            emptyList()
        }
        if (collectedSources != null) {
            records.forEach { collectedSources += it.metadata.dataOrigin.packageName }
        }
        if (aggregated != null && aggregated > 0L) {
            return aggregated
        }
        if (records.isEmpty()) {
            return aggregated ?: 0L
        }
        // Take max per dataOrigin package so Merge / OHealth / Google Fit don't double-count
        val byOriginMax = records
            .groupBy { it.metadata.dataOrigin.packageName }
            .values
            .maxOfOrNull { list -> list.sumOf { it.count } } ?: 0L
        return maxOf(aggregated ?: 0L, byOriginMax)
    }

    private suspend fun collectBestHealthSnapshot(): JSONObject {
        val zone = ZoneId.systemDefault()
        val localToday = LocalDate.now(zone)
        val today = localToday.toString()
        val startOfDay = localToday.atStartOfDay(zone).toInstant()
        val now = Instant.now()
        val todayRange = TimeRangeFilter.between(startOfDay, now)

        var hcStepsGranted = false
        var allHcGranted = false
        var grantedCount = 0
        var hcSteps = -1L
        var hcDistanceKm: Double? = null
        var hcActiveCalories: Int? = null
        var hcTotalCalories: Int? = null
        var hcAvgHeartRate: Int? = null
        var hcMaxHeartRate: Int? = null
        var hcLatestHeartRateBpm: Int? = null
        var hcRestingHeartRate: Int? = null
        var hcExerciseMinutes: Int? = null
        var hcSleepHours: Double? = null
        var hcSleepDeepMinutes: Int? = null
        var hcSleepRemMinutes: Int? = null
        var hcSleepLightMinutes: Int? = null
        var hcSleepAwakeMinutes: Int? = null
        var hcWeightKg: Double? = null
        var hcWorkouts: JSONArray? = null
        val hcDataSources = linkedSetOf<String>()
        var history7d: JSONArray? = null
        var diagnosticError: String? = null

        if (isHealthConnectAvailable()) {
            try {
                val client = HealthConnectClient.getOrCreate(activity)
                val granted = client.permissionController.getGrantedPermissions()
                grantedCount = HEALTH_PERMISSIONS.count { granted.contains(it) }
                hcStepsGranted = granted.contains(CORE_STEP_PERMISSION)
                allHcGranted = granted.containsAll(HEALTH_PERMISSIONS)

                if (hcStepsGranted) {
                    hcSteps = readHealthStepsForRange(client, todayRange, hcDataSources)
                    prefs.edit()
                        .putString("hc_date", today)
                        .putLong("last_hc_steps", hcSteps)
                        .apply()

                    // Populate last 7 days for chart consistency
                    val histArr = JSONArray()
                    for (daysBack in 6 downTo 1) {
                        val d = localToday.minusDays(daysBack.toLong())
                        val dStart = d.atStartOfDay(zone).toInstant()
                        val dEnd = d.plusDays(1).atStartOfDay(zone).toInstant()
                        val dSteps = try {
                            readHealthStepsForRange(client, TimeRangeFilter.between(dStart, dEnd))
                        } catch (_: Exception) {
                            -1L
                        }
                        if (dSteps >= 0L) {
                            histArr.put(JSONObject().apply {
                                put("date", d.toString())
                                put("steps", dSteps)
                            })
                        }
                    }
                    if (histArr.length() > 0) history7d = histArr
                }

                if (granted.contains(PERM_DISTANCE)) {
                    hcDistanceKm = try {
                        val distAgg = client.aggregate(
                            AggregateRequest(setOf(DistanceRecord.DISTANCE_TOTAL), todayRange)
                        )[DistanceRecord.DISTANCE_TOTAL]?.inMeters
                        val recs = readAllRecords(client, DistanceRecord::class, todayRange)
                        recs.forEach { hcDataSources += it.metadata.dataOrigin.packageName }
                        val meters = if (distAgg != null && distAgg > 0.0) {
                            distAgg
                        } else {
                            recs.groupBy { it.metadata.dataOrigin.packageName }
                                .values
                                .maxOfOrNull { list -> list.sumOf { it.distance.inMeters } } ?: 0.0
                        }
                        ((meters / 1000.0) * 100.0).roundToInt() / 100.0
                    } catch (_: Exception) {
                        null
                    }
                }

                if (granted.contains(PERM_ACTIVE_CAL)) {
                    hcActiveCalories = try {
                        val calAgg = client.aggregate(
                            AggregateRequest(setOf(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL), todayRange)
                        )[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.inKilocalories
                        val recs = readAllRecords(client, ActiveCaloriesBurnedRecord::class, todayRange)
                        recs.forEach { hcDataSources += it.metadata.dataOrigin.packageName }
                        val kcal = if (calAgg != null && calAgg > 0.0) {
                            calAgg
                        } else {
                            recs.groupBy { it.metadata.dataOrigin.packageName }
                                .values
                                .maxOfOrNull { list -> list.sumOf { it.energy.inKilocalories } } ?: 0.0
                        }
                        if (kcal > 0.0) kcal.roundToInt() else null
                    } catch (_: Exception) {
                        null
                    }
                }

                if (granted.contains(PERM_TOTAL_CAL)) {
                    hcTotalCalories = try {
                        val tot = client.aggregate(
                            AggregateRequest(setOf(TotalCaloriesBurnedRecord.ENERGY_TOTAL), todayRange)
                        )[TotalCaloriesBurnedRecord.ENERGY_TOTAL]?.inKilocalories
                        if (tot != null && tot > 0.0) tot.roundToInt() else null
                    } catch (_: Exception) {
                        null
                    }
                }

                if (granted.contains(PERM_HEART_RATE)) {
                    try {
                        val hrAgg = client.aggregate(
                            AggregateRequest(
                                setOf(HeartRateRecord.BPM_AVG, HeartRateRecord.BPM_MAX),
                                todayRange
                            )
                        )
                        val avgBpm = hrAgg[HeartRateRecord.BPM_AVG]
                        val maxBpm = hrAgg[HeartRateRecord.BPM_MAX]
                        val recs = readAllRecords(client, HeartRateRecord::class, todayRange)
                        recs.forEach { hcDataSources += it.metadata.dataOrigin.packageName }
                        val allSamples = recs.flatMap { it.samples }
                        hcLatestHeartRateBpm = allSamples.maxByOrNull { it.time }?.beatsPerMinute?.toInt()
                        if (avgBpm != null && avgBpm > 0L) {
                            hcAvgHeartRate = avgBpm.toInt()
                            hcMaxHeartRate = maxBpm?.toInt()
                        } else if (allSamples.isNotEmpty()) {
                            val bpms = allSamples.map { it.beatsPerMinute }
                            hcAvgHeartRate = bpms.average().roundToInt()
                            hcMaxHeartRate = bpms.maxOrNull()?.toInt()
                        }
                    } catch (_: Exception) {
                        // Ignore optional heart rate error
                    }
                }

                if (granted.contains(PERM_RESTING_HR)) {
                    hcRestingHeartRate = try {
                        val rhrRange = TimeRangeFilter.between(localToday.minusDays(2).atStartOfDay(zone).toInstant(), now)
                        val rhrAgg = client.aggregate(
                            AggregateRequest(setOf(RestingHeartRateRecord.BPM_AVG), rhrRange)
                        )[RestingHeartRateRecord.BPM_AVG]
                        val recs = readAllRecords(client, RestingHeartRateRecord::class, rhrRange)
                        recs.forEach { hcDataSources += it.metadata.dataOrigin.packageName }
                        if (rhrAgg != null && rhrAgg > 0L) {
                            rhrAgg.toInt()
                        } else {
                            recs.maxByOrNull { it.time }?.beatsPerMinute?.toInt()
                        }
                    } catch (_: Exception) {
                        null
                    }
                }

                if (granted.contains(PERM_EXERCISE)) {
                    hcExerciseMinutes = try {
                        val sessions = readAllRecords(client, ExerciseSessionRecord::class, todayRange)
                        sessions.forEach { hcDataSources += it.metadata.dataOrigin.packageName }
                        val workoutsArr = JSONArray()
                        var totalMins = 0L
                        for (rec in sessions.sortedByDescending { it.startTime }) {
                            val dur = Duration.between(rec.startTime, rec.endTime).toMinutes().coerceAtLeast(0L)
                            totalMins += dur
                            workoutsArr.put(JSONObject().apply {
                                put("id", rec.metadata.id)
                                put("exerciseType", rec.exerciseType)
                                put("title", rec.title ?: "Workout")
                                put("startTime", rec.startTime.toString())
                                put("endTime", rec.endTime.toString())
                                put("durationMinutes", dur)
                                put("sourcePackage", rec.metadata.dataOrigin.packageName)
                            })
                        }
                        if (workoutsArr.length() > 0) hcWorkouts = workoutsArr
                        val mins = totalMins.toInt()
                        if (mins > 0 || sessions.isNotEmpty()) mins else null
                    } catch (_: Exception) {
                        null
                    }
                }

                if (granted.contains(PERM_SLEEP)) {
                    hcSleepHours = try {
                        val sleepStartWindow = localToday.minusDays(1).atTime(16, 0).atZone(zone).toInstant()
                        val sessions = readAllRecords(
                            client,
                            SleepSessionRecord::class,
                            TimeRangeFilter.between(sleepStartWindow, now)
                        ).filter { it.endTime.isAfter(startOfDay.minus(Duration.ofHours(2))) }
                        sessions.forEach { hcDataSources += it.metadata.dataOrigin.packageName }
                        var totalMins = 0L
                        var deepMins = 0L
                        var remMins = 0L
                        var lightMins = 0L
                        var awakeMins = 0L
                        for (rec in sessions) {
                            totalMins += Duration.between(rec.startTime, rec.endTime).toMinutes().coerceAtLeast(0L)
                            for (stage in rec.stages) {
                                val sMins = Duration.between(stage.startTime, stage.endTime).toMinutes().coerceAtLeast(0L)
                                when (stage.stage) {
                                    SleepSessionRecord.STAGE_TYPE_DEEP -> deepMins += sMins
                                    SleepSessionRecord.STAGE_TYPE_REM -> remMins += sMins
                                    SleepSessionRecord.STAGE_TYPE_LIGHT,
                                    SleepSessionRecord.STAGE_TYPE_SLEEPING -> lightMins += sMins
                                    SleepSessionRecord.STAGE_TYPE_AWAKE,
                                    SleepSessionRecord.STAGE_TYPE_OUT_OF_BED -> awakeMins += sMins
                                }
                            }
                        }
                        if (deepMins > 0L) hcSleepDeepMinutes = deepMins.toInt()
                        if (remMins > 0L) hcSleepRemMinutes = remMins.toInt()
                        if (lightMins > 0L) hcSleepLightMinutes = lightMins.toInt()
                        if (awakeMins > 0L) hcSleepAwakeMinutes = awakeMins.toInt()
                        if (totalMins > 0L) ((totalMins / 60.0) * 10.0).roundToInt() / 10.0 else null
                    } catch (_: Exception) {
                        null
                    }
                }

                if (granted.contains(PERM_WEIGHT)) {
                    hcWeightKg = try {
                        val wRange = TimeRangeFilter.between(localToday.minusDays(30).atStartOfDay(zone).toInstant(), now)
                        val recs = readAllRecords(client, WeightRecord::class, wRange)
                        val latest = recs.maxByOrNull { it.time }
                        latest?.let { (it.weight.inKilograms * 10.0).roundToInt() / 10.0 }
                    } catch (_: Exception) {
                        null
                    }
                }
            } catch (e: Exception) {
                diagnosticError = e.message?.take(140)
            }
        }

        val hwSteps = if (prefs.getString("date", null) == today) {
            prefs.getLong("daily_steps", 0L)
        } else {
            0L
        }

        val finalSteps: Long
        val source: String
        if (hcStepsGranted && hcSteps >= 0L) {
            finalSteps = maxOf(hcSteps, hwSteps)
            source = if (hwSteps > hcSteps) "hardware-step-counter" else "health-connect"
        } else if (hasActivityPermission() && stepSensor != null) {
            finalSteps = hwSteps
            source = "hardware-step-counter"
        } else {
            finalSteps = -1L
            source = "permission-needed"
        }

        val watchBridgeSource = detectWatchBridgeSource(hcDataSources)
        val json = buildStatusJson(
            steps = finalSteps,
            source = source,
            hcGranted = hcStepsGranted,
            allHealthPermissionsGranted = allHcGranted,
            grantedMetricsCount = grantedCount,
            hcSteps = hcSteps,
            hwSteps = hwSteps,
            hcDistanceKm = hcDistanceKm,
            hcActiveCalories = hcActiveCalories,
            hcTotalCalories = hcTotalCalories,
            hcAvgHeartRate = hcAvgHeartRate,
            hcMaxHeartRate = hcMaxHeartRate,
            hcLatestHeartRateBpm = hcLatestHeartRateBpm,
            hcRestingHeartRate = hcRestingHeartRate,
            hcExerciseMinutes = hcExerciseMinutes,
            hcSleepHours = hcSleepHours,
            hcSleepDeepMinutes = hcSleepDeepMinutes,
            hcSleepRemMinutes = hcSleepRemMinutes,
            hcSleepLightMinutes = hcSleepLightMinutes,
            hcSleepAwakeMinutes = hcSleepAwakeMinutes,
            hcWeightKg = hcWeightKg,
            hcWorkouts = hcWorkouts,
            hcDataSources = hcDataSources.takeIf { it.isNotEmpty() }?.let { JSONArray(it.toList()) },
            hcWatchBridgeSource = watchBridgeSource,
            history7d = history7d,
            diagnosticError = diagnosticError
        )
        prefs.edit()
            .putString("last_health_date", today)
            .putString("last_health_json", json.toString())
            .apply()
        return json
    }

    private fun buildStatusJson(
        steps: Long,
        source: String,
        hcGranted: Boolean,
        allHealthPermissionsGranted: Boolean = false,
        grantedMetricsCount: Int = if (hcGranted) 1 else 0,
        hcSteps: Long = -1L,
        hwSteps: Long = -1L,
        hcDistanceKm: Double? = null,
        hcActiveCalories: Int? = null,
        hcTotalCalories: Int? = null,
        hcAvgHeartRate: Int? = null,
        hcMaxHeartRate: Int? = null,
        hcLatestHeartRateBpm: Int? = null,
        hcRestingHeartRate: Int? = null,
        hcExerciseMinutes: Int? = null,
        hcSleepHours: Double? = null,
        hcSleepDeepMinutes: Int? = null,
        hcSleepRemMinutes: Int? = null,
        hcSleepLightMinutes: Int? = null,
        hcSleepAwakeMinutes: Int? = null,
        hcWeightKg: Double? = null,
        hcWorkouts: JSONArray? = null,
        hcDataSources: JSONArray? = null,
        hcWatchBridgeSource: String? = null,
        history7d: JSONArray? = null,
        diagnosticError: String? = null
    ): JSONObject {
        val today = LocalDate.now().toString()
        val resolvedHw = if (hwSteps >= 0L) hwSteps else if (prefs.getString("date", null) == today) prefs.getLong("daily_steps", 0L) else 0L
        val resolvedHc = if (hcSteps >= 0L) hcSteps else if (prefs.getString("hc_date", null) == today) prefs.getLong("last_hc_steps", -1L) else -1L
        return JSONObject().apply {
            put("isNativeAndroid", true)
            put("date", today)
            put("steps", steps)
            put("source", source)
            put("healthConnectAvailable", isHealthConnectAvailable())
            put("healthConnectStatus", getHealthConnectStatusString())
            put("healthConnectGranted", hcGranted)
            put("allHealthPermissionsGranted", allHealthPermissionsGranted)
            put("grantedMetricsCount", grantedMetricsCount)
            put("totalHealthPermissionsCount", HEALTH_PERMISSIONS.size)
            put("hcSteps", resolvedHc)
            put("hwSteps", resolvedHw)
            put("activityPermissionGranted", hasActivityPermission())
            put("hardwareSensorAvailable", stepSensor != null)
            put("deviceModel", "${Build.MANUFACTURER} ${Build.MODEL}")
            hcDistanceKm?.let { put("hcDistanceKm", it) }
            hcActiveCalories?.let { put("hcActiveCalories", it) }
            hcTotalCalories?.let { put("hcTotalCalories", it) }
            hcAvgHeartRate?.let { put("hcAvgHeartRate", it) }
            hcMaxHeartRate?.let { put("hcMaxHeartRate", it) }
            hcLatestHeartRateBpm?.let { put("hcLatestHeartRateBpm", it) }
            hcRestingHeartRate?.let { put("hcRestingHeartRate", it) }
            hcExerciseMinutes?.let { put("hcExerciseMinutes", it) }
            hcSleepHours?.let { put("hcSleepHours", it) }
            hcSleepDeepMinutes?.let { put("hcSleepDeepMinutes", it) }
            hcSleepRemMinutes?.let { put("hcSleepRemMinutes", it) }
            hcSleepLightMinutes?.let { put("hcSleepLightMinutes", it) }
            hcSleepAwakeMinutes?.let { put("hcSleepAwakeMinutes", it) }
            hcWeightKg?.let { put("hcWeightKg", it) }
            hcWorkouts?.let { put("hcWorkouts", it) }
            hcDataSources?.let { put("hcDataSources", it) }
            hcWatchBridgeSource?.let { put("hcWatchBridgeSource", it) }
            history7d?.let { put("history7d", it) }
            if (!diagnosticError.isNullOrBlank()) {
                put("diagnosticError", diagnosticError)
            }
        }
    }

    private fun emitToWeb(payload: JSONObject) {
        val jsonStr = payload.toString()
        activity.runOnUiThread {
            webView.evaluateJavascript(
                "(function(){var d=$jsonStr;window.dispatchEvent(new CustomEvent('nativePhoneSteps',{detail:d}));window.dispatchEvent(new CustomEvent('nativeHealthMetrics',{detail:d}));})();",
                null
            )
        }
    }

    @JavascriptInterface
    fun getStepStatusJson(): String {
        val today = LocalDate.now().toString()
        val cachedDate = prefs.getString("last_health_date", null)
        val cachedJson = if (cachedDate == today) prefs.getString("last_health_json", null) else null
        if (!cachedJson.isNullOrBlank()) {
            return cachedJson
        }
        val hwSteps = if (prefs.getString("date", null) == today) prefs.getLong("daily_steps", 0L) else 0L
        val hcSteps = if (prefs.getString("hc_date", null) == today) prefs.getLong("last_hc_steps", -1L) else -1L
        val canReadHw = hasActivityPermission() && stepSensor != null
        val hcGrantedEstimate = hcSteps >= 0L
        val finalSteps: Long
        val source: String
        if (hcGrantedEstimate) {
            finalSteps = maxOf(hcSteps, hwSteps)
            source = if (hwSteps > hcSteps) "hardware-step-counter" else "health-connect"
        } else if (canReadHw) {
            finalSteps = hwSteps
            source = "hardware-step-counter"
        } else {
            finalSteps = -1L
            source = "permission-needed"
        }
        return buildStatusJson(
            steps = finalSteps,
            source = source,
            hcGranted = hcGrantedEstimate,
            hcSteps = hcSteps,
            hwSteps = hwSteps
        ).toString()
    }

    @JavascriptInterface
    fun getHealthSummaryJson(): String = getStepStatusJson()

    @JavascriptInterface
    fun requestStepPermissions() {
        activity.runOnUiThread {
            activity.requestAllStepPermissions(fromUserTap = true)
        }
    }

    @JavascriptInterface
    fun openHealthConnectSettings() {
        activity.runOnUiThread {
            activity.openHealthConnectSettingsOrStore()
        }
    }

    @JavascriptInterface
    fun refreshStepsNow() {
        refreshStepsAsync()
    }

    @JavascriptInterface
    fun refreshHealthNow() {
        refreshStepsAsync()
    }

    @JavascriptInterface
    fun getSystemTheme(): String {
        return if (activity.isPhoneDarkMode()) "dark" else "light"
    }

    @JavascriptInterface
    fun setThemeMode(mode: String?) {
        val isDark = when (mode) {
            "dark" -> true
            "light" -> false
            else -> activity.isPhoneDarkMode()
        }
        activity.runOnUiThread {
            activity.applyThemeBars(isDark)
        }
    }

    @JavascriptInterface
    fun applyOnlineUpdate(targetUrl: String?) {
        activity.applyOnlineWebUpdate(targetUrl)
    }

    @JavascriptInterface
    fun getAppVersionJson(): String {
        return try {
            val pInfo = activity.packageManager.getPackageInfo(activity.packageName, 0)
            JSONObject().apply {
                put("versionCode", PackageInfoCompat.getLongVersionCode(pInfo))
                put("versionName", pInfo.versionName ?: "1.6.0")
                put("packageName", activity.packageName)
                put("signingScheme", "release-persistent")
                put("supportsNativeApkUpdate", true)
                put("supportsOnlineOtaUpdate", true)
            }.toString()
        } catch (_: Exception) {
            JSONObject().apply {
                put("versionCode", 104L)
                put("versionName", "1.6.0")
                put("signingScheme", "release-persistent")
                put("supportsNativeApkUpdate", true)
                put("supportsOnlineOtaUpdate", true)
            }.toString()
        }
    }

    private fun emitApkUpdateEvent(status: String, progress: Int = 0, message: String = "") {
        val payload = JSONObject().apply {
            put("status", status)
            put("progress", progress)
            if (message.isNotBlank()) put("message", message)
        }.toString()
        activity.runOnUiThread {
            webView.evaluateJavascript(
                "window.dispatchEvent(new CustomEvent('nativeApkUpdateProgress',{detail:$payload}));",
                null
            )
        }
    }

    @JavascriptInterface
    fun downloadAndInstallApkUpdate(apkUrl: String?) {
        val target = (apkUrl ?: "").trim().ifBlank {
            "https://github.com/tarang18/gymtrack/releases/download/android-latest/tribe-gymtrack-android.apk"
        }
        if (!target.startsWith("https://github.com/tarang18/gymtrack/")) {
            emitApkUpdateEvent("error", 0, "Invalid update source.")
            return
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !activity.packageManager.canRequestPackageInstalls()) {
            emitApkUpdateEvent("permission_required", 0, "Allow TRIBE to install updates in Android Settings, then tap Update Now again.")
            activity.runOnUiThread {
                try {
                    activity.startActivity(
                        Intent(
                            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:${activity.packageName}")
                        )
                    )
                } catch (_: Exception) {
                    activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(target)))
                }
            }
            return
        }

        scope.launch {
            emitApkUpdateEvent("downloading", 5, "Downloading TRIBE update...")
            val downloadedFile = withContext(Dispatchers.IO) {
                try {
                    val outDir = File(activity.cacheDir, "updates").apply { mkdirs() }
                    val outFile = File(outDir, "tribe-update.apk")
                    if (outFile.exists()) outFile.delete()
                    var currentUrl = target
                    var conn: HttpURLConnection? = null
                    for (hop in 0 until 6) {
                        val c = (URL(currentUrl).openConnection() as HttpURLConnection).apply {
                            instanceFollowRedirects = false
                            connectTimeout = 20000
                            readTimeout = 45000
                            setRequestProperty("User-Agent", "TribeGymTrack-Android")
                        }
                        val code = c.responseCode
                        if (code in 300..399) {
                            val loc = c.getHeaderField("Location")
                            c.disconnect()
                            if (loc.isNullOrBlank()) throw IllegalStateException("Empty redirect location")
                            currentUrl = URL(URL(currentUrl), loc).toString()
                            continue
                        }
                        conn = c
                        break
                    }
                    val activeConn = conn ?: throw IllegalStateException("Too many redirects")
                    try {
                        if (activeConn.responseCode !in 200..299) {
                            throw IllegalStateException("HTTP ${activeConn.responseCode}")
                        }
                        val totalBytes = activeConn.contentLengthLong
                        var readSoFar = 0L
                        var lastPct = -1
                        val buf = ByteArray(16384)
                        activeConn.inputStream.use { input ->
                            FileOutputStream(outFile).use { output ->
                                while (true) {
                                    val count = input.read(buf)
                                    if (count <= 0) break
                                    output.write(buf, 0, count)
                                    readSoFar += count
                                    if (totalBytes > 0L) {
                                        val pct = ((readSoFar * 100L) / totalBytes).toInt().coerceIn(5, 99)
                                        if (pct != lastPct && (pct - lastPct >= 5 || pct >= 99)) {
                                            lastPct = pct
                                            emitApkUpdateEvent("downloading", pct, "Downloading update ($pct%)...")
                                        }
                                    }
                                }
                            }
                        }
                        outFile
                    } finally {
                        activeConn.disconnect()
                    }
                } catch (e: Exception) {
                    emitApkUpdateEvent("error", 0, e.message?.take(100) ?: "Download failed.")
                    null
                }
            } ?: return@launch

            withContext(Dispatchers.Main) {
                try {
                    if (downloadedFile.length() < 100_000L) {
                        emitApkUpdateEvent("error", 0, "Downloaded APK appears incomplete. Try again.")
                        return@withContext
                    }
                    val sigMatch = checkDownloadedApkSignatureMatches(downloadedFile)
                    if (sigMatch == false) {
                        emitApkUpdateEvent(
                            "installing",
                            100,
                            "Legacy debug signature detected — uninstall old TRIBE app once if prompted; all future updates install in-place."
                        )
                    } else {
                        emitApkUpdateEvent("installing", 100, "Installing update in-place (keeps all data)...")
                    }
                    val uri = FileProvider.getUriForFile(
                        activity,
                        "${activity.packageName}.fileprovider",
                        downloadedFile
                    )
                    val installIntent = Intent(Intent.ACTION_VIEW).apply {
                        setDataAndType(uri, "application/vnd.android.package-archive")
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK)
                    }
                    activity.startActivity(installIntent)
                } catch (e: Exception) {
                    emitApkUpdateEvent("error", 0, e.message?.take(100) ?: "Could not launch installer.")
                }
            }
        }
    }

    @Suppress("DEPRECATION")
    private fun checkDownloadedApkSignatureMatches(apkFile: File): Boolean? {
        return try {
            val pm = activity.packageManager
            val flags = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                PackageManager.GET_SIGNING_CERTIFICATES
            } else {
                PackageManager.GET_SIGNATURES
            }
            val installedInfo = pm.getPackageInfo(activity.packageName, flags)
            val archiveInfo = pm.getPackageArchiveInfo(apkFile.absolutePath, flags) ?: return null
            val installedSigs = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                installedInfo.signingInfo?.apkContentsSigners?.map { it.toCharsString() }?.toSet()
            } else {
                installedInfo.signatures?.map { it.toCharsString() }?.toSet()
            }
            val archiveSigs = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
                archiveInfo.signingInfo?.apkContentsSigners?.map { it.toCharsString() }?.toSet()
            } else {
                archiveInfo.signatures?.map { it.toCharsString() }?.toSet()
            }
            if (installedSigs.isNullOrEmpty() || archiveSigs.isNullOrEmpty()) return null
            installedSigs == archiveSigs
        } catch (_: Exception) {
            null
        }
    }
}

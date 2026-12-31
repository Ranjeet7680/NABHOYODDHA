package com.skyroot.nabhoyoddha

import android.Manifest
import android.content.Context
import android.content.pm.ActivityInfo
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorManager
import android.os.Build
import android.os.Vibrator
import android.os.VibratorManager
import android.view.WindowManager
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback

@CapacitorPlugin(
    name = "NabhoyoddhaDevice",
    permissions = [
        Permission(
            strings = [Manifest.permission.POST_NOTIFICATIONS],
            alias = "notifications"
        )
    ]
)
class NabhoyoddhaDevicePlugin : Plugin() {

    private fun buildStatusJson(): JSObject {
        val ctx = context
        val sensorManager = ctx.getSystemService(Context.SENSOR_SERVICE) as? SensorManager
        val hasGyro = sensorManager?.getDefaultSensor(Sensor.TYPE_GYROSCOPE) != null
        val hasAccel = sensorManager?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER) != null

        val hasVibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val vm = ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
            vm?.defaultVibrator?.hasVibrator() == true
        } else {
            @Suppress("DEPRECATION")
            val v = ctx.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
            v?.hasVibrator() == true
        }

        val notifGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            ContextCompat.checkSelfPermission(
                ctx,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
        } else {
            NotificationManagerCompat.from(ctx).areNotificationsEnabled()
        }

        val metrics = ctx.resources.displayMetrics
        val act = activity
        val orientationLocked =
            act?.requestedOrientation == ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE ||
                act?.requestedOrientation == ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE

        return JSObject().apply {
            put("nativeAndroid", true)
            put("sdkInt", Build.VERSION.SDK_INT)
            put("gyroscopeAvailable", hasGyro)
            put("accelerometerAvailable", hasAccel)
            put("vibratorAvailable", hasVibrator)
            put("notificationsGranted", notifGranted)
            put("orientationLocked", orientationLocked)
            put("keepScreenOn", true)
            put("widthPx", metrics.widthPixels)
            put("heightPx", metrics.heightPixels)
            put("density", metrics.density.toDouble())
        }
    }

    @PluginMethod
    fun getDeviceStatus(call: PluginCall) {
        call.resolve(buildStatusJson())
    }

    @PluginMethod
    fun enforceLandscape(call: PluginCall) {
        val act = activity
        act?.runOnUiThread {
            act.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            act.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            (act as? MainActivity)?.reapplyImmersiveLandscape()
        }
        call.resolve(buildStatusJson())
    }

    @PluginMethod
    fun requestFlightPermissions(call: PluginCall) {
        val act = activity
        act?.runOnUiThread {
            act.requestedOrientation = ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            act.window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
            (act as? MainActivity)?.reapplyImmersiveLandscape()
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            getPermissionState("notifications") != PermissionState.GRANTED
        ) {
            requestPermissionForAlias("notifications", call, "onNotificationPermResult")
            return
        }

        call.resolve(buildStatusJson())
    }

    @PermissionCallback
    private fun onNotificationPermResult(call: PluginCall) {
        call.resolve(buildStatusJson())
    }
}

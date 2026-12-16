package com.prayer.madni

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.AudioManager
import android.media.MediaPlayer
import android.os.Build
import android.webkit.JavascriptInterface
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import org.json.JSONArray
import org.json.JSONObject

// Namaz voice alerts on Android ("<namaz> ka waqt shuru ho gaya hai"), scheduled from
// src/lib/prayerAnnounce.js through window.RhElan:
//   ringer Normal            -> play res/raw/elan_<key> in the background, no notification
//   Silent / Vibrate / DND   -> no sound, show a quiet notification instead
// Alarms are kept in SharedPreferences and re-armed after reboot / app update.
object Elan {
    private const val PREFS = "rh_elan"

    // items: [{ id, at (epoch ms), key ("fajr"…), title, body }]
    fun schedule(ctx: Context, json: String) {
        val am = ctx.getSystemService(AlarmManager::class.java)
        val prefs = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
        val old = JSONArray(prefs.getString("items", "[]"))
        for (i in 0 until old.length()) am.cancel(pending(ctx, old.getJSONObject(i)))
        prefs.edit().putString("items", json).apply()
        arm(ctx)
    }

    fun arm(ctx: Context) {
        val am = ctx.getSystemService(AlarmManager::class.java)
        val items = JSONArray(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("items", "[]"))
        val now = System.currentTimeMillis()
        for (i in 0 until items.length()) {
            val o = items.getJSONObject(i)
            val at = o.getLong("at")
            if (at <= now) continue
            val pi = pending(ctx, o)
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !am.canScheduleExactAlarms()) {
                am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi) // ponytail: inexact fallback if exact alarms revoked
            } else {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
            }
        }
    }

    private fun pending(ctx: Context, o: JSONObject): PendingIntent {
        val i = Intent(ctx, ElanReceiver::class.java)
            .putExtra("key", o.getString("key"))
            .putExtra("title", o.optString("title"))
            .putExtra("body", o.optString("body"))
        return PendingIntent.getBroadcast(
            ctx, o.getInt("id"), i,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }
}

class ElanBridge(private val ctx: Context) {
    @JavascriptInterface
    fun schedule(json: String) = Elan.schedule(ctx, json)
}

class ElanReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        val key = intent.getStringExtra("key")
        if (key == null) { // BOOT_COMPLETED / MY_PACKAGE_REPLACED
            Elan.arm(ctx)
            return
        }
        val audio = ctx.getSystemService(AudioManager::class.java)
        val nm = ctx.getSystemService(NotificationManager::class.java)
        val filter = nm.currentInterruptionFilter
        val loud = audio.ringerMode == AudioManager.RINGER_MODE_NORMAL &&
            (filter == NotificationManager.INTERRUPTION_FILTER_ALL || filter == NotificationManager.INTERRUPTION_FILTER_UNKNOWN)

        if (loud) play(ctx, audio, key) else notifySilently(ctx, nm, intent, key)
    }

    private fun play(ctx: Context, audio: AudioManager, key: String) {
        val res = ctx.resources.getIdentifier("elan_$key", "raw", ctx.packageName)
        if (res == 0) return
        val attrs = AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build()
        val mp = MediaPlayer.create(ctx, res, attrs, audio.generateAudioSessionId()) ?: return
        val done = goAsync() // keep the process + alarm wakelock alive until the clip ends
        val finish = { mp.release(); done.finish() }
        mp.setOnCompletionListener { finish() }
        mp.setOnErrorListener { _, _, _ -> finish(); true }
        mp.start()
    }

    private fun notifySilently(ctx: Context, nm: NotificationManager, intent: Intent, key: String) {
        if (!NotificationManagerCompat.from(ctx).areNotificationsEnabled()) return
        val channel = "elan_quiet"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            nm.createNotificationChannel(
                NotificationChannel(channel, "Namaz Waqt", NotificationManager.IMPORTANCE_DEFAULT).apply {
                    setSound(null, null)
                }
            )
        }
        val open = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName)?.let {
            PendingIntent.getActivity(ctx, 0, it, PendingIntent.FLAG_IMMUTABLE)
        }
        val n = NotificationCompat.Builder(ctx, channel)
            .setSmallIcon(ctx.applicationInfo.icon)
            .setContentTitle(intent.getStringExtra("title"))
            .setContentText(intent.getStringExtra("body"))
            .setSilent(true)
            .setAutoCancel(true)
            .setContentIntent(open)
            .build()
        nm.notify("elan".hashCode() + key.hashCode(), n)
    }
}

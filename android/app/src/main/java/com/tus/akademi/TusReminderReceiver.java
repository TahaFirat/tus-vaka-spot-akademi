package com.tus.akademi;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;

import androidx.core.app.NotificationCompat;

public class TusReminderReceiver extends BroadcastReceiver {
    public static final String CHANNEL_ID = "tus_daily_reminder";
    public static final int NOTIFICATION_ID = 4109;

    @Override
    public void onReceive(Context context, Intent intent) {
        int daysLeft = intent.getIntExtra("daysLeft", 120);
        int dailyTarget = intent.getIntExtra("dailyTarget", 40);

        NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel ch = new NotificationChannel(
                CHANNEL_ID,
                "Günlük TUS Çalışma Hatırlatıcısı",
                NotificationManager.IMPORTANCE_DEFAULT
            );
            ch.setDescription("Günlük vaka ve altın spot hedef hatırlatmaları");
            nm.createNotificationChannel(ch);
        }

        Intent openIntent = new Intent(context, MainActivity.class);
        openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent pi = PendingIntent.getActivity(
            context,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE
        );

        String title = "TUS Vaka & Spot Akademi";
        String body = "TUS'a " + Math.max(0, daysLeft) + " gün kaldı • Bugünkü " + Math.max(10, dailyTarget) + " soruluk hedefine başlamaya hazır mısın?";

        NotificationCompat.Builder builder = new NotificationCompat.Builder(context, CHANNEL_ID)
            .setSmallIcon(R.mipmap.ic_launcher)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_DEFAULT)
            .setAutoCancel(true)
            .setContentIntent(pi);

        try {
            nm.notify(NOTIFICATION_ID, builder.build());
        } catch (SecurityException ignored) {
            // Ignored if Android 13+ notification permission was not granted
        }
    }
}

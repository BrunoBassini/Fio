package app.fiodameada.teste;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.Bundle;
import android.os.PowerManager;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Marca, toca e anota. Nada aqui usa internet. */
final class Aviso {
  static final String TOCA = "toca", FIZ = "fiz", MAIS = "mais10", CANAL = "fotos", CANAL_FIO = "fio2";
  static final int FOTO = 1, FIO = 2;
  static final int LIMA = 0xFFC7F249, PAPEL = 0xFFECE6D8, CINZA = 0xFF55565C, PREGADOR = 0xFFC9B08A, TERRA = 0xFFE09F5C, FUNDO = 0xFF111215;

  private Aviso() {}

  static SharedPreferences guarda(Context c) { return c.getSharedPreferences("teste", Context.MODE_PRIVATE); }
  static String hora(long ms, boolean seg) { return new SimpleDateFormat(seg ? "HH:mm:ss" : "HH:mm", new Locale("pt", "BR")).format(new Date(ms)); }

  static void anota(Context c, String linha) {
    String velho = guarda(c).getString("diario", "");
    String[] l = velho.isEmpty() ? new String[0] : velho.split("\n");
    StringBuilder s = new StringBuilder(linha);
    for (int i = 0; i < Math.min(l.length, 19); i++) s.append('\n').append(l[i]);
    guarda(c).edit().putString("diario", s.toString()).commit();
  }

  static void canais(Context c) {
    NotificationManager nm = c.getSystemService(NotificationManager.class);
    NotificationChannel f = new NotificationChannel(CANAL, "Fotos na hora", NotificationManager.IMPORTANCE_HIGH);
    f.setDescription("Quando chega a hora de uma foto"); f.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); f.enableVibration(true); f.setVibrationPattern(new long[] {0, 60, 90, 60});
    NotificationChannel g = new NotificationChannel(CANAL_FIO, "O fio do dia", NotificationManager.IMPORTANCE_DEFAULT); // sem som, mas não "silencioso": o silencioso some da tela bloqueada
    g.setSound(null, null); g.enableVibration(false);
    g.setDescription("O fio fixo na tela bloqueada, sem som"); g.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); g.setShowBadge(false);
    nm.createNotificationChannel(f); nm.createNotificationChannel(g);
  }

  private static PendingIntent pi(Context c, String acao, int cod, long marcado) {
    Intent i = new Intent(c, Toca.class).setAction(acao).putExtra("marcado", marcado).putExtra("cod", cod);
    return PendingIntent.getBroadcast(c, cod, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
  }

  static boolean horaCerta(Context c) { return Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms(); }
  static boolean notifica(Context c) { return c.getSystemService(NotificationManager.class).areNotificationsEnabled(); }
  static boolean bateriaLivre(Context c) { return c.getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(c.getPackageName()); }

  /** cod: um número por aviso, pra um não apagar o outro. Fica guardado pra sobreviver a desligar o celular. */
  static void marca(Context c, int cod, long quando) {
    AlarmManager am = c.getSystemService(AlarmManager.class);
    PendingIntent p = pi(c, TOCA, cod, quando);
    if (horaCerta(c)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quando, p);
    else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, quando, p);
    guarda(c).edit().putLong("m" + cod, quando).commit();
  }

  /** A foto do aviso: papel, cor da área, o emoji e o pregador. */
  static Bitmap foto(String emoji, int cor) {
    int n = 256; Bitmap b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888); Canvas k = new Canvas(b); Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    k.rotate(-3, n / 2f, n / 2f);
    p.setColor(PAPEL); k.drawRoundRect(new RectF(34, 38, 222, 244), 20, 20, p);
    p.setColor(cor); k.drawRoundRect(new RectF(48, 52, 208, 200), 12, 12, p);
    p.setTextSize(104); p.setTextAlign(Paint.Align.CENTER); k.drawText(emoji, 128, 164, p);
    p.setColor(PREGADOR); k.drawRoundRect(new RectF(117, 8, 139, 68), 7, 7, p); p.setColor(0xFF6B5C44); k.drawRect(117, 34, 139, 40, p);
    return b;
  }

  static void mostra(Context c, long marcado, long tocou) {
    canais(c); long dif = Math.max(0, (tocou - marcado) / 1000);
    PendingIntent abre = PendingIntent.getActivity(c, 90, new Intent(c, Tela.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    Notification.Builder n = new Notification.Builder(c, CANAL).setSmallIcon(R.drawable.novelo_aviso).setColor(LIMA)
        .setContentTitle("Foto de teste").setContentText(hora(marcado, false) + (dif < 5 ? ", na hora certa" : ", " + dif + " s depois"))
        .setLargeIcon(Icon.createWithBitmap(foto("☕", TERRA))).setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PUBLIC)
        .setWhen(marcado).setShowWhen(true).setContentIntent(abre).setAutoCancel(true);
    n.addAction(new Notification.Action.Builder(null, "Fiz", pi(c, FIZ, 80, marcado)).build());
    n.addAction(new Notification.Action.Builder(null, "+10 min", pi(c, MAIS, 81, marcado)).build());
    c.getSystemService(NotificationManager.class).notify(FOTO, n.build());
  }

  /** O fio fixo: o novelo anda na linha do dia. No Android 16 em diante ele pode subir pro topo da tela bloqueada. */
  static void fio(Context c, boolean liga) {
    NotificationManager nm = c.getSystemService(NotificationManager.class);
    guarda(c).edit().putBoolean("fio", liga).commit();
    if (!liga) { nm.cancel(FIO); return; }
    canais(c);
    PendingIntent abre = PendingIntent.getActivity(c, 90, new Intent(c, Tela.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    Notification.Builder n = new Notification.Builder(c, CANAL_FIO).setSmallIcon(R.drawable.novelo_aviso).setColor(LIMA).setContentTitle("Café").setContentText("depois, passeio às 17h")
        .setLargeIcon(Icon.createWithBitmap(foto("☕", TERRA))).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false).setVisibility(Notification.VISIBILITY_PUBLIC).setCategory(Notification.CATEGORY_PROGRESS).setContentIntent(abre);
    if (Build.VERSION.SDK_INT >= 36) {
      Notification.ProgressStyle s = new Notification.ProgressStyle();
      s.addProgressSegment(new Notification.ProgressStyle.Segment(40).setColor(LIMA)); s.addProgressSegment(new Notification.ProgressStyle.Segment(60).setColor(CINZA));
      s.addProgressPoint(new Notification.ProgressStyle.Point(20).setColor(LIMA)); s.addProgressPoint(new Notification.ProgressStyle.Point(72).setColor(PAPEL));
      s.setProgress(40).setStyledByProgress(false).setProgressTrackerIcon(Icon.createWithResource(c, R.drawable.novelo));
      n.setStyle(s);
      Bundle b = new Bundle(); b.putBoolean("android.requestPromotedOngoing", true); n.addExtras(b); n.setShortCriticalText("Café");
    } else n.setProgress(100, 40, false);
    nm.notify(FIO, n.build());
  }
}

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
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Marca, toca e anota. Nada aqui usa internet. */
final class Aviso {
  static final String TOCA = "toca", FIZ = "fiz", MAIS = "mais10", ANDA = "anda", SAIU = "saiu", CANAL = "fotos", CANAL_FIO = "fio2";
  static final int FOTO = 1, FIO = 2, FIO_TOPO = 3, CAPA_FOTOS = 4, CAPA_FIO = 5;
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

  /** O que ainda vai tocar, pra pessoa ver que tá marcado. */
  static String espera(Context c) {
    java.util.TreeSet<Long> t = new java.util.TreeSet<>(); long ag = System.currentTimeMillis(); for (java.util.Map.Entry<String, ?> e : guarda(c).getAll().entrySet()) if (e.getKey().matches("m\\d+") && (Long) e.getValue() > ag) t.add((Long) e.getValue());
    java.util.Calendar h = java.util.Calendar.getInstance(), q = java.util.Calendar.getInstance(); StringBuilder s = new StringBuilder(); for (long x : t) { q.setTimeInMillis(x); if (s.length() > 0) s.append(", "); s.append(hora(x, false)); if (q.get(java.util.Calendar.DAY_OF_YEAR) != h.get(java.util.Calendar.DAY_OF_YEAR)) s.append(" de amanhã"); } return s.toString();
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
    Notification.Builder n = new Notification.Builder(c, CANAL).setGroup("fotos").setSmallIcon(R.drawable.novelo_aviso).setColor(LIMA)
        .setContentTitle("Foto de teste").setContentText(hora(marcado, false) + (dif < 5 ? ", na hora certa" : ", " + dif + " s depois"))
        .setLargeIcon(Icon.createWithBitmap(foto("☕", TERRA))).setCategory(Notification.CATEGORY_REMINDER).setVisibility(Notification.VISIBILITY_PUBLIC)
        .setWhen(marcado).setShowWhen(true).setContentIntent(abre).setAutoCancel(true);
    n.addAction(new Notification.Action.Builder(null, "Fiz", pi(c, FIZ, 80, marcado)).build());
    n.addAction(new Notification.Action.Builder(null, "+10 min", pi(c, MAIS, 81, marcado)).build());
    n.setDeleteIntent(pi(c, SAIU, 83, marcado)); capa(c, CAPA_FOTOS, "fotos", CANAL); c.getSystemService(NotificationManager.class).notify(FOTO, n.build());
  }
  /** Tira a foto e a capa dela, senão a capa fica sozinha na cortina. */
  static void tira(Context c) { NotificationManager nm = c.getSystemService(NotificationManager.class); nm.cancel(FOTO); nm.cancel(CAPA_FOTOS); }

  /** O Android 17 junta sozinho os avisos soltos do mesmo app num monte só, e aí some o desenho e some o Fiz.
   *  Com cada tipo no seu grupo, e cada grupo com sua capa, ele deixa como tá. A capa não aparece nem toca. */
  private static void capa(Context c, int id, String grupo, String canal) {
    c.getSystemService(NotificationManager.class).notify(id, new Notification.Builder(c, canal).setSmallIcon(R.drawable.novelo_aviso).setColor(LIMA).setContentTitle("fio").setGroup(grupo).setGroupSummary(true)
        .setGroupAlertBehavior(Notification.GROUP_ALERT_CHILDREN).setOnlyAlertOnce(true).setShowWhen(false).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PUBLIC).build());
  }

  private static Notification.Builder base(Context c, int i) {
    PendingIntent abre = PendingIntent.getActivity(c, 90, new Intent(c, Tela.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    return new Notification.Builder(c, CANAL_FIO).setSmallIcon(R.drawable.novelo_aviso).setColor(LIMA).setContentTitle(Desenho.NOME[i]).setContentText(depois(i)).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false)
        .setVisibility(Notification.VISIBILITY_PUBLIC).setCategory(Notification.CATEGORY_PROGRESS).setContentIntent(abre).addAction(new Notification.Action.Builder(null, "Fiz", pi(c, ANDA, 82, 0)).build());
  }
  static String depois(int i) { int p = Desenho.depois(i); return "depois, " + Desenho.NOME[p].toLowerCase(new Locale("pt", "BR")) + " às " + Desenho.HORA[p]; }

  /** O fio fixo tem dois jeitos, pra escolher no celular: desenhado por nós, ou a linha padrão do Android (que ganha o topo). */
  static void fio(Context c) {
    NotificationManager nm = c.getSystemService(NotificationManager.class); SharedPreferences g = guarda(c); int i = g.getInt("foto", 0); canais(c);
    if (g.getBoolean("desenhado", false)) {
      RemoteViews a = new RemoteViews(c.getPackageName(), R.layout.fio_aberto), f = new RemoteViews(c.getPackageName(), R.layout.fio_fechado); String fala = "Agora, " + Desenho.NOME[i] + ". " + depois(i);
      a.setImageViewBitmap(R.id.desenho, Desenho.aberto(c, i)); a.setContentDescription(R.id.desenho, fala); a.setTextViewText(R.id.depois, depois(i));
      f.setImageViewBitmap(R.id.desenho, Desenho.fechado(c, i)); f.setTextViewText(R.id.nome, Desenho.NOME[i]); f.setTextViewText(R.id.depois, Desenho.HORA[Desenho.depois(i)] + " " + Desenho.NOME[Desenho.depois(i)].toLowerCase(new Locale("pt", "BR")));
      capa(c, CAPA_FIO, "fio", CANAL_FIO); nm.notify(FIO, base(c, i).setGroup("fio").setStyle(new Notification.DecoratedCustomViewStyle()).setCustomContentView(f).setCustomBigContentView(a).build());
    } else { nm.cancel(FIO); nm.cancel(CAPA_FIO); }
    if (g.getBoolean("topo", false)) {
      Notification.Builder n = base(c, i).setLargeIcon(Icon.createWithBitmap(foto(Desenho.EMOJI[i], Desenho.COR[i]))); int anda = 40, ant = (i + Desenho.NOME.length - 1) % Desenho.NOME.length;
      if (Build.VERSION.SDK_INT >= 36) {
        Notification.ProgressStyle s = new Notification.ProgressStyle().addProgressSegment(new Notification.ProgressStyle.Segment(anda).setColor(LIMA)).addProgressSegment(new Notification.ProgressStyle.Segment(100 - anda).setColor(CINZA)).setProgress(anda).setStyledByProgress(false)
            .setProgressTrackerIcon(Icon.createWithResource(c, R.drawable.novelo)).setProgressStartIcon(Icon.createWithBitmap(Desenho.mini(ant, false))).setProgressEndIcon(Icon.createWithBitmap(Desenho.mini(Desenho.depois(i), true)));
        Bundle b = new Bundle(); b.putBoolean("android.requestPromotedOngoing", true); n.setStyle(s).addExtras(b).setShortCriticalText(Desenho.NOME[i]);
      } else n.setProgress(100, anda, false);
      nm.notify(FIO_TOPO, n.build());
    } else nm.cancel(FIO_TOPO);
  }
  /** Bancada: várias caras do fio no topo, uma do lado da outra, só pra olhar e escolher. */
  static void caras(Context c, int quais) {
    canais(c); NotificationManager nm = c.getSystemService(NotificationManager.class); int i = 0; if (Build.VERSION.SDK_INT < 36) return; Bundle b = new Bundle(); b.putBoolean("android.requestPromotedOngoing", true);
    int escuro = 0xFF8FB02F;
    for (int q = 1; q <= 5; q++) { nm.cancel(20 + q); if ((quais & (1 << q)) == 0) continue;
      Notification.Builder n = base(c, i).setContentTitle(Desenho.NOME[i] + " " + q).addExtras(b).setShortCriticalText(Desenho.NOME[i]).setLargeIcon(Icon.createWithBitmap(q == 3 ? foto(Desenho.EMOJI[i], Desenho.COR[i]) : Desenho.canto(c, i, q == 2 || q == 5)));
      if (q >= 3) { Notification.ProgressStyle s = new Notification.ProgressStyle().setProgress(400).setStyledByProgress(false).setProgressTrackerIcon(Icon.createWithResource(c, R.drawable.novelo));
        int m = q == 4 ? 20 : 40; for (int k = 0; k < m; k++) s.addProgressSegment(new Notification.ProgressStyle.Segment(1000 / m).setColor(k * 1000 / m < 400 ? (q == 4 ? LIMA : k % 2 == 0 ? LIMA : escuro) : k % 2 == 0 || q == 4 ? CINZA : 0xFF77787F));
        if (q != 5) s.setProgressStartIcon(Icon.createWithBitmap(Desenho.mini(3, false))).setProgressEndIcon(Icon.createWithBitmap(Desenho.mini(1, true))); n.setStyle(s); }
      nm.notify(20 + q, n.build()); }
  }
  static void liga(Context c, String qual) { SharedPreferences g = guarda(c); g.edit().putBoolean(qual, !g.getBoolean(qual, false)).commit(); fio(c); }
}

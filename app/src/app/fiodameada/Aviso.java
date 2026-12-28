package app.fiodameada;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.graphics.drawable.Icon;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.os.Build;
import android.os.Bundle;
import android.service.notification.StatusBarNotification;
import android.widget.RemoteViews;
import org.json.JSONArray;
import org.json.JSONObject;

/** O que aparece na cortina e na tela bloqueada. Quando toca: o fio aberto, com a foto grande e os botões. O dia todo: o fio no topo, sem som. */
final class Aviso {
  private static final String FOTOS = "fotos", FIO = "fio", TIMER = "timer", FOGO = "fogo"; private static final int TOCOU = 1, TOPO = 2, CAPA = 3, CAPA_TIMER = 4;
  private Aviso() {}

  static void canais(Context c) {
    NotificationManager nm = c.getSystemService(NotificationManager.class); long[] leve = {0, 60, 90, 60};
    canal(nm, FOTOS, "Na hora da foto", "Quando chega a hora de uma foto, de sair ou de um lembrete", NotificationManager.IMPORTANCE_HIGH, leve);
    canal(nm, TIMER, "Timer", "Quando um timer acaba", NotificationManager.IMPORTANCE_HIGH, new long[] {0, 200, 100, 200});
    NotificationChannel g = new NotificationChannel(FOGO, "Panela no fogo", NotificationManager.IMPORTANCE_HIGH); g.setDescription("Toca até tu dizer que tirou"); g.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); g.enableVibration(true); g.setVibrationPattern(new long[] {0, 300, 120, 300, 120, 500});
    g.setSound(RingtoneManager.getDefaultUri(RingtoneManager.TYPE_ALARM), new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()); nm.createNotificationChannel(g);
    NotificationChannel f = new NotificationChannel(FIO, "O fio no topo", NotificationManager.IMPORTANCE_DEFAULT); f.setDescription("O agora e o que vem, o dia todo, sem som"); f.setSound(null, null); f.enableVibration(false); f.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); f.setShowBadge(false); nm.createNotificationChannel(f); // sem som, mas não "silencioso": o silencioso some da tela bloqueada
  }
  private static void canal(NotificationManager nm, String id, String nome, String diz, int forca, long[] treme) { NotificationChannel f = new NotificationChannel(id, nome, forca); f.setDescription(diz); f.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC); f.enableVibration(true); f.setVibrationPattern(treme); nm.createNotificationChannel(f); }

  static boolean pode(Context c) { return c.getSystemService(NotificationManager.class).areNotificationsEnabled(); }
  private static String etiqueta(String p, String d) { return p + "|" + d; }

  static void toca(Context c, Plano p, JSONObject a, long agora) {
    if (!pode(c)) return; canais(c); String t = a.optString("t"), pid = a.optString("p"), dia = a.optString("d"), ti = a.optString("ti"), tx = a.optString("tx"); long em = a.optLong("em"); boolean timer = "timer".equals(t), fogo = a.optBoolean("fogo");
    Foto x = timer || "lembrete".equals(t) ? null : p.foto(pid, dia); if (x == null) x = new Foto(a.optString("e").isEmpty() ? "⏱️" : a.optString("e"), a.optString("n"), Foto.cor(a.optString("c")), Plano.hora(em));
    Cena q = Cena.de(p, x, em); if (timer && agora - em > 2 * Plano.MIN) tx = tx + ", às " + Plano.hora(em);
    RemoteViews g = new RemoteViews(c.getPackageName(), R.layout.fio_aberto), f = new RemoteViews(c.getPackageName(), R.layout.fio_fechado); String fala = (timer ? ti + "  ·  " : "") + tx;
    g.setImageViewBitmap(R.id.desenho, Desenho.aberto(c, q)); g.setContentDescription(R.id.desenho, ti); g.setTextViewText(R.id.depois, fala); f.setImageViewBitmap(R.id.desenho, Desenho.fechado(c, q)); f.setTextViewText(R.id.nome, ti); f.setTextViewText(R.id.depois, tx);
    String canal = fogo ? FOGO : timer ? TIMER : FOTOS, tag = etiqueta(pid, dia);
    long fica = a.has("some") ? a.optLong("some") : timer || "lembrete".equals(t) || x.ate <= agora ? 0 : Math.max(10 * Plano.MIN, x.ate - agora); // passou da hora: o aviso vai embora sozinho, sem cobrar
    Bundle tipo = new Bundle(); tipo.putString("fioTipo", t); tipo.putLong("fioEm", em); tipo.putLong("fioSome", fica > 0 ? agora + fica : 0);
    Notification.Builder n = new Notification.Builder(c, canal).setGroup(timer ? "timer" : "fotos").setSmallIcon(R.drawable.novelo_aviso).setColor(Desenho.LIMA).setContentTitle(ti).setContentText(tx).setCategory(fogo ? Notification.CATEGORY_ALARM : Notification.CATEGORY_REMINDER)
        .setVisibility(p.priv ? Notification.VISIBILITY_PRIVATE : Notification.VISIBILITY_PUBLIC).setWhen(em).setShowWhen(true).setContentIntent(Plano.abre(c, pid)).setAutoCancel(true).addExtras(tipo).setStyle(new Notification.DecoratedCustomViewStyle()).setCustomContentView(f).setCustomBigContentView(g);
    if (p.priv) n.setPublicVersion(new Notification.Builder(c, canal).setSmallIcon(R.drawable.novelo_aviso).setColor(Desenho.LIMA).setContentTitle("fio").setContentText("chegou a hora de uma coisa").build());
    JSONArray b = a.optJSONArray("bts"); for (int i = 0; b != null && i < b.length() && i < 3; i++) { JSONObject y = b.optJSONObject(i); if (y != null) n.addAction(new Notification.Action.Builder(null, y.optString("t"), Plano.pi(c, "responde", tag + "/" + y.optString("a"), a)).build()); }
    if (fica > 0) n.setTimeoutAfter(fica);
    if (!fogo) for (StatusBarNotification s : c.getSystemService(NotificationManager.class).getActiveNotifications()) if (FOGO.equals(s.getNotification().getChannelId())) n.setGroupAlertBehavior(Notification.GROUP_ALERT_SUMMARY); // tem panela tocando: este chega calado, pra não calar a panela
    Notification pronto = n.build(); if (fogo) pronto.flags |= Notification.FLAG_INSISTENT; // panela: toca até responder
    NotificationManager nm = c.getSystemService(NotificationManager.class);
    if ("foto".equals(t)) for (StatusBarNotification s : nm.getActiveNotifications()) if (s.getId() == TOCOU && "foto".equals(s.getNotification().extras.getString("fioTipo")) && s.getNotification().extras.getLong("fioEm") < em - 5 * Plano.MIN) nm.cancel(s.getTag(), TOCOU); // chegou a próxima: a que ficou sem resposta sai da cortina, sem cobrar (no app ela continua lá)
    capa(c, timer, tag, fica > 0 ? agora + fica : 0, agora); nm.notify(tag, TOCOU, pronto);
  }
  /** O Android 17 junta sozinho os avisos soltos do mesmo app num monte só, e aí some o desenho e some o Fiz. Com o grupo e a capa dele, fica cada um no seu. A capa não aparece nem toca, e vai embora logo depois do último aviso dela: sozinha na cortina, ela vira um "fio" vazio. */
  private static void capa(Context c, boolean timer, String tag, long some, long agora) {
    NotificationManager nm = c.getSystemService(NotificationManager.class); String g = timer ? "timer" : "fotos";
    for (StatusBarNotification s : nm.getActiveNotifications()) if (s.getId() == TOCOU && !tag.equals(s.getTag()) && g.equals(s.getNotification().getGroup())) { long y = s.getNotification().extras.getLong("fioSome"); some = some == 0 || y == 0 ? 0 : Math.max(some, y); }
    Notification.Builder n = new Notification.Builder(c, timer ? TIMER : FOTOS).setSmallIcon(R.drawable.novelo_aviso).setColor(Desenho.LIMA).setContentTitle("fio").setGroup(timer ? "timer" : "fotos").setGroupSummary(true).setGroupAlertBehavior(Notification.GROUP_ALERT_CHILDREN).setOnlyAlertOnce(true).setShowWhen(false).setAutoCancel(true).setVisibility(Notification.VISIBILITY_PUBLIC); if (some > 0) n.setTimeoutAfter(some - agora + 3000); nm.notify(timer ? CAPA_TIMER : CAPA, n.build());
  }

  static void tira(Context c, String p, String d) { NotificationManager nm = c.getSystemService(NotificationManager.class); nm.cancel(etiqueta(p, d), TOCOU); semCapa(nm, etiqueta(p, d)); }
  private static void semCapa(NotificationManager nm, String menos) {
    boolean fotos = false, timer = false; for (StatusBarNotification s : nm.getActiveNotifications()) if (s.getId() == TOCOU && !menos.equals(s.getTag())) { if ("timer".equals(s.getNotification().getGroup())) timer = true; else fotos = true; } if (!fotos) nm.cancel(CAPA); if (!timer) nm.cancel(CAPA_TIMER);
  }

  /** Capa que ficou sem aviso nenhum embaixo: sai. A recém-posta não conta, porque o aviso dela ainda tá chegando. */
  private static void varre(NotificationManager nm) {
    boolean fotos = false, timer = false, capaF = false, capaT = false; long agora = System.currentTimeMillis();
    for (StatusBarNotification s : nm.getActiveNotifications()) { boolean velha = agora - s.getPostTime() > 4000; if (s.getId() == TOCOU) { if ("timer".equals(s.getNotification().getGroup())) timer = true; else fotos = true; } else if (s.getId() == CAPA) capaF = velha; else if (s.getId() == CAPA_TIMER) capaT = velha; }
    if (capaF && !fotos) nm.cancel(CAPA); if (capaT && !timer) nm.cancel(CAPA_TIMER);
  }

  /** Respondeu na tela, mudou de hora ou saiu do dia: o aviso que tinha ficado na cortina sai junto. */
  static void limpa(Context c, Plano p, boolean daTela) {
    NotificationManager nm = c.getSystemService(NotificationManager.class); long agora = System.currentTimeMillis(); boolean tirou = false;
    for (StatusBarNotification s : nm.getActiveNotifications()) { if (s.getId() != TOCOU || s.getTag() == null) continue; int i = s.getTag().lastIndexOf('|'); if (i < 0) continue; String pid = s.getTag().substring(0, i), d = s.getTag().substring(i + 1); if (pid.startsWith("lem-") && p.foto(pid, d) == null) continue;
      boolean sai; if (pid.startsWith("timer-")) sai = daTela && !p.tocando.contains(pid.substring(6)); else { Foto x = p.foto(pid, d); sai = x == null || x.respondida() && !"rolando".equals(x.s) || "foto".equals(s.getNotification().extras.getString("fioTipo")) && x.em > agora + Plano.MIN; }
      if (sai) { nm.cancel(s.getTag(), TOCOU); tirou = true; } }
    if (tirou) semCapa(nm, "");
  }

  /** O fio no topo. A barra do Android não curva, então ela não entra: o nosso fio vai desenhado no canto. */
  static void topo(Context c, Plano p) {
    NotificationManager nm = c.getSystemService(NotificationManager.class); varre(nm); long t = System.currentTimeMillis(); boolean pode = p.topo && pode(c); Cena q = pode ? Cena.agora(p, t) : null; JSONObject r = pode ? p.deitado(t) : null;
    if (r != null && (q == null || !q.quente && (!q.veio || q.meio == q.rola && !("fechei".equals(q.meio.botao) && t >= q.meio.ate - 5 * Plano.MIN)))) { rede(c, p, r, nm); return; } if (q == null) { nm.cancel(TOPO); return; }
    Foto m = q.meio; boolean rola = m == q.rola; String chave = m.p + "|" + m.d + "|" + (q.quente ? "q" : q.veio ? 1 : 0); if (chave.equals(Plano.guarda(c).getString("topoFora", ""))) return; // empurrou pro lado: volta só na próxima foto
    canais(c); String[] fala = q.fala(p); String nota = anotou(c, p);
    Notification.Builder n = new Notification.Builder(c, FIO).setSmallIcon(R.drawable.novelo_aviso).setColor(q.tom() == 2 ? Desenho.TERRA : q.tom() == 1 ? Desenho.ROXO : Desenho.LIMA).setContentTitle(fala[0]).setContentText(nota.isEmpty() ? fala[1] : nota).setLargeIcon(Icon.createWithBitmap(Desenho.canto(c, q))).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false)
        .setVisibility(p.priv ? Notification.VISIBILITY_PRIVATE : Notification.VISIBILITY_PUBLIC).setCategory(Notification.CATEGORY_STATUS).setContentIntent(Plano.abre(c, m.p)).setDeleteIntent(Plano.pi(c, "sumiu", "topo/" + chave, null));
    boolean sai = q.quente && !m.botaoQ.isEmpty(); String bt = sai ? m.botaoQ : m.botao, btTxt = sai ? m.botaoQTxt : m.botaoTxt; if (!bt.isEmpty() && (sai || rola ? t >= m.ate - 5 * Plano.MIN && "fechei".equals(m.botao) : q.veio || q.quente && t >= m.em)) { JSONObject a = new JSONObject(); try { a.put("p", m.p).put("d", m.d); } catch (org.json.JSONException e) { return; } n.addAction(new Notification.Action.Builder(null, btTxt, Plano.pi(c, "responde", "topo/" + m.p + "|" + m.d + "/" + bt, a)).build()); } // foto que ainda não chegou não tem botão: não dá pra marcar sem querer
    n.addAction(anota(c, p));
    if (Build.VERSION.SDK_INT >= 36) { Bundle b = new Bundle(); b.putBoolean("android.requestPromotedOngoing", true); n.addExtras(b).setShortCriticalText(q.quente && q.min() > 0 ? q.min() + " min" : m.sair() ? (q.veio ? "Sair" : m.h) : m.n.length() > 7 ? m.n.split(" ")[0] : m.n); }
    nm.notify(TOPO, n.build());
  }
  /** Só respira: a rede no topo, com o novelo dentro. Sem som e sem botão, que ela não pede nada. Ninguém acorda o celular pra trocar a frase: ela troca quando ele já tá acordado. */
  private static void rede(Context c, Plano p, JSONObject r, NotificationManager nm) {
    JSONObject o = p.rede(); String chave = "rede|" + o.optLong("ate"); if (chave.equals(Plano.guarda(c).getString("topoFora", ""))) return; canais(c); boolean roxo = o.optBoolean("roxo");
    Notification.Builder n = new Notification.Builder(c, FIO).setSmallIcon(R.drawable.novelo_aviso).setColor(roxo ? Desenho.ROXO : Desenho.LIMA).setContentTitle(r.optString("ti")).setContentText(anotou(c, p).isEmpty() ? o.optString("tx") : anotou(c, p)).setLargeIcon(Icon.createWithBitmap(Desenho.rede(c, r, roxo))).setOngoing(true).setOnlyAlertOnce(true).setShowWhen(false)
        .setVisibility(p.priv ? Notification.VISIBILITY_PRIVATE : Notification.VISIBILITY_PUBLIC).setCategory(Notification.CATEGORY_STATUS).setContentIntent(Plano.abre(c, "")).setDeleteIntent(Plano.pi(c, "sumiu", "topo/" + chave, null)).addAction(anota(c, p));
    if (Build.VERSION.SDK_INT >= 36) { Bundle b = new Bundle(); b.putBoolean("android.requestPromotedOngoing", true); n.addExtras(b).setShortCriticalText(o.optString("ch", "respira")); }
    nm.notify(TOPO, n.build());
  }
  /** Anota aí: um campo na própria notificação. Lembrou de algo no meio de outra coisa, escreve ali e cai no cesto. */
  private static Notification.Action anota(Context c, Plano p) {
    String[] f = p.frase("anota"); android.app.PendingIntent pi = android.app.PendingIntent.getBroadcast(c, 0, new android.content.Intent(c, Toca.class).setAction("anota").setData(android.net.Uri.fromParts("fio", "anota", null)), android.app.PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? android.app.PendingIntent.FLAG_MUTABLE : 0)); // o texto digitado vem dentro dele: por isso pode mudar
    return new Notification.Action.Builder(null, f[0], pi).addRemoteInput(new android.app.RemoteInput.Builder("anota").setLabel(f[1]).build()).setAllowGeneratedReplies(false).build();
  }
  private static String anotou(Context c, Plano p) { String x = Plano.anotou(c); return x.isEmpty() ? "" : p.priv ? p.frase("guardou")[1] : p.frase("guardou")[0].replace("{N}", x); }
  static void sumiu(Context c, String chave) { Plano.guarda(c).edit().putString("topoFora", chave).commit(); }
}

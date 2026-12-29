package app.fiodameada;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.res.Configuration;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.View;
import android.widget.RemoteViews;
import org.json.JSONException;
import org.json.JSONObject;

/** O fio do dia na tela inicial. É o mesmo do topo, maior: muda na mesma hora que ele, então não acorda o celular nem gasta nada a mais. */
public class Varal extends AppWidgetProvider {
  @Override public void onUpdate(Context c, AppWidgetManager g, int[] ids) { muda(c, Plano.le(c)); }
  @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager g, int id, Bundle o) { muda(c, Plano.le(c)); }

  static void muda(Context c, Plano p) {
    AppWidgetManager g = AppWidgetManager.getInstance(c); if (g == null) return;
    for (int id : g.getAppWidgetIds(new ComponentName(c, Varal.class))) { Bundle o = g.getAppWidgetOptions(id); int w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT); g.updateAppWidget(id, monta(c, p, w < 100 ? 330 : Math.min(w, 700), h < 60 ? 190 : Math.min(h, 500))); }
  }
  private static RemoteViews monta(Context c0, Plano p, int w, int h) {
    Configuration k = new Configuration(c0.getResources().getConfiguration()); k.uiMode = k.uiMode & ~Configuration.UI_MODE_NIGHT_MASK | Configuration.UI_MODE_NIGHT_YES; Context c = c0.createConfigurationContext(k); // o cartão é sempre escuro
    RemoteViews v = new RemoteViews(c0.getPackageName(), R.layout.varal); long t = System.currentTimeMillis(); Cena q = Cena.agora(p, t); JSONObject r = p.deitado(t); String nota = Aviso.anotou(c0, p), ti, tx, bt = "", btTxt = "", bt2 = "", bt2Txt = ""; boolean conta = false, para = false; long base = 0; boolean rede = r != null && Cena.deita(q, t), baixo = h < 150; // baixinho: some a segunda linha, pra foto caber
    int hd = Math.max(44, h - 14 - 23 - (baixo ? 0 : 20) - 6 - (rede ? 8 : 58));
    if (rede) { ti = r.optString("ti"); tx = p.rede().optString("tx"); v.setImageViewBitmap(R.id.desenho, Desenho.redeLarga(c, r, p.rede().optBoolean("roxo"), w, hd)); }
    else if (q == null) { String[] f = fim(p, t); ti = f[0]; tx = f[1]; v.setImageViewBitmap(R.id.desenho, Desenho.vazio(c, w, hd)); }
    else { Foto m = q.meio; String[] f = q.fala(p); ti = f[0]; tx = f[1]; v.setImageViewBitmap(R.id.desenho, Desenho.varal(c, q, w, hd)); String[][] b = q.botoes(t); if (b.length > 0) { bt = b[0][0]; btTxt = b[0][1]; } if (b.length > 1) { bt2 = b[1][0]; bt2Txt = b[1][1]; } String fogo = q.fogo(p); if (!fogo.isEmpty()) tx = fogo; conta = m.conta(); para = m.pausada(); if (conta || para) base = SystemClock.elapsedRealtime() - (conta ? t - m.cr : m.pau); }
    v.setViewVisibility(R.id.relogio, conta || para ? View.VISIBLE : View.GONE); if (conta || para) v.setChronometer(R.id.relogio, base, null, conta); v.setViewVisibility(R.id.volto, bt2.isEmpty() ? View.GONE : View.VISIBLE); v.setViewVisibility(R.id.anota, bt2.isEmpty() ? View.VISIBLE : View.GONE); if (!bt2.isEmpty()) { v.setTextViewText(R.id.volto, bt2Txt); v.setOnClickPendingIntent(R.id.volto, faz(c0, q.meio, bt2)); }
    v.setTextViewText(R.id.nome, ti); v.setTextViewText(R.id.depois, nota.isEmpty() ? tx : nota); v.setViewVisibility(R.id.depois, baixo && nota.isEmpty() ? View.GONE : View.VISIBLE);
    v.setViewVisibility(R.id.botoes, rede ? View.GONE : View.VISIBLE); v.setViewVisibility(R.id.faz, bt.isEmpty() ? View.GONE : View.VISIBLE); v.setContentDescription(R.id.desenho, ti);
    if (!bt.isEmpty()) { v.setTextViewText(R.id.faz, btTxt); v.setOnClickPendingIntent(R.id.faz, faz(c0, q.meio, bt)); }
    v.setOnClickPendingIntent(R.id.anota, Bilhete.pi(c0)); v.setOnClickPendingIntent(R.id.fundo, Plano.abre(c0, q == null || rede ? "" : q.meio.p)); return v;
  }
  /** O que o botão faz é o mesmo do topo: responde e guarda pra tela, ou entra na reunião. */
  static PendingIntent faz(Context c, Foto m, String bt) {
    if ("entrar".equals(bt)) return Agenda.pi(c, m.p, m.d); JSONObject a = new JSONObject(); try { a.put("p", m.p).put("d", m.d); } catch (JSONException e) { /* não acontece */ } return Plano.pi(c, "responde", "topo/" + m.p + "|" + m.d + "/" + bt, a);
  }
  /** Acabou o dia: diz com o que começa o próximo. */
  private static String[] fim(Plano p, long t) {
    String d = Plano.dia(t); for (Foto x : p.fotos) if (x.em > t && !x.d.equals(d) && !x.sair() && !x.respondida() && !x.h.isEmpty()) { if (!x.d.equals(Plano.dia(t + 24 * Plano.HORA))) break; String[] f = p.frase("fimdia"); return new String[] { f[0], Cena.enche(f[1], x, "") }; } return p.frase("fimdiaSo");
  }
}

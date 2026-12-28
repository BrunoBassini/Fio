package app.fiodameada;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;

/** Anota aí na tela inicial, do tamanho de um ícone: um toque e o bilhete abre. */
public class Nota extends AppWidgetProvider {
  @Override public void onUpdate(Context c, AppWidgetManager g, int[] ids) { for (int id : ids) { RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.nota); v.setOnClickPendingIntent(R.id.fundo, Bilhete.pi(c)); g.updateAppWidget(id, v); } }
}

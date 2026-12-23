package app.fiodameada.teste;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** Acorda na hora marcada, e responde aos botões do aviso sem abrir o app. */
public class Toca extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) {
    String a = i.getAction(); long agora = System.currentTimeMillis(), marcado = i.getLongExtra("marcado", agora); if (a == null) return;
    NotificationManager nm = c.getSystemService(NotificationManager.class);
    if (Aviso.TOCA.equals(a)) {
      Aviso.guarda(c).edit().remove("m" + i.getIntExtra("cod", 0)).commit();
      long dif = Math.max(0, (agora - marcado) / 1000);
      Aviso.anota(c, "tocou " + Aviso.hora(agora, true) + "  ·  marcado " + Aviso.hora(marcado, true) + "  ·  " + (dif < 5 ? "na hora" : dif + " s depois"));
      Aviso.mostra(c, marcado, agora);
    } else if (Aviso.FIZ.equals(a)) {
      nm.cancel(Aviso.FOTO); Aviso.anota(c, "Fiz às " + Aviso.hora(agora, true) + ", sem abrir o app");
    } else if (Aviso.MAIS.equals(a)) {
      nm.cancel(Aviso.FOTO); Aviso.marca(c, 10, agora + 10 * 60000L); Aviso.anota(c, "+10 min: toca de novo às " + Aviso.hora(agora + 10 * 60000L, false));
    } else if (Intent.ACTION_BOOT_COMPLETED.equals(a)) {
      for (String k : Aviso.guarda(c).getAll().keySet()) if (k.matches("m\\d+")) { long q = Aviso.guarda(c).getLong(k, 0); if (q > agora) Aviso.marca(c, Integer.parseInt(k.substring(1)), q); }
      Aviso.anota(c, "celular religou às " + Aviso.hora(agora, false) + ", avisos marcados de novo");
      if (Aviso.guarda(c).getBoolean("fio", false)) Aviso.fio(c, true);
    }
    c.sendBroadcast(new Intent("mudou").setPackage(c.getPackageName()));
  }
}

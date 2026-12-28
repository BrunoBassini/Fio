package app.fiodameada;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import org.json.JSONException;
import org.json.JSONObject;

/** Acorda na hora, e recebe o que tu respondeu no aviso sem abrir o app. */
public class Toca extends BroadcastReceiver {
  @Override public void onReceive(Context c, Intent i) {
    String a = i.getAction(), q = i.getData() == null ? "" : i.getData().getSchemeSpecificPart(); if (a == null) return;
    switch (a) {
      case "toca": Plano.toca(c); break;
      case "vira": Aviso.topo(c, Plano.le(c)); Plano.le(c).marca(c); break;
      case "anota": { android.os.Bundle b = android.app.RemoteInput.getResultsFromIntent(i); CharSequence t = b == null ? null : b.getCharSequence("anota"); Plano.anota(c, t == null ? "" : t.toString()); Tela.diz("fio:fila", null); break; }
      case "sumiu": Aviso.sumiu(c, q.substring(5)); break;
      case "responde": { JSONObject av; try { av = new JSONObject(i.getStringExtra("av")); } catch (JSONException | NullPointerException e) { return; } String acao = q.substring(q.lastIndexOf('/') + 1), p = av.optString("p"), d = av.optString("d"); Aviso.tira(c, p, d); if (!"vi".equals(acao)) { Plano.responde(c, acao, av.has("id") ? av : null, p, d); Tela.diz("fio:fila", null); } break; }
      default: Plano.toca(c); Plano.muda(c, false); // religou, atualizou, mudou o relógio ou liberou a hora certa: marca tudo de novo
    }
  }
}

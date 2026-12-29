package app.fiodameada;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/** O Entrar do topo e do widget: diz que ele tá nela (o relógio começa) e abre a reunião. Não aparece: faz e sai. */
public class Entra extends Activity {
  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); String p = getIntent().getStringExtra("p"), d = getIntent().getStringExtra("d"); if (p != null) { Plano.responde(this, "tonela", null, p, d == null ? "" : d); Tela.diz("fio:fila", null); Intent i = Agenda.entra(this, p); try { if (i != null) startActivity(i); } catch (RuntimeException e) { /* sem quem abra: o relógio já tá andando */ } } finish();
  }
}

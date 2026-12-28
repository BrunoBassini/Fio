package app.fiodameada;

import android.app.Activity;
import android.content.res.ColorStateList;
import android.graphics.Insets;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.widget.Button;
import android.widget.EditText;
import android.widget.TextView;

/** Anota aí: um bilhete por cima do que tu tá fazendo, com o teclado já aberto. Escreveu, foi pro cesto, sumiu. O app não abre.
 *  O campo dentro da própria notificação não serve: no Android 17 o aviso fixo esconde o botão que tem campo. */
public class Bilhete extends Activity {
  static android.app.PendingIntent pi(android.content.Context c) { return android.app.PendingIntent.getActivity(c, 0, new android.content.Intent(c, Bilhete.class).setAction("anota").addFlags(android.content.Intent.FLAG_ACTIVITY_NEW_TASK), android.app.PendingIntent.FLAG_UPDATE_CURRENT | android.app.PendingIntent.FLAG_IMMUTABLE); }
  private EditText campo; private boolean foi, visto;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b);
    setContentView(R.layout.bilhete); String[] f = Plano.le(this).frase("anota"); View fora = findViewById(R.id.fora); campo = findViewById(R.id.escreve); ((TextView) findViewById(R.id.titulo)).setText(f[0]); campo.setHint(f[1]);
    fora.setOnApplyWindowInsetsListener((v, in) -> { if (Build.VERSION.SDK_INT >= 30) { Insets s = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime()); v.setPadding(s.left, s.top, s.right, s.bottom); return WindowInsets.CONSUMED; } v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom()); return in.consumeSystemWindowInsets(); });
    fora.setOnClickListener((v) -> finish()); findViewById(R.id.guarda).setOnClickListener((v) -> guarda()); campo.setOnEditorActionListener((v, a, e) -> { if (campo.length() > 0) guarda(); return true; });
    if (Build.VERSION.SDK_INT >= 29) { campo.setTextCursorDrawable(null); campo.setHighlightColor(0x66C7F249); }
    if (!Plano.guarda(this).getString("rascunho", "").isEmpty()) { campo.setText(Plano.guarda(this).getString("rascunho", "")); campo.setSelection(campo.length()); } // saiu no meio: o que tava escrito espera aqui
    campo.requestFocus();
  }
  private void guarda() {
    String x = campo.getText().toString().trim(); if (foi) return; if (x.isEmpty()) { finish(); return; } foi = true; Plano.guarda(this).edit().remove("rascunho").commit(); Plano.anota(getApplicationContext(), x); Tela.diz("fio:fila", null);
    Button bt = findViewById(R.id.guarda); bt.setText(Plano.le(this).frase("guardou")[1]); bt.setBackgroundTintList(ColorStateList.valueOf(0)); campo.setFocusable(false); bt.postDelayed(this::finish, 900);
  }
  @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); visto |= f; }
  /** Saiu de perto: fecha e guarda o que tava escrito. Com a tela bloqueada não: ele nasce atrás do cadeado e espera a senha, e se bloqueou no meio ele continua ali. */
  @Override protected void onStop() {
    super.onStop(); if (!foi) Plano.guarda(this).edit().putString("rascunho", campo.getText().toString().trim()).commit();
    if (visto && !isChangingConfigurations() && !getSystemService(android.app.KeyguardManager.class).isKeyguardLocked()) finish();
  }
}

package app.fiodameada.teste;

import android.Manifest;
import android.app.Activity;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.content.res.ColorStateList;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.util.Calendar;

/** Uma tela só: libera, marca e vê o que aconteceu. */
public class Tela extends Activity {
  private static final int TINTA = 0xFFF3F0E8, FRACA = 0xFFA6A7AD, CARTAO = 0xFF1B1C20, BOTAO = 0xFF26272D, ESCURO = 0xFF111215;
  private LinearLayout col; private float dp;
  private final BroadcastReceiver mudou = new BroadcastReceiver() { @Override public void onReceive(Context c, Intent i) { desenha(); } };

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); dp = getResources().getDisplayMetrics().density; Aviso.canais(this);
    ScrollView r = new ScrollView(this); r.setFillViewport(true); r.setClipToPadding(true);
    col = new LinearLayout(this); col.setOrientation(LinearLayout.VERTICAL); r.addView(col);
    r.setOnApplyWindowInsetsListener((v, in) -> { if (Build.VERSION.SDK_INT >= 30) { android.graphics.Insets s = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout()); v.setPadding(s.left, s.top, s.right, s.bottom); } else v.setPadding(0, in.getSystemWindowInsetTop(), 0, in.getSystemWindowInsetBottom()); return in; });
    setContentView(r);
  }
  @Override protected void onNewIntent(android.content.Intent i) { super.onNewIntent(i); if (i.hasExtra("caras")) Aviso.caras(this, i.getIntExtra("caras", 0)); }
  @Override protected void onResume() { super.onResume(); IntentFilter f = new IntentFilter("mudou"); if (Build.VERSION.SDK_INT >= 33) registerReceiver(mudou, f, Context.RECEIVER_NOT_EXPORTED); else registerReceiver(mudou, f); desenha(); }
  @Override protected void onPause() { super.onPause(); unregisterReceiver(mudou); }
  @Override public void onRequestPermissionsResult(int q, String[] p, int[] g) { super.onRequestPermissionsResult(q, p, g); desenha(); }

  private int d(float x) { return Math.round(x * dp); }
  private TextView txt(String s, float tam, int cor, boolean forte) { TextView t = new TextView(this); t.setText(s); t.setTextSize(tam); t.setTextColor(cor); if (forte) t.setTypeface(Typeface.create("sans-serif", Typeface.BOLD)); t.setLineSpacing(d(2), 1); return t; }
  private Drawable fundo(int cor, float raio) { GradientDrawable g = new GradientDrawable(); g.setColor(cor); g.setCornerRadius(d(raio)); return g; }
  private TextView bot(String s, boolean lima, View.OnClickListener f) { TextView t = txt(s, 16, lima ? ESCURO : TINTA, true); t.setGravity(Gravity.CENTER); t.setMinHeight(d(52)); t.setPadding(d(14), d(8), d(14), d(8)); t.setBackground(new RippleDrawable(ColorStateList.valueOf(0x33000000 | (lima ? 0 : 0xFFFFFF)), fundo(lima ? Aviso.LIMA : BOTAO, 26), null)); t.setOnClickListener(f); t.setClickable(true); t.setFocusable(true); return t; }
  private void poe(LinearLayout p, View v, int cima) { LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-1, -2); l.topMargin = d(cima); p.addView(v, l); }
  private LinearLayout cartao(String tit) { LinearLayout c = new LinearLayout(this); c.setOrientation(LinearLayout.VERTICAL); c.setBackground(fundo(CARTAO, 20)); c.setPadding(d(16), d(14), d(16), d(16)); c.addView(txt(tit, 18, TINTA, true)); LinearLayout.LayoutParams l = new LinearLayout.LayoutParams(-1, -2); l.setMargins(d(16), d(14), d(16), 0); col.addView(c, l); return c; }

  private void libera(LinearLayout c, String nome, boolean ok, View.OnClickListener f) {
    LinearLayout l = new LinearLayout(this); l.setGravity(Gravity.CENTER_VERTICAL); l.setMinimumHeight(d(52));
    l.addView(txt(nome, 16, TINTA, false), new LinearLayout.LayoutParams(0, -2, 1));
    if (ok) l.addView(txt("✓ liberado", 15, Aviso.LIMA, true)); else { TextView b = bot("Liberar", true, f); b.setMinHeight(d(44)); b.setTextSize(15); l.addView(b); }
    poe(c, l, 4);
  }

  private void marca(int cod, long quando, String fala) { Aviso.marca(this, cod, quando); Aviso.anota(this, "marquei pra " + Aviso.hora(quando, true) + fala); desenha(); }

  private void desenha() {
    col.removeAllViews();
    col.addView(new Fio(this), new LinearLayout.LayoutParams(-1, d(74)));
    TextView t = txt("Teste do aviso", 28, TINTA, true); t.setPadding(d(16), 0, d(16), 0); col.addView(t);
    TextView s = txt("Só pra ver se o fio consegue te chamar com o celular bloqueado. O teu fio de verdade não muda.", 15, FRACA, false); s.setPadding(d(16), d(4), d(16), 0); col.addView(s);

    boolean n = Aviso.notifica(this), h = Aviso.horaCerta(this), b = Aviso.bateriaLivre(this);
    LinearLayout um = cartao("1. Libera");
    libera(um, "Notificar", n, v -> { if (Build.VERSION.SDK_INT >= 33 && !Aviso.guarda(this).getBoolean("pediu", false)) { Aviso.guarda(this).edit().putBoolean("pediu", true).commit(); requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, 1); } else startActivity(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())); });
    libera(um, "Tocar na hora certa", h, v -> { if (Build.VERSION.SDK_INT >= 31) startActivity(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, Uri.parse("package:" + getPackageName()))); });
    libera(um, "Fora da economia de bateria", b, v -> startActivity(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()))));

    LinearLayout dois = cartao("2. Marca e bloqueia o celular"); long ag = System.currentTimeMillis();
    poe(dois, bot("Me avisa em 1 minuto", n, v -> marca(1, System.currentTimeMillis() + 60000L, ". bloqueia e espera")), 12);
    poe(dois, bot("Me avisa em 30 minutos", false, v -> marca(30, System.currentTimeMillis() + 30 * 60000L, "")), 8);
    poe(dois, bot("Me avisa amanhã às 7h", false, v -> { Calendar q = Calendar.getInstance(); q.add(Calendar.DATE, 1); q.set(Calendar.HOUR_OF_DAY, 7); q.set(Calendar.MINUTE, 0); q.set(Calendar.SECOND, 0); q.set(Calendar.MILLISECOND, 0); marca(7, q.getTimeInMillis(), " de amanhã"); }), 8);

    LinearLayout tres = cartao("3. O fio fixo"); android.content.SharedPreferences g = Aviso.guarda(this);
    poe(tres, txt("Dois jeitos. Liga um, bloqueia e olha. Depois o outro. O Fiz dele anda pra próxima foto.", 15, FRACA, false), 2);
    poe(tres, bot((g.getBoolean("desenhado", false) ? "Tirar" : "Mostrar") + " o fio desenhado", !g.getBoolean("desenhado", false), v -> { Aviso.liga(this, "desenhado"); desenha(); }), 10);
    poe(tres, bot((g.getBoolean("topo", false) ? "Tirar" : "Mostrar") + " o fio no topo", false, v -> { Aviso.liga(this, "topo"); desenha(); }), 8);

    LinearLayout q = cartao("O que aconteceu"); String di = Aviso.guarda(this).getString("diario", ""), esp = Aviso.espera(this); if (!esp.isEmpty()) poe(q, txt("esperando: " + esp, 15, Aviso.LIMA, true), 6);
    TextView l = txt(di.isEmpty() ? "nada ainda. marca um aviso ali em cima." : di, 14, di.isEmpty() ? FRACA : TINTA, false); l.setLineSpacing(d(6), 1); l.setTextIsSelectable(true); poe(q, l, 6);
    TextView v = txt("manda um print desta tela depois do teste", 13, FRACA, false); v.setGravity(Gravity.CENTER); v.setPadding(d(16), d(16), d(16), d(28)); col.addView(v);
  }

  /** O fio com o novelo, só pra parecer casa. */
  static final class Fio extends View {
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); private final Drawable nov; private final float k;
    Fio(Context c) { super(c); nov = c.getDrawable(R.drawable.novelo); k = c.getResources().getDisplayMetrics().density; }
    private float y(float x) { float w = getWidth(), u = x / w; return 18 * k + 90 * k * u * (1 - u); }
    @Override protected void onDraw(Canvas g) {
      float w = getWidth(), x = w * .66f; p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(4 * k); p.setStrokeCap(Paint.Cap.ROUND);
      for (int parte = 0; parte < 2; parte++) { Path q = new Path(); float a = parte == 0 ? 0 : x, b = parte == 0 ? x : w; for (int i = 0; i <= 30; i++) { float z = a + (b - a) * i / 30; if (i == 0) q.moveTo(z, y(z)); else q.lineTo(z, y(z)); } p.setColor(parte == 0 ? Aviso.LIMA : Aviso.CINZA); g.drawPath(q, p); }
      p.setStyle(Paint.Style.FILL); for (float f : new float[] {.14f, .4f}) { float z = w * f; p.setColor(Aviso.PREGADOR); g.drawRoundRect(new RectF(z - 4 * k, y(z) - 11 * k, z + 4 * k, y(z) + 12 * k), 3 * k, 3 * k, p); }
      int r = Math.round(15 * k), cx = Math.round(x), cy = Math.round(y(x)); nov.setBounds(cx - r, cy - r, cx + r, cy + r); nov.draw(g);
    }
  }
}

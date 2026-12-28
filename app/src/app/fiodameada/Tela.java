package app.fiodameada;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.DocumentsContract;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.window.OnBackInvokedDispatcher;
import org.json.JSONObject;

/** As telas do fio, de ponta a ponta. São as mesmas do app do navegador: chegam uma vez pela internet, ficam guardadas aqui e se atualizam sozinhas. */
public class Tela extends Activity {
  private static final String CASA = "https://brunobassini.github.io/Fio/"; private static final int ARQUIVO = 7, LIBERA = 8, COPIA = 9, AGENDA = 10;
  static volatile boolean naFrente; private static volatile Tela viva;
  private WebView web; private final Handler relogio = new Handler(Looper.getMainLooper()); private final Runnable dorme = () -> { if (web != null) web.onPause(); };
  private FrameLayout raiz; private View semNet; private ValueCallback<Uri[]> escolha; private String casa = CASA, abrir; private boolean pronta, falhou;

  @Override protected void onCreate(Bundle b) {
    super.onCreate(b); viva = this; Aviso.canais(this); boolean prova = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    if (prova) { WebView.setWebContentsDebuggingEnabled(true); String e = getIntent().getStringExtra("casa"); if (e != null) Plano.guarda(this).edit().putString("casa", e).commit(); casa = Plano.guarda(this).getString("casa", CASA); } // só no app de prova: as telas vêm da máquina que testa
    raiz = new FrameLayout(this); setContentView(raiz); fundo(Plano.guarda(this).getString("fundo", "#111215"));
    raiz.setOnApplyWindowInsetsListener((v, in) -> { if (Build.VERSION.SDK_INT >= 30) { Insets s = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime()); v.setPadding(s.left, s.top, s.right, s.bottom); return WindowInsets.CONSUMED; } v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom()); return in.consumeSystemWindowInsets(); });
    if (Build.VERSION.SDK_INT >= 33) getOnBackInvokedDispatcher().registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::volta);
    abrir = getIntent().getStringExtra("p"); liga();
  }
  private void liga() {
    web = new WebView(this); web.setBackgroundColor(Color.TRANSPARENT); web.setOverScrollMode(View.OVER_SCROLL_NEVER); web.setVerticalScrollBarEnabled(false); raiz.addView(web, 0, new FrameLayout.LayoutParams(-1, -1));
    WebSettings s = web.getSettings(); s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setMediaPlaybackRequiresUserGesture(false); s.setTextZoom(100); s.setAllowFileAccess(false); s.setSupportZoom(false); pronta = false; falhou = false;
    web.addJavascriptInterface(new Ponte(this), "FioApp");
    web.setWebViewClient(new WebViewClient() {
      @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { if (r.getUrl().toString().startsWith(casa)) return false; fora(new Intent(Intent.ACTION_VIEW, r.getUrl())); return true; } // aqui dentro só entram as telas do fio
      @Override public void onReceivedError(WebView v, WebResourceRequest r, WebResourceError e) { if (r.isForMainFrame()) { falhou = true; semInternet(); } }
      @Override public void onPageFinished(WebView v, String u) { if (falhou) return; pronta = true; if (semNet != null) { raiz.removeView(semNet); semNet = null; } v.setVisibility(View.VISIBLE); if (abrir != null) { String p = abrir; abrir = null; relogio.postDelayed(() -> diz("fio:abre", p), 250); } }
      @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) { raiz.removeView(v); v.destroy(); web = null; liga(); return true; } // faltou memória: monta de novo, os dados tão guardados
    });
    web.setWebChromeClient(new WebChromeClient() {
      @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
        String[] t = p.getAcceptTypes(); boolean img = t != null && t.length > 0 && t[0].startsWith("image"); if (escolha != null) { escolha.onReceiveValue(null); escolha = null; }
        Intent i = new Intent(img ? Intent.ACTION_GET_CONTENT : Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType(img ? "image/*" : "*/*");
        if (img) escolha = cb; else { cb.onReceiveValue(null); i.putExtra(DocumentsContract.EXTRA_INITIAL_URI, DocumentsContract.buildDocumentUri("com.android.externalstorage.documents", "primary:Download")); } // a cópia baixada mora em Downloads: já abre lá, e quem lê o arquivo é o app
        try { startActivityForResult(i, img ? ARQUIVO : COPIA); } catch (ActivityNotFoundException e) { if (escolha != null) escolha.onReceiveValue(null); escolha = null; } return true;
      }
    });
    web.loadUrl(casa);
  }
  private void semInternet() {
    if (web != null) web.setVisibility(View.INVISIBLE); if (semNet != null) return; float dp = getResources().getDisplayMetrics().density; LinearLayout l = new LinearLayout(this); l.setOrientation(LinearLayout.VERTICAL); l.setGravity(Gravity.CENTER); l.setPadding((int) (32 * dp), 0, (int) (32 * dp), 0);
    TextView t = new TextView(this); t.setText("na primeira vez eu preciso de internet, pra trazer as telas. depois abro sem ela."); t.setTextColor(0xFFECE6D8); t.setTextSize(18); t.setGravity(Gravity.CENTER); l.addView(t);
    Button b = new Button(this); b.setText("Tentar de novo"); b.setAllCaps(false); b.setOnClickListener(v -> { falhou = false; if (web != null) web.loadUrl(casa); }); LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(-2, -2); p.topMargin = (int) (20 * dp); l.addView(b, p); semNet = l; raiz.addView(l, new FrameLayout.LayoutParams(-1, -1));
  }
  void fora(Intent i) { try { startActivity(i); } catch (ActivityNotFoundException e) { /* sem app pra isso: fica onde tá */ } }
  /** A cor das bordas acompanha o tema da tela. */
  void fundo(String cor) { int c = Foto.cor(cor); raiz.setBackgroundColor(c); getWindow().getDecorView().setBackgroundColor(c); if (Build.VERSION.SDK_INT >= 30) { boolean claro = Color.luminance(c) > .5; int m = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS; WindowInsetsController w = getWindow().getInsetsController(); if (w != null) w.setSystemBarsAppearance(claro ? m : 0, m); } }

  /** Avisa a tela, se ela estiver de pé. */
  static void diz(String nome, String p) {
    Tela t = viva; if (t == null) return; t.runOnUiThread(() -> { if (t.web == null || !t.pronta) return; String d = "{}"; try { d = p == null ? "{}" : new JSONObject().put("p", p).toString(); } catch (org.json.JSONException e) { /* sem detalhe */ } t.web.evaluateJavascript("window.dispatchEvent(new CustomEvent(" + JSONObject.quote(nome) + ",{detail:" + d + "}))", null); });
  }
  private void volta() { if (web != null && web.canGoBack() && semNet == null) web.goBack(); else moveTaskToBack(true); }
  @Override public void onBackPressed() { volta(); }
  @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); setIntent(i); String p = i.getStringExtra("p"); if (p == null) return; if (pronta) diz("fio:abre", p); else abrir = p; }
  @Override protected void onStart() { super.onStart(); relogio.removeCallbacks(dorme); if (web != null) web.onResume(); }
  @Override protected void onResume() { super.onResume(); naFrente = true; if (Agenda.pode(this)) Agenda.recarrega(this); Plano.muda(this, false); diz("fio:volta", null); }
  @Override protected void onPause() { super.onPause(); naFrente = false; }
  @Override protected void onStop() { super.onStop(); relogio.postDelayed(dorme, 1500); } // dá tempo da tela gravar antes de parar
  @Override protected void onDestroy() { super.onDestroy(); if (viva == this) viva = null; relogio.removeCallbacks(dorme); if (web != null) { web.destroy(); web = null; } }

  @Override protected void onActivityResult(int q, int r, Intent d) { super.onActivityResult(q, r, d); Uri u = r == RESULT_OK && d != null ? d.getData() : null; if (q == COPIA && u != null) new Thread(() -> { if (Ponte.traz(getApplicationContext(), u)) diz("fio:copia", null); }).start();
    if (q == ARQUIVO && escolha != null) { escolha.onReceiveValue(u != null ? new Uri[] {u} : null); escolha = null; } }
  @Override public void onRequestPermissionsResult(int q, String[] p, int[] g) { super.onRequestPermissionsResult(q, p, g); if (q == AGENDA) { if (Agenda.pode(this)) Agenda.recarrega(this); else if (g.length > 0) Plano.guarda(this).edit().putBoolean("negouAgenda", true).commit(); Plano.muda(this, false); diz("fio:volta", null); } if (q == LIBERA) { if (g.length > 0 && g[0] != PackageManager.PERMISSION_GRANTED) Plano.guarda(this).edit().putBoolean("negou", true).commit(); Plano.muda(this, false); diz("fio:volta", null); } }
  void pede(String k) {
    Uri eu = Uri.parse("package:" + getPackageName());
    if ("agenda".equals(k)) { if (Agenda.pode(this)) diz("fio:volta", null); else if (Plano.guarda(this).getBoolean("negouAgenda", false) && !shouldShowRequestPermissionRationale(Manifest.permission.READ_CALENDAR)) fora(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, eu)); else requestPermissions(new String[] {Manifest.permission.READ_CALENDAR}, AGENDA); return; }
    if ("outlook".equals(k)) { Intent i = getPackageManager().getLaunchIntentForPackage(Agenda.OUTLOOK); if (i != null) fora(i); return; }
    if ("notificar".equals(k)) { if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED && !(Plano.guarda(this).getBoolean("negou", false) && !shouldShowRequestPermissionRationale(Manifest.permission.POST_NOTIFICATIONS))) requestPermissions(new String[] {Manifest.permission.POST_NOTIFICATIONS}, LIBERA);
      else fora(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName())); }
    else if ("hora".equals(k)) { if (Build.VERSION.SDK_INT >= 31) fora(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, eu)); }
    else if ("google".equals(k)) { for (String i : new String[] {"android.settings.BACKUP_AND_RESET_SETTINGS", Settings.ACTION_PRIVACY_SETTINGS, Settings.ACTION_SETTINGS}) try { startActivity(new Intent(i)); return; } catch (RuntimeException e) { /* esse não tem nesse celular: tenta o próximo */ } }
    else if ("bateria".equals(k)) fora(new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, eu));
  }
}

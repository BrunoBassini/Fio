package app.fiodameada;

import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.MediaStore;
import android.speech.tts.TextToSpeech;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.util.Arrays;
import java.util.Locale;
import org.json.JSONException;
import org.json.JSONObject;

/** window.FioApp: o que a tela pode pedir pro celular. */
final class Ponte {
  private final Tela t; private TextToSpeech voz;
  Ponte(Tela t) { this.t = t; }

  @JavascriptInterface public void plano(String txt) { if (Plano.recebe(t.getApplicationContext(), txt)) t.runOnUiThread(() -> t.fundo(Plano.guarda(t).getString("fundo", "#111215"))); }
  @JavascriptInterface public String fila() { return Plano.guarda(t).getString("fila", "[]"); }
  @JavascriptInterface public String estado() {
    try { return new JSONObject().put("notificar", Aviso.pode(t)).put("hora", Plano.horaCerta(t)).put("bateria", t.getSystemService(PowerManager.class).isIgnoringBatteryOptimizations(t.getPackageName())).put("versao", t.getPackageManager().getPackageInfo(t.getPackageName(), 0).versionName).put("google", Plano.guarda(t).getLong("google", 0)).toString(); } catch (JSONException | android.content.pm.PackageManager.NameNotFoundException e) { return "{}"; } }
  /** As reuniões da agenda do celular, pra tela pendurar. */
  @JavascriptInterface public String agenda() { return Agenda.praTela(t.getApplicationContext()); }
  @JavascriptInterface public String agendas() { return Agenda.lista(t.getApplicationContext(), android.appwidget.AppWidgetManager.getInstance(t).isRequestPinAppWidgetSupported()); }
  @JavascriptInterface public void agendaUsa(String ids) { Agenda.usa(t.getApplicationContext(), ids); }
  @JavascriptInterface public void reuniao(String id) { android.content.Intent i = Agenda.entra(t.getApplicationContext(), id); if (i != null) t.runOnUiThread(() -> t.fora(i)); }
  /** Põe um pedaço do fio na tela inicial: o Android pergunta onde. */
  @JavascriptInterface public void poe(String k) { t.runOnUiThread(() -> android.appwidget.AppWidgetManager.getInstance(t).requestPinAppWidget(new android.content.ComponentName(t, "nota".equals(k) ? Nota.class : Varal.class), null, null)); }
  @JavascriptInterface public void pede(String k) { t.runOnUiThread(() -> t.pede(k)); }
  @JavascriptInterface public void segura(boolean liga) { t.runOnUiThread(() -> { if (liga) t.getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); else t.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON); }); }
  @JavascriptInterface public void copia(String txt) { t.runOnUiThread(() -> t.getSystemService(ClipboardManager.class).setPrimaryClip(ClipData.newPlainText("fio", txt))); }
  @JavascriptInterface public void fala(String txt) { t.runOnUiThread(() -> { if (voz != null) { voz.speak(txt, TextToSpeech.QUEUE_FLUSH, null, "fio"); return; } voz = new TextToSpeech(t.getApplicationContext(), ok -> { if (ok != TextToSpeech.SUCCESS) { voz = null; return; } voz.setLanguage(new Locale("pt", "BR")); voz.speak(txt, TextToSpeech.QUEUE_FLUSH, null, "fio"); }); }); }

  /** Baixar uma cópia: vai pra pasta Downloads do celular. */
  @JavascriptInterface public boolean guarda(String nome, String txt) {
    if (Build.VERSION.SDK_INT < 29) return false; ContentValues v = new ContentValues(); v.put(MediaStore.Downloads.DISPLAY_NAME, nome.replaceAll("[^\\w.-]", "_")); v.put(MediaStore.Downloads.MIME_TYPE, "application/json");
    try { Uri u = t.getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v); if (u == null) return false; try (OutputStream o = t.getContentResolver().openOutputStream(u)) { if (o == null) return false; o.write(txt.getBytes(StandardCharsets.UTF_8)); } return true; } catch (IOException | RuntimeException e) { return false; }
  }
  /** A cópia escolhida nos arquivos do celular. Fica guardada até a tela pegar: nem fechar o app no meio perde. */
  static boolean traz(Context c, Uri u) {
    try (InputStream i = c.getContentResolver().openInputStream(u); FileOutputStream o = new FileOutputStream(new File(c.getFilesDir(), "trazida.tmp"))) { if (i == null) return false; byte[] b = new byte[65536]; int n; long tudo = 0; while ((n = i.read(b)) > 0) { o.write(b, 0, n); if ((tudo += n) > 60_000_000L) return false; } } catch (IOException | RuntimeException e) { return false; }
    return new File(c.getFilesDir(), "trazida.tmp").renameTo(new File(c.getFilesDir(), "trazida.json"));
  }
  @JavascriptInterface public String trazida() { File f = new File(t.getFilesDir(), "trazida.json"); if (!f.exists()) return ""; try { String s = new String(Files.readAllBytes(f.toPath()), StandardCharsets.UTF_8); f.delete(); return s; } catch (IOException e) { return ""; } }

  /** Uma cópia por dia fica dentro do app, as sete últimas: se os dados da tela se perderem, ela oferece de volta. */
  @JavascriptInterface public void copiaDoDia(String txt) {
    File d = new File(t.getFilesDir(), "copias"); d.mkdirs(); File novo = new File(d, "tmp"); try (FileOutputStream o = new FileOutputStream(novo)) { o.write(txt.getBytes(StandardCharsets.UTF_8)); o.getFD().sync(); } catch (IOException e) { return; }
    String[] k = Plano.dia(System.currentTimeMillis()).split("-"); novo.renameTo(new File(d, String.format(Locale.ROOT, "%s-%02d-%02d.json", k[0], Integer.parseInt(k[1]), Integer.parseInt(k[2])))); File[] l = copias(); for (int i = 0; i < l.length - 7; i++) l[i].delete();
  }
  private File[] copias() { File[] l = new File(t.getFilesDir(), "copias").listFiles((a, n) -> n.endsWith(".json")); if (l == null) return new File[0]; Arrays.sort(l); return l; }
  @JavascriptInterface public boolean temCopia() { return copias().length > 0; }
  @JavascriptInterface public String ultimaCopia() { File[] l = copias(); if (l.length == 0) return ""; try { return new String(Files.readAllBytes(l[l.length - 1].toPath()), StandardCharsets.UTF_8); } catch (IOException e) { return ""; } }
}

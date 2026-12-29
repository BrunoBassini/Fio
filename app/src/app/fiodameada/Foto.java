package app.fiodameada;

import android.graphics.Color;
import org.json.JSONObject;

/** Uma foto do dia, do jeito que a tela mandou. */
final class Foto {
  final String p, d, e, n, h, t, dono, botao, botaoTxt; final int c; final boolean so, firme, reu; boolean at, vol; long em, ate, q, sai, des, cr, pau; int pl; JSONObject fim; String botaoQ = "", botaoQTxt = ""; String s; boolean saiu;

  Foto(JSONObject o) {
    p = o.optString("p"); d = o.optString("d"); e = o.optString("e"); n = o.optString("n"); h = o.optString("h"); t = o.optString("t", "foto"); s = o.optString("s", "vem"); dono = o.optString("dono"); em = o.optLong("em"); ate = o.optLong("ate"); so = o.optBoolean("so"); at = o.optBoolean("at"); c = cor(o.optString("c"));
    q = o.optLong("q"); des = o.optLong("des"); cr = o.optLong("cr"); pau = o.has("pau") ? o.optLong("pau") : -1; pl = o.optInt("pl"); vol = o.optBoolean("vol"); fim = o.optJSONObject("fim"); sai = o.optLong("sai"); firme = o.optBoolean("firme"); reu = o.optBoolean("reu"); JSONObject z = o.optJSONObject("bq"); if (z != null) { botaoQ = z.optString("a"); botaoQTxt = z.optString("t"); }
    JSONObject b = o.optJSONObject("bt"); botao = b == null ? "" : b.optString("a"); botaoTxt = b == null ? "" : b.optString("t");
  }
  /** Só o que o desenho precisa: serve pro lembrete e pro timer, que não são foto do dia. */
  Foto(String emoji, String nome, int cor, String hora) { p = ""; d = ""; e = emoji; n = nome; h = hora; t = "foto"; s = "vem"; dono = ""; botao = ""; botaoTxt = ""; so = false; at = false; firme = false; reu = false; c = cor; pl = 0; fim = null; pau = -1; }

  /** Desde quando ela pede a frente: a hora dela, ou quando ele escolheu (ou quando a outra reunião da mesma hora acabou). */
  long desde() { return Math.max(em, des); }
  /** Ativa (130): ele tocou em contar o tempo. O relógio anda sozinho desde cr; pausada, fica parado em pau. */
  boolean conta() { return at && cr > 0 && !respondida(); }
  boolean pausada() { return !at && pau >= 0 && !respondida(); }
  /** Quando dá o tempo dela: o que combinou (5 minutinhos, mais 10), o planejado, ou o fim da reunião. Sem hora, 0. */
  long limite() { return !conta() ? 0 : reu ? ate : fim != null && fim.has("falta") ? cr + fim.optLong("falta") : pl > 0 ? cr + pl * Plano.MIN : 0; }
  boolean passou(long t) { long k = limite(); return k > 0 && t >= k; }
  static String relogio(long ms) { long s = Math.max(0, ms / 1000), h = s / 3600, m = s / 60 % 60; return (h > 0 ? h + ":" + (m < 10 ? "0" : "") : "") + m + ":" + (s % 60 < 10 ? "0" : "") + s % 60; }
  boolean per() { return "per".equals(t); }
  boolean sair() { return "sair".equals(t); }
  boolean respondida() { return "ok".equals(s) || "deixado".equals(s); }
  /** Período aberto: o que começa sozinho rola pela hora; o outro, do toque até fechar. */
  boolean rolando(long agora) { return per() && ("rolando".equals(s) || (so && !respondida() && em <= agora && agora < ate)); }
  /** Reta final: de 20 min antes até 15 depois de sair; o que não pode esperar, até a hora. */
  boolean quente(long t) { return q > 0 && t >= q && t < fimQuente() && !respondida() && !saiu && !at && !"rolando".equals(s); }
  long fimQuente() { return firme ? sai : sai + 15 * Plano.MIN; }
  static int cor(String s) { try { return Color.parseColor(s.trim()); } catch (Exception x) { return 0xFFD8CFBD; } }
}

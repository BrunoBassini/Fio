package app.fiodameada;

import android.graphics.Color;
import org.json.JSONObject;

/** Uma foto do dia, do jeito que a tela mandou. */
final class Foto {
  final String p, d, e, n, h, t, dono, botao, botaoTxt; final int c; final boolean so, firme, reu; boolean at; long em, ate, q, sai, des; String botaoQ = "", botaoQTxt = ""; String s; boolean saiu;

  Foto(JSONObject o) {
    p = o.optString("p"); d = o.optString("d"); e = o.optString("e"); n = o.optString("n"); h = o.optString("h"); t = o.optString("t", "foto"); s = o.optString("s", "vem"); dono = o.optString("dono"); em = o.optLong("em"); ate = o.optLong("ate"); so = o.optBoolean("so"); at = o.optBoolean("at"); c = cor(o.optString("c"));
    q = o.optLong("q"); des = o.optLong("des"); sai = o.optLong("sai"); firme = o.optBoolean("firme"); reu = o.optBoolean("reu"); JSONObject z = o.optJSONObject("bq"); if (z != null) { botaoQ = z.optString("a"); botaoQTxt = z.optString("t"); }
    JSONObject b = o.optJSONObject("bt"); botao = b == null ? "" : b.optString("a"); botaoTxt = b == null ? "" : b.optString("t");
  }
  /** Só o que o desenho precisa: serve pro lembrete e pro timer, que não são foto do dia. */
  Foto(String emoji, String nome, int cor, String hora) { p = ""; d = ""; e = emoji; n = nome; h = hora; t = "foto"; s = "vem"; dono = ""; botao = ""; botaoTxt = ""; so = false; at = false; firme = false; reu = false; c = cor; }

  /** Desde quando ela pede a frente: a hora dela, ou quando ele escolheu (ou quando a outra reunião da mesma hora acabou). */
  long desde() { return Math.max(em, des); }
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

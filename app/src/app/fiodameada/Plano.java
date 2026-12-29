package app.fiodameada;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Calendar;
import java.util.Collections;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** O que a tela mandou (as fotos e o que toca) e, por cima, o que tu respondeu pelo aviso e a tela ainda não leu.
 *  Nada aqui decide a rotina: quem decide é a tela. Isto só sabe a hora de chamar e guarda a resposta. */
final class Plano {
  static final long MIN = 60000L, HORA = 60 * MIN, VIRA = 3 * HORA; /* o dia vira às 3h, igual na tela (motor.js) */ private static final int ALARMES = 40;
  final List<Foto> fotos = new ArrayList<>(); final List<JSONObject> avisos = new ArrayList<>(), fila = new ArrayList<>(); final boolean topo, priv; private final JSONObject fala, rede; final Set<String> tocando = new LinkedHashSet<>();

  static SharedPreferences guarda(Context c) { return c.getSharedPreferences("fio", Context.MODE_PRIVATE); }
  static JSONArray lista(String s) { try { return new JSONArray(s); } catch (JSONException e) { return new JSONArray(); } }

  private Plano(Context c, JSONObject o, JSONArray f) {
    topo = o.optBoolean("topo", true); priv = o.optBoolean("priv"); fala = o.optJSONObject("fala"); rede = o.optJSONObject("rede"); JSONArray a = o.optJSONArray("fotos"), b = o.optJSONArray("avisos"), k = o.optJSONArray("tocando");
    for (int i = 0; a != null && i < a.length(); i++) if (a.optJSONObject(i) != null) fotos.add(new Foto(a.optJSONObject(i)));
    Agenda.pendura(c, fotos, o.optJSONObject("agenda"), priv, f);
    for (int i = 0; b != null && i < b.length(); i++) if (b.optJSONObject(i) != null) avisos.add(b.optJSONObject(i));
    for (int i = 0; k != null && i < k.length(); i++) tocando.add(k.optString(i));
    for (int i = 0; i < f.length(); i++) { JSONObject r = f.optJSONObject(i); if (r == null) continue; fila.add(r); poe(r); }
    for (Foto x : fotos) if (x.reu && (x.conta() || x.pausada())) try { avisos.add(new JSONObject().put("id", "fim|" + x.p + "|" + x.ate).put("em", x.ate).put("t", "fim").put("p", x.p).put("d", x.d).put("e", x.e).put("n", x.n).put("ti", x.n).put("tx", frase("acabou")[1]).put("bts", new JSONArray().put(new JSONObject().put("a", "fiz").put("t", "Saí")).put(new JSONObject().put("a", "maisTempo").put("t", "Mais 10")))); for (Foto y : fotos) if (y.reu && y != x && x.conta() && y.em > x.em && y.em < x.ate && !y.respondida() && !y.pausada() && y.d.equals(x.d)) avisos.add(new JSONObject().put("id", "outra|" + y.p).put("em", y.em).put("t", "foto").put("p", y.p).put("d", y.d).put("e", y.e).put("n", y.n).put("ti", y.n).put("tx", "começa agora. tu tá em " + Cena.minus(x.n)).put("bts", new JSONArray().put(new JSONObject().put("a", "tonela").put("t", "Tô nela")))); } catch (JSONException e) { /* sem esse aviso */ }
    for (Foto x : fotos) if (x.sair() && !x.respondida()) for (Foto y : fotos) if (y.p.equals(x.dono) && y.d.equals(x.d) && (y.respondida() || y.saiu || "rolando".equals(y.s))) x.s = "ok"; // a Hora de sair é parte da ida
    Collections.sort(fotos, (x, y) -> Long.compare(x.em, y.em));
  }
  /** Uma reunião por vez: entrou nessa, a outra para o relógio e espera. */
  private void parao(Foto essa, long em) { for (Foto y : fotos) if (y.reu && y != essa && y.at) { y.at = false; y.pau = y.cr > 0 ? Math.max(0, em - y.cr) : 0; y.des = em; } }
  private void poe(JSONObject r) {
    String q = r.optString("a"); long ate = r.optLong("ate"); JSONObject av = r.optJSONObject("av");
    for (Foto x : fotos) if (x.p.equals(r.optString("p")) && x.d.equals(r.optString("d"))) switch (q) {
      case "fiz": case "fechei": x.s = "ok"; break;
      case "comecei": x.s = "rolando"; break;
      case "saiu": x.saiu = true; break;
      case "mais10": x.ate = Math.max(x.ate, ate + (x.ate - x.em)); x.em = ate; if (x.q > 0 && !x.per()) { x.sai = ate; x.q = ate - 20 * MIN; } break;
      case "mais30": x.ate = ate; break;
      case "maisTempo": if (x.reu) x.ate = Math.max(x.ate, ate); break;
      case "tonela": x.at = true; x.vol = x.pau >= 0; x.cr = r.optLong("em") - Math.max(0, x.pau); x.pau = -1; x.em = Math.min(x.em, r.optLong("em")); parao(x, r.optLong("em")); break;
      case "soComeco": case "sigo": x.at = true; if (x.cr == 0) x.cr = r.optLong("em"); break;
      case "jaVolto": if (x.at) { x.at = false; x.des = r.optLong("em"); x.pau = x.cr > 0 ? Math.max(0, r.optLong("em") - x.cr) : 0; if (!x.reu) tiraFim(x.p); } break; // parado não toca
      case "retomar": if (x.pau >= 0) { x.at = true; x.vol = true; x.cr = r.optLong("em") - x.pau; if (x.reu) parao(x, r.optLong("em")); if (x.fim != null && x.fim.optLong("falta") > x.pau) try { avisos.add(new JSONObject(x.fim.toString()).put("em", x.cr + x.fim.optLong("falta")).put("id", x.fim.optString("id") + "+" + r.optLong("n"))); } catch (JSONException e) { /* sem ele, a tela põe outro quando abrir */ } x.pau = -1; } break;
      case "paro": case "hojeNao": x.s = "deixado"; break;
      default: }
    if ("soComeco".equals(q) || "sigo".equals(q) || "maisTempo".equals(q)) { Foto x = foto(r.optString("p"), r.optString("d")); if (x != null && !x.reu) segura(x, q, av, ate, r); return; }
    if (av != null && ate > 0) try { JSONObject n = new JSONObject(av.toString()); n.put("em", ate); segue(n, q); n.put("id", av.optString("id") + "+" + r.optLong("n")); avisos.add(n); } catch (JSONException e) { /* sem o aviso, toca o da próxima lista */ }
  }

  /** O próximo aviso muda conforme a resposta: depois de dois +10 vem o "só começar" (d2); depois dele, "segue?" (seg). Quem escreveu tudo isso foi a tela. */
  /** O próximo "terminou?" da ativa, venha o toque do aviso ou do cartão do topo. Fica na foto também: é por ele que o topo sabe que passou. */
  private void segura(Foto x, String q, JSONObject av, long ate, JSONObject r) {
    try { JSONObject n = av != null ? new JSONObject(av.toString()) : x.fim != null ? new JSONObject(x.fim.toString()) : new JSONObject().put("id", "fim|" + x.p + "|" + x.d).put("t", "fim").put("p", x.p).put("d", x.d).put("e", x.e).put("c", String.format("#%06X", x.c & 0xFFFFFF)).put("n", x.n).put("ti", x.n).put("bts", new JSONArray().put(new JSONObject().put("a", "fiz").put("t", "Fiz")).put(new JSONObject().put("a", "maisTempo").put("t", "Mais 10")));
      JSONObject g = n.optJSONObject("seg") == null ? null : n.optJSONObject("seg").optJSONObject(q); if (ate == 0 && g != null) ate = r.optLong("em") + Math.round(g.optDouble("min", 5) * MIN);
      tiraFim(x.p); if (ate == 0) { x.fim = null; return; } segue(n, q); if ("maisTempo".equals(q) && x.cr > 0) { x.pl = (int) Math.round((ate - x.cr) / (double) MIN); n.put("tx", frase("deu")[1].replace("{m}", String.valueOf(x.pl))); }
      n.remove("falta"); n.put("em", ate); n.put("id", n.optString("id") + "+" + r.optLong("n")); avisos.add(n); if (x.cr > 0) x.fim = new JSONObject(n.toString()).put("falta", ate - x.cr); } catch (JSONException e) { /* sem o aviso, toca o da próxima lista */ }
  }
  private void tiraFim(String p) { for (int i = avisos.size() - 1; i >= 0; i--) if ("fim".equals(avisos.get(i).optString("t")) && p.equals(avisos.get(i).optString("p"))) avisos.remove(i); }
  private static void segue(JSONObject n, String q) throws JSONException {
    JSONObject v = null; if ("mais10".equals(q)) { int k = n.optInt("ad") + 1; n.put("ad", k); if (k >= 2) v = n.optJSONObject("d2"); } else if (n.optJSONObject("seg") != null) v = n.optJSONObject("seg").optJSONObject(q); if (v == null) return;
    n.remove("d2"); n.remove("seg"); for (String k : new String[] {"t", "tx", "bts", "seg"}) if (v.has(k)) n.put(k, v.get(k));
  }

  /** Anota aí: o que tu escreveu no bilhete vai pra fila, e a tela põe no cesto. Por um minuto o topo diz que guardou. */
  static synchronized void anota(Context c, String txt) {
    txt = txt.replaceAll("\\s+", " ").trim(); if (txt.length() > 120) txt = txt.substring(0, 120); long agora = System.currentTimeMillis(), n = Math.max(agora, guarda(c).getLong("n", 0) + 1);
    if (!txt.isEmpty()) { JSONArray f = lista(guarda(c).getString("fila", "[]")); try { f.put(new JSONObject().put("n", n).put("a", "anota").put("p", "").put("d", "").put("em", agora).put("tx", txt)); } catch (JSONException e) { return; }
      guarda(c).edit().putString("fila", f.toString()).putLong("n", n).putString("anotou", txt).putLong("anotouAte", agora + MIN).commit(); }
    muda(c, false);
  }
  static String anotou(Context c) { return guarda(c).getLong("anotouAte", 0) > System.currentTimeMillis() ? guarda(c).getString("anotou", "") : ""; }

  /** Só respira: enquanto vale, o topo é a rede. A tela manda pronta a lista do que muda (frase, balanço, céu); aqui só se escolhe o pedaço desta hora. Nulo: não tem rede agora. */
  JSONObject deitado(long t) {
    if (rede == null || t >= rede.optLong("ate")) return null; JSONArray l = rede.optJSONArray("l"); JSONObject r = null; for (int i = 0; l != null && i < l.length(); i++) { JSONObject x = l.optJSONObject(i); if (x != null && x.optLong("em") <= t) r = x; } return r;
  }
  JSONObject rede() { return rede; }
  /** O que tá no fogo agora: o primeiro que vai tocar. */
  JSONObject fogo(long t) { JSONObject r = null; for (JSONObject a : avisos) if (a.optBoolean("fogo") && a.optLong("em") > t && vale(a) && (r == null || a.optLong("em") < r.optLong("em"))) r = a; return r; }

  /** As frases do topo moram na tela (avisos.js), pra mudar sem instalar de novo. Estas são de reserva. */
  String[] frase(String k) {
    JSONArray a = fala == null ? null : fala.optJSONArray(k); if (a != null && a.length() == 2) return new String[] { a.optString(0), a.optString(1) };
    switch (k) {
      case "vem": return new String[] { "{N}, {h}", "próxima foto no fio{dep}" };
      case "vemSem": return new String[] { "{N}", "próxima foto no fio{dep}" };
      case "agora": return new String[] { "{N}", "o novelo tá aqui{dep}" };
      case "chega": return new String[] { "{N}", "o novelo tá aqui. o fio fica roxo até {ate}" };
      case "sair": return new String[] { "{N}: sai às {h}", "fio esticado até lá{dep}" };
      case "bora": return new String[] { "Bora: {N}", "sai às {h}, o fio vai contigo{dep}" };
      case "reuniao": return new String[] { "{N}", "rolando até {ate}{dep}" };
      case "fimdia": return new String[] { "fio enrolado por hoje.", "amanhã começa com {n}, {h}" };
      case "fimdiaSo": return new String[] { "fio enrolado por hoje.", "agora descansa." };
      case "rola": return new String[] { "{N}", "fio roxo até {ate}{dep}" };
      case "ultima": return new String[] { "", "última foto de hoje. depois é só enrolar o fio" };
      case "quente": return new String[] { "{N}", "{m} min pra sair{dep}" };
      case "firme": return new String[] { "{N}", "{m} min pra começar{dep}" };
      case "anota": return new String[] { "Anota aí", "o que não dá pra esquecer?" };
      case "guardou": return new String[] { "no cesto: {N}", "guardado no cesto" };
      case "conta": return new String[] { "{N}", "contando desde {i}{m}{dep}" };
      case "voltou": return new String[] { "{N}", "contando{m}{dep}" };
      case "tem": return new String[] { ", até {ate}", ", de {m} min" };
      case "passou": return new String[] { "{N}", "passou dos {m} min. terminou?" };
      case "deu": return new String[] { "{N}", "deu {m} min. terminou?" };
      case "pausa": return new String[] { "{N}", "parou em {m}{dep}" };
      case "acabou": return new String[] { "{N}", "deu a hora. acabou?" };
      case "fundo": return new String[] { "", ". em {n} até {ate}" };
      case "fogo": return new String[] { "", "no fogo: tira às {h}" };
      case "dep": return new String[] { "", ". depois, {n} às {h}" };
      default: return new String[] { "", ". depois, {n}" };
    }
  }

  static Plano le(Context c) { JSONObject o; try { o = new JSONObject(guarda(c).getString("plano", "{}")); } catch (JSONException e) { o = new JSONObject(); } return new Plano(c, o, lista(guarda(c).getString("fila", "[]"))); }

  /** Lista nova da tela. O que ela já leu da fila sai da fila. */
  static synchronized boolean recebe(Context c, String txt) {
    try { JSONObject o = new JSONObject(txt); long lida = o.optLong("fila"); JSONArray f = lista(guarda(c).getString("fila", "[]")), fica = new JSONArray(); for (int i = 0; i < f.length(); i++) if (f.optJSONObject(i) != null && f.optJSONObject(i).optLong("n") > lida) fica.put(f.optJSONObject(i));
      guarda(c).edit().putString("plano", txt).putString("fila", fica.toString()).putString("fundo", o.optString("fundo", "#111215")).commit(); } catch (JSONException e) { return false; }
    muda(c, true); return true;
  }
  /** Resposta dada no aviso: entra na fila com a hora do toque. */
  static synchronized void responde(Context c, String acao, JSONObject av, String p, String d) {
    long agora = System.currentTimeMillis(), n = Math.max(agora, guarda(c).getLong("n", 0) + 1); JSONObject r = new JSONObject();
    try { r.put("n", n).put("a", acao).put("p", p).put("d", d).put("em", agora); if (av != null && av.has("tid")) r.put("tid", av.optString("tid"));
      if ("mais10".equals(acao) || "maisTempo".equals(acao)) r.put("ate", agora + 10 * MIN); if ("mais30".equals(acao)) r.put("ate", agora + 30 * MIN); JSONObject g = av == null || av.optJSONObject("seg") == null ? null : av.optJSONObject("seg").optJSONObject(acao); if (g != null && !r.has("ate")) r.put("ate", agora + Math.round(g.optDouble("min", 5) * MIN)); if (r.has("ate") && av != null) r.put("av", av); } catch (JSONException e) { return; }
    JSONArray f = lista(guarda(c).getString("fila", "[]")); f.put(r); guarda(c).edit().putString("fila", f.toString()).putLong("n", n).commit(); muda(c, false);
  }
  static void muda(Context c, boolean daTela) { Plano p = le(c); p.marca(c); Aviso.limpa(c, p, daTela); Aviso.topo(c, p); }

  static String dia(long ms) { Calendar q = Calendar.getInstance(); q.setTimeInMillis(ms - VIRA); return q.get(Calendar.YEAR) + "-" + (q.get(Calendar.MONTH) + 1) + "-" + q.get(Calendar.DAY_OF_MONTH); }
  static String hora(long ms) { Calendar q = Calendar.getInstance(); q.setTimeInMillis(ms); int m = q.get(Calendar.MINUTE); return q.get(Calendar.HOUR_OF_DAY) + "h" + (m == 0 ? "" : m < 10 ? "0" + m : "" + m); }
  Foto foto(String p, String d) { for (Foto x : fotos) if (x.p.equals(p) && x.d.equals(d)) return x; return null; }

  /** Ainda faz sentido chamar? Já respondeu, já começou ou nem começou: não. */
  boolean vale(JSONObject a) {
    String t = a.optString("t"); if ("lembrete".equals(t)) return true; if ("timer".equals(t)) { for (JSONObject r : fila) if ("tirei".equals(r.optString("a")) && r.optString("tid").equals(a.optString("tid"))) return false; return true; }
    Foto x = foto(a.optString("p"), a.optString("d")); if (x == null) return false; if ("perfim".equals(t)) return "rolando".equals(x.s); if (x.respondida()) return false;
    if ("comeca".equals(t)) return !"rolando".equals(x.s); if ("sair".equals(t) && x.per()) return !"rolando".equals(x.s) && !x.saiu; return true;
  }
  static List<String> vistos(Context c) { String s = guarda(c).getString("vistos", ""); return new ArrayList<>(s.isEmpty() ? Collections.<String>emptyList() : Arrays.asList(s.split("\n"))); }

  /** Marca os próximos avisos no relógio do celular. Cada um no seu lugar, pra um não depender do outro. */
  void marca(Context c) {
    AlarmManager am = c.getSystemService(AlarmManager.class); long agora = System.currentTimeMillis(); Set<String> v = new LinkedHashSet<>(vistos(c)); List<JSONObject> l = new ArrayList<>(); for (JSONObject a : avisos) if (a.optLong("em") > agora && !v.contains(a.optString("id"))) l.add(a);
    Collections.sort(l, (x, y) -> Long.compare(x.optLong("em"), y.optLong("em"))); boolean certa = horaCerta(c);
    for (int i = 0; i < ALARMES; i++) { PendingIntent pi = pi(c, "toca", "alarme/" + i, null); if (i >= l.size()) { am.cancel(pi); continue; } long em = l.get(i).optLong("em");
      if (l.get(i).optBoolean("fogo") && certa) am.setAlarmClock(new AlarmManager.AlarmClockInfo(em, abre(c, "")), pi); // panela no fogo: o jeito mais forte que o Android tem
      else if (certa) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, em, pi); else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, em, pi); }
    long m = proxima(agora); PendingIntent pv = pi(c, "vira", "vira", null); long z = guarda(c).getLong("anotouAte", 0); if (z > agora && z < m) m = z; if (m > 0 && certa) am.setExact(AlarmManager.RTC, m, pv); /* na hora certa, mas sem acordar o celular: dormindo, ele vira quando a tela acender */ else if (m > 0) am.set(AlarmManager.RTC, m, pv); else am.cancel(pv); // o fio do topo anda sem acordar o celular
  }
  /** Quando o fio do topo muda de foto: a próxima que chega, a que passa da hora, ou o dia que vira. */
  private long proxima(long agora) {
    long m = 0; for (Foto x : fotos) for (long k : new long[] {x.em, x.ate, x.reu ? x.ate + Agenda.ESPERA : 0, x.limite()}) if (k > agora && (m == 0 || k < m)) m = k;
    for (Foto x : fotos) if ("rolando".equals(x.s) && x.ate - 5 * MIN > agora && (m == 0 || x.ate - 5 * MIN < m)) m = x.ate - 5 * MIN; // a hora do Fechei
    for (Foto x : fotos) { if (x.quente(agora)) { long k = x.sai > agora ? x.sai - (x.sai - agora - 1) / MIN * MIN : x.fimQuente(); if (k <= agora) k = agora + MIN; if (m == 0 || k < m) m = k; } else if (x.q > agora && !x.respondida() && (m == 0 || x.q < m)) m = x.q; } // esquenta, e conta os minutos
    if (rede != null) { JSONArray l = rede.optJSONArray("l"); for (int i = 0; l != null && i <= l.length(); i++) { long k = i == l.length() ? rede.optLong("ate") : l.optJSONObject(i) == null ? 0 : l.optJSONObject(i).optLong("em"); if (k > agora && (m == 0 || k < m)) m = k; } }
    Calendar q = Calendar.getInstance(); q.setTimeInMillis(agora - VIRA); q.set(Calendar.HOUR_OF_DAY, 0); q.set(Calendar.MINUTE, 0); q.set(Calendar.SECOND, 1); q.set(Calendar.MILLISECOND, 0); q.add(Calendar.DAY_OF_MONTH, 1); long vira = q.getTimeInMillis() + VIRA; return m == 0 || vira < m ? vira : m;
  }
  /** Chegou a hora: toca o que venceu. Celular que ficou desligado não despeja o atraso: só o timer ainda avisa. */
  static synchronized void toca(Context c) {
    Plano p = le(c); long agora = System.currentTimeMillis(); List<String> v = vistos(c); boolean novo = false;
    for (JSONObject a : p.avisos) { long em = a.optLong("em"); String id = a.optString("id"); if (em > agora + 900 || v.contains(id)) continue; v.add(id); novo = true; boolean timer = "timer".equals(a.optString("t"));
      if (agora - em > (timer ? 6 * HORA : 30 * MIN) || !p.vale(a)) continue; if (Tela.naFrente && !a.optBoolean("fogo") && !"lembrete".equals(a.optString("t"))) continue; // com o app aberto, quem chama é a tela
      Aviso.toca(c, p, a, agora); }
    if (novo) { while (v.size() > 300) v.remove(0); guarda(c).edit().putString("vistos", String.join("\n", v)).commit(); } p.marca(c); Aviso.topo(c, p);
  }

  static boolean horaCerta(Context c) { return Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms(); }
  static PendingIntent pi(Context c, String acao, String qual, JSONObject av) { Intent i = new Intent(c, Toca.class).setAction(acao).setData(Uri.fromParts("fio", qual, null)); if (av != null) i.putExtra("av", av.toString()); return PendingIntent.getBroadcast(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
  static PendingIntent abre(Context c, String p) { return PendingIntent.getActivity(c, 0, new Intent(c, Tela.class).setAction("abre").setData(Uri.fromParts("fio", "abre/" + p, null)).putExtra("p", p).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
}

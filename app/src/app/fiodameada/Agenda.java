package app.fiodameada;

import android.Manifest;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.ComponentName;
import android.content.ContentUris;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.net.Uri;
import android.provider.CalendarContract.Attendees;
import android.provider.CalendarContract.Calendars;
import android.provider.CalendarContract.Events;
import android.provider.CalendarContract.Instances;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** As reuniões da agenda do celular. O fio só lê: nada aqui escreve na agenda, e o que foi lido fica neste celular (não vai na cópia). */
final class Agenda {
  private static final long DIA = 24 * Plano.HORA; private static final int VIGIA = 126; static final String TEAMS = "com.microsoft.teams", OUTLOOK = "com.microsoft.office.outlook";
  private static final Pattern LINK = Pattern.compile("https://(?:teams\\.microsoft\\.com|teams\\.live\\.com|teams\\.cloud\\.microsoft|meet\\.google\\.com|[\\w-]+\\.zoom\\.us|zoom\\.us|[\\w-]+\\.webex\\.com)/[^\\s<>\"'\\])]+", Pattern.CASE_INSENSITIVE);
  private static final Pattern CAIU = Pattern.compile("^\\s*(cancel(ed|led|ado|ada)|declined|recusad[oa])\\s*:.*", Pattern.CASE_INSENSITIVE | Pattern.DOTALL), GENERICO = Pattern.compile(".*(https?://|microsoft teams|google meet|zoom).*", Pattern.CASE_INSENSITIVE | Pattern.DOTALL);
  private Agenda() {}

  static boolean pode(Context c) { return c.checkSelfPermission(Manifest.permission.READ_CALENDAR) == PackageManager.PERMISSION_GRANTED; }
  static boolean tem(Context c, String pacote) { return c.getPackageManager().getLaunchIntentForPackage(pacote) != null; }
  private static String s(Cursor q, int i) { String x = q.getString(i); return x == null ? "" : x.trim(); }

  /** As agendas do celular: id → { nome, conta, é da Microsoft? }. */
  private static Map<String, String[]> todas(Context c) {
    Map<String, String[]> r = new LinkedHashMap<>(); if (!pode(c)) return r;
    try (Cursor q = c.getContentResolver().query(Calendars.CONTENT_URI, new String[] {Calendars._ID, Calendars.CALENDAR_DISPLAY_NAME, Calendars.ACCOUNT_NAME, Calendars.ACCOUNT_TYPE}, null, null, Calendars._ID)) {
      while (q != null && q.moveToNext()) { String tipo = s(q, 3).toLowerCase(); r.put(q.getString(0), new String[] { s(q, 1), s(q, 2), tipo.contains("outlook") || tipo.contains("exchange") || tipo.contains("office") || tipo.contains("microsoft") ? "1" : "" }); }
    } catch (RuntimeException e) { /* celular sem agenda: segue sem */ } return r;
  }
  /** As que ele escolheu. Enquanto não mexeu, valem as da Microsoft, que é onde moram as do Teams. */
  private static Set<String> usa(Context c, Map<String, String[]> todas) {
    Set<String> r = new HashSet<>(); String x = Plano.guarda(c).getString("agendas", null);
    if (x == null) { for (Map.Entry<String, String[]> a : todas.entrySet()) if (!a.getValue()[2].isEmpty()) r.add(a.getKey()); return r; }
    JSONArray l = Plano.lista(x); for (int i = 0; i < l.length(); i++) if (todas.containsKey(l.optString(i))) r.add(l.optString(i)); return r;
  }
  static void usa(Context c, String txt) { Plano.guarda(c).edit().putString("agendas", Plano.lista(txt).toString()).commit(); recarrega(c); }

  /** Pros Ajustes: quais existem, quais eu leio e quantas reuniões vêm. */
  static String lista(Context c, boolean widget) {
    JSONObject o = new JSONObject(); JSONArray l = new JSONArray(), reu = guardadas(c); long agora = System.currentTimeMillis();
    try { Map<String, String[]> t = todas(c); Set<String> u = usa(c, t); for (Map.Entry<String, String[]> a : t.entrySet()) { int n = 0; for (int i = 0; i < reu.length(); i++) if (a.getKey().equals(reu.optJSONObject(i).optString("cal")) && reu.optJSONObject(i).optLong("ate") > agora) n++;
        l.put(new JSONObject().put("id", a.getKey()).put("nome", a.getValue()[0].isEmpty() ? "Agenda" : a.getValue()[0]).put("conta", a.getValue()[1]).put("ms", !a.getValue()[2].isEmpty()).put("on", u.contains(a.getKey())).put("n", n)); }
      o.put("pode", pode(c)).put("outlook", tem(c, OUTLOOK)).put("widget", widget).put("l", l); } catch (JSONException e) { /* não acontece */ }
    return o.toString();
  }

  /** As reuniões entre duas horas. Ficam de fora: dia inteiro, cancelada, recusada, marcada como livre, e bloco de meio dia pra cima. */
  static JSONArray busca(Context c, long de, long ate) {
    JSONArray r = new JSONArray(); Map<String, String[]> t = todas(c); Set<String> u = usa(c, t), vi = new HashSet<>(); if (u.isEmpty()) return r; StringBuilder ids = new StringBuilder(); for (String x : u) ids.append(ids.length() == 0 ? "" : ",").append(Long.parseLong(x));
    Uri.Builder b = Instances.CONTENT_URI.buildUpon(); ContentUris.appendId(b, de); ContentUris.appendId(b, ate); boolean teams = tem(c, TEAMS);
    try (Cursor q = c.getContentResolver().query(b.build(), new String[] {Instances.EVENT_ID, Instances.BEGIN, Instances.END, Instances.TITLE, Instances.EVENT_LOCATION, Instances.DESCRIPTION, Instances.STATUS, Instances.SELF_ATTENDEE_STATUS, Instances.AVAILABILITY, Instances.CALENDAR_ID}, Instances.ALL_DAY + "=0 AND " + Instances.CALENDAR_ID + " IN (" + ids + ")", null, Instances.BEGIN)) {
      while (q != null && q.moveToNext() && r.length() < 400) { long em = q.getLong(1), fim = q.getLong(2); String n = s(q, 3), local = s(q, 4), cal = q.getString(9); boolean ms = t.containsKey(cal) && !t.get(cal)[2].isEmpty();
        if (fim <= em || fim - em > 12 * Plano.HORA || em < de || !q.isNull(6) && q.getInt(6) == Events.STATUS_CANCELED || !q.isNull(7) && q.getInt(7) == 2 || !q.isNull(8) && q.getInt(8) == Events.AVAILABILITY_FREE || CAIU.matcher(n).matches() || !vi.add(em + "|" + n.toLowerCase())) continue; // 2 = recusou
        Matcher m = LINK.matcher((local + "\n" + s(q, 5)).replace("&amp;", "&")); String link = m.find() ? m.group() : "";
        r.put(new JSONObject().put("id", "ag-" + q.getLong(0) + "-" + em).put("em", em).put("ate", fim).put("n", n).put("l", GENERICO.matcher(local).matches() ? "" : local.length() > 40 ? local.substring(0, 39) + "…" : local).put("u", link).put("t", ms ? 1 : 0).put("cal", cal).put("b", !link.isEmpty() ? "Entrar" : ms && teams ? "Abrir o Teams" : "Ver na agenda")); }
    } catch (RuntimeException | JSONException e) { /* a agenda não respondeu: fica com o que já tem */ } return r;
  }
  /** Pra tela: da semana passada até daqui a cinco. */
  static String praTela(Context c) { long h = System.currentTimeMillis(); JSONArray l = busca(c, h - 8 * DIA, h + 35 * DIA); quem(c, l); return l.toString(); }

  /** Quem vai (128): só pra tela, na hora de mostrar. Não fica guardado em lugar nenhum. Vão os três primeiros nomes e quantos são; ele mesmo, sala e quem recusou ficam de fora. */
  private static void quem(Context c, JSONArray l) {
    StringBuilder ids = new StringBuilder(); Set<String> vi = new HashSet<>(); for (int i = 0; i < l.length(); i++) { String ev = l.optJSONObject(i).optString("id").split("-")[1]; if (vi.add(ev)) ids.append(ids.length() == 0 ? "" : ",").append(Long.parseLong(ev)); } if (vi.isEmpty()) return;
    Set<String> eu = new HashSet<>(); Map<String, List<List<String>>> g = new HashMap<>(); // por reunião: quem chamou, quem aceitou, quem não respondeu
    try (Cursor q = c.getContentResolver().query(Calendars.CONTENT_URI, new String[] {Calendars.OWNER_ACCOUNT, Calendars.ACCOUNT_NAME}, null, null, null)) { while (q != null && q.moveToNext()) { eu.add(s(q, 0).toLowerCase()); eu.add(s(q, 1).toLowerCase()); } } catch (RuntimeException e) { /* sem conta: ninguém é ele */ }
    try (Cursor q = c.getContentResolver().query(Attendees.CONTENT_URI, new String[] {Attendees.EVENT_ID, Attendees.ATTENDEE_NAME, Attendees.ATTENDEE_EMAIL, Attendees.ATTENDEE_RELATIONSHIP, Attendees.ATTENDEE_STATUS, Attendees.ATTENDEE_TYPE, Attendees._ID}, Attendees.EVENT_ID + " IN (" + ids + ")", null, Attendees._ID)) {
      while (q != null && q.moveToNext()) { String mail = s(q, 2).toLowerCase(), n = nome(s(q, 1), mail); if (n.isEmpty() || !mail.isEmpty() && eu.contains(mail) || q.getInt(4) == Attendees.ATTENDEE_STATUS_DECLINED || q.getInt(5) == Attendees.TYPE_RESOURCE || !vi.add(q.getString(0) + "|" + (mail.isEmpty() ? n : mail))) continue;
        List<List<String>> x = g.get(q.getString(0)); if (x == null) { x = new ArrayList<>(); for (int i = 0; i < 3; i++) x.add(new ArrayList<String>()); g.put(q.getString(0), x); } x.get(q.getInt(3) == Attendees.RELATIONSHIP_ORGANIZER ? 0 : q.getInt(4) == Attendees.ATTENDEE_STATUS_ACCEPTED ? 1 : 2).add(n); }
    } catch (RuntimeException e) { return; } // a agenda não disse quem vai: a linha some
    for (int i = 0; i < l.length(); i++) try { JSONObject r = l.getJSONObject(i); List<List<String>> x = g.get(r.optString("id").split("-")[1]); if (x == null) continue; JSONArray n = new JSONArray(); int tot = 0; for (List<String> y : x) for (String z : y) { if (tot++ < 3) n.put(z); } r.put("q", n).put("qn", tot); } catch (JSONException e) { /* essa vai sem */ }
  }
  /** O primeiro nome, do jeito que se fala: "MOTA, Rui (TI)" e "rui.mota@…" viram Rui. */
  static String nome(String n, String mail) {
    n = n.replaceAll("[(\\[].*", "").trim(); if (n.isEmpty() || n.contains("@")) { n = (n.isEmpty() ? mail : n).split("@", 2)[0].replaceAll("[._\\-+]+", " ").trim(); } int v = n.indexOf(','); if (v >= 0 && v < n.length() - 1) n = n.substring(v + 1).trim();
    n = n.split("\\s+")[0]; if (n.isEmpty()) return ""; if (n.equals(n.toUpperCase()) || n.equals(n.toLowerCase())) n = n.toLowerCase(); int k = n.offsetByCodePoints(0, 1); n = n.substring(0, k).toUpperCase() + n.substring(k); return n.length() > 18 ? n.substring(0, 17) + "…" : n;
  }

  static JSONArray guardadas(Context c) { return Plano.lista(Plano.guarda(c).getString("reunioes", "[]")); }
  /** Lê de novo o que vale pro topo e pro widget: ontem até daqui a oito dias. Diz se mudou alguma coisa. */
  static synchronized boolean recarrega(Context c) {
    long h = System.currentTimeMillis(); String novo = busca(c, h - DIA, h + 8 * DIA).toString(), velho = Plano.guarda(c).getString("reunioes", "[]");
    Plano.guarda(c).edit().putString("reunioes", novo).putLong("reuEm", h).commit(); vigia(c, false); return !novo.equals(velho);
  }
  /** De garantia: quando o fio anda sozinho, se faz mais de meia hora que ninguém olha a agenda, olha. */
  static void espia(Context c) { long h = System.currentTimeMillis(), k = Plano.guarda(c).getLong("reuEm", 0); if (pode(c) && (h - k > 30 * Plano.MIN || h < k)) recarrega(c); }
  /** O Android avisa quando a agenda muda, mesmo com o fio fechado. Vale uma vez só: quem acorda marca de novo. */
  static void vigia(Context c, boolean deNovo) {
    JobScheduler j = c.getSystemService(JobScheduler.class); if (!pode(c)) { j.cancel(VIGIA); return; } if (!deNovo && j.getPendingJob(VIGIA) != null) return; // quem tá rodando ainda conta como marcado: por isso ele mesmo marca de novo, à força
    j.schedule(new JobInfo.Builder(VIGIA, new ComponentName(c, Vigia.class)).addTriggerContentUri(new JobInfo.TriggerContentUri(android.provider.CalendarContract.CONTENT_URI, JobInfo.TriggerContentUri.FLAG_NOTIFY_FOR_DESCENDANTS)).setTriggerContentUpdateDelay(1500).setTriggerContentMaxDelay(10000).build());
  }

  /** A pilha (128): reuniões que começam juntas dividem um pregador. Tem a vez a última que ele escolheu; sem escolha, a que acaba antes. Acabou, ou ele disse que foi: vem a outra. A mesma regra da tela (Motor.naFrente).
   *  Devolve desde quando cada uma tá na frente; a que tá atrás vem com -1. */
  private static Map<String, Long> pilha(JSONArray l, JSONObject cfg, Set<String> nao, long agora) {
    Map<String, Long> r = new HashMap<>(); Map<Long, List<JSONObject>> g = new HashMap<>(); JSONArray f = cfg == null ? null : cfg.optJSONArray("frente"); JSONObject des = cfg == null ? null : cfg.optJSONObject("des"); Map<String, Integer> quis = new HashMap<>(); for (int i = 0; f != null && i < f.length(); i++) quis.put(f.optString(i), i);
    for (int i = 0; i < l.length(); i++) { JSONObject x = l.optJSONObject(i); if (x == null) continue; List<JSONObject> y = g.get(x.optLong("em")); if (y == null) g.put(x.optLong("em"), y = new ArrayList<>()); y.add(x); }
    for (List<JSONObject> y : g.values()) { if (y.size() < 2) continue; y.sort((a, b) -> { int k = Integer.compare(vez(quis, b), vez(quis, a)); return k != 0 ? k : Long.compare(a.optLong("ate"), b.optLong("ate")); }); JSONObject a = null; long desde = y.get(0).optLong("em");
      for (JSONObject x : y) { boolean n = nao.contains(x.optString("id")); if (x.optLong("ate") > agora && !n) { a = x; break; } if (!n) desde = Math.max(desde, x.optLong("ate")); } if (a == null) a = y.get(0);
      for (JSONObject x : y) r.put(x.optString("id"), x != a ? -1L : Math.max(desde, des == null ? 0 : des.optLong(x.optString("id")))); }
    return r;
  }
  private static int vez(Map<String, Integer> quis, JSONObject x) { Integer k = quis.get(x.optString("id")); return k == null ? -1 : k; }

  /** O emoji do começo do nome já tá na foto: não repete. */
  static String semEmoji(String n) { String s = n.replaceFirst("^[\\p{So}\\p{Sk}\\p{Mn}\\p{Me}\\x{1F000}-\\x{1FAFF}\\x{200D}\\x{FE0F}\\s]+", "").trim(); return s.isEmpty() ? n : s; }
  /** Deu a hora e ele não disse que saiu: espera meia hora. */
  static final long ESPERA = 30 * Plano.MIN;

  /** Pendura as reuniões no meio das fotos que a tela mandou. A tela diz a cor, o emoji e a quais ele não vai. */
  static void pendura(Context c, List<Foto> fotos, JSONObject cfg, boolean priv, JSONArray fila) {
    JSONArray l = guardadas(c), nao = cfg == null ? null : cfg.optJSONArray("nao"); if (l.length() == 0 || !pode(c)) return; JSONObject emo = cfg == null ? null : cfg.optJSONObject("emo"); Set<String> n = new HashSet<>(); for (int i = 0; nao != null && i < nao.length(); i++) n.add(nao.optString(i)); long agora = System.currentTimeMillis(); JSONObject atv = cfg == null ? null : cfg.optJSONObject("atv"); // tô nela (134)
    try { if (cfg != null) { JSONArray fr = cfg.optJSONArray("frente") == null ? new JSONArray() : new JSONArray(cfg.optJSONArray("frente").toString()); boolean mais = false; for (int i = 0; i < fila.length(); i++) { JSONObject r = fila.optJSONObject(i); if (r == null) continue; String a = r.optString("a"); if (!r.optString("p").startsWith("ag-")) continue; if ("tonela".equals(a) || "retomar".equals(a)) { fr.put(r.optString("p")); mais = true; } else if ("fiz".equals(a)) n.add(r.optString("p")); } if (mais) cfg = new JSONObject(cfg.toString()).put("frente", fr); }
      if (atv != null) for (int i = 0; i < l.length(); i++) { JSONObject r = l.getJSONObject(i), x = atv.optJSONObject(r.optString("id")); if (x != null) r.put("fimR", x.optLong("ate")).put("ate", x.optLong("ate") + ESPERA); } } catch (JSONException e) { /* fica a ordem de antes */ }
    Map<String, Long> fim = new HashMap<>(); for (int i = 0; i < fila.length(); i++) { JSONObject r = fila.optJSONObject(i); if (r == null) continue; String a = r.optString("a"), id = r.optString("p"); if ("tonela".equals(a) && !fim.containsKey(id)) fim.put(id, 0L); if ("maisTempo".equals(a)) fim.put(id, Math.max(r.optLong("ate"), fim.containsKey(id) ? fim.get(id) : 0L)); }
    for (int i = 0; i < l.length(); i++) try { JSONObject r = l.getJSONObject(i); Long k = fim.get(r.optString("id")); if (k == null) continue; long z = Math.max(k, r.has("fimR") ? r.optLong("fimR") : r.optLong("ate")); r.put("fimR", z).put("ate", z + ESPERA); } catch (JSONException e) { /* segue nas outras */ } // entrou pelo aviso e a tela ainda não soube: quando dá a hora ela pergunta, não some (137)
    Map<String, Long> pilha = pilha(l, cfg, n, agora);
    for (int i = 0; i < l.length(); i++) try { JSONObject r = l.getJSONObject(i), bt = new JSONObject().put("a", "tonela").put("t", "Tô nela"), x = atv == null ? null : atv.optJSONObject(r.optString("id")); String id = r.optString("id"); Long desde = pilha.get(id); if (desde != null && desde < 0) continue; String nome = priv || r.optString("n").isEmpty() ? "Reunião" : semEmoji(r.optString("n")); long em = r.optLong("em"), ate = r.has("fimR") ? r.optLong("fimR") : r.optLong("ate"); boolean conta = x != null && x.has("cr"); JSONObject o = new JSONObject(); if (conta) o.put("at", true).put("cr", x.optLong("cr")); else if (x != null) o.put("pau", x.optLong("pau")); if (x != null) em = Math.min(em, x.optLong("ini", em));
      fotos.add(new Foto(o.put("p", id).put("d", Plano.dia(em)).put("em", em).put("ate", ate).put("q", em - 20 * Plano.MIN).put("sai", em).put("firme", true).put("reu", true).put("des", desde == null ? em : desde).put("n", nome.length() > 40 ? nome.substring(0, 39) + "…" : nome).put("e", priv ? "🗣️" : emo != null && emo.has(id) ? emo.optString(id) : r.optInt("t") == 1 ? "🧑🏻‍💻" : "🗣️").put("h", Plano.hora(r.optLong("em"))).put("s", n.contains(id) ? "deixado" : (r.has("fimR") ? ate + ESPERA : ate) <= agora ? "ok" : "vem")
          .put("c", cfg == null ? "#6fa3e8" : cfg.optString(r.optInt("t") == 1 ? "cT" : "cP", "#6fa3e8")).put("bt", bt).put("bq", bt))); } catch (JSONException e) { /* essa não deu: segue nas outras */ }
  }

  /** Entrar: o link da reunião; sem link, o Teams; sem o Teams, a reunião na agenda do celular. */
  static Intent entra(Context c, String id) {
    JSONObject r = null; JSONArray l = guardadas(c); for (int i = 0; i < l.length(); i++) if (id.equals(l.optJSONObject(i).optString("id"))) r = l.optJSONObject(i); String[] k = id.split("-"); long ev, em; try { ev = Long.parseLong(k[1]); em = Long.parseLong(k[2]); } catch (RuntimeException e) { return null; }
    if (r == null) { l = busca(c, em - 1000, em + 1000); for (int i = 0; i < l.length(); i++) if (id.equals(l.optJSONObject(i).optString("id"))) r = l.optJSONObject(i); }
    Intent i = r != null && !r.optString("u").isEmpty() ? new Intent(Intent.ACTION_VIEW, Uri.parse(r.optString("u"))) : r != null && r.optString("b").endsWith("Teams") ? c.getPackageManager().getLaunchIntentForPackage(TEAMS) : null;
    if (i == null) { i = new Intent(Intent.ACTION_VIEW, ContentUris.withAppendedId(Events.CONTENT_URI, ev)).putExtra("beginTime", em); if (r != null) i.putExtra("endTime", r.optLong("ate")); } return i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
  }
}

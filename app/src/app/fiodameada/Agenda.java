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
import android.provider.CalendarContract.Calendars;
import android.provider.CalendarContract.Events;
import android.provider.CalendarContract.Instances;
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
  static String praTela(Context c) { long h = System.currentTimeMillis(); return busca(c, h - 8 * DIA, h + 35 * DIA).toString(); }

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

  /** Pendura as reuniões no meio das fotos que a tela mandou. A tela diz a cor, o emoji e a quais ele não vai. */
  static void pendura(Context c, List<Foto> fotos, JSONObject cfg, boolean priv) {
    JSONArray l = guardadas(c), nao = cfg == null ? null : cfg.optJSONArray("nao"); if (l.length() == 0 || !pode(c)) return; JSONObject emo = cfg == null ? null : cfg.optJSONObject("emo"); Set<String> n = new HashSet<>(); for (int i = 0; nao != null && i < nao.length(); i++) n.add(nao.optString(i)); long agora = System.currentTimeMillis();
    for (int i = 0; i < l.length(); i++) try { JSONObject r = l.getJSONObject(i), bt = new JSONObject().put("a", "entrar").put("t", r.optString("b")); String id = r.optString("id"), nome = priv || r.optString("n").isEmpty() ? "Reunião" : r.optString("n"); long em = r.optLong("em"), ate = r.optLong("ate");
      fotos.add(new Foto(new JSONObject().put("p", id).put("d", Plano.dia(em)).put("em", em).put("ate", ate).put("q", em - 20 * Plano.MIN).put("sai", em).put("firme", true).put("reu", true).put("n", nome.length() > 40 ? nome.substring(0, 39) + "…" : nome).put("e", emo == null || priv ? "🗣️" : emo.optString(id, "🗣️")).put("h", Plano.hora(em)).put("s", n.contains(id) ? "deixado" : ate <= agora ? "ok" : "vem")
          .put("c", cfg == null ? "#6fa3e8" : cfg.optString(r.optInt("t") == 1 ? "cT" : "cP", "#6fa3e8")).put("bt", bt).put("bq", bt))); } catch (JSONException e) { /* essa não deu: segue nas outras */ }
  }

  /** Entrar: o link da reunião; sem link, o Teams; sem o Teams, a reunião na agenda do celular. */
  static Intent entra(Context c, String id) {
    JSONObject r = null; JSONArray l = guardadas(c); for (int i = 0; i < l.length(); i++) if (id.equals(l.optJSONObject(i).optString("id"))) r = l.optJSONObject(i); String[] k = id.split("-"); long ev, em; try { ev = Long.parseLong(k[1]); em = Long.parseLong(k[2]); } catch (RuntimeException e) { return null; }
    if (r == null) { l = busca(c, em - 1000, em + 1000); for (int i = 0; i < l.length(); i++) if (id.equals(l.optJSONObject(i).optString("id"))) r = l.optJSONObject(i); }
    Intent i = r != null && !r.optString("u").isEmpty() ? new Intent(Intent.ACTION_VIEW, Uri.parse(r.optString("u"))) : r != null && r.optString("b").endsWith("Teams") ? c.getPackageManager().getLaunchIntentForPackage(TEAMS) : null;
    if (i == null) { i = new Intent(Intent.ACTION_VIEW, ContentUris.withAppendedId(Events.CONTENT_URI, ev)).putExtra("beginTime", em); if (r != null) i.putExtra("endTime", r.optLong("ate")); } return i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
  }
  static PendingIntent pi(Context c, String id) { Intent i = entra(c, id); return i == null ? Plano.abre(c, id) : PendingIntent.getActivity(c, 0, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }
}

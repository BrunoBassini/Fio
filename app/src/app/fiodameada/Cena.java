package app.fiodameada;

import org.json.JSONArray;
import org.json.JSONObject;


/** O pedaço do fio que cabe num aviso: a foto do meio, a de antes e a que vem. */
final class Cena {
  Foto ant, meio, prox, prox2, rola; boolean veio, quente; long agora;

  /** A cor do fio: 0 limão, 1 roxo, 2 terracota. Sair ganha do trabalho. */
  int tom() { return quente ? 2 : rola != null ? 1 : 0; }

  /** O agora do dia, igual à tela Hoje: a última cuja hora chegou e ninguém respondeu; senão o período aberto; senão a próxima. */
  static Cena agora(Plano p, long t) {
    String d = Plano.dia(t); Cena k = new Cena();
    for (Foto x : p.fotos) { if (!x.d.equals(d)) continue; if (x.rolando(t)) { if (k.rola == null) k.rola = x; continue; } if (x.respondida() || x.em > t || t >= x.ate + (x.reu && (x.at || x.pau >= 0) ? Agenda.ESPERA : 0) || x.so) continue; if (k.meio == null || x.at || !k.meio.at && x.desde() >= k.meio.desde()) k.meio = x; }
    for (Foto x : p.fotos) if (x.d.equals(d) && x.quente(t) && !(x.firme && k.meio != null && k.meio.conta())) { k.meio = x; k.quente = true; break; } k.agora = t;
    k.veio = k.meio != null && (!k.quente || t >= k.meio.sai); if (k.meio == null && k.rola != null) { k.meio = k.rola; k.veio = true; }
    if (k.meio == null) for (Foto x : p.fotos) if (x.d.equals(d) && !x.respondida() && x.em > t) { k.meio = x; break; }
    if (k.meio == null) return null; k.volta(p, k.meio == k.rola ? t : k.meio.desde()); return k;
  }
  /** A cena de um aviso que tocou: no meio, a foto dele. */
  static Cena de(Plano p, Foto meio, long em) {
    Cena k = new Cena(); k.meio = meio; k.veio = true; for (Foto x : p.fotos) if (x.d.equals(Plano.dia(em)) && x != meio && x.rolando(em)) { k.rola = x; break; } if (meio.rolando(em)) k.rola = meio; k.agora = System.currentTimeMillis(); k.quente = meio.quente(k.agora); k.volta(p, em); return k;
  }
  private boolean par(Foto x) { return x == meio || x == rola || x.sair() || (!meio.dono.isEmpty() && x.p.equals(meio.dono)); }
  private void volta(Plano p, long em) {
    String d = Plano.dia(em); for (Foto x : p.fotos) { if (!x.d.equals(d) || par(x) || "deixado".equals(x.s)) continue; if (x.em < em || (x.em == em && x.respondida())) ant = x; else if (!x.respondida()) { if (prox == null) prox = x; else if (prox2 == null) prox2 = x; } }
    if (ant == null && rola != null && rola != meio) ant = rola;
  }
  /** Título e texto do topo. As frases vêm da tela: {N} nome, {n} nome em minúscula, {h} hora, {ate} até quando, {dep} o que vem depois. */
  String[] fala(Plano p) {
    if (meio.passou(agora)) { long m = Math.round((meio.limite() - meio.cr) / (double) Plano.MIN); String[] f = p.frase(meio.reu ? "acabou" : "passou"); // deu o tempo: a pergunta mora aqui, no mesmo cartão
      return new String[] { enche(f[0], meio, ""), cinco() ? meio.fim.optString("tx") : enche((m == 1 ? f[1].replace("dos {m}", "de {m}") : f[1]).replace("{m}", String.valueOf(m)), meio, "") }; }
    if (meio.conta() || meio.pausada()) { String[] f = p.frase(!meio.conta() ? "pausa" : meio.vol ? "voltou" : "conta"); boolean fundo = rola != null && rola != meio; // o que tá de fundo ganha do que vem depois
      long de = meio.pl > 0 ? meio.pl : meio.limite() > 0 ? Math.round((meio.limite() - meio.cr) / (double) Plano.MIN) : 0; String tem = !meio.conta() ? Foto.relogio(meio.pau) : meio.reu ? p.frase("tem")[0] : de > 0 ? p.frase("tem")[1].replace("{m}", String.valueOf(de)) : "";
      String dep = fundo ? enche(p.frase("fundo")[1], rola, "") : prox == null ? "" : enche(p.frase(prox.h.isEmpty() ? "depSem" : "dep")[1], prox, ""); return new String[] { enche(f[0], meio, ""), enche(f[1].replace("{m}", tem).replace("{i}", Plano.hora(meio.cr)), meio, dep) }; }
    String k = quente && min() > 0 ? (meio.firme ? "firme" : "quente") : meio == rola ? "rola" : meio.sair() ? (veio ? "bora" : "sair") : veio ? (meio.per() ? "chega" : meio.reu ? "reuniao" : "agora") : meio.h.isEmpty() ? "vemSem" : "vem"; String[] f = p.frase(k);
    String dep = prox == null ? "" : enche(p.frase(prox.h.isEmpty() ? "depSem" : "dep")[1], prox, ""), tx = prox == null && ("agora".equals(k) || k.startsWith("vem")) ? p.frase("ultima")[1] : f[1].replace("{m}", String.valueOf(min())); return new String[] { enche(f[0], meio, ""), enche(tx, meio, dep) };
  }
  /** Minutos que faltam, contando o que já começou: igual à tela. */
  long min() { return quente ? (meio.sai - agora + Plano.MIN - 1) / Plano.MIN : 0; }
  /** A rede só fica se não tem nada pedindo: foto que chegou e fio quente ganham dela. */
  static boolean deita(Cena q, long t) { return q == null || !q.quente && (!q.veio || q.meio == q.rola && !("fechei".equals(q.meio.botao) && t >= q.meio.ate - 5 * Plano.MIN)); }
  /** O botão desta hora, ou nada: foto que ainda não chegou não tem, pra não marcar sem querer. Reunião deixa entrar desde que esquenta. */
  String[] botao(long t) {
    boolean sai = quente && !meio.botaoQ.isEmpty(); String b = sai ? meio.botaoQ : meio.botao, tx = sai ? meio.botaoQTxt : meio.botaoTxt; if (b.isEmpty()) return new String[] {"", ""};
    boolean vale = "tonela".equals(b) ? quente || veio : sai ? t >= meio.em : meio == rola ? t >= meio.ate - 5 * Plano.MIN && "fechei".equals(meio.botao) : veio; return vale ? new String[] {b, tx} : new String[] {"", ""};
  }
  /** Os 5 minutinhos do "só começar": quando dão, a pergunta é outra. */
  private boolean cinco() { JSONArray b = meio.fim == null ? null : meio.fim.optJSONArray("bts"); return b != null && b.optJSONObject(0) != null && "sigo".equals(b.optJSONObject(0).optString("a")); }
  /** Os botões da ativa: Fiz e Já volto; passou do tempo, entra o Mais 10. Pausada: Retomar e Fiz. Nas outras, um só (ou nenhum). */
  String[][] botoes(long t) {
    String fiz = meio.reu ? "Saí" : "Fiz"; String[] mais = {"maisTempo", "Mais 10"}, volto = {"jaVolto", "Já volto"}; if (meio.passou(t)) return cinco() ? new String[][] {{"sigo", "Sigo"}, {"paro", "Paro por aqui"}} : meio.reu ? new String[][] {{"fiz", fiz}, mais} : new String[][] {{"fiz", fiz}, mais, volto}; if (meio.conta()) return new String[][] {{"fiz", fiz}, {"jaVolto", "Já volto"}}; if (meio.pausada()) return new String[][] {{"retomar", "Retomar"}, {"fiz", fiz}}; String[] b = botao(t); return b[0].isEmpty() ? new String[0][] : new String[][] {b};
  }
  /** O que tá no fogo, escrito. Só entra junto da ativa: é a hora em que dá pra esquecer. */
  String fogo(Plano p) { JSONObject x = meio.conta() || meio.pausada() ? p.fogo(agora) : null; return x == null ? "" : "🔥 " + p.frase("fogo")[1].replace("{h}", Plano.hora(x.optLong("em"))); }
  static String enche(String s, Foto x, String dep) { return s.replace("{h}", x.h).replace("{ate}", Plano.hora(x.ate)).replace("{N}", x.n).replace("{n}", minus(x.n)).replace("{dep}", dep); }
  static String minus(String s) { return s.length() > 1 && Character.isUpperCase(s.charAt(0)) && Character.isUpperCase(s.charAt(1)) ? s : s.isEmpty() ? s : s.substring(0, 1).toLowerCase() + s.substring(1); }
}

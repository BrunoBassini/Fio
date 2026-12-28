package app.fiodameada;

/** O pedaço do fio que cabe num aviso: a foto do meio, a de antes e a que vem. */
final class Cena {
  Foto ant, meio, prox, rola; boolean veio, quente; long agora;

  /** A cor do fio: 0 limão, 1 roxo, 2 terracota. Sair ganha do trabalho. */
  int tom() { return quente ? 2 : rola != null ? 1 : 0; }

  /** O agora do dia, igual à tela Hoje: a última cuja hora chegou e ninguém respondeu; senão o período aberto; senão a próxima. */
  static Cena agora(Plano p, long t) {
    String d = Plano.dia(t); Cena k = new Cena();
    for (Foto x : p.fotos) { if (!x.d.equals(d)) continue; if (x.rolando(t)) { if (k.rola == null) k.rola = x; continue; } if (x.respondida() || x.em > t || t >= x.ate || x.so) continue; if (k.meio == null || x.at || !k.meio.at) k.meio = x; }
    for (Foto x : p.fotos) if (x.d.equals(d) && x.quente(t)) { k.meio = x; k.quente = true; break; } k.agora = t;
    k.veio = k.meio != null && (!k.quente || t >= k.meio.sai); if (k.meio == null && k.rola != null) { k.meio = k.rola; k.veio = true; }
    if (k.meio == null) for (Foto x : p.fotos) if (x.d.equals(d) && !x.respondida() && x.em > t) { k.meio = x; break; }
    if (k.meio == null) return null; k.volta(p, k.meio == k.rola ? t : k.meio.em); return k;
  }
  /** A cena de um aviso que tocou: no meio, a foto dele. */
  static Cena de(Plano p, Foto meio, long em) {
    Cena k = new Cena(); k.meio = meio; k.veio = true; for (Foto x : p.fotos) if (x.d.equals(Plano.dia(em)) && x != meio && x.rolando(em)) { k.rola = x; break; } if (meio.rolando(em)) k.rola = meio; k.agora = System.currentTimeMillis(); k.quente = meio.quente(k.agora); k.volta(p, em); return k;
  }
  private boolean par(Foto x) { return x == meio || x == rola || x.sair() || (!meio.dono.isEmpty() && x.p.equals(meio.dono)); }
  private void volta(Plano p, long em) {
    String d = Plano.dia(em); for (Foto x : p.fotos) { if (!x.d.equals(d) || par(x) || "deixado".equals(x.s)) continue; if (x.em < em || (x.em == em && x.respondida())) ant = x; else if (prox == null && !x.respondida()) prox = x; }
    if (ant == null && rola != null && rola != meio) ant = rola;
  }
  /** Título e texto do topo. As frases vêm da tela: {N} nome, {n} nome em minúscula, {h} hora, {ate} até quando, {dep} o que vem depois. */
  String[] fala(Plano p) {
    String k = quente && min() > 0 ? (meio.firme ? "firme" : "quente") : meio == rola ? "rola" : meio.sair() ? (veio ? "bora" : "sair") : veio ? (meio.per() ? "chega" : "agora") : meio.h.isEmpty() ? "vemSem" : "vem"; String[] f = p.frase(k);
    String dep = prox == null ? "" : enche(p.frase(prox.h.isEmpty() ? "depSem" : "dep")[1], prox, ""), tx = prox == null && ("agora".equals(k) || k.startsWith("vem")) ? p.frase("ultima")[1] : f[1].replace("{m}", String.valueOf(min())); return new String[] { enche(f[0], meio, ""), enche(tx, meio, dep) };
  }
  /** Minutos que faltam, contando o que já começou: igual à tela. */
  long min() { return quente ? (meio.sai - agora + Plano.MIN - 1) / Plano.MIN : 0; }
  private static String enche(String s, Foto x, String dep) { return s.replace("{h}", x.h).replace("{ate}", Plano.hora(x.ate)).replace("{N}", x.n).replace("{n}", minus(x.n)).replace("{dep}", dep); }
  static String minus(String s) { return s.length() > 1 && Character.isUpperCase(s.charAt(0)) && Character.isUpperCase(s.charAt(1)) ? s : s.isEmpty() ? s : s.substring(0, 1).toLowerCase() + s.substring(1); }
}

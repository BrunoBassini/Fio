package app.fiodameada;

import android.content.Context;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.DashPathEffect;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.graphics.drawable.Drawable;
import android.text.TextPaint;
import android.text.TextUtils;

/** O fio com as fotos penduradas, igual à tela Hoje: o que passou tem cor, o que vem fica apagado, o novelo é agora. */
final class Desenho {
  static final int LIMA = 0xFFC7F249, ROXO = 0xFFAB8EF2, TERRA = 0xFFE0683F, PAPEL = 0xFFECE6D8, PREGADOR = 0xFFC9B08A, APAGADA = 0xFFB9B4A8;
  private static final float K = 2.5f; // quantos pontos por dp: nítido sem pesar no aviso
  private Desenho() {}

  static boolean escuro(Context c) { return (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES; }
  private static int cinza(Context c) { return escuro(c) ? 0xFF74757D : 0xFF9A9BA2; }

  private static float y(float x, float w, float topo, float barriga) { float u = x / w; return topo + 4 * barriga * u * (1 - u); }

  private static void linha(Canvas k, float a, float b, float w, float topo, float barriga, int cor, float esp) {
    Path q = new Path(); for (int i = 0; i <= 40; i++) { float x = a + (b - a) * i / 40f; if (i == 0) q.moveTo(x, y(x, w, topo, barriga)); else q.lineTo(x, y(x, w, topo, barriga)); }
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(esp); p.setStrokeCap(Paint.Cap.ROUND); p.setColor(cor); k.drawPath(q, p);
    p.setStrokeCap(Paint.Cap.BUTT); p.setColor(0x40000000); p.setPathEffect(new DashPathEffect(new float[] {1.6f * K, 3.2f * K}, 0)); k.drawPath(q, p); // o torcido da lã
  }

  private static void pregador(Canvas k, float x, float y, float alt) {
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); float l = alt * .34f; p.setColor(PREGADOR); k.drawRoundRect(new RectF(x - l / 2, y - alt * .45f, x + l / 2, y + alt * .55f), l * .35f, l * .35f, p); p.setColor(0x66000000); k.drawRect(x - l / 2, y - alt * .06f, x + l / 2, y + alt * .06f, p);
  }

  /** Uma foto pendurada. forca: 1 = com cor, menos = apagada. */
  private static void foto(Canvas k, float cx, float cima, float larg, float altIm, String emoji, String nome, int cor, float forca, float torto, boolean grande) {
    float pad = larg * .07f, pe = nome == null ? pad * 1.7f : larg * .27f; k.save(); k.rotate(torto, cx, cima); Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    if (forca < 1) k.saveLayerAlpha(new RectF(cx - larg, cima - larg, cx + larg, cima + larg * 2), Math.round(255 * forca));
    p.setColor(0x33000000); k.drawRoundRect(new RectF(cx - larg / 2 + K, cima + 2 * K, cx + larg / 2 + K, cima + pad + altIm + pe + 2 * K), larg * .09f, larg * .09f, p);
    p.setColor(PAPEL); k.drawRoundRect(new RectF(cx - larg / 2, cima, cx + larg / 2, cima + pad + altIm + pe), larg * .09f, larg * .09f, p);
    p.setColor(cor); k.drawRoundRect(new RectF(cx - larg / 2 + pad, cima + pad, cx + larg / 2 - pad, cima + pad + altIm), larg * .06f, larg * .06f, p);
    p.setTextAlign(Paint.Align.CENTER); p.setColor(0xFF000000); p.setTextSize(altIm * .62f); Paint.FontMetrics m = p.getFontMetrics(); k.drawText(emoji, cx, cima + pad + altIm / 2 - (m.ascent + m.descent) / 2, p);
    if (nome != null) { p.setColor(0xFF1A1B1F); p.setTypeface(Typeface.create("sans-serif", Typeface.BOLD)); p.setTextSize(larg * .165f); float max = larg - pad * 2; if (p.measureText(nome) > max) p.setTextSize(Math.max(larg * .125f, p.getTextSize() * max / p.measureText(nome))); nome = TextUtils.ellipsize(nome, new TextPaint(p), max, TextUtils.TruncateAt.END).toString(); k.drawText(nome, cx, cima + pad + altIm + pe * .68f, p); }
    if (forca < 1) k.restore(); k.restore();
    if (grande) { pregador(k, cx - larg * .3f, cima + K, 17 * K); pregador(k, cx + larg * .3f, cima + K, 17 * K); } else pregador(k, cx, cima + K, 12 * K);
  }

  private static void novelo(Context c, Canvas k, float x, float y, float r, int tom) {
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setColor(0x33000000); k.drawCircle(x + K, y + 2 * K, r, p); Drawable d = c.getDrawable(tom == 2 ? R.drawable.novelo_terra : tom == 1 ? R.drawable.novelo_roxo : R.drawable.novelo); d.setBounds(Math.round(x - r), Math.round(y - r), Math.round(x + r), Math.round(y + r)); d.draw(k);
  }

  /** O fio: limão até o agora; roxo do começo do período até o novelo, enquanto ele rola; cinza no que vem. */
  private static void fio(Context c, Canvas k, Cena q, float ini, float nov, float fim, float w, float topo, float bar, float esp) {
    if (q.quente) { linha(k, ini, nov, w, topo, bar, TERRA, esp); linha(k, nov, fim, w, topo, bar, cinza(c), esp); return; }
    boolean meu = q.rola == q.meio; float de = q.rola == null ? nov : meu ? w * (q.ant == null ? 0 : .5f) : ini; if (q.rola != null && !meu && q.ant != null && q.ant != q.rola && q.ant.em < q.rola.em) de = w * .3f; de = Math.min(de, nov);
    if (de > ini) linha(k, ini, de, w, topo, bar, LIMA, esp); if (nov > de) linha(k, de, nov, w, topo, bar, ROXO, esp); linha(k, nov, fim, w, topo, bar, cinza(c), esp);
  }

  /** Aberto: a foto da hora no meio, a que passou de um lado, a que vem do outro. */
  static Bitmap aberto(Context c, Cena q) {
    float w = 336 * K, h = 142 * K, topo = 12 * K, bar = 13 * K, meio = w / 2, nov = w * (q.veio ? .735f : .265f), xa = w * .115f, xp = w * .885f; Bitmap b = Bitmap.createBitmap(Math.round(w), Math.round(h), Bitmap.Config.ARGB_8888); Canvas k = new Canvas(b);
    fio(c, k, q, 0, nov, w, w, topo, bar, 4.6f * K);
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setTextAlign(Paint.Align.CENTER); p.setTextSize(12.5f * K); p.setTypeface(Typeface.create("sans-serif", Typeface.BOLD)); p.setColor(escuro(c) ? 0xFFC9C9CF : 0xFF55565C);
    if (q.ant != null) { boolean fez = "ok".equals(q.ant.s) && !q.ant.reu; foto(k, xa, y(xa, w, topo, bar), 48 * K, 38 * K, q.ant.e, null, q.ant.c, fez || q.ant.reu || q.ant == q.rola ? 1 : .62f, -4, false); k.drawText(fez && !q.ant.per() ? "fiz" : q.ant.h, xa, y(xa, w, topo, bar) + 66 * K, p); }
    if (q.prox != null) { foto(k, xp, y(xp, w, topo, bar), 48 * K, 38 * K, q.prox.e, null, APAGADA, .62f, 4, false); k.drawText(q.prox.h, xp, y(xp, w, topo, bar) + 66 * K, p); }
    foto(k, meio, y(meio, w, topo, bar), 108 * K, 76 * K, q.meio.e, q.meio.n, q.meio.c, 1, -1.5f, true); novelo(c, k, nov, y(nov, w, topo, bar), 13 * K, q.tom());
    return b;
  }

  /** Fechado: um pedaço do fio, com a foto da hora, o novelo e a que vem. */
  static Bitmap fechado(Context c, Cena q) {
    float w = 132 * K, h = 48 * K, topo = 4 * K, bar = 5 * K, x = w * .34f, nov = w * .62f, xp = w * .86f; Bitmap b = Bitmap.createBitmap(Math.round(w), Math.round(h), Bitmap.Config.ARGB_8888); Canvas k = new Canvas(b);
    fio(c, k, q, 2 * K, nov, w - 2 * K, w, topo, bar, 3.4f * K);
    if (q.prox != null) foto(k, xp, y(xp, w, topo, bar), 28 * K, 21 * K, q.prox.e, null, APAGADA, .62f, 4, false); foto(k, x, y(x, w, topo, bar), 38 * K, 28 * K, q.meio.e, null, q.meio.c, 1, -3, false); novelo(c, k, nov, y(nov, w, topo, bar), 8 * K, q.tom());
    return b;
  }

  /** O fio no lugar da foto do canto (16:9 é o máximo que o Android deixa): é o que dá pra desenhar sem perder o lugar no topo. A que ainda não chegou fica apagada, com o novelo antes dela. */
  static Bitmap canto(Context c, Cena q) {
    float e = K * 1.5f, w = 85.3f * e, h = 48 * e, topo = 3.2f * e, bar = 5.5f * e, x = w * (q.veio ? .33f : .44f), nov = w * (q.veio ? .665f : q.quente ? .2f - .1f * Math.min(1, q.min() / 20f) : .1f), xp = w * .86f; Bitmap b = Bitmap.createBitmap(Math.round(w), Math.round(h), Bitmap.Config.ARGB_8888); Canvas k = new Canvas(b);
    fio(c, k, q, 0, nov, w, w, topo, bar, 3.6f * e);
    if (q.prox != null) foto(k, xp, y(xp, w, topo, bar), 22 * e, 17 * e, q.prox.e, null, APAGADA, .62f, 5, false); foto(k, x, y(x, w, topo, bar), 36 * e, 28 * e, q.meio.e, null, q.veio || q.quente ? q.meio.c : APAGADA, q.veio || q.quente ? 1 : .8f, -2.5f, false); novelo(c, k, nov, y(nov, w, topo, bar), 7 * e, q.tom());
    return b;
  }

  /** O widget: o fio de ponta a ponta, com a que passou, a desta hora e as duas que vêm. */
  static Bitmap varal(Context c, Cena q, int wdp, int hdp) {
    boolean alto = hdp > 150; // widget esticado: as fotos crescem e o fio desce, em vez de sobrar um vazio no meio
    float w = wdp * K, h = hdp * K, topo = 9 * K, bar = Math.min(12, hdp * .1f) * K, gr = Math.min(h - topo - bar - 3 * K, alto ? w * .4f : 104 * K), pq = alto ? Math.min(gr * .66f, w * .21f) : Math.min(gr * .74f, 58 * K), xa = w * .1f, xm = w * (q.quente || !q.veio ? .5f : .455f), nov = w * (q.veio ? .635f : .5f - gr / w * .5f - .1f), x1 = w * .775f, x2 = w * .915f; if (alto) { topo += Math.max(0, (h - topo - bar - gr * .85f) * .5f); xa = w * .115f; x1 = w * .875f; if (q.veio && !q.quente) { xm = w * .47f; nov = (xm + gr * .43f + x1 - pq * .4f) / 2; } }
    if (q.quente && !q.veio) nov += (xm - gr * .5f - nov) * (1 - Math.min(1, q.min() / 20f)); // chegando a hora, o novelo encosta na foto
    Bitmap b = Bitmap.createBitmap(Math.round(w), Math.round(h), Bitmap.Config.ARGB_8888); Canvas k = new Canvas(b); fio(c, k, q, 0, nov, w, w, topo, bar, 5 * K); boolean viva = q.veio || q.quente;
    if (q.ant != null && (nov - xa > pq * .8f)) { boolean fez = "ok".equals(q.ant.s); foto(k, xa, y(xa, w, topo, bar), pq, pq * .66f, q.ant.e, q.ant.h.isEmpty() ? null : q.ant.h, q.ant.c, fez || q.ant == q.rola ? 1 : .62f, -2.5f, false); if (fez && !q.ant.reu && !q.ant.per()) visto(k, xa + pq * .46f, y(xa, w, topo, bar) + pq * .84f, 7.5f * K); }
    if (q.prox2 != null && !alto && w > 300 * K) foto(k, x2, y(x2, w, topo, bar), pq * .9f, pq * .6f, q.prox2.e, q.prox2.h.isEmpty() ? null : q.prox2.h, APAGADA, .5f, -2.5f, false);
    if (q.prox != null) foto(k, x1, y(x1, w, topo, bar), pq * .9f, pq * .6f, q.prox.e, q.prox.h.isEmpty() ? null : q.prox.h, APAGADA, .62f, 2.5f, false);
    foto(k, xm, y(xm, w, topo, bar), gr, gr * .66f, q.meio.e, q.meio.h.isEmpty() ? q.meio.n : q.meio.h, viva ? q.meio.c : APAGADA, viva ? 1 : .8f, 1.5f, gr > 80 * K); novelo(c, k, nov, y(nov, w, topo, bar), Math.min(13 * K, gr * .17f), q.tom()); return b;
  }
  private static void visto(Canvas k, float x, float y, float r) { Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setColor(LIMA); k.drawCircle(x, y, r, p); p.setColor(0xFF111215); p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(r * .28f); p.setStrokeCap(Paint.Cap.ROUND); p.setStrokeJoin(Paint.Join.ROUND); Path v = new Path(); v.moveTo(x - r * .42f, y + r * .04f); v.lineTo(x - r * .1f, y + r * .36f); v.lineTo(x + r * .44f, y - r * .3f); k.drawPath(v, p); }
  /** O dia acabou: o fio todo aceso e o novelo no fim dele. */
  static Bitmap vazio(Context c, int wdp, int hdp) { float w = wdp * K, h = hdp * K, topo = h * .22f, bar = h * .22f, x = w * .84f; Bitmap b = Bitmap.createBitmap(Math.round(w), Math.round(h), Bitmap.Config.ARGB_8888); Canvas k = new Canvas(b); linha(k, 0, x, w, topo, bar, LIMA, 5 * K); novelo(c, k, x, y(x, w, topo, bar), Math.min(18 * K, h * .24f), 0); return b; }

  /** Só respira: o mesmo fio afrouxa entre dois pregadores e vira rede, com o novelo deitado. o = { b balanço de -1 a 1, e quanto esticou, a passarinho (-1 esquerda, 1 direita), n noite, v onde tá o sol ou a lua, de 0 a 1 }. */
  static Bitmap rede(Context c, org.json.JSONObject o, boolean roxo) { return rede(c, o, roxo, K * 1.5f, 0); }
  /** No widget a mesma rede fica no meio, e o fio segue pros dois lados até a borda. */
  static Bitmap redeLarga(Context c, org.json.JSONObject o, boolean roxo, int wdp, int hdp) { float e = hdp * K / 48; return rede(c, o, roxo, e, Math.max(0, (wdp * K - 85.3f * e) / 2)); }
  private static Bitmap rede(Context c, org.json.JSONObject o, boolean roxo, float e, float sobra) {
    float w = 85.3f * e, h = 48 * e, ten = (float) o.optDouble("e", 0), bal = (float) o.optDouble("b", 0), v = (float) o.optDouble("v", .5), ty = 9 * e, f = mix(31 * e, 9 * e, ten), b = bal * w * .075f, abre = 1 - .8f * ten, h1 = f - f * .41f * abre, h2 = f - f * .5f * abre;
    int cor = roxo ? ROXO : LIMA; boolean esc = escuro(c), noite = o.optInt("n") == 1; Bitmap bm = Bitmap.createBitmap(Math.round(w + 2 * sobra), Math.round(h), Bitmap.Config.ARGB_8888); Canvas k = new Canvas(bm); k.translate(sobra, 0); Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    if (sobra > 0) { Path l = new Path(); l.moveTo(-sobra - 2 * e, ty - 7 * e); l.quadTo(-sobra * .45f, ty - 5.6f * e, 0, ty - 2.9f * e); torce(k, l, cor, 3.3f * e); l = new Path(); l.moveTo(w, ty - 2.9f * e); l.quadTo(w + sobra * .45f, ty - 5.6f * e, w + sobra + 2 * e, ty - 7 * e); torce(k, l, cor, 3.3f * e); }
    float ax = ten > .3f ? w * (v < .5f ? .27f : .73f) : mix(w * .2f, w * .8f, v), ay = Math.max(6.4f, 15 - 40 * v * (1 - v)) * e;
    if (noite) { p.setColor(esc ? 0xBFF3F0E8 : 0xBF8C8A9A); for (float[] s : new float[][] {{.27f, 5, .7f}, {.4f, 12, .55f}, {.6f, 4, .6f}, {.73f, 11, .7f}, {.5f, 7.5f, .45f}}) if (Math.abs(s[0] * w - ax) > 9 * e) k.drawCircle(s[0] * w, s[1] * e, s[2] * e, p);
      float r = 5.6f * e; Path lua = new Path(), tira = new Path(); lua.addCircle(ax, ay, r, Path.Direction.CW); tira.addCircle(ax + r * .55f, ay - r * .3f, r * .86f, Path.Direction.CW); lua.op(tira, Path.Op.DIFFERENCE); p.setColor(esc ? 0xFFF3E7B8 : 0xFF9A8FB8); k.drawPath(lua, p);
    } else { p.setColor(0xFFE9B44C); k.drawCircle(ax, ay, 5 * e, p); }
    Paint t = new Paint(Paint.ANTI_ALIAS_FLAG); t.setStyle(Paint.Style.STROKE); t.setStrokeCap(Paint.Cap.ROUND); t.setStrokeJoin(Paint.Join.ROUND); t.setColor(cor); t.setAlpha(115); t.setStrokeWidth(1.5f * e); k.drawPath(barriga(w, ty, h2, b * .55f), t); t.setAlpha(255); // o lado de trás
    float r = 8.8f * e * (1 - .1f * ten), nx = w / 2 + b * .92f, ny = ty + f - r - .6f * e, rd = r * 12 / 10.5f; k.save(); k.rotate(bal * 20, nx, ny); Drawable d = c.getDrawable(roxo ? R.drawable.novelo_roxo : R.drawable.novelo); d.setBounds(Math.round(nx - rd), Math.round(ny - rd), Math.round(nx + rd), Math.round(ny + rd)); d.draw(k); k.restore();
    t.setStrokeWidth(.85f * e); t.setAlpha(Math.round(255 * (.8f * abre + .1f))); Path m = new Path(); for (int i = 2; i <= 12; i++) { float u = i / 14f; float[] a = ponto(u + .8f / 14, w, ty, f, b), z = ponto(u, w, ty, h1, b * .8f), q = ponto(u - .8f / 14, w, ty, f, b); m.moveTo(a[0], a[1]); m.lineTo(z[0], z[1]); m.lineTo(q[0], q[1]); } k.drawPath(m, t); t.setAlpha(255);
    t.setStrokeWidth(1.9f * e); k.drawPath(barriga(w, ty, h1, b * .8f), t);
    float L = w * .11f, R = w * .89f; Path fio = barriga(w, ty, f, b); torce(k, fio, cor, 3.3f * e); fio = new Path(); fio.moveTo(-2 * e, ty - 3.5f * e); fio.quadTo(L * .6f, ty + .5f * e, L, ty); torce(k, fio, cor, 3.3f * e); fio = new Path(); fio.moveTo(R, ty); fio.quadTo(w - L * .6f, ty + .5f * e, w + 2 * e, ty - 3.5f * e); torce(k, fio, cor, 3.3f * e);
    pregador(k, L, ty, 13 * e); pregador(k, R, ty, 13 * e); int ave = o.optInt("a"); if (ave != 0) { float[] z = ponto(ave < 0 ? .17f : .83f, w, ty, h1, b * .8f); passaro(k, z[0], z[1] - e, .5f * e, ave < 0, esc); }
    return bm;
  }
  private static float mix(float a, float b, float k) { return a + (b - a) * k; }
  private static float[] ponto(float u, float w, float ty, float f, float b) { float q = 4 * u * (1 - u); return new float[] { mix(w * .11f, w * .89f, u) + b * q, ty + f * q }; }
  private static Path barriga(float w, float ty, float f, float b) { Path q = new Path(); for (int i = 0; i <= 40; i++) { float[] z = ponto(i / 40f, w, ty, f, b); if (i == 0) q.moveTo(z[0], z[1]); else q.lineTo(z[0], z[1]); } return q; }
  private static void torce(Canvas k, Path q, int cor, float esp) {
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(esp); p.setStrokeCap(Paint.Cap.ROUND); p.setColor(cor); k.drawPath(q, p); p.setStrokeCap(Paint.Cap.BUTT); p.setColor(0x40000000); p.setPathEffect(new DashPathEffect(new float[] {esp * .48f, esp * .97f}, 0)); k.drawPath(q, p);
  }
  /** O passarinho da rede, igual ao da tela. */
  private static void passaro(Canvas k, float x, float y, float s, boolean dir, boolean esc) {
    k.save(); k.translate(x, y); k.scale(dir ? s : -s, s); Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); Path q = new Path(); q.moveTo(-13, -9); q.cubicTo(-9, -17, 3, -18, 8, -11); q.cubicTo(12, -12, 14, -9, 18, -9); q.cubicTo(14, -6, 12, -6, 9, -4); q.cubicTo(4, 2, -7, 1, -12, -4); q.lineTo(-22, -3); q.cubicTo(-20, -7, -17, -9, -13, -9); q.close();
    p.setColor(esc ? 0xFFF3F0E8 : 0xFF55565C); k.drawPath(q, p); q = new Path(); q.moveTo(-9, -9); q.cubicTo(-6, -14, 2, -13, 4, -8); q.cubicTo(0, -3, -7, -4, -9, -9); q.close(); p.setColor(0xFF8FA6D9); k.drawPath(q, p); p.setColor(esc ? 0xFF111215 : 0xFFF3F0E8); k.drawCircle(8, -10, 1.6f, p); k.restore();
  }
}

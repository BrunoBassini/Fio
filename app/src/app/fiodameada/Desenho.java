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
  static final int LIMA = 0xFFC7F249, ROXO = 0xFFAB8EF2, PAPEL = 0xFFECE6D8, PREGADOR = 0xFFC9B08A, APAGADA = 0xFFB9B4A8;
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

  private static void novelo(Context c, Canvas k, float x, float y, float r) {
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setColor(0x33000000); k.drawCircle(x + K, y + 2 * K, r, p); Drawable d = c.getDrawable(R.drawable.novelo); d.setBounds(Math.round(x - r), Math.round(y - r), Math.round(x + r), Math.round(y + r)); d.draw(k);
  }

  /** O fio: limão até o agora; roxo do começo do período até o novelo, enquanto ele rola; cinza no que vem. */
  private static void fio(Context c, Canvas k, Cena q, float ini, float nov, float fim, float w, float topo, float bar, float esp) {
    boolean meu = q.rola == q.meio; float de = q.rola == null ? nov : meu ? w * (q.ant == null ? 0 : .5f) : ini; if (q.rola != null && !meu && q.ant != null && q.ant != q.rola && q.ant.em < q.rola.em) de = w * .3f; de = Math.min(de, nov);
    if (de > ini) linha(k, ini, de, w, topo, bar, LIMA, esp); if (nov > de) linha(k, de, nov, w, topo, bar, ROXO, esp); linha(k, nov, fim, w, topo, bar, cinza(c), esp);
  }

  /** Aberto: a foto da hora no meio, a que passou de um lado, a que vem do outro. */
  static Bitmap aberto(Context c, Cena q) {
    float w = 336 * K, h = 142 * K, topo = 12 * K, bar = 13 * K, meio = w / 2, nov = w * (q.veio ? .735f : .265f), xa = w * .115f, xp = w * .885f; Bitmap b = Bitmap.createBitmap(Math.round(w), Math.round(h), Bitmap.Config.ARGB_8888); Canvas k = new Canvas(b);
    fio(c, k, q, 0, nov, w, w, topo, bar, 4.6f * K);
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setTextAlign(Paint.Align.CENTER); p.setTextSize(12.5f * K); p.setTypeface(Typeface.create("sans-serif", Typeface.BOLD)); p.setColor(escuro(c) ? 0xFFC9C9CF : 0xFF55565C);
    if (q.ant != null) { boolean fez = "ok".equals(q.ant.s); foto(k, xa, y(xa, w, topo, bar), 48 * K, 38 * K, q.ant.e, null, q.ant.c, fez || q.ant == q.rola ? 1 : .62f, -4, false); k.drawText(fez && !q.ant.per() ? "fiz" : q.ant.h, xa, y(xa, w, topo, bar) + 66 * K, p); }
    if (q.prox != null) { foto(k, xp, y(xp, w, topo, bar), 48 * K, 38 * K, q.prox.e, null, APAGADA, .62f, 4, false); k.drawText(q.prox.h, xp, y(xp, w, topo, bar) + 66 * K, p); }
    foto(k, meio, y(meio, w, topo, bar), 108 * K, 76 * K, q.meio.e, q.meio.n, q.meio.c, 1, -1.5f, true); novelo(c, k, nov, y(nov, w, topo, bar), 13 * K);
    return b;
  }

  /** Fechado: um pedaço do fio, com a foto da hora, o novelo e a que vem. */
  static Bitmap fechado(Context c, Cena q) {
    float w = 132 * K, h = 48 * K, topo = 4 * K, bar = 5 * K, x = w * .34f, nov = w * .62f, xp = w * .86f; Bitmap b = Bitmap.createBitmap(Math.round(w), Math.round(h), Bitmap.Config.ARGB_8888); Canvas k = new Canvas(b);
    fio(c, k, q, 2 * K, nov, w - 2 * K, w, topo, bar, 3.4f * K);
    if (q.prox != null) foto(k, xp, y(xp, w, topo, bar), 28 * K, 21 * K, q.prox.e, null, APAGADA, .62f, 4, false); foto(k, x, y(x, w, topo, bar), 38 * K, 28 * K, q.meio.e, null, q.meio.c, 1, -3, false); novelo(c, k, nov, y(nov, w, topo, bar), 8 * K);
    return b;
  }

  /** O fio no lugar da foto do canto (16:9 é o máximo que o Android deixa): é o que dá pra desenhar sem perder o lugar no topo. A que ainda não chegou fica apagada, com o novelo antes dela. */
  static Bitmap canto(Context c, Cena q) {
    float e = K * 1.5f, w = 85.3f * e, h = 48 * e, topo = 3.2f * e, bar = 5.5f * e, x = w * (q.veio ? .33f : .44f), nov = w * (q.veio ? .665f : .1f), xp = w * .86f; Bitmap b = Bitmap.createBitmap(Math.round(w), Math.round(h), Bitmap.Config.ARGB_8888); Canvas k = new Canvas(b);
    fio(c, k, q, 0, nov, w, w, topo, bar, 3.6f * e);
    if (q.prox != null) foto(k, xp, y(xp, w, topo, bar), 22 * e, 17 * e, q.prox.e, null, APAGADA, .62f, 5, false); foto(k, x, y(x, w, topo, bar), 36 * e, 28 * e, q.meio.e, null, q.veio ? q.meio.c : APAGADA, q.veio ? 1 : .8f, -2.5f, false); novelo(c, k, nov, y(nov, w, topo, bar), 7 * e);
    return b;
  }
}

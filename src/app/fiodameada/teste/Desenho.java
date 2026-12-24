package app.fiodameada.teste;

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

/** O fio com as fotos penduradas, igual à tela Hoje: o que passou tem cor, o que vem fica apagado, o novelo é agora. */
final class Desenho {
  /** Um dia de mentira, só pra ver a cara. */
  static final String[] EMOJI = {"☕", "🛒", "🍲", "🎸"}, NOME = {"Café", "Mercado", "Almoço", "Violão"}, HORA = {"7h", "10h", "12h", "17h"};
  static final int[] COR = {0xFFE09F5C, 0xFF7FB3A2, 0xFFD98C8C, 0xFF8FA6D9};
  private static final float K = 2.5f; // quantos pontos por dp: nítido sem pesar no aviso
  private Desenho() {}

  static boolean escuro(Context c) { return (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES; }
  static int depois(int i) { return (i + 1) % NOME.length; }

  private static float y(float x, float w, float topo, float barriga) { float u = x / w; return topo + 4 * barriga * u * (1 - u); }

  private static void linha(Canvas k, float a, float b, float w, float topo, float barriga, int cor, float esp) {
    Path q = new Path(); for (int i = 0; i <= 40; i++) { float x = a + (b - a) * i / 40f; if (i == 0) q.moveTo(x, y(x, w, topo, barriga)); else q.lineTo(x, y(x, w, topo, barriga)); }
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setStyle(Paint.Style.STROKE); p.setStrokeWidth(esp); p.setStrokeCap(Paint.Cap.ROUND); p.setColor(cor); k.drawPath(q, p);
    p.setStrokeCap(Paint.Cap.BUTT); p.setColor(0x40000000); p.setPathEffect(new DashPathEffect(new float[] {1.6f * K, 3.2f * K}, 0)); k.drawPath(q, p); // o torcido da lã
  }

  private static void pregador(Canvas k, float x, float y, float alt) {
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); float l = alt * .34f; p.setColor(Aviso.PREGADOR); k.drawRoundRect(new RectF(x - l / 2, y - alt * .45f, x + l / 2, y + alt * .55f), l * .35f, l * .35f, p); p.setColor(0x66000000); k.drawRect(x - l / 2, y - alt * .06f, x + l / 2, y + alt * .06f, p);
  }

  /** Uma foto pendurada. forca: 1 = com cor, menos = apagada. */
  private static void foto(Canvas k, float cx, float cima, float larg, float altIm, String emoji, String nome, int cor, float forca, float torto, boolean grande) {
    float pad = larg * .07f, pe = nome == null ? pad * 1.7f : larg * .27f; k.save(); k.rotate(torto, cx, cima); Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    if (forca < 1) k.saveLayerAlpha(new RectF(cx - larg, cima - larg, cx + larg, cima + larg * 2), Math.round(255 * forca));
    p.setColor(0x33000000); k.drawRoundRect(new RectF(cx - larg / 2 + K, cima + 2 * K, cx + larg / 2 + K, cima + pad + altIm + pe + 2 * K), larg * .09f, larg * .09f, p);
    p.setColor(Aviso.PAPEL); k.drawRoundRect(new RectF(cx - larg / 2, cima, cx + larg / 2, cima + pad + altIm + pe), larg * .09f, larg * .09f, p);
    p.setColor(cor); k.drawRoundRect(new RectF(cx - larg / 2 + pad, cima + pad, cx + larg / 2 - pad, cima + pad + altIm), larg * .06f, larg * .06f, p);
    p.setTextAlign(Paint.Align.CENTER); p.setColor(0xFF000000); p.setTextSize(altIm * .62f); Paint.FontMetrics m = p.getFontMetrics(); k.drawText(emoji, cx, cima + pad + altIm / 2 - (m.ascent + m.descent) / 2, p);
    if (nome != null) { p.setColor(0xFF1A1B1F); p.setTypeface(Typeface.create("sans-serif", Typeface.BOLD)); p.setTextSize(larg * .165f); float max = larg - pad * 2; if (p.measureText(nome) > max) p.setTextSize(p.getTextSize() * max / p.measureText(nome)); k.drawText(nome, cx, cima + pad + altIm + pe * .68f, p); }
    if (forca < 1) k.restore(); k.restore();
    if (grande) { pregador(k, cx - larg * .3f, cima + K, 17 * K); pregador(k, cx + larg * .3f, cima + K, 17 * K); } else pregador(k, cx, cima + K, 12 * K);
  }

  private static void novelo(Context c, Canvas k, float x, float y, float r) {
    Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setColor(0x33000000); k.drawCircle(x + K, y + 2 * K, r, p); Drawable d = c.getDrawable(R.drawable.novelo); d.setBounds(Math.round(x - r), Math.round(y - r), Math.round(x + r), Math.round(y + r)); d.draw(k);
  }

  /** Aberto: a foto de agora no meio, a que passou de um lado, a que vem do outro. */
  static Bitmap aberto(Context c, int i) {
    float w = 336 * K, h = 142 * K, topo = 12 * K, bar = 13 * K, meio = w / 2, nov = w * .735f; Bitmap b = Bitmap.createBitmap(Math.round(w), Math.round(h), Bitmap.Config.ARGB_8888); Canvas k = new Canvas(b); int n = NOME.length, ant = (i + n - 1) % n, prox = depois(i);
    int cinza = escuro(c) ? 0xFF74757D : 0xFF9A9BA2, letra = escuro(c) ? 0xFFC9C9CF : 0xFF55565C;
    linha(k, 0, nov, w, topo, bar, Aviso.LIMA, 4.6f * K); linha(k, nov, w, w, topo, bar, cinza, 4.6f * K);
    float xa = w * .115f, xp = w * .885f; Paint p = new Paint(Paint.ANTI_ALIAS_FLAG); p.setTextAlign(Paint.Align.CENTER); p.setTextSize(12.5f * K); p.setTypeface(Typeface.create("sans-serif", Typeface.BOLD)); p.setColor(letra);
    foto(k, xa, y(xa, w, topo, bar), 48 * K, 38 * K, EMOJI[ant], null, COR[ant], 1, -4, false); foto(k, xp, y(xp, w, topo, bar), 48 * K, 38 * K, EMOJI[prox], null, 0xFFB9B4A8, .62f, 4, false);
    k.drawText("fiz", xa, y(xa, w, topo, bar) + 66 * K, p); k.drawText(HORA[prox], xp, y(xp, w, topo, bar) + 66 * K, p);
    foto(k, meio, y(meio, w, topo, bar), 108 * K, 76 * K, EMOJI[i], NOME[i], COR[i], 1, -1.5f, true); novelo(c, k, nov, y(nov, w, topo, bar), 13 * K);
    return b;
  }

  /** Fechado: um pedaço do fio, com a foto de agora, o novelo e a que vem. */
  static Bitmap fechado(Context c, int i) {
    float w = 132 * K, h = 48 * K, topo = 4 * K, bar = 5 * K, x = w * .34f, nov = w * .62f, xp = w * .86f; Bitmap b = Bitmap.createBitmap(Math.round(w), Math.round(h), Bitmap.Config.ARGB_8888); Canvas k = new Canvas(b); int prox = depois(i);
    linha(k, 2 * K, nov, w, topo, bar, Aviso.LIMA, 3.4f * K); linha(k, nov, w - 2 * K, w, topo, bar, escuro(c) ? 0xFF74757D : 0xFF9A9BA2, 3.4f * K);
    foto(k, x, y(x, w, topo, bar), 38 * K, 28 * K, EMOJI[i], null, COR[i], 1, -3, false); foto(k, xp, y(xp, w, topo, bar), 28 * K, 21 * K, EMOJI[prox], null, 0xFFB9B4A8, .62f, 4, false); novelo(c, k, nov, y(nov, w, topo, bar), 8 * K);
    return b;
  }

  /** O fio inteiro no lugar da foto do canto (16:9 é o máximo que o Android deixa): a que passou, a de agora, o novelo e a que vem. */
  static Bitmap canto(Context c, int i, boolean tres) {
    float q = 1.5f, w = 85.3f * K * q, h = 48 * K * q, topo = 3.5f * K * q, bar = 4.5f * K * q, e = K * q; Bitmap b = Bitmap.createBitmap(Math.round(w), Math.round(h), Bitmap.Config.ARGB_8888); Canvas k = new Canvas(b); int n = NOME.length, ant = (i + n - 1) % n, prox = depois(i);
    float x = tres ? w * .45f : w * .30f, nov = tres ? w * .72f : w * .66f, xp = tres ? w * .88f : w * .86f, xa = w * .115f; int cinza = escuro(c) ? 0xFF74757D : 0xFF9A9BA2;
    linha(k, 0, nov, w, topo, bar, Aviso.LIMA, 3.2f * e); linha(k, nov, w, w, topo, bar, cinza, 3.2f * e);
    if (tres) foto(k, xa, y(xa, w, topo, bar), 17 * e, 14 * e, EMOJI[ant], null, COR[ant], 1, -5, false);
    foto(k, xp, y(xp, w, topo, bar), (tres ? 17 : 21) * e, (tres ? 14 : 16) * e, EMOJI[prox], null, 0xFFB9B4A8, .62f, 5, false); foto(k, x, y(x, w, topo, bar), 36 * e, 29 * e, EMOJI[i], null, COR[i], 1, -2.5f, false); novelo(c, k, nov, y(nov, w, topo, bar), 6.5f * e);
    return b;
  }

  /** Só a foto pequena, pras pontas da linha padrão do Android. */
  static Bitmap mini(int i, boolean apagada) {
    int n = Math.round(40 * K); Bitmap b = Bitmap.createBitmap(n, n, Bitmap.Config.ARGB_8888); foto(new Canvas(b), n / 2f, 7 * K, 30 * K, 23 * K, EMOJI[i], null, apagada ? 0xFFB9B4A8 : COR[i], apagada ? .7f : 1, apagada ? 4 : -4, false); return b;
  }
}

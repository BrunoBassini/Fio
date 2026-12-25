package app.fiodameada;

import android.app.backup.BackupAgent;
import android.app.backup.BackupDataInput;
import android.app.backup.BackupDataOutput;
import android.app.backup.FullBackupDataOutput;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import java.io.IOException;

/** Quando o celular vem buscar a cópia pro Google (de noite, carregando e no Wi-Fi), anota a hora: assim a tela diz se ele veio mesmo. O que vai junto tá em res/xml/guarda.xml. */
public final class Guarda extends BackupAgent {
  @Override public void onBackup(ParcelFileDescriptor a, BackupDataOutput b, ParcelFileDescriptor c) { }
  @Override public void onRestore(BackupDataInput a, int v, ParcelFileDescriptor c) { }
  /** Pro Google, só trancada com a senha da tela: ali vai tudo, até o Registro. Sem senha, para aqui (a cópia que já tava lá continua) e a tela conta por quê. Passar de um celular pro outro pelo cabo pode, e não conta como Google. */
  @Override public void onFullBackup(FullBackupDataOutput d) throws IOException {
    int f = Build.VERSION.SDK_INT >= 28 ? d.getTransportFlags() : 0; boolean cabo = (f & FLAG_DEVICE_TO_DEVICE_TRANSFER) != 0, tranca = (f & FLAG_CLIENT_SIDE_ENCRYPTION_ENABLED) != 0;
    if (!cabo && !tranca) { anota(-2); throw new IOException("sem senha na tela"); } super.onFullBackup(d); if (!cabo) anota(System.currentTimeMillis());
  }
  private void anota(long q) { Plano.guarda(this).edit().putLong("google", q).commit(); }
  @Override public void onQuotaExceeded(long tem, long cabe) { super.onQuotaExceeded(tem, cabe); anota(-1); }
}

package app.fiodameada;

import android.app.backup.BackupAgent;
import android.app.backup.BackupDataInput;
import android.app.backup.BackupDataOutput;
import android.app.backup.FullBackupDataOutput;
import android.os.ParcelFileDescriptor;
import java.io.IOException;

/** Quando o celular vem buscar a cópia pro Google (de noite, carregando e no Wi-Fi), anota a hora: assim a tela diz se ele veio mesmo. O que vai junto tá em res/xml/guarda.xml. */
public final class Guarda extends BackupAgent {
  @Override public void onBackup(ParcelFileDescriptor a, BackupDataOutput b, ParcelFileDescriptor c) { }
  @Override public void onRestore(BackupDataInput a, int v, ParcelFileDescriptor c) { }
  @Override public void onFullBackup(FullBackupDataOutput d) throws IOException { super.onFullBackup(d); Plano.guarda(this).edit().putLong("google", System.currentTimeMillis()).commit(); }
  @Override public void onQuotaExceeded(long tem, long cabe) { super.onQuotaExceeded(tem, cabe); Plano.guarda(this).edit().putLong("google", -1).commit(); }
}

package app.fiodameada;

import android.app.job.JobParameters;
import android.app.job.JobService;

/** A agenda do celular mudou: lê de novo e arruma o topo e o widget, sem abrir o app. */
public class Vigia extends JobService {
  @Override public boolean onStartJob(JobParameters p) {
    new Thread(() -> { try { if (Agenda.recarrega(this)) Plano.muda(this, false); Tela.diz("fio:agenda", null); } finally { jobFinished(p, false); Agenda.vigia(getApplicationContext()); } }).start(); return true;
  }
  @Override public boolean onStopJob(JobParameters p) { return false; }
}

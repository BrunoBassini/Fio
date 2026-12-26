/* Âncora — inteligência comportamental V1 (local, sem backend).
   Lê um EventLog enriquecido (cada evento já sabe o dia, o modelo, a energia e o horário previsto)
   e devolve perfil de energia, efeitos dominó, sobrecarga prevista e UMA sugestão contextual.
   Regra de ouro: só fala de padrão quando há evidência (n mínimo) e só no sentido positivo. */
(function (raiz) {
  const MIN = 60000, HORA = 60 * MIN;
  const N_MIN = 3;            // mínimo de ocorrências para citar um padrão
  const FAIXAS = [['manha', 3, 12], ['tarde', 12, 18], ['noite', 18, 29]], MUDOU = new Date(2026, 11, 24, 5).getTime(); // o dia virava às 5h até aqui; agora, às 3h (motor)
  const NOME_FAIXA = { manha: 'de manhã', tarde: 'à tarde', noite: 'à noite' };
  const NIVEL = { baixa: 0, ok: 1, boa: 2 };
  const NOME_NIVEL = ['baixa', 'média', 'boa'];

  const faixaDe = (ms) => { const h = new Date(ms).getHours(), hh = h < (ms < MUDOU ? 5 : 3) ? h + 24 : h; return (FAIXAS.find((f) => hh >= f[1] && hh < f[2]) || FAIXAS[2])[0]; };
  const mediana = (xs) => { if (!xs.length) return null; const s = xs.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; };
  const fmtHora = (ms) => { const d = new Date(ms); return d.getHours() + 'h' + String(d.getMinutes()).padStart(2, '0'); };

  // ---------- 1. Telemetria: de eventos do motor para EventLog enriquecido ----------
  // O motor já grava tudo; aqui só se acrescenta contexto que hoje teria de ser recalculado
  // (e que muda se a rotina for editada): previsto, duração prevista, modelo e energia do dia.
  function paraLogs(eventos, M) {
    eventos = M.registroAcertado(eventos).slice().sort((a, b) => a.em - b.em); // resposta de um dia que passou entra no lugar dela
    const porDia = {};
    eventos.forEach((e) => { (porDia[M.chaveDia(e.em)] = porDia[M.chaveDia(e.em)] || []).push(e); });
    const logs = [];
    Object.values(porDia).forEach((doDia) => {
      const meio = M.inicioDoDia(doDia[0].em) + 12 * HORA, modelo = M.modeloDe(eventos.filter((e) => e.em <= meio + 12 * HORA), meio);
      const ate = doDia[doDia.length - 1].em, ctx = eventos.filter((e) => e.em <= ate);
      const energia = M.energia(ctx, meio) || 'ok';
      const passos = Object.fromEntries(M.passosDoDia(ctx, meio).map((p) => [p.id, p]));
      doDia.forEach((e) => {
        if (e.sistema || e.por) return; // feito por outra pessoa não ensina nada sobre o seu ritmo
        // Evento com contexto congelado (E2): usa o que o app sabia na hora do toque.
        if (e.ctx) {
          const x = e.ctx, l = { id: e.id, t: e.t, em: e.em, dia: x.dia, faixa: x.faixa, modelo: x.modelo, energia: x.energia || 'ok' };
          if (e.pid && x.previsto != null) Object.assign(l, { pid: e.pid, titulo: x.titulo, area: x.area, origem: x.origem, previsto: x.previsto, durPrevista: x.durPrevista, peso: x.peso, atrasoMin: x.atrasoMin, treino: x.treino, casa: x.casa });
          if (e.bid) l.bid = e.bid;
          logs.push(l); return;
        }
        const base = { id: e.id, t: e.t, em: e.em, dia: M.chaveDia(e.em), faixa: faixaDe(e.em), modelo, energia };
        if (e.pid && passos[e.pid]) {
          const p = passos[e.pid];
          Object.assign(base, { pid: p.id, titulo: p.titulo, area: p.area, origem: p.origem || 'rotina', previsto: p.ms, durPrevista: p.dur,
            peso: p.area === 'projetos' || p.dur >= 25 ? 'pesada' : 'leve', atrasoMin: Math.round((e.em - p.ms) / MIN), treino: (p.etiquetas || []).includes('treino'), casa: (p.etiquetas || []).includes('casa') });
        }
        if (e.bid) base.bid = e.bid;
        logs.push(base);
      });
    });
    return logs.sort((a, b) => a.em - b.em);
  }

  // ---------- 2. Perfil de energia: modelo × faixa ----------
  function perfilDeEnergia(todos, dias) {
    // Só as últimas 4 semanas: a grade acompanha mudanças de rotina (férias, módulo novo) sem configurar nada.
    const fim = todos.length ? todos[todos.length - 1].em : 0, logs = todos.filter((l) => l.em >= fim - (dias || 28) * 24 * HORA);
    const b = {};
    const cel = (m, f) => ((b[m] = b[m] || {})[f] = b[m][f] || { feitos: 0, adiados: 0, deixados: 0, pesadas: 0, ritmo: [] });
    logs.filter((l) => l.pid).forEach((l) => {
      const c = cel(l.modelo, l.faixa);
      if (l.t === 'passo.feito') { c.feitos++; if (l.peso === 'pesada') c.pesadas++; if (l.durPrevista && l.atrasoMin >= 0 && l.atrasoMin <= l.durPrevista + 30) c.ritmo.push(l.atrasoMin / l.durPrevista); }
      if (l.t === 'passo.adiado') c.adiados++;
      if (l.t === 'passo.deixado') c.deixados++;
    });
    const celulas = [];
    Object.entries(b).forEach(([modelo, fs]) => Object.entries(fs).forEach(([faixa, c]) => {
      const n = c.feitos + c.adiados + c.deixados, taxa = n ? c.feitos / n : null, ritmo = mediana(c.ritmo);
      const tipo = n < N_MIN * 2 ? 'pouco dado' : taxa >= 0.75 && c.pesadas >= 2 ? 'ouro' : taxa <= 0.5 ? 'vala' : 'normal';
      celulas.push({ modelo, faixa, n, taxa, ritmo, pesadas: c.pesadas, tipo });
    }));
    // Pausas e consumo: em que horas o "Bolei" e o "Uns 2" se concentram.
    const porHora = Array(24).fill(0);
    logs.filter((l) => l.t === 'baseado.aberto' || l.t === 'baseado.pausa').forEach((l) => { porHora[new Date(l.em).getHours()]++; });
    const total = porHora.reduce((s, x) => s + x, 0), corte = Math.max(N_MIN, total * 0.15);
    const picos = porHora.map((x, h) => ({ h, x })).filter((p) => p.x >= corte).map((p) => p.h);
    return { celulas, janelasDeOuro: celulas.filter((c) => c.tipo === 'ouro'), valas: celulas.filter((c) => c.tipo === 'vala'), pausas: { porHora, picos } };
  }
  const celula = (perfil, modelo, faixa) => perfil.celulas.find((c) => c.modelo === modelo && c.faixa === faixa) || null;

  // ---------- 3. Efeito dominó: compara dias COM x dias SEM uma condição ----------
  function resumoDosDias(logs) {
    const dias = {};
    logs.forEach((l) => { const d = (dias[l.dia] = dias[l.dia] || { dia: l.dia, modelo: l.modelo, feitosTarde: 0, adiamentos: 0, baseados: 0, treino: false, casa: false, cafeNoHorario: null, em: l.em });
      if (l.t === 'passo.feito' && l.faixa === 'tarde') d.feitosTarde++;
      if (l.t === 'passo.adiado') d.adiamentos++;
      if (l.t === 'baseado.aberto') d.baseados++;
      if (l.t === 'passo.feito' && l.treino) d.treino = true;
      if (l.t === 'passo.feito' && l.casa) d.casa = true;
      if (l.t === 'passo.feito' && (l.cafe || /^cafe/i.test(l.pid || ''))) d.cafeNoHorario = l.atrasoMin <= 5; });
    const lista = Object.values(dias).sort((a, b) => a.em - b.em);
    lista.forEach((d, i) => { d.casaNaVespera = i > 0 && lista[i - 1].casa; });
    return lista;
  }
  // Só devolve achados positivos e com efeito de pelo menos 20%. Nunca um "sem X você...".
  function efeitosDomino(logs) {
    const dias = resumoDosDias(logs), achados = [];
    const testar = (id, cond, metrica, frase, maiorEMelhor) => {
      const com = dias.filter((d) => cond(d) === true), sem = dias.filter((d) => cond(d) === false);
      if (com.length < N_MIN || sem.length < N_MIN) return;
      const a = com.reduce((s, d) => s + metrica(d), 0) / com.length, b = sem.reduce((s, d) => s + metrica(d), 0) / sem.length;
      const melhora = maiorEMelhor ? (b ? (a - b) / b : a > 0 ? 1 : 0) : (b ? (b - a) / b : 0);
      if (melhora >= 0.2) achados.push({ id, texto: frase(Math.round(melhora * 100), com.length), n: com.length, forca: melhora });
    };
    testar('treino-tarde', (d) => d.treino, (d) => d.feitosTarde, (p, n) => `Nos dias com treino, tua tarde rende uns ${p}% mais (${n} dias).`, true);
    testar('treino-pausas', (d) => d.treino, (d) => d.baseados, (p, n) => `Nos dias com treino, o registro fica ${p}% mais leve (${n} dias).`, false);
    testar('casa-manha', (d) => d.cafeNoHorario === null ? null : d.casaNaVespera, (d) => (d.cafeNoHorario ? 1 : 0), (p, n) => `Quando a casa fecha na véspera, a manhã começa no horário com mais frequência (${n} manhãs).`, true);
    testar('casa-adiamentos', (d) => d.casaNaVespera, (d) => d.adiamentos, (p, n) => `Depois de uma noite com a casa fechada, o dia pede ${p}% menos "+10 min" (${n} dias).`, false);
    return achados.sort((a, b) => b.forca - a.forca);
  }

  // ---------- 4. Sobrecarga prevista ----------
  // Capacidade do dia × quanto aquele tipo de dia costuma render (taxa média do modelo, relativa à geral).
  function sobrecarga(perfil, diasPlanejados, capacidade) {
    const geral = mediana(perfil.celulas.filter((c) => c.taxa !== null).map((c) => c.taxa)) || 1;
    return diasPlanejados.map((d) => {
      const do_modelo = perfil.celulas.filter((c) => c.modelo === d.modelo && c.taxa !== null);
      const fator = do_modelo.length ? Math.min(1.1, Math.max(0.6, mediana(do_modelo.map((c) => c.taxa)) / geral)) : 1;
      const cap = Math.round((capacidade[d.modelo] || 240) * fator);
      return Object.assign({}, d, { capReal: cap, estoura: d.minutos > cap, fator });
    });
  }

  // ---------- 5. Sugestão contextual ----------
  const PROIBIDO = /\b(falh|atras|devia|deveria|não fez|nao fez|perdeu|esqueceu|de novo não|culpa|fracass|só \d+ de)/i;
  const semCulpa = (txt) => (txt && !PROIBIDO.test(txt) ? txt : null);

  function evidenciaDaTarefa(logs, c, faixa) {
    const feitos = logs.filter((l) => l.t === 'passo.feito' && (l.pid === c.id || (c.tag && l.titulo && l.titulo.toLowerCase().includes(c.tag))) && l.faixa === faixa);
    if (feitos.length < N_MIN) return null;
    const ult = feitos.slice(-5), dur = mediana(ult.map((l) => Math.max(1, Math.min(l.durPrevista + 30, l.atrasoMin))).filter((x) => x > 0));
    return { n: ult.length, durReal: dur, texto: `Nas últimas ${ult.length} vezes que tu fez isso ${NOME_FAIXA[faixa]}, levou uns ${dur} min.` };
  }

  // Evidência de efeito (Etapa 5): das vezes que apareceu, quantas você fez (k/n ≥ 60%, n ≥ 3). Só no positivo.
  function evidenciaDeEfeito(logs, id) {
    const dias = [...new Set(logs.filter((l) => l.t === 'passo.exibido' && l.pid === id).map((l) => l.dia))].slice(-8);
    if (dias.length < N_MIN) return null;
    const feitos = new Set(logs.filter((l) => l.t === 'passo.feito' && l.pid === id).map((l) => l.dia));
    const k = dias.filter((d) => feitos.has(d)).length;
    return k / dias.length >= 0.6 ? { n: dias.length, k, texto: `Das últimas ${dias.length} vezes que apareceu, tu fez em ${k}.` } : null;
  }

  /* logs: EventLog[]; calendar: { blocos: [{inicio, fim, nome}], candidatas: [{id, titulo, dur, area, peso, porque, par, tag?, prazo?}] }
     energyToday: 'baixa' | 'ok' | 'boa' | null; currentTime: epoch ms; opcoes: { perfil?, modelo, minJanela? } */
  function generateContextualSuggestion(logs, calendar, energyToday, currentTime, opcoes) {
    const o = Object.assign({ minJanela: 10 }, opcoes || {});
    const perfil = o.perfil || perfilDeEnergia(logs), faixa = faixaDe(currentTime);
    const prox = calendar.blocos.filter((b) => b.inicio > currentTime).sort((a, b) => a.inicio - b.inicio)[0];
    const ocupado = calendar.blocos.some((b) => b.inicio <= currentTime && b.fim > currentTime);
    if (ocupado) return null;
    const janela = prox ? Math.floor((prox.inicio - currentTime) / MIN) : 120;
    if (janela < o.minJanela) return null;

    // Energia efetiva: a que a pessoa disse hoje, rebaixada um nível se essa faixa costuma ser vala.
    const cel = celula(perfil, o.modelo, faixa);
    let nivel = NIVEL[energyToday || 'ok'];
    if (cel && cel.tipo === 'vala') nivel = Math.max(0, nivel - 1);
    const podePesada = nivel === 2 || (nivel === 1 && cel && cel.tipo === 'ouro');

    const folga = Math.max(5, Math.round(janela * 0.2));
    const cabem = calendar.candidatas.filter((c) => c.dur <= janela - folga && (c.peso !== 'pesada' || podePesada));
    if (!cabem.length) return null;
    const pontua = (c) => {
      const ev = evidenciaDaTarefa(logs, c, faixa) || evidenciaDeEfeito(logs, c.id);
      const uso = c.dur / (janela - folga);                    // prefere ocupar bem a janela, sem lotar
      const prazo = c.prazo ? Math.max(0, 1 - (c.prazo - currentTime) / (7 * 24 * HORA)) : 0;
      const encaixeEnergia = c.peso === 'pesada' ? (podePesada ? 0.6 : -1) : (nivel === 0 ? 0.4 : 0.1);
      return { c, ev, score: uso * 0.5 + (ev ? 0.4 : 0) + prazo * 0.6 + encaixeEnergia };
    };
    const melhor = cabem.map(pontua).sort((a, b) => b.score - a.score)[0];
    const c = melhor.c;

    // Porquê em três partes: contexto (tempo e energia), convite, evidência própria. Cada parte passa no filtro.
    const contexto = semCulpa(prox ? `Tem ${janela} min ${prox.antes || 'antes de ' + prox.nome} e tua energia hoje tá ${NOME_NIVEL[nivel]}.` : `Tem um tempo livre agora e a energia tá ${NOME_NIVEL[nivel]}.`);
    const convite = semCulpa(`Bora ${c.titulo.charAt(0).toLowerCase() + c.titulo.slice(1)}${c.par ? ' com ' + c.par : ''}?`);
    const evidencia = melhor.ev ? semCulpa(melhor.ev.texto) : null;
    return {
      id: 'sug-' + c.id + '-' + currentTime, tipo: c.peso === 'pesada' ? 'foco' : 'micro', tarefaId: c.id, titulo: c.titulo, durMin: c.dur,
      porque: [contexto, convite, evidencia || semCulpa(c.porque)].filter(Boolean).join(' '),
      evidencia: melhor.ev ? { texto: evidencia, n: melhor.ev.n } : null,
      confianca: Math.min(1, 0.4 + (melhor.ev ? 0.3 : 0) + (cel && cel.tipo !== 'pouco dado' ? 0.3 : 0)),
      janelaMin: janela, energia: NOME_NIVEL[nivel], expiraEm: prox ? prox.inicio - c.dur * MIN : currentTime + HORA,
      acoes: ['Bora', 'Agora não']
    };
  }

  // ---------- Pausa inteligente: a mensagem do "espera 15 min?" muda com o horário e com o que já funcionou ----------
  function mensagemDePausa(logs, perfil, currentTime) {
    const h = new Date(currentTime).getHours(), pico = perfil.pausas.picos.includes(h);
    const esperas = logs.filter((l) => l.t === 'baseado.esperou'), dias = resumoDosDias(logs);
    const diasComEspera = new Set(esperas.map((l) => l.dia)), comEspera = dias.filter((d) => diasComEspera.has(d.dia));
    const ficouEmUm = comEspera.filter((d) => d.baseados <= 1).length;
    if (comEspera.length >= N_MIN && ficouEmUm / comEspera.length >= 0.5) return semCulpa(`Das ${comEspera.length} vezes que tu esperou, em ${ficouEmUm} o dia ficou num só. Espera 15?`);
    if (pico) return semCulpa(`Esse costuma ser o horário que mais pede. Espera 15 e vê se ainda quer?`);
    return 'Espera 15 min? Se ainda quiser depois, tudo bem.';
  }

  // ---------- 6. Ponte com o motor: a sugestão do tempo livre (substitui o antigo cabeAgora) ----------
  // Só no tempo livre de verdade (dia útil 18h–22h, dia livre 8h–21h), nunca no descanso, no recomeço da manhã ou na porta.
  // Candidatas: Radar, etapas não firmes que não entraram no dia, blocos de projeto. Recusou hoje: some hoje.
  // 3 recusas da mesma coisa na mesma faixa (28 dias): 2 semanas fora dessa faixa.
  const minuscula = (t) => t ? t[0].toLowerCase() + t.slice(1) : '';
  const semArtigo = (t) => (t || '').replace(/^(a|o|as|os) /i, '');
  function candidatasDoDia(eventos, agora, M) {
    const cfg = M.config(), hoje = new Set(M.passosDoDia(eventos, agora).map((p) => p.id)), out = [];
    M.capturas(eventos, agora).filter((c) => M.noRadar(c, agora) && !(c.adiadaAte && c.adiadaAte > agora)).forEach((c) =>
      out.push({ id: 'cap-' + c.cid, ref: { tipo: 'radar', cid: c.cid }, titulo: c.titulo, dur: 10, area: c.area, peso: 'leve', porque: 'Tá no cesto, sem cobrança: uma a menos.' }));
    M.horizonte(eventos, agora).forEach((h) => h.etapas.filter((e) => e.agora && !e.firme && !e.feito && !hoje.has(e.id)).forEach((e) =>
      out.push({ id: e.id, ref: { tipo: 'etapa' }, titulo: e.titulo, dur: 15, area: h.area, peso: 'leve', porque: h.nome + (h.dias === null ? ' ainda sem data.' : ' é em ' + h.dias + ' dias.'), prazo: h.data || null })));
    (cfg.projetos || []).filter((pj) => !pj.pausado && !hoje.has('pj-' + pj.id + '-' + M.diaSemana(agora))).forEach((pj) =>
      out.push({ id: 'pj-' + pj.id + '-sug', ref: { tipo: 'bloco', projeto: pj.id }, titulo: pj.nome + ': 25 min', dur: 25, area: 'projetos', peso: 'pesada', porque: pj.proximo ? 'Próximo passo já anotado: ' + pj.proximo + '.' : 'Anota onde parou.' }));
    return out;
  }
  function sugestaoAgora(eventos, agora, M, opcoes) {
    const o = opcoes || {}, v = M.agoraEProximo(eventos, agora);
    if (v.agora || M.emDescanso(agora) || M.modoManha(eventos, agora) || M.porta(eventos, agora)) return null;
    const modelo = M.modeloDe(eventos, agora), h = new Date(agora).getHours(), livre = modelo === 'livre';
    if (livre ? h < 8 || h >= 21 : h < 18 || h >= 22) return null;
    const faixa = faixaDe(agora), dia = M.chaveDia(agora);
    const rec = eventos.filter((e) => e.t === 'sugestao.recusada' && e.em >= agora - 28 * 24 * HORA);
    const fora = new Set(rec.filter((e) => M.chaveDia(e.em) === dia).map((e) => e.id_sug));
    const porFaixa = {}; rec.filter((e) => e.faixa === faixa).forEach((e) => { (porFaixa[e.id_sug] = porFaixa[e.id_sug] || []).push(e.em); });
    Object.entries(porFaixa).forEach(([id, ems]) => { if (ems.length >= 3 && agora - Math.max(...ems) < 14 * 24 * HORA) fora.add(id); });
    const candidatas = candidatasDoDia(eventos, agora, M).filter((c) => !fora.has(c.id) && (!o.cabe || o.cabe(c.area, c.dur))); // contexto (janela presencial) decide a área
    if (!candidatas.length) return null;
    const itens = M.itensDoDia(eventos, agora);
    const blocos = itens.filter((x) => x.k === 'ancora' || x.estado === 'pendente').map((x) => {
      const ini = x.k === 'ancora' ? x.ms - (x.desloc || 0) * MIN : x.ms;
      const nome = x.k === 'ancora' ? (x.perna === 'volta' ? minuscula(x.titulo) : x.externo ? minuscula(x.titulo) : 'sair pra ' + semArtigo(minuscula(x.titulo))) : minuscula(x.titulo);
      const w = (nome.split(' ')[0] || '').toLowerCase(), verbo = /(ar|er|ir|or)$/.test(w), fem = /(a|ão|ade|ção)$/.test(w);
      return { inicio: ini, fim: x.ms + (x.dur || 15) * MIN, nome, antes: (verbo ? 'antes de ' : fem ? 'antes da ' : 'antes do ') + nome };
    });
    const logs = o.logs || paraLogs(eventos, M);
    const s = generateContextualSuggestion(logs, { blocos, candidatas }, M.energia(eventos, agora), agora, { modelo });
    if (!s) return null;
    return Object.assign(s, { ref: candidatas.find((c) => c.id === s.tarefaId).ref, area: candidatas.find((c) => c.id === s.tarefaId).area, faixa });
  }
  // Pergunta "Leve ou Pesou?" depois do Feito: opcional, no máx. 3 por dia; nunca em correria ou na porta;
  // 5 perguntas seguidas sem resposta = 7 dias sem perguntar.
  function podePerguntarSentido(eventos, agora, M) {
    if (M.modeloDe(eventos, agora) === 'correria' || M.porta(eventos, agora)) return false;
    const dia = M.chaveDia(agora), perg = eventos.filter((e) => e.t === 'sentido.perguntado');
    if (perg.filter((e) => M.chaveDia(e.em) === dia).length >= 3) return false;
    const resp = new Set(eventos.filter((e) => e.t === 'passo.sentido').map((e) => e.pergunta));
    const ult = perg.slice(-5);
    if (ult.length === 5 && ult.every((e) => !resp.has(e.id)) && agora - ult[4].em < 7 * 24 * HORA) return false;
    return true;
  }
  // Capacidade real (sobrecarga) pra tela de Carga e pra "Amanhã é cheio" da noite.
  function cargaReal(eventos, agora, M) {
    const logs = paraLogs(eventos, M), perfil = perfilDeEnergia(logs);
    return sobrecarga(perfil, M.carga(eventos, agora).map((d) => Object.assign({}, d, { minutos: d.min })), M.config().capacidade || {});
  }

  // Energia × Registro (só dentro do Registro): compara dias de energia boa com os outros. Só no positivo, n ≥ 3 de cada lado.
  function energiaERegistro(logs) {
    const dias = {};
    logs.forEach((l) => { const d = (dias[l.dia] = dias[l.dia] || { energia: l.energia, n: 0 }); if (l.t === 'baseado.aberto') d.n++; d.energia = l.energia || d.energia; });
    const vs = Object.values(dias), boa = vs.filter((d) => d.energia === 'boa'), outros = vs.filter((d) => d.energia !== 'boa');
    if (boa.length < N_MIN || outros.length < N_MIN) return null;
    const a = boa.reduce((t, d) => t + d.n, 0) / boa.length, b = outros.reduce((t, d) => t + d.n, 0) / outros.length;
    if (!b || (b - a) / b < 0.2) return null;
    return semCulpa(`Nos dias de energia boa, o registro fica uns ${Math.round((b - a) / b * 100)}% mais leve (${boa.length} dias).`);
  }

  const api = { paraLogs, energiaERegistro, evidenciaDeEfeito, candidatasDoDia, sugestaoAgora, podePerguntarSentido, cargaReal, perfilDeEnergia, efeitosDomino, sobrecarga, generateContextualSuggestion, mensagemDePausa, semCulpa, faixaDe };
  if (typeof module !== 'undefined') module.exports = api; else raiz.Inteligencia = api;
})(this);

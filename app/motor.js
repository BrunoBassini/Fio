/* fio — motor do app, sem interface.
   Camadas, as mesmas que vão para o Kotlin:
   DADOS    = o que a pessoa definiu (cfg: semana, âncoras, passos, kits, projetos, horizonte, metas)
   EVENTOS  = o que aconteceu (lista que só cresce; nada é apagado)
   SELECOES = o que a tela mostra agora, calculado do relógio + dados + eventos
   REGRAS   = barramento: olham os eventos e geram novos eventos */
(function (raiz) {
  'use strict';
  const MIN = 60000, HORA = 60 * MIN, DIA = 24 * HORA, VIRADA = 5 * HORA; // VIRADA: uma hora que cai dentro do dia, em qualquer época (pra achar o dia a partir da meia-noite dele)
  // O dia vira às 3h: quem levanta 4h50 já tá no dia novo. Até 24/12/2026 virava às 5h, e o que foi registrado antes fica no dia em que tava.
  const MUDOU = new Date(2026, 11, 24, 5).getTime(), virada = (ms) => (ms < MUDOU ? 5 : 3) * HORA, abreDia = (base) => base + (base + 5 * HORA <= MUDOU ? 5 : 3) * HORA;
  const NOME_MODELO = { home: 'Home', correria: 'Presencial', leve: 'Presencial', livre: 'Folga' };
  const NOME_DIA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];
  const TODOS = ['home', 'correria', 'leve', 'livre'], UTEIS = ['home', 'correria', 'leve'];

  // ===================== DADOS (padrão, editável) =====================
  // Começo vazio: nada de ninguém mora no código. (Os testes carregam testes/exemplo.js, que põe uma rotina inteira aqui.)
  function padrao() {
    if (typeof raiz.FIO_EXEMPLO === 'function') return raiz.FIO_EXEMPLO();
    return {
      nome: '', modeloDoDia: { 0: 'livre', 1: 'home', 2: 'home', 3: 'home', 4: 'home', 5: 'home', 6: 'livre' },
      ancoras: [], passos: [], kits: {}, compromissos: [], projetos: [], horizonte: [], lembretes: [], missoes: [],
      metas: { limiteBaseado: 2, pausa15: false },
      avisos: { limite: 12, transicao: true, voz: false },
      descanso: { dia: 0, hora: '19:00', horas: 14 },
      capacidade: { home: 360, correria: 300, leve: 320, livre: 240 },
      timersProntos: [{ nome: 'Café', min: 5, tipo: 'cozinha' }, { nome: 'Ovo', min: 8, tipo: 'cozinha' }, { nome: 'Arroz', min: 18, tipo: 'cozinha' }, { nome: 'Máquina de lavar', min: 60, tipo: 'maquina' }, { nome: 'Forno', min: 30, tipo: 'cozinha' }]
    };
  }
  let CFG = padrao();
  function migrar(c) {
    c.ancoras.forEach((a) => { if (a.desloc === undefined) a.desloc = 0; });
    // Etapa 1: flags soltas viram etiquetas; almoço em casa também conta pro almoço de verdade.
    c.passos.forEach((p) => {
      const et = new Set(p.etiquetas || []);
      ['treino', 'almoco', 'casa'].forEach((f) => { if (p[f]) et.add(f); delete p[f]; });
      if (p.id === 'almocoHome') et.add('almoco');
      if (et.size) p.etiquetas = [...et]; else delete p.etiquetas;
    });
    if (!c.lembretes) c.lembretes = [];
    // O kit não é tarefa: é a lista do que levar, ligada à tarefa em que você sai. Tarefas "Kit …" viram kit da tarefa de hora fixa.
    if (!c.kitsNaTarefa) { c.kitsNaTarefa = true;
      (c.passos || []).filter((p) => p.kit && p.rel && /^kit\b/i.test(p.titulo || '')).forEach((p) => {
        const a = (c.ancoras || []).find((x) => x.id === p.rel.a); if (!a) return;
        a.kits = (a.kits || (a.kit ? [a.kit] : [])).filter((k) => (k.id || k) !== p.kit).concat([p.modelos && p.modelos.length < 3 ? { id: p.kit, modelos: p.modelos.slice() } : p.kit]); delete a.kit;
        c.passos = c.passos.filter((x) => x !== p);
      }); }
    // Áreas: Família, Trabalho, Casa, Lazer, Pessoal, Dieta, Projetos. "metas" era área e virou Pessoal; a que não existe mais vira Família (uma vez).
    if (!c.areas7) { c.areas7 = true; const conhecidas = new Set(['familia', 'trabalho', 'casa', 'lazer', 'pessoal', 'dieta', 'projetos'].concat((c.areas || []).map((a) => a.id)));
      const v7 = (x) => { if (!x || !x.area) return; if (x.area === 'metas') x.area = 'pessoal'; else if (!conhecidas.has(x.area)) x.area = 'familia'; };
      ['passos', 'ancoras', 'compromissos', 'missoes', 'horizonte', 'lembretes'].forEach((k) => (c[k] || []).forEach(v7)); Object.values(c.kits || {}).forEach(v7); }
    // Blocos de rotina (as âncoras fixas, como num caderno): cada tarefa mora num bloco; a ordem é a hora.
    if (!c.blocos) c.blocos = JSON.parse(JSON.stringify(BLOCOS_PADRAO));
    // E11: as 3 missões fixas viram configuração editável.
    if (!c.missoes) c.missoes = [
      { id: 'treinos', nome: 'Volta aos treinos', eco: 'Treino feito', unidade: 'treino', area: 'metas', conta: { etiqueta: 'treino' }, janela: '4sem', meta: 8, sub: 'começa por terça e quinta' },
      { id: 'almoco', nome: 'Almoço de verdade', eco: 'Almoço de verdade', unidade: 'dia', area: 'dieta', conta: { etiqueta: 'almoco' }, janela: 'semana', meta: 5, sub: '' },
      { id: 'pia', nome: 'Pia vazia', eco: 'Pia limpa', unidade: 'noite', area: 'casa', conta: { etiqueta: 'casa' }, janela: 'semana', meta: 5, sub: 'noites fechando a casa' }
    ];
    (c.missoes || []).forEach((m) => { if (!m.area || m.area === 'metas') m.area = 'pessoal'; }); // "metas" não é área: o roxo de progresso é do cartão da meta
    (c.missoes || []).forEach((m) => { if (m.conta && m.conta.campo) { m.conta = { etiqueta: m.conta.campo }; } if (m.conta && m.conta.pid) { m.conta = { pids: [m.conta.pid] }; } });
    return c;
  }
  const config = (c) => { if (c) CFG = migrar(c); return CFG; };

  // ===================== TEMPO =====================
  const hm = (s) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  function inicioDoDia(ms) { const d = new Date(ms - virada(ms)); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); } // a meia-noite do dia em que ms cai
  const chaveDia = (ms) => { const d = new Date(inicioDoDia(ms)); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
  const diaSemana = (ms) => new Date(inicioDoDia(ms)).getDay();
  const fmtHora = (ms) => { const d = new Date(ms); return d.getHours() + 'h' + String(d.getMinutes()).padStart(2, '0'); };
  const meioDia = (base) => base + 12 * HORA;
  const inicioSemana = (ms) => { const b = inicioDoDia(ms), d = new Date(b).getDay(); return b - ((d + 6) % 7) * DIA; }; // segunda

  // ===================== EVENTOS =====================
  let seq = 0;
  const evento = (t, em, dados) => Object.assign({ t, em, id: em.toString(36) + '-' + (seq++).toString(36) + Math.random().toString(36).slice(2, 6) }, dados || {}); // parte aleatória: id não repete entre aberturas
  // Correção sem apagar: "evento.anulado" tira do jogo os eventos que ele aponta (alvos) e a si mesmo.
  // Toda seleção pública lê só os válidos; o histórico cru continua inteiro.
  function validos(eventos) {
    if (!Array.isArray(eventos) || !eventos.some((e) => e.t === 'evento.anulado')) return eventos;
    // Do mais novo pro mais antigo: uma anulação que foi anulada (resgate desfeito) não conta.
    const anuladores = eventos.filter((e) => e.t === 'evento.anulado'), caidos = new Set();
    for (let i = anuladores.length - 1; i >= 0; i--) { const a = anuladores[i]; if (!caidos.has(a.id)) (a.alvos || [a.alvo]).forEach((x) => caidos.add(x)); }
    return eventos.filter((e) => e.t !== 'evento.anulado' && !caidos.has(e.id));
  }
  // De que dia é a resposta: quase sempre o dia em que ela foi dada; "nesse dia não" pra um dia que vem carrega o dia dela.
  const diaDe = (e) => (e.t === 'passo.deixado' && e.dia) || chaveDia(e.em);
  const doDia = (eventos, agora) => { const k = chaveDia(agora); return eventos.filter((e) => diaDe(e) === k); };
  const feitosIds = (eventos, pred) => eventos.filter((e) => e.t === 'passo.feito' && (!pred || pred(e)));

  // ===================== SELECOES =====================
  // Energia do dia: o que a pessoa disse hoje; se não disse, o que previu na noite anterior ao fechar a casa.
  function energia(eventos, agora) {
    const e = doDia(eventos, agora).filter((x) => x.t === 'energia.definida').pop(); if (e) return e.nivel;
    const k = chaveDia(agora), pv = eventos.filter((x) => x.t === 'energia.prevista' && x.dia === k).pop();
    return pv ? pv.nivel : null;
  }
  const energiaPrevista = (eventos, agora) => !doDia(eventos, agora).some((x) => x.t === 'energia.definida') && eventos.some((x) => x.t === 'energia.prevista' && x.dia === chaveDia(agora));

  // ===================== FERIADOS (118) =====================
  // Os nacionais e os do Rio (estado e cidade), sem internet. O que muda de data sai da Páscoa. fac = não é feriado, mas quase todo mundo para.
  // Conferido em 25/12/2026: São Jorge, terça de Carnaval e Corpus Christi (Lei 11.002/2025) são do estado; São Sebastião, da cidade; Consciência Negra é nacional desde 2024.
  const FER_FIXO = { '1-1': ['🎆', 'Ano Novo'], '1-20': ['🏹', 'São Sebastião'], '4-21': ['🇧🇷', 'Tiradentes'], '4-23': ['🐉', 'São Jorge'], '5-1': ['🛠️', 'Dia do Trabalho'], '9-7': ['🇧🇷', 'Independência'], '10-12': ['🙏', 'Nossa Senhora Aparecida'], '11-2': ['🕯️', 'Finados'], '11-15': ['🇧🇷', 'Proclamação da República'], '11-20': ['✊🏿', 'Consciência Negra'], '12-25': ['🎄', 'Natal'] };
  const FER_PASCOA = { '-48': ['🎭', 'segunda de Carnaval', 1], '-47': ['🎭', 'Carnaval'], '-2': ['✝️', 'Sexta-feira Santa'], 60: ['🍞', 'Corpus Christi'] };
  function pascoa(a) { const g = a % 19, c = Math.floor(a / 100), k = a % 100, h = (19 * g + c - Math.floor(c / 4) - Math.floor((c - Math.floor((c + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (c % 4) + 2 * Math.floor(k / 4) - h - (k % 4)) % 7, m = Math.floor((g + 11 * h + 22 * l) / 451), x = h + l - 7 * m + 114; return new Date(a, Math.floor(x / 31) - 1, (x % 31) + 1).getTime(); }
  function feriado(ms) { const b = inicioDoDia(ms), d = new Date(b), f = FER_FIXO[(d.getMonth() + 1) + '-' + d.getDate()] || FER_PASCOA[Math.round((b - pascoa(d.getFullYear())) / DIA)]; return f ? { emo: f[0], nome: f[1], fac: !!f[2], dia: b } : null; }
  function proxFeriado(ms, dias) { const b = inicioDoDia(ms); for (let n = 1; n <= (dias || 90); n++) { const f = feriado(b + n * DIA + 12 * HORA); if (f) return Object.assign(f, { n }); } return null; }

  // Prévia da manhã seguinte, pra mostrar ao fechar a casa.
  function previaAmanha(eventos, agora) {
    const cedo = inicioDoDia(agora) + DIA + VIRADA, d = diaSemana(cedo);
    const anc = ancorasDoDia(cedo, false, eventos).sort((a, b) => a.ms - b.ms)[0] || null;
    const ps = passosDoDia(eventos, cedo).filter((p) => p.estado === 'pendente').sort((a, b) => a.ms - b.ms);
    return { dia: NOME_DIA[d], chave: chaveDia(cedo), ancora: anc && Object.assign({}, anc, { saida: anc.ms - (anc.desloc || 0) * MIN }), primeiro: ps[0] || null, kit: ps.find((p) => p.kit) || null };
  }

  // Exceções de um dia: "hoje não tem", "hoje é às 9h", "hoje quem busca é outra pessoa". Valem só para aquele dia.
  // "Só hoje": tudo que muda um dia sem tocar na semana modelo. Cada evento traz o dia-alvo em "dia".
  // dia.normal zera o que veio antes para aquele dia ("Voltar ao normal").
  function excecoes(eventos, agora) {
    const k = chaveDia(agora), novo = () => { // lembrete com efeito ("hoje é com outra pessoa") já tira a perna do seu dia; um evento do dia ainda pode mudar
      const quem = {}; (CFG.lembretes || []).filter((l) => l.efeito && lembreteNoDia(l, agora)).forEach((l) => { quem[l.efeito.aid + '-' + (l.efeito.perna || 'volta')] = l.efeito.quem; });
      return { cancel: new Set(), hora: {}, quem, modelo: null, sai: new Set(), entra: new Set(), fica: new Set(), passo: {}, kitExtra: {} }; };
    let r = novo();
    (eventos || []).forEach((e) => {
      if (e.dia !== k) return;
      if (e.t === 'dia.normal') { r = novo(); return; }
      if (e.t === 'ancora.cancelada') r.cancel.add(e.aid);
      if (e.t === 'ancora.voltou') r.cancel.delete(e.aid);
      if (e.t === 'ancora.hora') { if (e.hora) r.hora[e.aid] = e.hora; else delete r.hora[e.aid]; }
      if (e.t === 'ancora.quem') { if (e.quem) r.quem[e.aid] = e.quem; else delete r.quem[e.aid]; }
      if (e.t === 'dia.modelo') { r.modelo = e.modelo || null; r.sai = new Set(e.modelo ? e.sai || [] : []); r.entra = new Set(e.modelo ? e.entra || [] : []); r.fica = new Set(e.modelo ? e.fica || [] : []); } // trocou o jeito do dia: as fotos que saem e as que entram, só nele
      if (e.t === 'passo.hoje') { if (e.limpar) delete r.passo[e.pid]; else r.passo[e.pid] = Object.assign(r.passo[e.pid] || {}, e.muda); }
      if (e.t === 'kit.extra') { const l = (r.kitExtra[e.kit] = (r.kitExtra[e.kit] || []).filter((n) => n !== e.item)); if (e.on) l.push(e.item); }
    });
    r.folga = (r.modelo || (CFG.modeloDoDia || {})[diaSemana(agora)]) === 'livre'; let com = null;
    r.comecou = (id) => { if (!com) com = new Set((eventos || []).filter((e) => (e.t === 'passo.feito' || e.t === 'passo.comecou' || e.t === 'periodo.comecou' || e.t === 'periodo.saiu') && chaveDia(e.em) === k).map((e) => e.pid)); return com.has(id); };
    return r;
  }
  // Dia de folga (o da Rotina ou o de só hoje): o que é da área de trabalho na rotina não vai pro fio, e o que tá preso nele vai junto.
  // Fica o que a pessoa trouxe de volta na folha da troca, o que ela já começou ou fez, e o que tem data marcada.
  const nomeTrab = (n) => /trabalh|trampo|escrit[óo]rio|expediente|home ?office|presencial/i.test(n || '');
  const areaTrab = (a) => { const x = (CFG.areas || []).find((q) => q.id === a); return x ? !!x.trabalho || nomeTrab(x.nome) : a === 'trabalho'; };
  const saiNaFolga = (x) => !x.data && !(x.modelos && !x.dias) && (areaTrab(x.area) || (x.formato === 'periodo' && nomeTrab(x.nome)));
  const folgaTira = (x, ex, id) => { id = id || x.id; return ex.folga && !ex.entra.has(id) && !ex.fica.has(id) && saiNaFolga(x) && !ex.comecou(id); };
  // Tipo do dia: o "só hoje" vence a semana modelo.
  const modeloDe = (eventos, agora) => excecoes(eventos, agora).modelo || CFG.modeloDoDia[diaSemana(agora)];

  // Hoje é de home e era pra ser presencial: o que muda no fio, sem mexer na Rotina.
  // Sai o que é DAQUELE jeito de trabalhar (tá em todos os dias dele e em nenhum do outro). Entra o que é do jeito novo.
  // O que é do dia da semana (a aula de terça e quinta) ou de todo dia fica onde tá. Na dúvida, não mexe: a pessoa troca de lado com um toque.
  // Folga: sai tudo que é da área de trabalho, em qualquer dia que esteja, e o que tá preso nele; entra o que é dos dias de folga.
  function trocaDoDia(eventos, agora, para, vivo) { // vivo: é o dia de hoje, e o que já terminou não entra mais
    const d = diaSemana(agora), md = CFG.modeloDoDia || {}, de = md[d], base = inicioDoDia(agora), k = chaveDia(agora); if (!para || (para !== 'livre' && NOME_MODELO[para] === NOME_MODELO[de])) return { de, para, sai: [], entra: [] };
    const doTipo = (m) => [0, 1, 2, 3, 4, 5, 6].filter((q) => NOME_MODELO[md[q]] === NOME_MODELO[m]), dDe = doTipo(de), dPara = doTipo(para), folga = de === 'livre' || para === 'livre', trab = areaTrab, semEmoji = (n) => String(n || '').replace(/[^\p{L}\p{N} ]/gu, '').trim().toLowerCase();
    const feitos = new Set((eventos || []).filter((e) => (e.t === 'passo.feito' || e.t === 'periodo.comecou' || e.t === 'periodo.saiu') && chaveDia(e.em) === k).map((e) => e.pid)), itens = [];
    (CFG.passos || []).filter((p) => p.ativo !== false && !p.data && !recolhida(p, base)).forEach((p) => itens.push({ id: p.id, dias: p.dias || null, modelos: p.modelos || [], trab: trab(p.area), nome: semEmoji(p.titulo), preso: p.rel ? p.rel.a : null }));
    (CFG.ancoras || []).filter((a) => (a.data ? para === 'livre' && ancoraNoDia(a, agora) : true) && !recolhida(a, base)).forEach((a) => { const tr = trab(a.area) || (a.formato === 'periodo' && nomeTrab(a.nome)); itens.push({ id: a.id, dias: a.data ? [d] : a.dias || [], trab: tr, per: a.formato === 'periodo' && tr }); if (a.volta) itens.push({ id: a.id + '-volta', dias: a.volta.dias || [], trab: trab(a.area), pai: a.id }); });
    const todos = (x, ds) => ds.length > 0 && ds.every((q) => x.dias.includes(q)), nenhum = (x, ds) => !x.dias.some((q) => ds.includes(q)), so = (x, ds) => x.dias.length > 0 && x.dias.every((q) => ds.includes(q));
    const sai = itens.filter((x) => { if (feitos.has(x.id)) return false; if (!x.dias) return x.modelos.includes(de) && !x.modelos.includes(para); if (!x.dias.includes(d)) return false;
      if ((para === 'livre' && x.trab) || (x.per && so(x, dDe))) return true; if (!nenhum(x, dPara)) return false;
      return x.trab && folga ? true : dPara.length > 0 && todos(x, dDe) && (dDe.length > 1 || x.trab) && (!folga || so(x, dDe)); }).map((x) => x.id);
    itens.filter((x) => x.preso && sai.includes(x.preso) && !sai.includes(x.id) && !feitos.has(x.id) && x.dias && x.dias.includes(d) && (dPara.includes(d) || nenhum(x, dPara))).forEach((x) => sai.push(x.id)); // o que tá preso no que saiu vai junto
    let entra = itens.filter((x) => { if (!x.dias) return x.modelos.includes(para) && !x.modelos.includes(de); if (x.dias.includes(d) || !nenhum(x, dDe)) return false;
      return todos(x, dPara) && (dPara.length > 1 || x.trab) && (!folga || (para === 'livre' && !x.trab) || so(x, dPara) || (x.trab && para !== 'livre')); });
    const per = itens.filter((x) => x.per && so(x, dPara) && !x.dias.includes(d)); if (para !== 'livre' && !entra.some((x) => x.per) && per.length) entra.push(per[0]); // o trabalho do jeito novo sempre vem, mesmo que não seja igual em todos os dias
    if (entra.filter((x) => x.per).length > 1) { const um = entra.find((x) => x.per); entra = entra.filter((x) => !x.per || x === um); }
    const temPai = (id) => entra.some((y) => y.id === id) || (!sai.includes(id) && (CFG.ancoras || []).some((a) => a.id === id && ancoraNoDia(a, agora))); // volta sem a ida não existe
    const foi = (x) => { if (!vivo) return false; const p = (CFG.passos || []).find((q) => q.id === x.id), a = p ? null : (CFG.ancoras || []).find((q) => q.id === (x.pai || x.id)), q = p || (x.pai ? a.volta : a), h = x.per && q.fim ? q.fim : q.hora; return !!h && !(p && p.rel) && base + hm(h) * MIN + (x.per ? 0 : (q.dur || 15) * MIN) < agora; };
    const jaFez = (x) => !!x.nome && itens.some((y) => y.nome === x.nome && y.id !== x.id && feitos.has(y.id)); // já acordou: o Acordar da folga não entra
    entra = entra.filter((x) => (!x.pai || temPai(x.pai)) && !foi(x) && !jaFez(x)).map((x) => x.id);
    if (para === 'livre') itens.filter((x) => x.nome && x.dias && x.dias.includes(d) && !feitos.has(x.id) && !sai.includes(x.id) && nenhum(x, dPara) && entra.some((id) => (itens.find((y) => y.id === id) || {}).nome === x.nome)).forEach((x) => sai.push(x.id)); // a mesma tarefa em outra hora (Acordar das 5h e o da folga): fica a da folga
    return { de, para, sai, entra };
  }

  // Tarefa de hora fixa num dia só (ida e volta de uma vez, ex.: aniversário no sábado) ou nos dias da semana de sempre.
  const ancoraNoDia = (x, agora) => x.data ? inicioDoDia(x.data + VIRADA) === inicioDoDia(agora) : x.dias.includes(diaSemana(agora));
  // Recolhida do varal por um tempo (férias, obra…): some dos dias entre "de" e "ate" e volta sozinha. ate null = até a pessoa chamar.
  const recolhida = (x, dia) => { const g = x && x.guarda; if (!g) return false; const b = inicioDoDia(dia + VIRADA); return b >= (g.de || 0) && (g.ate === null || g.ate === undefined || b < g.ate); };
  const areaPausada = (area, ms) => { const a = (CFG.areas || []).find((x) => x.id === area); return !!(a && a.pausa && inicioDoDia(ms) < a.pausa.ate); };
  function ancorasDoDia(agora, comAgenda, eventos) {
    const base = inicioDoDia(agora), d = diaSemana(agora), ex = excecoes(eventos, agora);
    const a = [];
    CFG.ancoras.forEach((x) => {
      if (areaPausada(x.area, agora)) return; // área de férias: nem ida nem volta
      const hoje = (ex.entra.has(x.id) || (ancoraNoDia(x, agora) && !ex.sai.has(x.id) && !folgaTira(x, ex))) && !recolhida(x, base);
      if (hoje && ex.cancel.has(x.id)) return; // sem ida, sem volta
      const hIda = ex.hora[x.id] || x.hora;
      if (hoje) a.push(Object.assign({}, x, { hora: hIda, ms: base + hm(hIda) * MIN, tipo: 'ancora', perna: x.volta ? 'ida' : null, mudou: !!ex.hora[x.id] }));
      // levar e buscar são a mesma âncora: a volta vira um compromisso próprio, com aviso e barra próprios
      const vid = x.id + '-volta';
      const souEu = ex.quem[vid] ? ex.quem[vid] === 'eu' : x.volta && !recolhida(x.volta, base) && (ex.entra.has(vid) || (x.volta.dias.includes(d) && !ex.sai.has(vid))); // num dia que não é seu, você pode assumir a busca
      if (x.volta && hoje && souEu && !ex.cancel.has(vid)) {
        const nome = x.volta.nome || 'Buscar: ' + x.nome, curto = nome[0].toLowerCase() + nome.slice(1), hV = ex.hora[vid] || x.volta.hora;
        a.push({ id: vid, pai: x.id, nome, curto, depois: 'de ' + curto, hora: hV, dur: x.volta.dur || 20, area: x.area, desloc: x.desloc || 0,
          ms: base + hm(hV) * MIN, tipo: 'ancora', perna: 'volta', mudou: !!ex.hora[vid] });
      }
    });
    // Evento do Planejamento com data e hora vira âncora no dia: ida (com caminho) e volta.
    (CFG.horizonte || []).forEach((h) => {
      if (!h.data || !h.hora || inicioDoDia(h.data + VIRADA) !== base) return;
      const id = 'ev-' + h.id, ms = base + hm(h.hora) * MIN, dur = h.dur || 60, curto = minuscula(h.nome), volta = hTxt(ms + dur * MIN).replace('h', ':');
      a.push({ id, nome: h.nome, curto, depois: 'de ' + curto, hora: h.hora, dur, area: h.area, desloc: h.desloc === undefined ? 20 : h.desloc, ms, tipo: 'ancora', perna: 'ida', evento: h.id, kit: h.kit || KIT_DO_TIPO[h.tipo] || null });
      a.push({ id: id + '-volta', pai: id, nome: 'Voltar: ' + h.nome, curto: 'voltar', depois: 'da volta', hora: volta, dur: 20, area: h.area, desloc: 0, ms: ms + dur * MIN, tipo: 'ancora', perna: 'volta', evento: h.id });
    });
    // Lembrete com data e hora em que você marcou "Eu vou até lá": no dia vira ida (20 min de caminho) e volta 1h depois.
    (CFG.lembretes || []).forEach((l) => {
      if (!l.vou || !l.data || !l.hora || inicioDoDia(l.data + VIRADA) !== base || areaPausada(l.area, agora)) return;
      const id = 'lem-' + l.id, ms = base + hm(l.hora) * MIN, dur = l.dur || 60, curto = minuscula(l.texto), area = l.area || 'pessoal';
      if (ex.cancel.has(id)) return;
      a.push({ id, nome: l.texto, curto, depois: 'de ' + curto, hora: l.hora, dur, area, desloc: l.desloc === undefined ? 20 : l.desloc, ms, tipo: 'ancora', perna: 'ida', lembrete: l.id });
      if (l.vouModo !== 'periodo') a.push({ id: id + '-volta', pai: id, nome: 'Voltar: ' + l.texto, curto: 'voltar', depois: 'da volta', hora: hTxt(ms + dur * MIN).replace('h', ':'), dur: 20, area, desloc: 0, ms: ms + dur * MIN, tipo: 'ancora', perna: 'volta', lembrete: l.id });
    });
    a.sort((x, y) => x.ms - y.ms);
    if (comAgenda === false) return a;
    const c = CFG.compromissos.filter((x) => x.dias.includes(d) && !areaPausada(x.area, agora)).map((x) => Object.assign({}, x, { ms: base + hm(x.hora) * MIN, tipo: 'compromisso', curto: x.nome.toLowerCase().startsWith('reunião') ? 'a reunião' : x.nome, depois: 'da reunião' }));
    return a.concat(c).sort((x, y) => x.ms - y.ms);
  }

  function kitsDe(x, modelo) {
    const src = x.kits || (x.kit ? [x.kit] : []);
    return src.map((k) => (typeof k === 'string' ? { id: k } : k)).filter((k) => CFG.kits[k.id] && (!k.modelos || k.modelos.includes(modelo))).map((k) => k.id);
  }
  // A última vez que a pessoa usou o fio, pela hora e não pela ordem da lista: responder hoje uma coisa de segunda entra na lista por último, com a hora de segunda (124).
  const ultimoUso = (eventos, ate) => eventos.reduce((r, e) => (!e.sistema && !e.passivo && e.em <= ate && (!r || e.em >= r.em) ? e : r), null);
  function modoManha(eventos, agora) { const r = eventos.filter((e) => e.t === 'recomeco.aceito').pop(); if (!r || inicioDoDia(agora) - inicioDoDia(r.em) >= 2 * DIA) return false;
    const antes = ultimoUso(eventos.filter((e) => e !== r), r.em); return !antes || inicioDoDia(r.em) - inicioDoDia(antes.em) >= 2 * DIA; } // aceitou quando a pergunta nem devia ter aparecido: não vale

  function emDescanso(ms) {
    const ini = CFG.descanso, b = inicioDoDia(ms), d = diaSemana(ms);
    const atras = (d - ini.dia + 7) % 7, comeco = b - atras * DIA + hm(ini.hora) * MIN;
    return ms >= comeco && ms < comeco + ini.horas * HORA;
  }

  // Leitor do "+" (CONCEITO §4.1): regras offline, em ordem; a 1ª de tipo ganha. Nunca pergunta nada:
  // devolve uma sugestão que a pessoa corrige com 1 toque. Título sai limpo (sem "Fulana pediu", data, hora, "20 min").
  const MESES = ['janeiro', 'fevereiro', 'marco', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const SEMANA = [['domingo'], ['segunda'], ['terça', 'terca'], ['quarta'], ['quinta'], ['sexta'], ['sábado', 'sabado']];
  const COMIDA = /\b(forno|fog[ãa]o|fogo|panela|airfryer|air fryer|arroz|feij[ãa]o|bolo|p[ãa]o|ovos?|macarr[ãa]o|caf[ée]|ch[áa]|pipoca|lasanha|frango|carne|batatas?|pizza|assar|cozinhar|cozinha|miojo|legumes|torta)\b/;
  const PLANO = [[/viage|viaja|f[ée]rias/, 'viagem'], [/m[ée]dic|exame|consulta|dentista|pediatra|oftalmo|cirurgia/, 'saude'], [/pintar|reforma|consert|obra|mudan[çc]a/, 'casa'],
    [/anivers|festa|casamento|formatura|natal/, 'evento'], [/entrega|prova|prazo|tcc|trabalho final|apresenta[çc][ãa]o/, 'entrega']];
  // Sem acento o \b funciona e o tamanho do texto não muda (NFC → 1 letra = 1 letra), então os índices batem com o original.
  const semAcento = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // Nomes próprios de cada um (filha, empresa, curso…): aprendidos das tarefas, lembretes e kits da pessoa, nunca escritos no código.
  const NAO_NOME = new Set('segunda terca quarta quinta sexta sabado domingo janeiro fevereiro marco abril maio junho julho agosto setembro outubro novembro dezembro manha tarde noite'.split(' '));
  function nomesDaCasa() {
    const soma = {}, poe = (txt, area, peso) => { if (!txt || !area) return;
      String(txt).replace(/[^\p{L}\p{N}\s-]/gu, ' ').trim().split(/\s+/).slice(1).forEach((w) => { if (!/^\p{Lu}[\p{L}-]{2,}$/u.test(w)) return;
        const k = semAcento(w.toLowerCase()); if (NAO_NOME.has(k)) return; const s = soma[k] = soma[k] || { nome: w, n: 0, areas: {} }; s.n += peso; s.areas[area] = (s.areas[area] || 0) + peso; }); };
    (CFG.passos || []).forEach((p) => poe(p.titulo, p.area, 1));
    (CFG.ancoras || []).forEach((a) => { poe(a.nome, a.area, 1); if (a.volta) poe(a.volta.nome, a.area, 1); });
    (CFG.lembretes || []).forEach((l) => poe(l.texto, l.area, 1)); (CFG.projetos || []).concat(CFG.missoes || []).forEach((x) => poe(x.nome, x.area || 'projetos', 1));
    Object.values(CFG.kits || {}).forEach((k) => poe(k.nome, k.area, 2));
    const r = {}; Object.keys(soma).forEach((k) => { const s = soma[k], [area, n] = Object.entries(s.areas).sort((a, b) => b[1] - a[1])[0]; if (s.n >= 2 && n / s.n >= 0.6) r[k] = { nome: s.nome, area, n: s.n }; });
    return r;
  }
  function lerTexto(texto, agora) {
    const bruto = String(texto || '').trim().normalize('NFC'), t = semAcento(bruto.toLowerCase()), hoje = inicioDoDia(agora), dHoje = new Date(hoje);
    const tira = []; // pedaços que saem do título
    // pessoa
    const mp = t.match(/^((?:a|o)\s+)?(?!eu\b|ele\b|ela\b|me\b|quem\b|alguem\b|ninguem\b)([a-z]{2,})\s+(pediu|falou|mandou|quer)\s+(pra\s+|para\s+|que\s+)?/i);
    const deQuem = mp ? ((x) => x[0].toUpperCase() + x.slice(1))(bruto.substr((mp[1] || '').length, mp[2].length)) : null; if (mp) tira.push(mp[0]);
    const casaNomes = nomesDaCasa(), nomeAchado = t.split(/[^a-z0-9-]+/).map((w) => casaNomes[w]).filter(Boolean)[0] || null; // nome que a pessoa já usa puxa a área dele
    // área por palavras (pessoa puxa Família)
    let area = 'casa';
    if (deQuem) area = 'familia';
    else if (nomeAchado) area = nomeAchado.area;
    else if (/escola|creche|filh[oa]|nata[çc][ãa]o|jiu|anivers|viage|f[ée]rias|m[ãa]e|pai|v[óo]/.test(t)) area = 'familia';
    else if (/trampo|trabalho|reuni|e-?mail|planilha/.test(t)) area = 'trabalho';
    else if (/assistir(?!.*aula)|epis[óo]dio|s[ée]rie|filme|jogo|passear|cinema|show/.test(t)) area = 'lazer';
    else if (/almo[çc]o|marmita|comida|mercado|feira|jantar|dieta/.test(t)) area = 'dieta';
    else if (/p[óo]s\b|aula|m[óo]dulo|tcc|prova|projeto/.test(t)) area = 'projetos';
    else if (/m[ée]dic|treino|academia|dentista|exame|consulta|rem[ée]dio|correr|caminhar/.test(t)) area = 'pessoal';
    // dia
    let prazo = null, mes = null, m, dias = null, ate = false; // ate: prazo de verdade ("até sexta"); sem ele, a data é o dia da coisa
    // "toda terça", "todas as quartas": é lembrete de toda semana (ex.: "lixo reciclável toda terça")
    { const nomes = SEMANA.map((ns, w) => [ns, w]); const r = t.match(/\btod[ao]s?\s+(as\s+|os\s+)?(domingos?|segundas?|tercas?|quartas?|quintas?|sextas?|sabados?)(-feira)?\b/);
      if (r) { const w = nomes.find(([ns]) => ns.some((n) => r[2].startsWith(semAcento(n)))); if (w) { dias = [w[1]]; tira.push(r[0]); } } }
    const diaN = (n) => { let a = new Date(dHoje.getFullYear(), dHoje.getMonth(), n).getTime(); if (a < hoje) a = new Date(dHoje.getFullYear(), dHoje.getMonth() + 1, n).getTime(); return a; };
    if ((m = t.match(/\b(ate\s+)?(o\s+)?(dia\s+)?(\d{1,2})\/(\d{1,2})\b/))) { m = [m[0], 0, m[4], m[5]]; ate = /^ate\s/.test(m[0]); let a = new Date(dHoje.getFullYear(), +m[3] - 1, +m[2]).getTime(); if (a < hoje) a = new Date(dHoje.getFullYear() + 1, +m[3] - 1, +m[2]).getTime(); prazo = a; tira.push(m[0]); }
    else if ((m = t.match(/\b(ate\s+)?(o\s+)?dia\s+(\d{1,2})\b/))) { ate = /^ate\s/.test(m[0]); prazo = diaN(+m[3]); tira.push(m[0]); }
    else if ((m = t.match(/\b(depois de amanh[ãa])\b/))) { prazo = hoje + 2 * DIA; tira.push(m[0]); }
    else if ((m = t.match(/\bamanh[ãa]\b/))) { prazo = hoje + DIA; tira.push(m[0]); }
    else if ((m = t.match(/\bhoje\b/))) { prazo = hoje; tira.push(m[0]); }
    else {
      for (let w = 0; w < 7 && prazo === null; w++) for (const nome of SEMANA[w]) {
        const r = new RegExp('\\b(n[ao]\\s+|at[eé]\\s+|na\\s+pr[óo]xima\\s+)?' + nome + '(-feira)?\\b'); const x = t.match(r);
        if (x) { const dif = (w - dHoje.getDay() + 7) % 7 || 7; prazo = hoje + dif * DIA; ate = /^at[eé]\s/.test(x[0]); tira.push(x[0]); break; }
      }
      if (prazo === null) MESES.forEach((nome, k) => { const x = t.match(new RegExp('\\b(em\\s+|de\\s+|no\\s+m[êe]s\\s+de\\s+)?' + nome + '\\b')); if (x && mes === null) { mes = k; tira.push(x[0]); } });
    }
    // hora
    let hora = null;
    if ((m = t.match(/\b(?:[àa]s?\s+)?(\d{1,2})\s*(?:h|:)\s*(\d{2})?\b(?!\s*min)/)) && +m[1] < 24) { hora = String(+m[1]).padStart(2, '0') + ':' + (m[2] || '00'); tira.push(m[0]); }
    // duração
    let min = null;
    if ((m = t.match(/\b(\d{1,3})\s*(min|minutos?)\b/))) { min = +m[1]; tira.push(m[0]); }
    else if ((m = t.match(/\b(\d)\s*(horas?)\b/))) { min = +m[1] * 60; tira.push(m[0]); }
    // meta
    let meta = null;
    if ((m = t.match(/\b(\d)\s*(vezes|x)\s*(por|na)\s*semana\b/))) { meta = { janela: 'semana', vezes: +m[1] }; tira.push(m[0]); }
    else if ((m = t.match(/\btodo\s+dia\b|\btodos\s+os\s+dias\b|\bdiariamente\b/))) { meta = { janela: 'semana', vezes: 7 }; tira.push(m[0]); }
    else if ((m = t.match(/\btoda\s+semana\b|\btodas\s+as\s+semanas\b|\bsemanalmente\b/))) { meta = { janela: 'semana', vezes: 1 }; tira.push(m[0]); }
    // tipo, em ordem
    let tipo = 'avulsa', template = null;
    if (dias) prazo = null;
    if (prazo === null) ate = false;
    const plano = PLANO.find(([r]) => r.test(t));
    if (min !== null && min <= 240 && (COMIDA.test(t) || /\btimer\b/.test(t)) && !plano) tipo = 'timer';
    else if (dias) tipo = 'lembrete';
    else if (/lavar\s+(a\s+)?roupa|\bm[áa]quina\b|roupa\s+na\s+m[áa]quina/.test(t)) tipo = 'ciclo';
    else if (plano || mes !== null || (prazo !== null && prazo - hoje > 14 * DIA)) { tipo = 'planejamento'; template = plano ? plano[1] : 'entrega'; }
    else if (meta) tipo = 'meta';
    else if (min !== null && min > 60) { tipo = 'planejamento'; template = 'quebrado'; }
    // título limpo
    let titulo = bruto;
    tira.forEach((pedaco) => { const k = semAcento(titulo.toLowerCase()).indexOf(pedaco); if (k >= 0) titulo = titulo.slice(0, k) + ' ' + titulo.slice(k + pedaco.length); });
    if (tipo === 'timer') titulo = titulo.replace(/^\s*(timer|forno|fog[ãa]o|fogo|panela|airfryer)\b\s*(d[eao]s?\s+|com\s+)?/i, (x) => (titulo.length - x.length > 2 ? '' : x)).replace(/\btimer\b/i, '');
    titulo = titulo.replace(/\s+/g, ' ').replace(/\s+([,.!?])/g, '$1').replace(/^[\s,.\-–:]+|[\s,.\-–:]+$/g, '').replace(/\s+(pra|para|de|em|no|na|at[eé]|às|as|a|e)$/i, '').trim();
    if (!titulo) titulo = tipo === 'timer' ? 'Timer' : bruto;
    titulo = titulo.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
    if (tipo === 'planejamento' && mes !== null && !/\b(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)/i.test(titulo)) titulo += ' (' + (mes === 2 ? 'março' : MESES[mes]) + ')';
    return { tipo, titulo, area, deQuem, prazo, ate, hora, min, meta, mes, template, dias };
  }
  // Compatível com quem já chamava: só o que vira captura.
  function lerCaptura(texto, agora) { const r = lerTexto(texto, agora); return { titulo: r.titulo, area: r.area, prazo: r.prazo, ate: r.ate, deQuem: r.deQuem, hora: r.hora }; }
  // Radar: sem data, ou com prazo vencido há mais de 1 dia (CONCEITO §4.5: nada some, volta pro Radar sem cobrança).
  const noRadar = (c, agora) => !c.feita && (c.prazo === null || (agora !== undefined && c.prazo < inicioDoDia(agora) - DIA));

  function capturas(eventos, agora) {
    const desfeitas = new Set(eventos.filter((e) => e.t === 'captura.desfeita' || e.t === 'captura.solta' || e.t === 'captura.convertida').map((e) => e.cid));
    const feitas = new Set(feitosIds(eventos).map((e) => e.pid));
    const adiadas = {}; eventos.filter((e) => e.t === 'captura.adiada').forEach((e) => { adiadas[e.cid] = e.ate; });
    const edicoes = {}; eventos.filter((e) => e.t === 'captura.editada').forEach((e) => { edicoes[e.cid] = Object.assign(edicoes[e.cid] || {}, { editadaEm: e.em, titulo: e.titulo, area: e.area, prazo: e.prazo, hora: e.hora || null }, 'bloco' in e ? { bloco: e.bloco || null } : {}, 'ate' in e ? { ate: !!e.ate } : {}, e.extra ? { x: e.extra } : {}); delete adiadas[e.cid]; });
    // O que ela respondeu vale pros dias seguintes: "não precisou" fecha a tarefa; "não deu" devolve pro cesto no dia seguinte. Mudou de dia depois da resposta: vale o dia novo.
    const disse = {}; eventos.forEach((e) => { if (e.t === 'passo.deixado' && String(e.pid).startsWith('cap-')) disse[e.pid.slice(4)] = e; else if ((e.t === 'captura.editada' || e.t === 'captura.puxada') && disse[e.cid]) delete disse[e.cid]; });
    const resposta = (c) => { const d = disse[c.cid]; if (!d || c.feita) return c; if (d.motivo === 'naoPrecisa' || d.motivo === 'outra') return Object.assign(c, { feita: true, dispensada: true }); return (d.motivo === 'naoDeu' || d.motivo === 'comecou') && agora !== undefined && inicioDoDia(agora) > inicioDoDia(d.em) ? Object.assign(c, { prazo: null, hora: null, ate: false, bloco: null }) : c; };
    return eventos.filter((e) => e.t === 'captura.criada' && !desfeitas.has(e.cid))
      .map((e) => resposta(Object.assign({ cid: e.cid, titulo: e.titulo, area: e.area, prazo: e.prazo, ate: !!e.ate, em: e.em, deQuem: e.deQuem || null, hora: e.hora || null, fio: e.fio || null, bloco: e.bloco || null, x: e.extra || {} }, edicoes[e.cid] || {}, { feita: feitas.has('cap-' + e.cid), adiadaAte: adiadas[e.cid] || null })))
      .filter((c) => agora === undefined || !c.adiadaAte || c.adiadaAte <= agora);
  }

  function escolhidasFds(eventos, agora) {
    const s = inicioSemana(agora), e = eventos.filter((x) => x.t === 'fds.escolhidas' && inicioSemana(x.em) === s).pop();
    return e ? e.cids : null;
  }

  // Templates de planejamento: todo evento nasce com etapas de trás pra frente. "d" = dias em relação à data
  // (negativo antes, positivo depois, null = enquanto não tem data). Janela: noite (19h40), fds (11h30), qualquer.
  // Firme = aparece no dia mesmo fora da janela. Pulável = "Pular esta etapa" em 1 toque.
  // Kit que nasce com o template (I4): consulta e festa ganham kit de saída, como a viagem.
  const KIT_DO_TIPO = { viagem: 'viagem', saude: 'consulta', evento: 'festa' };
  const KITS_PADRAO = {
    viagem: { nome: 'Kit Viagem', area: 'familia', itens: ['Documentos', 'Carregadores', 'Remédios', 'Roupa'] },
    consulta: { nome: 'Kit Consulta', area: 'metas', itens: ['Documento', 'Carteirinha do convênio', 'Pedido médico', 'Exames anteriores'] },
    festa: { nome: 'Kit Festa', area: 'familia', itens: ['Presente', 'Cartão', 'Carregador', 'Casaco'] }
  };
  function kitDoEvento(c, h) { const k = KIT_DO_TIPO[h.tipo]; if (k && !c.kits[k] && KITS_PADRAO[k]) c.kits[k] = JSON.parse(JSON.stringify(KITS_PADRAO[k])); return k || null; }
  const TEMPLATES = {
    viagem: { nome: 'Viagem', etapas: (n) => [{ t: 'Fechar a data', d: null }, { t: 'Reservas e transporte', d: -30, janela: 'noite', pulavel: true },
      { t: 'Lista de mala vira o Kit Viagem', d: -7, janela: 'fds', kit: 'viagem' }, { t: 'Comprar o que falta da lista', d: -3, pulavel: true, kit: 'viagem' }, { t: 'Kit de saída da viagem', d: -1, janela: 'noite', firme: true, kit: 'viagem' }] },
    saude: { nome: 'Médico ou exame', etapas: (n) => [{ t: 'Marcar: ' + n, d: null }, { t: 'Confirmar horário e convênio', d: -2, pulavel: true },
      { t: 'Separar pedido e documentos', d: -1, janela: 'noite', firme: true, kit: 'consulta' }, { t: 'Ir: ' + n, d: 0, firme: true }, { t: 'Marcar retorno ou exame, se pediram', d: 1, pulavel: true }] },
    casa: { nome: 'Casa', etapas: (n) => [{ t: 'Escolher o fim de semana', d: null, janela: 'fds' }, { t: 'Listar o material', d: -7, janela: 'noite', pulavel: true },
      { t: 'Comprar o material', d: -4 }, { t: 'Liberar o espaço (15 min)', d: -1, janela: 'noite', pulavel: true }, { t: n + ': mão na massa', d: 0, janela: 'fds', firme: true }] },
    evento: { nome: 'Aniversário ou evento', etapas: (n) => [{ t: 'Ideia de presente', d: -21, pulavel: true }, { t: 'Comprar ou encomendar', d: -10 },
      { t: 'Embrulhar e escrever o cartão', d: -2, janela: 'noite', pulavel: true }, { t: 'Separar o que levar', d: -1, janela: 'noite', firme: true, pulavel: true, kit: 'festa' }, { t: 'Mandar mensagem ou ligar', d: 0, firme: true }] },
    quebrado: { nome: 'Quebrado em etapas', etapas: (n) => [{ t: 'Primeiro pedaço: só abrir', d: null, janela: 'qualquer' }, { t: 'Meio: ' + n, d: null, janela: 'noite' }, { t: 'Fechar: ' + n, d: null, janela: 'noite' }] },
    entrega: { nome: 'Entrega ou prazo', etapas: (n) => [{ t: 'Quebrar em 3 partes pequenas', d: -21 }, { t: 'Primeiro bloco: só abrir o material', d: -14 },
      { t: 'Rascunho do meio', d: -7, pulavel: true }, { t: 'Revisar e fechar', d: -2, firme: true }, { t: 'Enviar (não deixar pro dia)', d: -1, firme: true }] }
  };
  // Etapas de um evento: as que a pessoa editou, ou o template do tipo. "e" é o id estável da etapa.
  function etapasPadrao(h) {
    return (TEMPLATES[h.tipo] || TEMPLATES.evento).etapas(h.nome).map((x, i) => Object.assign({ e: String(i) }, x));
  }
  const etapasDe = (h) => h.etapas || etapasPadrao(h);
  function horizonte(eventos, agora) {
    const base = inicioDoDia(agora), feitos = new Set(feitosIds(eventos).map((e) => e.pid));
    // Etapas depois da data (d > 0) seguram o evento no horizonte até elas passarem.
    const pulados = new Set(eventos.filter((e) => e.t === 'etapa.pulada').map((e) => 'hz-' + e.evento + '-' + e.e));
    return CFG.horizonte.map((h) => {
      const modelo = etapasDe(h);
      const etapas = modelo.map((m) => {
        const id = 'hz-' + h.id + '-' + m.e;
        let quando = null;
        if (m.d === null) quando = h.data ? null : base; else if (h.data) quando = inicioDoDia(h.data + VIRADA) + m.d * DIA;
        const pulada = pulados.has(id), feito = feitos.has(id) || pulada || (m.d === null && !!h.data);
        return { id, e: m.e, d: m.d, kit: m.kit || null, titulo: m.t, quando, feito, pulada, janela: m.janela || 'qualquer', firme: !!m.firme, pulavel: !!m.pulavel, vencida: !feito && quando !== null && quando <= base };
      }).filter((e) => !(e.quando === null && !e.feito && h.data));
      // Uma etapa por vez: nada de pilha. Vale a firme mais perto do dia; senão, a mais antiga.
      const dias = h.data ? Math.round((inicioDoDia(h.data + VIRADA) - base) / DIA) : null;
      // Passada a data, o que era de antes some em silêncio; só as etapas de depois continuam.
      const vencidas = etapas.filter((e) => e.vencida && !(dias !== null && dias < 0 && (e.d || 0) <= 0)), firmes = vencidas.filter((e) => e.firme);
      const vez = firmes.length ? firmes[firmes.length - 1] : vencidas[0];
      etapas.forEach((e) => { e.agora = e === vez; });
      return Object.assign({}, h, { dias, etapas, atencao: etapas.some((e) => e.agora) });
    }).filter((h) => h.dias === null || h.dias >= -Math.max(0, ...etapasDe(h).map((m) => m.d || 0))).sort((a, b) => (a.dias === null ? -1 : b.dias === null ? 1 : a.dias - b.dias));
  }

  // Todos os passos do dia lógico, já com horário, filtros e eventos aplicados.
  // ---------- Tempo: os 4 jeitos de ter "quando" ----------
  // fixa (hora marcada) · relativa (antes/depois de uma âncora) · janela (noite, fds, qualquer) · nenhum (Radar)
  const hTxt = (ms) => fmtHora(ms);
  const semArtigo = (t) => (t || '').replace(/^(a|o|as|os) /i, '');
  const minuscula = (t) => t ? t[0].toLowerCase() + t.slice(1) : '';
  const NOME_JANELA = { noite: 'da noite', fds: 'do fim de semana', qualquer: 'livre do dia' };
  // Bloco de uma hora do dia (pelo "até" de cada bloco) e o bloco de uma tarefa (o dela, se tiver; senão pela hora).
  const BLOCOS_PADRAO = [{ id: 'manha', nome: 'Rotina da manhã', ate: '09:00' }, { id: 'trabalho', nome: 'Trabalho', ate: '18:00' }, { id: 'noite', nome: 'Rotina da noite', ate: '24:00' }];
  const blocos = () => (CFG.blocos && CFG.blocos.length ? CFG.blocos : BLOCOS_PADRAO);
  function blocoDaHora(ms) { const h = new Date(ms).getHours() * 60 + new Date(ms).getMinutes(), bs = blocos(); return bs.find((b) => h < hm(b.ate)) || bs[bs.length - 1]; }
  const blocoDeAgora = (agora) => (agora >= inicioDoDia(agora) + DIA ? blocos()[blocos().length - 1] : blocoDaHora(agora)); // passou da meia-noite e o dia ainda não virou: é o último bloco, não a manhã
  const blocoDoItem = (p) => blocos().find((b) => b.id === p.bloco) || blocoDaHora(p.ms);
  function fimDoBloco(b, base) { return base + hm(b.ate) * MIN; }
  const blocoNome = (ms) => ({ 'Manhã': 'Rotina da manhã', 'Tarde': 'Rotina da tarde', 'Noite': 'Rotina da noite' })[blocoDe(ms)];
  const passoDeVerdade = (x) => !!x && !/^começa pelo mais fácil$/i.test(String(x).trim()); // o texto que o app punha sozinho não conta como primeiro passo
  // Pilha (128): reuniões que começam na mesma hora dividem um pregador só. Na frente, a que a pessoa escolheu; sem escolha, a que acaba antes.
  // Escolher uma não descarta as outras: acabou (ou ela já foi), a que ainda tá rolando vem pra frente sozinha.
  const ordemPilha = (l, eventos) => { const ids = new Set(l.map((p) => p.id)), quis = (eventos || []).filter((e) => /^passo\.(frente|comecou|retomado)$/.test(e.t) && ids.has(e.pid)).map((e) => e.pid), v = (p) => quis.lastIndexOf(p.id); return l.slice().sort((a, b) => v(b) - v(a) || a.reuniao.ate - b.reuniao.ate); }; // quem tem a vez: a última escolhida, depois a que acaba antes
  function naFrente(l, eventos) { const o = ordemPilha(l, eventos); return o.find((p) => p.estado === 'pendente') || o.find((p) => p.estado === 'feito') || o.find((p) => p.estado !== 'deixado') || o[0]; }
  function empilha(lista, eventos) {
    const g = new Map(); lista.forEach((p) => { if (p.reuniao) g.set(p.ms, (g.get(p.ms) || []).concat(p)); });
    g.forEach((l) => { if (l.length < 2) return; const o = ordemPilha(l, eventos), f = naFrente(l, eventos), ult = (id, re) => eventos.reduce((m, e) => (e.pid === id && re.test(e.t) ? e.em : m), 0); f.pilha = l.slice().sort((a, b) => a.reuniao.ate - b.reuniao.ate).map((p) => p.id); l.forEach((p) => { if (p !== f) p.atras = f.id; });
      // Desde quando ela tá na frente: da escolha, ou de quando a de antes acabou. Ganha do que chegou antes disso; o que chegar depois segue passando na frente.
      if (f.estado === 'pendente') f.desde = Math.max(f.ms, f.desde || 0, ult(f.id, /^passo\.(frente|comecou)$/), ...o.slice(0, o.indexOf(f)).map((p) => (p.estado === 'passou' ? p.reuniao.ate : ult(p.id, /^passo\.(feito|deixado)$/)))); });
  }
  // Reuniões da agenda do celular (126). Só passam por aqui: não entram nos eventos nem na config, então não vão pra cópia. Quem manda nelas é o celular.
  const fimDaReu = (r, evs) => r.ate + evs.reduce((s, e) => s + (e.t === 'passo.estendido' && e.pid === r.id ? e.min || 10 : 0), 0) * MIN; // com os "mais 10" que ele pediu
  let REUN = []; const reunioes = (l) => { if (l) REUN = l; return REUN; };
  function passosDoDia(eventos, agora, opts) {
    opts = opts || {};
    const base = inicioDoDia(agora), d = diaSemana(agora), k = chaveDia(agora), ex = excecoes(eventos, agora);
    const modelo = ex.modelo || CFG.modeloDoDia[d], livre = modelo === 'livre';
    const ancs = ancorasDoDia(agora, false, eventos), porId = Object.fromEntries(ancs.map((a) => [a.id, a]));
    const nivel = energia(eventos, agora), manha = modoManha(eventos, agora);
    // "Fazer outro dia": sai do dia de origem e entra no de destino (a última mudança de cada passo vale).
    const mudou = {}; (eventos || []).filter((e) => e.t === 'passo.mudado').forEach((e) => { mudou[e.pid + '|' + e.de] = e.para; });
    const levado = (pid) => mudou[pid + '|' + k] !== undefined && mudou[pid + '|' + k] !== k;
    const trazido = new Set(Object.entries(mudou).filter(([chave, para]) => para === k && chave.split('|')[1] !== k).map(([chave]) => chave.split('|')[0]));
    const repete = (p) => ex.entra.has(p.id) ? true : ex.sai.has(p.id) || folgaTira(p, ex) ? false : p.dias ? p.dias.includes(d) : p.data ? inicioDoDia(p.data + VIRADA) === base : (p.modelos || []).includes(modelo); // mal formado não derruba o dia // dias do modelo, dias escolhidos ou uma vez só
    let lista = CFG.passos.filter((p) => p.ativo !== false && (repete(p) || trazido.has(p.id)) && !levado(p.id) && !recolhida(p, base)).map((p) => {
      let ms = null;
      const so = ex.passo[p.id];
      // preparo (antes da âncora) conta a partir da hora de SAIR; o que vem depois conta da hora da âncora
      if (so && so.hora) ms = base + hm(so.hora) * MIN;
      else if (p.rel) { const a = porId[p.rel.a], raizId = String(p.rel.a).replace(/-volta$/, ''), existe = CFG.ancoras.some((x) => x.id === raizId && (raizId === p.rel.a || x.volta));
        if (a) ms = (p.rel.min < 0 ? a.ms - (a.desloc || 0) * MIN : a.ms) + p.rel.min * MIN; else if (trazido.has(p.id) || ex.entra.has(p.id) || (!existe && p.hora)) ms = base + hm(p.hora || '12:00') * MIN; } // âncora apagada: fica na hora fixa que tinha
      else ms = base + hm(p.hora) * MIN;
      if (ms === null) return null;
      // Por que agora, em uma frase: marcado, relativo à âncora (com caminho) ou trazido de outro dia.
      let quando, porqueAgora;
      if (so && so.hora) { quando = { jeito: 'fixa', hora: so.hora }; porqueAgora = 'Só hoje: marcado pras ' + hTxt(ms) + '.'; }
      else if (p.rel && porId[p.rel.a]) {
        const a = porId[p.rel.a], nomeA = a.perna === 'volta' ? minuscula(a.nome) : 'sair pra ' + semArtigo(a.curto || a.nome);
        quando = { jeito: 'relativa', ancora: p.rel.a, min: p.rel.min };
        porqueAgora = p.rel.min < 0 ? Math.abs(p.rel.min) + ' min antes de ' + nomeA + '.' : p.rel.min + ' min depois de ' + minuscula(a.nome) + '.';
      } else { quando = { jeito: 'fixa', hora: p.hora }; porqueAgora = 'Marcado pras ' + hTxt(ms) + ' na tua rotina.'; }
      if (trazido.has(p.id)) porqueAgora = 'Tu trouxe de outro dia. ' + porqueAgora;
      return Object.assign({}, p, so ? { dur: so.dur || p.dur, passo: so.passo || p.passo, porque: so.porque || p.porque, soHoje: true } : {}, passoDeVerdade(so && so.passo || p.passo) ? {} : { passo: '' }, trazido.has(p.id) ? { trazido: true } : {},
        { ms, origem: 'rotina', face: 'rotina', selo: blocoNome(ms), quando, porqueAgora });
    }).filter(Boolean);

    if (opts.soBase) return lista;
    // Porteiro de capacidade (CONCEITO §4.4): antes de pôr etapa, bloco ou sugestão no dia.
    // Nunca no descanso; em correria ou com a carga do molde ≥ 100%, só entra o que é firme.
    const cap = (CFG.capacidade || {})[modelo] || 240;
    const cargaBase = lista.reduce((t, p) => t + (p.dur || 0), 0) + CFG.compromissos.filter((x) => x.dias.includes(d)).reduce((t, x) => t + (x.dur || 60), 0);
    const apertado = modelo === 'correria' ? 'correria' : cargaBase >= cap ? 'cheio' : null;
    const fora = [];
    const porteiro = (ms, firme) => emDescanso(ms) ? 'descanso' : !firme && apertado ? apertado : null;
    // projetos: blocos de 25 min nos dias marcados, fora do descanso protegido
    CFG.projetos.filter((pj) => !pj.pausado).forEach((pj) => pj.blocos.filter((b) => b.dia === d).forEach((b) => {
      const ms = base + hm(b.hora) * MIN;
      const barrado = porteiro(ms, false);
      if (barrado) { if (barrado !== 'descanso') fora.push({ id: 'pj-' + pj.id + '-' + d, titulo: pj.nome + ': 25 min', motivo: barrado, para: null }); return; }
      lista.push({ id: 'pj-' + pj.id + '-' + d, projeto: pj.id, titulo: pj.nome + ': 25 min', area: 'projetos', ms, dur: 25, origem: 'projeto',
        face: 'bloco', selo: pj.nome, quando: { jeito: 'fixa', hora: b.hora }, porqueAgora: 'Bloco de ' + NOME_DIA[d].toLowerCase() + ' às ' + hTxt(ms) + ', do teu planejamento.',
        porque: pj.proximo ? 'Próximo passo já anotado: ' + pj.proximo + '.' : 'Anota onde parou pra não ter que lembrar depois.', passo: pj.proximo ? pj.proximo.toLowerCase() : 'abre o material e anota onde parou' });
    }));

    const hoje = doDia(eventos, agora);
    const aceitas = {}; hoje.filter((e) => e.t === 'sugestao.aceita').forEach((e) => { aceitas[e.id_sug] = e; });
    Object.values(aceitas).filter((e) => e.projeto).forEach((e) => { const pj = CFG.projetos.find((x) => x.id === e.projeto); if (!pj) return;
      lista.push({ id: e.id_sug, projeto: pj.id, titulo: pj.nome + ': 25 min', area: 'projetos', ms: e.em, dur: 25, origem: 'regra', face: 'bloco', selo: pj.nome, quando: { jeito: 'fixa', hora: hTxt(e.em).replace('h', ':') },
        porqueAgora: 'Tu aceitou a sugestão às ' + hTxt(e.em) + '.', porque: pj.proximo ? 'Próximo passo já anotado: ' + pj.proximo + '.' : 'Anota onde parou pra não ter que lembrar depois.', passo: pj.proximo ? pj.proximo.toLowerCase() : 'abre o material e anota onde parou' }); });
    hoje.filter((e) => e.t === 'passo.criado').forEach((e) => {
      const el = eloDe(e.passo.id), deOntem = /^Ficou de ontem/.test(e.passo.porque || '');
      const porqueAgora = deOntem ? 'Ficou de ontem: volta às 18h30.' : el && el.atual === 1 ? 'A máquina acabou às ' + hTxt(e.em) + '.' : el && el.atual === 2 ? 'A roupa foi estendida ontem: hoje recolhe.' : 'O app criou às ' + hTxt(e.em) + '.';
      lista.push(Object.assign({}, e.passo, { ms: e.em, avulso: true, origem: 'regra', face: 'rotina', selo: el ? 'Ciclo da roupa' : 'Do app', quando: { jeito: 'fixa', hora: hTxt(e.em).replace('h', ':') }, porqueAgora }));
    });

    // horizonte: etapas vencidas viram passos do dia
    // A etapa da vez entra na janela dela: fds só no dia livre (salvo firme), noite às 19h40; nunca no descanso.
    horizonte(eventos, agora).forEach((h) => h.etapas.filter((e) => e.agora).forEach((e) => {
      const ms = base + hm(e.janela === 'noite' ? '19:40' : livre ? '11:30' : '19:40') * MIN;
      if (h.hora && e.d === 0) return; // com hora, o dia do evento vira âncora (ida e volta), não etapa
      const aceita = aceitas[e.id];
      if (aceita) { lista.push({ id: e.id, titulo: e.titulo, area: h.area, kit: e.kit && CFG.kits[e.kit] ? e.kit : undefined, ms: aceita.em, dur: 15, avulso: true, origem: 'regra', pulavel: e.pulavel,
        face: 'etapa', selo: h.nome, quando: { jeito: 'fixa', hora: hTxt(aceita.em).replace('h', ':') }, porqueAgora: 'Tu aceitou a sugestão às ' + hTxt(aceita.em) + '.', porque: h.nome + ': feito agora, não vira correria.', passo: 'abre a conversa ou a lista' }); return; }
      if ((e.janela === 'fds' && !livre && !e.firme) || emDescanso(ms)) return;
      const barrado = porteiro(ms, e.firme);
      if (barrado) { fora.push({ id: e.id, titulo: e.titulo, evento: h.nome, motivo: barrado, para: opts.semDestino ? null : proximoDiaQueCabe(eventos, agora, e.janela) }); return; }
      const janela = e.firme && e.janela === 'fds' && !livre ? 'qualquer' : e.janela || 'qualquer';
      const quandoEv = h.dias === null ? 'ainda sem data' : h.dias === 0 ? 'é hoje' : h.dias === 1 ? 'é amanhã' : 'é em ' + h.dias + ' dias';
      lista.push({ id: e.id, titulo: e.titulo, area: h.area, kit: e.kit && CFG.kits[e.kit] ? e.kit : undefined, ms, dur: 15, avulso: true, origem: 'horizonte', pulavel: e.pulavel,
        face: 'etapa', selo: h.nome, quando: { jeito: 'janela', janela }, porqueAgora: 'Janela ' + NOME_JANELA[janela] + ': ' + h.nome + ' ' + quandoEv + '.',
        porque: h.dias === null ? h.nome + ' sem data: decidir agora tira isso da cabeça.' : h.nome + ' ' + quandoEv + '. Feito agora, não vira correria.', passo: 'abre a conversa ou a lista' }); }));

    // Ida e volta é tarefa como as outras (Feito, Outra hora, Hoje não, conta no fio). O que muda é só como nasce: em par, com vínculo.
    // A volta só vira tarefa sua nos dias em que você busca; nos outros, o quadro só lembra quem busca.
    ancs.filter((a) => !a.evento).forEach((a) => {
      const raiz = CFG.ancoras.find((x) => x.id === (a.pai || a.id)) || {}, volta = a.perna === 'volta', so = ex.passo[a.id];
      const ms = so && so.hora ? base + hm(so.hora) * MIN : a.ms, bId = volta ? raiz.volta && raiz.volta.bloco : raiz.bloco;
      lista.push({ id: a.id, titulo: a.nome, area: a.area || 'familia', ms, dur: a.dur || 20, origem: 'ancora', face: 'rotina', ...(a.lembrete ? { lembrete: a.lembrete } : {}), idaVolta: { raiz: raiz.id || a.pai || a.id, perna: a.perna || 'ida', desloc: a.desloc || 0, par: raiz.volta ? (volta ? raiz.id : raiz.id + '-volta') : null },
        kits: volta ? undefined : raiz.kits, kit: volta ? undefined : raiz.kit, emoji: raiz.emoji, essencial: true, ...(raiz.firme && !volta ? { firme: true } : {}), ...(so && so.bloco ? {} : bId ? { bloco: bId } : {}),
        porque: volta ? '' : raiz.porque || '', passo: volta ? '' : raiz.passo || '', quando: { jeito: 'fixa', hora: hTxt(ms).replace('h', ':') },
        porqueAgora: so && so.hora ? 'Só hoje: marcado pras ' + hTxt(ms) + '.' : a.desloc ? 'Marcado pras ' + hTxt(a.ms) + '; com ' + a.desloc + ' min de caminho, sai às ' + hTxt(a.ms - a.desloc * MIN) + '.' : 'Marcado pras ' + hTxt(a.ms) + '.' });
    });
    // Kits ligados à tarefa: cada tarefa pode lembrar um ou mais kits (alguns só em certos dias).
    lista.forEach((p) => { if (p.avulso || p.origem === 'saida') return; const ks = kitsDe(p, modelo); if (ks.length) { p.kits = ks; p.kit = ks[0]; } else { delete p.kits; delete p.kit; } });
    // Tarefa de hora fixa com kit: na hora de sair vira o cartão "Hora de sair", com o check dos kits dentro (o kit nunca é tarefa sozinho).
    ancs.filter((a) => a.perna !== 'volta' && kitsDe(a, modelo).length).forEach((a) => {
      const sai = a.ms - (a.desloc || 0) * MIN, ks = kitsDe(a, modelo), ev = !!a.evento, antes = 15;
      lista.push({ id: a.id + '-kit', titulo: 'Hora de sair', area: a.area, kit: ks[0], kits: ks, rel: { a: a.id, min: -antes }, ms: sai - antes * MIN, bloco: a.bloco, dur: 3, essencial: true, avulso: ev, origem: ev ? 'horizonte' : 'saida',
        face: 'etapa', selo: a.nome, quando: { jeito: 'relativa', ancora: a.id, min: -antes }, porqueAgora: antes + ' min antes de sair pra ' + a.curto + '.', porque: 'Conferido agora, nada de voltar correndo.', passo: 'abre o kit' });
    });

    REUN.filter((r) => inicioDoDia(r.em) === base && !areaPausada(r.area, agora)).forEach((r) => lista.push({ id: r.id, titulo: r.n, area: r.area, ms: r.em, dur: Math.max(5, Math.round((r.ate - r.em) / MIN)), avulso: true, reuniao: r, firme: true, origem: 'reuniao', face: 'avulsa', selo: 'da agenda',
      quando: { jeito: 'fixa', hora: hTxt(r.em).replace('h', ':') }, porqueAgora: 'Veio da agenda do celular: ' + hTxt(r.em) + '.', porque: '', passo: '' }));
    // capturas: com dia aparecem no dia (e no seguinte, se ficou); com prazo ("até…") aparecem 2 dias antes; sem prazo viram missão no dia livre; puxadas no tempo livre entram agora
    const esc = escolhidasFds(eventos, agora);
    let nFds = 0;
    const deixouHoje = new Set(hoje.filter((e) => e.t === 'passo.deixado').map((e) => e.pid)); // respondida hoje também fica: "não precisou" é resposta, não sumiço
    const feitasHoje = new Set(hoje.filter((e) => e.t === 'passo.feito').map((e) => e.pid)); // feita hoje continua no dia (fio e Agenda), riscada
    capturas(eventos, agora).filter((c) => !c.feita || feitasHoje.has('cap-' + c.cid) || (c.dispensada && deixouHoje.has('cap-' + c.cid))).forEach((c) => {
      const pux0 = hoje.filter((e) => e.t === 'captura.puxada' && e.cid === c.cid).pop(), puxada = pux0 && !(c.hora && c.editadaEm > pux0.em) ? pux0 : null; // mudou a hora depois de puxar: vale a hora nova
      const comPrazo = c.prazo !== null && c.prazo - base <= (c.ate ? 2 * DIA : 0) && c.prazo >= base - DIA; // vencida há mais de 1 dia volta pro Radar
      const missao = noRadar(c, agora) && livre && !!esc && esc.includes(c.cid); // Radar nunca entra sozinho: só o que você escolheu pro fim de semana
      const feitaAqui = feitasHoje.has('cap-' + c.cid) ? hoje.filter((e) => e.t === 'passo.feito' && e.pid === 'cap-' + c.cid).pop() : null; // feita neste dia: fica no histórico dele
      if (!comPrazo && !missao && !puxada && !feitaAqui) return;
      if (missao && !puxada) nFds++;
      const noFio = c.fio && c.prazo === base ? ancs.find((a) => a.id === c.fio) : null;
      const bC = c.bloco && !c.hora ? blocos().find((b) => b.id === c.bloco) : null, iC = bC ? blocos().indexOf(bC) : -1;
      const iniBloco = bC ? base + hm(iC > 0 ? blocos()[iC - 1].ate : (CFG.inicioDia || '06:00')) * MIN : null; // tarefa extra sem hora: entra no começo do bloco escolhido (ou agora, se o bloco já começou)
      const ms = !comPrazo && !missao && !puxada && feitaAqui ? feitaAqui.em : noFio ? noFio.ms - (noFio.desloc || 0) * MIN - 10 * MIN : puxada ? puxada.em : c.hora && c.prazo === base ? base + hm(c.hora) * MIN : bC && c.prazo === base ? Math.max(iniBloco, Math.min(c.em, iniBloco + (hm(bC.ate) - hm(iC > 0 ? blocos()[iC - 1].ate : '06:00')) * MIN - 15 * MIN)) : base + (livre ? hm('11:00') + nFds * 5 : hm('19:30')) * MIN; // "Hoje às…"
      const quando = c.prazo === null ? '' : c.hora && c.prazo === base ? 'Hoje às ' + c.hora.replace(':', 'h') : (!c.ate ? (c.prazo < base ? 'Ficou de ontem' : 'É hoje') : c.prazo - base <= 0 ? 'Prazo: hoje' : 'Prazo: ' + new Date(c.prazo).getDate() + '/' + (new Date(c.prazo).getMonth() + 1));
      const comHora = c.hora && c.prazo === base, vence = c.prazo === null ? '' : !c.ate ? (c.prazo < base ? 'Ficou de ontem: amanhã volta pro cesto, sem cobrança' : 'É hoje') : c.prazo < base ? 'Venceu ontem: amanhã volta pro cesto, sem cobrança' : c.prazo === base ? 'Vence hoje' : 'Vence dia ' + new Date(c.prazo).getDate() + '/' + (new Date(c.prazo).getMonth() + 1);
      const porqueAgora = noFio ? 'Conta do fio: antes de ' + (noFio.desloc ? 'sair pra ' + semArtigo(noFio.curto || noFio.nome) : minuscula(noFio.nome)) + '.' : puxada ? 'Tu puxou do cesto às ' + hTxt(puxada.em) + '.' : comHora ? 'Marcado pras ' + hTxt(ms) + '.' : missao ? 'Tu escolheu pro fim de semana.' : (c.prazo <= base ? vence + '.' : vence + ': aparece 2 dias antes.');
      const cx = c.x || {}, cks = (cx.kits || []).map((k) => (typeof k === 'string' ? k : k.id)).filter((k) => CFG.kits[k]); // o que a ficha única guardou (tempo, por quê, kit…)
      lista.push({ id: 'cap-' + c.cid, criadaEm: c.em, titulo: c.titulo, area: c.area, ms, dur: cx.dur || 15, avulso: true, ...(cks.length ? { kits: cks, kit: cks[0] } : {}), ...(cx.par ? { par: cx.par } : {}), ...(cx.essencial ? { essencial: true } : {}), ...(cx.firme ? { firme: true } : {}), ...(cx.timerMin ? { timerMin: cx.timerMin } : {}), captura: true, bloco: c.bloco || undefined, origem: puxada ? 'regra' : 'captura', prazoTexto: quando,
        face: 'avulsa', selo: c.deQuem ? c.deQuem + ' pediu' : 'anotado', quando: puxada || comHora ? { jeito: 'fixa', hora: comHora ? c.hora : hTxt(ms).replace('h', ':') } : { jeito: 'janela', janela: missao ? 'fds' : 'qualquer' }, porqueAgora,
        porque: cx.porque || '', passo: cx.passo || '' }); // sem frase pronta: porquê e primeiro passo só se forem da pessoa
    });

    lista = lista.filter((p) => !areaPausada(p.area, base)); // área pausada (férias): fica fora do dia, sem contar como deixada
    const parados = ciclosParados(eventos);
    lista = lista.filter((p) => { const el = eloDe(p.id); return !(el && el.raiz && parados.has(el.raiz)); });
    if (nivel === 'baixa') {
      // (reunião fica: não é a pessoa que escolhe)
      // Fio curto: a pessoa escolheu o que segura hoje (fica). Compromisso, o que já foi feito e o que ela anotou depois de escolher continuam. Sem escolha (jeito antigo): só o essencial.
      const evE = hoje.filter((e) => e.t === 'energia.definida').pop(), fica = evE && Array.isArray(evE.fica) ? new Set(evE.fica) : null, jaFeito = new Set(hoje.filter((e) => e.t === 'passo.feito').map((e) => e.pid));
      const segue = (p) => p.origem === 'regra' || p.origem === 'reuniao' || (fica ? fica.has(p.id) || p.origem === 'ancora' || p.origem === 'saida' || jaFeito.has(p.id) || (p.criadaEm || 0) > evE.em || p.ms + ((p.dur || 15) + 30) * MIN <= evE.em : p.essencial);
      lista.filter((p) => !segue(p)).forEach((p) => fora.push({ id: p.id, titulo: p.titulo, motivo: 'hibernado', para: null }));
      lista = lista.filter(segue).map((p) => Object.assign({}, p, fica ? {} : { micro: true }, { porqueAgora: 'Fio curto: hoje só o que tu escolheu segurar.' }));
    }
    if (manha) lista = lista.filter((p) => p.ms < meioDia(base));

    const feitos = new Set(hoje.filter((e) => e.t === 'passo.feito' || e.t === 'periodo.comecou' || e.t === 'periodo.fechado' || (e.t === 'passo.deixado' && e.motivo === 'outra')).map((e) => e.pid)); // Período: o Cheguei (ou o Fechei, no que começa sozinho) tira o cartão de "pendente"; não é Feito
    const saiu = {}; hoje.filter((e) => e.t === 'periodo.saiu').forEach((e) => { saiu[e.pid] = e.em; }); // saiu de casa e ainda não chegou: o período só começa no Cheguei
    const deixados = new Set(hoje.filter((e) => e.t === 'passo.deixado').map((e) => e.pid));
    const motivo = {}, pra = {}, por = {}; hoje.filter((e) => e.t === 'passo.deixado').forEach((e) => { motivo[e.pid] = e.motivo || null; pra[e.pid] = e.motivo === 'mudou' ? e.pra || null : undefined; }); hoje.filter((e) => e.t === 'passo.feito' || e.motivo === 'outra').forEach((e) => { por[e.pid] = e.por || null; }); // Hoje não: alguém fez / não precisa / não deu
    const adiados = {}, parou = {};
    hoje.filter((e) => e.t === 'passo.adiado' || e.t === 'passo.puxado').forEach((e) => { (adiados[e.pid] = adiados[e.pid] || []).push(e); }); // puxado: você trocou a ordem (começou agora, ou ficou pra depois)
    hoje.filter((e) => e.t === 'passo.pausado').forEach((e) => { parou[e.pid] = e; }); const abriu = {}; hoje.filter((e) => e.t === 'passo.comecou').forEach((e) => { abriu[e.pid] = e.em; }); const volta = {}; hoje.filter((e) => e.t === 'passo.pausado' || e.t === 'passo.retomado').forEach((e) => { volta[e.pid] = e.t === 'passo.pausado' ? e.em : 0; }); // Já volto: ela segura a frente contra o que chegou antes da pausa
    const saidas = ancs.map((a) => a.ms - (a.desloc || 0) * MIN).sort((x, y) => x - y);
    // Período que começa no toque e ninguém tocou: segue esperando a resposta até a hora do fim dele (esquecer de tocar não é estar livre).
    const fimDoToque = (p, ms) => { const a = (CFG.ancoras || []).find((x) => x.id === p.id && x.formato === 'periodo' && x.inicio !== 'sozinho');
      if (a) { const f = base + hm(a.fim || '18:00') * MIN; return f <= ms ? f + DIA : f; }
      const l = (CFG.lembretes || []).find((x) => 'lem-' + x.id === p.id && x.vou && x.vouModo === 'periodo' && x.hora); return l ? ms + (l.dur || 60) * MIN : null; };
    const pronta = lista.map((p) => {
      const ad = (adiados[p.id] || []).filter((e) => !(p.origem === 'ancora' && e.t === 'passo.puxado')), ult = ad[ad.length - 1], ms = ult ? (ult.t === 'passo.puxado' ? ult.ate || ult.em : ult.ate) : p.ms; // início e fim têm hora marcada: começar não muda a hora deles
      let fim = p.reuniao ? p.reuniao.ate : p.avulso || parou[p.id] ? base + DIA : ms + (p.dur + 30) * MIN; // janela: passou dela, some em silêncio (pausado fica até o fim do dia)
      if (abriu[p.id] && p.reuniao) fim = fimDaReu(p.reuniao, hoje) + 30 * MIN; // tô nela (134): meia hora de espera pelo Saí, depois do fim marcado
      if (abriu[p.id] && !p.reuniao) fim = Math.max(fim, abriu[p.id] + ((p.dur || 15) + 120) * MIN); // ativa (130): contando, ela não some no meio. Duas horas depois do previsto, foi esquecida
      const no = saidas.find((x) => x >= ms && x - ms <= 3 * HORA); if (no && no > fim && !p.reuniao) fim = no; // conta do fio vive até o nó (a hora de sair)
      const fimT = fimDoToque(p, ms), esperando = fimT !== null && agora > ms + 30 * MIN && agora < fimT; if (fimT !== null) fim = fimT;
      const soB = ex.passo[p.id] && ex.passo[p.id].bloco, bq = blocoDoItem(Object.assign({}, p, { ms }, soB ? { bloco: soB } : {})); // mover pra outro bloco só hoje
      const dono = String(p.id).endsWith('-kit') && p.rel ? p.rel.a : null; // a Hora de sair é parte da tarefa de ida
      const estado = feitos.has(p.id) || (dono && (feitos.has(dono) || saiu[dono])) ? 'feito' : deixados.has(p.id) || (dono && deixados.has(dono)) ? 'deixado' : agora >= fim ? 'passou' : 'pendente';
      const porqueAgora = ult && ult.t === 'passo.puxado' ? (ult.ate ? 'Tu trocou a ordem: ficou pra ' + hTxt(ms) + '.' : 'Tu escolheu fazer agora.') : ad.length ? 'Tu adiou pra ' + hTxt(ms) + '.' : p.porqueAgora;
      return Object.assign({}, p, { ms, fim, estado, ...(estado === 'pendente' && volta[p.id] > ms ? { desde: volta[p.id] } : {}), ...(esperando && estado === 'pendente' ? { esperando: true } : {}), ...(estado === 'pendente' && saiu[p.id] ? { saiu: saiu[p.id] } : {}), ...(estado === 'feito' && por[p.id] ? { por: por[p.id] } : {}), ...(estado === 'deixado' && motivo[p.id] ? { motivo: motivo[p.id], ...(pra[p.id] !== undefined ? { pra: pra[p.id] } : {}) } : {}), adiamentos: ad.filter((e) => e.t === 'passo.adiado').length, parou: parou[p.id] ? parou[p.id].nota : null, camada: 'atividade', porqueAgora, bloco: bq.id, blocoNome: bq.nome }, p.face === 'rotina' || (!p.face && !p.captura && !p.origem) ? { selo: bq.nome } : {});
    }); empilha(pronta, eventos, agora); return pronta.sort((a, b) => a.ms - b.ms || (a.atras ? 1 : 0) - (b.atras ? 1 : 0)).concat(opts.comFora ? [{ fora }] : []);
  }
  // O que ficou de fora do dia (porteiro ou energia baixa), com o dia pra onde foi: a tela avisa uma vez.
  function foraDoDia(eventos, agora) { const r = passosDoDia(eventos, agora, { comFora: true }); return r[r.length - 1].fora; }
  // Próximo dia em que a etapa cabe: não é correria, carga < capacidade, janela fds só em dia livre, fora do descanso.
  function proximoDiaQueCabe(eventos, agora, janela) {
    const base = inicioDoDia(agora);
    for (let i = 1; i <= 7; i++) {
      const dia = base + i * DIA + 12 * HORA, modelo = modeloDe(eventos, dia);
      if (modelo === 'correria' || (janela === 'fds' && modelo !== 'livre')) continue;
      const ms = inicioDoDia(dia) + hm(janela === 'noite' ? '19:40' : modelo === 'livre' ? '11:30' : '19:40') * MIN;
      if (emDescanso(ms)) continue;
      const carga = passosDoDia(eventos, dia, { soBase: true }).reduce((t, p) => t + (p.dur || 0), 0) + CFG.compromissos.filter((x) => x.dias.includes(diaSemana(dia))).reduce((t, x) => t + (x.dur || 60), 0);
      if (carga >= ((CFG.capacidade || {})[modelo] || 240)) continue;
      return inicioDoDia(dia);
    }
    return null;
  }

  // O que é diferente hoje, em frases curtas pro quadro ("Hoje não tem escola", "quem busca é outra pessoa").
  function notasDoDia(eventos, agora) {
    const d = diaSemana(agora), ex = excecoes(eventos, agora), out = [];
    if (ex.modelo && ex.modelo !== CFG.modeloDoDia[d]) out.push('Hoje é dia de ' + NOME_MODELO[ex.modelo].toLowerCase() + ', só hoje.');
    CFG.ancoras.filter((x) => ancoraNoDia(x, agora) && !ex.sai.has(x.id) && !folgaTira(x, ex) && !recolhida(x, inicioDoDia(agora))).forEach((x) => {
      if (ex.cancel.has(x.id)) { out.push('Hoje não tem: ' + x.nome[0].toLowerCase() + x.nome.slice(1) + '.'); return; }
      if (ex.hora[x.id]) out.push(x.nome + ': hoje às ' + ex.hora[x.id].replace(/^0/, '').replace(':', 'h') + '.');
      if (!x.volta) return;
      const vid = x.id + '-volta', q = ex.quem[vid], quem = q === 'eu' ? null : q || (!x.volta.dias.includes(d) && !ex.entra.has(vid) ? x.volta.outro : null); if (recolhida(x.volta, inicioDoDia(agora)) || ex.sai.has(vid)) return;
      if (q === 'eu' && !x.volta.dias.includes(d)) { out.push(x.volta.nome + ': hoje é com você.'); return; }
      if (ex.cancel.has(vid)) out.push(x.volta.nome + ': hoje não precisa.');
      else if (quem) out.push(x.volta.nome + ': hoje é com ' + quem + '.');
      else if (ex.hora[vid]) out.push(x.volta.nome + ': hoje às ' + ex.hora[vid].replace(/^0/, '').replace(':', 'h') + '.');
    });
    return out;
  }

  function proximaAncora(agora, eventos) {
    const ancs = ancorasDoDia(agora, true, eventos), futuras = ancs.filter((a) => a.ms > agora);
    if (!futuras.length) return null;
    const ancsSaida = ancs.map((x) => Object.assign(x, { saida: x.ms - (x.desloc || 0) * MIN }));
    const k = chaveDia(agora), ido = new Set((eventos || []).filter((e) => (e.t === 'passo.feito' || e.t === 'passo.deixado' || e.t === 'periodo.comecou' || e.t === 'periodo.saiu') && diaDe(e) === k).map((e) => e.pid)); // já saiu (ou hoje não vai): não é mais a próxima saída
    const futuras2 = ancsSaida.filter((x) => x.saida > agora && !ido.has(x.id)).sort((p, q) => p.saida - q.saida);
    if (!futuras2.length) return null;
    const a = futuras2[0], anteriores = ancs.filter((x) => x.ms + x.dur * MIN <= agora);
    const ult = anteriores[anteriores.length - 1];
    const desde = Math.max(ult ? ult.ms + ult.dur * MIN : inicioDoDia(agora) + 6 * HORA, a.ms - 3 * HORA);
    const faltam = Math.ceil((a.saida - agora) / MIN);
    return Object.assign({}, a, { faltam, pct: Math.max(0, Math.min(1, (a.saida - agora) / (a.saida - desde))), transicao: faltam <= 5 && CFG.avisos.transicao !== false });
  }

  // Fio da meada (Hoje): a próxima âncora é o nó; as contas são as atividades do dia entre a âncora anterior e a saída.
  // estado da conta: ok (feito), pulou (hoje não), agora (a primeira pendente), vem.
  // Fio do bloco (fio da meada): as tarefas do bloco de agora, em ordem. Se houver âncora com hora no bloco, ela é o nó.
  // Painel de aeroporto: o "agora" é a tarefa cuja hora chegou por último; as que começaram antes e ficaram sem resposta
  // sobem pra "Passou" (Fiz / Não deu). Sem vermelho; sem resposta, somem no fim do dia como antes.
  // Tarefas iniciadas (Começar) e ainda abertas: pode ter mais de uma. Cronômetro conta pra cima e desconta as pausas (Já volto).
  function ativas(eventos, agora, ps) {
    const hoje = doDia(eventos, agora), lista = ps || passosDoDia(eventos, agora), out = [];
    const ids = [...new Set(hoje.filter((e) => e.t === 'passo.comecou').map((e) => e.pid))];
    ids.forEach((pid) => {
      const p = lista.find((x) => x.id === pid); if (!p || p.estado !== 'pendente') return;
      const evs = hoje.filter((e) => e.pid === pid && (e.t === 'passo.comecou' || e.t === 'passo.pausado' || e.t === 'passo.retomado')).sort((a, b) => a.em - b.em);
      let ini = null, corre = null, acum = 0, pausada = false;
      evs.forEach((e) => { if (e.t === 'passo.comecou') { if (ini === null || e.ajuste) ini = e.em; if (corre === null && !pausada) corre = e.em; if (e.ajuste) { corre = pausada ? null : e.em; acum = 0; } }
        else if (e.t === 'passo.pausado') { if (corre !== null) acum += e.em - corre; corre = null; pausada = true; }
        else { pausada = false; corre = e.em; } });
      const ms = acum + (corre !== null ? Math.max(0, agora - corre) : 0);
      const mais = hoje.filter((e) => e.t === 'passo.estendido' && e.pid === pid).reduce((t, e) => t + (e.min || 10), 0); // "Mais 10 min" no aviso de fim
      const co = evs.filter((e) => e.t === 'passo.comecou').pop(), so = co && co.so && !hoje.some((e) => e.t === 'passo.segue' && e.pid === pid && e.em >= co.em) ? co.so : 0; // "só começar": espera ele dizer se segue
      out.push({ pid, ...(so ? { so } : {}), titulo: p.titulo, area: p.area, ini, desde: corre, acum, decorrido: ms, pausada, plano: ((p.timerMin || p.dur || 15) + mais) * MIN }); if (p.reuniao) { const z = out[out.length - 1]; z.reu = true; z.fimR = fimDaReu(p.reuniao, hoje); z.plano = Math.max(MIN, acum + z.fimR - (corre !== null ? corre : agora)); }
    });
    return out.sort((a, b) => b.ini - a.ini);
  }
  function quadroDoAgora(eventos, agora) {
    const ps = passosDoDia(eventos, agora), v = agoraEProximo(eventos, agora), base = inicioDoDia(agora);
    const comecou = ps.filter((p) => p.estado === 'pendente' && !p.atras && p.ms <= agora && !p.flex && !p.puxada && !soltouDeNoite(p, agora)).sort((a, b) => (a.desde || a.ms) - (b.desde || b.ms));
    const rodando = ativas(eventos, agora, ps).filter((a) => !a.pausada)[0], ativa = rodando ? ps.find((p) => p.id === rodando.pid) : null; // iniciou: fica no cartão até Feito ou Já volto
    const atual = ativa || (comecou.length ? comecou[comecou.length - 1] : v.agora);
    const passou = ps.filter((p) => p.ms >= Math.max(base, agora - 3 * HORA) && p.ms < agora && !p.avulso && ((p.estado === 'pendente' && p !== atual && comecou.includes(p)) || p.estado === 'passou')).sort((a, b) => b.ms - a.ms);
    return { agora: atual || null, passou };
  }
  function fioDoBloco(eventos, agora, blocoId) {
    const ps = passosDoDia(eventos, agora), v = quadroDoAgora(eventos, agora);
    const escolhido = blocoId ? blocos().find((x) => x.id === blocoId) : null;
    const semResposta = !!(v.agora && v.agora.esperando); // o agora é um período esperando o toque: o fio mostra o bloco da hora, não o de quando ele devia ter começado
    const b = escolhido || (v.agora && !semResposta ? blocos().find((x) => x.id === v.agora.bloco) || blocoDeAgora(agora) : blocoDeAgora(agora));
    const contas = ps.filter((p) => p.bloco === b.id && p.estado !== 'passou')
      .map((p) => ({ id: p.id, titulo: p.titulo, ms: p.ms, dur: p.dur, kit: p.kit, por: p.por || null, motivo: p.motivo || null, estado: p.estado === 'feito' || p.motivo === 'naoPrecisa' ? 'ok' : p.estado === 'deixado' ? 'pulou' : 'vem' }));
    contas.forEach((c) => { if (c.estado === 'pulou') c.estado = 'deixado'; }); // Hoje não já é resposta: fica quieto no fio, sem pendurar
    const outro = escolhido && escolhido.id !== (v.agora && !semResposta ? v.agora.bloco : blocoDeAgora(agora).id); // olhando outro bloco: ninguém é "agora" lá
    const atual = v.agora && contas.find((c) => c.id === v.agora.id), prim = atual || (outro || semResposta ? null : contas.find((c) => c.estado === 'vem')); if (prim) prim.estado = 'agora';
    const iA = prim ? contas.indexOf(prim) : -1; contas.forEach((c, i) => { if (i < iA && c.estado === 'vem') c.estado = 'pulou'; }); // começou antes e ficou sem resposta: anel vazio, sem vermelho
    const a = proximaAncora(agora, eventos); let noBloco = a && blocoDaHora(a.saida).id === b.id ? a : null;
    if (!noBloco && escolhido) { const x = ancorasDoDia(agora, true, eventos).map((y) => Object.assign({}, y, { saida: y.ms - (y.desloc || 0) * MIN })).filter((y) => blocoDaHora(y.saida).id === b.id).pop(); if (x) noBloco = Object.assign(x, { faltam: Math.ceil((x.saida - agora) / MIN), transicao: false }); }
    const feitas = contas.filter((c) => c.estado === 'ok' || c.estado === 'pulou' || c.estado === 'deixado').length;
    return { bloco: b, contas, feitas, total: contas.length, ancora: noBloco, proximos: blocos().slice(blocos().indexOf(b) + 1).map((x) => ({ id: x.id, nome: x.nome, n: ps.filter((p) => p.bloco === x.id && p.estado === 'pendente').length })) };
  }
  function fioDaAncora(eventos, agora) {
    const a = proximaAncora(agora, eventos); if (!a) return null;
    const base = inicioDoDia(agora), ini = Math.max(abreDia(base), a.saida - 3 * HORA);
    const ancs = ancorasDoDia(agora, true, eventos).filter((x) => x.ms + (x.dur || 30) * MIN <= a.saida && x.ms >= ini);
    const ini2 = ancs.length ? Math.max(...ancs.map((x) => x.ms + (x.dur || 30) * MIN)) : ini;
    const contas = passosDoDia(eventos, agora).filter((p) => p.ms >= ini2 && p.ms <= a.saida && p.estado !== 'passou')
      .map((p) => ({ id: p.id, titulo: p.titulo, ms: p.ms, dur: p.dur, kit: p.kit, por: p.por || null, motivo: p.motivo || null, estado: p.estado === 'feito' || p.motivo === 'naoPrecisa' ? 'ok' : p.estado === 'deixado' ? 'pulou' : 'vem' }));
    const prim = contas.find((c) => c.estado === 'vem'); if (prim) prim.estado = 'agora';
    const resta = contas.filter((c) => c.estado === 'agora' || c.estado === 'vem').reduce((t, c) => t + (c.dur || 0), 0);
    return Object.assign({}, a, { contas, folga: Math.floor((a.saida - agora) / MIN) - resta });
  }

  // Lembretes (fio): data única ou dias da semana. Não têm Feito; aparecem no topo do dia e no horizonte antes.
  const lembreteNoDia = (l, dia) => l.data ? inicioDoDia(l.data + VIRADA) === inicioDoDia(dia) : (l.dias || []).includes(diaSemana(dia));
  function lembretesDoDia(agora) { return (CFG.lembretes || []).filter((l) => lembreteNoDia(l, agora)); }
  // Tudo que tem data daqui pra frente, numa lista só: lembrete, tarefa anotada, tarefa ou saída de um dia só e o que se repete na semana.
  // n = dias a partir de hoje (lembrete de hoje entra com 0; tarefa de hoje já tá no dia). ate = tem prazo ("até sexta"), não dia marcado.
  function adiante(eventos, agora) {
    const base = inicioDoDia(agora), noDia = new Set(passosDoDia(eventos, agora).map((p) => p.id)), out = [], visto = new Set();
    const poe = (k, id, titulo, data, hora, area, x) => { const dia = inicioDoDia(data + VIRADA), n = Math.round((dia - base) / DIA);
      if (n < (k === 'lembrete' ? 0 : 1) || visto.has(k + id) || (area && areaPausada(area, dia))) return; visto.add(k + id);
      out.push(Object.assign({ k, id, titulo, dia, hora: hora || null, ms: dia + (hora ? hm(hora) * MIN : 0), n, area: area || 'pessoal', q: n === 0 ? 'Hoje' : n === 1 ? 'Amanhã' : n < 7 ? NOME_DIA[diaSemana(dia)] : n + ' dias' }, x || {})); };
    (CFG.lembretes || []).filter((l) => l.data).forEach((l) => poe('lembrete', l.id, l.texto, l.data, l.hora, l.area, { antes: l.antes || 6 }));
    capturas(eventos).filter((c) => !c.feita && c.prazo !== null && !noDia.has('cap-' + c.cid)).forEach((c) => poe('tarefa', 'cap-' + c.cid, c.titulo, c.prazo, c.hora, c.area, { ate: !!c.ate }));
    (CFG.passos || []).filter((p) => p.data && p.ativo !== false).forEach((p) => poe('tarefa', p.id, p.titulo, p.data, p.hora, p.area));
    (CFG.ancoras || []).filter((a) => a.data).forEach((a) => poe('saida', a.id, a.nome, a.data, a.hora, a.area));
    const volta = (id, nome, x, hora, area) => { if (!x || !x.guarda || !x.guarda.ate || x.guarda.com) return; let q = x.guarda.ate; const ds = x.dias || null; if (ds && ds.length) for (let i = 0; i < 7 && !ds.includes(diaSemana(q + VIRADA)); i++) q = inicioDoDia(q + DIA + 2 * VIRADA); poe('volta', id, nome, q, hora, area); }; // o que tá recolhido: o dia em que volta
    (CFG.passos || []).filter((p) => !p.data && p.ativo !== false).forEach((p) => volta(p.id, p.titulo, p, p.hora, p.area)); (CFG.ancoras || []).filter((a) => !a.data).forEach((a) => { volta(a.id, a.nome, a, a.hora, a.area); volta(a.id + '-volta', (a.volta || {}).nome, a.volta, (a.volta || {}).hora, a.area); });
    for (let i = 1; i < 7; i++) { const dia = base + i * DIA + VIRADA; // o que se repete toda semana: só a próxima vez
      (CFG.lembretes || []).filter((l) => !l.data && lembreteNoDia(l, dia)).forEach((l) => poe('lembrete', l.id, l.texto, inicioDoDia(dia), l.hora, l.area, { semanal: true }));
      (CFG.compromissos || []).filter((x) => x.dias.includes(diaSemana(dia))).forEach((x) => poe('compromisso', x.id || x.nome, x.nome, inicioDoDia(dia), x.hora, x.area, { semanal: true })); }
    horizonte(eventos, agora).filter((h) => h.dias === null || h.dias >= 1).forEach((h) => { if (h.data) poe('evento', h.id, h.nome, inicioDoDia(h.data + VIRADA), h.hora, h.area); else out.push({ k: 'evento', id: h.id, titulo: h.nome, dia: null, hora: null, ms: 9e15, n: null, area: h.area || 'pessoal', q: 'sem data' }); });
    return out.sort((a, b) => a.ms - b.ms);
  }
  // No Painel cabem 3: amanhã vem primeiro, depois o que tem data, e o que se repete só entra se sobrar lugar. mais = o que ficou de fora.
  function noHorizonte(eventos, agora) {
    const l = adiante(eventos, agora).filter((x) => x.n === null || x.n >= 1), peso = (x) => x.n === null ? 3 : x.n <= 1 ? 0 : x.semanal ? 2 : 1;
    const v = l.filter((x) => x.n === null || x.n <= 60).sort((a, b) => peso(a) - peso(b) || a.ms - b.ms).slice(0, 3).sort((a, b) => a.ms - b.ms);
    v.mais = l.filter((x) => !x.semanal && !v.includes(x)).length; return v;
  }

  function opcaoAdiar(passo, agora, eventos) {
    if (passo.adiamentos >= 2) return { tipo: 'amanha' };
    const alvo = agora + 10 * MIN, a = proximaAncora(agora, eventos);
    if (a && alvo > a.saida - 5 * MIN && passo.ms <= a.ms) {
      if (passo.rel && passo.rel.a === a.id) return { tipo: 'ate', ate: Math.max(agora + MIN, a.saida - 2 * MIN), rotulo: '+' + Math.max(1, Math.round((a.saida - 2 * MIN - agora) / MIN)) + ' min' };
      return { tipo: 'ate', ate: a.ms + a.dur * MIN, rotulo: 'Depois ' + a.depois };
    }
    return { tipo: 'ate', ate: alvo, rotulo: '+10 min' };
  }

  // Fim de noite: das 22h em diante, um anotado que ficou pra trás há mais de 1h não volta a ser o Agora. Fica na Agenda, e amanhã aparece como "Ficou de ontem".
  const soltouDeNoite = (p, agora) => !!p.captura && !p.parou && agora >= inicioDoDia(agora) + 22 * HORA && p.ms < agora - HORA;
  function agoraEProximo(eventos, agora) {
    const todos = passosDoDia(eventos, agora), pend = todos.filter((p) => p.estado === 'pendente' && !p.atras && !soltouDeNoite(p, agora));
    // Prioridade: regra recém-disparada, rotina, projeto, e por fim capturas e horizonte (flexíveis).
    const flex = (p) => ({ regra: 0, rotina: 1, projeto: 2 })[p.origem] ?? 3; // o que acabou de acontecer primeiro, depois a rotina
    const ativos = pend.filter((p) => p.ms <= agora).sort((a, b) => flex(a) - flex(b) || a.ms - b.ms), futuros = pend.filter((p) => p.ms > agora);
    const atual = ativos[0] || null, proximo = (atual ? pend.filter((p) => p !== atual)[0] : futuros[0]) || null;
    return { agora: atual, proximo: atual ? proximo : null, livreAte: atual ? null : futuros[0] || null, fimDoDia: !pend.length, todos };
  }

  // Timer vivo: o fim real = fim combinado + minutos a mais + tempo parado. Pausado não corre nem toca.
  function timers(eventos, agora) {
    const tirados = new Set(eventos.filter((e) => e.t === 'timer.tirado').map((e) => e.tid));
    return eventos.filter((e) => e.t === 'timer.iniciado' && !tirados.has(e.tid)).map((e) => {
      const meus = eventos.filter((x) => x.tid === e.tid && x.em <= agora);
      const extraMin = meus.filter((x) => x.t === 'timer.estendido').reduce((s, x) => s + x.min, 0);
      let parado = 0, desde = null;
      meus.filter((x) => x.t === 'timer.pausado' || x.t === 'timer.retomado').forEach((x) => {
        if (x.t === 'timer.pausado' && desde === null) desde = x.em;
        else if (x.t === 'timer.retomado' && desde !== null) { parado += x.em - desde; desde = null; }
      });
      const pausado = desde !== null, fim = e.fim + extraMin * MIN + parado + (pausado ? agora - desde : 0);
      return { tid: e.tid, nome: e.nome, tipo: e.tipo, pid: e.pid || null, solto: !!e.solto, fim, inicio: e.em, total: e.fim - e.em + extraMin * MIN, extraMin, pausado,
        acabou: !pausado && agora >= fim, restaMs: Math.max(0, fim - agora) };
    });
  }

  function kit(eventos, agora, id) {
    const marcados = {};
    doDia(eventos, agora).filter((e) => e.t === 'kit.item' && e.kit === id).forEach((e) => { marcados[e.item] = e.on; });
    const extras = excecoes(eventos, agora).kitExtra[id] || [];
    const k = CFG.kits[id], itens = k.itens.map((n) => ({ nome: n, ok: !!marcados[n] })).concat(extras.filter((n) => !k.itens.includes(n)).map((n) => ({ nome: n, ok: !!marcados[n], extra: true })));
    const fogo = timers(eventos, agora).filter((t) => t.tipo === 'cozinha');
    const pronto = doDia(eventos, agora).some((e) => e.t === 'kit.pronto' && e.kit === id);
    return Object.assign({}, k, { id, itens, falta: itens.filter((i) => !i.ok).length, fogo, pronto });
  }

  // Registros dos últimos 7 dias, pra corrigir dia e hora ou apagar o que foi engano. "ids" = tudo que esse baseado gravou.
  function registrosRecentes(eventos, agora) {
    const hoje = chaveDia(agora), ontem = chaveDia(inicioDoDia(agora) - DIA + VIRADA + HORA), desde = inicioDoDia(agora) - 6 * DIA;
    return todosBaseados(eventos).filter((b) => inicioDoDia(b.aberto) >= desde)
      .map((b) => ({ bid: b.bid, aberto: b.aberto, fechado: b.fechado, pausas: b.pausas, pausaL: b.pausaL, inferido: b.inferido, dia: chaveDia(b.aberto) === hoje ? 'hoje' : chaveDia(b.aberto) === ontem ? 'ontem' : chaveDia(b.aberto),
        ids: b.ids, ultimaPausa: (b.pausaL.slice(-1)[0] || {}).id || null }))
      .sort((a, b) => b.aberto - a.aberto);
  }
  const temEtiqueta = (p, e) => !!p && (p.etiquetas || []).includes(e);
  const ehTreino = (pid) => CFG.passos.some((p) => p.id === pid && temEtiqueta(p, 'treino'));
  function todosBaseados(eventos) {
    const porId = {};
    eventos.forEach((e) => {
      if (!e.t.startsWith('baseado.')) return;
      const b = porId[e.bid] = porId[e.bid] || { bid: e.bid, aberto: null, pausas: 0, pausaL: [], fechado: null, inferido: false, respondido: false, esperas: 0 };
      if (e.t === 'baseado.aberto') b.aberto = e.em;
      if (e.t === 'baseado.pausa') b.pausaL.push({ id: e.id, em: e.em });
      if (e.t === 'baseado.esperou') b.esperas++;
      if (e.t === 'baseado.fechado') { b.fechado = e.em; b.inferido = !!e.inferido; }
      if (e.t === 'baseado.guardado') { b.fechado = null; b.inferido = false; b.respondido = true; b.continua = e.em; }
      if (e.t === 'baseado.respondido') b.respondido = true;
      // Correção de dia e hora: a última vale. pausas: { id: hora certa }; menos: ids que não foram; mais: as que ficaram sem marcar. Corrigir o fim também responde a pergunta da manhã.
      if (e.t === 'baseado.corrigido') { if (e.aberto) b.aberto = e.aberto; if (e.fechado) { b.fechado = e.fechado; b.inferido = false; b.respondido = true; }
        if (e.pausas) b.pausaL.forEach((p) => { if (e.pausas[p.id]) p.em = e.pausas[p.id]; }); if (e.menos) b.pausaL = b.pausaL.filter((p) => !e.menos.includes(p.id)); (e.mais || []).forEach((em, k) => b.pausaL.push({ id: e.id + '+' + k, em })); }
      (b.ids = b.ids || []).push(e.id);
    });
    Object.values(porId).forEach((b) => { b.pausaL.sort((x, y) => x.em - y.em); b.pausas = b.pausaL.length; if (b.pausas) b.acendeu = b.pausaL[0].em; });
    return Object.values(porId).filter((b) => b.aberto !== null).sort((a, b) => a.aberto - b.aberto);
  }
  // Os mesmos eventos com o Registro já no dia e na hora corrigidos: é o que as contas de energia e de treino leem.
  function registroAcertado(eventos) {
    if (!eventos.some((e) => e.t === 'baseado.corrigido')) return eventos;
    const solto = (t, em, b, id) => ({ t, em, id, bid: b.bid }), out = eventos.filter((e) => !['baseado.aberto', 'baseado.pausa', 'baseado.corrigido'].includes(e.t)), cru = {}; eventos.forEach((e) => { cru[e.id] = e; });
    todosBaseados(eventos).forEach((b) => { const ab = eventos.find((e) => e.t === 'baseado.aberto' && e.bid === b.bid); out.push(ab.em === b.aberto ? ab : solto('baseado.aberto', b.aberto, b, ab.id));
      b.pausaL.forEach((p) => out.push(cru[p.id] && cru[p.id].em === p.em ? cru[p.id] : solto('baseado.pausa', p.em, b, p.id))); });
    return out.sort((a, b) => a.em - b.em);
  }
  // O último que acabou e o intervalo de costume (mediana dos últimos 14 dias, contando do fim de um ao começo do outro)
  function registrosUltimo(eventos, agora) {
    const ts = todosBaseados(eventos).filter((b) => b.aberto <= agora), u = ts.filter((b) => b.fechado).pop(); if (!u) return null;
    const vs = []; ts.forEach((b, i) => { const a = ts[i - 1]; if (a && a.fechado && b.aberto - a.fechado > 10 * MIN && b.aberto > agora - 14 * DIA) vs.push((b.aberto - a.fechado) / MIN); }); vs.sort((x, y) => x - y);
    return { fim: u.fechado, costume: vs.length >= 4 ? Math.round(vs[Math.floor(vs.length / 2)]) : null };
  }
  function baseados(eventos, agora) {
    const todos = todosBaseados(eventos);
    const atual = todos.filter((b) => !b.fechado).pop() || null;
    const pergunta = todos.find((b) => b.inferido && !b.respondido) || null;
    const k = chaveDia(agora);
    const hoje = todos.filter((b) => chaveDia(b.aberto) === k);
    const semana = [];
    for (let i = 6; i >= 0; i--) {
      const dia = inicioDoDia(agora) - i * DIA + VIRADA + HORA, kd = chaveDia(dia);
      semana.push({ letra: NOME_DIA[new Date(inicioDoDia(dia)).getDay()][0], qtd: todos.filter((b) => chaveDia(b.aberto) === kd).length,
        treino: eventos.some((e) => e.t === 'passo.feito' && chaveDia(e.em) === kd && ehTreino(e.pid)), hoje: i === 0 });
    }
    const comT = semana.filter((d) => d.treino), semT = semana.filter((d) => !d.treino && !d.hoje);
    const media = (xs) => xs.length ? Math.round(xs.reduce((s, d) => s + d.qtd, 0) / xs.length * 10) / 10 : null;
    const esperasSemana = todos.filter((b) => b.aberto >= inicioDoDia(agora) - 6 * DIA).reduce((s, b) => s + b.esperas, 0)
      + eventos.filter((e) => e.t === 'baseado.esperou' && !e.bid && e.em >= inicioDoDia(agora) - 6 * DIA).length;
    return { atual: atual && Object.assign({}, atual, { pct: Math.min(1, atual.pausas * 0.2) }), pergunta, acabadosHoje: hoje.filter((b) => b.fechado).length, hojeTotal: hoje.length,
      semana, mediaComTreino: media(comT), mediaSemTreino: media(semT), limite: CFG.metas.limiteBaseado, esperasSemana };
  }

  function recomeco(eventos, agora) {
    const ultima = ultimoUso(eventos, agora); if (!ultima) return false; // abrir o app ou ver um cartão não é usar
    return ultima.t !== 'recomeco.aceito' && ultima.t !== 'recomeco.recusado' && inicioDoDia(agora) - inicioDoDia(ultima.em) >= 2 * DIA;
  }

  // ---------- V2/V3 ----------
  function projetos(eventos) {
    return CFG.projetos.map((pj) => {
      const feitos = feitosIds(eventos, (e) => e.pid.startsWith('pj-' + pj.id + '-')).length + (pj.feitosAntes || 0);
      return Object.assign({}, pj, { feitos, blocos: pj.blocos.map((b) => Object.assign({}, b, { descanso: emDescanso(inicioSemana(Date.now()) + ((b.dia + 6) % 7) * DIA + hm(b.hora) * MIN) })) });
    });
  }

  // Inverso do vínculo, só pra mostrar: quais metas este passo alimenta.
  const metasDoPasso = (pid) => (CFG.missoes || []).filter((m) => !m.pausada && m.conta && ((m.conta.pids || []).includes(pid) || (m.conta.etiqueta && temEtiqueta(CFG.passos.find((p) => p.id === pid), m.conta.etiqueta))));

  // ---------- Período (o motor conhece) ----------
  // Um período: começa no Cheguei (periodo.comecou) ou sozinho na hora; fecha no Fechei (periodo.fechado), em "Hoje não teve" (passo.deixado)
  // ou na hora do fim (+ prorrogações periodo.estendido). Se o fim cai antes do começo, é da noite pro dia seguinte (22h–2h).
  // ancoras: os períodos que valem hoje ({ id, hora, fim, inicio, nome, curto, depois }); a tela passa os de cfg e os de lembrete.
  function periodos(eventos, agora, ancoras) {
    const ps = passosDoDia(eventos, agora), dia = chaveDia(agora), ev = (eventos || []).filter((e) => diaDe(e) === dia), out = [];
    (ancoras || []).forEach((r) => { const ida = ps.find((p) => p.id === r.id); if (!ida) return;
      const toque = r.inicio !== 'sozinho';
      const comecouEv = toque ? ev.filter((e) => (e.t === 'periodo.comecou' || e.t === 'passo.feito') && e.pid === r.id).pop() : null; // passo.feito: histórico de antes da separação
      const fechou = ev.filter((e) => e.t === 'periodo.fechado' && e.pid === r.id).pop();
      let fim = inicioDoDia(agora) + hm(r.fim || '18:00') * MIN; if (fim <= ida.ms) fim += DIA;
      fim += ev.filter((e) => e.t === 'periodo.estendido' && e.pid === r.id).reduce((s, e) => s + (e.min || 0), 0) * MIN;
      const deixado = ev.some((e) => e.t === 'passo.deixado' && e.pid === r.id);
      const feitoSozinho = !toque && ev.some((e) => e.t === 'passo.feito' && e.pid === r.id); // histórico: o sozinho fechava no Feito
      const comecou = toque ? !!comecouEv : agora >= ida.ms, inicioReal = comecouEv ? comecouEv.real || comecouEv.em : ida.ms;
      const fechadoEm = fechou ? fechou.em : feitoSozinho ? ev.filter((e) => e.t === 'passo.feito' && e.pid === r.id).pop().em : null;
      out.push({ id: r.id, ini: ida.ms, fim, nome: r.nome, curto: r.curto || r.nome, depois: r.depois || null, comToque: toque, comecou, inicioReal, voltaPid: null, periodo: true,
        deixado, fechadoEm, encerrado: deixado || fechadoEm !== null, ativa: comecou && !deixado && fechadoEm === null && agora >= inicioReal && agora < fim });
    });
    return out.sort((a, b) => a.ini - b.ini);
  }
  // O dia conta como "feito" pra um período quando ele fechou (Fechei ou a hora do fim passou com ele começado). O Cheguei sozinho não conta.
  function diasDePeriodo(eventos, agora, pid, ancora, filtro) {
    const dias = new Set(), porDia = {};
    (eventos || []).filter((e) => e.pid === pid && filtro(e)).forEach((e) => { (porDia[diaDe(e)] = porDia[diaDe(e)] || []).push(e); });
    Object.entries(porDia).forEach(([k, es]) => { if (es.some((e) => e.t === 'passo.deixado')) return;
      if (es.some((e) => e.t === 'periodo.fechado')) { dias.add(k); return; }
      const ini = es.find((e) => e.t === 'periodo.comecou' || (ancora.inicio === 'sozinho' && e.t === 'passo.feito'));
      if (!ini) return; let fim = inicioDoDia(ini.em) + hm(ancora.fim || '18:00') * MIN; if (fim <= ini.em - 12 * HORA) fim += DIA;
      if (agora >= fim) dias.add(k); });
    return dias;
  }
  function missoes(eventos, agora) {
    const sem = inicioSemana(agora), daSemana = (e) => e.em >= sem && e.em < sem + 7 * DIA;
    const perAnc = (CFG.ancoras || []).filter((a) => a.formato === 'periodo');
    const diasCom = (pred, filtro) => { const d = new Set(feitosIds(outraFez.length ? eventos.concat(outraFez) : eventos, (e) => filtro(e) && pred(e.pid) && !perAnc.some((a) => a.id === e.pid)).map((e) => chaveDia(e.em)));
      perAnc.filter((a) => pred(a.id)).forEach((a) => diasDePeriodo(eventos, agora, a.id, a, filtro).forEach((k) => d.add(k))); return d.size; };
    const outraFez = (eventos || []).filter((e) => e.t === 'passo.deixado' && e.motivo === 'outra' && e.ms && e.ms <= agora).map((e) => ({ t: 'passo.feito', pid: e.pid, em: e.ms, por: e.por }));
    const conta = (c) => (pid) => (c.pids || []).includes(pid) || (!!c.etiqueta && CFG.passos.some((p) => p.id === pid && temEtiqueta(p, c.etiqueta)));
    const quatroSem = (e) => e.em >= inicioDoDia(agora) - 27 * DIA;
    // Meta conta dias com Feito em atividades ligadas: por etiqueta (treino, almoco, casa) ou por passo. O vínculo mora na meta.
    const m = (CFG.missoes || []).map((x) => {
      const pred = conta(x.conta), janela = x.janela === '4sem' ? quatroSem : daSemana;
      const quando = x.janela === '4sem' ? 'em 4 semanas' : 'nesta semana';
      return { id: x.id, nome: x.nome, area: x.area, feitos: x.pausada ? 0 : diasCom(pred, janela), meta: x.meta, pausada: !!x.pausada, editavel: true,
        sub: x.pausada ? 'pausada · nada conta, nada cobra' : quando + (x.sub ? ' · ' + x.sub : ''), expira: x.janela === '4sem' ? 'Se não fechar, recomeça sem placar.' : 'Recomeça na segunda.' };
    });
    return m.map((x) => Object.assign(x, { feitos: Math.min(x.feitos, x.meta), completa: x.feitos >= x.meta }));
  }

  // Eco do Feito (CONCEITO §5.2–5.3): 1 Feito = 1 evento; meta e "bloco fechado" são consultas que releem esse evento.
  // Só conta o feito, nunca o que falta. Chamar com o passo.feito já nos eventos.
  const ECO_PADRAO = { treinos: ['Treino feito', 'treino'], almoco: ['Almoço de verdade', 'dia'], pia: ['Pia limpa', 'noite'] };
  const MASC = new Set(['treino', 'dia', 'bloco']);
  function efeitosDoFeito(eventos, agora, pid) {
    const ms = missoes(eventos, agora), ecos = [];
    metasDoPasso(pid).forEach((m) => {
      const x = ms.find((y) => y.id === m.id); if (!x) return;
      const eco = m.eco || (ECO_PADRAO[m.id] || [])[0] || m.nome, un = m.unidade || (ECO_PADRAO[m.id] || [])[1] || 'vez';
      ecos.push({ meta: m.id, nome: m.nome, eco, completa: !!x.completa, semana: m.janela !== '4sem', texto: x.completa ? 'Conquista: ' + m.nome : eco + ' · ' + x.feitos + (MASC.has(un) ? 'º ' : 'ª ') + un + (m.janela === '4sem' ? ' em 4 semanas' : ' da semana') });
    });
    const ps = passosDoDia(eventos, agora), p = ps.find((x) => x.id === pid);
    let ritual = null;
    if (p) {
      const b = blocoDe(p.ms), doBloco = ps.filter((x) => blocoDe(x.ms) === b && x.face === 'rotina');
      if (doBloco.length > 1 && doBloco.every((x) => x.estado === 'feito' || x.estado === 'deixado')) ritual = b + ' fechada';
    }
    return { ecos, ritual, texto: [ecos[0] && ecos[0].texto, ritual].filter(Boolean).join(' · ') || null };
  }

  function carga(eventos, agora) {
    const out = [];
    for (let i = 0; i < 7; i++) {
      const dia = inicioDoDia(agora) + i * DIA + 12 * HORA, modelo = modeloDe(eventos, dia);
      const ps = passosDoDia(eventos, dia).filter((p) => !p.reuniao && (p.estado !== 'deixado' && p.estado !== 'feito' || i === 0));
      const comp = ancorasDoDia(dia, true, eventos).filter((a) => a.tipo === 'compromisso').reduce((s, a) => s + a.dur, 0);
      const min = ps.reduce((s, p) => s + p.dur, 0) + comp, cap = CFG.capacidade[modelo] || 240, pct = min / cap;
      const avulsos = ps.filter((p) => p.captura && p.estado === 'pendente').sort((a, b) => b.dur - a.dur);
      out.push({ ms: dia, nome: NOME_DIA[diaSemana(dia)].slice(0, 3), modelo, min, cap, pct, nivel: pct > 1 ? 'estourada' : pct >= 0.75 ? 'cheia' : 'leve', sugestao: pct > 1 && avulsos[0] ? avulsos[0] : null });
    }
    return out;
  }

  function estatisticas(eventos, agora, dias) {
    const fim = inicioDoDia(agora) + DIA, ini = fim - dias * DIA, antIni = ini - dias * DIA;
    const no = (a, b) => (e) => e.em >= a && e.em < b;
    // Um Feito por tarefa por dia (toque duplo não conta duas vezes).
    const unicos = (lista) => { const vistos = new Set(); return lista.filter((e) => { const k = chaveDia(e.em) + '|' + e.pid; if (vistos.has(k)) return false; vistos.add(k); return true; }); };
    const feitos = unicos(eventos.filter((e) => e.t === 'passo.feito' && !e.por && no(ini, fim)(e))), feitosAnt = unicos(eventos.filter((e) => e.t === 'passo.feito' && !e.por && no(antIni, ini)(e)));
    // Área e duração: o que o app sabia na hora do toque (ctx); senão a rotina, a âncora ou a captura de hoje.
    const capPorId = {}; capturas(eventos).forEach((c) => { capPorId['cap-' + c.cid] = c; });
    const passoPorId = (pid) => CFG.passos.find((p) => p.id === pid) || CFG.ancoras.find((a) => a.id === pid || a.id + '-volta' === pid) || capPorId[pid] && { area: capPorId[pid].area, dur: (capPorId[pid].x || {}).dur || 15 };
    const areaDe = (e) => { if (e.area) return e.area; if (e.ctx && e.ctx.area) return e.ctx.area; const p = passoPorId(e.pid); return p && p.area ? p.area : e.pid.startsWith('pj-') ? 'projetos' : 'pessoal'; };
    const durDe = (e) => { if (e.dur) return e.dur; if (e.ctx && e.ctx.durPrevista) return e.ctx.durPrevista; const p = passoPorId(e.pid); return p && p.dur ? p.dur : 15; };
    const area = {};
    feitos.forEach((e) => { const a = areaDe(e); area[a] = (area[a] || 0) + 1; });
    const porDia = [];
    const passos = dias <= 7 ? dias : 4, tam = dias <= 7 ? DIA : 7 * DIA;
    for (let i = passos - 1; i >= 0; i--) {
      const a = fim - (i + 1) * tam, b = fim - i * tam;
      porDia.push({ rotulo: dias <= 7 ? NOME_DIA[new Date(a).getDay()][0] : 'S' + (passos - i), qtd: feitos.filter(no(a, b)).length, atual: i === 0 });
    }
    const aperta = { Manhã: 0, Almoço: 0, Tarde: 0, Noite: 0 };
    eventos.filter((e) => (e.t === 'passo.adiado' || e.t === 'passo.deixado') && no(ini, fim)(e)).forEach((e) => {
      const h = new Date(e.em).getHours(); aperta[h < 11 ? 'Manhã' : h < 14 ? 'Almoço' : h < 18 ? 'Tarde' : 'Noite']++;
    });
    const minutos = feitos.reduce((s, e) => s + durDe(e), 0);
    return { total: feitos.length, antes: feitosAnt.length, minutos, area, porDia, aperta };
  }

  // O que rolou numa semana (segunda a domingo). atras: 0 = esta, 1 = a passada. areas: de que ela foi feita, da maior pra menor.
  function semanaDe(eventos, agora, atras) {
    const ini = inicioSemana(agora) - (atras || 0) * 7 * DIA, fim = ini + 7 * DIA, dela = (e) => e.em >= abreDia(ini) && e.em < abreDia(fim), feitos = feitosIds(eventos, dela);
    const area = {}; (CFG.passos || []).forEach((p) => { area[p.id] = p.area; }); (CFG.ancoras || []).forEach((a) => { area[a.id] = area[a.id + '-volta'] = a.area; }); capturas(eventos).forEach((c) => { area['cap-' + c.cid] = c.area; });
    const por = {}; feitos.forEach((e) => { const a = area[e.pid] || e.area; if (a) por[a] = (por[a] || 0) + 1; });
    const dias = (f) => new Set(feitos.filter(f).map((e) => chaveDia(e.em))).size;
    const fecho = eventos.filter((e) => e.t === 'fds.escolhidas' && dela(e)).pop();
    return { ini, atras: atras || 0, feitos: feitos.length, areas: Object.entries(por).map(([id, n]) => ({ id, n })).sort((a, b) => b.n - a.n), treinos: dias((e) => ehTreino(e.pid)), noites: dias((e) => e.pid === 'fecharCasa'),
      porDia: Array.from({ length: 7 }, (_, k) => { const c = chaveDia(ini + k * DIA + 12 * HORA); return feitos.filter((e) => chaveDia(e.em) === c).length; }), // seg..dom
      soltas: eventos.filter((e) => e.t === 'captura.solta' && dela(e)).length, fechada: !!fecho, escolhidas: fecho ? fecho.cids : [] };
  }
  function revisao(eventos, agora) {
    const fila = capturas(eventos, agora).filter((c) => noRadar(c, agora));
    return Object.assign(semanaDe(eventos, agora, 0), { esperas: baseados(eventos, agora).esperasSemana, fila, escolhidas: escolhidasFds(eventos, agora) || [], aindaImporta: aindaImporta(eventos, agora) });
  }

  // Tempo de verdade: quanto passa, de fato, entre a hora do passo e o Feito. Mediana dos últimos 21 dias, com 3 registros ou mais.
  let cacheReal = { k: '', v: {} };
  function temposReais(eventos, agora) {
    const k = eventos.length + '|' + ((eventos[eventos.length - 1] || {}).id || '') + '|' + chaveDia(agora); if (cacheReal.k === k) return cacheReal.v;
    const amostras = {}, medidas = {}, base = inicioDoDia(agora), ini = base - 21 * DIA, porDia = {}, vistos = new Set();
    const comecos = eventos.filter((e) => e.t === 'passo.comecou' && e.em >= ini && e.em < base); // cronômetro: o começo de verdade
    // Usa o previsto congelado no toque (ctx). Evento antigo, sem ctx: recalcula com a rotina atual, como antes.
    eventos.filter((e) => e.t === 'passo.feito' && !e.sistema && !e.por && e.em >= ini && e.em < base).forEach((f) => {
      const chave = chaveDia(f.em) + '|' + f.pid; if (vistos.has(chave)) return; vistos.add(chave);
      let prev, dur, avulso;
      if (f.ctx && f.ctx.previsto != null) { prev = f.ctx.previsto; dur = f.ctx.durPrevista; avulso = f.ctx.avulso; }
      else {
        const kd = chaveDia(f.em), ps = porDia[kd] || (porDia[kd] = passosDoDia(eventos, inicioDoDia(f.em) + 12 * HORA));
        const p = ps.find((x) => x.id === f.pid); if (!p) return; prev = p.ms; dur = p.dur; avulso = p.avulso;
      }
      if (avulso) return;
      // Contou o tempo (cronômetro): mede do toque de começar até o Feito. Sem cronômetro: do horário previsto até o Feito, como antes.
      const co = comecos.filter((c) => c.pid === f.pid && c.em <= f.em && chaveDia(c.em) === chaveDia(f.em)).pop();
      const min = Math.round((f.em - (co ? co.em : prev)) / MIN); if (min < 1 || min > (co ? dur * 3 + 30 : dur + 30)) return;
      (amostras[f.pid] = amostras[f.pid] || []).push(min); if (co) (medidas[f.pid] = medidas[f.pid] || []).push(min);
    });
    const v = {};
    Object.entries(amostras).forEach(([pid, xs]) => { if (xs.length < 3) return; const meio = (l) => l.sort((a, b) => a - b)[Math.floor(l.length / 2)], md = medidas[pid] || [];
      v[pid] = { min: meio(xs), n: xs.length, medido: md.length, real: md.length >= 3 ? meio(md) : null }; }); // real: só o que o cronômetro mediu, 3 vezes ou mais. "min" mistura a hora marcada com o toque no Feito e não vira frase.
    cacheReal = { k, v }; return v;
  }
  // O que já passou hoje: feitos e deixados, cada um com os ids que precisam ser anulados pra ele voltar ao quadro.
  // Feito pelo kit (sistema) volta junto com o "Pronto" que o gerou, senão a regra concluiria de novo.
  function resumoDoDia(eventos, agora) {
    const ps = Object.fromEntries(passosDoDia(eventos, agora).map((p) => [p.id, p])), hoje = doDia(eventos, agora), out = { feitos: [], deixados: [] };
    const ultimo = (t, pid) => hoje.filter((e) => e.t === t && e.pid === pid).pop();
    Object.values(ps).forEach((p) => {
      if (p.estado === 'feito') {
        const f = ultimo('passo.feito', p.id); if (!f) return;
        const ids = [f.id]; if (f.porKit) { const kp = hoje.filter((e) => e.t === 'kit.pronto' && (p.kits || [p.kit]).includes(e.kit) && e.em <= f.em).pop(); if (kp) ids.push(kp.id); }
        out.feitos.push(Object.assign({ pid: p.id, titulo: p.titulo, area: p.area, em: f.real || f.em, ids }, f.por ? { por: f.por } : {}));
      } else if (p.estado === 'deixado') {
        const d = ultimo('passo.deixado', p.id); if (d) out.deixados.push(Object.assign({ pid: p.id, titulo: p.titulo, area: p.area, em: d.em, ids: [d.id] }, d.motivo ? { motivo: d.motivo } : {}));
      }
    });
    out.feitos.sort((a, b) => b.em - a.em); out.deixados.sort((a, b) => b.em - a.em);
    return out;
  }
  // Contexto congelado no momento do toque: o que o app sabia naquela hora. Editar a rotina depois não reescreve o passado.
  function contexto(eventos, agora, t, dados) {
    const h = new Date(agora).getHours(), hh = h < virada(agora) / HORA ? h + 24 : h;
    const ctx = { dia: chaveDia(agora), faixa: hh < 12 ? 'manha' : hh < 18 ? 'tarde' : 'noite', modelo: modeloDe(eventos, agora), energia: energia(eventos, agora) };
    if (dados && dados.pid) {
      const p = passosDoDia(eventos, agora).find((x) => x.id === dados.pid);
      if (p) Object.assign(ctx, { ...(p.reuniao ? {} : { titulo: p.titulo }), area: p.area, origem: p.origem || 'rotina', previsto: p.ms, durPrevista: p.dur, avulso: !!p.avulso,
        peso: p.area === 'projetos' || p.dur >= 25 ? 'pesada' : 'leve', atrasoMin: Math.round((agora - p.ms) / MIN), adiamentoN: p.adiamentos || 0, treino: temEtiqueta(p, 'treino'), casa: temEtiqueta(p, 'casa') });
    }
    if (t && t.indexOf('baseado.') === 0) ctx.treinoNoDia = doDia(eventos, agora).some((e) => e.t === 'passo.feito' && CFG.passos.some((p) => p.id === e.pid && temEtiqueta(p, 'treino')));
    return ctx;
  }
  // ---------- O fio repara na Rotina (120) ----------
  // Olha os últimos 28 dias e devolve o que a vida faz diferente da Rotina, do mais útil pro menos. Só lê: quem muda é a pessoa.
  // Fora da conta: dia com jeito trocado, feriado, "só hoje", o que outra pessoa fez, foto que nem apareceu no dia, e três ou mais marcadas de uma vez (hora de toque, não de vida).
  function reparos(eventos, agora) {
    const base = inicioDoDia(agora), ini = base - 28 * DIA, ev = (eventos || []).filter((e) => e.em >= ini && e.em < base + VIRADA && chaveDia(e.em) !== chaveDia(agora)), porDia = {}, out = [];
    ev.forEach((e) => { const k = chaveDia(e.em); (porDia[k] = porDia[k] || { ms: inicioDoDia(e.em), l: [] }).l.push(e); });
    const trocados = new Set((eventos || []).filter((e) => e.t === 'dia.modelo' && e.modelo).map((e) => e.dia)), soHoje = new Set((eventos || []).filter((e) => e.t === 'passo.hoje' && !e.limpar && e.muda && e.muda.hora).map((e) => e.dia + '|' + e.pid));
    const dias = Object.entries(porDia).filter(([k, d]) => !trocados.has(+k) && !trocados.has(k) && !feriado(d.ms + 12 * HORA)).map(([k, d]) => ({ k, ms: d.ms, wd: new Date(d.ms + 12 * HORA).getDay(), l: d.l }));
    const meio = (xs) => { const s = xs.slice().sort((a, b) => a - b); return s[Math.floor(s.length / 2)]; }, cinco = (x) => Math.round(x / 5) * 5, hhmm = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    dias.forEach((d) => { d.f = d.l.filter((e) => e.t === 'passo.feito' && !e.sistema); });
    const deUmaVez = (d, f) => !f.real && d.f.filter((x) => !x.real && Math.abs(x.em - f.em) <= 3 * MIN).length >= 3;
    CFG.passos.filter((p) => p.ativo !== false && !p.data && p.dias && p.dias.length && !recolhida(p, base)).forEach((p) => {
      const meus = dias.filter((d) => p.dias.includes(d.wd) && d.l.some((e) => e.pid === p.id)).map((d) => ({ d, f: d.f.filter((e) => e.pid === p.id).pop() || (d.l.some((e) => e.t === 'passo.deixado' && e.pid === p.id && e.motivo === 'comecou') ? { por: '-' } : null) }));
      // hora: o começo de verdade (hora corrigida > cronômetro > toque). Marcar durante a duração dela é estar na hora.
      if (p.hora && !p.rel) {
        const h0 = hm(p.hora), xs = [];
        meus.forEach(({ d, f }) => { if (!f || f.por || d.ms < base - 21 * DIA || soHoje.has(d.k + '|' + p.id) || deUmaVez(d, f)) return;
          const prev = d.ms + h0 * MIN; if (f.ctx && f.ctx.previsto != null && Math.abs(f.ctx.previsto - prev) > MIN && !d.l.some((e) => e.t === 'passo.adiado' && e.pid === p.id)) return; // a Rotina era outra nesse dia
          const co = d.l.filter((e) => e.t === 'passo.comecou' && e.pid === p.id && e.em <= f.em).pop(), dur = (p.dur || 15) * MIN, v = f.real || (co ? co.em : 0), x = v ? v - prev : f.em - dur > prev ? f.em - dur - prev : f.em < prev ? f.em - prev : 0; xs.push(Math.round(x / MIN)); });
        const m = xs.length ? meio(xs) : 0, perto = xs.filter((x) => Math.abs(x - m) <= 15), nova = h0 + cinco(m);
        if (xs.length >= 8 && Math.abs(m) >= 15 && Math.abs(m) <= 180 && perto.length / xs.length >= 0.7 && nova >= VIRADA / MIN && nova < 1440) out.push({ id: 'hora:' + p.id, tipo: 'hora', pid: p.id, de: p.hora, para: hhmm(nova), n: perto.length, de_n: xs.length, dif: perto.map((x) => x - m), peso: 50 + Math.min(60, Math.abs(m)) / 2 });
      }
      if (p.essencial) return;
      const fez = meus.filter((x) => x.f);
      if (meus.length >= 8 && fez.length <= meus.length * 0.1) { out.push({ id: 'tudo:' + p.id, tipo: 'tudo', pid: p.id, n: meus.length - fez.length, de_n: meus.length, peso: 60 }); return; }
      if (p.dias.length < 2) return;
      p.dias.forEach((wd) => { const nele = meus.filter((x) => x.d.wd === wd), fora = meus.filter((x) => x.d.wd !== wd);
        if (nele.length >= 3 && !nele.some((x) => x.f) && fora.length >= 5 && fora.filter((x) => x.f).length >= fora.length * 0.6) out.push({ id: 'dia:' + p.id + ':' + wd, tipo: 'dia', pid: p.id, wd, n: nele.length, de_n: nele.length, peso: 40 + nele.length }); });
    });
    // caminho: do Saí ao Cheguei
    CFG.ancoras.filter((a) => a.ativo !== false && !a.data && !recolhida(a, base)).forEach((a) => {
      const xs = []; dias.forEach((d) => { const s = d.l.filter((e) => e.t === 'periodo.saiu' && e.pid === a.id).pop(), c = s && d.l.find((e) => e.t === 'periodo.comecou' && e.pid === a.id && (e.real || e.em) > s.em); if (!c) return; const m = Math.round(((c.real || c.em) - s.em) / MIN); if (m >= 3 && m <= 180) xs.push(m); });
      const m = xs.length ? meio(xs) : 0, perto = xs.filter((x) => Math.abs(x - m) <= 10), novo = Math.max(5, cinco(m)); if (xs.length >= 5 && Math.abs(m - (a.desloc || 0)) >= 8 && perto.length / xs.length >= 0.7) out.push({ id: 'caminho:' + a.id, tipo: 'caminho', pid: a.id, de: a.desloc || 0, para: novo, n: perto.length, de_n: xs.length, dif: perto.map((x) => x - m), peso: 100 });
    });
    return out.sort((a, b) => b.peso - a.peso);
  }
  // Só vale mostrar quando o real passa do estimado em pelo menos 50% e 3 min.
  // Medido no cronômetro (2+ vezes): sugere pra mais ou pra menos quando a diferença pesa (3 min e 25%). Sem medida: só quando passa 50% e 3 min. Nunca muda sozinho.
  function tempoReal(eventos, agora, p) { const r = temposReais(eventos, agora)[p.id]; if (!r || r.real === null) return null; // sem cronômetro, sem número
    const dif = Math.abs(r.real - p.dur); return dif >= 3 && dif >= p.dur * 0.25 ? r.real : null; }

  // Cabe agora: no tempo livre, uma única missão da fila que cabe com folga na janela.
  // (cabeAgora saiu na Etapa 5: a sugestão do tempo livre mora em inteligencia.js → sugestaoAgora.)


  // Ainda importa?: item que passou por 2 fechamentos de semana sem ser escolhido (desde a última vez que a pessoa disse "mantém").
  function aindaImporta(eventos, agora) {
    const porSem = {}; eventos.filter((e) => e.t === 'fds.escolhidas').forEach((e) => { porSem[inicioSemana(e.em)] = e; }); const fechamentos = Object.values(porSem); // fechou, mexeu e fechou de novo: conta uma vez
    return capturas(eventos, agora).filter((c) => noRadar(c, agora)).filter((c) => {
      const mantida = eventos.filter((e) => e.t === 'captura.mantida' && e.cid === c.cid).pop(), desde = Math.max(c.em, mantida ? mantida.em : 0);
      return fechamentos.filter((f) => f.em > desde && !f.cids.includes(c.cid)).length >= 2;
    });
  }

  // Modo porta: faltando 10 min pra sair, com kit da saída ainda aberto ou fogo ligado.
  function porta(eventos, agora) {
    const a = proximaAncora(agora, eventos); if (!a) return null;
    const saida = a.desloc ? a.saida : a.ms, faltam = Math.ceil((saida - agora) / MIN);
    if (faltam > 10 || faltam <= 0) return null;
    const kp = passosDoDia(eventos, agora).find((p) => p.kit && p.estado === 'pendente' && (p.ms <= saida || p.id === a.id) && !String(p.id).endsWith('-kit') && !kit(eventos, agora, p.kit).pronto) || passosDoDia(eventos, agora).find((p) => p.kit && p.estado === 'pendente' && p.ms <= saida && !kit(eventos, agora, p.kit).pronto);
    const fogo = timers(eventos, agora).filter((t) => t.tipo === 'cozinha' && !t.acabou);
    if (!kp && !fogo.length) return null;
    return { chave: a.id + chaveDia(agora), ancora: a, saida, faltam, kitId: kp ? kp.kit : null, passo: kp || null, fogo };
  }

  // Widget (CONCEITO §6): fogo > transição (saída em até 10 min) > agora. Lê a lista única do dia.
  function widget(eventos, agora) {
    const itens = itensDoDia(eventos, agora), a = proximaAncora(agora, eventos);
    const pend = itens.filter((x) => x.k !== 'ancora' && x.estado === 'pendente');
    const atual = agoraEProximo(eventos, agora).agora, prox = itens.find((x) => x.ms > agora && (x.k === 'ancora' || x.estado === 'pendente') && (!atual || x.id !== atual.id)) || null;
    const fogo = timers(eventos, agora).filter((t) => t.tipo === 'cozinha' && !t.acabou)[0];
    if (fogo) return { modo: 'fogo', titulo: fogo.nome + ' no fogo', fogo, area: 'casa', ancora: a, proximo: atual || prox };
    if (a) { const falta = Math.ceil((a.saida - agora) / MIN); if (falta > 0 && falta <= 10) return { modo: 'transicao', titulo: 'Em ' + falta + ' min: sair pra ' + semArtigo(a.curto || a.nome), area: a.area, ancora: a, proximo: atual || prox }; }
    return { modo: atual ? 'agora' : pend.length ? 'livre' : 'fechado', titulo: atual ? atual.titulo : pend.length ? 'Tempo livre' : 'Dia fechado', area: (atual || prox || {}).area || 'casa', ancora: a, proximo: prox, item: atual || null };
  }

  function resumoTerapia(eventos, agora) {
    const e = estatisticas(eventos, agora, 7), r = revisao(eventos, agora), b = baseados(eventos, agora);
    const ap = Object.entries(e.aperta).sort((x, y) => y[1] - x[1])[0];
    return ['Resumo da semana (fio)', '',
      '• Tarefas feitas: ' + e.total + ' (semana anterior: ' + e.antes + ')',
      '• Dias com treino: ' + r.treinos, '• Noites fechando a casa: ' + r.noites, '• Coisas que soltou da fila: ' + r.soltas,
      '• Onde o dia mais apertou: ' + (ap && ap[1] ? ap[0].toLowerCase() : 'sem registro'),
      '• Baseados por dia: ' + b.semana.map((d) => d.qtd).join(', ') + ' (meta: até ' + b.limite + ')',
      b.mediaComTreino !== null && b.mediaSemTreino !== null ? '• Média com treino: ' + b.mediaComTreino + ' · sem treino: ' + b.mediaSemTreino : '',
      '• Vezes que esperei 15 min antes: ' + b.esperasSemana].filter((x) => x !== '').join('\n');
  }

  // ===================== O DIA: uma lista só =====================
  // Instância do dia: âncoras (face 'ancora') + atividades (rotina, avulsa, etapa, bloco), todas com selo, quando e porqueAgora.
  // Estado de vida (CONCEITO §4.2): calculado do item + relógio, nunca guardado.
  // radar → agendado → visível → agora; desvios: adiado, pausado, hibernado, travado; finais: feito, dispensado, expirou.
  const VISIVEL_ANTES = 2 * HORA;
  function vidaDe(p, agora, ctx) {
    ctx = ctx || {};
    if (!p) return null;
    if (p.radar) return 'radar';
    if (p.estado === 'feito') return 'feito';
    if (p.estado === 'deixado') return 'dispensado';
    if (ctx.fogo && p.kit) return 'travado';
    if (ctx.energiaBaixa && !p.essencial) return 'hibernado';
    if (p.parou) return 'pausado';
    const fim = p.ms + (p.dur || 15) * MIN;
    if (agora >= fim + 30 * MIN) return 'expirou';
    if (p.adiamentos && p.ms > agora) return 'adiado';
    if (agora >= p.ms) return 'agora';
    return p.ms - agora <= VISIVEL_ANTES ? 'visivel' : 'agendado';
  }
  function itensDoDia(eventos, agora, diaMs) {
    const dia = diaMs || agora, hoje = chaveDia(dia) === chaveDia(agora), ref = hoje ? agora : inicioDoDia(dia) + 12 * HORA;
    const ancs = ancorasDoDia(dia, true, eventos).map((a) => {
      const saida = a.ms - (a.desloc || 0) * MIN, externo = a.tipo === 'compromisso';
      const selo = externo ? 'Agenda do celular' : semArtigo(a.curto || a.nome).replace(/^\w/, (c) => c.toUpperCase());
      const porqueAgora = externo ? 'Veio da agenda do celular: ' + hTxt(a.ms) + '.' : a.desloc ? 'Marcado pras ' + hTxt(a.ms) + '; com ' + a.desloc + ' min de caminho, sai às ' + hTxt(saida) + '.' : 'Marcado pras ' + hTxt(a.ms) + '.';
      const raizA = CFG.ancoras.find((x) => x.id === (a.pai || a.id)), bId = raizA ? (a.perna === 'volta' ? raizA.volta && raizA.volta.bloco : raizA.bloco) : null, bA = blocos().find((b) => b.id === bId) || blocoDaHora(a.ms); // ida e volta: cada perna no seu bloco
      return { k: 'ancora', id: a.id, camada: 'atividade', face: 'ancora', selo, titulo: a.nome, area: a.area, ms: a.ms, bloco: bA.id, blocoNome: bA.nome, dur: a.dur || 0, perna: a.perna, junto: a.junto, externo,
        quando: { jeito: 'fixa', hora: hTxt(a.ms).replace('h', ':') }, porqueAgora };
    });
    const ps = passosDoDia(eventos, ref).map((p) => Object.assign({ k: 'passo' }, p)), comoTarefa = new Set(ps.map((p) => p.id));
    return ancs.filter((a) => !comoTarefa.has(a.id)).concat(ps).sort((a, b) => a.ms - b.ms);
  }

  // ===================== CARTÕES: 5 faces, cada uma com uma cara =====================
  // Âncora (trajeto de ida e volta) · Atividade (sequência do bloco) · Planejamento (trilha de etapas)
  // Meta (barra que enche) · Lembrete (bilhete com prazo). A tela só escolhe onde mostrar.
  const blocoDe = (ms) => { const h = new Date(ms).getHours(); return h < 12 ? 'Manhã' : h < 18 ? 'Tarde' : 'Noite'; };
  const tipoDoPasso = (p) => p.face || (p.captura ? 'avulsa' : p.origem === 'horizonte' ? 'etapa' : p.origem === 'projeto' ? 'bloco' : 'rotina');
  const quandoEtapa = (e, base) => e.pulada ? 'pulada' : e.feito ? 'feito' : e.agora ? 'agora' : e.quando === null ? (e.d === null ? 'sem data' : 'quando tiver data') : e.quando === base ? 'hoje' : new Date(e.quando).getDate() + '/' + (new Date(e.quando).getMonth() + 1);
  function caraDoEvento(h, base, pidAgora) {
    return { evento: { id: h.id, nome: h.nome, dias: h.dias, data: h.data, ate: h.ate || null, tipo: h.tipo },
      etapas: h.etapas.map((e) => ({ id: e.id, e: e.e, titulo: e.titulo, quando: quandoEtapa(e, base), ok: e.feito, pulavel: e.pulavel, agora: pidAgora ? e.id === pidAgora : e.agora })),
      bilhete: h.tipo === 'viagem' ? { ida: h.data, volta: h.ate || null } : null };
  }
  function cartaoDoPasso(eventos, agora, pid) {
    const todos = passosDoDia(eventos, agora), p = todos.find((x) => x.id === pid); if (!p) return null;
    const c = Object.assign({}, p, { tipo: tipoDoPasso(p) }), base = inicioDoDia(agora);
    const elo = eloDe(p.id);
    if (elo) c.ciclo = { raiz: elo.raiz, elos: ELOS.map((t, i) => ({ titulo: t, estado: i < elo.atual ? 'ok' : i === elo.atual ? 'agora' : '' })) };
    if (c.tipo === 'rotina') {
      const bloco = p.blocoNome || blocoDe(p.ms), irmaos = todos.filter((x) => x.bloco === p.bloco && x.estado !== 'passou'), i = irmaos.findIndex((x) => x.id === p.id); // mesma sequência do fio do bloco
      const de = Math.max(0, Math.min(i - 1, irmaos.length - 4));
      c.bloco = bloco; c.seq = irmaos.slice(de, de + 4).map((x) => ({ titulo: x.titulo, estado: x.id === p.id ? 'agora' : x.estado === 'feito' ? 'ok' : '' }));
    }
    if (c.tipo === 'etapa') { const h = horizonte(eventos, agora).find((x) => x.etapas.some((e) => e.id === p.id)); if (h) Object.assign(c, caraDoEvento(h, base, p.id)); }
    if (c.tipo === 'bloco') {
      const pj = CFG.projetos.find((x) => x.id === p.projeto), pr = projetos(eventos).find((x) => x.id === p.projeto);
      const semana = eventos.filter((e) => e.t === 'passo.feito' && e.pid.startsWith('pj-' + p.projeto + '-') && e.em >= inicioSemana(agora)).length;
      c.meta = { feitos: pr ? pr.feitos : 0, total: pj ? pj.meta : 0, unidade: pj ? pj.unidade : 'blocos', parou: pj ? pj.proximo : '', semana };
    }
    if (c.tipo === 'avulsa') { const cap = capturas(eventos).find((x) => 'cap-' + x.cid === p.id); c.anotado = cap ? cap.em : null; }
    return c;
  }
  function cartaoDoEvento(eventos, agora, hid) {
    const h = horizonte(eventos, agora).find((x) => x.id === hid); if (!h) return null;
    const etapaHoje = h.etapas.find((e) => e.agora);
    return Object.assign({ tipo: 'etapa', evento: true, selo: h.nome, id: 'evento-' + h.id, titulo: h.nome, area: h.area, etapaHoje: etapaHoje ? etapaHoje.id : null }, caraDoEvento(h, inicioDoDia(agora), null));
  }
  // Âncora: ida e volta no mesmo cartão. Levar e buscar, ou ir e ficar junto.
  function cartaoDaAncora(eventos, agora, id, diaMs) {
    const dia = diaMs || agora, lista = ancorasDoDia(dia, true, eventos), base = inicioDoDia(dia);
    const a = lista.find((x) => x.id === id) || lista.find((x) => x.id === id.replace(/-volta$/, '')) || lista.find((x) => x.pai === id);
    if (!a) return null;
    const raiz = a.pai ? CFG.ancoras.find((x) => x.id === a.pai) : CFG.ancoras.find((x) => x.id === a.id);
    const desloc = (a.desloc || 0) * MIN, hoje = chaveDia(dia) === chaveDia(agora);
    const c = { tipo: 'ancora', id: raiz ? raiz.id : a.id, titulo: raiz ? raiz.nome : a.nome, area: a.area, externo: a.tipo === 'compromisso', hoje };
    if (c.externo) { Object.assign(c, { inicio: a.ms, fim: a.ms + (a.dur || 60) * MIN, quem: 'Na agenda do celular', selo: 'Agenda do celular', porqueAgora: 'Veio da agenda do celular: ' + hTxt(a.ms) + '.' }); return c; }
    const ida = lista.find((x) => x.id === c.id), volta = lista.find((x) => x.id === c.id + '-volta');
    const lugar = (raiz ? raiz.curto : a.curto || a.nome).replace(/^(a|o|as|os) /, '');
    c.lugar = lugar[0].toUpperCase() + lugar.slice(1);
    c.ida = ida ? { sai: ida.ms - desloc, chega: ida.ms, min: a.desloc || 0 } : null;
    c.selo = c.lugar;
    c.porqueAgora = !c.ida ? 'Marcado na tua semana.' : c.ida.min ? 'Marcado pras ' + hTxt(c.ida.chega) + '; com ' + c.ida.min + ' min de caminho, sai às ' + hTxt(c.ida.sai) + '.' : 'Marcado pras ' + hTxt(c.ida.chega) + ' na tua semana.';
    if (volta) c.volta = { sai: volta.ms, chega: volta.ms + desloc, min: a.desloc || 0, quem: 'você' };
    else if (raiz && raiz.junto) c.volta = { sai: ida.ms + raiz.dur * MIN, chega: ida.ms + raiz.dur * MIN + desloc, min: a.desloc || 0, quem: 'você' };
    else if (raiz && raiz.volta) c.volta = { sai: null, chega: null, min: 0, quem: raiz.volta.outro || 'outra pessoa', outro: true };
    else c.volta = null;
    c.quem = raiz && raiz.junto ? 'Tu leva e fica junto' : volta ? 'Tu leva e busca' : c.volta && c.volta.outro ? 'Tu leva · ' + c.volta.quem + ' busca' : 'Tu vai';
    const marcos = [c.ida && c.ida.sai, c.ida && c.ida.chega, c.volta && c.volta.sai, c.volta && (c.volta.chega || c.volta.sai)];
    c.fase = !hoje ? 'antes' : agora < marcos[0] ? 'antes' : agora < marcos[1] ? 'ida' : !c.volta || agora < marcos[2] ? (c.volta ? 'la' : 'feito') : agora < marcos[3] ? 'volta' : 'feito';
    c.faltam = hoje && c.ida && agora < c.ida.sai ? Math.ceil((c.ida.sai - agora) / MIN) : null;
    const pk = hoje ? passosDoDia(eventos, dia).find((p) => p.kit && p.rel && p.rel.a === c.id && p.estado === 'pendente') : null;
    if (pk) { const k = kit(eventos, agora, pk.kit); c.kit = { id: pk.kit, nome: k.nome, ok: k.itens.filter((i) => i.ok).length, total: k.itens.length }; }
    return c;
  }

  // Ciclo da roupa: lavar → estender → recolher. A raiz é o timer da máquina; "Parar o ciclo" impede os próximos elos.
  const ELOS = ['Lavar', 'Estender', 'Recolher'];
  const eloDe = (pid) => pid === 'maquina' ? { raiz: null, atual: 0 } : /^estender-/.test(pid) ? { raiz: pid.slice(9), atual: 1 } : /^recolher-/.test(pid) ? { raiz: pid.slice(9), atual: 2 } : null;
  const ciclosParados = (eventos) => new Set(eventos.filter((e) => e.t === 'ciclo.cancelado').map((e) => e.raiz));

  // ===================== REGRAS (barramento) =====================
  const REGRAS = [
    function timerAcabou(eventos, agora) {
      // Um aviso por fim: se ganhou mais minutos, o novo fim toca de novo.
      const avisados = new Set(eventos.filter((e) => e.t === 'timer.acabou').map((e) => e.tid + '|' + e.em));
      return timers(eventos, agora).filter((t) => t.acabou && !avisados.has(t.tid + '|' + t.fim)).map((t) => evento('timer.acabou', t.fim, { tid: t.tid, nome: t.nome, tipo: t.tipo, sistema: true }));
    },
    function feitoDesligaTimer(eventos, agora) {
      const feitos = eventos.filter((e) => e.t === 'passo.feito' && e.em <= agora);
      if (!feitos.length) return [];
      return []; // decisão 20/12 (carretel): o Feito nunca desliga timer; o que tá no fogo segue até tocar
      return timers(eventos, agora).filter((tm) => tm.pid && !tm.solto && feitos.some((f) => f.pid === tm.pid && f.em >= tm.inicio))
        .map((tm) => evento('timer.tirado', feitos.filter((f) => f.pid === tm.pid && f.em >= tm.inicio)[0].em, { tid: tm.tid, sistema: true, porFeito: true }));
    },
    function cicloDaRoupa(eventos, agora) {
      // Só o último fim de cada máquina conta, e só se ela não voltou a rodar (+10 min no alarme).
      const criados = new Set(eventos.filter((e) => e.t === 'passo.criado').map((e) => e.passo.id)), ultimo = {};
      const rodando = new Set(timers(eventos, agora).filter((t) => !t.acabou).map((t) => t.tid));
      eventos.filter((e) => e.t === 'timer.acabou' && e.tipo === 'maquina').forEach((e) => { ultimo[e.tid] = e; });
      const parados = ciclosParados(eventos);
      return Object.values(ultimo).filter((e) => !rodando.has(e.tid) && !criados.has('estender-' + e.tid) && !parados.has(e.tid))
        .map((e) => evento('passo.criado', e.em, { sistema: true, passo: { id: 'estender-' + e.tid, titulo: 'Estender a roupa', area: 'casa', dur: 15, porque: 'Roupa em dia hoje deixa o fim de semana livre.', passo: 'só pega o cesto', par: 'um episódio da série' } }));
    },
    function cicloRecolher(eventos, agora) {
      const criados = new Set(eventos.filter((e) => e.t === 'passo.criado').map((e) => e.passo.id)), parados = ciclosParados(eventos);
      return eventos.filter((e) => e.t === 'passo.feito' && e.pid.startsWith('estender-') && !criados.has('recolher-' + e.pid.slice(9)) && !parados.has(e.pid.slice(9)))
        .map((e) => ({ e, quando: inicioDoDia(e.em) + DIA + 18 * HORA + 30 * MIN })).filter((x) => agora >= x.quando)
        .map((x) => evento('passo.criado', x.quando, { sistema: true, passo: { id: 'recolher-' + x.e.pid.slice(9), titulo: 'Recolher a roupa', area: 'casa', dur: 10, porque: 'Tá seca. Leva 4 min e o ciclo fecha.', passo: 'só pega o cesto' } }));
    },
    // "Amanhã de novo": elo do ciclo deixado hoje volta no dia seguinte, 18h30, até ser feito ou o ciclo parar.
    function cicloContinua(eventos, agora) {
      const parados = ciclosParados(eventos), criadoNoDia = new Set(eventos.filter((e) => e.t === 'passo.criado').map((e) => chaveDia(e.em) + '|' + e.passo.id));
      const modelo = {}; eventos.filter((e) => e.t === 'passo.criado').forEach((e) => { modelo[e.passo.id] = e.passo; });
      return eventos.filter((e) => e.t === 'passo.deixado' && eloDe(e.pid) && eloDe(e.pid).raiz && !parados.has(eloDe(e.pid).raiz))
        .map((e) => ({ e, quando: inicioDoDia(e.em) + DIA + 18 * HORA + 30 * MIN }))
        .filter((x) => agora >= abreDia(inicioDoDia(x.quando)) && !criadoNoDia.has(chaveDia(x.quando) + '|' + x.e.pid) && modelo[x.e.pid]) // já aparece na agenda do dia, marcado pras 18h30
        .map((x) => evento('passo.criado', x.quando, { sistema: true, passo: Object.assign({}, modelo[x.e.pid], { porque: 'Ficou de ontem. Hoje fecha.' }) }));
    },
    // Kit pronto conclui o passo do quadro que é dono desse kit (o da escola, o do trabalho na porta).
    function kitConcluiPasso(eventos) {
      const feitos = new Set(eventos.filter((e) => e.t === 'passo.feito').map((e) => chaveDia(e.em) + '|' + e.pid));
      const novos = [];
      eventos.filter((e) => e.t === 'kit.pronto').forEach((e) => {
        const prontos = new Set(eventos.filter((x) => x.t === 'kit.pronto' && x.em <= e.em && chaveDia(x.em) === chaveDia(e.em)).map((x) => x.kit));
        passosDoDia(eventos, e.em).filter((p) => (p.kits || [p.kit]).includes(e.kit) && (p.kits || [p.kit]).every((k) => prontos.has(k)) && p.estado === 'pendente' && p.origem !== 'ancora' && !feitos.has(chaveDia(e.em) + '|' + p.id)) // kit pronto não é ter levado: a ida continua
          .forEach((p) => { feitos.add(chaveDia(e.em) + '|' + p.id); novos.push(evento('passo.feito', e.em, { pid: p.id, sistema: true, porKit: true })); });
      });
      return novos;
    },
    function baseadoVirouODia(eventos, agora) {
      const b = baseados(eventos, agora).atual, desde = b && (b.continua || b.aberto);
      if (!b || agora < desde || chaveDia(desde) === chaveDia(agora)) return [];
      return [evento('baseado.fechado', abreDia(inicioDoDia(desde) + DIA) - MIN, { bid: b.bid, inferido: true, sistema: true })];
    }
  ];
  function rodarRegras(eventos, agora) {
    let novos = [], rodada;
    do { rodada = []; REGRAS.forEach((r) => { rodada = rodada.concat(r(eventos.concat(novos), agora)); }); novos = novos.concat(rodada); } while (rodada.length);
    return novos;
  }

  // Quanto ele ficou numa reunião, até a hora em que saiu (sem as pausas). Zero: não contou.
  function ficou(eventos, pid, sai) { let a = 0, c = null; validos(eventos).filter((e) => e.pid === pid && e.em <= sai).sort((x, y) => x.em - y.em).forEach((e) => { if (e.t === 'passo.comecou' || e.t === 'passo.retomado') { if (c === null) c = e.em; } else if (e.t === 'passo.pausado' && c !== null) { a += e.em - c; c = null; } }); return a + (c !== null ? sai - c : 0); }
  const api = { ficou, fimDaReu, reunioes, naFrente, ultimoUso, reparos, registroAcertado, feriado, proxFeriado, pascoa, folgaTira, saiNaFolga, abreDia, blocoDeAgora, trocaDoDia, recolhida, periodos, diasDePeriodo, ancoraNoDia, areaPausada, ativas, quadroDoAgora, fioDoBloco, blocoDaHora, fioDaAncora, lembretesDoDia, noHorizonte, adiante, semanaDe, TEMPLATES, KITS_PADRAO, kitDoEvento, foraDoDia, proximoDiaQueCabe, vidaDe, efeitosDoFeito, eloDe, metasDoPasso, temEtiqueta, itensDoDia, cartaoDoPasso, cartaoDoEvento, cartaoDaAncora, blocoDe, resumoDoDia, registrosRecentes, modeloDe, contexto, MIN, HORA, DIA, NOME_MODELO, NOME_DIA, etapasPadrao, temposReais, tempoReal, aindaImporta, porta, padrao, config, hm, inicioDoDia, inicioSemana, chaveDia, diaSemana, fmtHora, evento, energia, energiaPrevista, previaAmanha,
    diaDe, ancorasDoDia, excecoes, notasDoDia, passosDoDia, proximaAncora, opcaoAdiar, agoraEProximo, timers, kit, baseados, capturas, lerCaptura, lerTexto, noRadar, recomeco, modoManha, emDescanso,
    nomesDaCasa, registrosUltimo, horizonte, projetos, missoes, carga, estatisticas, revisao, widget, resumoTerapia, rodarRegras };
  // Porta de entrada: cada função que recebe eventos passa a enxergar só os válidos (índice = posição do argumento).
  const ENTRADA = { trocaDoDia: 0, periodos: 0, energia: 0, energiaPrevista: 0, previaAmanha: 0, excecoes: 0, notasDoDia: 0, passosDoDia: 0, agoraEProximo: 0, timers: 0, kit: 0, baseados: 0,
    capturas: 0, recomeco: 0, modoManha: 0, horizonte: 0, projetos: 0, missoes: 0, carga: 0, estatisticas: 0, revisao: 0, widget: 0, resumoTerapia: 0,
    registrosUltimo: 0, rodarRegras: 0, contexto: 0, modeloDe: 0, resumoDoDia: 0, registrosRecentes: 0, registroAcertado: 0, reparos: 0, cartaoDoPasso: 0, cartaoDoEvento: 0, itensDoDia: 0, cartaoDaAncora: 0, ativas: 0, efeitosDoFeito: 0, quadroDoAgora: 0, fioDoBloco: 0, fioDaAncora: 0, noHorizonte: 0, adiante: 0, semanaDe: 0, foraDoDia: 0, proximoDiaQueCabe: 0, temposReais: 0, tempoReal: 0, aindaImporta: 0, porta: 0, ancorasDoDia: 2, proximaAncora: 1, opcaoAdiar: 2 };
  Object.entries(ENTRADA).forEach(([nome, i]) => { const f = api[nome]; api[nome] = function () { const a = Array.from(arguments); a[i] = validos(a[i]); return f.apply(null, a); }; });
  api.validos = validos;
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.Motor = api;
})(typeof window !== 'undefined' ? window : globalThis);

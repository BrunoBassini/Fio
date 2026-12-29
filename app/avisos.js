/* fio — o que o app do celular precisa saber pra te chamar com a tela bloqueada.
   Só lê o motor e devolve uma lista pronta: as fotos dos próximos dias (pro fio do topo) e o que toca, com hora, texto e botões.
   O celular não decide nada: ele toca o que tá aqui e devolve o que tu respondeu (telas.js, "O fio no celular"). */
(function (raiz) {
  const MIN = 60000, DIAS = 8, MAX = 160;
  const corta = (s, n) => { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).replace(/[\s,.;:]+$/, '') + '…' : s; };
  const minus = (s) => (/^\p{Lu}{2}/u.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
  const juntaE = (l) => (l.length > 1 ? l.slice(0, -1).join(', ') + ' e ' + l[l.length - 1] : l[0] || '');
  // Como o fio do topo fala: [título, texto]. O celular só preenche: {N} nome, {n} nome em minúscula, {h} hora, {ate} até quando, {m} quantos minutos faltam, {dep} o que vem depois.
  const FALA = { vem: ['{N}, {h}', 'próxima foto no fio{dep}'], vemSem: ['{N}', 'próxima foto no fio{dep}'], agora: ['{N}', 'o novelo tá aqui{dep}'], chega: ['{N}', 'o novelo tá aqui. o fio fica roxo até {ate}'],
    sair: ['{N}: sai às {h}', 'fio esticado até lá{dep}'], bora: ['Bora: {N}', 'sai às {h}, o fio vai contigo{dep}'], reuniao: ['{N}', 'rolando até {ate}{dep}'], fimdia: ['fio enrolado por hoje.', 'amanhã começa com {n}, {h}'], fimdiaSo: ['fio enrolado por hoje.', 'agora descansa.'], rola: ['{N}', 'fio roxo até {ate}{dep}'], ultima: ['', 'última foto de hoje. depois é só enrolar o fio'], quente: ['{N}', '{m} min pra sair{dep}'], firme: ['{N}', '{m} min pra começar{dep}'], anota: ['Anota aí', 'o que não dá pra esquecer?'], guardou: ['no cesto: {N}', 'guardado no cesto'], conta: ['{N}', 'contando desde {i}{m}{dep}'], voltou: ['{N}', 'contando{m}{dep}'], tem: [', até {ate}', ', de {m} min'], passou: ['{N}', 'passou dos {m} min. terminou?'], deu: ['{N}', 'deu {m} min. terminou?'], pausa: ['{N}', 'parou em {m}{dep}'], acabou: ['{N}', 'deu a hora. acabou?'], fundo: ['', '. em {n} até {ate}'], fogo: ['', 'no fogo: tira às {h}'], dep: ['', '. depois, {n} às {h}'], depSem: ['', '. depois, {n}'] };
  // Só respira (116): enquanto ele tá na rede, o topo é a rede. Aqui sai pronto o que muda de tempo em tempo: a frase, o balanço (b), o passarinho (a), a noite (n), onde tá o sol ou a lua (v) e o quanto o fio esticou (e).
  // r: { ate, tx, roxo, frases(ms), ceu(ms) → [noite, onde] }
  const REDE_MUDA = 10 * MIN, REDE_ESTICA = 5 * MIN, BALANCO = [-0.55, 0.35, -0.15, 0.6, -0.35, 0.2];
  function redeDoTopo(r, agora) {
    if (!r || !(r.ate > agora)) return null; const fim = r.ate - REDE_ESTICA, l = []; let foi = '';
    for (let k = Math.floor(agora / REDE_MUDA); agora < fim && k * REDE_MUDA < fim && l.length < 100; k++) {
      const em = k * REDE_MUDA, fr = r.frases(em).filter((s) => s.length <= 27), [n, v] = r.ceu(em); let i = k % fr.length; if (fr[i] === foi) i = (i + 1) % fr.length; foi = fr[i];
      l.push({ em, ti: foi, b: BALANCO[k % BALANCO.length], v: Math.round(v * 100) / 100, ...(n ? { n: 1 } : k % 3 === 1 ? { a: k % 2 ? 1 : -1 } : {}) }); }
    const [n, v] = r.ceu(fim); l.push({ em: fim, ti: 'o fio já tá esticando.', b: 0.1, v: Math.round(v * 100) / 100, e: 0.75, ...(n ? { n: 1 } : {}) });
    return { ate: r.ate, tx: corta(r.tx, 60), ch: r.ch || 'respira', ...(r.roxo ? { roxo: true } : {}), l };
  }
  // Os 5 minutinhos do "só começar", e o que vem se ele seguir.
  const CINCO = { tx: 'foram 5 minutinhos. segue?', bts: [{ a: 'sigo', t: 'Sigo' }, { a: 'paro', t: 'Paro por aqui' }] }, FIM = (n) => ({ tx: 'deu ' + n + ' min. terminou?', bts: [{ a: 'fiz', t: 'Fiz' }, { a: 'maisTempo', t: 'Mais 10' }] });
  const cinco = (dur) => Object.assign({ min: 5, t: 'fim' }, CINCO, { seg: { sigo: Object.assign({ min: Math.max(5, dur - 5), t: 'fim' }, FIM(Math.max(10, dur))) } });
  // x: { emoji(p), cor(area), nome(titulo), hora(ms), temHora(p), per(pid), feriado(ms) → null ou { txt, ids } quando o dia é feriado e tu ainda não disse se é de folga }
  function plano(M, eventos, cfg, agora, x) {
    const base = M.inicioDoDia(agora), av = cfg.avisos || {}, lim = av.limite || 8, antes = av.transicao === false ? 0 : 5, fotos = [], avisos = [], ativas = M.ativas(eventos, agora);
    for (let n = 0; n < DIAS; n++) {
      const d0 = base + n * M.DIA, ref = n ? d0 + 12 * M.HORA : agora, dia = M.chaveDia(ref), ancs = M.ancorasDoDia(ref, false, eventos), doDia = [], fer = (x.feriado && x.feriado(ref)) || null;
      const pers = new Map(M.periodos(eventos, ref, x.pers()).map((j) => [j.id, j]));
      const ps = M.passosDoDia(eventos, ref), temKit = new Set(ps.filter((p) => /-kit$/.test(p.id)).map((p) => p.id.slice(0, -4)));
      ps.forEach((p) => {
        if (!p.ms || p.reuniao) return; /* reunião quem pendura no topo é o celular, que lê a agenda com o app fechado */ const kit = /-kit$/.test(p.id), anc = ancs.find((a) => a.id === (kit ? p.id.slice(0, -4) : p.id)) || null, per = !kit && pers.has(p.id) ? pers.get(p.id) : null, toque = !!per && per.comToque;
        const estado = !n && toque && !per.encerrado && per.comecou ? 'rolando' : per && per.encerrado ? (per.deixado ? 'deixado' : 'ok') : p.estado === 'feito' ? 'ok' : p.estado === 'deixado' ? 'deixado' : 'vem';
        const nome = corta(x.nome(kit && anc ? anc.nome : p.titulo), 40), saida = anc ? anc.ms - (anc.desloc || 0) * MIN : p.ms, longe = !!(anc && anc.desloc);
        const comHora = kit || x.temHora(p), dono = kit ? p.id.slice(0, -4) : p.id, noFer = !!fer && estado === 'vem' && fer.ids.has(dono), f = { p: p.id, d: dia, em: p.ms, ate: per ? per.fim : p.fim || p.ms + 60 * MIN, e: x.emoji(kit && anc ? { titulo: anc.nome, area: p.area, emoji: anc.emoji } : p), c: x.cor(p.area), n: nome, h: comHora ? x.hora(kit ? saida : p.ms) : '', t: per ? 'per' : kit ? 'sair' : 'foto', s: estado };
        if (kit) f.dono = p.id.slice(0, -4); if (per && !toque) f.so = true; { const a = ativas.find((y) => y.pid === p.id); // ativa (130): cr é de onde o relógio conta; pau, onde ele parou; fim, o aviso de quando der o tempo
          if (a && dia === M.chaveDia(agora)) { if (a.pausada) { f.pau = a.acum; if (p.desde) f.des = p.desde; } else { f.at = true; f.cr = a.desde - a.acum; if (a.acum) f.vol = true; } f.pl = Math.round(a.plano / MIN); if (a.ini && a.ini < f.em) f.em = a.ini; /* começou antes da hora dela (131): já é o agora */ } }
        f.bt = per ? (estado === 'rolando' || !toque ? { a: 'fechei', t: 'Fechei' } : { a: 'comecei', t: longe ? 'Cheguei' : 'Comecei' }) : kit ? { a: 'fiz', t: 'Saí' } : { a: 'fiz', t: 'Fiz' };
        // Reta final no topo (125): 20 min antes de sair (ou do que "não pode esperar") o fio esquenta, sem som. q: quando esquenta; sai: a hora que não espera; bq: o botão enquanto tá quente.
        if (estado === 'vem' && comHora && !noFer && !p.saiu) { const anda = kit || (longe && !temKit.has(p.id) && !(p.idaVolta && p.idaVolta.perna === 'volta')), alvo = anda ? (p.adiamentos && !per ? p.ms : saida) : p.firme && !temKit.has(p.id) ? p.ms : 0;
          if (alvo) { f.q = alvo - 20 * MIN; f.sai = alvo; if (anda) f.bq = { a: per ? 'saiu' : 'fiz', t: 'Saí' }; else f.firme = true; } }
        fotos.push(f); if (noFer) f.n = corta(nome, 26) + ' (é feriado)';
        const poe = (em, tipo, ti, tx, bts, mais) => { const a = Object.assign({ id: [tipo, p.id, dia, em].join('|'), em, t: tipo, p: p.id, d: dia, e: f.e, c: f.c, n: nome, ti, tx: corta(tx, 90), bts, ess: !!p.essencial }, mais || {});
          if (noFer && tipo !== 'perfim') { const vai = bts[0].t === 'Saí' ? { a: kit && pers.has(dono) ? 'saiu' : bts[0].a, t: 'Tô indo' } : bts[0]; // feriado sem resposta: em vez de mandar pro trabalho, pergunta. O "Folga" usa o fechei, que o celular já conhece
            Object.assign(a, { id: ['feriado', p.id, dia].join('|'), p: kit && pers.has(dono) ? dono : p.id, tx: fer.txt, bts: [{ a: 'fechei', t: 'Folga' }, vai], ess: true, fer: true }); } doDia.push(a); };
        const DEZ = { a: 'mais10', t: '+10 min' };
        if (per && toque) { // fim do período: só toca se ele começou
          if (!per.encerrado) poe(per.fim, 'perfim', nome, 'o roxo vinha até ' + x.hora(per.fim) + '. fechou?', [{ a: 'fechei', t: 'Fechei' }, { a: 'mais30', t: 'Fico mais 30' }], estado === 'rolando' ? { ess: true } : { ess: true, ex: p.id }); }
        if (estado !== 'vem' || !comHora) return; // já respondeu, ou não tem hora marcada: não toca
        if (kit) { const itens = (p.kits || [p.kit]).filter((k) => cfg.kits[k]).flatMap((k) => M.kit(eventos, ref, k).itens), falta = itens.filter((i) => !i.ok).map((i) => minus(x.nome(i.nome)));
          poe(p.ms, 'sair', nome, 'bora, sai às ' + x.hora(saida) + (falta.length ? '. ' + (falta.length === itens.length ? 'leva ' : 'falta ') + juntaE(falta.length > 4 ? falta.slice(0, 4).concat('mais ' + (falta.length - 4)) : falta) : itens.length ? '. tudo separado' : ''), [{ a: 'fiz', t: 'Saí' }, DEZ]); return; }
        if (per && !toque) return; // começa sozinho: não tem o que responder
        if (per) { if (longe && !temKit.has(p.id) && !p.saiu && !p.adiamentos) poe(saida - antes * MIN, 'sair', nome, 'bora, sai às ' + x.hora(saida), [{ a: 'saiu', t: 'Saí' }, DEZ]);
          poe(p.ms, 'comeca', nome, (longe ? 'chegou? ' : '') + 'o fio fica roxo até ' + x.hora(per.fim), [f.bt, DEZ]); return; }
        if (p.origem === 'ancora') { if (temKit.has(p.id)) return; // a Hora de sair já chamou
          poe(p.adiamentos ? p.ms : saida - (longe || p.idaVolta ? antes : 0) * MIN, longe || p.idaVolta ? 'sair' : 'foto', nome, longe ? 'bora, sai às ' + x.hora(saida) : p.idaVolta && antes && !p.adiamentos ? 'próxima foto no fio, às ' + x.hora(p.ms) : 'chegou a vez dela no fio', [{ a: 'fiz', t: longe ? 'Saí' : 'Fiz' }, DEZ]); return; }
        // Só começar (125): depois de dois +10, o aviso diminui a coisa. O celular troca sozinho (d2) e sabe o que perguntar depois (seg), mesmo com o app fechado.
        const d2 = { tx: corta(p.passo ? (/^só\s/i.test(p.passo) ? '' : 'só ') + minus(p.passo) : 'só 5 minutinhos?', 90), bts: [{ a: 'soComeco', t: 'Só começar' }, p.essencial ? DEZ : { a: 'hojeNao', t: 'Hoje não' }], seg: { soComeco: cinco(p.dur || 15) } }, ja = (p.adiamentos || 0) >= 2 && !x.antigo; // x.antigo: o app instalado é de antes da 1.38 e não saberia o que fazer com esses botões
        poe(p.ms, 'foto', nome, ja ? d2.tx : p.porque || (p.passo ? 'primeiro passo: ' + p.passo : 'chegou a vez dela no fio'), ja ? d2.bts : [{ a: 'fiz', t: 'Fiz' }, DEZ], x.antigo ? {} : ja ? { ad: p.adiamentos, seg: d2.seg } : { ad: p.adiamentos || 0, d2 });
      });
      M.lembretesDoDia(ref).filter((l) => l.hora && !l.vou && !M.areaPausada(l.area, d0)).forEach((l) => { const em = d0 + M.hm(l.hora) * MIN; // lembrete não tem Feito: só avisa
        doDia.push({ id: ['lembrete', l.id, dia, em].join('|'), em, t: 'lembrete', p: 'lem-' + l.id, d: dia, e: x.emoji({ titulo: l.texto, area: l.area }), c: x.cor(l.area), n: corta(x.nome(l.texto), 40), ti: corta(x.nome(l.texto), 60), tx: 'bilhete no fio, ' + x.hora(em), bts: [{ a: 'vi', t: 'Vi' }], ess: true }); });
      let k = 0, ferFoi = false; doDia.sort((a, b) => a.em - b.em).forEach((a) => { if (a.fer) { delete a.fer; if (ferFoi) return; ferFoi = true; } // no feriado pergunta uma vez só: o resto do trabalho fica quieto
        const conta = a.ess || k < lim; if (!conta) return; k++; delete a.ess; if (a.em > agora) avisos.push(a); }); // o limite do dia vale; essencial, sair e lembrete chamam sempre
    }
    ativas.filter((a) => (a.so ? a.so * MIN : a.plano) > a.decorrido).forEach((a) => { const f = fotos.find((y) => y.p === a.pid && y.d === M.chaveDia(agora)); if (!f) return; const em = agora + (a.so ? a.so * MIN : a.plano) - a.decorrido, poe = (x) => { f.fim = Object.assign({}, x, { id: ['fim', a.pid, f.d].join('|'), falta: a.so ? a.so * MIN : a.plano }); delete f.fim.em; if (!a.pausada) avisos.push(x); };
      if (a.so) { const c = cinco(Math.round(a.plano / MIN)); poe({ id: ['cinco', a.pid, f.d, Math.round(em / MIN)].join('|'), em, t: 'fim', p: a.pid, d: f.d, e: f.e, c: f.c, n: f.n, ti: f.n, tx: c.tx, bts: c.bts, seg: c.seg }); return; }
      poe({ id: ['fim', a.pid, f.d, Math.round(em / MIN)].join('|'), em, t: 'fim', p: a.pid, d: f.d, e: f.e, c: f.c, n: f.n, ti: f.n, tx: 'deu ' + Math.round(a.plano / MIN) + ' min. terminou?', bts: [{ a: 'fiz', t: 'Fiz' }, { a: 'maisTempo', t: 'Mais 10' }] }); });
    M.timers(eventos, agora).filter((y) => !y.pausado && !y.acabou).forEach((y) => avisos.push({ id: ['timer', y.tid, y.fim].join('|'), em: y.fim, t: 'timer', p: 'timer-' + y.tid, d: M.chaveDia(agora), tid: y.tid, e: x.emoji({ titulo: y.nome }) || '', c: y.tipo === 'cozinha' ? '#E0805C' : '#8FA6D9', n: corta(x.nome(y.nome), 40), ti: corta(x.nome(y.nome), 40) + ' pronto', tx: y.tipo === 'cozinha' ? 'tira do fogo' : 'acabou agora', bts: [{ a: 'tirei', t: y.tipo === 'cozinha' ? 'Tirei' : 'Ok' }], ...(y.tipo === 'cozinha' ? { fogo: true } : {}) }));
    avisos.sort((a, b) => a.em - b.em);
    return { v: 1, topo: av.topo !== false, fala: FALA, tocando: M.timers(eventos, agora).filter((y) => y.acabou).map((y) => y.tid), fotos: fotos.sort((a, b) => a.em - b.em), avisos: avisos.slice(0, MAX) };
  }
  const api = { plano, redeDoTopo };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else raiz.FioAvisos = api;
})(typeof window !== 'undefined' ? window : globalThis);
// Dentro do app do Android faltam três coisas que o navegador tem: copiar, ler em voz alta e segurar a tela acesa. O celular faz no lugar.
if (typeof window !== 'undefined' && window.FioApp) (function (A) {
  const poe = (o, k, v) => { try { Object.defineProperty(o, k, { value: v, configurable: true }); } catch (e) {} };
  poe(navigator, 'clipboard', { writeText: (t) => { A.copia(String(t)); return Promise.resolve(); } });
  if (!window.speechSynthesis) { window.SpeechSynthesisUtterance = function (t) { this.text = t; }; poe(window, 'speechSynthesis', { cancel() {}, speak(u) { A.fala(String(u.text)); } }); }
  if (!navigator.wakeLock) poe(navigator, 'wakeLock', { request: () => { A.segura(true); return Promise.resolve({ release: () => { A.segura(false); return Promise.resolve(); }, addEventListener() {} }); } });
})(window.FioApp);

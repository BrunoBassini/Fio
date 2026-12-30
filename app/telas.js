/* fio — telas do protótipo (consome o Novelo DS). Só lê seleções do motor e dispara eventos; nenhuma regra de negócio mora aqui. */
{
const M = window.Motor, MIN = M.MIN, DIA = M.DIA, CHAVE = 'fio.prototipo.v1', CHAVE_VELHA = 'ancora.prototipo.v1';
// Custo que não cresce com o uso: o dia é calculado uma vez por minuto (e de novo só quando algo muda), não a cada segundo.
// Vale pra passosDoDia com o histórico do app; a chave muda com o minuto, com um evento novo e com qualquer mudança de configuração.
let CFG_VER = 0;
(() => { const cfg0 = M.config; M.config = function (c) { if (c) CFG_VER++; return cfg0.apply(null, arguments); };
  const orig = M.passosDoDia, cache = new Map();
  M.passosDoDia = function (ev, ag, opts) { let doApp = false; try { doApp = !opts && ev === S.eventos; } catch (e) {} if (!doApp) return orig.apply(null, arguments);
    const k = Math.floor(ag / 60000) + '|' + ev.length + '|' + (ev.length ? ev[ev.length - 1].id : '') + '|' + CFG_VER;
    let r = cache.get(k); if (!r) { if (cache.size > 400) cache.clear(); r = orig(ev, ag); cache.set(k, r); } return r.slice(); };
})();
const CHAVE_REAL = 'fio.prototipo.real';
try { if (!localStorage.getItem(CHAVE) && localStorage.getItem(CHAVE_VELHA)) localStorage.setItem(CHAVE, localStorage.getItem(CHAVE_VELHA)); if (!localStorage.getItem(CHAVE_REAL) && localStorage.getItem('ancora.prototipo.real')) localStorage.setItem(CHAVE_REAL, localStorage.getItem('ancora.prototipo.real')); } catch (e) {} // dados de quando o app se chamava Âncora
const TESTE = /[?&]teste=1/.test(location.search); // testes automáticos e quem quer simular dia e hora
const t0 = (d, h, m) => new Date(2026, 11, d, h, m).getTime();
const semHtml = (s) => String(s).replace(/&(amp|lt|gt|quot|#39);/g, (x) => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" })[x]); // o contrário do esc
const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const vibrar = (p) => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
// As áreas de partida. Dieta, Metas e Projetos eram as antigas: o que ainda vier com elas aparece como Pessoal.
// Áreas: você cria, renomeia, pinta e pausa (férias). AREAS é só o mapa id → nome, refeito a cada mudança.
const AREAS_PADRAO = [['familia', 'Família', 'sol'], ['trabalho', 'Trabalho', 'azul'], ['casa', 'Casa', 'caramelo'], ['lazer', 'Lazer', 'ceu'], ['pessoal', 'Pessoal', 'verde'], ['dieta', 'Dieta', 'rosa'], ['projetos', 'Projetos', 'turquesa']];
// Paleta do Novelo: o valor de cada cor mora no tokens.css (escuro e claro). Aqui só o id e o nome.
// Sem cor que já quer dizer outra coisa no app: lima = agora, laranja = sair/fogo, roxo = período. (roxo e lilás saíram)
const PALETA = [['manteiga', 'Manteiga'], ['sol', 'Sol'], ['mostarda', 'Mostarda'], ['caramelo', 'Caramelo'], ['pessego', 'Pêssego'], ['salmao', 'Salmão'], ['rosa', 'Rosa'], ['blush', 'Algodão-doce'], ['framboesa', 'Framboesa'], ['ameixa', 'Ameixa'], ['terra', 'Terra'], ['areia', 'Areia'], ['grafite', 'Grafite'], ['ardosia', 'Ardósia'], ['jeans', 'Jeans'], ['azul', 'Azul'], ['ceu', 'Céu'], ['gelo', 'Gelo'], ['petroleo', 'Petróleo'], ['turquesa', 'Turquesa'], ['menta', 'Menta'], ['verde', 'Verde'], ['pinho', 'Pinho'], ['salvia', 'Sálvia']]; // pastel fosco; limão, roxo e terracota são do app e não entram
const COR_QUE_SAIU = { roxo: 'ardosia', lilas: 'framboesa' };
const COR_ANTIGA = { familia: 'sol', trabalho: 'azul', casa: 'caramelo', dieta: 'verde', metas: 'ardosia', projetos: 'turquesa', rosa: 'rosa', areia: 'areia' };
const corOk = (c) => (PALETA.some((x) => x[0] === c) ? c : 'areia');
const corLivre = () => { const usadas = (S.cfg.areas || []).map((a) => a.cor); return ['sol', 'azul', 'rosa', 'turquesa', 'salmao', 'menta', 'ameixa', 'mostarda', 'gelo', 'pinho', 'blush', 'jeans', 'terra', 'manteiga', 'ceu', 'framboesa', 'caramelo', 'verde', 'pessego', 'petroleo', 'ardosia', 'salvia', 'areia', 'grafite'].find((k) => !usadas.includes(k)) || PALETA[0][0]; }; // a primeira livre, já numa ordem em que vizinhas não se parecem
const ICONES_AREA = ['👧', '🏫', '💼', '🏠', '🍳', '🧘', '🏃', '📚', '🎨', '🛒', '💊', '🐶', '🌱', '✈️', '🎮', '💰'];
let AREAS = {};
const NOME_AREA = { metas: 'Pessoal' }; // completado com as áreas em syncAreas()
// Emoji do nome. O teclado do celular também vale: emoji no começo do nome é usado. Inclui bandeira (🇧🇷) e número (1️⃣).
const UM_EMOJI = '(?:\\p{Regional_Indicator}{2}|[0-9#*]\\uFE0F?\\u20E3|\\p{Extended_Pictographic}(?:\\uFE0F|\\p{Emoji_Modifier}|\\u200D\\p{Extended_Pictographic}|[\\u{E0020}-\\u{E007F}])*)';
const RE_TIRA = new RegExp('^\\s*(?:' + UM_EMOJI + '\\s*)+', 'u'), RE_PEGA = new RegExp('^\\s*(' + UM_EMOJI + ')', 'u');
const semNenhumEmoji = (s) => String(s || '').replace(new RegExp(UM_EMOJI, 'gu'), '').replace(/\s+/g, ' ').trim();
const tiraEmoji = (s) => String(s).replace(RE_TIRA, '');
const pegaEmoji = (s) => { const m = String(s || '').match(RE_PEGA); return m ? m[1] : ''; };
const botaoEmoji = (titulo) => `<button type="button" class="emoji-btn" data-emojis aria-haspopup="dialog" aria-label="Escolher um emoji (opcional)">${pegaEmoji(titulo) || '<span aria-hidden="true">☺︎</span><span class="emoji-mais">+</span>'}</button>`;
// ---------- Todos os emojis ----------
// A lista inteira (app/emojis.js) só carrega quando alguém abre a folha. Mora fora do #camada: a tela pode redesenhar por baixo sem fechar nem piscar.
const EMO = { lista: null, inp: null, foco: null }, TONS = ['', '\u{1F3FB}', '\u{1F3FC}', '\u{1F3FD}', '\u{1F3FE}', '\u{1F3FF}'], emoTxt = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const comTom = (x) => { const n = S.tomPele | 0; if (!x.pele || !n) return x.e; const c = [...x.e]; return c[0] + TONS[n] + c.slice(1).filter((k, i) => !(i === 0 && k === '\uFE0F')).join(''); };
function emojiAparece(e) { // o celular tem esse desenho? (emoji novo em celular antigo vira quadradinho)
  try { const c = document.createElement('canvas'); c.width = c.height = 24; const x = c.getContext('2d', { willReadFrequently: true }); x.font = '18px sans-serif'; x.fillStyle = '#000'; x.fillText(e, 0, 19); const d = x.getImageData(0, 0, 24, 24).data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 40 && (Math.abs(d[i] - d[i + 1]) > 12 || Math.abs(d[i + 1] - d[i + 2]) > 12)) return true; } catch (e2) { return true; } return false; }
function emojisCarrega() {
  const le = () => { if (EMO.lista || !window.FIO_EMOJIS) return; const vale = {}; EMO.lista = window.FIO_EMOJIS.map(([nome, txt]) => ({ nome, es: txt.split('\n').map((l) => { let [e, n, p] = l.split('|'); const pele = n[0] === '~'; if (pele) n = n.slice(1); const v = /^\^(\d+) /.exec(n); if (v) { n = n.slice(v[0].length); if (!(v[1] in vale)) vale[v[1]] = emojiAparece(e); if (!vale[v[1]]) return null; } return { e, n, pele, b: ' ' + emoTxt(n) + ' ' + p }; }).filter(Boolean) })); };
  le(); if (EMO.lista) return Promise.resolve();
  return EMO.vem || (EMO.vem = new Promise((ok, nao) => { const s = document.createElement('script'); s.src = 'app/emojis.js'; s.onload = () => { le(); ok(); }; s.onerror = () => { EMO.vem = null; s.remove(); nao(); }; document.head.appendChild(s); }));
}
const emojiProcura = (q) => { const ps = emoTxt(q).split(/[\s-]+/).filter(Boolean), out = []; EMO.lista.forEach((g) => g.es.forEach((x) => { if (ps.every((w) => x.b.includes(' ' + w))) out.push([x.b.startsWith(' ' + ps[0]) ? 0 : 1, x]); })); return out.sort((a, b) => a[0] - b[0]).map((y) => y[1]); };
const emojiBt = (x) => `<button type="button" class="emoji-op" data-emoji="${comTom(x)}" title="${esc(x.n)}" aria-label="${esc(x.n)}">${comTom(x)}</button>`;
function emojisCorpo() {
  const f = $('emoji-folha'); if (!f || !EMO.lista) return; const q = f.querySelector('#emo-busca').value.trim(), corpo = f.querySelector('.emoji-corpo'), dele = pegaEmoji(q), us = (S.emojisUsados || []).slice(0, 16);
  if (q) { const r = dele ? [] : emojiProcura(q); corpo.innerHTML = dele ? `<div class="emoji-linha">${emojiBt({ e: dele, n: 'usar este' })}</div>` : r.length ? `<div class="emoji-linha">${r.slice(0, 240).map(emojiBt).join('')}</div>` : `<p class="nv-fala muted emoji-nada">não achei “${esc(q)}”. tenta outra palavra, ou usa o emoji do teclado do celular aqui mesmo.</p>`; }
  else corpo.innerHTML = (us.length ? `<h3 id="emo-g-u">Os teus</h3><div class="emoji-linha">${us.map((e) => emojiBt({ e, n: e })).join('')}</div>` : '') + EMO.lista.map((g, i) => `<section class="emoji-secao" style="--n:${Math.ceil(g.es.length / 7)}"><h3 id="emo-g-${i}">${esc(g.nome)}</h3><div class="emoji-linha">${g.es.map(emojiBt).join('')}</div></section>`).join('');
  corpo.scrollTop = 0; f.querySelector('.emoji-abas').hidden = !!q; f.querySelector('.emoji-tons').hidden = !!dele;
}
const ABAS_EMO = ['😀', '👋', '🐶', '🍎', '🚗', '⚽', '💡', '❤️', '🏁'];
function emojisAbre(inp, fn) {
  emojisFecha(); EMO.inp = inp; EMO.fn = fn || null; EMO.foco = document.activeElement;
  const d = document.createElement('div'); d.id = 'emoji-folha'; d.className = 'veu nv-veu'; d.innerHTML = `<div class="folha nv-folha emoji-caixa" role="dialog" aria-label="Escolher um emoji">
    <div class="emoji-topo"><label class="sr" for="emo-busca">Procurar emoji</label><input class="campo" id="emo-busca" type="search" autocomplete="off" enterkeyhint="search" placeholder="procura: louça, dentista, viagem…"><button type="button" class="ic-btn" data-emo="fecha" aria-label="Fechar">✕</button></div>
    <div class="emoji-abas" role="group" aria-label="Grupos">${ABAS_EMO.map((e, i) => `<button type="button" data-emo="aba" data-i="${i}">${e}</button>`).join('')}</div>
    <div class="emoji-corpo" tabindex="-1"><p class="nv-fala muted emoji-nada">trazendo todos…</p></div>
    <div class="emoji-pe"><div class="emoji-tons" role="group" aria-label="Cor de pele">${TONS.map((t, i) => `<button type="button" data-emo="tom" data-i="${i}" aria-pressed="${(S.tomPele | 0) === i}" aria-label="${['Amarelo', 'Pele clara', 'Pele morena clara', 'Pele morena', 'Pele morena escura', 'Pele escura'][i]}">✋${t}</button>`).join('')}</div><button type="button" class="link" data-emoji="">sem emoji</button></div></div>`;
  document.body.appendChild(d); d.querySelector('#emo-busca').addEventListener('input', emojisCorpo);
  d.addEventListener('click', (ev) => { ev.stopPropagation(); if (ev.target === d) { emojisFecha(); return; } const b = ev.target.closest('button'); if (!b) return;
    if ('emoji' in b.dataset) { const e = b.dataset.emoji, i = EMO.inp, fn = EMO.fn; if (e) { S.emojisUsados = [e].concat((S.emojisUsados || []).filter((x) => x !== e)).slice(0, 24); salvar(); } vibrar(6); emojisFecha(); if (fn) fn(e); else if (i && i.isConnected) { i.value = (e ? e + ' ' : '') + tiraEmoji(i.value); i.dispatchEvent(new Event('input', { bubbles: true })); const bt = i.parentElement.querySelector('[data-emojis]') || document.querySelector('[data-emojis]'); if (bt && bt.isConnected) bt.outerHTML = botaoEmoji(i.value); } return; }
    if (b.dataset.emo === 'fecha') emojisFecha(); else if (b.dataset.emo === 'aba') { const h = $('emo-g-' + b.dataset.i), c = d.querySelector('.emoji-corpo'); let vez = 0; const vai = () => { if (!h || !h.isConnected) return; c.scrollTop += h.parentElement.getBoundingClientRect().top - c.getBoundingClientRect().top; if (++vez < 4) requestAnimationFrame(vai); }; vai(); } else if (b.dataset.emo === 'tom') { S.tomPele = +b.dataset.i; salvar(); const y = d.querySelector('.emoji-corpo').scrollTop; d.querySelectorAll('.emoji-tons button').forEach((x) => x.setAttribute('aria-pressed', x === b)); emojisCorpo(); d.querySelector('.emoji-corpo').scrollTop = y; } });
  emojisCarrega().then(emojisCorpo, () => { const c = d.querySelector('.emoji-corpo'); if (c) c.innerHTML = '<p class="nv-fala muted emoji-nada">não consegui trazer a lista agora. dá pra usar o emoji do teclado do celular na busca, aqui em cima.</p>'; });
  setTimeout(acertaHist, 0);
}
function emojisFecha() { const d = $('emoji-folha'); if (!d) return false; d.remove(); if (EMO.foco && EMO.foco.isConnected) try { EMO.foco.focus({ preventScroll: true }); } catch (e) {} setTimeout(acertaHist, 0); return true; }
const LETRA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'], ORDEM = [1, 2, 3, 4, 5, 6, 0];
const SETA = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink-muted)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

// ---------- Estado ----------
function novo() {
  return { v: 2, cfg: M.padrao(), pronto: false,
    eventos: TESTE ? [M.evento('energia.definida', t0(8, 6, 30), { nivel: 'ok' }), M.evento('passo.feito', t0(8, 6, 42), { pid: (M.padrao().passos[0] || {}).id }), M.evento('passo.feito', t0(8, 7, 5), { pid: 'banho' })].filter((e) => e.t !== 'passo.feito' || e.pid) : [], // o exemplo só no modo teste
    relogio: { sim: t0(8, 7, 28), real: Date.now(), vel: 1, verdade: !TESTE }, modoTeste: TESTE, discreto: false, aba: 'hoje', kit: Object.keys(M.padrao().kits)[0] || '', dev: false };
}
let S;
try { S = JSON.parse(localStorage.getItem(CHAVE)); } catch (e) { S = null; }
if (!S || !Array.isArray(S.eventos)) S = novo();
// Relógio de teste: escondido; o app usa a hora real. Liga em Ajustes > Modo teste (ou abrindo com ?teste=1).
if (S.modoTeste === undefined) { S.modoTeste = TESTE; if (!TESTE) S.relogio.verdade = true; }
// Modo teste não mexe nos seus dados: ao ligar, guarda uma cópia; ao desligar, ela volta como estava (o que foi feito no teste some).
function guardarReal() { try { if (!localStorage.getItem(CHAVE_REAL) && S && S.pronto) localStorage.setItem(CHAVE_REAL, JSON.stringify(S)); } catch (e) {} }
function voltarProReal() {
  let r = null; try { r = JSON.parse(localStorage.getItem(CHAVE_REAL)); } catch (e) {}
  if (r && Array.isArray(r.eventos)) S = r;
  try { localStorage.removeItem(CHAVE_REAL); } catch (e) {}
  S.modoTeste = false; S.testeUrl = false; S.relogio.verdade = true; S.dev = false; return !!(r && Array.isArray(r.eventos));
}
if (TESTE) { if (!S.modoTeste) guardarReal(); S.modoTeste = true; S.testeUrl = true; }
else if (S.testeUrl) voltarProReal(); // abriu de novo sem ?teste=1: volta pros seus dados
if (!S.cfg) { S.cfg = M.padrao(); S.pronto = false; S.v = 2; } // quem veio da versão 1 ganha a rotina padrão e o primeiro uso
function aplicarTema() { try { document.documentElement.dataset.tema = (S.cfg && S.cfg.tema) || 'escuro'; } catch (e) {} }
// Revisão dos cartões (uma vez): tempo pela coerência do nome (o 15 era o padrão), porquê e primeiro passo no tom do fio.
// Só mexe no que tava no padrão ou vazio; o que a pessoa escreveu fica. O antes fica guardado em cfg.revisaoCartoes pra voltar.
const REVISAO_CARTOES = [
  [/acordar|levantar/, 10, 'Levantar sem pressa acorda o corpo antes da cabeça.', 'só senta na cama e bota o pé no chão'],
  [/escovar|dente/, 5, (h) => h < 12 ? 'Boca limpa, o dia começa leve.' : 'Dente limpo e a noite fecha de verdade.', 'só pega a escova e bota a pasta'],
  [/cachorr|passear/, 20, 'O bicho gasta energia e tu acorda junto.', 'só pega a coleira'],
  [/cafe da manha|cafe$|^cafe /, 20, 'Comer cedo segura a energia até o almoço.', 'só liga a cafeteira'],
  [/banho|chuveiro/, 15, (h) => h < 12 ? 'Sair pronto e sem correria.' : 'Lavar o dia do corpo; o sono vem mais fácil.', 'só separa a toalha e a roupa'],
  [/escola|creche/, 25, 'Chegar na hora e sair sem correria.', 'só confere o kit na porta'],
  [/lanche|lancheira/, 10, 'Lanche pronto segura a fome do meio da manhã.', 'só abre a lancheira'],
  [/trabalho presencial|ir pro trabalho|sair pro trabalho/, null, 'O dia de trabalho começa quando tu sai de casa.', 'só bota o kit na mochila e pega a chave'],
  [/e-?mail|caixa de entrada/, 30, 'Limpar a caixa antes que ela puxe o teu dia.', 'só abre os não lidos de hoje'],
  [/almoc/, 45, 'Parar pra comer de verdade, longe da tela.', 'só levanta da mesa'],
  [/janta|jantar/, 40, 'Comer junto fecha o dia em família.', 'só esquenta a panela'],
  [/louca|\bpia\b/, 20, 'Pia vazia, manhã mais leve.', 'só enche a cuba com água quente'],
  [/fechar a casa|trancar/, 10, 'Casa fechada, cabeça desliga.', 'só passa a chave na porta da frente'],
  [/dormir|deitar/, 10, 'Dormir na hora é o primeiro passo de amanhã.', 'só deixa o celular carregando longe da cama'],
  [/\broupa|\bmaquina\b|\bvaral\b/, 15, 'Roupa limpa amanhã sem susto.', 'só separa as escuras'],
  [/\blixo\b/, 5, 'Lixo fora, cozinha respira.', 'só amarra o saco'],
  [/\bcama\b/, 5, 'Cama feita é uma vitória pronta logo cedo.', 'só puxa o lençol'],
  [/(jiu|natacao|ballet|bale|futebol|aula)[a-z -]* d[aeo] /, null, 'Gasta energia e volta pra casa feliz.', 'só confere a mochila'], // atividade de outra pessoa ("natação da filha"): não é treino teu
  [/treino|academia|\bjiu|corrida|correr/, 60, 'O corpo cansado dorme melhor e a cabeça agradece.', 'só veste a roupa do treino'],
  [/remedio|vitamina/, 2, 'Remédio na hora, sem pensar nisso depois.', 'só pega o copo d\'água'],
  [/\bagua\b|\bbeber\b/, 2, 'Um copo agora vale mais que três depois.', 'só enche o copo'],
  [/\bler\b|leitura(?! de e)|livro/, 20, 'Umas páginas e a cabeça troca de canal.', 'só abre no marcador'],
  [/mercado|compras/, 60, 'Casa abastecida, semana sem improviso.', 'só abre a lista no celular'],
  [/\bplanta|\bregar\b/, 10, 'As plantas agradecem e tu desacelera.', 'só enche o regador'],
  [/reuniao|\bcall\b|apresentacao/, 60, 'Chegar com a cabeça no assunto.', 'só abre a pauta 5 min antes'],
];
const semAcento = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}\s-]/gu, ' ').replace(/\s+/g, ' ').trim().toLowerCase();
function revisarCartoes() {
  if (S.cfg.cartoesRevistos) return; S.cfg.cartoesRevistos = true; const antes = [];
  const PADRAO_PASSO = /^(começa pelo mais fácil|)$/i;
  const rev = (x, ehPasso) => { const nome = semAcento(x.titulo || x.nome), r = REVISAO_CARTOES.find(([re]) => re.test(nome)); if (!r) return;
    const h = x.hora ? +String(x.hora).split(':')[0] : 12, [, dur, porque, passo] = r, mud = {};
    if (ehPasso && dur && (!x.dur || x.dur === 15) && dur !== x.dur) mud.dur = dur;
    if (!String(x.porque || '').trim()) mud.porque = typeof porque === 'function' ? porque(h) : porque;
    if (PADRAO_PASSO.test(String(x.passo || '').trim())) mud.passo = passo;
    if (Object.keys(mud).length) { antes.push({ id: x.id, k: ehPasso ? 'passo' : 'ancora', dur: x.dur, porque: x.porque, passo: x.passo }); Object.assign(x, mud); } };
  (S.cfg.passos || []).forEach((x) => rev(x, true)); (S.cfg.ancoras || []).forEach((x) => rev(x, false));
  if (antes.length) S.cfg.revisaoCartoes = antes;
}

// Três tipos (PLANO_PERIODO): Simples, Ida e volta (formato 'idaVolta': dois cartões, livre no meio) e Período (formato 'periodo': um cartão só,
// começa no toque ou sozinho, fim = r.fim). Roda em todo syncAreas (boot e salvar): o que vier no jeito antigo (volta + "tô ocupado", "fico junto") vira Período.
function normalizarPeriodos() {
  const h2 = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  (S.cfg.ancoras || []).forEach((r) => {
    if (r.formato === 'periodo' && r.volta) { // re-editado pela ficha antiga: "tô ocupado" segue Período (fim novo); sem ele, vira Ida e volta
      if (r.janela) { r.fim = r.volta.hora || r.fim; r.inicio = r.inicio || 'toque'; delete r.volta; delete r.janela; return; }
      delete r.formato; delete r.inicio; delete r.fim; }
    if (r.formato === 'periodo') return;
    if (r.volta && r.janela) { const fim = r.volta.hora || h2(M.hm(r.hora) + (r.dur || 60)); // o fim deixa de ser outra tarefa
      (S.cfg.passos || []).forEach((p) => { if (p.rel && p.rel.a === r.id + '-volta') { p.hora = h2(M.hm(fim) + p.rel.min); delete p.rel; } });
      Object.assign(r, { formato: 'periodo', inicio: 'toque', fim }); delete r.volta; delete r.janela; }
    else if (r.junto) Object.assign(r, { formato: 'periodo', inicio: 'sozinho', fim: h2(M.hm(r.hora) + (r.dur || 60)) });
    else if (r.volta) r.formato = 'idaVolta';
    else if (r.formato === 'idaVolta') delete r.formato;
  });
}
const ehPeriodo = (r) => !!(r && r.formato === 'periodo'), periodoToque = (r) => ehPeriodo(r) && r.inicio !== 'sozinho';
// Lembrete "Eu vou até lá" marcado como Período (ex.: consulta): vira um período por toque, no dia dele (id 'lem-…', como no motor).
const lembretesPeriodo = () => (S.cfg.lembretes || []).filter((l) => l.vou && l.vouModo === 'periodo' && l.hora).map((l) => { const c = Novelo.falaBaixa(l.texto);
  return { id: 'lem-' + l.id, nome: l.texto, curto: c, depois: 'de ' + c, area: l.area || 'pessoal', formato: 'periodo', inicio: 'toque', fim: (() => { const m = M.hm(l.hora) + (l.dur || 60); return String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); })(), desloc: l.desloc === undefined ? 20 : l.desloc }; });
const ancorasComPeriodo = () => (S.cfg.ancoras || []).concat(lembretesPeriodo());
// Formato pelo desenho (referência: ref_formato_ficha.png): o fio mostra a diferença; o nome só confirma.
function formatoDesenho(atual) { // o formato pelo desenho: nó pendurado, dois nós com folga, trecho roxo
  const q = (k, nome, sub, svg) => `<input type="radio" class="sr" name="f-formato" id="f-formato-${k}" value="${k}" ${atual === k ? 'checked' : ''}><label for="f-formato-${k}" class="fmt-quad"><svg viewBox="0 0 120 40" aria-hidden="true">${svg}</svg><b>${nome}</b><small>${sub}</small></label>`;
  return `<div class="fmt-quads" role="radiogroup" aria-label="Formato">${q('simples', 'Simples', 'uma tarefa', '<line x1="6" y1="14" x2="114" y2="14" class="f-fio"/><circle cx="60" cy="14" r="5" class="f-pino"/><path d="M60 19 C57 25 63 29 60 36" class="f-pend"/>')}`
    + q('idaVolta', 'Ida e volta', 'livre no meio', '<path d="M6 14 L28 14 Q60 34 92 14 L114 14" class="f-fio"/><path d="M28 9 Q60 -2 92 9" class="f-arco"/><circle cx="28" cy="14" r="5" class="f-pino"/><circle cx="92" cy="14" r="5" class="f-pino"/>')
    + q('periodo', 'Período', 'ocupado do começo ao fim', '<line x1="6" y1="18" x2="114" y2="18" class="f-fio"/><line x1="22" y1="18" x2="98" y2="18" class="f-roxo"/><circle cx="22" cy="18" r="5" class="f-no"/><circle cx="98" cy="18" r="5" class="f-no"/>') + '</div>';
}
// Três tipos de dia: Home, Presencial e Folga. O antigo "leve" virou Presencial.
// Nenhuma tarefa muda de dia por causa disso: se juntar os tipos mudaria, ela passa a valer pelos dias em que já existia.
const TIPOS_DIA = ['home', 'correria', 'livre'];
function normalizarTipos() {
  const c = S.cfg, md = c.modeloDoDia || {}, ps = c.passos || [], temLeve = (ms) => (ms || []).includes('leve');
  if (!Object.values(md).includes('leve') && !ps.some((p) => temLeve(p.modelos)) && !ps.concat(c.ancoras || []).some((x) => (x.kits || []).some((k) => k && temLeve(k.modelos)))) return;
  const novoTipo = (m) => (m === 'leve' ? 'correria' : m), junta = (ms) => [...new Set(ms.map(novoTipo))], novo = {}; Object.keys(md).forEach((d) => { novo[d] = novoTipo(md[d]); });
  const dias = (ms, m) => [0, 1, 2, 3, 4, 5, 6].filter((d) => ms.includes(m[d]));
  ps.forEach((p) => { if (!p.modelos) return; const ms = junta(p.modelos); if (!p.dias && !p.data) { const antes = dias(p.modelos, md); if (antes.join() !== dias(ms, novo).join()) { p.dias = antes; delete p.modelos; return; } } p.modelos = ms; });
  ps.concat(c.ancoras || []).forEach((x) => (x.kits || []).forEach((k) => { if (k && k.modelos) k.modelos = junta(k.modelos); }));
  c.modeloDoDia = novo;
}
function syncAreas() {
  normalizarTipos();
  normalizarPeriodos();
  if (!Array.isArray(S.cfg.areas)) S.cfg.areas = AREAS_PADRAO.map(([id, nome, cor]) => Object.assign({ id, nome, cor }, id === 'trabalho' ? { trabalho: true } : {}));
  if (!S.cfg.areasRoxo) { S.cfg.areasRoxo = true; const ps = S.cfg.areas.find((x) => x.id === 'pessoal'); if (ps && ps.cor === 'metas') ps.cor = 'rosa'; } // roxo ficou pra progresso e janela: Pessoal vira rosa (uma vez; dá pra trocar em Áreas)
  AREAS = Object.fromEntries((S.cfg.areas || []).map((a) => [a.id, a.nome])); Object.assign(NOME_AREA, AREAS);
  revisarCartoes();
  if (!S.cfg.timerForno) { S.cfg.timerForno = true; const tp = S.cfg.timersProntos || (S.cfg.timersProntos = []); if (!tp.some((x) => /forno/i.test(x.nome))) tp.push({ nome: 'Forno', min: 30, tipo: 'cozinha' }); } // + timer ganha o Forno (uma vez)
  if (!S.cfg.lembreteViraTarefa) { S.cfg.lembreteViraTarefa = true; S.cfg.lembretes = (S.cfg.lembretes || []).filter((l) => !(l.data && l.virouTarefa)); } // os que já tinham virado tarefa saem do horizonte
  if (!S.cfg.semAgendaExemplo) { S.cfg.semAgendaExemplo = true; S.cfg.compromissos = (S.cfg.compromissos || []).filter((c) => !['time', 'fin'].includes(c.id)); } // sai a agenda de exemplo (Reunião de time, Financeiro)
  if (!S.cfg.blocosHorario) { S.cfg.blocosHorario = true; const bs = S.cfg.blocos || []; // uma vez: quem tem "tarde" ganha horário de verdade nos blocos (antes o meio do caminho virava o fim)
    if (bs.some((b) => /tarde/i.test(b.nome))) { S.cfg.inicioDia = '05:00'; bs.forEach((b) => { if (/manh/i.test(b.nome)) b.ate = '12:00'; else if (/tarde/i.test(b.nome)) b.ate = '18:00'; else if (/noite/i.test(b.nome)) b.ate = '23:00'; });
      bs.forEach((b, i) => { if (i && M.hm(b.ate) < M.hm(bs[i - 1].ate)) b.ate = bs[i - 1].ate; }); } }
  if (!S.cfg.paletaNovelo) { S.cfg.paletaNovelo = true; (S.cfg.areas || []).forEach((a) => { const pd = AREAS_PADRAO.find((x) => x[0] === a.id); a.cor = pd ? pd[2] : COR_ANTIGA[a.cor] || corOk(a.cor); }); } // Novelo: paleta nova (Pessoal verde, Dieta rosa, Lazer céu, Casa caramelo)
  if (!S.cfg.eventosPeriodo) { S.cfg.eventosPeriodo = true; const toq = new Set((S.cfg.ancoras || []).filter((a) => a.formato === 'periodo' && a.inicio !== 'sozinho').map((a) => a.id)); // um evento, um sentido: o Cheguei antigo (passo.feito) vira periodo.comecou
    (S.eventos || []).forEach((e) => { if (e.t === 'passo.feito' && toq.has(e.pid)) e.t = 'periodo.comecou'; }); }
  if (!S.cfg.paletaCoerente) { S.cfg.paletaCoerente = true; (S.cfg.areas || []).forEach((a) => { if (COR_QUE_SAIU[a.cor]) a.cor = COR_QUE_SAIU[a.cor]; }); Object.values(S.cfg.kits || {}).forEach((k) => { if (COR_QUE_SAIU[k.cor]) k.cor = COR_QUE_SAIU[k.cor]; }); } // roxo é do período: área roxa vira ardósia, lilás vira framboesa
  const css = (S.cfg.areas || []).map((a) => `.area-${a.id}{--area:var(--cor-${corOk(a.cor)});--area-soft:var(--cor-${corOk(a.cor)}-soft)}`).join('');
  aplicarTema();
  try { if (!syncAreas.folha) { syncAreas.folha = new CSSStyleSheet(); document.adoptedStyleSheets = [...document.adoptedStyleSheets, syncAreas.folha]; } syncAreas.folha.replaceSync(css); } catch (e) {} // cores das áreas sem <style> na página
}
syncAreas();
// Quem costuma fazer no teu lugar (busca, leva): o último que tu escolheu; senão, o que tá na tarefa. Nunca um nome escrito no código.
function quemCostuma() {
  const ok = (q) => q && q !== 'eu' && q !== 'outra pessoa' && q !== 'você';
  const ev = (S.eventos || []).filter((e) => e.t === 'ancora.quem' && ok(e.quem)).pop(); if (ev) return ev.quem;
  const l = (S.cfg.lembretes || []).find((x) => x.efeito && ok(x.efeito.quem)); if (l) return l.efeito.quem;
  const a = (S.cfg.ancoras || []).find((x) => x.volta && ok(x.volta.outro)); return a ? a.volta.outro : 'outra pessoa';
}
function nomeDaFamilia() { const n = Object.values(M.nomesDaCasa()).filter((x) => x.area === 'familia').sort((a, b) => b.n - a.n)[0]; return n ? n.nome : ''; }
if (!S.cfg.areaAntiga) { S.cfg.areaAntiga = true; const lim = new Date(2026, 11, 15).getTime(); // anotado antigo com área que não existe mais: vai pra Família (uma vez)
  S.eventos.forEach((e) => { if (e.area && e.em < lim && !AREAS[e.area] && !NOME_AREA[e.area] && AREAS.familia) e.area = 'familia'; }); }
const areaDe = (id) => (S.cfg.areas || []).find((a) => a.id === id) || null;
const ehAreaTrabalho = (id) => { const a = areaDe(id); return a ? !!a.trabalho : id === 'trabalho'; };
const iconeArea = (id) => { const a = areaDe(id); return a && a.icone ? `<span class="cb-emo-area" aria-hidden="true">${a.icone}</span>` : AREA_SVG[id] || AREA_SVG.pessoal; };
const pausaTxt = (a) => a && a.pausa && M.inicioDoDia(agora()) < a.pausa.ate ? 'de pausa até ' + dataBr(a.pausa.ate - DIA) : '';
M.config(S.cfg);
// Simplificação (14/12): Evento vira Lembrete (com data/hora e aviso antes); Projeto vira Meta + tarefa. Uma vez só, sem perder nada.
function simplificar() {
  const c = S.cfg; if (c.simples1) return; const agoraMig = (S.relogio && !S.relogio.verdade && S.relogio.sim) || Date.now(), novos = [];
  const cap = (titulo, area, prazo) => { const cid = 'c' + Math.random().toString(36).slice(2, 9); novos.push(M.evento('captura.criada', agoraMig, { cid, titulo, area: area || 'pessoal', prazo: prazo || null })); return cid; };
  try { M.horizonte(S.eventos, agoraMig).forEach((h) => {
    if (h.data) c.lembretes = (c.lembretes || []).concat([Object.assign({ id: 'l' + h.id, texto: h.nome, data: h.data, area: h.area, antes: 7 }, h.hora ? { hora: h.hora } : {})]);
    (h.etapas || []).filter((e) => !e.feito && !e.pulada).forEach((e) => cap(e.titulo + ' (' + h.nome + ')', h.area, e.quando && e.quando > M.inicioDoDia(agoraMig) ? e.quando : null));
    if (!h.data && !(h.etapas || []).some((e) => !e.feito)) cap('Marcar a data: ' + h.nome, h.area, null);
  }); } catch (e) {}
  (c.projetos || []).forEach((pj) => {
    const pids = [], porHora = {};
    (pj.blocos || []).forEach((b) => { (porHora[b.hora] = porHora[b.hora] || []).push(b.dia); });
    Object.keys(porHora).forEach((hora, k) => { const id = 'proj' + pj.id + (k || ''); pids.push(id);
      c.passos.push({ id, titulo: pj.nome, area: 'projetos', dur: 25, dias: porHora[hora].sort(), hora, bloco: M.blocoDaHora(M.inicioDoDia(agoraMig) + M.hm(hora) * MIN).id, passo: pj.proximo || 'abre o material', porque: 'Um bloco de 25 min de ' + pj.nome + ' por vez.' }); });
    if (!pids.length) pids.push('cap-' + cap(pj.nome + ': um bloco de 25 min', 'projetos', null));
    c.missoes = (c.missoes || []).concat([{ id: 'm' + pj.id, nome: pj.nome, eco: pj.nome + ': mais um bloco', unidade: 'bloco', area: 'projetos', conta: { pids }, janela: 'semana', meta: Math.max(1, (pj.blocos || []).length || 2), sub: pj.proximo ? 'parou em: ' + pj.proximo : '', pausada: !!pj.pausado }]);
  });
  c.horizonte = []; c.projetos = []; c.simples1 = true; S.eventos = S.eventos.concat(novos); M.config(c);
  try { localStorage.setItem(CHAVE, JSON.stringify(S)); } catch (e) {}
}
simplificar();
const V = { realOk: new Set(), jaVolto: null, animando: false, toast: null, captura: false, energia: false, liberado: false, vibrados: new Set(), ultimo: '', previa: null, editar: null,
  ob: 0, dia: null, junto: null, pausa: null, escolha: null, cargaOk: new Set(), statsMes: false, novoEvento: false, novoProjeto: false, novoComp: false, exc: null };
// Marcas do "já perguntei / já avisei / dica recusada": moram em S.marcas (no estado, no backup e no modo teste), não soltas no navegador.
const mget = (k) => { S.marcas = S.marcas || {}; if (!(k in S.marcas)) { try { const v = localStorage.getItem(k); if (v !== null) { S.marcas[k] = v; localStorage.removeItem(k); } } catch (e) {} } return k in S.marcas ? S.marcas[k] : null; };
const mset = (k, v) => { S.marcas = S.marcas || {}; S.marcas[k] = String(v); salvar(); };
// Duas janelas do fio (app instalado + aba do navegador) dividem a mesma gravação. CHAVE_REV muda a cada gravação: se não é a que esta janela
// conhece, outra gravou — lê, junta e só então segue. Eventos só somam (união por id); da configuração vale a mais nova.
// S.epoca muda quando tudo é trocado de uma vez (trazer cópia, modo teste): aí vale a época mais nova inteira, sem misturar.
const CHAVE_REV = CHAVE + '.rev';
const lerRev = () => { try { return localStorage.getItem(CHAVE_REV); } catch (e) { return null; } };
const lerGravado = () => { try { const o = JSON.parse(localStorage.getItem(CHAVE)); return o && Array.isArray(o.eventos) && o.cfg ? o : null; } catch (e) { return null; } };
let REV = lerRev(), cfgSujo = false;
const novaEpoca = () => { S.epoca = Math.max(Date.now(), (S.epoca || 0) + 1); };
function juntar(o) { // devolve true se esta janela tem algo que o gravado não tem
  const eo = o.epoca || 0, em = S.epoca || 0; if (eo < em) return true;
  const outra = eo > em, idDe = (e) => e.id || e.t + '|' + e.em + '|' + (e.pid || e.cid || ''), ja = new Set(o.eventos.map(idDe));
  const meus = outra ? [] : S.eventos.filter((e) => !ja.has(idDe(e))), minha = !outra && cfgSujo;
  const igual = JSON.stringify(o.cfg) === JSON.stringify(S.cfg), cfg = minha || igual ? S.cfg : o.cfg; // igual: mantém o objeto, pra ficha aberta não perder o fio
  S = Object.assign({}, o, { aba: S.aba, kit: S.kit, dev: S.dev, cfg, marcas: outra ? o.marcas || {} : Object.assign({}, S.marcas, o.marcas), eventos: meus.length ? o.eventos.concat(meus) : o.eventos });
  V.janCache = null; if (cfg === o.cfg) { syncAreas(); } M.config(S.cfg);
  return meus.length > 0 || (minha && !igual);
}
function sincronizar() { const r = lerRev(); if (r === REV) return false; const o = lerGravado(); REV = r; if (!o) return false; if (juntar(o)) salvar(); return true; }
const salvar = () => { try {
  const r = lerRev(); if (r !== REV) { const o = lerGravado(); REV = r; if (o) juntar(o); }
  const nova = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  localStorage.setItem(CHAVE, JSON.stringify(S)); localStorage.setItem(CHAVE_REV, nova); REV = nova; cfgSujo = false; V.erroSalvar = 0; celPlano(); } catch (e) { // gravou não: avisa, não engole (uma vez por minuto)
  if (typeof V === 'object' && Date.now() - (V.erroSalvar || 0) > 60000) { V.erroSalvar = Date.now(); setTimeout(() => aviso('não consegui guardar no celular. guarda uma cópia em Ajustes › Meus dados'), 0); } } };
const salvarCfg = () => { cfgSujo = true; syncAreas(); M.config(S.cfg); salvar(); render(true); };
// Antes de qualquer toque agir, e quando o app volta pra frente, esta janela se atualiza com o que a outra gravou.
['click', 'submit', 'change'].forEach((ev) => window.addEventListener(ev, () => { sincronizar(); }, true));
document.addEventListener('visibilitychange', () => { if (document.hidden) { V.liberado = false; V.pin = null; if (celPlano.t) celPlano(true); celCopia(); } if (!document.hidden && sincronizar()) render(false); });
window.addEventListener('storage', (e) => {
  if (e.key === CHAVE_REV) { if (sincronizar()) render(false); return; }
  if (e.key !== CHAVE || !e.newValue) return;
  let o = null; try { o = JSON.parse(e.newValue); } catch (x) {} if (!o || !Array.isArray(o.eventos)) return;
  setTimeout(() => { // espera a marca chegar; depois confere que nada ficou pra trás (duas gravando juntas, ou uma janela com versão antiga do fio, que não marca)
    sincronizar(); if ((o.epoca || 0) === (S.epoca || 0)) { const ja = new Set(S.eventos.map((x) => x.id)), novos = o.eventos.filter((x) => x.id && !ja.has(x.id)); if (novos.length) S.eventos = S.eventos.concat(novos); }
    const g = lerGravado(), la = new Set(((g && g.eventos) || []).map((x) => x.id)); if (!g || (g.epoca || 0) < (S.epoca || 0) || S.eventos.some((x) => !la.has(x.id))) { salvar(); render(false); } }, 500);
});
try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {} // pede pro celular não apagar os dados pra ganhar espaço
const agora = () => S.relogio.verdade ? Date.now() : S.relogio.sim + (Date.now() - S.relogio.real) * S.relogio.vel;
function relogio(ms, vel) { S.relogio = { sim: ms, real: Date.now(), vel: vel || S.relogio.vel, verdade: false }; salvar(); render(true); }
// Grava um evento e o que as regras gerarem a partir dele. Devolve os ids gravados (para poder anular depois).
function emitir(t, dados, emEscolhido) {
  const em = emEscolhido || agora(), e = M.evento(t, em, Object.assign({}, dados, { ctx: M.contexto(S.eventos, em, t, dados) })), novos = M.rodarRegras(S.eventos.concat([e]), em);
  S.eventos.push(e); S.eventos = S.eventos.concat(novos);
  const ids = [e.id].concat(novos.map((x) => x.id));
  if (V.grupo) V.grupo.push(...ids);
  salvar(); render(true);
  return ids;
}
// Telemetria passiva: eventos que o app grava sozinho, sem toque. Não contam como uso (o recomeço ignora).
// Inteligência (inteligencia.js): logs e sugestão custam caro; guardo por número de eventos + minuto.
const IA = typeof Inteligencia !== 'undefined' ? Inteligencia : null;
let iaCache = {};
function iaLogs() { const k = S.eventos.length; if (iaCache.k !== k) iaCache = { k, logs: IA.paraLogs(M.validos(S.eventos), M) }; return iaCache.logs; }
function sugestao(t) {
  if (!IA) return null;
  const ctx = contextoAgora(t), chave = S.eventos.length + '|' + Math.floor(t / MIN) + '|' + (ctx.so || '') + (ctx.respiro ? '|r' : '');
  if (iaCache.sugK !== chave) { iaCache.sugK = chave; iaCache.sug = IA.sugestaoAgora(M.validos(S.eventos), t, M, { logs: iaLogs(), cabe: (area, dur) => cabeNoContexto(area, ctx, dur) }); }
  return iaCache.sug;
}
function passivo(t, dados) { const em = agora(); S.eventos.push(M.evento(t, em, Object.assign({ passivo: true }, dados, { ctx: M.contexto(S.eventos, em, t, dados) }))); salvar(); }
// Primeira vez que um passo sobe pro agora no dia: separa "demorou a começar" de "demorou a fazer".
function marcarExibido(p, t) {
  if (p.reuniao) return;
  if (!V.exibidos) V.exibidos = new Set(S.eventos.filter((e) => e.t === 'passo.exibido').map((e) => e.pid + '|' + M.chaveDia(e.em)));
  const k = p.id + '|' + M.chaveDia(t); if (V.exibidos.has(k)) return;
  V.exibidos.add(k); passivo('passo.exibido', { pid: p.id });
}
// Zerar apaga tudo: só segurando 2 s no painel de teste (único lugar com "confirmação").
function zerarTeste() { guardarReal(); V.exibidos = null; const mt = S.modoTeste; { const ep = S.epoca; S = novo(); S.epoca = ep; } novaEpoca(); S.modoTeste = mt; S.relogio.verdade = !mt; S.pronto = true; M.config(S.cfg); simplificar(); V.liberado = false; V.vibrados.clear(); V.escolha = null; salvar(); render(true); aviso('Teste zerado.'); }
// Corrige sem apagar: um evento.anulado aponta os ids. O motor deixa de enxergar os dois.
function anular(ids) { if (!ids || !ids.length) return null; const e = M.evento('evento.anulado', agora(), { alvos: ids }); S.eventos.push(e); salvar(); render(true); return e.id; }
// Aviso: só texto fica 3,5 s no topo; com ação (Desfazer, Foi sem querer…) fica 5 s embaixo.
// "Leve ou Pesou?" opcional no aviso do Feito (inteligencia.podePerguntarSentido decide).
function perguntarSentido(pid) {
  if (!IA || !V.toast || !IA.podePerguntarSentido(M.validos(S.eventos), agora(), M)) return;
  passivo('sentido.perguntado', { pid }); V.toast.sentido = { pid, pergunta: S.eventos[S.eventos.length - 1].id }; V.toast.ate = Date.now() + 6000; render(true);
}
function aviso(texto, acao) { if (!acao) V.desfazerFn = null; V.toast = { texto, acao: acao || null, ate: Date.now() + (acao ? 5000 : 3500) }; render(true); }
// Toda mudança tem volta. O verbo diz o que está sendo corrigido: o app, não a vida.
function desfazivel(texto, fn, verbo) { aviso(texto, verbo || 'Desfazer'); V.desfazerFn = fn; }
// Ação do dia: roda os emitir dentro de "fazer", junta os ids e oferece anular todos de uma vez.
function agir(texto, verbo, fazer, depois) {
  const g = []; V.grupo = g;
  try { fazer(); } finally { V.grupo = null; }
  if (g.length) desfazivel(texto, () => { anular(g); if (depois) depois(); }, verbo);
  return g;
}
// Mudança de configuração: guarda uma cópia antes e oferece voltar a ela.
function mudarCfg(texto, fazer) { const antes = JSON.parse(JSON.stringify(S.cfg)); fazer(); salvarCfg(); desfazivel(texto, () => { S.cfg = antes; salvarCfg(); }); }
// Tarefa presa a uma âncora que sai da rotina vira tarefa de hora fixa (mesma hora de antes), pra nada sumir sem aviso.
function soltarPresos(a, soVolta) {
  const ids = soVolta ? [a.id + '-volta'] : [a.id, a.id + '-volta'], presos = S.cfg.passos.filter((p) => p.rel && ids.includes(p.rel.a));
  presos.forEach((p) => { const volta = p.rel.a !== a.id, base = M.hm(volta ? (a.volta || {}).hora || a.hora : a.hora) - (!volta && p.rel.min < 0 ? a.desloc || 0 : 0);
    const m = Math.max(0, Math.min(23 * 60 + 59, base + p.rel.min)); p.hora = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); delete p.rel; });
  return presos.length;
}
const hhmm = (ms) => { const d = new Date(ms); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
const mmss = (ms) => { const s = Math.ceil(ms / 1000); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const faltaTxt = (min) => min < 100 ? { n: min, u: 'min' } : { n: Math.floor(min / 60) + 'h' + String(min % 60).padStart(2, '0'), u: '' };
const dataIso = (ms) => { if (!ms) return ''; const d = new Date(ms); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
const dataBr = (ms) => { const d = new Date(ms); return d.getDate() + '/' + (d.getMonth() + 1); };
const falar = (txt) => { try { const u = new SpeechSynthesisUtterance(semNenhumEmoji(txt) || txt); u.lang = 'pt-BR'; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) {} };
// De onde cada tela vem quando não há caminho andado (abriu o app direto nela). O ‹ do topo e o gesto de voltar do Android andam juntos: ver "Voltar", depois do render.
const PAI_TELA = { agenda: 'hoje', radar: 'hoje', registro: 'hoje', voce: 'hoje', ajudar: 'voce', kits: 'ajudar', timer: 'ajudar', areas: 'voce', semana: 'agenda', metas: 'voce', planejamento: 'agenda', revisao: 'voce', stats: 'voce', carga: 'revisao', ajustes: 'voce', widget: 'voce', resumo: 'voce' };
const NOME_TELA = { hoje: 'Hoje', agenda: 'Agenda', radar: 'Cesto', registro: 'Registro', voce: 'Você', ajudar: 'Pra ajudar', kits: 'Kits', timer: 'Timer', areas: 'Áreas', semana: 'Rotina', metas: 'Metas', planejamento: 'O que vem', revisao: 'A semana', stats: 'A semana', carga: 'Peso dos dias', ajustes: 'Ajustes', widget: 'Widgets', resumo: 'Resumo' };
const telaDeTras = (dentro) => dentro || ((V.trilha && V.trilha.length > 1 && V.trilha[V.trilha.length - 2].a) || PAI_TELA[S.aba] || 'hoje'); // dentro: sub-tela que volta pra própria tela
const topo = (rotulo, titulo, volta) => `<button class="voltar" data-a="voltarTela"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>${NOME_TELA[telaDeTras(volta)]}</button>
  <div><span class="nv-rotulo">${rotulo}</span><h1 class="t-display u-mt-1 u-mr-0 u-mb-0 u-ml-0">${titulo}</h1></div>`;
const rostoAv = () => `<i class="vr-prend" aria-hidden="true"></i><span class="av-rosto">${S.cfg.foto ? `<img class="av-foto" src="${S.cfg.foto}" alt="">` : esc((S.cfg.nome || '·')[0])}</span>`; // tu também tá pendurado no varal: tua foto, ou a inicial, num papel com pregador
const avatar = () => `<button class="nv-avatar is-pequeno av-papel u-sem-borda u-clicavel ${S.cfg.foto ? 'tem-foto' : ''}" data-a="aba" data-v="voce" aria-label="Você: sua semana, metas e ajustes">${rostoAv()}</button>`;
const tog = (on, a, extra, rot) => `<button class="nv-toggle" aria-pressed="${!!on}" aria-label="${esc(rot || '')}" data-a="${a}" ${extra || ''}></button>`;
const step = (val, a, rot) => `<div class="nv-stepper" role="group" aria-label="${esc(rot)}"><button aria-label="Menos" data-a="${a}" data-d="-1">–</button><b>${val}</b><button aria-label="Mais" data-a="${a}" data-d="1">+</button></div>`;
const sel = (opts, atual, c) => `<select class="campo pequeno" data-c="${c}">${opts.map((o) => `<option value="${esc(o[0])}" ${String(o[0]) === String(atual) ? 'selected' : ''}>${esc(o[1])}</option>`).join('')}</select>`;
const modelos = TIPOS_DIA.map((m) => [m, M.NOME_MODELO[m]]);

// ---------- Relógio de teste ----------
const PRESETS = [['Ter 7h28 · manhã de correria', t0(8, 7, 28)], ['Ter 7h36 · 4 min pra escola', t0(8, 7, 36)], ['Ter 8h56 · reunião às 9h', t0(8, 8, 56)], ['Ter 17h40 · sair pra aula', t0(8, 17, 40)],
  ['Qua 19h58 · bloco da casa', t0(9, 19, 58)], ['Qua 21h20 · fechar a casa', t0(9, 21, 20)], ['Sex 14h40 · revisão da semana', t0(11, 14, 40)], ['Sáb 10h55 · missões', t0(12, 10, 55)]];
function vDev() {
  if (!S.modoTeste) return '';
  const t = agora();
  const quando = S.relogio.verdade ? 'hora de verdade · ' + M.NOME_DIA[new Date(t).getDay()] + ' ' + M.fmtHora(t) : 'Relógio de teste · ' + M.NOME_DIA[new Date(t).getDay()] + ' ' + M.fmtHora(t) + (S.relogio.vel > 1 ? ' · 60x' : '');
  return `<button data-a="dev" aria-expanded="${!!S.dev}"><span>${quando}</span><span>${S.dev ? 'Fechar' : 'Mudar'}</span></button>` +
    (S.dev ? `<div class="dev-painel"><button data-a="verdade" class="${S.relogio.verdade ? 'on' : ''}">${S.relogio.verdade ? 'Usando a hora de verdade' : 'Usar a hora de verdade'}</button><span class="sep"></span>
    ${PRESETS.map((p, i) => `<button data-a="preset" data-i="${i}">${p[0]}</button>`).join('')}<span class="sep"></span>
    <button data-a="pular" data-m="10">+10 min</button><button data-a="pular" data-m="60">+1 h</button><button data-a="pular" data-m="1440">+1 dia</button><button data-a="pular" data-m="4320">+3 dias sem abrir</button>
    <button data-a="vel">${S.relogio.vel > 1 ? 'Velocidade normal' : 'Acelerar 60x'}</button><button data-a="refazer">Refazer o primeiro uso</button><button data-a="zerar" data-segurar="zerar" data-segurar-ms="2000" aria-label="Zerar o teste: segura 2 segundos">Zerar o teste (segura)</button></div>` : '');
}

// ---------- Hoje ----------
// ---------- Cartões: 5 tipos, cada um com uma cara ----------
// Faces do cartão (nomes só do código). Na tela, o ícone diz a face e o selo diz o nome de onde o cartão veio.
const TIPOS = {
  ancora: ['Âncora', '<path d="M12 21s-6-5.5-6-11a6 6 0 0 1 12 0c0 5.5-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>'],
  rotina: ['Rotina', '<circle cx="12" cy="12" r="8"/><path d="M8.5 12.5l2.3 2.3 4.7-5"/>'],
  etapa: ['Etapa', '<path d="M6 21V4M6 4h11l-2.5 4 2.5 4H6"/>'],
  bloco: ['Bloco', '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1" fill="currentColor"/>'],
  avulsa: ['Anotado', '<path d="M6 4h12v11l-5 5H6z"/><path d="M13 20v-5h5"/>']
};
const icTipo = (t, n) => `<svg width="${n || 20}" height="${n || 20}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${TIPOS[t][1]}</svg>`;
const seloCartao = (c) => `<span class="selo-tipo">${icTipo(c.tipo, 16)}${esc(c.selo || TIPOS[c.tipo][0])}</span>`;
const porqueAgora = (c) => c.porqueAgora ? `<p class="porque-agora"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>${esc(c.porqueAgora)}</p>` : '';
// Âncora: o trajeto. Casa → lugar → casa, com o ponto de onde você está.
function trajeto(c) {
  const v = c.volta, comVolta = v && v.quem === 'você', fimX = comVolta ? 292 : 154;
  const pos = { antes: 16, ida: 85, la: 154, volta: 223, feito: fimX }[c.fase];
  const h = (ms) => ms ? M.fmtHora(ms) : '';
  return `<svg class="trajeto" viewBox="0 0 308 104" role="img" aria-label="Ida: sai ${h(c.ida.sai)}, chega ${h(c.ida.chega)}.${v ? ' Volta: ' + (comVolta ? 'sai ' + h(v.sai) : (v.outro ? esc(v.quem) + ' busca' : '')) + '.' : ''}">
    <line class="trilho" x1="16" y1="44" x2="${comVolta ? 292 : 154}" y2="44"/><line class="feito" x1="16" y1="44" x2="${pos}" y2="44"/>
    <text class="perna" x="85" y="28" text-anchor="middle">ida${c.ida.min ? ' · ' + c.ida.min + ' min' : ''}</text>${comVolta ? `<text class="perna" x="223" y="28" text-anchor="middle">volta${v.min ? ' · ' + v.min + ' min' : ''}</text>` : ''}
    <circle class="no" cx="16" cy="44" r="8"/><rect class="no lugar" x="128" y="34" width="52" height="20" rx="10"/>${comVolta ? '<circle class="no" cx="292" cy="44" r="8"/>' : ''}
    <circle class="voce" cx="${pos}" cy="44" r="6"/>
    <text class="hora" x="16" y="78">${h(c.ida.sai)}</text><text class="onde" x="16" y="96">sai de casa</text>
    <text class="hora" x="154" y="78" text-anchor="middle">${h(c.ida.chega)}${comVolta && v.sai !== c.ida.chega ? '–' + h(v.sai) : ''}</text><text class="onde" x="154" y="96" text-anchor="middle">${esc(c.lugar)}</text>
    ${comVolta ? `<text class="hora" x="292" y="78" text-anchor="end">${h(v.chega)}</text><text class="onde" x="292" y="96" text-anchor="end">em casa</text>` : v ? `<text class="onde" x="292" y="78" text-anchor="end">${esc(v.quem)} busca</text>` : ''}</svg>`;
}
// A cara de cada tipo. "compacto" = no cartão do agora (sem repetir o que o cartão já diz).
function caraTipo(c, compacto) {
  if (c.tipo === 'ancora') return c.externo
    ? `<div class="grande"><b class="nv-num">${M.fmtHora(c.inicio)}</b><span>até ${M.fmtHora(c.fim)}</span></div><p class="nv-passo u-m-0">${c.quem}</p>`
    : `<div class="grande"><b class="nv-num">${c.faltam !== null ? c.faltam : { ida: 'Indo', la: 'Lá', volta: 'Voltando', feito: 'Ok', antes: M.fmtHora(c.ida.sai) }[c.fase]}</b><span>${c.faltam !== null ? 'min pra sair' : c.fase === 'feito' ? 'ida e volta feitas' : c.fase === 'antes' ? 'sai de casa' : ''}</span></div>
      ${trajeto(c)}<p class="nv-passo u-m-0">${c.quem}</p>
      ${c.kit ? `<div class="kit-mini"><span>Antes de sair: <strong>${esc(c.kit.nome)}</strong></span><span>${c.kit.ok >= c.kit.total && c.kit.total ? 'tudo na mochila' : ''}</span><span class="nv-trilho" aria-hidden="true"><span style="width:${c.kit.total ? Math.round(c.kit.ok / c.kit.total * 100) : 0}%"></span></span></div>` : ''}`;
  if (c.tipo === 'rotina' && c.ciclo) return `<ol class="sequencia corrente" aria-label="Ciclo da roupa: ${c.ciclo.elos.map((x) => x.titulo).join(', ')}">${c.ciclo.elos.map((x) => `<li class="${x.estado}">${x.titulo}</li>`).join('')}</ol>`;
  if (c.tipo === 'rotina') return c.seq && c.seq.length > 1 ? `<ol class="sequencia" aria-label="${c.bloco}: ${c.seq.map((x) => x.titulo).join(', ')}">${c.seq.map((x) => `<li class="${x.estado}">${esc(x.titulo)}</li>`).join('')}</ol>` : '';
  if (c.tipo === 'etapa') {
    const et = c.etapas || [], i = et.findIndex((e) => e.agora), ini = Math.max(0, i - 1), mostra = compacto ? et.slice(ini, ini + 3) : et;
    const b = c.bilhete, d = (ms) => ms ? new Date(ms).getDate() + '/' + (new Date(ms).getMonth() + 1) : 'a definir';
    return `${b ? `<div class="bilhete"><div><span class="nv-rotulo">Ida</span><b class="nv-num">${d(b.ida)}</b></div><span class="bilhete-linha"><span>${c.evento.dias === null ? 'sem data' : c.evento.dias + ' dias'}</span></span><div class="u-tr"><span class="nv-rotulo">Volta</span><b class="nv-num">${d(b.volta)}</b></div></div>` : ''}
      <ol class="nv-etapas">${mostra.map((e) => `<li class="nv-etapa ${e.ok ? 'is-ok' : ''} ${e.agora ? 'is-agora' : ''}"><span class="nv-etapa-ponto" aria-hidden="true"></span><div><div class="nv-etapa-titulo">${esc(e.titulo)}</div><div class="nv-linha-valor">${e.quando}</div></div></li>`).join('')}</ol>`;
  }
  if (c.tipo === 'bloco') { const m = c.meta; if (!m) return ''; const n = Math.min(m.total, 20), cheios = m.total ? Math.round(m.feitos / m.total * n) : 0;
    return `${m.total ? `<div class="grande"><b class="nv-num">${m.feitos}</b><span>de ${m.total} ${esc(m.unidade)}</span></div><div class="nv-segs meta-segs" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<span class="nv-seg ${i < cheios ? 'is-ok' : ''}" style="--i:${i}"></span>`).join('')}</div>` : ''}
    <p class="nv-linha-valor u-m-0">Nesta semana: ${m.semana} ${m.semana === 1 ? 'bloco' : 'blocos'} de 25 min</p>`; }
  return '';
}
const bilhetePapel = (c) => `<div class="bilhete-papel"><span class="tacha" aria-hidden="true"></span><h2 class="nv-card-titulo u-m-0">${esc(c.titulo)}</h2><span>anotado</span>${c.prazoTexto ? `<span class="prazo">${esc(c.prazoTexto)}</span>` : ''}</div>`;
// Linha de um item: o ícone diz o tipo, o ponto diz a área. Tocar abre o cartão.
const linhaItem = (o) => `<button class="linha-cartao area-${o.area} ${o.feito ? 'is-feito' : ''} ${o.foco ? 'is-foco' : ''}" data-a="abrirItem" data-k="${o.k}" data-id="${esc(o.id)}"${o.dia ? ` data-dia="${o.dia}"` : ''} aria-label="${esc(o.titulo)}, ${esc(o.selo || TIPOS[o.tipo][0])}. Abrir">
  <span class="linha-hora nv-num">${o.hora || ''}</span><span class="linha-icone">${icTipo(o.tipo)}</span>
  <span class="nv-linha-texto"><span class="linha-titulo">${esc(o.titulo)}</span><br><span class="nv-linha-valor">${esc(o.selo || TIPOS[o.tipo][0])}${o.sub ? ' · ' + esc(o.sub) : ''}</span></span>${SETA}</button>`;

// Folha do item: o cartão inteiro, as ações de hoje e o "Mudar" (só hoje ou sempre). Fechar volta pro mesmo ponto.
// Sinal de vínculo: alvo + nome da 1ª meta que este cartão alimenta ("+1" se houver mais). Toca e abre a meta.
const ALVO = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>';
function vinculo(pid) {
  const ms = M.metasDoPasso(pid); if (!ms.length) return '';
  return `<button class="vinculo" data-a="editMissao" data-v="${ms[0].id}" aria-label="Conta pra ${esc(ms[0].nome)}${ms.length > 1 ? ' e mais ' + (ms.length - 1) : ''}">${ALVO}<span>${esc(ms[0].nome)}${ms.length > 1 ? ' +' + (ms.length - 1) : ''}</span></button>`;
}
function vContasDaAncora(id, t) {
  const f = M.fioDaAncora(S.eventos, t); if (!f || (f.id !== id && f.pai !== id && f.id !== id + '-volta')) return '';
  const marca = { ok: '✓ ', pulou: '↷ ', agora: '● ', vem: '' };
  return `<span class="nv-rotulo">As contas até o nó</span>
    <div class="nv-lista">${f.contas.map((c) => `<button class="nv-linha linhabotao" data-a="abrirItem" data-k="passo" data-id="${esc(c.id)}"><span class="nv-linha-texto">${marca[c.estado]}${esc(c.titulo)}<br><span class="nv-linha-valor">${c.estado === 'ok' ? 'feito' : c.estado === 'pulou' ? 'ficou pra depois' : (c.estado === 'agora' ? 'agora · ' : M.fmtHora(c.ms) + ' · ') + '~' + c.dur + ' min'}</span></span>${SETA}</button>`).join('')}
      <div class="nv-linha"><span class="nv-linha-texto">${NO.replace('width="24" height="24"', 'width="18" height="18"')} Sair<br><span class="nv-linha-valor">${M.fmtHora(f.saida)}${f.folga >= 0 ? ' · sobram uns ' + f.folga + ' min' : ' · tá apertado'}</span></span></div></div>
    <span class="nv-rotulo">Mudar a saída, só hoje</span>
    <div class="grade3"><button class="nv-btn nv-btn-secundario" data-a="saidaMuda" data-v="${f.id}" data-d="-5">5 min antes</button><button class="nv-btn nv-btn-secundario" data-a="saidaMuda" data-v="${f.id}" data-d="5">5 min depois</button><button class="nv-btn nv-btn-quieto" data-a="captura" data-ctx="fio" data-v="${f.id}">+ Conta</button></div>`;
}
// Ligado a: metas (qualquer tarefa pode contar) e o check dentro da tarefa.
function vLigadoA(c, daRotina) {
  const ms = M.metasDoPasso(c.id), kit = c.kit && S.cfg.kits[c.kit];
  return `<span class="nv-rotulo">Ligado a</span><div class="liga-chips">${ms.map((m) => `<button class="nv-chip is-filtro" data-a="editMissao" data-v="${m.id}">◎ ${esc(m.nome)}</button>`).join('')}<button class="nv-chip is-filtro" data-a="ligarMeta" data-p="${esc(c.id)}">+ meta</button>${daRotina && !kit ? `<button class="nv-chip is-filtro" data-a="novoCheck" data-p="${esc(c.id)}">+ check</button>` : ''}</div>
    ${V.ligarMeta === c.id ? `<div class="liga-chips">${(S.cfg.missoes || []).filter((m) => !ms.some((x) => x.id === m.id)).map((m) => `<button class="nv-chip is-escolha is-filtro" data-a="ligarMetaEm" data-p="${esc(c.id)}" data-v="${m.id}">${esc(m.nome)}</button>`).join('') || '<span class="t-legenda muted">Nenhuma meta pra ligar ainda. Cria uma no +.</span>'}</div>` : ''}
    ${V.novoCheck === c.id ? `<form class="linha" data-form="checkNovo" data-p="${esc(c.id)}"><label class="sr" for="ckNovo">Item do check</label><input class="campo" id="ckNovo" placeholder="Ex.: crachá" autocomplete="off"><button class="nv-btn nv-btn-secundario" type="submit">Pôr</button></form>` : ''}`;
}
// A folha de qualquer tarefa: o cartão padrão + "Editar tarefa". Hoje, outro dia ou sem data: o mesmo cartão.
function folhaDoCartao(p, t, rotulo) {
  const ag = M.quadroDoAgora(S.eventos, t).agora, ehAgora = ag && ag.id === p.id && p.estado !== 'semdata' && M.chaveDia(p.ms || t) === M.chaveDia(t);
  return `<div class="veu nv-veu" data-a="fecharItem"><div class="folha nv-folha folha-item folha-rola" role="dialog" aria-label="Tarefa: ${esc(p.titulo)}">
    <div class="entre"><span class="nv-rotulo">${esc(rotulo)}</span><button class="link" data-a="fecharItem">Fechar</button></div>
    <div class="et-varal"><svg aria-hidden="true" viewBox="0 0 412 40" preserveAspectRatio="none">${Novelo.la('vem', 'M-8 10C90 30,320 30,420 10')}</svg><div class="vr-peca"><i class="vr-prend e" aria-hidden="true"></i><i class="vr-prend d" aria-hidden="true"></i>${vCartao(p, t, { naFolha: true, vendo: !ehAgora })}</div></div></div></div>`;
}
// Horário fixo (ida e volta, compromisso) no formato do cartão padrão
function fixoComoPasso(a) {
  const r = S.cfg.ancoras.find((x) => x.id === (a.pai || a.id)), ida = a.perna !== 'volta';
  const kits = ida && r ? (r.kits || (r.kit ? [r.kit] : [])).map((k) => (typeof k === 'string' ? k : k.id)).filter((k) => S.cfg.kits[k]) : [];
  return { id: a.id, titulo: a.nome, area: a.area || 'familia', dur: a.dur || 20, porque: ida && r ? r.porque || '' : '', passo: ida && r ? r.passo || '' : '', kits, kitsInfo: kits, ms: a.ms, estado: 'fixo',
    fixo: { perna: a.perna, desloc: a.desloc || 0, externo: a.tipo === 'compromisso', volta: r && r.volta, cfgId: r ? r.id : null, pai: a.pai ? (S.cfg.ancoras.find((x) => x.id === a.pai) || {}).nome : null, evento: a.evento, lembrete: a.lembrete || null } };
}
// Ponta solta (tarefa sem data) no formato do cartão
function pontaComoPasso(c) { const x = c.x || {}; return { id: 'cap-' + c.cid, titulo: c.titulo, area: c.area, dur: x.dur || 15, porque: x.porque || '', passo: x.passo || '', par: x.par || '', kits: x.kits || [], timerMin: x.timerMin || null, estado: 'semdata', ms: null, captura: true }; }
function vItem() {
  const t = agora(), it = V.item, dia = it.dia ? +it.dia : null, hoje = !dia || M.chaveDia(dia) === M.chaveDia(t);
  if (it.k === 'ancora') { const pf = M.passosDoDia(S.eventos, hoje ? t : dia).find((x) => x.id === it.id); if (pf) return folhaDoCartao(pf, t, (hoje ? 'Hoje' : M.NOME_DIA[new Date(dia).getDay()]) + ' · ' + M.fmtHora(pf.ms)); // a mesma foto de qualquer outra
    const base = dia || t, an = M.ancorasDoDia(base, true, S.eventos).find((x) => x.id === it.id);
    if (an) return folhaDoCartao(fixoComoPasso(an), t, 'Horário fixo · ' + (hoje ? 'hoje' : M.NOME_DIA[new Date(base).getDay()]) + ' · ' + M.fmtHora(an.ms)); }
  if (it.k === 'passo') { // tarefa: sempre o cartão padrão
    const cap = String(it.id).startsWith('cap-') ? M.capturas(S.eventos, t).find((x) => 'cap-' + x.cid === it.id) : null;
    if (cap && cap.prazo === null) return folhaDoCartao(pontaComoPasso(cap), t, 'No cesto');
    const pp = M.passosDoDia(S.eventos, hoje ? t : dia).find((x) => x.id === it.id);
    if (pp) return folhaDoCartao(pp, t, (hoje ? 'Hoje' : M.NOME_DIA[new Date(dia).getDay()]) + ' · ' + M.fmtHora(pp.ms));
  }
  const c = it.k === 'passo' ? M.cartaoDoPasso(S.eventos, hoje ? t : dia, it.id) : it.k === 'ancora' ? M.cartaoDaAncora(S.eventos, t, it.id, dia) : M.cartaoDoEvento(S.eventos, t, it.id);
  if (!c && V.itemFeito) return `<div class="veu nv-veu" data-a="fecharItem"><div class="folha nv-folha folha-item" role="dialog" aria-label="Feito"><h2 class="nv-card-titulo u-m-0">${esc(V.itemFeitoTitulo || '')}</h2><p class="item-feito" role="status">${esc(V.itemEco || 'Feito. Um a menos.')}</p></div></div>`;
  if (!c) { V.item = null; return ''; }
  const passo = it.k === 'passo', pend = passo && c.estado === 'pendente', b = (txt, cls, attrs) => `<button class="nv-btn ${cls}" ${attrs}>${txt}</button>`;
  let acoes = '';
  const kitsC = passo ? kitsLig(c).map((k) => k.id) : [], checkInline = passo && hoje && pend && kitsC.length;
  const botaoKits = () => botaoDosKits(kitsC, t, 'Pronto');
  if (passo && hoje && pend) acoes = checkInline ? botaoKits() + b('+10 min', 'nv-btn-secundario', `data-a="adiar" data-p="${esc(c.id)}" data-ate="${t + 10 * MIN}"`) + b('Hoje não', 'nv-btn-quieto', `data-a="hojeNao" data-p="${esc(c.id)}"`)
    : b('Feito', 'nv-btn-principal', `data-a="feitoAntes" data-p="${esc(c.id)}"`) + b('+10 min', 'nv-btn-secundario', `data-a="adiar" data-p="${esc(c.id)}" data-ate="${t + 10 * MIN}"`) + b('Hoje não', 'nv-btn-quieto', `data-a="hojeNao" data-p="${esc(c.id)}"`);
  if (it.k === 'ancora' && hoje && !c.externo) acoes = (c.kit ? b('Abrir o ' + esc(c.kit.nome), 'nv-btn-principal', `data-a="kitFolha" data-v="${c.kit.id}"`) : '') + b('Hoje é diferente', 'nv-btn-secundario', 'data-a="excecao"');
  if (it.k === 'evento' && c.etapaHoje) acoes = b('Fiz a etapa de hoje', 'nv-btn-principal', `data-a="feitoAntes" data-p="${c.etapaHoje}"`);
  const daRotina = passo && S.cfg.passos.some((x) => x.id === c.id), cid = passo && c.id.startsWith('cap-') ? c.id.slice(4) : null;
  const hz = c.evento ? c.evento.id : null, etapa = passo && hz ? (c.etapas.find((e) => e.id === c.id) || null) : null;
  const daVez = it.k === 'evento' ? c.etapas.find((e) => e.id === c.etapaHoje) : etapa, pular = hoje && daVez && daVez.pulavel && !daVez.ok ? daVez : null;
  const mudar = [
    it.k === 'ancora' && !c.externo && hoje ? ['Só hoje', 'outra hora, outra pessoa busca, não tem hoje', 'data-a="excecao"'] : null,
    it.k === 'ancora' && !c.externo ? ['Na Minha semana', 'dias, horários, ida e volta, quem leva e busca', `data-a="editarAnc" data-v="${c.id}"`] : null,
    cid ? ['Mudar o anotado', 'texto, prazo, área ou devolver pro cesto', `data-a="editarCap" data-c="${cid}"`] : null,
    cid && c.estado !== 'feito' ? ['Quebrar em 3 pedaços', 'é grande demais: vira 3 fotos no cesto', `data-a="quebrar" data-c="${cid}"`] : null,
    etapa ? ['Esta etapa', 'nome e quando ela aparece', `data-a="editEtapa" data-h="${hz}" data-e="${etapa.id.split('-').pop()}"`] : null,
    hz ? ['O planejamento', 'datas' + (c.bilhete ? ' de ida e volta' : '') + ' e todas as etapas', 'data-a="aba" data-v="planejamento"'] : null,
    c.tipo === 'bloco' ? ['O projeto', 'tamanho, onde parou e dias dos blocos', 'data-a="aba" data-v="planejamento"'] : null
  ].filter(Boolean);
  const info = it.k === 'ancora' ? (c.externo ? 'Agenda do celular' : hoje ? 'Hoje' : M.NOME_DIA[M.diaSemana(dia)]) : it.k === 'evento' ? (c.evento.dias === null ? 'Sem data' : c.evento.dias === 0 ? 'Hoje' : 'Em ' + c.evento.dias + ' dias')
    : c.estado === 'feito' ? 'Feito' : (c.prazoTexto || 'Leva ' + c.dur + ' min') + (hoje ? '' : ' · ' + M.NOME_DIA[M.diaSemana(dia)]);
  const pHoje = passo && hoje && !V.itemFeito ? M.passosDoDia(S.eventos, t).find((x) => x.id === c.id) : null;
  if (pHoje) { const ag = M.quadroDoAgora(S.eventos, t).agora, ehAgora = ag && ag.id === pHoje.id;
    let card = vCartao(pHoje, t, { naFolha: true, vendo: !ehAgora });
    if (ehAgora) card = card.replace(/data-a="feito" /g, 'data-a="feitoAntes" ');
    return `<div class="veu nv-veu" data-a="fecharItem"><div class="folha nv-folha folha-item folha-rola" role="dialog" aria-label="${TIPOS[c.tipo][0]}: ${esc(c.titulo)}">
    <div class="entre"><span class="nv-rotulo">${esc(c.blocoNome || 'Hoje')} · ${M.fmtHora(pHoje.ms)}</span><button class="link" data-a="fecharItem">Fechar</button></div>
    ${card}
    ${vLigadoA(c, daRotina)}
    ${daRotina ? `<button class="link u-self-centro" data-a="editar" data-p="${esc(c.id)}">Mudar sempre, na Rotina ›</button>` : ''}
    ${mudar.length ? `<span class="nv-rotulo">Mudar</span><div class="nv-lista">${mudar.map((m) => `<button class="nv-linha linhabotao" ${m[2]}><span class="nv-linha-texto">${m[0]}<br><span class="nv-linha-valor">${m[1]}</span></span>${SETA}</button>`).join('')}</div>` : ''}</div></div>`; }
  return `<div class="veu nv-veu" data-a="fecharItem"><div class="folha nv-folha folha-item folha-rola" role="dialog" aria-label="${TIPOS[c.tipo][0]}: ${esc(c.titulo)}">
    <div class="entre"><span class="nv-rotulo">${passo ? M.fmtHora(c.ms) : it.k === 'ancora' ? 'Ida e volta' : 'Planejamento'}</span><button class="link" data-a="fecharItem">Fechar</button></div>
    <article class="nv-card is-agora area-${c.area} cartao tipo-${c.tipo} ${c.estado === 'feito' ? 'is-feito' : ''}" aria-label="${esc(c.titulo)}">
      <div class="nv-card-top u-m-0">${seloCartao(c)}${cid ? `<button class="link virar" data-a="editarCap" data-c="${cid}" data-virar="1" aria-label="Virar em outra coisa">Virar…</button>` : `<span class="nv-tempo-est">${esc(info)}</span>`}</div>
      ${porqueAgora(c)}
      ${c.tipo === 'avulsa' ? bilhetePapel(c) : `${c.tipo === 'rotina' ? caraTipo(c) : ''}<h2 class="nv-card-titulo u-m-0">${esc(c.titulo)}</h2>`}
      ${c.tipo !== 'rotina' ? caraTipo(c, false) : ''}
      ${passo && c.porque ? `<div class="nv-porque u-m-0"><span class="entre"><span class="nv-rotulo">Por quê</span>${vinculo(c.id)}</span><p>${esc(c.porque)}</p></div>` : ''}
      ${passo && c.passo && c.estado !== 'feito' ? `<p class="nv-passo u-m-0">${c.parou ? 'Parou em: <strong>' + esc(c.parou) + '</strong>' : 'Primeiro passo: <strong>' + esc(c.passo) + '</strong>'}</p>` : ''}
      ${passo && c.par ? `<p class="nv-par u-m-0"><span class="nv-par-icone" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 14 14"><path d="M3 1.5v11l9-5.5z"/></svg></span>Junto: ${esc(c.par)}</p>` : ''}
      ${checkInline ? kitsC.map((kid) => ((kc) => `<section class="bloco kit-hero check-inline area-${kc.k.area}" aria-label="${esc(kc.k.nome)}">${kitTopo(kc.k, `<button class="link" data-a="abrirKit" data-v="${esc(kid)}">Abrir no Kits</button>`)}${kc.html}</section>`)(kitCorpo(kid, true))).join('') : ''}
      ${V.itemFeito && c.estado === 'feito' ? `<p class="item-feito" role="status">${esc(V.itemEco || 'Feito. Um a menos.')}</p>` : acoes ? `<div class="nv-trio">${acoes}</div>` : ''}
      ${pular ? `<button class="link u-self-centro" data-a="pularEtapa" data-h="${hz}" data-e="${pular.e}">Pular esta etapa</button>` : ''}</article>
    ${it.k === 'ancora' && hoje && !c.externo ? vContasDaAncora(c.id, t) : ''}
    ${passo ? vLigadoA(c, daRotina) : ''}
    ${daRotina ? `<button class="link u-self-centro" data-a="editar" data-p="${esc(c.id)}">Na Minha semana ›</button>` : ''}
    ${mudar.length ? `<span class="nv-rotulo">Mudar</span><div class="nv-lista">${mudar.map((m) => `<button class="nv-linha linhabotao" ${m[2]}><span class="nv-linha-texto">${m[0]}<br><span class="nv-linha-valor">${m[1]}</span></span>${SETA}</button>`).join('')}</div>` : ''}</div></div>`;
}

// Faixa do fogo: tocar no nome abre o timer vivo (+1, +5, pausar). "Tirei" continua a um toque.
const faixaFogo = (f) => `<section class="nv-fogo" role="status"><span class="nv-fogo-ponto" aria-hidden="true"></span><button class="fogo-abrir" data-a="timerVivo" data-t="${f.tid}" aria-label="${esc(f.nome)} no fogo, ${f.pausado ? 'pausado' : mmss(f.restaMs) + ' no relógio'}. Abrir pra dar mais tempo ou pausar"><span class="nv-fogo-nome">${TIMER_QUENTE(f.tipo) ? '<b class="selo-alerta" aria-hidden="true">!</b>' : ''}${esc(f.nome)}</span><span class="nv-fogo-tempo">${f.pausado ? 'pausado' : mmss(f.restaMs)}</span></button><button class="nv-btn" data-a="tirar" data-t="${f.tid}">Tirei</button></section>`;
const novelinho = (f) => { const q = TIMER_QUENTE(f.tipo), tp = f.pausado ? 'pausado' : mmss(f.restaMs);
  return `<span class="car-novelinho ${q ? 'nv-fogo is-quente' : ''}" role="status"><button class="fogo-abrir" data-a="timerVivo" data-t="${f.tid}" aria-label="${esc(f.nome)}${q ? ' no fogo' : ''}, ${f.pausado ? 'pausado' : tp + ' no relógio'}. Abrir pra dar mais tempo ou pausar"><span class="nv-novelo-gira ${f.pausado ? 'is-parado' : ''}">${NOVELO_SVG}</span>${q ? '<b class="selo-alerta" aria-hidden="true">!</b>' : ''}<span class="nv-fogo-nome">${esc(Novelo.falaBaixa(f.nome))}</span><span class="nv-fogo-tempo nv-num">${tp}</span></button>${q ? `<button class="novelinho-tirei" data-a="tirar" data-t="${f.tid}">Tirei</button>` : ''}</span>`; };
const ICONE_TIMER = { cozinha: '<path d="M12 3c.8 3 4.5 4.6 4.5 9a4.5 4.5 0 0 1-9 0c0-2.2 1.1-3.6 2.3-4.6.1 1.7 1 2.8 2.2 3 .3-2.6-.9-4.6 0-7.4z"/>', maquina: '<rect x="4" y="3" width="16" height="18" rx="3"/><circle cx="12" cy="13" r="4.5"/><path d="M8 6.5h.01M11 6.5h4"/>' };
const iconeTimer = (tipo, tam) => `<svg width="${tam || 22}" height="${tam || 22}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONE_TIMER[tipo] || ICONE_TIMER.cozinha}</svg>`;
function anelTimer(a, tam) {
  const pct = a.total ? Math.min(1, a.restaMs / a.total) : 0;
  return `<div class="timer-anel tipo-${a.tipo} ${a.pausado ? 'is-pausado' : ''}" style="--tam:${tam}px"><svg class="nv-timer-anel" viewBox="0 0 96 96" aria-hidden="true"><circle class="trilho" cx="48" cy="48" r="40"/><circle class="progresso" cx="48" cy="48" r="40" stroke-dasharray="251.3" stroke-dashoffset="${(251.3 * (1 - pct)).toFixed(1)}" transform="rotate(-90 48 48)"/></svg>
    <div class="timer-centro"><span class="timer-icone">${iconeTimer(a.tipo, 26)}</span><b class="nv-num" role="timer">${mmss(a.restaMs)}</b><span>${a.pausado ? 'pausado' : 'pronto às ' + M.fmtHora(a.fim)}</span></div></div>`;
}
// O mesmo controle na tela de Timer e na folha que abre do quadro: mais tempo, pausar, tirar.
const controlesTimer = (a) => `<div class="grade3"><button class="nv-btn nv-btn-secundario" data-a="estender" data-t="${a.tid}" data-min="1">+1 min</button><button class="nv-btn nv-btn-secundario" data-a="estender" data-t="${a.tid}" data-min="5">+5 min</button><button class="nv-btn nv-btn-secundario" data-a="${a.pausado ? 'retomar' : 'pausar'}" data-t="${a.tid}">${a.pausado ? 'Continuar' : 'Pausar'}</button></div>
  <button class="nv-btn nv-btn-principal u-w100" data-a="tirar" data-t="${a.tid}">${a.tipo === 'maquina' ? 'Parar a máquina' : 'Tirei do fogo'}</button>`;
function vTimerVivo() {
  const a = M.timers(S.eventos, agora()).find((x) => x.tid === V.timerVivo && !x.acabou);
  if (!a) { V.timerVivo = null; return ''; }
  return `<div class="veu nv-veu" data-a="fecharTimerVivo"><div class="folha nv-folha" role="dialog" aria-label="${esc(a.nome)}">
    <div class="entre"><div><span class="nv-rotulo">${a.tipo === 'maquina' ? 'Máquina' : 'No fogo'}</span><h2 class="t-titulo u-mt-1 u-mr-0 u-mb-0 u-ml-0">${esc(a.nome)}</h2></div><button class="link" data-a="fecharTimerVivo">Fechar</button></div>
    ${anelTimer(a, 176)}${a.extraMin ? `<p class="t-legenda muted u-m-0 u-tc">+${Math.round(a.extraMin)} min além do combinado</p>` : ''}${controlesTimer(a)}</div></div>`;
}

const SINO = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21V6.5a2 2 0 0 1 4 0V21"/><path d="M7.5 12.5c2 .9 5 .9 7 0M7.5 15c2 .9 5 .9 7 0" class="fio-dedo"/><path d="M14.5 13.5c2 1 3.5 3 3 5.5" class="fio-dedo"/></svg>'; // fio no dedo: o lembrete do jeito antigo
// Contexto de agora, num lugar só (Pontas soltas, dica, cabe agora, sugestão, tempo livre): dentro de uma janela com toque
// em dia presencial (Correria/Leve), só sugere coisa da área da janela. Home ou fora de janela: sugere normal. (Antes: nome do bloco.)
// emMs: um horário de hoje (pra achar vão mais tarde); a janela que ainda não começou conta pelo horário marcado.
function contextoAgora(t, emMs) {
  const modelo = M.modeloDe(S.eventos, t), presencial = modelo === 'correria' || modelo === 'leve';
  const j = janelasDoDia(t).find((x) => x.comToque && (emMs == null ? x.ativa : emMs >= (x.comecou ? x.inicioReal : x.ini) && emMs < x.fim)) || null;
  const r = j ? ancorasComPeriodo().find((a) => a.id === j.id) : null, areaJ = j && presencial ? (r && r.area) || 'trabalho' : null;
  // Respiro (ex.: almoço): o agora dentro da janela é de outra área → voltam as sugestões curtas (até 15 min) enquanto ela durar.
  if (areaJ && emMs == null) { const ag = M.quadroDoAgora(S.eventos, t).agora;
    const ehIdaVolta = ag && ((S.cfg.ancoras || []).some((x) => x.id === ag.id || x.id + '-volta' === ag.id) || /^lem-/.test(String(ag.id)) || !!ag.idaVolta || !!ag.fixo); // ida e volta dentro do período: sigo dentro (sem respiro)
    if (ag && !ehIdaVolta && ag.id !== j.id && ag.id !== j.voltaPid && t < ag.ms + (ag.dur || 15) * MIN && !(ehAreaTrabalho(areaJ) ? ehAreaTrabalho(ag.area) : ag.area === areaJ)) return { janela: j, presencial, so: null, respiro: ag, curtoMax: 15, ateMs: ag.ms + (ag.dur || 15) * MIN }; }
  return { janela: j, presencial, so: areaJ };
}
const cabeNoContexto = (area, ctx, dur) => (!ctx.curtoMax || (dur || 15) <= ctx.curtoMax) && (!ctx.so || (ehAreaTrabalho(ctx.so) ? ehAreaTrabalho(area) : area === ctx.so));
// ---------- O que cabe na hora vaga (104) ----------
// Três baldes: o cesto, o que tem data chegando e a meta que não fecha sozinha. O lugar onde tu tá manda na escolha:
// trabalho presencial (ou qualquer outro período): só o que é dele. Trabalho de casa: o que é dele e, no máximo, uma coisa rapidinha de fora.
// Fora do expediente e na folga: nada do trabalho.
// Pausa dentro do trabalho (o almoço): só rapidinhas de fora. Dia devagar: uma foto só, e curta.
const durSabe = (x) => !!(x && x.dur && (x.dur !== 15 || x.durDita)); // 15 min é o padrão da ficha: só vale como tempo se a pessoa disse
const RAPIDA = /^(ligar|liga|mandar|manda|responder|responde|marcar|marca|agendar|agenda|confirmar|confirma|avisar|avisa|enviar|envia|pagar|paga|reservar|reserva|perguntar|pergunta|cancelar|cancela)(?![a-z])/; // resolve do celular mesmo
const ehRapida = (x) => (durSabe(x) ? x.dur <= 15 : RAPIDA.test(semAcento(tiraEmoji(String(x.titulo || ''))).toLowerCase().trim()));
function lugarDeAgora(t) {
  const j = janelasDoDia(t).find((x) => x.ativa && (x.comToque || x.periodo)) || null; if (!j) return { j: null };
  const r = ancorasComPeriodo().find((a) => a.id === j.id), area = (r && r.area) || 'trabalho', trab = ehAreaTrabalho(area), m = M.modeloDe(S.eventos, t);
  const px = trab ? M.passosDoDia(S.eventos, t).find((p) => (p.estado === 'feito' || p.estado === 'pendente') && !p.fixo && !p.idaVolta && !/-volta$|^lem-/.test(p.id) && p.id !== j.id && !ehAreaTrabalho(p.area) && p.ms > j.ini && p.ms <= t && t < p.ms + ((p.dur || 15) - 10) * MIN) : null, pausa = px ? px.ms + px.dur * MIN : 0; // até quando vai a pausa
  return { j, area, trab, so: trab ? m === 'correria' || m === 'leve' : true, pausa };
}
const ehDoLugar = (area, l) => (l.trab ? ehAreaTrabalho(area) : area === l.area);
function cabeNoVao(x, livre, l, t) { // x: { titulo, area, dur, durDita }
  if (livre < 10 || M.emDescanso(t) || M.areaPausada(x.area, t)) return false;
  if (durSabe(x) ? x.dur > Math.max(10, livre - 5) : livre < 30 && !ehRapida(x)) return false; // com folga pra não emendar; sem tempo dito, só em vão maior
  if (M.energia(S.eventos, t) === 'baixa' && durSabe(x) && x.dur > 15) return false;
  if (!l.j) return !ehAreaTrabalho(x.area) || !soNoExpediente(t); // na folga e fora do expediente, trabalho não aparece
  return (l.pausa ? ehRapida(x) && !ehDoLugar(x.area, l) : ehDoLugar(x.area, l) || (!l.so && ehRapida(x)));
}
const soNoExpediente = (t) => M.modeloDe(S.eventos, t) === 'livre' || ancorasComPeriodo().some((a) => ehPeriodo(a) && ehAreaTrabalho(a.area)); // tem período de trabalho na rotina: trabalho mora dentro dele
const DIA_INTEIRO = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
function metaQueFalta(t, noDia) { // a tarefa de uma meta que, do jeito que a semana tá marcada, não fecha
  const hoje = M.inicioDoDia(t), out = [], resta = 6 - Math.round((hoje - M.inicioSemana(t)) / DIA);
  M.missoes(S.eventos, t).filter((m) => !m.pausada && !m.completa).forEach((m) => { const cfg = (S.cfg.missoes || []).find((x) => x.id === m.id) || {}, da = (id) => M.metasDoPasso(id).some((x) => x.id === m.id);
    const ps = S.cfg.passos.filter((p) => p.ativo !== false && !p.data && da(p.id) && !M.recolhida(p, hoje)), as = (S.cfg.ancoras || []).filter((a) => a.dias && da(a.id) && !M.recolhida(a, hoje)); if (ps.concat(as).some((p) => noDia.has(p.id))) return;
    let vem = 0; for (let i = 1; i <= (cfg.janela === '4sem' ? 7 : resta); i++) if (ps.concat(as).some((p) => (p.dias || []).includes((M.diaSemana(t) + i) % 7))) vem++;
    if (cfg.janela === '4sem' ? vem : m.feitos + vem >= m.meta) return; const p = ps.find((x) => !out.some((y) => y.v === x.id));
    if (p) out.push({ k: 'meta', v: p.id, titulo: p.titulo, area: p.area, dur: p.dur, durDita: p.durDita, pq: 'pra tua meta' }); });
  return out;
}
function opcoesDoVao(t, livre, l) {
  const baixa = M.energia(S.eventos, t) === 'baixa', caps = M.capturas(S.eventos, t), noDia = new Set(M.passosDoDia(S.eventos, t).map((p) => p.id)), x = (c) => c.x || {};
  const gira = Math.imul(Math.round((t / MIN + livre) / 30), 2654435761) >>> 0, roda = (a) => a.map((_, i) => a[(i + gira) % a.length]); // cada vão começa de um lugar do cesto: não é sempre a mesma foto
  const sg = sugestao(t), ces = roda(caps.filter((c) => M.noRadar(c, t) && c.prazo === null).sort((a, b) => a.em - b.em).map((c) => ({ k: 'ces', v: c.cid, titulo: c.titulo, area: c.area, dur: x(c).dur, durDita: x(c).durDita, pq: c.deQuem ? c.deQuem + ' pediu' : durSabe(x(c)) ? fmtMin(x(c).dur) : '' })));
  const nota = (c) => (sg && sg.ref && sg.ref.cid === c.v ? -1 : livre >= 90 ? (durSabe(c) && c.dur >= 30 ? 0 : 1) : livre < 30 ? (durSabe(c) ? 0 : 1) : 0); ces.sort((a, b) => nota(a) - nota(b)); // vão grande puxa coisa grande; vão curto, o que tem tempo certo
  const data = M.adiante(S.eventos, t).filter((h) => h.k === 'tarefa' && h.id.startsWith('cap-') && h.n >= 1 && h.n <= 6 && !h.hora).map((h) => { const c = caps.find((q) => 'cap-' + q.cid === h.id); return c && { k: 'data', v: c.cid, n: h.n, titulo: c.titulo, area: c.area, dur: x(c).dur, durDita: x(c).durDita, pq: (h.ate ? 'até ' : 'é ') + (h.n === 1 ? 'amanhã' : DIA_INTEIRO[M.diaSemana(h.dia + 12 * M.HORA)]) }; }).filter(Boolean);
  const todas = [ces, data, metaQueFalta(t, noDia)].map((g) => g.filter((o) => cabeNoVao(o, livre, l, t))), mistura = (gs) => { const r = []; for (let i = 0; gs.some((g) => g[i]); i++) gs.forEach((g) => g[i] && r.push(g[i])); return r; };
  const em = (a, n) => a.reduce((r, o, i) => (i % n ? r[r.length - 1].push(o) : r.push([o]), r), []); let pags;
  if (baixa) pags = em(mistura(todas).sort((a, b) => (b.n === 1) - (a.n === 1)), 1);
  else if (l.j && !l.so && !l.pausa) { const D = mistura(todas.map((g) => g.filter((o) => ehDoLugar(o.area, l)))), F = mistura(todas.map((g) => g.filter((o) => !ehDoLugar(o.area, l)))); pags = D.length && F.length ? Array.from({ length: Math.max(D.length, F.length) }, (_, i) => [D[i], F[i]].filter(Boolean)) : em(D.length ? D : F, D.length ? 2 : 1); }
  else pags = em(mistura(todas), l.j ? 2 : 3);
  return pags;
}
// Reta final: "12 min pra sair · escola às 7h40" grande e o kit em contas ("falta garrafa e lanche"); tocar numa conta marca o item.
const SAI_SABE = [[/celular|telefone/, '📱'], [/carregador|cabo\b/, '🔌'], [/bateria|powerbank/, '🔋'], [/cracha|identidade|\brg\b|cnh|documento/, '🪪'], [/carteira|dinheiro/, '👛'], [/chave/, '🔑'], [/fone/, '🎧'], [/notebook|laptop|computador/, '💻'], [/lanche|marmita|almoco|comida/, '🍱'], [/fruta/, '🍎'], [/garrafa|agua\b/, '💧'], [/mochila/, '🎒'], [/bolsa/, '👜'], [/quimono|kimono/, '🥋'], [/tenis\b/, '👟'], [/roupa|camisa|uniforme/, '👕'], [/casaco|agasalho|blusa/, '🧥'], [/toalha/, '🧖'], [/remedio/, '💊'], [/oculos/, '👓'], [/guarda.?chuva/, '☂️'], [/caderno|livro|agenda\b/, '📓'], [/caneta|estojo/, '✏️'], [/brinquedo/, '🧸'], [/fralda/, '👶'], [/escova/, '🪥'], [/protetor/, '🧴'], [/cigarro|isqueiro|seda\b/, '🔥'], [/coleira|guia\b/, '🦮']];
const saiEmo = (nome) => { const k = semAcento(nome), r = pegaEmoji(nome) || (SAI_SABE.find((x) => x[0].test(k)) || [])[1] || emojiDoTexto(nome); return r || ''; };
// O que levar mora na própria foto (98): cada coisa é uma fotinha num segundo fio. Tocou, tá na mochila; quando tá tudo, o fio acende inteiro.
function vReta(p, t, sr, kitsP) {
  const falta = Math.ceil((sr.ms - t) / MIN), nome = Novelo.falaBaixa(sr.nome).replace(/^(o|a|os|as) /, ''), W = ($('tela') && $('tela').clientWidth) || 412, POR = W < 372 ? 4 : 5, MAX = POR * 2;
  const itens = kitsP.flatMap((id) => M.kit(S.eventos, t, id).itens.map((i) => Object.assign({ kit: id }, i))).map((i, n) => Object.assign(i, { n })), faltam = itens.filter((i) => !i.ok), foi = itens.length - faltam.length, novo = V.saiNovo; V.saiNovo = null;
  const lista = itens.length > MAX ? faltam.concat(itens.filter((i) => i.ok)).slice(0, MAX - 1).sort((a, b) => a.n - b.n) : itens, sobra = itens.length - lista.length, linhas = []; for (let i = 0; i < lista.length + (sobra ? 1 : 0); i += POR) linhas.push(lista.slice(i, i + POR));
  const fio = (r, l) => { const y = (x) => 7 + 9 * 4 * (x / 100) * (1 - x / 100) + (r % 2 ? -1 : 1) * Math.sin(x / 14), cv = (a, z) => { let d = ''; for (let i = 0; i <= 8; i++) { const x = a + (z - a) * i / 8; d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y(x).toFixed(1); } return d; }; // cada coisa que entrou acende o pedaço de fio dela
    const ok = !faltam.length ? cv(-1, 50) + cv(50, 101) : l.map((i, k) => (i.ok ? cv(k ? k * 100 / POR : -1, (k + 1) * 100 / POR) : '')).join(''); return `<svg viewBox="0 0 100 22" preserveAspectRatio="none" aria-hidden="true">${Novelo.la('vem', cv(-1, 50) + cv(50, 101))}${ok ? Novelo.la('foi', ok) : ''}</svg>`; };
  return `<p class="reta-tempo">${falta > 0 ? `<b class="nv-num">${falta} min</b> pra ${sr.firme ? 'começar' : 'sair'}` : sr.firme ? '<b>chegou a hora</b>' : '<b>hora de sair</b>'} · ${sr.firme ? '' : esc(nome) + ' '}às ${hFala(sr.hora)}${p.reuniao ? reuLapis(p) : ''}</p>
    ${itens.length ? `<div class="sai-leva ${faltam.length ? '' : 'is-tudo'}"><p class="nv-fala sai-falta" role="status">${!faltam.length ? 'tudo na mochila. pode ir.' : !foi ? 'toca no que já tá na mochila' : faltam.length > 1 ? 'faltam ' + faltam.length + ' coisas' : 'só falta: ' + esc(Novelo.falaBaixa(semEmo(faltam[0].nome)))}</p>
      ${linhas.map((l, r) => `<div class="sai-linha" style="--por:${POR}" role="group" aria-label="O que levar">${fio(r, l)}${l.map((i) => { const e = saiEmo(i.nome), nm = semEmo(i.nome); return `<button type="button" class="sai-it ${i.ok ? 'is-ok' : ''} ${novo === i.kit + '|' + i.nome ? 'novo' : ''}" data-a="item" data-k="${esc(i.kit)}" data-v="${esc(i.nome)}" data-on="${!i.ok}" aria-pressed="${!!i.ok}" ${i.extra ? 'aria-description="Só hoje. Segura pra tirar." data-segurar="tirarExtra"' : ''}><i class="vr-prend" aria-hidden="true"></i><span class="sai-papel"><span class="${e ? '' : 'is-letra'}">${e || esc(nm[0] || '·').toUpperCase()}</span></span><b>${esc(nm)}</b></button>`; }).join('')}${sobra && r === linhas.length - 1 ? `<button type="button" class="sai-it is-mais" data-a="kitNoCartao" data-p="${esc(p.id)}" aria-label="Ver as outras ${sobra} coisas"><i class="vr-prend" aria-hidden="true"></i><span class="sai-papel"><span class="is-letra">+${sobra}</span></span><b>o resto</b></button>` : ''}</div>`).join('')}</div>` : ''}`;
}
// Saiu e ainda não chegou (99): o novelo anda pelo caminho. O roxo do período só entra no Cheguei.
const camChega = (p) => { const d = ((p.idaVolta && p.idaVolta.desloc) || (p.fixo && p.fixo.desloc) || 0) * MIN; return d ? p.saiu + d : Math.max(p.ms, p.saiu + 5 * MIN); }; // sem tempo de caminho cadastrado, vale a hora marcada
function vCaminho(p, t) {
  const ch = camChega(p), pc = Math.max(0.04, Math.min(0.96, (t - p.saiu) / Math.max(MIN, ch - p.saiu))), y = (x) => 11 + 8 * 4 * (x / 100) * (1 - x / 100) + Math.sin(x / 13), cv = (a, z) => { let d = ''; for (let i = 0; i <= 14; i++) { const x = a + (z - a) * i / 14; d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y(x).toFixed(1); } return d; }, x = 13 + 74 * pc;
  return `<p class="cam-txt">saiu ${hFala(p.saiu)}${t < ch ? ' · chega lá pelas ' + hFala(Math.round(ch / MIN) * MIN) : ''}</p>
    <div class="cam-fio" aria-hidden="true"><svg viewBox="0 0 100 26" preserveAspectRatio="none">${Novelo.la('vem', cv(-2, 102))}${Novelo.la('foi', cv(-2, x))}</svg><span class="cam-p" style="left:9%"><i class="vr-prend"></i><b>🏠</b></span><span class="cam-p" style="left:91%"><i class="vr-prend"></i><b>${pegaEmoji(p.titulo) || iconeArea(p.area)}</b></span><span class="cam-novelo" style="left:${x.toFixed(1)}%"><span class="nv-novelo-gira">${NOVELO_SVG}</span></span></div>`;
}
// Hora vaga (104): dois pregadores vazios no fio dizem quanto tempo tem, e o cesto aparece embaixo com o que cabe.
// Tocou numa foto, ela voa pro fio e vira a foto de agora. "Só respira" vale pro vão inteiro (guardado: abrir o app de novo não insiste).
const livreTxt = (m) => (m < 60 ? m + ' min livres' : Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '') + (m < 120 ? ' livre' : ' livres'));
// Só respira (114): o fio afrouxa e vira rede. Primeiro duas respiradas, depois as frases trocam devagar. Nenhuma pede nada.
const RD_RESP = 16e3, RD_FRASE = 45e3, RD_FRASES = {
  livre: ['hoje o fio tá frouxo.', 'aproveita o ócio.', 'não fazer nada também conta.', 'fica aí. eu seguro o fio.', 'larga o celular também.', 'rede é feita de fio, sabia?', 'sem pressa nenhuma.', 'deixa o novelo dormir.', 'o cesto espera. tu descansa.'],
  dia: ['vai ver o céu.', 'curte teu dia.', 'pega um ventinho.'], noite: ['olha a lua.', 'a noite é tua.', 'baixa a luz. baixa o ritmo.'], folga: ['folga é folga.', 'o trabalho nem sabe que tu tá aqui.'],
  mad: ['o novelo tá dormindo.', 'a casa tá quieta.', 'nada pra agora.', 'olha a lua.', 'fica aí. eu seguro o fio.', 'tá cedo ainda.', 'baixa a luz. baixa o ritmo.'], claro: ['sem pressa.', 'o sol chegou primeiro.', 'o dia ainda tá enrolado.', 'vai ver o céu.', 'deixa o novelo acordar.', 'pega um ventinho.'],
  trab: ['pausa também é trabalho.', 'água, janela, ombro solto.', 'levanta um pouco.', 'o fio espera.', 'olha pra longe um minuto.'], desc: ['descanso não precisa de motivo.', 'nada pra encaixar aqui.', 'fica aí. eu seguro o fio.', 'deixa o novelo dormir.', 'sem pressa nenhuma.'] };
function redeLista(chave, t, tipo) { // a ordem muda a cada vão, e não repete até rodar todas
  let h = 7; for (const c of chave) h = (h * 31 + c.charCodeAt(0)) >>> 0; const base = tipo === 'livre' ? RD_FRASES.livre.concat(ehNoite(t) ? RD_FRASES.noite : RD_FRASES.dia, M.excecoes(S.eventos, t).folga ? RD_FRASES.folga : []) : tipo === 'mad' ? RD_FRASES[ceuDe(t)[0] ? 'mad' : 'claro'] : RD_FRASES[tipo];
  return base.map((tx, i) => [Math.imul(h ^ (i * 2654435761), 1597334677) >>> 0, tx]).sort((a, b) => a[0] - b[0]).map((x) => x[1]); }
function redeFala(chave, t, tipo) {
  if (!V.rede || V.rede.k !== chave) V.rede = { k: chave, t0: Date.now() - RD_RESP }; // abriu o app de novo: já tá descansando, não recomeça a respirada
  const s = Date.now() - V.rede.t0, q = vrQuieto(); if (s < RD_RESP && !q) { const n = Math.floor(s / 4e3); return { n, tx: n % 2 ? 'e solta.' : 'puxa o ar…', falta: 4e3 - (s % 4e3) }; }
  const l = redeLista(chave, t, tipo), i = (q ? 0 : Math.floor((s - RD_RESP) / RD_FRASE)) + Math.floor(V.rede.t0 / 6e4) % 97; return { n: 4 + i, tx: l[i % l.length], falta: RD_FRASE - ((s - RD_RESP) % RD_FRASE) };
}
const respirando = (t, ate) => ate > t && mget('fio.respira') === M.chaveDia(t) + '|' + ate; // tá na rede: ela dura até a hora combinada, não acaba 10 min antes
// A madrugada (118): o dia vira às 3h, mas enquanto a primeira foto tá longe o fio fica deitado na rede. Uma hora antes dela, estica e vem o Bom dia.
// Sai da rede quem já começou o dia (respondeu alguma foto) ou tocou em "ver o dia". Passou das 9h, já é hora vaga normal.
function madrugada(t) {
  const b = M.inicioDoDia(t), k = M.chaveDia(t); if (t >= b + 9 * M.HORA || mget('fio.noite') === k || !((S.cfg.passos || []).length || (S.cfg.ancoras || []).length)) return null;
  const ps = M.passosDoDia(S.eventos, t).filter((p) => p.ms); if (ps.some((p) => p.estado === 'feito' || p.estado === 'deixado' || p.saiu || (p.estado === 'pendente' && p.ms <= t)) || M.ativas(S.eventos, t).length) return null;
  const ini = ps.filter((p) => p.estado === 'pendente').reduce((r, p) => Math.min(r, p.ms), Infinity), ate = Math.min(ini - M.HORA, b + (ini < Infinity ? 9 : 5.5) * M.HORA); if (t >= ate) return null;
  return { ate, ini: ini < Infinity ? ini : null, sub: ini < Infinity ? 'o dia começa às ' + hFala(ini) : 'nada pendurado pra hoje', escuro: ceuDe(t)[0] }; }
function vVao(t, ate, o) {
  o = o || {}; let l = lugarDeAgora(t); if (l.pausa && l.pausa < ate) { ate = l.pausa; o.ateNome = l.j.curto || l.j.nome; } else if (l.j && l.j.fim < ate) { if (l.j.fim > t + 10 * MIN || respirando(t, l.j.fim)) { ate = l.j.fim; o.ateNome = ''; } else l = { j: null }; } // o vão acaba quando o lugar muda; nos últimos minutos, já vale o depois
  const dentro = l.j && !l.pausa, livre = Math.round((ate - Math.floor(t / MIN) * MIN) / MIN), chave = M.chaveDia(t) + '|' + ate, dep = o.ateNome ? Novelo.falaBaixa(tiraEmoji(o.ateNome).replace(/\s*\([^()]{1,24}\)\s*$/, '')).replace(/^(o|a) /, '') : '';
  const cx = (cls, cab, sub, resto) => `<section class="bloco car-vao ${cls}" data-livre="${livre}" data-ate="${ate}" aria-label="Hora vaga até ${hFala(ate)}"><div class="vg-tempo"><b>${cab}</b><span>${sub}</span></div>${resto}</section>`;
  const rede = (tipo, sub, pe) => { V.redeVi = { k: chave, ate, tipo, sub: semHtml(sub), roxo: !!dentro }; const perto = ate - t <= 5 * MIN, f = perto ? { n: 'fim', tx: 'o fio já tá esticando.', falta: 6e4 } : redeFala(chave, t, tipo); V.redeFalta = f.falta; return cx('is-respira is-rede', `<span class="rd-fala" data-n="${f.n}">${esc(f.tx)}</span>`, sub, pe); };
  if (o.mad) return rede('mad', esc(o.mad.sub), '<div class="vg-pe"><button type="button" class="link" data-a="noiteVer">ver o dia</button></div>');
  if (M.emDescanso(t)) return rede('desc', 'teu descanso, até ' + hFala(ate), '');
  if (mget('fio.respira') === chave) return rede(l.j && l.trab ? 'trab' : 'livre', 'te chamo às ' + hFala(ate) + (dep ? ', ' + esc(dep) : ''), `<div class="vg-pe"><button type="button" class="link" data-a="vaoVolta">${opcoesDoVao(t, livre, l).length ? 'quero uma foto' : 'sair da rede'}</button></div>`);
  const cab = dentro ? 'nada marcado' : o.titulo || livreTxt(livre), sub = (dentro && !o.barra ? esc(noJan(l.j)) + ', até ' : o.titulo && !dentro ? 'nada marcado até ' : 'até ') + hFala(ate) + (dep ? '. depois, ' + esc(dep) : ''), pags = opcoesDoVao(t, livre, l), n = pags.length; // no trabalho não é "livre": só não tem nada marcado
  if (!n) return cx('is-respira', cab, sub, `<p class="nv-fala vg-nada">${dentro && l.trab ? 'nada do trabalho esperando' : M.capturas(S.eventos, t).some((c) => M.noRadar(c, t)) ? 'nada no cesto cabe aqui' : 'nada esperando no cesto'}.</p><div class="vg-pe"><button type="button" class="link" data-a="vaoRespira" data-v="${esc(chave)}">só respira</button></div>`);
  if (!V.vao || V.vao.k !== chave) V.vao = { k: chave, i: 0 }; const pag = pags[V.vao.i % n], TORTO = [-5, 3, -3], cai = V.vao.cai; V.vao.cai = false;
  const foto = (x, i) => { const nome = semEmo(String(x.titulo).replace(/\s*\([^()]{1,24}\)\s*$/, '')); return `<div class="pt is-cima" style="--torto:${TORTO[i]}deg;--i:${i}"><button type="button" class="ct-foto area-${esc(x.area)}" data-a="vaoPega" data-k="${x.k}" data-v="${esc(x.v)}" aria-label="${esc(nome)}${x.pq ? ', ' + esc(x.pq) : ''}. Pendurar agora"><span class="ct-papel"><span class="vr-emo">${pegaEmoji(x.titulo) || iconeArea(x.area)}</span></span><span class="pt-tit">${esc(nome)}</span>${x.pq ? `<span class="pt-cabe">${esc(x.pq)}</span>` : ''}</button></div>`; };
  return cx(cai ? 'sobe' : '', cab, sub, `<div class="ct-cesto vg-cesto" role="group" aria-label="Cabe aqui"><div class="ct-borda" aria-hidden="true"></div><div class="ct-corpo"><div class="pt-lista" style="--por:${pag.length}">${pag.map(foto).join('')}</div></div></div>
    <div class="vg-pe">${n > 1 ? '<button type="button" class="link" data-a="vaoOutra">outras</button>' : ''}<button type="button" class="link" data-a="vaoRespira" data-v="${esc(chave)}">só respira</button></div>`);
}
// A foto sai do cesto e cresce até o lugar dela no fio; aí o cartão de verdade entra.
function vgVoa(papel, fim) {
  const el = vrEl(); if (!papel || !el || vrQuieto() || !papel.animate) { fim(); return; }
  const b = papel.getBoundingClientRect(), v = el.getBoundingClientRect(), cw = Math.min(360, v.width - 76), dx = v.left + v.width / 2 - b.left - b.width / 2, dy = v.top + 77 + 78 - b.top - b.height / 2, s = cw * 0.5 / b.width, c = papel.cloneNode(true); let foi = false;
  c.className += ' vg-voa ' + ((papel.closest('.ct-foto') || papel).className.match(/area-\S+/) || [''])[0]; c.setAttribute('aria-hidden', 'true'); c.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;--torto:0deg`; document.body.append(c); papel.style.visibility = 'hidden';
  const cx = papel.closest('.car-vao'); if (cx) rtAnima(cx, [{ opacity: 1, translate: '0 0' }, { opacity: 0, translate: '0 26px' }], { duration: 300, easing: 'ease-in', fill: 'forwards' });
  c.animate([{ transform: 'rotate(-5deg)' }, { transform: `translate(${dx * 0.55}px,${dy * 0.8 - 20}px) scale(${1 + (s - 1) * 0.55}) rotate(7deg)`, offset: 0.55 }, { transform: `translate(${dx}px,${dy}px) scale(${s})` }], { duration: 440, easing: 'cubic-bezier(.4,.1,.3,1)', fill: 'forwards' });
  const acaba = () => { if (foi) return; foi = true; V.vgPousa = true; try { fim(); } finally { V.vgPousa = false; } c.remove(); rtAnima(document.querySelector('#varal .vr-peca'), [{ scale: 0.7, opacity: 0.5 }, { scale: 1.03, opacity: 1, offset: 0.7 }, { scale: 1 }], { duration: 300, easing: 'ease-out' }); vrEmpurra(7); };
  setTimeout(acaba, 430);
}
// "o trabalho presencial" → "no trabalho presencial" (a janela falada como lugar)
const noJan = (j) => { const c = Novelo.falaBaixa(semNenhumEmoji(j.curto || j.nome)); return /^o /.test(c) ? 'no ' + c.slice(2) : /^a /.test(c) ? 'na ' + c.slice(2) : 'em ' + c; };
function acoesDoFim(j) { // na hora de fechar (e se passou, a pergunta)
  const hh = (ms) => String(new Date(ms).getHours()).padStart(2, '0') + ':' + String(new Date(ms).getMinutes()).padStart(2, '0');
  return j.fase === 'fim' ? `<div class="jan-fim-acoes"><button class="nv-btn nv-btn-principal" data-a="janelaFechaAgora" data-v="${esc(j.id)}">Fechei</button><button class="nv-btn nv-btn-secundario" data-a="periodoMais" data-v="${esc(j.id)}">Fico mais 30</button></div>`
    : j.fase === 'pergunta' ? `<div class="jan-fim-acoes is-pergunta"><p class="nv-fala u-m-0">fechou que horas?</p><div class="pj-linha"><input class="campo" type="time" id="jq-fim-${esc(j.id)}" value="${hh(j.fim)}" aria-label="Hora que fechou"><button class="nv-btn nv-btn-principal" data-a="janelaFim" data-v="${esc(j.id)}">Fechei</button></div><button class="nv-btn nv-btn-quieto" data-a="periodoMais" data-v="${esc(j.id)}">Ainda tô nele · mais 30</button></div>` : '';
}
// Período rodando: um pano roxo estendido atrás das fotos (o vrPinta desenha). Na barra dele, até quando vai e quanto falta; tocar abre o cartão do período (ajustar começo, fechar).
function molduraJanela(j, t, dentro) {
  const tot = Math.max(1, j.fim - j.inicioReal), pct = Math.max(0, Math.min(100, (t - j.inicioReal) / tot * 100)), ctx = contextoAgora(t);
  const rot = ctx.respiro ? 'respiro · ' + Novelo.falaBaixa(j.curto || j.nome).replace(/^(o|a) /, '') + ' segue até ' + hFala(j.fim) : noJan(j) + (t >= j.fim ? ' · passou das ' + hFala(j.fim) : ' · até ' + hFala(j.fim));
  const fimAcoes = acoesDoFim(j);
  return `<section class="jan-moldura" aria-label="${esc(noJan(j))} até ${hFala(j.fim)}">
    <div class="jan-dentro">${dentro}</div>
    <button class="jan-topo" data-a="abrirItem" data-k="passo" data-id="${esc(j.id)}" aria-label="${esc(noJan(j))} até ${hFala(j.fim)}. Abrir pra ajustar o começo ou fechar">
      <span class="jan-rotulo ${ctx.respiro ? 'is-respiro' : ''}"><span class="jan-ponto" aria-hidden="true"></span>${esc(rot)}</span>
      <svg class="jan-la" viewBox="0 0 100 6" preserveAspectRatio="none" aria-hidden="true"><line x1="0" y1="3" x2="100" y2="3" class="jan-la-trilho"/><line x1="${pct.toFixed(2)}" y1="3" x2="100" y2="3" class="jan-la-resta"/></svg></button>
    ${fimAcoes}</section>`;
}
const pendNome = (tit) => { const w = Novelo.falaBaixa(tiraEmoji(String(tit || '')).replace(/\s*\([^()]*\)\s*$/, '')).split(/\s+/).slice(0, 3); while (w.length > 1 && /^(a|o|as|os|da|do|de|das|dos|com|pra|pro|e|na|no|em)$/.test(w[w.length - 1])) w.pop(); return w.join(' '); }; // "tempo com a filha": fica tempo
// A lembrança do dia: um bilhete no prendedor, ao lado do teu rosto. Não ocupa linha nenhuma, então o varal fica sempre no mesmo lugar.
function vBilhete(t) { const ls = bilhetesDe(t), outro = M.chaveDia(t) !== M.chaveDia(agora()); if (!ls.length) return ''; const l = ls[0], n = ls.length;
  return `<button class="bilhete ${n > 1 ? 'tem-mais' : ''}" ${n > 1 && !l.vez ? `data-a="bilhetes"${outro ? ` data-v="${t}"` : ''}` : bilheteAbre(l)} aria-label="${n > 1 ? n + ' lembretes' : 'Lembrete'} ${outro ? 'do dia' : 'de hoje'}: ${esc(ls.map((x) => x.texto).join('; '))}"><i class="vr-prend" aria-hidden="true"></i><span>${l.hora ? `<b class="nv-num">${hTxt(l.hora)}</b> ` : ''}${esc(l.texto)}</span>${n > 1 ? `<em>+${n - 1}</em>` : ''}</button>`; }
function vBilhetes() { const outro = V.bilhetes !== true, ls = bilhetesDe(outro ? V.bilhetes : agora());
  return `<div class="veu nv-veu" data-a="bilhetesFecha"><div class="folha nv-folha" role="dialog" aria-label="Lembretes ${outro ? 'do dia' : 'de hoje'}"><div class="entre"><h2 class="t-titulo u-m-0">Pra lembrar ${outro ? 'nesse dia' : 'hoje'}</h2><button class="ic-btn" data-a="bilhetesFecha" aria-label="Fechar">✕</button></div>
    <div class="bilhetes">${ls.map((l) => `<button class="bilhete" ${bilheteAbre(l)}><i class="vr-prend" aria-hidden="true"></i><span>${l.hora ? `<b class="nv-num">${hTxt(l.hora)}</b> ` : ''}${esc(l.texto)}</span></button>`).join('')}</div></div></div>`; }
function vHoje() {
  const t = agora(), d = M.diaSemana(t), hora = new Date(t).getHours(), noite = madrugada(t);
  // Voltar depois de sumir: 2 dias ou mais sem abrir → um cartão só, sem culpa, uma vez. O que passou não vira lista.
  if (S.ultimaVisita && M.inicioDoDia(t) - M.inicioDoDia(S.ultimaVisita) >= 2 * DIA && !V.voltou) V.voltou = Math.round((M.inicioDoDia(t) - M.inicioDoDia(S.ultimaVisita)) / DIA);
  if (!S.ultimaVisita || t > S.ultimaVisita) S.ultimaVisita = t;
  // Faltam 10 min pra sair e ainda tem coisa pra pôr na mochila (ou fogo aceso): a foto da saída vem pra frente. Quem quiser ver outra, puxa o fio.
  const pt = M.porta(S.eventos, t), saiPt = pt && pt.ancora.tipo !== 'compromisso' && pt.ancora.perna !== 'volta' ? pt : null;
  if (saiPt && !V.vibrados.has('sai' + saiPt.chave)) { V.vibrados.add('sai' + saiPt.chave); V.deckId = null; V.fioBloco = null; vibrar([10, 60, 10]); }
  const chegou = chegadaNoPainel(t);
  const v = M.agoraEProximo(S.eventos, t), anc = M.proximaAncora(t, S.eventos), en = M.energia(S.eventos, t), b = M.baseados(S.eventos, t), hz = M.horizonte(S.eventos, t).slice(0, 3);
  // Ordem: cabeçalho → tempo → cartão do agora → depois → horizonte. O trio do cartão precisa caber acima da barra.
  const modeloHoje = M.modeloDe(S.eventos, t);
  const marca = `<div class="marca-fio" aria-label="fio da meada"><svg width="26" height="18" viewBox="0 0 26 18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M2 12c4 0 5-8 9-8s3 10 7 10 4-6 6-6"/><circle cx="24" cy="8" r="1.6" fill="currentColor"/></svg>fio</div>`;
  // Topo enxuto: o cumprimento e, embaixo, o dia (com a energia dentro do ▾). À direita, só tu. O logo mora na abertura: no Painel, a marca é o próprio fio.
  let h = `<header class="entre u-mt-1 topo-painel"><div class="u-col"><h1 class="t-titulo u-m-0">${noite && noite.escuro ? 'Ainda é noite' : hora < 12 && t < M.inicioDoDia(t) + DIA ? 'Bom dia' : hora >= 12 && hora < 18 ? 'Boa tarde' : 'Boa noite'}${S.cfg.nome ? ', ' + esc(S.cfg.nome) : ''}</h1>
    <button class="nv-rotulo troca-modelo" data-a="trocaModelo" aria-expanded="${!!V.trocaModelo}" aria-label="Hoje é ${M.NOME_MODELO[modeloHoje]}${en ? ', energia ' + en : ''}. Trocar só hoje">${M.NOME_DIA[d]} · ${M.NOME_MODELO[modeloHoje]}${M.NOME_MODELO[modeloHoje] !== M.NOME_MODELO[S.cfg.modeloDoDia[d]] ? ', só hoje' : ''}${en && en !== 'ok' && !V.energia ? ' · fio ' + (en === 'baixa' ? 'curto' : 'comprido') : ''} <span aria-hidden="true">▾</span></button></div>${vBilhete(t)}
    <button class="nv-avatar is-pequeno av-papel u-sem-borda u-clicavel ${S.cfg.foto ? 'tem-foto' : ''}" data-a="aba" data-v="voce" aria-label="Você: ajustes, metas e estatísticas">${rostoAv()}</button></header>`;
  // Primeiro uso, nada cadastrado: em vez de um dia vazio, o primeiro passo (uma coisa só).
  if (!(S.cfg.passos || []).length && !(S.cfg.ancoras || []).length && !M.capturas(S.eventos, t).length) h += `<section class="bloco comeco" role="status"><div class="fim-novelo">${Novelo.novelo({ tamanho: 'sm', parado: true })}</div><div class="u-col u-gap-2"><p class="nv-fala t-subtitulo u-m-0">teu fio ainda tá enrolado.</p><p class="t-corpo muted u-m-0">começa com uma coisa só, que tu faz quase todo dia. o resto vem depois.</p><button class="nv-btn nv-btn-principal" data-a="captura">+ a primeira coisa</button></div></section>`;
  if (V.voltou && V.voltou !== 'ok') h += `<section class="bloco voltou" role="status"><div class="fim-novelo">${Novelo.novelo({ tamanho: 'sm' })}</div><div class="u-col u-gap-2"><p class="nv-fala t-subtitulo u-m-0">voltou. o que passou, passou.</p><p class="t-corpo muted u-m-0">nada ficou te esperando. o fio começa de hoje.</p><button class="nv-btn nv-btn-principal" data-a="voltouOk">bora de hoje</button></div></section>`;
  // Troca do modelo do dia em 1 toque (U6): só hoje, com Desfazer; a Rotina não muda.
  if (V.trocaModelo) h += `<div class="nv-escolhas troca-modelo-ops" role="group" aria-label="Hoje é dia de">${TIPOS_DIA.map((m) => `<button type="button" class="nv-chip is-escolha ${m === modeloHoje ? 'is-selecionado' : 'is-filtro'}" aria-pressed="${m === modeloHoje}" data-a="modeloHoje" data-v="${m}">${M.NOME_MODELO[m]}</button>`).join('')}${en ? `<button type="button" class="nv-chip is-escolha is-filtro troca-energia" data-a="mudarEnergia" aria-label="Energia: ${en}. Mudar">fio ${en === 'baixa' ? 'curto' : en === 'boa' ? 'comprido' : 'normal'} · mudar</button>` : ''}<button type="button" class="nv-chip is-escolha is-filtro" data-a="excecao">algo mudou ${ehNoite(t) ? 'amanhã' : 'hoje'}?</button></div>`;
  // Fogo ligado aparece no topo do quadro, antes de tudo: esquecer a tela não pode virar esquecer o forno.
  const fogo = M.timers(S.eventos, t).filter((x) => x.tipo === 'cozinha' && !x.acabou);
  const idsAtivas = new Set(M.ativas(S.eventos, t).map((x) => x.pid));
  // (o fogo e os outros timers fora de tarefa moram no canto do carretel: novelinho girando; ver embaixo)
  const deManha = t < M.inicioDoDia(t) + 12 * M.HORA || M.blocoDeAgora(t).id === ((S.cfg.blocos || [])[0] || {}).id; // energia: perguntar só de manhã (COMUNICACAO §5)
  if ((!en && deManha && !noite) || V.energia) h += vEnergia(en); // de madrugada não pergunta como tu tá
  const hib = en === 'baixa' ? M.foraDoDia(S.eventos, t).filter((x) => x.motivo === 'hibernado').length : 0;
  const notas = (en === 'baixa' ? (hib ? ['fio curto: ' + hib + (hib === 1 ? ' coisa descansa' : ' coisas descansam') + ' até amanhã. não conta como deixada.'] : []) : []).concat(M.modoManha(S.eventos, t) ? ['Retomando o fio: só a manhã por enquanto.'] : [], M.notasDoDia(S.eventos, t).filter((x) => !/^Hoje é dia de /.test(x))).concat((S.cfg.areas || []).filter((a) => pausaTxt(a)).map((a) => a.nome + ' ' + pausaTxt(a) + '.'));
  const notasV = notas.filter((n) => !/^Hoje não tem:|: hoje é com |: hoje não precisa\./.test(n)); // "hoje não tem" vira nó frouxo no fio
  // Janela com fim que ficou sem toque: o fio pergunta e a pessoa ajusta a hora (começou / fechou)
  V.janAdia = V.janAdia || {}; const hh = (ms) => String(new Date(ms).getHours()).padStart(2, '0') + ':' + String(new Date(ms).getMinutes()).padStart(2, '0');
  janelasDoDia(t).filter((j) => j.comToque && !j.periodo).forEach((j) => { const nome = Novelo.falaBaixa(j.curto);
    if (!j.comecou && t > j.ini + 30 * MIN && !(V.janAdia[j.id + ':i'] > t)) h += `<section class="bloco pergunta-jan" data-jan="${esc(j.id)}"><p class="nv-fala u-m-0">${esc(nome)} começou que horas?</p>
      <div class="pj-linha"><input class="campo" type="time" id="jq-ini-${esc(j.id)}" value="${hh(j.ini)}" aria-label="Hora que começou"><button class="nv-btn nv-btn-principal" data-a="janelaIni" data-v="${esc(j.id)}">Comecei</button></div>
      <div class="acoes-2 de-2"><button class="nv-btn nv-btn-quieto" data-a="janelaNao" data-v="${esc(j.id)}">Não teve</button><button class="nv-btn nv-btn-quieto" data-a="janelaDepois" data-v="${esc(j.id)}:i">Depois</button></div></section>`;
    else if (j.comecou && (j.voltaPid || j.periodo) && t > j.fim + 30 * MIN && fechaPergunta(j.id)) h += `<section class="bloco pergunta-jan" data-jan="${esc(j.id)}"><p class="nv-fala u-m-0">${esc(nome)} fechou que horas?</p>
      <div class="pj-linha"><input class="campo" type="time" id="jq-fim-${esc(j.id)}" value="${hh(j.fim)}" aria-label="Hora que fechou"><button class="nv-btn nv-btn-principal" data-a="janelaFim" data-v="${esc(j.id)}">Fechei</button></div>
      <div class="acoes-2 de-1"><button class="nv-btn nv-btn-quieto" data-a="janelaAinda" data-v="${esc(j.id)}">Ainda tô nele</button></div></section>`; });
  if (notasV.length) h += `<section class="bloco u-col u-py-3 u-px-4 u-gap-1">${notasV.map((n) => `<span class="t-corpo">${esc(n)}</span>`).join('')}</section>`;
  if (d === 5 && hora >= 14 && !M.semanaDe(S.eventos, t, 0).fechada) h += `<button class="aviso u-bg-surface u-cor-ink u-sem-borda u-w100 u-tl u-clicavel" data-a="aba" data-v="revisao">${Novelo.novelo({ tamanho: 'sm', parado: true })}<span class="u-flex1">a semana já dá pra enrolar.</span>${SETA}</button>`;
  if (b.pergunta && !S.discreto) h += vPergunta(b.pergunta.bid);
  let trocaSaida = null;
  if (anc && anc.transicao) {
    if (!V.vibrados.has('anc' + anc.id + M.chaveDia(t))) { V.vibrados.add('anc' + anc.id + M.chaveDia(t)); vibrar([10, 60, 10]); }
    h += '<!--saida-->'; const pra = Novelo.falaBaixa(anc.curto || anc.nome).replace(/^(o|a|os|as) /, '');
    const avisoSaida = (soFogo) => `<section class="aviso area-${anc.area} u-bg-area u-cor-on-color">${soFogo ? '' : anc.desloc ? `Em ${anc.faltam} min: hora de sair pra ${esc(pra)}. ` : `Em ${anc.faltam} min: ${esc(anc.nome)}. `}${fogo.length ? 'Antes, tira do fogo: ' + fogo.map((f) => esc(f.nome)).join(' e ') + '.' : 'Bora fechar o que está aberto.'}</section>`;
    trocaSaida = (reta) => (reta ? (fogo.length ? avisoSaida(true) : '') : avisoSaida(false)); // com o cartão já dizendo o tempo, a faixa só fica se tiver fogo aceso
  }
  // A barra é o lugar de dizer "hoje tá diferente": tocar nela abre o imprevisto.
  // Fio da meada: a próxima âncora é o nó; as contas são o que vem antes dela. Tocar abre a folha da âncora.
  // Fio do bloco (como no caderno): o bloco de agora, com as tarefas em ordem; se o bloco tem âncora com hora, ela é o nó.
  // (as pílulas de timer saíram: os timers rodando moram no canto do carretel como novelinhos)
  // A trilha do bloco mora dentro do cartão de agora (uma linha do tempo só; tocar abre o bloco inteiro).
  const fb0 = M.fioDoBloco(S.eventos, t); if (V.fioBloco === fb0.bloco.id) V.fioBloco = null;
  const qd = M.quadroDoAgora(S.eventos, t), todosHoje = M.passosDoDia(S.eventos, t);
  // As fotos do dia: a do agora, a que a pessoa puxou (V.deckId) e o bloco de cada uma. Horário fixo também é foto.
  const agKit = qd.agora && String(qd.agora.id).endsWith('-kit') && qd.agora.rel ? qd.agora.rel.a : null, agId = qd.agora ? agKit || qd.agora.id : null, paradas = vrParadas(t, agId);
  const acha = (id) => { const p = todosHoje.find((x) => x.id === id); if (p) return p; const x = paradas.find((y) => y.id === id && y.k === 'ancora'), an = x && M.ancorasDoDia(t, true, S.eventos).find((y) => y.id === id); return an ? fixoComoPasso(an) : null; };
  const camP = todosHoje.find((p) => p.saiu && p.estado === 'pendente' && t < Math.max(p.ms, camChega(p)) + 30 * MIN) || null; // saiu: até chegar, a foto do caminho é a do agora
  const saiP = camP || (saiPt ? todosHoje.find((p) => p.id === saiPt.ancora.id && p.estado === 'pendente') || null : null);
  if (V.deckId && ((saiP ? V.deckId === saiP.id : V.deckId === agId) || !paradas.some((x) => x.id === V.deckId))) V.deckId = null;
  const vendo = V.deckId ? acha(V.deckId) : null, blVendo = V.deckId ? (paradas.find((x) => x.id === V.deckId) || {}).bl || null : null;
  const blVer = blVendo || V.fioBloco, fb = blVer && blVer !== fb0.bloco.id ? M.fioDoBloco(S.eventos, t, blVer) : fb0;
  if (qd.agora) v.agora = qd.agora;
  const passouV = qd.passou.filter((x) => !String(x.id).endsWith('-kit')); // a Hora de sair que passou não vira ponta solta
  // (a caixa "pontas de antes" saiu: elas ficam penduradas no fio, no horário delas)
  // Sem tarefa agora, o painel ainda diz em que bloco você está e o que está fazendo (às 14h de quinta: trabalhando).
  const blA = M.blocoDeAgora(t), fimBl = M.inicioDoDia(t) + M.hm(blA.ate === '24:00' ? '23:59' : blA.ate) * MIN, ehTrab = false; // (saiu "bloco chamado trabalho = trabalhando": o trabalho aparece pela moldura do Período)
  const depois = M.passosDoDia(S.eventos, t).filter((p) => p.estado === 'pendente' && p.ms > t).sort((a, b) => a.ms - b.ms)[0];
  // Carretel: um cartão só. Em cima o que já foi (o fio, com as pontas de antes penduradas), no meio o agora, embaixo o próximo espiando.
  const hCar = h.length;
  h += `<section class="fio-painel car-foi" aria-label="${esc(fb.bloco.nome)}"><!--topo--></section>`;
  const h0 = h.length;
  // Arrastar (ou tocar numa foto do lado) puxa o varal e mostra outra tarefa do dia, sem fazer nada com ela.
  const deck = paradas.map((x) => x.id);
  const proxDoFio = !vendo && !v.agora && !V.fioBloco ? todosHoje.filter((p) => p.estado === 'pendente' && p.ms > t && fb.contas.some((c) => c.id === p.id)).sort((x, y) => x.ms - y.ms)[0] || null : null;
  // Olhando outro bloco pelas setas: o cartão acompanha o fio e mostra uma tarefa daquele bloco, não o agora.
  const doOutro = !vendo && V.fioBloco ? (() => { const ps = fb.contas.map((c) => todosHoje.find((p) => p.id === c.id)).filter(Boolean); return ps.find((p) => p.estado === 'pendente') || ps[ps.length - 1] || null; })() : null;
  if (!vendo && !V.fioBloco) V.redeVi = null; // quem põe é a rede, se ela tiver na tela (vVao); espiando outra foto, vale a de antes
  let vaoAte = null; // hora vaga: o próximo do vão é o próprio "depois"
  // A hora vaga acaba na hora de SAIR (não na de chegar); 20 min antes da saída o vão vira o cartão dela, em reta final.
  const saiDe = (p) => p.ms - (((p.fixo && p.fixo.desloc) || (p.idaVolta && p.idaVolta.desloc) || 0) * MIN), naReta = (p) => !!p && (p.ms - saiDe(p) > 0 || p.firme && p.ms > t && temHoraDela(p)) && t >= saiDe(p) - 20 * MIN;
  const quenteP = v.agora && !M.ativas(S.eventos, t).some((x) => !x.pausada) ? [todosHoje.filter((p) => p.estado === 'pendente' && p.ms > t && !String(p.id).endsWith('-kit')).sort((x, y) => x.ms - y.ms)[0]].find((p) => p && p.firme && !p.fixo && !p.idaVolta && naReta(p)) || null : null; // só se for a próxima: com outra foto antes dela, não fura a fila
  const primeira = !vendo && !v.agora && !V.fioBloco && depois && !paradas.some((x) => x.ms <= t) ? depois : null, cedo = primeira && !noite && !naReta(primeira) && (primeira.ms - t <= 2 * M.HORA || t < M.inicioDoDia(t) + M.hm(iniDia()) * MIN) ? primeira : null; // perto da primeira, ou ainda de madrugada
  const faseFim = (j) => !j.periodo || !j.comecou || t < j.fim - 5 * MIN ? null : t < j.fim + 30 * MIN ? 'fim' : fechaPergunta(j.id) ? 'pergunta' : null;
  const janV = !vendo && !doOutro && !V.fioBloco ? janelasDoDia(t).find((j) => j.comToque && (j.ativa || faseFim(j))) || null : null; // dentro do trabalho: a janela vira moldura do cartão
  if (janV) janV.fase = faseFim(janV);
  const fimVendo = !vendo && V.deckId ? paradas.find((x) => x.id === V.deckId && x.k === 'fim') || null : null, fimDaVez = janV && janV.fase && !v.agora && !V.fioBloco && !doOutro ? paradas.find((x) => x.pai === janV.id) || null : null;
  if (fimVendo) h += vCartaoFim(fimVendo, t, { deck });
  else if (vendo) h += vCartao(vendo, t, { vendo: true, deck, agoraId: v.agora && v.agora.id });
  else if (doOutro) h += vCartao(doOutro, t, { vendo: true, deck, agoraId: v.agora && v.agora.id });
  else if (V.fioBloco) h += `<section class="bloco"><span class="nv-rotulo">${esc(fb.bloco.nome)}</span><h2 class="t-titulo u-mt-1 u-mr-0 u-mb-2 u-ml-0">Nada marcado neste bloco</h2><p class="t-corpo muted u-m-0">As setas levam pros outros blocos.</p></section>`;
  else if (camP) h += vCartao(camP, t, { deck, agoraId: camP.id });
  else if (saiP) { marcarExibido(saiP, t); h += vCartao(saiP, t, { saida: true, proxima: true, deck, agoraId: v.agora && v.agora.id, kitsSai: saiPt.passo && saiPt.passo.id !== saiP.id && !String(saiPt.passo.id).endsWith('-kit') ? saiPt.passo.kits || [saiPt.passo.kit] : [] }); }
  else if (quenteP) h += vCartao(quenteP, t, { proxima: true, deck, agoraId: v.agora && v.agora.id }); // o que não pode esperar vem pra frente, igual no topo do celular
  else if (v.agora) { const ida = String(v.agora.id).endsWith('-kit') && v.agora.rel ? todosHoje.find((p) => p.id === v.agora.rel.a && p.estado === 'pendente') : null; marcarExibido(v.agora, t); h += vCartao(ida || v.agora, t, { deck, saida: !!ida }); }
  else if (fimDaVez) h += vCartaoFim(fimDaVez, t, { deck }); // chegou a hora de fechar: a foto do fim vem pra frente
  else if (janV) { // dentro da janela, sem tarefa marcada: o cartão é o vão (até a próxima ou o fim da janela)
    const prDentro = todosHoje.filter((p) => p.estado === 'pendente' && p.ms > t && p.ms < janV.fim && p.id !== janV.voltaPid && !String(p.id).endsWith('-kit')).sort((x, y) => x.ms - y.ms)[0] || null, ate = prDentro ? saiDe(prDentro) : janV.fim;
    if (naReta(prDentro)) h += vCartao(prDentro, t, { proxima: true, deck, agoraId: null }); else
    h += vVao(t, ate, { barra: true, ateNome: prDentro ? Novelo.falaBaixa(prDentro.titulo) : '' }).replace('class="bloco car-vao', 'class="bloco car-vao jan-livre');
  }
  else if (noite) h += vVao(t, noite.ate, { mad: noite });
  else if (cedo) h += vCartao(cedo, t, { proxima: true, cedo: true, deck, agoraId: null }) + `<p class="nv-fala cedo-fala">${esc(cedoFala(t, paradas))}</p>`; // antes da primeira foto: já é o dia novo, com ela no meio
  else if (proxDoFio && !naReta(proxDoFio) && (Math.floor((saiDe(proxDoFio) - t) / MIN) >= 10 || respirando(t, saiDe(proxDoFio)))) { vaoAte = proxDoFio; h += vVao(t, saiDe(proxDoFio), { ateNome: Novelo.falaBaixa(proxDoFio.titulo) }); }
  else if (proxDoFio && naReta(proxDoFio)) h += vCartao(proxDoFio, t, { proxima: true, deck, agoraId: null }); // saída sem kit: também vira Hora de sair (antes dizia "tempo livre")
  else if (proxDoFio) { // sem tarefa agora: a frente mostra a próxima tarefa do fio (o mesmo que a Agenda mostra), com uma faixa do que você está fazendo
    h += vCartao(proxDoFio, t, { vendo: true, proxima: true, deck, faixa: 'Agora: ' + (ehTrab ? 'trabalhando' : 'tempo livre') + ' · até ' + M.fmtHora(proxDoFio.ms) });
  }
  else if (v.livreAte && (Math.floor((v.livreAte.ms - t) / MIN) >= 10 || respirando(t, v.livreAte.ms))) { h += vVao(t, v.livreAte.ms, { ateNome: Novelo.falaBaixa(v.livreAte.titulo || '') }); }
  else if (v.livreAte) h += `<section class="bloco"><span class="nv-rotulo">Agora · ${esc(blA.nome)}</span><h2 class="t-titulo u-mt-1 u-mr-0 u-mb-2 u-ml-0">Tempo livre até ${M.fmtHora(v.livreAte.ms)}</h2><p class="t-corpo muted u-m-0">Depois: ${esc(v.livreAte.titulo)}. Eu te chamo.</p></section>`;
  else if (depois && !V.fioBloco && (Math.floor((Math.min(saiDe(depois), fimBl > t ? fimBl : saiDe(depois)) - t) / MIN) >= 10 || respirando(t, Math.min(saiDe(depois), fimBl > t ? fimBl : saiDe(depois))))) { const ate = Math.min(saiDe(depois), fimBl > t ? fimBl : saiDe(depois));
    if (ate === saiDe(depois)) vaoAte = depois; h += vVao(t, ate, { ateNome: ate === saiDe(depois) ? Novelo.falaBaixa(depois.titulo) : '' }); }
  else if (depois) h += `<section class="bloco bloco-agora"><span class="nv-rotulo">Agora · ${esc(blA.nome)}</span><h2 class="t-titulo u-mt-1 u-mr-0 u-mb-2 u-ml-0">Nada marcado agora</h2><p class="t-corpo muted u-m-0">Segue no teu ritmo. O próximo está logo abaixo, e eu te chamo.</p></section>`;
  else if (!ehNoite(t) && inicioDaNoite(t) - t >= 10 * MIN) h += vVao(t, inicioDaNoite(t), { titulo: M.inicioDoDia(t) + 12 * 60 * MIN > t ? 'manhã livre' : 'tarde livre', ateNome: '' });
  else { const ok = paradas.filter((x) => x.estado === 'ok' && x.k !== 'fim').length, mIds = [...new Set(M.resumoDoDia(S.eventos, t).feitos.flatMap((f) => M.metasDoPasso(f.pid).map((m) => m.id)))], mts = mIds.length ? M.missoes(S.eventos, t).filter((m) => mIds.includes(m.id)) : []; // as fotos do dia já tão no fio: o recado não precisa listar
    h += `<section class="bloco fim-dia dia-fechado"><h2 class="nv-fala t-titulo u-m-0">dia fechado.</h2>
      <p class="nv-fala u-m-0">${ok ? ok + (ok === 1 ? ' foto no fio.' : ' fotos no fio.') + ' agora descansa.' : 'dia calmo. tá tudo bem também.'}</p>
      ${mts.map((m) => `<span class="dia-meta"><span class="chip-novelo is-roxo">${Novelo.novelo({ tamanho: 'sm', parado: true })}</span>mais uma volta: ${esc(Novelo.falaBaixa(m.nome))}</span>`).join('')}</section>${vAmanhaFio(t)}`; }
  // Dentro de um período rolando (mesmo olhando outra foto dele): o pano fica estendido atrás, com até quando vai.
  const cId = (h.slice(h0).match(/id="cartao" data-arrasta="([^"]*)"/) || [])[1] || null, cPar = cId ? paradas.find((x) => esc(x.id) === cId) : null;
  const perV = janV || janelasDoDia(t).find((j) => (j.comToque || j.periodo) && j.ativa) || null, noPano = !!(perV && (janV || (cPar && (cPar.id === perV.id || cPar.pai === perV.id || (cPar.ms >= perV.ini && cPar.ms < perV.fim)))));
  if (noPano) { if (!janV || (cPar && cPar.k === 'fim')) perV.fase = null; h = h.slice(0, h0) + molduraJanela(perV, t, h.slice(h0)); }
  { const mostrado = vendo || doOutro || (!V.fioBloco && saiP) || v.agora || (vaoAte ? null : proxDoFio) || null;
    const reta = /class="nv-card[^"]*is-reta/.test(h.slice(hCar)), fechado = /class="bloco fim-dia dia-fechado/.test(h.slice(h0));
    // Chegou a hora: se é a do cartão, ele chega balançando; se tem outra na frente, a linha de baixo avisa e leva até ela.
    const pc = chegou ? todosHoje.find((p) => p.id === chegou.pid && p.estado === 'pendente' && p.ms <= t) : null, anima = !!(pc && chegou.anima), noCartao = pc && mostrado && mostrado.id === pc.id; if (chegou) chegou.anima = false;
    if (anima && noCartao) h = h.replace(/(<article class="nv-card )([^>]*id="cartao")/, '$1chegou $2');
    const linhaChegou = pc && !noCartao ? `<button class="car-depois is-chegou ${anima ? 'chegou' : ''}" data-a="deckVer" data-v="${esc(pc.id)}"><span class="nv-rotulo">chegou a hora</span><span class="car-depois-txt">${esc(Novelo.falaBaixa(nomeCurto(pc.titulo)))}, ${hFala(pc.ms)}</span></button>` : '';
    // Timers fora de tarefa (ou de tarefa que não é a do cartão): novelinho no canto do carretel. O do cartão vira selinho lá dentro;
    // o próprio da tarefa iniciada mora no cronômetro dela.
    const soltos = M.timers(S.eventos, t).filter((x) => !x.acabou && !(mostrado && x.pid === mostrado.id && M.chaveDia(x.inicio) === M.chaveDia(t)) && !(x.pid && !x.solto && idsAtivas.has(x.pid)));
    const novelinhos = soltos.length ? `<div class="car-novelinhos" aria-label="Timers rodando">${soltos.map(novelinho).join('')}</div>` : '';
    // O varal: a cena (cartão, hora vaga…) no meio do fio, com as outras fotos dos lados
    const agoraNoFio = !vendo && !fimVendo && !V.fioBloco ? cId && v.agora ? agId : null : agId, iniBl = (id) => { const bs = S.cfg.blocos || [], i = bs.findIndex((x) => x.id === id); return M.inicioDoDia(t) + M.hm(i > 0 ? bs[i - 1].ate : iniDia()) * MIN; };
    const cena = h.slice(h0).replace(/(<article class="nv-card [\s\S]*?<\/article>)/, '<div class="vr-peca"><i class="vr-prend e" aria-hidden="true"></i><i class="vr-prend d" aria-hidden="true"></i>$1</div>');
    const varal = vVaral(cena, t, { paradas, id: cPar ? cPar.id : null, agId: agoraNoFio, per: perV && (perV.ativa || perV.fase || (cPar && cPar.pai === perV.id)) ? perV : janelasDoDia(t).find((j) => j.ativa) || null, reta, fecha: fechado, volta: !fechado && !!vendo && !v.agora && !depois && ehNoite(t), cedo: !!cedo || (!!cPar && !fechado && !v.agora && !paradas.some((x) => x.ms <= t)), ref: !cPar && V.fioBloco ? iniBl(V.fioBloco) : null, ate: M.inicioDoDia(t) + DIA });
    let topo = vTopoFio(fb, fb0.bloco.id, noite && noite.escuro && !vendo && !V.fioBloco ? 'Madrugada' : ''); const vg = (h.slice(h0).match(/car-vao[^>]*data-livre="(\d+)"/) || [])[1], fa = fb.ancora ? fb.ancora.faltam : 0;
    if (reta || trocaSaida || (vg && Math.abs(+vg - fa) <= 1)) topo = topo.replace(/<span class="fio-num nv-num">[^<]*<small>[^<]*<\/small><\/span>/, ''); // o tempo pra sair aparece uma vez só
    const voltar = !fechado && !V.noveloNoFio ? `<button class="fio-agora-chip" data-a="deckAgora" aria-label="Voltar pro agora, ${M.fmtHora(t)}"><span class="nv-novelo-gira">${NOVELO_SVG}</span><span class="nv-num">agora · ${M.fmtHora(t)}</span></button>` : '';
    h = h.slice(0, hCar) + `<section class="carretel ${reta ? 'is-reta' : ''}" id="carretel">` + novelinhos + h.slice(hCar, h0).replace('<!--topo-->', () => topo + voltar) + varal + linhaChegou + vrSemHoje(fb, t) + `</section>`; }
  if (!h.includes('nv-dica') && !h.includes('class="cabe') && !h.includes('car-vao')) h += dicaAmigo(t, v.agora && !doOutro && !V.deckId ? v.agora : null); // no máximo uma dica por momento
  // (o fio não mora mais dentro do cartão)
  // Próxima: uma só, recolhida (o dia inteiro fica na Agenda).
  const prox = M.passosDoDia(S.eventos, t).filter((p) => p.estado === 'pendente' && !p.atras && (!v.agora || p.id !== v.agora.id) && p.ms >= (v.agora ? v.agora.ms : t - 30 * MIN)).sort((a, b) => a.ms - b.ms).slice(0, 1);
  if (false && prox.length) h += `<span class="nv-rotulo u-mt-1">Próxima</span><div class="agenda-cartoes">${prox.map((depois) => { const cd = M.cartaoDoPasso(S.eventos, t, depois.id) || { tipo: 'rotina' };
    const nCk = depois.kit && S.cfg.kits[depois.kit] ? S.cfg.kits[depois.kit].itens.length : 0;
    return linhaItem({ k: 'passo', id: depois.id, tipo: cd.tipo, area: depois.area, titulo: depois.titulo, hora: M.fmtHora(depois.ms), selo: nCk ? nCk + ' itens pra ticar' : depois.blocoNome || cd.selo, sub: depois.dur + ' min' }); }).join('')}</div>`;
  if (false) h += `<button class="linhabotao mais-tarde" data-a="aba" data-v="agenda"><span>Mais tarde: ${fb.proximos.filter((x) => x.n).map((x) => esc(x.nome) + ' · ' + x.n).join(' · ')}</span>${SETA}</button>`;
  // Resgate: o que já passou hoje, discreto, no fim. Abre uma folha pra trazer de volta.
  const rd = M.resumoDoDia(S.eventos, t), nf = rd.feitos.length, nd = rd.deixados.length;
  const linhaDia = nf || nd ? `<button class="linhabotao resumo-dia" data-a="verDia"><span class="u-flex1">${nf ? 'O dia até aqui' : 'O que passou hoje'}</span>${SETA}</button>` : '';
  // Horizonte desce pro fim: é contexto, não ação.
  h += vHorizonteFio(t);
  // "Hoje: n feitos" mora na folha do bloco e no novelo (o painel fica só com Passou, o cartão e o horizonte)
  return trocaSaida ? h.replace('<!--saida-->', () => trocaSaida(/id="carretel"/.test(h) && /class="carretel is-reta/.test(h))) : h;
}

// No horizonte, no Painel: o fio sai do novelo de hoje e o que vem fica pendurado nele. Foto = pra fazer, bilhete = pra lembrar.
// Perto é grande e aceso, longe é pequeno e apagado. Cada dia que passa, tudo anda um pouco pra cá.
const hzAbre = (x) => x.k === 'feriado' ? `data-a="ferAbre" data-v="${x.fer}"` : x.k === 'volta' ? `data-a="recolhe" data-v="${esc(x.id)}"` : x.k === 'lembrete' ? `data-a="lemFolha" data-v="${esc(x.id)}"` : x.k === 'evento' ? `data-a="abrirItem" data-k="evento" data-id="${esc(x.id)}"` : x.k === 'compromisso' ? 'data-a="aba" data-v="agenda"' : `data-a="abrirItem" data-k="${x.k === 'saida' ? 'ancora' : 'passo'}" data-id="${esc(x.id)}" data-dia="${x.dia + 12 * 60 * MIN}"`;
const HZ_ATE_LA = ' Fica na Agenda até lá.'; // o app conta pra onde a foto foi
const HZ_CURTO = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const HZ_RABISCO = '<svg viewBox="0 0 24 24" class="cb-ico" aria-hidden="true"><path d="M4 8c2.7-3 5.3 3 8 0s5.3 3 8 0M4 15.5c2.7-3 5.3 3 8 0"/></svg>';
const hzLembra = (x) => x.k === 'lembrete' || x.k === 'volta' || x.k === 'feriado', hzNome = (x) => semEmo(String(x.titulo).replace(/\s*\([^()]{1,24}\)\s*$/, '')) + (x.k === 'volta' ? ' volta' : ''), hzEmo = (x) => pegaEmoji(x.titulo) || (hzLembra(x) ? (x.k === 'lembrete' && (S.cfg.lembretes || []).some((l) => l.id === x.id && l.semEmoji) ? '' : emojiDoTexto(x.titulo)) || HZ_RABISCO : iconeArea(x.area)); // bilhete não tem área: o desenho sai do que tá escrito
const hzTira = (x) => { if (x.dias) return x.dias.length === 7 ? 'todo dia' : x.dias.length > 2 ? x.dias.length + ' dias' : x.dias.map((d) => DIA_CURTO[d]).join(' '); if (x.n === null) return 'um dia'; const d = new Date(x.dia);
  return x.n === 0 ? 'hoje' : x.n === 1 ? 'amanhã' : x.n < 7 ? DIA_CURTO[d.getDay()] + ' ' + d.getDate() : d.getDate() + ' ' + HZ_CURTO[d.getMonth()]; }; // a data mora na tira da foto, no lugar da hora
const hzSub = (x) => x.k === 'feriado' ? 'feriado' : x.n > 300 && x.dia ? 'de ' + new Date(x.dia).getFullYear() : [x.dias && x.dias.length > 2 && x.dias.length < 7 ? x.dias.map((d) => DIA_CURTO[d][0]).join(' ') : '', x.hora && x.k !== 'volta' ? hTxt(x.hora) : '', x.ate ? 'ou antes' : ''].filter(Boolean).join(' ');
const hzPerto = (x) => x.n !== null && x.n <= 1 ? 'is-perto' : x.n === null || x.n > Math.max(6, x.antes || 0) ? 'is-longe' : 'is-semana';
const hzFoto = (x, estilo, cls) => { const sub = hzSub(x), hoje = M.inicioDoDia(agora()); return `<button class="rt-foto hz-no area-${esc(x.area || 'pessoal')} ${hzLembra(x) ? 'is-lembra' : ''} ${cls || (x.dias ? 'is-semana' : hzPerto(x))}" style="${estilo}" ${hzAbre(x)} data-hz="${esc(x.k + '|' + x.id)}" aria-label="${esc(hzNome(x))}, ${x.dias ? 'toda ' + x.dias.map((d) => DIA_CURTO[d]).join(', ') : x.n === null ? 'sem data' : (x.ate ? 'até ' : '') + hzFalta({ data: x.dia }, hoje) + (x.n > 1 ? ', ' + hzTira(x) : '')}${x.hora ? ', ' + hTxt(x.hora) : ''}, ${hzLembra(x) ? 'lembrete' : 'tarefa'}"><i class="vr-prend" aria-hidden="true"></i><span class="vr-emo">${hzEmo(x)}</span><small class="nv-num">${hzTira(x)}</small><em><b>${esc(hzNome(x))}</b>${sub ? `<i>${esc(sub)}</i>` : ''}</em></button>`; };
function vHorizonteFio(t) {
  const nh0 = M.noHorizonte(S.eventos, t), nh = nh0.length < 3 ? comFeriado(nh0, t, 7) : nh0.slice(); nh.mais = nh0.mais; if (!nh.length) return ''; // o feriado só entra aqui na semana dele, e se tiver lugar: as tuas coisas vêm primeiro
  const [X0, X1, PASSO] = { 1: [31, 76, 0], 2: [27, 80, 37], 3: [28, 86, 28.5] }[nh.length], alvo = (n) => n === null ? X1 : X0 + (X1 - X0) * Math.max(0, Math.min(1, Math.log((1 + n) / 2) / Math.log(61 / 2)));
  // distância em dias vira distância no fio, sem uma plaquinha encostar na outra
  const lugares = (ontem) => { const xs = []; nh.forEach((x, k) => xs.push(Math.max(alvo(x.n === null ? null : x.n + ontem), k ? xs[k - 1] + PASSO : 0)));
    const sobra = xs[xs.length - 1] - X1; if (sobra > 0) for (let k = xs.length - 1; k >= 0; k--) xs[k] = Math.max(X0 + k * PASSO, Math.min(xs[k] - (k === xs.length - 1 ? sobra : 0), k < xs.length - 1 ? xs[k + 1] - PASSO : 100)); return xs; };
  const xs = lugares(0), x0 = lugares(1), dia = M.chaveDia(t), novoDia = mget('fio.hzDia') !== dia && !vFolhaAberta(); if (novoDia) { mset('fio.hzDia', dia); V.hzAnda = Date.now(); }
  const passou = V.hzAnda ? Date.now() - V.hzAnda : 9e9, andou = passou < 1800; // redesenhou no meio: segue de onde tava
  const pts = [7].concat(xs, [100]), linha = (a, b) => { let d = 'M' + pts[a].toFixed(1) + ' 12'; for (let k = a + 1; k <= b; k++) d += ` Q ${((pts[k - 1] + pts[k]) / 2).toFixed(1)} ${12 + (k % 2 ? 7 : -5)} ${pts[k].toFixed(1)} 12`; return d; };
  return `<section class="hz-faixa hz-fio" aria-label="O que vem"><div class="entre"><span class="nv-rotulo">O que vem</span><button class="link-quieto nv-rotulo" data-a="aba" data-v="planejamento">${nh.mais ? 'mais ' + nh.mais : 'ver tudo'} ›</button></div>
    <div class="hz-linha de-${nh.length} ${andou ? 'andou' : ''}" style="--dt:${andou ? -passou : 0}ms"><svg class="hz-fio-svg" viewBox="0 0 100 24" preserveAspectRatio="none" aria-hidden="true">${Novelo.la('vem', linha(0, pts.length - 1))}${Novelo.la('foi', 'M-6 9 Q 0 13 7 12')}</svg>
      <span class="hz-hoje" aria-hidden="true">${Novelo.novelo({ tamanho: 'sm', parado: true })}<small>hoje</small></span>
      ${nh.map((x, k) => hzFoto(x, `--x:${xs[k].toFixed(1)}%;--x0:${x0[k].toFixed(1)}%;--i:${k}`)).join('')}</div></section>`;
}
const NO = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><circle cx="12" cy="12" r="8"/><path d="M8 12c2-3 6-3 8 0"/></svg>';
// O fio de verdade: uma linha que balança devagar; o que foi feito é nó (lima, esticado), o agora é a agulha (terracota),
// o que ficou sem resposta é fio frouxo, o que vem é fio solto (tracejado) e a hora de sair é o laço.
const NO_SVG = Novelo.nos; // os nós também
// Ícone da área (quando a tarefa não tem emoji): desenhado no estilo do app, nunca uma bolinha vazia
const AREA_SVG = (() => { const w = (d) => `<svg viewBox="0 0 24 24" class="cb-ico" aria-hidden="true">${d}</svg>`; return {
  casa: w('<path d="M4 11 12 4l8 7"/><path d="M6 10v9h12v-9"/>'), trabalho: w('<rect x="3.5" y="7.5" width="17" height="11" rx="2"/><path d="M9 7.5V5.5h6v2"/>'),
  familia: w('<circle cx="8.5" cy="8" r="2.6"/><circle cx="15.5" cy="9" r="2.2"/><path d="M4 19c0-3 2-5 4.5-5s4.5 2 4.5 5M12.5 19c.3-2.4 1.6-4 3-4s3 1.6 3 4"/>'),
  pessoal: w('<path d="M12 20c-5-2-7-6-6-12 5 0 9 3 9 8"/><path d="M12 20c0-4 2-7 6-9"/>'), dieta: w('<circle cx="12" cy="13" r="6"/><path d="M5 5v5M7 5v5M5 8h2M18 4v16"/>'),
  lazer: w('<path d="m12 4 2.4 4.9 5.4.8-3.9 3.8.9 5.4L12 16.4 7.2 18.9l.9-5.4L4.2 9.7l5.4-.8z"/>'), projetos: w('<path d="M3.5 7.5h6l2 2h9v9h-17z"/>') }; })();
const NOVELO_SVG = Novelo.desenho; // o desenho único do novelo mora no Novelo DS (novelo/novelo.js)
function janelasDoDia(t) {
  const ps = M.passosDoDia(S.eventos, t), out = [];
  ancorasComPeriodo().filter((r) => ehPeriodo(r) || (r.volta && r.janela) || r.junto).forEach((r) => { const ida = ps.find((p) => p.id === r.id); if (!ida) return; // com fim: do início ao fim · "fico junto": do início até acabar
    if (ehPeriodo(r)) { // Período: a regra mora no motor (M.periodos). Aqui só entra o que ainda tá aberto.
      const j = M.periodos(S.eventos, t, [r])[0]; if (j && !j.encerrado && j.fim > j.ini) out.push(j);
      return; }
    const vol = r.volta ? ps.find((p) => p.id === r.id + '-volta') : null, fim = vol ? vol.ms : r.volta ? M.inicioDoDia(t) + M.hm(r.volta.hora) * MIN : ida.ms + (r.dur || 60) * MIN;
    const encerrada = ida.estado === 'deixado' || (vol ? vol.estado === 'feito' || vol.estado === 'deixado' : ida.estado === 'feito'); // encerrou o cartão: a janela fecha
    // Com fim (ex.: trabalho presencial): só começa quando a pessoa toca "Cheguei" (o feito da ida, na hora real); "fico junto" segue pelo horário
    const comToque = !!(r.volta && r.janela), evIda = comToque && ida.estado === 'feito' ? M.validos(S.eventos).filter((e) => e.t === 'passo.feito' && e.pid === r.id && M.chaveDia(e.em) === M.chaveDia(t)).pop() : null;
    const comecou = comToque ? !!evIda : true, inicioReal = evIda ? evIda.em : ida.ms;
    if (fim > ida.ms && !encerrada) out.push({ id: r.id, ini: ida.ms, fim, nome: r.nome, curto: r.curto || r.nome, depois: r.depois || null, comToque, comecou, inicioReal, voltaPid: vol ? vol.id : null, ativa: comecou && t >= inicioReal && t < fim }); }); // encerrou: a janela some e o fio volta ao normal (lima no que passou)
  return out.sort((a, b) => a.ini - b.ini);
}
// ---------- O varal (Painel) ----------
// O dia é um fio só, de ponta a ponta da tela, com as tarefas penduradas como fotos. A de agora é a foto grande; a anterior e a próxima ficam dos lados.
// O novelo atravessa a foto enquanto a tarefa dura. O que passou é colorido, o que vem é cinza. Período rolando: fio roxo e um pano atrás das fotos dele.
// Aqui sai só o que existe (fotos, horas, estados); quem põe cada coisa no lugar e move é o vrPinta, depois do render.
function vrParadas(t, agId) {
  const ls = linhasDoDia(t, t), fimPer = new Map(ls.filter((l) => l.periodoFim).map((l) => [l.pai, l.ms])), bls = S.cfg.blocos || [], pers = new Map(M.periodos(S.eventos, t, ancorasComPeriodo().filter(ehPeriodo)).map((j) => [j.id, j]));
  const aberta = (id) => { const j = pers.get(id); return !!j && !j.encerrado && j.comecou && t >= j.inicioReal && (j.comToque || t < j.fim); }, acabou = (id) => { const j = pers.get(id); return !!j && !j.comToque && !j.encerrado && j.comecou && t >= j.fim; }; // o que começa sozinho também acaba sozinho
  const fins = ls.filter((l) => l.periodoFim && pers.has(l.pai) && !pers.get(l.pai).deixado).map((l) => { const j = pers.get(l.pai), ms = j.fechadoEm || l.ms, pai = ls.find((x) => x.id === l.pai); // começa numa foto, fecha em outra: a do fim mora na hora de fechar (ou na hora em que fechou)
    return { id: l.id, k: 'fim', pai: l.pai, ms, fim: ms + 10 * MIN, titulo: pai ? pai.titulo : l.titulo, area: l.area, per: true, bl: M.blocoDaHora(ms).id, estado: j.fechadoEm || (!j.comToque && t >= j.fim) ? 'ok' : aberta(l.pai) && t >= j.fim ? 'agora' : 'vem' }; });
  return ls.filter((l) => !l.periodoFim && (!l.atras || l.id === V.deckId)).map((l) => ({ id: l.id, pilha: l.pilha || 0, k: l.k, ms: l.ms, fim: fimPer.get(l.id) || l.ms + (l.dur || 10) * MIN, titulo: l.titulo, area: l.area, per: !!l.periodo, bl: (bls.find((b) => b.nome === l.bloco) || M.blocoDaHora(l.ms)).id,
    motivo: l.motivo || '', por: l.por || '', estado: aberta(l.id) ? 'aberta' : l.feito || acabou(l.id) ? 'ok' : l.estado === 'deixado' ? 'deixado' : l.id === agId ? 'agora' : l.ms > t ? 'vem' : l.k === 'ancora' || l.reu ? 'foi' : 'pulou' })).concat(fins).sort((a, b) => a.ms - b.ms || (a.k === 'fim' ? 1 : 0) - (b.k === 'fim' ? 1 : 0));
}
// "Hoje sem terapia": o que saiu do dia fica dito numa linha, sem virar foto. (O que é de outra pessoa não é teu: não aparece.)
function vrSemHoje(fb, t) {
  const ex = M.excecoes(S.eventos, t), d0 = M.inicioDoDia(t), out = [], ve = (id, nome, hora) => { if (ex.cancel.has(id) && hora && M.blocoDaHora(d0 + M.hm(ex.hora[id] || hora) * MIN).id === fb.bloco.id) out.push('sem ' + Novelo.falaBaixa(tiraEmoji(nome || ''))); return ex.cancel.has(id); };
  S.cfg.ancoras.filter((x) => (ex.entra.has(x.id) || (M.ancoraNoDia(x, t) && !ex.sai.has(x.id) && !M.folgaTira(x, ex))) && !M.recolhida(x, d0)).forEach((x) => { if (!ve(x.id, x.curto || x.nome, x.hora) && x.volta) ve(x.id + '-volta', x.volta.nome, x.volta.hora); });
  return out.length ? `<p class="vr-sem nv-fala">hoje ${esc(juntaE(out))}</p>` : '';
}
// De onde o roxo sai: chegou na hora ou depois, ele nasce na foto do começo (ou na última que passou antes de tu chegar). Chegou antes da hora, nasce na hora de verdade.
const perDesde = (j, ps) => { const f = ps.find((x) => x.id === j.id); return !f || j.inicioReal < f.ms ? j.inicioReal : Math.max(f.ms, ...ps.filter((x) => !x.vazio && x.k !== 'fim' && x.ms <= j.inicioReal).map((x) => x.ms)); };
const VR_FALA = { aberta: ', rolando', ok: ', feito', agora: ', agora', pulou: ', sem resposta', deixado: ', hoje não', foi: '', vem: '' };
const okDe = (x) => `<b class="vr-ok ${x.por ? 'is-outra' : ''}" aria-hidden="true">${x.por && x.por !== 'Alguém' ? esc(x.por[0].toUpperCase()) : '✓'}</b>`;
const vrMini = (x, i) => `<button class="vr-mini area-${esc(x.area || 'pessoal')} ${x.pilha ? 'is-pilha' : ''} is-${x.estado} ${x.motivo ? 'm-' + x.motivo : ''} ${x.per ? 'is-per' : ''}" data-i="${i}" data-a="deckVer" data-v="${esc(x.id)}" aria-label="${x.k === 'fim' ? 'Fim: ' : x.k === 'ancora' ? 'Horário fixo: ' : ''}${esc(x.titulo)}, ${M.fmtHora(x.ms)}${x.por ? ', ' + porDe(x) : x.motivo ? ', ' + respDe(x) : VR_FALA[x.estado]}. Ver"><i class="vr-prend" aria-hidden="true"></i><span class="vr-emo">${pegaEmoji(x.titulo) || iconeArea(x.area)}</span><small class="nv-num">${hFala(x.ms)}</small>${x.k === 'fim' ? '<b class="vr-fim" aria-hidden="true">fim</b>' : ''}${x.estado === 'ok' ? okDe(x) : ''}</button>`;
// cena: o que tá no meio (o cartão, a hora vaga, o dia fechado…). o.id: a foto do meio, ou null se no meio é um pedaço vazio do fio.
function vVaral(cena, t, o) {
  const ps = o.paradas, tm = Math.floor(t / MIN) * MIN; let c = o.id ? ps.findIndex((x) => x.id === o.id) : -1;
  if (c < 0) { const ref = o.ref || tm, k = ps.filter((x) => x.ms <= ref).length, ant = ps[k - 1], prox = ps[k]; // no meio, um pedaço vazio do fio: da última resposta (ou do fim da última) até a próxima
    const resp = ant ? M.validos(S.eventos).filter((e) => (e.t === 'passo.feito' || e.t === 'passo.deixado' || e.t === 'periodo.comecou') && e.em <= t && e.em > ant.ms && M.chaveDia(e.em) === M.chaveDia(t)).pop() : null, desde = ant ? Math.max(ant.ms + MIN, resp ? resp.em : ant.fim) : prox ? prox.ms - 60 * MIN : ref;
    ps.splice(k, 0, { id: '~vazio', vazio: true, ms: Math.min(ref, desde), fim: prox ? prox.ms : Math.max(ref, o.ate || ref) + MIN }); c = k; }
  const iN = o.fecha ? c : o.agId && ps.some((x) => x.id === o.agId) ? ps.findIndex((x) => x.id === o.agId) : ps.reduce((r, x, k) => (x.ms <= tm ? k : r), -1);
  const j = o.per, dentro = j ? ps.map((x, k) => [x, k]).filter(([x]) => !x.vazio ? x.id === j.id || x.pai === j.id || (x.ms >= j.ini && x.ms < j.fim) : t >= j.inicioReal && t < j.fim && !o.ref).map(([, k]) => k) : [];
  const dados = { c, t: tm, n: ps.map((x) => [Math.round(x.ms / 1000), Math.round(x.fim / 1000)]), a: iN, per: dentro.length ? [Math.round(perDesde(j, ps) / 1000), Math.min(...dentro), Math.max(...dentro), j.comToque || j.periodo ? 1 : 0] : 0, reta: o.reta ? 1 : 0, ...(o.fecha ? { fecha: 1 } : {}), ...(o.volta && c === ps.length - 1 ? { volta: 1 } : {}), ...(o.cedo && iN < 0 ? { cedo: 1 } : {}), ...(/car-vao[^"]*is-rede/.test(cena) ? { rede: +/data-ate="(\d+)"/.exec(cena)[1] } : {}), leve: ps[c].vazio ? 1 : 0, pior: o.agId && ps[c].id === o.agId ? 1 : 0 };
  { const e = vrEl(), W = (e && e.clientWidth) || document.documentElement.clientWidth || 412; V.noveloNoFio = !!dados.fecha || !!dados.rede || (!!dados.cedo && c < 2) || iN >= 0 && vrVe(vrXHora(dados, W, 0, Math.round(tm / 1000), iN), W); } // o novelo já diz a hora: o "agora" escrito só entra quando ele saiu da tela
  V.vrDeck = ps.filter((x) => !x.vazio).map((x) => x.id);
  return `<div class="varal ${o.reta ? 'is-reta' : ''} ${/car-vao[^"]*is-respira/.test(cena) ? 'respira' : ''} ${dados.rede ? 'e-rede' : ''} ${dentro.includes(c) ? 'no-pano' : ''} ${o.fecha ? 'is-fecho' : ''}" id="varal" data-centro="${esc(ps[c].id)}" data-ms="${ps[c].ms}" data-varal='${JSON.stringify(dados)}'>
    <svg class="rd-tras" aria-hidden="true"></svg><svg class="vr-svg" aria-hidden="true"><path class="vr-pano"/><g class="vr-dobras"></g>${['vem', 'foi', 'dentro'].map((e) => Novelo.la(e, '', { attrs: `data-l="${e}"` })).join('')}</svg>
    ${/vg-cesto/.test(cena) ? '<i class="vr-prend vr-vago" data-lado="-1" aria-hidden="true"></i><i class="vr-prend vr-vago" data-lado="1" aria-hidden="true"></i>' : ''}<div class="vr-fotos">${ps.map((x, i) => (x.vazio || Math.abs(i - c) > (o.fecha ? 4 : 3) ? '' : vrMini(x, i))).join('')}</div>
    ${iN >= 0 || dados.cedo ? `<button class="vr-novelo" data-a="${dados.rede ? 'redeEmpurra' : 'deckAgora'}" data-segurar="atrito" data-segurar-ms="600" aria-label="Agora, ${M.fmtHora(tm)}${o.agId && ps[c].id !== o.agId ? '. Voltar pro agora' : ''}"><span class="nv-novelo-gira">${NOVELO_SVG}</span><span class="vr-hora nv-num">${M.fmtHora(tm)}</span></button>` : ''}
    <svg class="rd-frente" aria-hidden="true"></svg>${dados.rede ? '<button type="button" class="rd-colo" data-a="redeEmpurra" aria-label="Empurrar a rede"></button>' : ''}
    <div class="vr-cena">${cena}</div></div>`;
}
// Setas do topo: de bloco em bloco (de foto em foto é arrastar)
function fioIrPara(id) { if (!id) return; const atual = M.fioDoBloco(S.eventos, agora()).bloco.id; V.fioBloco = id === atual ? null : id; V.deckId = null; }
// Cronômetro da tarefa: conta pra cima; o anel enche até o planejado e, passou, segue em terracota claro (sem bronca).
const cronoTxt = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, ss = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(ss).padStart(2, '0'); };
const cronoAttrs = (a) => `data-acum="${a.acum}" data-desde="${a.pausada || a.desde === null ? '' : a.desde}" data-plano="${a.plano}"`;
function vCrono(a) {
  const dm = Math.floor(a.decorrido / MIN) * MIN, pct = Math.min(1, dm / a.plano), C = 2 * Math.PI * 26; // só muda por minuto: a tela não redesenha (nem pisca) a cada segundo
  return `<div class="crono ${a.pausada ? 'is-pausada' : ''} ${a.decorrido > a.plano ? 'is-passou' : ''}" ${cronoAttrs(a)} role="timer" aria-label="Rodando há ${Math.floor(a.decorrido / MIN)} min de ${Math.round(a.plano / MIN)}">
    <svg class="crono-anel" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="26" class="ca-fundo"/><circle cx="30" cy="30" r="26" class="ca-cheio" style="stroke-dasharray:${C.toFixed(1)};stroke-dashoffset:${(C * (1 - pct)).toFixed(1)}"/></svg>
    <div class="crono-txt"><b class="crono-t nv-num">${cronoTxt(dm)}</b><span>${a.pausada ? 'pausada · ' : ''}${a.reu ? (agora() >= a.fimR ? 'era até ' : 'até ') + hFala(a.fimR) : 'de ' + Math.round(a.plano / MIN) + ' min'}</span></div></div>`;
}
// Sinal das tarefas abertas: um novelo só, rolando acima da barra (número se tiver mais de uma). O tempo mora no cartão.
function vAtivas() {
  const roxo = janelasDoDia(agora()).some((j) => j.ativa) ? ' is-roxo' : ''; // período rolando: a bolinha vai de roxo, igual ao novelo do fio (135)
  if (V.junto && V.junto.fora && S.pronto) return `<div class="ativas"><button class="novelo-sinal${roxo}" data-a="juntoAbrir" aria-label="Fazendo junto: ${esc(V.junto.titulo)}. Abrir"><svg class="ns-fio" viewBox="0 0 30 16" aria-hidden="true"><path d="M30 13 C 22 13, 18 4, 10 8 S 2 12, 0 9"/></svg><span class="ns-bola">${NOVELO_SVG}</span></button></div>`;
  const t = agora(), as = M.ativas(S.eventos, t); if (!as.length || !S.pronto) return '';
  const ag = S.aba === 'hoje' ? (V.deckId || ((M.quadroDoAgora(S.eventos, t).agora || {}).id)) : null;
  if (as.length === 1 && ag === as[0].pid) return ''; // o cartão dela já está na tela, com o cronômetro
  const parado = as.every((a) => a.pausada), um = as.length === 1;
  return `<div class="ativas"><button class="novelo-sinal ${parado ? 'is-parado' : ''}${roxo}" data-a="${um ? 'irAtiva' : 'ativasFolha'}" data-p="${esc(as[0].pid)}" aria-label="${um ? 'Tarefa aberta: ' + esc(as[0].titulo) : as.length + ' tarefas abertas'}${parado ? ', pausada' : ''}. Abrir">
    <svg class="ns-fio" viewBox="0 0 30 16" aria-hidden="true"><path d="M30 13 C 22 13, 18 4, 10 8 S 2 12, 0 9"/></svg><span class="ns-bola">${NOVELO_SVG}</span>${um ? '' : `<b class="ns-n nv-num">${as.length}</b>`}
    ${as.map((a) => `<i class="ns-marca" hidden ${cronoAttrs(a)}></i>`).join('')}</button></div>`;
}
function vAtivasFolha() {
  const as = M.ativas(S.eventos, agora()); if (!as.length) { V.ativasFolha = false; return ''; }
  return `<div class="veu nv-veu" data-a="ativasFechar"><div class="folha nv-folha" role="dialog" aria-label="Tarefas abertas">
    <div class="entre"><span class="nv-rotulo">Abertas agora</span><button class="link" data-a="ativasFechar">Fechar</button></div>
    <div class="nv-lista">${as.map((a) => `<div class="ab-linha area-${a.area} ${a.pausada ? 'is-pausada' : ''}" ${cronoAttrs(a)}><button class="nv-linha linhabotao" data-a="irAtiva" data-p="${esc(a.pid)}"><span class="nv-linha-texto">${esc(a.titulo)}<br><span class="nv-linha-valor">${a.pausada ? 'pausada · ' : 'rodando · '}<b class="crono-t nv-num">${cronoTxt(Math.floor(a.decorrido / MIN) * MIN)}</b> de ${Math.round(a.plano / MIN)} min</span></span>${SETA}</button>
      <div class="acoes-2 de-2"><button class="nv-btn nv-btn-secundario" data-a="feito" data-p="${esc(a.pid)}">Fiz</button>${a.pausada ? `<button class="nv-btn nv-btn-quieto" data-a="retomarTarefa" data-p="${esc(a.pid)}">Retomar</button>` : `<button class="nv-btn nv-btn-quieto" data-a="jaVolto" data-p="${esc(a.pid)}">Já volto</button>`}</div></div>`).join('')}</div>
  </div></div>`;
}
// Bateu o tempo planejado: um aviso só, sem bronca — Terminou? Feito / Mais 10 min.
function avisoDoFim(t) {
  let teste = false; try { teste = /teste=1/.test(location.search) && localStorage.getItem('fio.avisoTeste') !== '1'; } catch (e) {} if (teste || !S.pronto) return null;
  if (V.avisoFim) return V.avisoFim;
  let vistos = {}; try { vistos = JSON.parse(mget('fio.avisoFim') || '{}'); } catch (e) {} const k = M.chaveDia(t); if (vistos.dia !== k) vistos = { dia: k, ids: [] };
  const a = M.ativas(S.eventos, t).find((x) => !x.pausada && x.decorrido >= x.plano && !vistos.ids.includes(x.pid + '@' + x.plano)); if (!a) return null;
  vistos.ids.push(a.pid + '@' + a.plano); try { mset('fio.avisoFim', JSON.stringify(vistos)); } catch (e) {}
  vibrar(20); return (V.avisoFim = { pid: a.pid, titulo: a.titulo, plano: a.plano, reu: a.reu ? a.fimR : 0 });
}
function vAvisoFim() {
  const a = V.avisoFim; if (!a) return '';
  return `<div class="veu nv-veu" data-a="fimFechar"><div class="folha nv-folha aviso-hora" role="alertdialog" aria-label="Terminou? ${esc(a.titulo)}">
    <span class="nv-rotulo">${a.reu ? 'Deu a hora · ' + hFala(a.reu) : 'Deu o tempo · ' + Math.round(a.plano / MIN) + ' min'}</span><h2 class="t-titulo u-mt-1 u-mr-0 u-mb-3 u-ml-0">${esc(a.titulo)}: ${a.reu ? 'acabou' : 'terminou'}?</h2>
    <button class="nv-btn nv-btn-principal" data-a="fimFeito" data-p="${esc(a.pid)}">${a.reu ? 'Saí' : 'Fiz'}</button>
    <div class="acoes-2 de-2"><button class="nv-btn nv-btn-secundario" data-a="fimMais" data-p="${esc(a.pid)}">Mais 10 min</button><button class="nv-btn nv-btn-quieto" data-a="fimFechar">Deixa rolando</button></div>
  </div></div>`;
}
// Aviso na hora da tarefa: Iniciar / Daqui 10 min / Hoje não. Respeita o limite de avisos do dia; essencial avisa sempre.
const avisosDeTeste = () => { try { return /teste=1/.test(location.search) && localStorage.getItem('fio.avisoTeste') !== '1'; } catch (e) { return false; } };
function avisoDaHora(t) {
  if (!S.pronto || avisosDeTeste()) return null;
  const k = M.chaveDia(t); let feitos = {}; try { feitos = JSON.parse(mget('fio.avisados') || '{}'); } catch (e) {} if (feitos.dia !== k) feitos = { dia: k, ids: [] };
  const ativos = new Set(M.ativas(S.eventos, t).map((a) => a.pid));
  if (V.avisoHora && t - V.avisoHora.ms > 20 * MIN) V.avisoHora = null; // passou da hora: o aviso vai embora, o cartão continua lá
  if (V.avisoHora && V.avisoHora.dia === k) { const pv = M.passosDoDia(S.eventos, t).find((x) => x.id === V.avisoHora.pid); if (pv && pv.estado === 'pendente' && !ativos.has(pv.id)) return V.avisoHora; V.avisoHora = null; } // já começou ou já resolveu: o aviso sai sozinho
  const p = quemChegou(t, feitos, ativos); if (!p) return null;
  marcarAvisado(p.id, feitos);
  V.avisoHora = { dia: k, pid: p.id, titulo: p.titulo, ms: p.ms, rodando: [...ativos].length };
  vibrar(20); return V.avisoHora;
}
function quemChegou(t, feitos, ativos) {
  const lim = (S.cfg.avisos && S.cfg.avisos.limite) || 8;
  return M.passosDoDia(S.eventos, t).find((x) => x.estado === 'pendente' && !ativos.has(x.id) && !String(x.id).endsWith('-kit') && x.ms <= t && t - x.ms < 10 * MIN && !feitos.ids.includes(x.id) && !x.reuniao && (x.essencial || feitos.ids.length < lim)) || null;
}
const marcarAvisado = (pid, feitos) => { feitos.ids.push(pid); try { mset('fio.avisados', JSON.stringify(feitos)); } catch (e) {} };
// No Painel não abre janela: o cartão chega balançando. Se outra tarefa tá na frente, quem chega é a linha de baixo.
function chegadaNoPainel(t) {
  const k = M.chaveDia(t), v = V.chegou;
  if (v && (v.dia !== k || t - v.ms > 20 * MIN)) V.chegou = null;
  if (!S.pronto || avisosDeTeste()) return V.chegou;
  let feitos = {}; try { feitos = JSON.parse(mget('fio.avisados') || '{}'); } catch (e) {} if (feitos.dia !== k) feitos = { dia: k, ids: [] };
  const p = quemChegou(t, feitos, new Set(M.ativas(S.eventos, t).map((a) => a.pid)));
  if (p && !vFolhaAberta()) { marcarAvisado(p.id, feitos); V.chegou = { dia: k, pid: p.id, ms: p.ms, anima: true }; V.avisoHora = null; vibrar(20); }
  return V.chegou;
}
function vAvisoHora() {
  const a = V.avisoHora; if (!a) return '';
  return `<div class="veu nv-veu" data-a="avisoFechar"><div class="folha nv-folha aviso-hora" role="alertdialog" aria-label="Hora de: ${esc(a.titulo)}">
    <span class="nv-rotulo">Hora de · ${M.fmtHora(a.ms)}</span><h2 class="t-titulo u-mt-1 u-mr-0 u-mb-3 u-ml-0">${esc(a.titulo)}</h2>
    ${a.rodando ? `<p class="t-corpo muted u-mt-0 u-mr-0 u-mb-3 u-ml-0">O que tá rodando continua rodando. Pode ter mais de uma aberta.</p>` : ''}
    <button class="nv-btn nv-btn-principal" data-a="avisoIniciar" data-p="${esc(a.pid)}">Bora</button>
    <div class="acoes-2 de-3"><button class="nv-btn nv-btn-secundario" data-a="avisoFiz" data-p="${esc(a.pid)}">Fiz</button><button class="nv-btn nv-btn-quieto" data-a="avisoDepois" data-p="${esc(a.pid)}">+10 min</button><button class="nv-btn nv-btn-quieto" data-a="avisoHojeNao" data-p="${esc(a.pid)}">Hoje não</button></div>
  </div></div>`;
}
// O relógio dos cronômetros anda sozinho, sem redesenhar a tela.
const tickCrono = () => { const now = agora(); document.querySelectorAll('[data-acum]').forEach((el) => { const d = +el.dataset.acum + (el.dataset.desde ? Math.max(0, now - +el.dataset.desde) : 0), t = el.querySelector('.crono-t'); if (t) t.textContent = cronoTxt(d); el.classList.toggle('is-passou', d > +el.dataset.plano); }); const ns = document.querySelector('.novelo-sinal'); if (ns) ns.classList.toggle('is-passou', !!ns.querySelector('.ns-marca.is-passou')); };
setInterval(tickCrono, 1000);
// Topo do varal: o bloco (toca: a Agenda, já nele), as setas pros vizinhos e, se tem saída pela frente, quanto falta.
function vTopoFio(fb, atualId, apelido) {
  const t = agora(), contas = (fb.contas || []).filter((c) => !String(c.id).endsWith('-kit')), a = fb.ancora || null, bls = S.cfg.blocos || [], ib = bls.findIndex((b) => b.id === fb.bloco.id);
  const ant = ib > 0 ? bls[ib - 1].id : '', prox = ib >= 0 && ib < bls.length - 1 ? bls[ib + 1].id : '', outro = !!(atualId && fb.bloco.id !== atualId);
  const fechado = contas.length && contas.every((c) => c.estado === 'ok' || c.estado === 'deixado' || c.estado === 'pulou'), f = a && !outro && a.faltam > 0 ? faltaTxt(a.faltam) : null;
  const nome = a ? (a.desloc ? 'sair pra ' + Novelo.falaBaixa(a.curto || a.nome).replace(/^(o|a|os|as) /, '') : a.curto || a.nome) : '', diaFechado = fechado && ehNoite(t) && !M.passosDoDia(S.eventos, t).some((p) => p.estado === 'pendente');
  const seta = (alvo, txt, lbl) => alvo ? `<button class="fio-seta" data-a="fioIr" data-v="${esc(alvo)}" aria-label="${lbl}">${txt}</button>` : `<span class="fio-seta is-fim" aria-hidden="true">${txt}</span>`; // duas setas iguais: a do fim fica apagada
  const am = fechado && !outro && !diaFechado && !M.passosDoDia(S.eventos, t).some((p) => p.estado === 'pendente') ? amanhaComeca(t) : ''; // tudo feito antes da noite: o que vem é amanhã
  return `<div class="fio-ancora ${a && a.transicao && !outro ? 'reta-final' : ''} ${fechado ? 'is-fechado' : ''} ${outro ? 'is-outro' : ''}" data-atual="${esc(atualId || '')}" role="group" aria-label="${esc(fb.bloco.nome)}">
    <span class="entre fio-topo">${seta(ant, '‹', 'Bloco anterior')}<button class="link-quieto nv-rotulo fio-nome" data-a="agendaBloco" data-v="${esc(fb.bloco.nome)}" aria-label="${esc(fb.bloco.nome)}. Ver na Agenda">${apelido || esc(((n) => n.charAt(0).toUpperCase() + n.slice(1))(nomeCurto(fb.bloco.nome)))}</button>${seta(prox, '›', 'Próximo bloco')}</span>
    ${f && !diaFechado ? `<span class="fio-num nv-num">${f.n}<small>${f.u} até ${esc(Novelo.falaBaixa(tiraEmoji(nome)))}</small></span>` : ''}${am ? `<p class="fio-depois nv-fala">${esc(am)}</p>` : ''}
  </div>`;
}
// Frase da saída: só aparece no cartão quando não tem outro destaque. O porquê da pessoa mora no verso.
function fraseDaSaida(p, t) {
  // Frase sobre a saída só quando é verdade agora: a tarefa é a de agora, hoje, tem uma saída de verdade na frente e as duas cabem no tempo.
  const hojeEAgora = p.ms && M.chaveDia(p.ms) === M.chaveDia(t) && p.estado === 'pendente' && p.ms <= t, f = hojeEAgora ? M.fioDaAncora(S.eventos, t) : null, i = f ? f.contas.findIndex((c) => c.id === p.id && c.estado === 'agora') : -1;
  const saiMesmo = f && ((S.cfg.ancoras || []).some((a) => a.id === f.id && (a.volta || a.desloc)) || f.desloc), ehSaida = (id) => f && (id === f.id || String(id).startsWith(f.id + '-'));
  const prox = i >= 0 && saiMesmo ? f.contas.slice(i + 1).find((c) => c.estado === 'vem' && !ehSaida(c.id)) : null, minAte = f ? Math.floor((f.saida - t) / MIN) : 0;
  if (prox && (p.dur || 15) + (prox.dur || 15) <= minAte) return 'Dá tempo disso e de ' + Novelo.falaBaixa(tiraEmoji(prox.titulo)) + ' antes de sair, ' + hFala(f.saida) + '.';
  if (i >= 0 && saiMesmo && !prox && !ehSaida(p.id) && (p.dur || 15) <= minAte) return 'É a última antes de sair, ' + hFala(f.saida) + '.';
  return '';
}
// Dia fechado: as primeiras fotos de amanhã, apagadas, no fio que vem. Tocou, abre a Agenda de amanhã.
function vAmanhaFio(t) {
  const am = M.inicioDoDia(t) + DIA + 12 * M.HORA, ls = linhasDoDia(t, am).filter((l) => !l.periodoFim && l.estado !== 'deixado' && l.ms).sort((a, b) => a.ms - b.ms); if (!ls.length) return '';
  const xs = [13, 33.5, 54, 74.5];
  return `<button type="button" class="amanha-fio" data-a="agendaAmanha" aria-label="Amanhã começa às ${hFala(ls[0].ms)}, com ${esc(semEmo(ls[0].titulo))}. Ver na Agenda"><span class="nv-rotulo">amanhã começa às ${hFala(ls[0].ms)}</span>
    <span class="am-linha" aria-hidden="true"><svg viewBox="0 0 100 24" preserveAspectRatio="none">${Novelo.la('vem', 'M-6 8 Q 50 20 106 8')}</svg>${ls.slice(0, 4).map((l, i) => `<span class="vr-mini is-vem area-${esc(l.area || 'pessoal')}" style="left:${xs[i]}%;top:${[13, 17, 18, 16][i]}px;transform:rotate(${i % 2 ? 3 : -3}deg)"><i class="vr-prend"></i><span class="vr-emo">${pegaEmoji(l.titulo) || iconeArea(l.area)}</span><small class="nv-num">${hFala(l.ms)}</small></span>`).join('')}${ls.length > 4 ? `<span class="am-mais nv-num">+${ls.length - 4}</span>` : ''}</span></button>`;
}
// Antes da primeira foto: quanto tem no dia, e o que é pra lembrar.
function cedoFala(t, ps) { const n = ps.filter((x) => x.k !== 'fim').length, l = M.lembretesDoDia(t).map((x) => Novelo.falaBaixa(semEmo(x.texto))).slice(0, 2); return 'hoje ' + (n === 1 ? 'é 1 foto' : 'são ' + n + ' fotos') + (l.length ? ', e tem ' + juntaE(l) : '') + '.'; }
// O dia só fecha de verdade na noite (o último bloco) — à tarde, acabou tudo = tarde livre.
const inicioDaNoite = (t) => { const bls = S.cfg.blocos || []; return M.inicioDoDia(t) + (bls.length > 1 ? M.hm(bls[bls.length - 2].ate) : 18 * 60) * MIN; };
const ehNoite = (t) => t >= inicioDaNoite(t);
// Amanhã começa: a primeira coisa tua (sem kit, sem início de bloco), com o nome. "amanhã começa 7h25, escola"
function amanhaComeca(t) { const am = M.passosDoDia(S.eventos, M.inicioDoDia(t) + DIA + 5 * 60 * MIN + MIN).filter((x) => x.estado === 'pendente' && !String(x.id).endsWith('-kit') && x.ms).sort((x, y) => x.ms - y.ms)[0];
  return am ? 'amanhã começa ' + hFala(am.ms) + ', ' + Novelo.falaBaixa(String(am.titulo).replace(/\s*\([^()]{1,24}\)\s*$/, '')) : ''; }
// De um dia só ou repete? Os dias da semana (0–6) em que a tarefa existe; null = de um dia só (evento, captura, data marcada).
function diasQueExiste(p) {
  const cp = (S.cfg.passos || []).find((x) => x.id === p.id); if (!cp || cp.data) return null;
  if (cp.dias) return cp.dias.length ? cp.dias : null;
  if (cp.modelos) { const ds = [0, 1, 2, 3, 4, 5, 6].filter((d) => cp.modelos.includes(S.cfg.modeloDoDia[d])); return ds.length ? ds : null; }
  return null;
}
// Nesta semana (a mesma semana fixa da Agenda), só os dias em que a tarefa existe. Dia que ainda vem fica vazado.
function semanaDaTarefa(p, t, dias) {
  const v = M.validos(S.eventos), hojeD = M.diaSemana(t), semIni = M.inicioDoDia(t) - ((hojeD - iniSemana() + 7) % 7) * DIA, L = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'];
  const lista = ordemSemana().map((d, i) => ({ d, ms: semIni + i * DIA + 12 * 60 * MIN })).filter((x) => dias.includes(x.d)).map((x) => { const kk = M.chaveDia(x.ms), ult = v.filter((e) => e.pid === p.id && (e.t === 'passo.feito' || e.t === 'passo.deixado' || e.t === 'periodo.comecou') && M.diaDe(e) === kk).pop();
    return { l: L[x.d], n: M.NOME_DIA[x.d].toLowerCase(), e: ult ? (ult.t === 'passo.deixado' && ult.motivo !== 'outra' && ult.motivo !== 'comecou' ? 'nao' : 'ok') : x.ms > t + 12 * 60 * MIN ? 'vem' : 'nada', hoje: kk === M.chaveDia(t) }; });
  const ok = lista.filter((x) => x.e === 'ok').map((x) => x.n); // sem "2 de 7": a semana é pra ver, não pra cobrar
  return `<div class="rf-semana"><span class="nv-rotulo">nesta semana</span><div class="verso-dias" role="img" aria-label="nesta semana: ${ok.length ? 'feito ' + esc(juntaE(ok)) : 'ainda sem marca'}">${lista.map((x) => `<span class="vd is-${x.e} ${x.hoje ? 'is-hoje' : ''}"><i></i>${x.l}</span>`).join('')}</div></div>`;
}
// Tempo de verdade: só o que foi medido no cronômetro. Sem medida, não tem número.
const levaMedido = (p, t) => { const r = M.temposReais(S.eventos, t)[p.id]; return r ? r.real : null; };
// Quando ela acontece, em palavras: "todo dia, às 13h30" · "segunda a sexta, 8h às 17h30" · "anotado ontem".
function falaDias(dias) {
  const ds = ordemSemana().filter((d) => dias.includes(d)), nm = (d) => M.NOME_DIA[d].toLowerCase(), so = (...x) => ds.length === x.length && x.every((d) => ds.includes(d));
  return ds.length === 7 ? 'todo dia' : ds.length === 6 ? 'todo dia menos ' + nm([0, 1, 2, 3, 4, 5, 6].find((d) => !ds.includes(d))) : so(1, 2, 3, 4, 5) ? 'segunda a sexta' : so(0, 6) ? 'sábado e domingo' : juntaE(ds.map(nm));
}
const ancoraDe = (p) => { const id = (p.idaVolta && p.idaVolta.raiz) || (p.fixo && p.fixo.cfgId) || p.id; return (S.cfg.ancoras || []).find((x) => x.id === id) || null; };
function quandoAcontece(p, t) {
  const h = (x) => String(x || '').replace(/^0/, '').replace(':', 'h').replace(/h00$/, 'h'), a = ancoraDe(p);
  if (a) { const dd = (a.dias || []).length ? falaDias(a.dias) + ', ' : ''; return dd + (ehPeriodo(a) ? h(a.hora) + (a.fim ? ' às ' + h(a.fim) : '') : a.volta && a.volta.hora ? 'ida às ' + h(a.hora) + ' e volta às ' + h(a.volta.hora) : 'às ' + h(a.hora)); }
  if (String(p.id).startsWith('cap-')) { const c = M.capturas(S.eventos).find((x) => 'cap-' + x.cid === p.id); if (!c || !c.em) return ''; const n = Math.round((M.inicioDoDia(t) - M.inicioDoDia(c.em)) / DIA);
    return 'anotado ' + (n <= 0 ? 'hoje' : n === 1 ? 'ontem' : n < 7 ? M.NOME_DIA[new Date(c.em).getDay()].toLowerCase() : 'em ' + dataBr(c.em)) + ' às ' + hFala(c.em); }
  const dias = diasQueExiste(p), cp = (S.cfg.passos || []).find((x) => x.id === p.id); if (!dias || !cp) return '';
  const b = cp.hora ? null : (S.cfg.blocos || []).find((x) => x.id === cp.bloco); return falaDias(dias) + (cp.hora ? ', às ' + h(cp.hora) : b ? ', ' + nomeCurto(b.nome).toLowerCase() : '');
}
// Timer dentro da tarefa (ex.: preparar café): liga no cartão; dar Feito encerra o timer junto.
// Ferramentas em uso sobem pro cartão: cada timer vira selinho com anel (o tempo que falta) e "Tirei".
function timerDaTarefa(p, t) {
  if (p.estado !== 'pendente') return '';
  const meus = M.timers(S.eventos, t).filter((x) => x.pid === p.id && M.chaveDia(x.inicio) === M.chaveDia(t)); if (!meus.length) return ''; // só os de hoje
  const R0 = 9, C0 = 2 * Math.PI * R0;
  return `<div class="timers-cartao u-mb-3"><div class="selos-timer">${meus.map((x) => { const quente = TIMER_QUENTE(x.tipo), txt = x.acabou ? 'acabou' : x.pausado ? 'pausado' : mmss(x.restaMs), fr = x.acabou ? 0 : Math.max(0, Math.min(1, x.restaMs / Math.max(1, x.total)));
    return `<span class="selo-timer ${x.acabou ? 'is-acabou' : ''} ${quente ? 'is-quente' : ''}"><button class="selo-abre" data-a="timerVivo" data-t="${esc(x.tid)}" aria-label="${esc(x.nome)}: ${txt}${quente ? ', tá no fogo' : ''}. Abrir pra dar mais tempo ou pausar"><svg class="selo-anel" viewBox="0 0 22 22" aria-hidden="true"><circle cx="11" cy="11" r="${R0}" class="trilho"/><circle cx="11" cy="11" r="${R0}" class="prog" style="stroke-dasharray:${(C0 * fr).toFixed(1)} ${C0.toFixed(1)}"/></svg>${quente ? '<b class="selo-alerta" aria-hidden="true">!</b>' : ''}<span class="selo-nome">${esc(x.nome)}</span><span class="selo-tempo nv-num">${txt}</span></button><button class="selo-tirei" data-a="tirar" data-t="${esc(x.tid)}">Tirei</button></span>`; }).join('')}</div></div>`;
}
// Timers que a tarefa costuma usar: ligado em 2 dias diferentes (nas últimas 3 semanas) → entra no cinto dela. Parou de usar, some.
function timersQueAprendeu(p, t) {
  const ini = M.inicioDoDia(t) - 21 * DIA, dias = {};
  M.validos(S.eventos).filter((e) => e.t === 'timer.iniciado' && e.pid === p.id && e.em >= ini && e.nome && e.nome !== p.titulo).forEach((e) => { const k = e.nome; (dias[k] = dias[k] || { nome: e.nome, tipo: e.tipo, min: Math.round((e.fim - e.em) / MIN), d: new Set() }).d.add(M.chaveDia(e.em)); });
  return Object.values(dias).filter((x) => x.d.size >= 2);
}
const ICO_CRONO_C = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/></svg>';
// Cinto de ferramentas: embaixo do Feito, só o que a tarefa tem. Nada liga sozinho; tocar liga.
// ---------- Energia: o tamanho do fio de hoje ----------
// Não é um humor pra registrar: é uma decisão. Devagar = fio curto (tu escolhe até 3, o resto descansa). Com gás = fio comprido (cabe uma ponta antiga).
const EN_OPS = [['baixa', 'devagar', 0.62], ['ok', 'normal', 0.86], ['boa', 'com gás', 1.12]];
function vEnergia(en) {
  return `<section class="en-linha" role="group" aria-label="Como tu tá hoje?"><span class="nv-fala en-perg">como tu tá hoje?</span><div class="en-ops">${EN_OPS.map(([k, nome, tam]) => `<button class="en-op is-${k} ${en === k ? 'is-on' : ''}" aria-pressed="${en === k}" data-a="energia" data-v="${k}"><span class="en-bola">${Novelo.novelo({ tam, parado: k !== 'boa' })}</span><span>${nome}</span></button>`).join('')}</div></section>`;
}
// O que dá pra escolher hoje (sem compromisso e sem o que já foi), e o palpite de quais 3 ficam
function fioCurtoLista(t) {
  const ps = M.passosDoDia(S.eventos.filter((e) => !(e.t === 'energia.definida' && M.chaveDia(e.em) === M.chaveDia(t))), t).filter((p) => !String(p.id).endsWith('-kit') && p.estado === 'pendente');
  const fixo = (p) => p.origem === 'ancora' || p.origem === 'saida' || p.origem === 'reuniao', soltas = ps.filter((p) => !fixo(p));
  const peso = (p) => (p.essencial ? 0 : /^É hoje|^Prazo: hoje|^Hoje às/.test(p.prazoTexto || '') ? 1 : /rem[eé]dio|almo[cç]|jant|caf[eé]|comer/i.test(p.titulo) ? 2 : 3);
  return { fixas: ps.filter(fixo), soltas, palpite: soltas.slice().sort((a, b) => peso(a) - peso(b) || a.ms - b.ms).filter((p) => peso(p) < 3).slice(0, 3).map((p) => p.id) };
}
function vFioCurto() {
  const t = agora(), l = fioCurtoLista(t), sel = V.fioCurto.sel, n = sel.length;
  return `<div class="veu nv-veu" data-a="fioCurtoFecha"><div class="folha nv-folha folha-rola fio-curto" role="dialog" aria-label="Fio curto hoje"><h2 class="t-titulo u-m-0">fio curto hoje</h2>
    <p class="t-corpo muted u-m-0">escolhe até 3. o resto descansa e não conta como deixado.</p>
    ${Novelo.contas({ total: Math.min(9, l.fixas.length + 3), feitos: Math.min(9, l.fixas.length + n), rotulo: 'o fio de hoje' })}
    ${l.fixas.length ? `<p class="t-legenda muted u-m-0">já ficam: ${esc(l.fixas.map((p) => tiraEmoji(p.titulo)).join(', '))}</p>` : ''}
    <div class="fc-lista">${l.soltas.map((p) => { const on = sel.includes(p.id); return `<button class="fc-item area-${p.area} ${on ? 'is-on' : ''}" aria-pressed="${on}" data-a="fioCurtoSel" data-v="${esc(p.id)}"><span class="ponto"></span><span class="u-flex1">${esc(p.titulo)}</span><span class="nv-num muted">${M.fmtHora(p.ms)}</span></button>`; }).join('') || '<p class="t-corpo muted u-m-0">Hoje só tem compromisso. O fio já tá curto.</p>'}</div>
    <button class="nv-btn nv-btn-principal u-w100" data-a="fioCurtoOk">${n ? 'segurar ' + (n === 1 ? 'essa' : 'essas ' + n) : 'só os compromissos'}</button><button class="link-quieto u-self-centro" data-a="energia" data-v="ok">melhor o dia inteiro</button></div></div>`;
}
// Um horário livre hoje pra encaixar: de 15 em 15 min, sem bater em nada e fora de período de trabalho (a não ser que a ponta seja de trabalho)
function vaoPra(dur, area, t) {
  const its = M.passosDoDia(S.eventos, t).filter((p) => p.estado === 'pendente' && p.ms).map((p) => [p.ms - 5 * MIN, p.ms + (ancorasComPeriodo().some((r) => r.id === p.id && ehPeriodo(r)) ? 0 : (p.dur || 15) * MIN)]);
  const per = ancorasComPeriodo().filter(ehPeriodo).map((r) => { const p = M.passosDoDia(S.eventos, t).find((x) => x.id === r.id); return p && p.estado !== 'deixado' ? [p.ms, M.inicioDoDia(t) + M.hm(r.fim || '18:00') * MIN, r.area] : null; }).filter(Boolean);
  for (let a = Math.ceil((t + 10 * MIN) / (15 * MIN)) * 15 * MIN, fim = M.inicioDoDia(t) + 21.5 * 60 * MIN; a <= fim; a += 15 * MIN) { const z = a + dur * MIN;
    if (its.some(([x, y]) => a < y && z > x)) continue; if (per.some(([x, y, ar]) => a < y && z > x && !(ehAreaTrabalho(ar) && ehAreaTrabalho(area)))) continue; return a; }
  return null;
}
function vFioLongo() {
  const t = agora(), cs = M.capturas(S.eventos, t).filter((c) => M.noRadar(c, t) && !M.areaPausada(c.area, t)).sort((a, b) => a.em - b.em).slice(0, 3);
  return `<div class="veu nv-veu" data-a="fioLongoFecha"><div class="folha nv-folha" role="dialog" aria-label="Fio comprido"><h2 class="t-titulo u-m-0">fio comprido. sobrou gás</h2><p class="t-corpo muted u-m-0">bora matar uma das antigas? eu acho um horário.</p>
    <div class="fc-lista">${cs.map((c) => { const h = vaoPra((c.x && c.x.dur) || 15, c.area, t); return `<button class="fc-item area-${c.area}" data-a="fioLongoPor" data-c="${esc(c.cid)}" data-ms="${h || ''}"><span class="ponto"></span><span class="u-flex1">${esc(c.titulo)}</span><span class="nv-num ${h ? 'fc-cabe' : 'muted'}">${h ? 'cabe às ' + hFala(h) : 'hoje, sem hora'}</span></button>`; }).join('')}</div>
    <button class="nv-btn nv-btn-quieto u-w100" data-a="fioLongoFecha">hoje não, só aproveitar</button></div></div>`;
}
const podeContar = (p) => (p.dur || 15) > 2 && !p.fixo && !p.idaVolta && !p.reuniao && !/^cap-|-kit$/.test(p.id) && !ancorasComPeriodo().some((r) => r.id === p.id && ehPeriodo(r)) && !(p.kits && p.kits.length) && !p.kit; // passou da hora e ele vai fazer agora (129): conta também
function cintoDaTarefa(p, t, o) {
  if (o.vendo || o.naFolha || p.estado !== 'pendente' || p.reuniao || String(p.id).endsWith('-kit')) return '';
  const pid = esc(p.id), rodando = M.timers(S.eventos, t).filter((x) => x.pid === p.id && M.chaveDia(x.inicio) === M.chaveDia(t)), at = M.ativas(S.eventos, t).find((x) => x.pid === p.id);
  const comecou = M.validos(S.eventos).some((e) => e.t === 'passo.comecou' && e.pid === p.id && M.chaveDia(e.em) === M.chaveDia(t));
  const itens = [];
  if (!at && !comecou && (p.dur || 15) > 2 && !p.fixo && !ancorasComPeriodo().some((r) => r.id === p.id && ehPeriodo(r)) && !(p.kits && p.kits.length) && !p.kit && o.gaveta) itens.push(`<button class="cinto-item" data-a="comecarTarefa" data-p="${pid}">${ICO_CRONO_C}<span>contar o tempo</span></button>`);
  if (p.timerMin && !rodando.some((x) => x.nome === p.titulo)) itens.push(`<button class="cinto-item" data-a="timerTarefa" data-p="${pid}">⏱ <span>timer de ${durTimer(p.timerMin)}</span></button>`);
  timersQueAprendeu(p, t).filter((x) => !rodando.some((r) => r.nome === x.nome) && !(S.cfg.timersEsquecidos || []).includes(x.nome.toLowerCase())).forEach((x) => { const i = (S.cfg.timersProntos || []).findIndex((y) => y.nome === x.nome);
    itens.push(`<button class="cinto-item ${TIMER_QUENTE(x.tipo) ? 'is-quente' : ''}" data-a="cintoTimer" data-p="${pid}" data-n="${esc(x.nome)}" data-tipo="${esc(x.tipo || 'cozinha')}" data-min="${i >= 0 ? S.cfg.timersProntos[i].min : x.min}">⏱ <span>${esc(Novelo.falaBaixa(x.nome))} ${durTimer(i >= 0 ? S.cfg.timersProntos[i].min : x.min)}</span></button>`); });
  if (!o.gaveta) return itens.length ? `<div class="cinto" role="group" aria-label="Pra ajudar"><div class="cinto-fila">${itens.join('')}</div></div>` : ''; // no cartão: só o timer que é desta tarefa
  if (!at) itens.push(`<button class="cinto-item" data-a="junto" data-p="${pid}"><span>fico junto${p.par ? ' · ' + esc(p.par) : ''}</span></button>`);
  const aberto = V.timerAqui === p.id;
  itens.push(`<button class="cinto-item is-avisa" data-a="timerAqui" data-p="${pid}" aria-expanded="${aberto}"><span>me avisa em…</span></button>`);
  const menu = aberto ? `<div class="timer-rapido">${S.cfg.timersProntos.map((x, i) => `<button class="nv-chip is-filtro" data-a="timerRapido" data-i="${i}">${esc(x.nome)} · ${durTimer(x.min)}</button>`).join('')}<span class="linha u-gap-2"><label class="sr" for="tmMin">Minutos</label><input class="campo pequeno u-w-num" id="tmMin" type="number" min="1" max="240" placeholder="min"><button class="nv-chip is-filtro" data-a="timerRapido" data-i="x">Ligar</button></span></div>` : '';
  return `<div class="cinto" role="group" aria-label="Pra ajudar"><span class="nv-rotulo">pra ajudar</span><div class="cinto-fila">${itens.join('')}</div>${menu}</div>`;
}
// Forno e fogo: o timer leva exclamação (regra de segurança: não dá pra esquecer)
const TIMER_QUENTE = (tipo) => tipo === 'cozinha';
// A foto do fim de um período: quanto falta, fechar, ficar mais um pouco. É aqui que ele fecha.
function vCartaoFim(x, t, o) {
  const j = M.periodos(S.eventos, t, ancorasComPeriodo().filter((r) => r.id === x.pai))[0]; if (!j) return ''; const pid = esc(j.id), rol = j.comecou && !j.encerrado && t >= j.inicioReal, acabou = !!j.fechadoEm || (!j.comToque && t >= j.fim), falta = Math.max(1, Math.ceil((j.fim - t) / MIN)), emo = pegaEmoji(x.titulo);
  j.fase = !rol || acabou || !j.comToque ? null : t < j.fim - 5 * MIN ? null : t < j.fim + 30 * MIN ? 'fim' : 'pergunta';
  const dep = semNenhumEmoji(j.depois), nome = /^d[oa]s? /.test(dep) ? 'Fim ' + dep : 'Fim: ' + tiraEmoji(x.titulo);
  const sub = acabou ? (j.fechadoEm ? 'fechou' : 'acabou') + ' às ' + hFala(j.fechadoEm || j.fim) + ' ✓' : !rol ? 'vai das ' + hFala(j.ini) + ' às ' + hFala(j.fim) : t >= j.fim ? 'era pra fechar às ' + hFala(j.fim) : 'fecha às ' + hFala(j.fim) + ' · ' + (falta >= 60 ? 'faltam ' + Math.floor(falta / 60) + 'h' + (falta % 60 ? String(falta % 60).padStart(2, '0') : '') : 'faltam ' + falta + ' min');
  const acoes = acabou ? (j.fechadoEm ? `<div class="links-feito"><button class="link" data-a="perReabre" data-p="${pid}">reabrir</button></div>` : '') : !rol ? `<button class="nv-btn nv-btn-secundario u-w100" data-a="deckVer" data-v="${pid}">Ver o começo</button>` : j.fase ? acoesDoFim(j) : `<button class="nv-btn nv-btn-principal" data-a="janelaFechaAgora" data-v="${pid}">Fechei agora</button><div class="acoes-2 de-1"><button class="nv-btn nv-btn-quieto" data-a="periodoMais" data-v="${pid}">Fico mais 30</button></div>`;
  return `<article class="nv-card is-vendo is-fimper area-${x.area} tem-foto foto-baixa u-w100 u-p-4" id="cartao" data-arrasta="${esc(x.id)}" data-deck="${esc((o.deck || []).join(','))}" data-i="${(o.deck || []).indexOf(x.id)}" aria-label="${esc(nome)}"><div class="preenche"></div>
    <div class="foto-img" aria-hidden="true"><span class="foto-emo">${emo || iconeArea(x.area)}</span><span class="foto-cinza" style="opacity:${acabou ? 0 : rol ? (0.8 * Math.max(0, Math.min(1, (j.fim - t) / Math.max(1, j.fim - j.inicioReal)))).toFixed(2) : 0.88}"></span></div>
    <div class="nv-card-top u-mb-2"><span class="chip-hora nv-num">${hFala(x.ms)}</span><span class="chip-fim">fim</span></div>
    <h2 class="nv-card-titulo cartao-tit">${esc(nome)}</h2><p class="relogio-vivo">${esc(sub)}</p><div class="acoes-cartao">${acoes}</div></article>`;
}
// ===== O que rolou com a foto (103) =====
// Uma foto, uma resposta. Aqui mora a única pergunta e o único lugar que grava: igual no Painel, na Agenda, no Horizonte e no Cesto.
// Mudar vale só dessa vez. Editar vale sempre.
const ehCapId = (id) => String(id).startsWith('cap-'), fotoDia = (p) => (p.ms ? M.inicioDoDia(p.ms) : null);
const foiPra = (ms) => { if (!ms) return 'foi pro cesto'; const n = Math.round((M.inicioDoDia(ms + 12 * 60 * MIN) - M.inicioDoDia(agora())) / DIA), d = new Date(ms); return 'foi pra ' + (n === 0 ? 'hoje' : n === 1 ? 'amanhã' : n > 1 && n < 7 ? DIA_CURTO[d.getDay()] : d.getDate() + '/' + String(d.getMonth() + 1).padStart(2, '0')); };
// As palavras seguem o tempo: "não precisou" no que passou, "não precisa" no que vem.
const respDe = (p) => { const vem = p.ms && p.ms > agora(); return p.motivo === 'mudou' ? foiPra(p.pra) : ({ naoPrecisa: vem ? 'não precisa' : 'não precisou', naoDeu: vem ? 'não vai dar' : 'não deu', naoTeve: vem ? 'não vai ter' : 'não teve', comecou: 'comecei', naoVou: vem ? 'não vou' : 'não fui' })[p.motivo] || 'hoje não'; };
const porDe = (p) => (p.por === 'Alguém' ? 'outra pessoa' : p.por) + (p.ms && p.ms > agora() ? ' faz' : ' fez');
const dizDe = (p) => p.estado === 'feito' ? (p.por ? porDe(p) : p.reuniao ? 'fui' : 'fiz') : p.estado === 'deixado' ? respDe(p) : '';
const jeitoDe = (p) => p.estado === 'feito' ? (p.por ? 'outra' : 'fiz') : p.estado === 'deixado' ? p.motivo || 'nao' : '';
const capDe = (pid) => ehCapId(pid) ? M.capturas(S.eventos, agora()).find((x) => 'cap-' + x.cid === pid) || null : null;
const perDe = (pid) => ancorasComPeriodo().find((r) => r.id === pid && ehPeriodo(r)) || null;
// A foto de uma tarefa num dia (sem dia: hoje; sem data: a do cesto)
function fotoDe(pid, dia) { const t = agora(), d = dia ? +dia : 0, p = M.passosDoDia(S.eventos, d && M.chaveDia(d) !== M.chaveDia(t) ? d : t).find((x) => x.id === pid); if (p) return p; const c = capDe(pid); return c ? pontaComoPasso(c) : null; }
function temHoraDela(p) { const c = capDe(p.id); if (c) return !!c.hora; const r = S.cfg.passos.find((x) => x.id === p.id); return r ? !!(r.hora || r.rel) : !!p.ms; } // sem hora marcada, "na hora" não quer dizer nada
function quemPode(p) { const a = ancoraDe(p), l = a && a.volta && a.volta.outro ? [a.volta.outro] : [], c = quemCostuma(); // até dois nomes: quem já costuma resolver
  S.eventos.filter((e) => e.por && e.por !== 'Alguém').reverse().forEach((e) => l.push(e.por)); if (c && !/^outra /.test(c)) l.push(c); return [...new Set(l)].slice(0, 2); }
function respostasDe(pid, dia0) { const k = M.chaveDia(dia0 + 12 * 60 * MIN); return M.validos(S.eventos).filter((e) => e.pid === pid && M.diaDe(e) === k && ['passo.feito', 'passo.deixado', 'periodo.comecou', 'periodo.fechado', 'periodo.saiu'].includes(e.t)); }
// Hoje grava agora (ou na hora dita). Dia que passou grava na hora da foto. Dia que vem fica guardado pra ele.
// A hora que tu digita vale no dia da foto. Antes da virada, quem tá mais perto decide: 4h45 no Acordar das 5h é hoje; 1h no Banho das 22h é a madrugada seguinte.
// Se caiu antes de o dia abrir, a resposta entra na abertura do dia (em) e guarda a hora de verdade (real).
function horaNoDia(v, dia, msFoto) { const b = M.inicioDoDia(dia), abre = M.abreDia(b), x = b + M.hm(v) * MIN; return x >= abre ? { em: x } : msFoto && msFoto - x <= 4 * M.HORA ? { em: abre, real: x } : { em: x + DIA }; }
const horaDe = (e) => e.real || e.em;
function poeNoDia(tipo, dados, p, em) { const d = fotoDia(p), h = M.inicioDoDia(agora()); if (d === null || d === h) return emitir(tipo, dados, em || undefined);
  if (d > h) return emitir(tipo, Object.assign({}, dados, { dia: M.chaveDia(p.ms), ms: p.ms }));
  const e = M.evento(tipo, em || p.ms, dados); S.eventos.push(e); if (V.grupo) V.grupo.push(e.id); salvar(); render(true); return [e.id]; }
function responde(p, r, o) {
  o = o || {}; const t = agora(), d = fotoDia(p), hoje = M.inicioDoDia(t), vem = p.ms && p.ms > t, pid = p.id, per = !!perDe(pid), velhas = respostasDe(pid, d === null ? hoje : d), copias = velhas.map((e) => e.cid).filter(Boolean), nome = semEmo(p.titulo);
  const txt = r === 'fiz' ? (p.reuniao ? 'Fechou: tu tava lá.' : per ? 'começou às ' + hFala(o.real || o.em || t) + '. anotado' : o.em && Math.abs(o.em - t) > 2 * MIN ? 'Fechou: às ' + hFala(horaDe(o)) + '.' : 'Fechou.') : r === 'outra' ? (vem ? 'Beleza: ' + quemFez(o.por) + ' faz.' : porOutro(p.titulo, o.por, t).replace(/ às \S+$/, '') + '. Tá em dia.')
    : r === 'naoPrecisa' ? (vem || d === null ? 'Fechou: não precisa.' : 'Fechou: não precisou.') : r === 'naoTeve' ? (vem ? 'Beleza, não vai ter.' : 'Beleza, não teve.') : r === 'naoVou' ? (vem ? 'Beleza, segue sem ela.' : 'Beleza, tu não foi.') : r === 'limpa' ? 'Voltou pro teu dia.'
    : ({ pontas: 'Fechou. Amanhã ela tá no cesto, sem data.', volta: 'Fechou. Volta no próximo dia dela.', fica: 'Fechou. ' + nome + ' não deu.' })[praOndeVai(p)];
  agir(txt, 'Desfazer', () => {
    if (velhas.length) V.grupo.push(anular(velhas.map((e) => e.id))); // mudou a resposta: a nova entra no lugar da velha
    copias.forEach((cid) => { const c = M.capturas(S.eventos, t).find((x) => x.cid === cid); if (c && !c.feita) emitir('captura.desfeita', { cid }); }); // tinha ido pra outro dia: a cópia de lá sai junto
    if (r === 'fiz') poeNoDia(per ? 'periodo.comecou' : 'passo.feito', o.real ? { pid, real: o.real } : p.reuniao ? { pid, area: p.area, dur: p.dur } : { pid }, p, o.em);
    else if (r === 'outra') { if (d !== null && d > hoje) poeNoDia('passo.deixado', { pid, motivo: 'outra', por: o.por }, p); else poeNoDia('passo.feito', { pid, por: o.por }, p); }
    else if (r !== 'limpa') poeNoDia('passo.deixado', { pid, motivo: r }, p);
  }); V.janCache = null; if (!velhas.length && r === 'limpa') { V.toast = null; render(true); }
}
// Só dessa vez: outra hora no mesmo dia
function mudaHora(p, hora) { const t = agora(), c = capDe(p.id), d = fotoDia(p), k = M.chaveDia(p.ms), nome = semEmo(p.titulo), txt = 'Só dessa vez: ' + nome + ' às ' + hTxt(hora) + '.';
  if (c) { quandoPor(quandoAlvo(p.id), d, hora, null, 'às ' + hTxt(hora)); return; }
  const adias = d === M.inicioDoDia(t) ? M.validos(S.eventos).filter((e) => (e.t === 'passo.adiado' || e.t === 'passo.puxado') && e.pid === p.id && M.chaveDia(e.em) === k).map((e) => e.id) : []; // o "+10" de antes não vale mais
  agir(txt, 'Desfazer', () => { if (adias.length) V.grupo.push(anular(adias)); if (ancoraDe(p)) emitir('ancora.hora', { aid: p.id, dia: k, hora }); else emitir('passo.hoje', { dia: k, pid: p.id, muda: { hora, bloco: M.blocoDaHora(M.inicioDoDia(p.ms) + M.hm(hora) * MIN).id } }); }); }
// Só dessa vez: outro dia, ou o cesto (dia null). A rotina deixa a foto no lugar, dizendo pra onde foi.
function mudaDia(p, dia, horaDita) { const t = agora(), hoje = M.inicioDoDia(t), c = capDe(p.id), r = S.cfg.passos.find((x) => x.id === p.id), nome = semEmo(p.titulo);
  let hora = horaDita !== undefined ? horaDita : c ? c.hora : r ? r.hora || null : null; if (dia === hoje && hora && hoje + M.hm(hora) * MIN <= t) { const l = proximoLivre(t, p.dur || 15, p.area); hora = l ? hhmm(l) : null; }
  if (dia === null) { if (c) { praOCesto(c.cid, t); return; } } else if (c) { quandoPor(quandoAlvo(p.id), dia, hora, null, foiPra(dia).replace('foi ', 'vai ') + (hora ? ', às ' + hTxt(hora) : '')); return; }
  if (r && r.data) { mudarCfg(nome + ' ' + foiPra(dia) + '.', () => { const x = S.cfg.passos.find((y) => y.id === p.id); if (dia === null) x.ativo = false; else x.data = dia; }); return; }
  const cid = 'c' + Date.now().toString(36), extra = r ? { dur: r.dur, porque: r.porque, passo: r.passo, par: r.par, timerMin: r.timerMin, kits: r.kits } : { dur: p.dur };
  agir(dia === null ? nome + ' foi pro cesto. Sem data, sem cobrança.' : 'Só dessa vez: ' + nome + ' ' + foiPra(dia) + '.' + (dia > hoje ? HZ_ATE_LA : ''), 'Desfazer', () => { poeNoDia('passo.deixado', { pid: p.id, motivo: 'mudou', pra: dia, cid }, p); emitir('captura.criada', { cid, titulo: p.titulo, area: p.area, prazo: dia, hora, extra }); }); }
// Etiquetas de papel penduradas no lugar dos botões. Fileiras de até quatro.
function etiquetas(tit, l, o) {
  o = o || {}; const f = o.fileiras || (l.length > 3 && window.innerWidth < 360 ? [l.slice(0, 2), l.slice(2)] : [l]), bt = (x) => `<button type="button" class="et ${x[2] || ''}" ${x[1]}><i class="vr-prend" aria-hidden="true"></i><span>${x[0]}</span></button>`;
  const fio = `<svg aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 300 22">${Novelo.la('vem', 'M-8 6C60 17,240 17,308 6')}</svg>`;
  return `<div class="et-abre" role="group" aria-label="${esc(tit)}"><div class="et-topo"><span class="nv-fala">${tit}</span><button type="button" class="link" data-a="respFecha">voltar</button></div>${f.filter((q) => q.length).map((q) => `<div class="et-linha" style="--n:${q.length}">${fio}${q.map(bt).join('')}</div>`).join('')}${o.pe && o.pe.length ? `<div class="et-pe">${o.pe.map((x) => `<button type="button" class="link" ${x[1]}>${x[0]}</button>`).join('')}</div>` : ''}</div>`;
}
const etCampo = (tit, corpo, attrs, txt) => `<div class="et-abre"><div class="et-topo"><span class="nv-fala">${tit}</span><button type="button" class="link" data-a="respFecha">voltar</button></div>${corpo}<button type="button" class="nv-btn nv-btn-principal" ${attrs}>${txt}</button></div>`;
// O que aparece embaixo de qualquer foto. x: o que o cartão já sabe (rodando, período, kit); sem x, vale pra foto solta (Cesto, Horizonte).
function acoesDaFoto(p, t, o, x) {
  x = x || {}; t = Math.floor(t / MIN) * MIN; const pid = esc(p.id), hoje = M.inicioDoDia(t), d = fotoDia(p), foi = d !== null && d < hoje, vai = d !== null && d > hoje, cesto = p.estado === 'semdata', c = capDe(p.id), anc = p.lembrete ? null : ancoraDe(p), rot = S.cfg.passos.some((q) => q.id === p.id), per = perDe(p.id), vem = p.ms > t && !foi;
  const D = foi || vai ? String(d + 12 * 60 * MIN) : '', dd = D ? ` data-dia="${D}"` : '', A = (k) => `data-a="respAbre" data-p="${pid}" data-k="${k}"${dd}`, Z = (r, mais) => `data-a="respDiz" data-p="${pid}" data-r="${r}"${dd}${mais || ''}`, R = V.resp && V.resp.pid === p.id && (V.resp.dia || '') === D ? V.resp.k : '';
  const respondida = !x.perAb && (p.estado === 'feito' || p.estado === 'deixado' || x.perFe), ed = editarDe(p) || (p.fixo && p.fixo.cfgId ? `data-a="editarAnc" data-v="${esc(p.fixo.cfgId)}"` : ''), nao = foi || vai ? 'Nesse dia não' : 'Hoje não', F = o.naFolha ? 'feitoAntes' : 'feito';
  const op = x.op || {}, livre = () => proximoLivre(t, p.dur || 15, p.area), diaTag = (ms) => { const n = Math.round((ms - hoje) / DIA), dt = new Date(ms + 12 * 60 * MIN); return [n === 0 ? 'hoje' : n === 1 ? 'amanhã' : DIA_CURTO[dt.getDay()] + '<br>' + dt.getDate(), `data-a="respDia" data-p="${pid}"${dd} data-v="${ms}"`]; };
  const mudar = () => { const l = []; if (x.perAb) return [['fico mais 30', `data-a="periodoMais" data-v="${pid}"`]].concat(x.perAb.comToque ? [['comecei outra hora', A('fizHora')], ['não comecei', Z('limpa')]] : []);
    if (!rot && !c && !anc) return p.ms && p.ms <= t && !foi && op.ate ? [[op.rotulo, `data-a="adiar" data-p="${pid}" data-ate="${op.ate}"`]] : []; if (anc && foi) return l;
    if (foi) l.push(['fazer hoje', `data-a="respDia" data-p="${pid}"${dd} data-v="${hoje}"`]); else if (vem && !vai) { if (!anc) l.push(['agora', `data-a="comecar" data-p="${pid}"`]); } else if (!vai && !per && op.ate) l.push([/^Depois/.test(op.rotulo) ? op.rotulo.toLowerCase() : op.rotulo, `data-a="adiar" data-p="${pid}" data-ate="${op.ate}"`]);
    if (!foi) l.push(['outra hora', A('hora')]); if (!anc) l.push(['outro dia', A('dia')], ['pro cesto', `data-a="respCesto" data-p="${pid}"${dd}`]); else if (rotAcha(p.id)) l.push(['por um tempo', `data-a="recolhe" data-v="${pid}"`]); return l; };
  if (R) { // uma pergunta por vez, no lugar dos botões
    const passado = !vem && !vai, tNao = passado ? 'não deu' : 'não vai dar', tPrec = passado ? 'não precisou' : 'não precisa';
    if (R === 'nao') return etiquetas(passado ? 'o que rolou?' : 'por quê?', per ? [[passado ? 'não teve' : 'não vai ter', Z('naoTeve')], [tNao, Z('naoDeu')]] : [['outra pessoa ' + (passado ? 'fez' : 'faz'), A('quem')], [tPrec, Z('naoPrecisa')], [tNao, Z('naoDeu')]]);
    if (R === 'quem') return etiquetas(passado ? 'quem fez?' : 'quem faz?', quemPode(p).map((n) => [esc(n), Z('outra', ` data-por="${esc(n)}"`)]).concat([['outro nome', A('nome')], ['deixa sem nome', Z('outra', ' data-por="Alguém"')]]));
    if (R === 'nome') return etCampo('quem ' + (passado ? 'fez?' : 'faz?'), '<label class="sr" for="rs-nome">Nome</label><input class="campo" id="rs-nome" autocomplete="off" autocapitalize="words" placeholder="o nome">', Z('outra'), 'Pronto');
    const chegou = p.saiu ? Math.max(p.ms, camChega(p)) : p.ms, qHoras = per ? (p.saiu ? 'chegou que horas?' : 'começou que horas?') : 'que horas foi?';
    if (R === 'fiz') return etiquetas(qHoras, [[(chegou === p.ms ? 'na hora' : 'lá pelas') + '<br>' + hFala(chegou), Z('fiz', ` data-em="${chegou}"`)]].concat(foi ? [] : [['agora<br>' + hFala(t), Z('fiz', ` data-em="${t}"`)]], [['outra hora', A('fizHora')]]));
    if (R === 'fizHora') { const fe = respostasDe(p.id, d === null ? hoje : d).filter((e) => (e.t === 'passo.feito' || e.t === 'periodo.comecou') && !e.por).pop(); return etCampo(qHoras, horaCampo('rs-fiz', hhmm(fe ? horaDe(fe) : x.perAb ? x.perAb.inicioReal : p.ms || t), ''), Z('fiz', ' data-campo="rs-fiz"'), 'Pronto'); }
    if (R === 'hora') return etCampo('só dessa vez, que horas?', horaCampo('rs-hora', hhmm(vem ? p.ms : livre() || t), ''), `data-a="respHora" data-p="${pid}"${dd}`, 'Pronto');
    if (R === 'dia') { const ds = Array.from({ length: 8 }, (_, k) => hoje + k * DIA).filter((q) => q !== d && !(cesto && q === hoje) && !(q === hoje && foi)).slice(0, 5).map(diaTag).concat([['outra data', A('data')]]); return etiquetas('só dessa vez, que dia?', null, { fileiras: [ds.slice(0, 3), ds.slice(3)] }); }
    if (R === 'data') return etCampo('que dia?', `<label class="sr" for="rs-data">Dia</label><input class="campo" type="date" id="rs-data" min="${dataIso(hoje)}" value="${dataIso(hoje + 7 * DIA)}">` + horaCampo('rs-dhora', c ? c.hora || '' : temHoraDela(p) ? hhmm(p.ms) : '', '', { vazio: 'sem hora' }), `data-a="respDia" data-p="${pid}"${dd} data-campo="rs-data"`, 'Pronto');
    if (R === 'pendura') { const l = livre(); return etiquetas('pendurar quando?', [['agora', `data-a="${x.hero ? 'cabeBora' : 'qAgora'}" data-p="${pid}" data-c="${pid.slice(4)}"`]].concat(l ? [['hoje<br>' + hFala(l), `data-a="qLivre" data-p="${pid}" data-ms="${l}"`]] : [], [diaTag(hoje + DIA), ['outro dia', A('dia')]])); }
    if (R === 'muda') { const l = mudar(), pe = rot && !foi && !vai && !anc && p.estado === 'pendente' ? [['empurrar o resto', A('empurra')], ['quanto leva', `data-a="editHoje" data-p="${pid}"`]] : []; if (rot && !foi && rotAcha(p.id)) pe.push(['recolher', `data-a="recolhe" data-v="${pid}"`]); return etiquetas(x.perAb ? 'o que muda?' : 'só dessa vez', l, { pe }); }
    if (R === 'empurra') return etiquetas('daqui pra frente, só hoje', [10, 15, 30].map((n) => ['+' + n + ' min', `data-a="reorgEmpurra" data-p="${pid}" data-v="${n}"`]));
    if (R === 'resposta') { const j = jeitoDe(p), on = (k) => (j === k ? 'is-on' : ''), atras = temHoraDela(p) && !(vem && !foi);
      if (j === 'mudou') return etiquetas('trazer de volta?', [['volta pra cá', Z('limpa')], ['deixa lá', 'data-a="respFecha"']]);
      if (per) return etiquetas('o que rolou?', (x.perFe ? [['reabrir', `data-a="perReabre" data-p="${pid}"`]] : [['teve', vem ? Z('limpa') : A('fiz')]]).concat([['não teve', Z('naoTeve'), on('naoTeve')], ['não deu', Z('naoDeu'), on('naoDeu')]]), { pe: x.perFe ? [] : [['tirar a resposta', Z('limpa')]] });
      return etiquetas('o que rolou?', [['fiz', atras ? A('fiz') : Z('fiz'), on('fiz')], ['outra pessoa', A('quem'), on('outra')], [tPrec, Z('naoPrecisa'), on('naoPrecisa')], [tNao, Z('naoDeu'), on('naoDeu')]], { pe: [['tirar a resposta', Z('limpa')]] }); }
  }
  if (respondida && !p.reuniao) return `<div class="links-feito"><button type="button" class="link" ${A('resposta')}>mudar a resposta</button>${ed ? `<button type="button" class="link" ${ed}>editar</button>` : ''}</div>`; // já respondeu: conta o que foi e não pergunta de novo
  if (p.fixo && p.fixo.externo) return '<p class="rf-nota">Vem da agenda do celular. Pra mudar, muda lá.</p>';
  const G = (txt, attrs) => `<button type="button" class="nv-btn nv-btn-principal" ${attrs}>${txt}</button>`, q = (txt, attrs) => (attrs ? `<button type="button" class="nv-btn nv-btn-quieto" ${attrs}>${txt}</button>` : ''), linha = (l) => { const v = l.filter(Boolean); return v.length ? `<div class="acoes-3 ${foi || vai || cesto ? 'is-longo' : ''}" style="--n:${v.length}">${v.join('')}</div>` : ''; };
  if (p.reuniao) return reuAcoes(p, t, G, q, linha, Z);
  const tarde = p.ms && temHoraDela(p) && (foi || t - (p.ms + (p.dur || 15) * MIN) > 60 * MIN), M1 = mudar().length ? q('Mudar', A('muda')) : '', N1 = q(nao, A('nao')), E1 = q('Editar', ed), fiz = tarde && !x.at ? A('fiz') : foi ? Z('fiz', ` data-em="${p.ms}"`) : `data-a="${F}" data-p="${pid}"`;
  if (cesto) return G('Pendurar', A('pendura')) + linha([q('Fiz', `data-a="respDiz" data-p="${pid}" data-r="fiz"`), q('Não precisa', Z('naoPrecisa')), E1]);
  if (x.perAb) return G('Fechei', `data-a="janelaFechaAgora" data-v="${pid}"`) + linha([M1, N1, E1]);
  if (p.saiu && x.toque) return G('Cheguei', t > Math.max(p.ms, camChega(p)) + 30 * MIN ? A('fiz') : `data-a="cheguei" data-p="${pid}"`) + linha([q('Ainda não saí', `data-a="naoSai" data-p="${pid}"`), N1, E1]);
  if (vai) return (c ? G('Fazer hoje', `data-a="hzHoje" data-p="${pid}"`) : '') + linha([M1, N1, E1]);
  if (x.kit) return x.kit + linha([M1, N1, E1]) + `<button type="button" class="link u-self-centro et-sem" ${fiz}>${p.idaVolta && p.idaVolta.perna !== 'volta' ? 'já saí' : 'já fiz'}, sem conferir</button>`;
  if (per) return (x.toque || (foi && periodoToque(per)) ? G((p.idaVolta && p.idaVolta.desloc) || (p.fixo && p.fixo.desloc) || (anc && anc.desloc) ? 'Cheguei' : 'Comecei', foi || t > p.ms + 30 * MIN ? A('fiz') : `data-a="cheguei" data-p="${pid}"`) : '') + linha([M1, N1, E1]); // o que começa sozinho não tem o que marcar antes
  if (x.at && x.at.so && !x.at.pausada && x.at.decorrido >= x.at.so * MIN) return `<p class="nv-passo u-mt-0 u-mr-0 u-mb-1 u-ml-0">foram ${x.at.so} minutinhos. segue?</p>` + G('Sigo', `data-a="soSigo" data-p="${pid}"`) + linha([q('Paro por aqui', `data-a="soParo" data-p="${pid}"`), q('Fiz', `data-a="${F}" data-p="${pid}"`)]);
  if (x.at) return (x.at.pausada ? G('Retomar', `data-a="retomarTarefa" data-p="${pid}"`) : G('Fiz · ' + Math.max(1, Math.round(x.at.decorrido / MIN)) + ' min', `data-a="${F}" data-p="${pid}"`)) + linha([x.at.pausada ? q('Fiz', `data-a="${F}" data-p="${pid}"`) : q('Já volto', `data-a="jaVolto" data-p="${pid}"`), N1, E1]);
  return (op.tipo === 'amanha' ? `<p class="nv-passo u-mt-0 u-mr-0 u-mb-1 u-ml-0">já foi pra mais tarde duas vezes. só o começo? amanhã também vale.</p><button type="button" class="nv-btn nv-btn-quieto u-w100 so-comeca" data-a="soComeca" data-p="${pid}">Só começar, 5 min</button>` : '') + G('Fiz', fiz) + linha([M1, N1, E1]);
}
// Abre a foto numa folha já na pergunta certa (vem do aviso, de um atalho ou de outra tela)
function abreFoto(pid, k, dia) { const t = agora(), p = fotoDe(pid, dia); if (!p) return; const naTela = !V.item && S.aba === 'hoje' && document.querySelector('#cartao[data-arrasta="' + pid + '"]'); V.avisoHora = null; V.editHoje = null; V.resp = { pid, k, dia: dia && M.chaveDia(+dia) !== M.chaveDia(t) ? String(M.inicioDoDia(+dia) + 12 * 60 * MIN) : '' };
  if (!naTela) V.verso = null; if (!naTela && !V.item) V.item = { k: 'passo', id: pid, dia: dia || null, y: window.scrollY }; render(true); }
// A etiqueta cai na foto e fica um instante, pra dar tempo de ver. Depois o fio segue.
function carimba(p) { const pid = p.id, folha = !!V.item, era = V.deckId; V.carimbo = { pid, ate: Date.now() + 1300 }; V.resp = null; if (!folha && S.aba === 'hoje') V.deckId = pid; const it = V.item; render(true);
  const perg = V.reuPerg === pid; if (perg) setTimeout(() => { if (V.carimbo && V.carimbo.pid === pid) { V.carimbo = null; render(false); } }, 1300); // reunião: "ficou alguma coisa pra ti?" espera um pouco. Sem resposta, some
  setTimeout(() => { if (V.carimbo && V.carimbo.pid === pid) V.carimbo = null; if (perg) { const v = V.reuPerg !== pid || V.verso === pid; if (V.reuPerg === pid) V.reuPerg = null; if (v) return; } if (V.item && V.item === it) { const y = V.item.y; V.item = null; render(true); if (y !== null && y !== undefined) window.scrollTo(0, y); } else if (!folha && S.aba === 'hoje' && V.deckId === pid && !era && !V.resp) { V.deckId = null; render(true); } }, perg ? 9000 : vrQuieto() ? 700 : 1300); }
function vCartao(p, t, o) {
  o = o || {};
  // Período que já começou e ainda não fechou: não é feito nem pendente. É "rolando", com o que resolve ele até fechar.
  const perAb = p.ms && M.chaveDia(p.ms) === M.chaveDia(t) ? janelasDoDia(t).find((j) => j.id === p.id && j.periodo && j.comecou && t >= j.inicioReal) || null : null, perFe = !perAb && p.ms && M.chaveDia(p.ms) === M.chaveDia(t) ? M.periodos(S.eventos, t, ancorasComPeriodo().filter((r) => r.id === p.id && ehPeriodo(r))).find((j) => j.fechadoEm) || null : null;
  if (perAb) p = Object.assign({}, p, { estado: 'aberta' });
  const c = M.cartaoDoPasso(S.eventos, t, p.id) || Object.assign({ tipo: 'rotina' }, p);
  const op = M.opcaoAdiar(p, t, S.eventos);
  const tempo = p.prazoTexto || ('Leva ' + p.dur + ' min');
  const pid = esc(p.id);
  // Kit na bancada: só aparece se a tarefa tem kit; enquanto falta coisa, o botão principal é conferir.
  const kitsP = p.saiu ? [] : [...new Set((p.kits || (p.kit ? [p.kit] : [])).map((k) => (typeof k === 'string' ? k : k.id)).concat(o.kitsSai || []))].filter((k) => S.cfg.kits[k]), kitAberto = V.kitCartao === p.id && !p.saiu;
  const kits = kitsP.map((id) => M.kit(S.eventos, t, id)), kitFalta = kits.some((k) => k.falta), kitOk = kits.reduce((n, k) => n + k.itens.filter((x) => x.ok).length, 0), kitTot = kits.reduce((n, k) => n + k.itens.length, 0);
  const kitHoje = p.fixo && p.ms && M.chaveDia(p.ms) === M.chaveDia(t) && p.ms > t; // horário fixo de hoje que ainda vem: o kit de saída é conferido no próprio cartão
  const kitLinha = kitsP.length && ((p.estado === 'pendente' && !o.vendo) || kitHoje) ? `<button class="kit-linha" data-a="kitNoCartao" data-p="${pid}" aria-expanded="${kitAberto}">${kitsP.map((id, i) => { const k = kits[i], tot = k.itens.length, ok = k.itens.filter((x) => x.ok).length; return `<span class="kit-linha-item"><span>${esc(S.cfg.kits[id].nome)}${ok >= tot && tot ? ' · tudo na mochila' : ''}</span><span class="nv-trilho" aria-hidden="true"><span style="width:${tot ? Math.round(ok / tot * 100) : 0}%"></span></span></span>`; }).join('')}<span class="kit-linha-seta" aria-hidden="true">${kitAberto ? '▴' : '▾'}</span></button>${kitAberto ? kitsP.map((id) => { const kc = kitCorpo(id, true); return (kitsP.length > 1 ? `<span class="nv-rotulo u-bloco u-mt-3 u-mr-0 u-mb-2 u-ml-0">${esc(kc.k.nome)}</span>` : '') + kc.html; }).join('') : ''}` : '';
  // Começar: o mais difícil. Tarefa com mais de 2 min começa com "Começar"; aí a faixa (ou o timer da tarefa) corre e o botão vira Feito.
  const comecou = M.validos(S.eventos).filter((e) => e.t === 'passo.comecou' && e.pid === p.id && M.chaveDia(e.em) === M.chaveDia(t)).pop();
  const ICO_CRONO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9.5 2.5h5"/></svg>';
  const precisaComecar = !o.vendo && p.estado === 'pendente' && !comecou && (p.dur || 15) > 2 && !kitsP.length && !String(p.id).endsWith('-kit');
  const tmr = M.timers(S.eventos, t).find((x) => x.pid === p.id && !x.acabou);
  const tm = Math.floor(t / MIN) * MIN, ini = comecou ? comecou.em : p.ms;
  let resta = ini + (p.dur || 15) * MIN - tm, total = (p.dur || 15) * MIN;
  if (tmr) { resta = tmr.fim - tm; total = tmr.total; }
  const pct = Math.max(0, Math.min(1, resta / total));
  const semData = p.estado === 'semdata', outroDia = !semData && p.ms && M.chaveDia(p.ms) !== M.chaveDia(t);
  const fase = semData || outroDia || p.fixo ? 'antes' : o.vendo ? (p.estado === 'feito' ? 'feito' : tm < p.ms ? 'antes' : 'passou') : precisaComecar ? 'pronto' : tm < ini ? 'antes' : resta <= 0 ? 'passou' : pct <= 0.2 ? 'reta' : 'corre';
  const saidaDe = o.saida && p.idaVolta ? S.cfg.ancoras.find((x) => x.id === p.idaVolta.raiz) || null : null, saidaMs = saidaDe ? p.ms - (p.idaVolta.desloc || 0) * MIN : null;
  const fx = p.fixo, relFixo = fx ? (outroDia ? M.NOME_DIA[new Date(p.ms).getDay()].toLowerCase() + ', ' + dataBr(p.ms) + ' ' : '') + (!outroDia && tm >= p.ms ? 'foi às ' : 'às ') + M.fmtHora(p.ms) + (fx.desloc ? ' · sair ' + M.fmtHora(p.ms - fx.desloc * MIN) + ' (' + fx.desloc + ' min de caminho)' : '') : '';
  const perC = p.estado === 'pendente' && !o.vendo && !outroDia && !semData ? ancorasComPeriodo().find((r) => r.id === p.id && ehPeriodo(r)) : null; // Período ocupa um trecho: diz até quando vai, não "leva 60 min"
  const kP = M.chaveDia(p.ms || t), feitoP = p.estado === 'feito' ? M.validos(S.eventos).filter((e) => e.t === 'passo.feito' && e.pid === p.id && M.chaveDia(e.em) === kP).pop() : null, coP = feitoP ? M.validos(S.eventos).filter((e) => e.t === 'passo.comecou' && e.pid === p.id && M.chaveDia(e.em) === kP).pop() : null, levou = coP && coP.em <= horaDe(feitoP) ? Math.max(1, Math.round((horaDe(feitoP) - coP.em) / MIN)) : 0;
  const eraAs = p.ms ? (p.ms > t ? 'às ' : 'era às ') + hFala(p.ms) : '', dela = (outroDia ? M.NOME_DIA[new Date(p.ms).getDay()].toLowerCase() + ', ' + dataBr(p.ms) + ' · ' : '');
  const relogio = p.reuniao ? reuHora(p, t) + reuLapis(p) : o.cedo ? 'começa às ' + hFala(p.ms) + ((n) => (n > 0 && n <= 180 ? ' · falta' + (n === 1 ? ' 1 min' : n < 100 ? 'm ' + n + ' min' : 'm ' + faltaTxt(n).n) : ''))(Math.ceil((p.ms - t) / MIN)) : !perAb && !perFe && p.estado === 'feito' ? dela + (p.por || !feitoP ? eraAs : 'às ' + hFala(horaDe(feitoP)) + (levou ? ' · levou ' + levou + ' min' : '')) : p.estado === 'deixado' ? dela + eraAs : perAb ? 'rolando desde ' + hFala(perAb.inicioReal) + (t >= perAb.fim ? ' · era até ' : ' · até ') + hFala(perAb.fim) : perFe ? 'foi das ' + hFala(perFe.inicioReal) + ' às ' + hFala(perFe.fechadoEm) : perC && !saidaDe ? (tm > p.ms + 30 * MIN && periodoToque(perC) ? 'era às ' + hFala(p.ms) + ', até ' : 'até ') + hFala(M.inicioDoDia(t) + M.hm(perC.fim || '18:00') * MIN) : saidaDe && !o.vendo ? 'hora de sair · sai às ' + M.fmtHora(saidaMs) : fx ? relFixo : semData ? 'sem data · leva uns ' + (p.dur || 15) + ' min' : outroDia ? M.NOME_DIA[new Date(p.ms).getDay()].toLowerCase() + ', ' + dataBr(p.ms) + (/^É hoje/.test(p.prazoTexto || '') ? '' : ' às ' + M.fmtHora(p.ms)) : o.vendo ? (tm < p.ms ? 'vem às ' + M.fmtHora(p.ms) : 'era às ' + M.fmtHora(p.ms))
    : fase === 'pronto' ? 'leva ' + p.dur + ' min' : fase === 'antes' ? 'começa às ' + M.fmtHora(ini) : fase === 'passou' ? 'passou ' + Math.max(1, Math.round(-resta / MIN)) + ' min do tempo — tudo bem' : (tmr ? '⏱ ' : 'faltam ') + Math.max(1, Math.ceil(resta / MIN)) + ' min';
  let virado = V.verso === p.id; const gira = V.girar === p.id; if (gira) V.girar = null;
  const iDeck = (o.deck || []).indexOf(p.id);
  const ultima = !o.naFolha && (o.deck || []).length && iDeck === o.deck.length - 1; // a última foto do dia: o gesto estica e para
  const at = p.estado === 'pendente' && !semData && !outroDia ? M.ativas(S.eventos, t).find((x) => x.pid === p.id) : null; // iniciada: o cartão vira cronômetro
  // Reta final (hora de sair): tudo terracota e firme; o tempo pra sair grande; o kit vira contas; a ação é "Saí".
  const ancSai = fx && !fx.externo && fx.perna !== 'volta' ? (S.cfg.ancoras || []).find((a) => a.id === (fx.cfgId || p.id)) : null;
  const ivSai = !ancSai && p.idaVolta && p.idaVolta.perna !== 'volta' && p.idaVolta.desloc > 0 ? (S.cfg.ancoras || []).find((a) => a.id === p.id) : null; // âncora sem kit, vinda direto do motor
  const saidaRef = (at && p.reuniao) || p.saiu || o.vendo || o.naFolha || p.estado !== 'pendente' || outroDia || semData ? null : saidaDe ? { ms: saidaMs, nome: saidaDe.curto || saidaDe.nome, hora: p.ms } : ancSai && p.ms ? { ms: p.ms - (fx.desloc || 0) * MIN, nome: ancSai.curto || ancSai.nome, hora: p.ms }
    : ivSai && p.ms ? { ms: p.ms - p.idaVolta.desloc * MIN, nome: ivSai.curto || ivSai.nome, hora: p.ms } : p.firme && p.ms > t && !at && temHoraDela(p) ? { ms: p.ms, nome: tiraEmoji(p.titulo), hora: p.ms, firme: true } : null; // "não pode esperar" esquenta igual, sem ter que sair
  const reta = !!(saidaRef && !kitAberto && tm >= saidaRef.ms - 20 * MIN && tm < saidaRef.ms + 15 * MIN); // abriu o kit: volta o conferir de sempre
  if (reta && !(saidaRef.firme && p.reuniao)) virado = false; // hora de sair não tem verso: uma coisa só na tela
  const janIda = !outroDia && !semData && (p.estado === 'pendente' || (o.vendo && p.estado === 'passou')) && ancorasComPeriodo().find((r) => r.id === p.id && (periodoToque(r) || (r.volta && r.janela))); // Período por toque: começa no Cheguei
  const janFeita = o.vendo && !outroDia && !perFe && p.estado === 'feito' ? janelasDoDia(t).find((j) => j.id === p.id && j.comToque && j.comecou) : null; // começou: dá pra ajustar a hora do começo
  // Os botões são os mesmos em qualquer tela: um grande, que resolve, e Mudar · Hoje não · Editar.
  const kitBt = !janIda && kitsP.length && (kitAberto || kitFalta) && p.estado === 'pendente' && !o.vendo ? (kitAberto ? botaoDosKits(kitsP, t, 'Pronto') : `<button type="button" class="nv-btn nv-btn-principal" data-a="kitNoCartao" data-p="${pid}">Conferir ${kitsP.length > 1 ? 'os ' + kitsP.length + ' kits' : 'o ' + esc(S.cfg.kits[kitsP[0]].nome)}</button>`) : '';
  let principal = acoesDaFoto(p, t, o, { perAb, perFe, at, op, toque: !!janIda, kit: kitBt }); const perguntando = /class="et-abre"/.test(principal);
  if (reta && !saidaRef.firme && !perguntando) { const fogo = M.timers(S.eventos, t).filter((x) => x.tipo === 'cozinha')[0] || null; // fogo aceso vem antes de tudo: o botão é tirar
    principal = fogo ? `<button class="nv-btn nv-btn-principal" data-a="tirar" data-t="${esc(fogo.tid)}">Tirei do fogo: ${esc(Novelo.falaBaixa(tiraEmoji(fogo.nome)))}</button>` : `<button class="nv-btn nv-btn-principal is-sai" data-a="${janIda && !String(p.id).endsWith('-volta') ? 'saiu' : 'feito'}" data-p="${pid}" ${(o.kitsSai || []).length && !kitFalta ? `data-kits="${esc(o.kitsSai.join(','))}"` : ''}>Saí</button>`;
    principal += `<div class="acoes-2 ${kitsP.length ? 'de-2' : 'de-1'}">${kitsP.length ? `<button class="nv-btn nv-btn-secundario" data-a="kitExtra" data-v="${esc(kitsP[0])}">+ uma coisa</button>` : ''}<button class="nv-btn nv-btn-quieto" data-a="respAbre" data-k="nao" data-p="${pid}">Hoje não</button></div>`; }
  if (janFeita && !perguntando && (janFeita.voltaPid || janFeita.periodo) && janFeita.ativa) principal = `<button class="nv-btn nv-btn-principal" data-a="janelaFechaAgora" data-v="${esc(janFeita.id)}">Fechei</button>` + principal;
  // Meta e par: chips pequenos, só se tiver
  const ids = M.metasDoPasso(p.id).map((m) => m.id), metas = ids.length ? M.missoes(S.eventos, t).filter((m) => ids.includes(m.id)) : [];
  const noveloMeta = reta || p.estado === 'feito' ? '' : metas.map((m) => `<button class="chip-meta is-so" data-a="${virado ? 'editMissao' : 'virar'}" data-p="${pid}" data-v="${esc(m.id)}" aria-label="Dá volta na meta ${esc(m.nome)}"><span class="chip-novelo">${Novelo.novelo({ tamanho: 'sm', parado: true })}</span></button>`).join(''); // na frente, só o novelinho; o nome da meta tá no verso
  // Um destaque só, o que mais ajuda agora: onde parou › dia leve › kit que falta (linha do kit) › primeiro passo › fazer com › a saída.
  const destaque = p.saiu ? '' : p.parou ? `<div class="passo-destaque"><span class="nv-rotulo">Onde parou</span><p>${esc(p.parou)}</p></div>` : p.micro && p.passo && !saidaDe ? `<div class="passo-destaque"><span class="nv-rotulo">Dia leve: só isso</span><p>${esc(p.passo)}</p></div>` : kitLinha && kitFalta ? ''
    : p.passo && !saidaDe ? `<div class="passo-destaque"><span class="nv-rotulo">Primeiro passo</span><p>${esc(p.passo)}</p></div>` : p.par ? `<div class="chips-cartao"><button class="chip-par" data-a="junto" data-p="${pid}">▶ ${esc(p.par)}</button></div>` : !p.fixo && !reta ? ((f) => f ? `<p class="nv-passo frase-saida">${esc(f)}</p>` : '')(fraseDaSaida(p, t)) : '';
  const seloExtra = c.tipo !== 'rotina' && c.tipo !== 'avulsa' && !saidaDe ? seloCartao(c) : '', pediu = c.tipo === 'avulsa' && /pediu$/.test(c.selo || '') && !reta ? ' · ' + c.selo : ''; // anotada, da rotina, tanto faz: o que se faz com ela é igual
  // A foto (só no varal): o emoji grande na cor da área. O que vem é cinza e vai ganhando cor conforme o tempo passa; feita, acende.
  const comFoto = !virado, revela = reta || p.saiu || p.estado === 'feito' ? 0 : p.estado === 'deixado' ? (p.motivo === 'naoPrecisa' || p.motivo === 'comecou' ? 0.45 : 0.85) : at ? 0.5 * (1 - Math.min(1, at.decorrido / Math.max(1, at.plano))) : !p.ms || tm < p.ms ? 0.88 : o.vendo ? 0.4 : 0.5 * pct, emoF = pegaEmoji(saidaDe ? saidaDe.nome : p.titulo) || pegaEmoji(p.titulo);
  const diz = perAb ? '' : perFe ? 'fechou' : dizDe(p), caiu = V.carimbo && V.carimbo.pid === p.id && V.carimbo.ate > Date.now();
  const foto = comFoto ? `<div class="foto-img" ${p.reuniao ? '' : 'aria-hidden="true"'}>${p.reuniao && !S.discreto ? `<button type="button" class="foto-emo reu-emo" data-a="reuEmo" data-p="${pid}" aria-label="Trocar o emoji">${p.reuniao.e}</button>` : `<span class="foto-emo">${emoF || iconeArea(p.area)}</span>`}<span class="foto-cinza" style="opacity:${revela.toFixed(2)}"></span>${diz ? `<span class="et-diz ${p.estado === 'feito' || perFe ? 'is-sim' : ''} ${caiu ? 'cai' : ''}">${p.estado === 'feito' || perFe ? '✓ ' : ''}${esc(diz)}</span>` : ''}</div>` : '', horaF = p.ms ? hFala(p.ms) : 'Sem data';
  return `<article class="nv-card ${p.pilha && !virado ? 'is-pilha' : ''} ${caiu ? 'caiu-et' : ''} ${reta ? 'is-reta' : ''} ${o.proxima ? 'is-proxima' : o.vendo ? 'is-vendo' : 'is-agora'} ${o.naFolha ? 'cartao-folha' : ''} area-${p.area} ${virado ? 'is-verso' : ''} ${comFoto ? 'tem-foto' + (seloExtra ? ' com-selo' : '') + (reta || p.saiu || at || destaque || (kitLinha && kitFalta) || (c.tipo !== 'rotina' && !diz) ? ' foto-baixa' : '') : ''} ${gira ? 'gira' : ''} u-w100 u-p-4" ${o.naFolha ? '' : `id="cartao" data-arrasta="${pid}"`} data-diz="${perFe ? 'fiz' : jeitoDe(p)}" data-deck="${esc((o.deck || []).join(','))}" data-i="${iDeck}"${ultima ? ' data-ultima="1"' : ''} aria-label="${o.vendo ? '' : 'Agora: '}${esc(p.titulo)}"><div class="preenche"></div>
    ${o.naFolha ? `<span class="pavio is-${fase}" aria-hidden="true"><span style="width:${fase === 'pronto' ? 100 : Math.round(pct * 1000) / 10}%;animation-duration:${fase === 'corre' || fase === 'reta' ? Math.round(resta / 1000) : 0}s"></span></span>` : ultima ? '<span class="arrasta-dica esq ultima-dica nv-fala" role="note">última do dia</span>' : ''}${foto}
    ${o.faixa ? `<p class="faixa-agora"><span class="faixa-ponto" aria-hidden="true"></span>${esc(o.faixa)}</p>` : ''}<div class="nv-card-top u-mb-2">${reta ? `<span class="chip-agora">${saidaRef.firme ? 'Já já' : 'Hora de sair'}</span>` : p.saiu ? '<span class="chip-agora">A caminho</span>' : o.proxima ? `<span class="chip-hora">${o.cedo && !iDeck ? 'A primeira' : 'Próxima'}</span>` : o.naFolha ? (p.fixo ? `<span class="chip-hora">${p.fixo.externo ? 'Compromisso' : 'Horário fixo'}</span>` : o.vendo ? `<span class="chip-hora nv-num">${p.ms ? M.fmtHora(p.ms) : 'Sem data'}</span>` : '<span class="chip-agora">Agora</span>') : saidaDe && !o.vendo ? '<span class="chip-agora">Hora de sair</span>' : o.vendo ? `<span class="chip-hora nv-num">${horaF}</span>` : `<span class="chip-agora nv-num"><span class="sr">Agora, </span>${horaF}</span>`}${seloExtra}${virado ? '' : noveloMeta}${reta && !(saidaRef.firme && p.reuniao) ? '' : `<button class="icone-btn" data-a="virar" data-p="${pid}" aria-label="${virado ? 'Voltar pra frente' : 'Ver o verso do cartão'}" aria-pressed="${virado}"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14.9-4M4 4v4h4M4 13a8 8 0 0 0 14.9 4M20 20v-4h-4"/></svg></button>`}</div>
    ${virado ? (p.reuniao ? vReuVerso(p, t) : vVerso(p, t, metas, !!o.naFolha)) : `${c.tipo === 'rotina' && c.ciclo ? caraTipo(c, true) : ''}
    <h2 class="nv-card-titulo cartao-tit">${esc(((x) => (comFoto && emoF && tiraEmoji(x)) || x)(saidaDe ? saidaDe.nome : p.titulo))}</h2>
    ${reta ? vReta(p, t, saidaRef, kitsP) : p.saiu ? vCaminho(p, t) : at ? vCrono(at) : `<p class="relogio-vivo is-${fase}" title="${esc(tempo)}">${esc((outroDia || perAb || p.estado === 'deixado' || p.estado === 'feito' ? '' : p.prazoTexto) || relogio)}${esc(pediu)}</p>`}
    ${c.tipo === 'etapa' || c.tipo === 'bloco' ? `<div class="cara">${caraTipo(c, true)}</div>` : ''}
    ${p.estado === 'feito' ? (metas.length ? `<div class="chips-cartao">${metas.map((m) => `<button class="chip-meta" data-a="editMissao" data-v="${esc(m.id)}"><span class="chip-novelo">${Novelo.novelo({ tamanho: 'sm', parado: true })}</span>${esc(m.nome)}</button>`).join('')}</div>` : '') : p.estado === 'deixado' ? '' : destaque}
    ${p.fixo ? ((fx) => { const hojeD = M.diaSemana(p.ms), l = []; if (fx.perna === 'ida' && fx.volta) l.push('↩ Volta às ' + fx.volta.hora.replace(':', 'h') + ' · ' + (fx.volta.dias.includes(hojeD) ? 'tu busca' : fx.volta.outro ? fx.volta.outro + ' busca' : 'hoje a volta não é tua')); if (fx.perna === 'volta' && fx.pai) l.push('↪ Ida: ' + fx.pai);  return l.length ? `<div class="fixo-info">${l.map((x) => `<p>${esc(x)}</p>`).join('')}</div>` : ''; })(p.fixo) : ''}
    ${p.timer ? `<p class="nv-passo u-mt-0 u-mr-0 u-mb-3 u-ml-0">Ao marcar Feito, o timer da máquina começa.</p>` : ''}`}
    ${virado || o.vendo ? '' : timerDaTarefa(p, t)}
    ${virado ? '' : kitLinha}
    ${virado ? '' : `<div class="acoes-cartao">${(reta && !saidaRef.firme) || perguntando ? principal : principal.replace(/(<div class="acoes-3)/, cintoDaTarefa(p, t, o) + '$1') + (/class="acoes-3/.test(principal) ? '' : cintoDaTarefa(p, t, o))}</div>`}</article>`;
}

// Padrões de troca de ordem (anotados quando você começa outra tarefa antes): o app mostra, sem julgar.
function vTrocas(p) {
  const ev = M.validos(S.eventos).filter((e) => e.t === 'passo.puxado' && e.pulou), nome = (id) => { const x = S.cfg.passos.find((q) => q.id === id); return x ? x.titulo : 'outra coisa'; };
  const antes = ev.filter((e) => e.pid === p.id), depois = ev.filter((e) => e.pulou === p.id), mais = (l, k) => { const c = {}; l.forEach((e) => { c[e[k]] = (c[e[k]] || 0) + 1; }); return Object.entries(c).sort((a, b) => b[1] - a[1])[0]; };
  const linhas = [];
  if (antes.length >= 2) { const m = mais(antes, 'pulou'); linhas.push(`Tu costuma puxar isso pra frente, quase sempre antes de ${esc(Novelo.falaBaixa(nome(m[0])))}.`); }
  if (depois.length >= 2) { const m = mais(depois, 'pid'); linhas.push(`Isso costuma ficar pra depois de ${esc(Novelo.falaBaixa(nome(m[0])))}. Se quiser trocar a ordem, é no Editar.`); }
  return linhas.length ? `<div class="trocas"><span class="nv-rotulo">Teu jeito</span>${linhas.map((l) => `<p class="t-corpo u-mt-1 u-mr-0 u-mb-0 u-ml-0">${l}</p>`).join('')}</div>` : '';
}
// De quem é a ficha desta tarefa: rotina, anotada, período/ida e volta ou lembrete.
const praOndeVai = (p) => String(p.id).startsWith('cap-') ? 'pontas' : ancoraDe(p) ? ((ancoraDe(p).dias || []).length ? 'volta' : 'fica') : diasQueExiste(p) ? 'volta' : 'fica';
function editarDe(p) {
  const a = ancoraDe(p), lem = p.lembrete || (p.fixo && p.fixo.lembrete);
  return lem ? `data-a="lemFolha" data-v="${esc(lem)}"` : a ? `data-a="editarAnc" data-v="${esc(a.id)}"` : String(p.id).startsWith('cap-') ? `data-a="editarCap" data-c="${esc(p.id.slice(4))}"` : (S.cfg.passos || []).some((x) => x.id === p.id) ? `data-a="editar" data-p="${esc(p.id)}"` : '';
}
// Verso: como é essa tarefa na tua vida. Quando acontece, a semana, o porquê, quanto costuma levar, teu jeito e a meta. Nada que a frente já diz.
function vVerso(p, t, metas, naFolha) {
  const a = ancoraDe(p), dias = a ? (ehPeriodo(a) && !periodoToque(a) ? null : p.id === a.id && (a.dias || []).length ? a.dias : null) : diasQueExiste(p), leva = levaMedido(p, t), editar = editarDe(p), quando = quandoAcontece(p, t);
  const pq = p.porque || (a && a.porque) || '', hojeDela = p.ms && M.chaveDia(p.ms) === M.chaveDia(t);
  return `<div class="verso">
    <h2 class="nv-card-titulo u-bloco u-mt-0 u-mr-0 u-mb-1 u-ml-0">${esc(p.titulo)}</h2>
    ${quando ? `<p class="verso-quando">${esc(quando)}</p>` : ''}
    ${pq ? `<div class="verso-porque"><span class="nv-rotulo">Por que isso importa</span><p>${esc(pq)}</p></div>` : ''}
    ${dias ? semanaDaTarefa(p, t, dias) : ''}
    ${leva !== null ? `<p class="t-corpo verso-tempo">costuma levar uns <b class="nv-num">${leva}</b> min</p>` : ''}
    ${vTrocas(p)}
    ${metas.length ? `<span class="nv-rotulo">dá uma volta em</span><div class="chips-cartao">${metas.map((m) => `<button class="chip-meta" data-a="editMissao" data-v="${esc(m.id)}"><span class="chip-novelo">${Novelo.novelo({ tamanho: 'sm', parado: true })}</span>${esc(m.nome)}</button>`).join('')}</div>` : ''}
    ${!pq && editar && !naFolha ? `<button class="link verso-porque-vazio" ${editar}>por que isso importa? (opcional)</button>` : ''}
    ${hojeDela && p.estado === 'pendente' ? cintoDaTarefa(p, t, { gaveta: true }) : hojeDela && p.estado === 'passou' && podeContar(p) ? `<div class="cinto" role="group" aria-label="Pra ajudar"><span class="nv-rotulo">vai fazer agora?</span><div class="cinto-fila"><button class="cinto-item" data-a="comecarTarefa" data-p="${esc(p.id)}">${ICO_CRONO_C}<span>contar o tempo</span></button></div></div>` : ''}
    <button class="link-quieto mais-ouvir u-self-inicio" data-a="ouvir" data-p="${esc(p.id)}">🔊 ouvir</button>
  </div>`;
}
function vPergunta(bid) {
  return `<div class="pt-importa rg-ontem"><i class="vr-prend" aria-hidden="true"></i><span>O de ontem ficou aceso quando o dia virou. <b>Acabou ou guardou?</b></span><div><button class="nv-btn nv-btn-secundario" data-a="respondeu" data-b="${bid}">Acabou</button><button class="nv-btn nv-btn-quieto" data-a="guardado" data-b="${bid}">Guardei</button></div></div>`;
}

// ---------- Kits ----------
function kitCorpo(id, inline) {
  const k = M.kit(S.eventos, agora(), id);
  let botao;
  if (k.fogo.length) botao = `<button class="nv-btn nv-btn-principal u-w100" disabled>Antes, desliga o fogo</button>`;
  else if (k.falta) botao = ''; // falta coisa: a frase lá em cima já diz o que fazer, sem botão morto
  else if (k.pronto) botao = `<div class="nv-btn nv-btn-secundario kit-ok u-w100" role="status">Tudo certo. Boa!</div>`;
  else botao = `<button class="nv-btn nv-btn-principal u-w100" data-a="pronto" data-v="${id}">Pronto, pode ir</button>`;
  return { k, html: `${k.fogo.map((f) => `<section class="aviso u-bg-raised"><span class="fogo-ponto"></span><span class="u-flex1">${esc(f.nome)} ainda no fogo. Desliga antes de sair.</span><button class="nv-btn nv-btn-secundario" data-a="tirar" data-t="${f.tid}">Tirei</button></section>`).join('')}
    <div class="nv-kit-grid area-${k.area} u-m-0">${k.itens.map((i, n) => `<button class="nv-item ${i.ok ? 'is-ok' : ''} ${i.extra ? 'is-extra' : ''}" style="min-height:76px;--i:${n}" aria-pressed="${i.ok}"${i.extra ? ` aria-description="Só hoje. Segura pra tirar." data-segurar="tirarExtra"` : ''} data-a="item" data-k="${id}" data-v="${esc(i.nome)}" data-on="${!i.ok}"><span class="nv-check"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7.5l2.5 2.5L11 4"/></svg></span>${esc(i.nome)}</button>`).join('')}</div>
    ${inline ? `<button class="link u-self-inicio" data-a="kitExtra" data-v="${id}">+ mais uma coisa, só hoje</button>` : `<button class="nv-btn nv-btn-quieto u-w100" data-a="kitExtra" data-v="${id}">+ mais uma coisa, só hoje</button>
    ${botao}`}`, botao };
}
// Kits ligados a uma tarefa (ou tarefa de hora fixa): lista de ids, aceitando o jeito antigo (um kit só).
const kitsLig = (x) => (x.kits || (x.kit ? [x.kit] : [])).map((k) => (typeof k === 'string' ? { id: k } : k)).filter((k) => S.cfg.kits[k.id]);
const NOME_MOD_CURTO = (ms) => ms.map((m) => M.NOME_MODELO[m]).join(' e ');
function vKitsEscolha(x, nome) { // chips de vários kits: marcar quais lembrar nesta tarefa
  const lig = kitsLig(x), on = (id) => lig.find((k) => k.id === id);
  return `<span class="rot">Kits pra lembrar nesta tarefa</span><div class="liga-chips chips-radio" role="group" aria-label="Kits desta tarefa">${Object.entries(S.cfg.kits).filter(([id]) => !id.startsWith('chk-') || on(id)).map(([id, k]) => `<input type="checkbox" class="sr" name="${nome}" id="${nome}-${id}" value="${id}" ${on(id) ? 'checked' : ''}><label for="${nome}-${id}" class="nv-chip is-escolha">${esc(k.nome)}${on(id) && on(id).modelos ? ' · só ' + NOME_MOD_CURTO(on(id).modelos) : ''}</label>`).join('')}</div>
    <p class="t-legenda muted u-mt-n1 u-mr-0 u-mb-0 u-ml-0">O kit não é tarefa: é o que levar. O check aparece dentro desta tarefa, na hora de cumprir. Os kits se montam na tela Kits.</p>`;
}
const lerKits = (x, nome) => { // guarda os kits marcados, mantendo o "só em tais dias" de quem já tinha
  const antes = kitsLig(x), vals = [...document.querySelectorAll(`input[name=${nome}]:checked`)].map((i) => i.value);
  delete x.kit; if (vals.length) x.kits = vals.map((id) => { const a = antes.find((k) => k.id === id); return a && a.modelos ? { id, modelos: a.modelos } : id; }); else delete x.kits;
};
// Cabeça do kit: a mesma no Kits e dentro da tarefa (é o mesmo kit, com os mesmos itens).
// Mochila viva: enche conforme você tica; quando está tudo, o zíper fecha.
function mochila(k) {
  const tot = k.itens.length, ok = k.itens.filter((i) => i.ok).length, pct = tot ? ok / tot : 0, cheia = tot && ok === tot, y = 92 - 58 * pct;
  return `<svg class="mochila ${cheia ? 'is-cheia' : ''}" viewBox="0 0 80 100" width="74" height="92" aria-hidden="true"><defs><clipPath id="mc-${esc(k.id || k.nome).replace(/[^a-z0-9]/gi, '')}"><rect x="12" y="26" width="56" height="68" rx="16"/></clipPath></defs>
    <path class="mochila-alca" d="M28 26v-8a12 12 0 0 1 24 0v8"/>
    <g clip-path="url(#mc-${esc(k.id || k.nome).replace(/[^a-z0-9]/gi, '')})"><rect x="0" y="0" width="80" height="100" class="mochila-fundo"/><rect class="mochila-cheio" x="0" y="${y.toFixed(1)}" width="80" height="100"/></g>
    <rect class="mochila-corpo" x="12" y="26" width="56" height="68" rx="16"/><rect class="mochila-bolso" x="22" y="62" width="36" height="22" rx="8"/>
    <path class="mochila-ziper" d="M20 44 H ${cheia ? 60 : 20 + 40 * pct}"/>${cheia ? '<path class="mochila-ok" d="M30 72l7 7 13-14"/>' : ''}</svg>`;
}
// Tocou: a coisa pula num arco pra dentro da mochila (ou pra barra do kit, no cartão), e a mochila engole.
function pulaNaMochila(el) {
  if (!document.body.animate || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return null;
  const ALVO = '.mochila, .kit-linha-item .nv-trilho', casa = el.closest('.kit-hero, .nv-folha, #cartao, #tela'), m = casa && casa.querySelector(ALVO); if (!m) return null;
  const a = el.getBoundingClientRect(), b = m.getBoundingClientRect(), mala = m.classList.contains('mochila'), nivel = casa.querySelector('.mochila-cheio'), y0 = nivel ? +nivel.getAttribute('y') : null;
  if (b.bottom < 0 || b.top > window.innerHeight) return null; // mochila fora da tela: não atravessa o app voando
  return () => { const v = document.createElement('span'); v.className = 'kit-voa ' + ([...(el.closest('[class*=area-]') || el).classList].find((c) => /^area-/.test(c)) || ''); v.setAttribute('aria-hidden', 'true'); v.textContent = el.dataset.v; document.body.appendChild(v);
    const w = v.offsetWidth, h = v.offsetHeight, x0 = a.left + a.width / 2 - w / 2, yy = a.top + a.height / 2 - h / 2, dx = b.left + b.width / 2 - (x0 + w / 2), dy = b.top + b.height * (mala ? 0.36 : 0.5) - (yy + h / 2); v.style.left = x0 + 'px'; v.style.top = yy + 'px';
    v.animate([{ transform: 'translate(0,0) scale(1)' }, { transform: `translate(${dx * 0.55}px,${Math.min(dy, 0) - 34}px) scale(.9) rotate(-8deg)`, offset: 0.5, easing: 'cubic-bezier(.5,0,.9,.6)' }, { transform: `translate(${dx}px,${dy}px) scale(.2) rotate(6deg)`, opacity: 0.6 }], { duration: 480, easing: 'cubic-bezier(.2,.7,.5,1)' });
    const novo = document.querySelector('.mochila-cheio'); if (novo && y0 !== null) novo.animate([{ transform: `translateY(${y0 - +novo.getAttribute('y')}px)` }, { transform: 'none' }], { duration: 320, delay: 400, fill: 'backwards', easing: 'ease-out' });
    setTimeout(() => { v.remove(); const q = document.querySelector('.mochila'); if (q) q.animate([{ transform: 'none' }, { transform: 'scale(1.09,.93)' }, { transform: 'scale(.97,1.04)' }, { transform: 'none' }], { duration: 300, easing: 'ease-out' }); }, 470); };
}
function kitTopo(k, dir) {
  const na = k.itens.filter((i) => i.ok).length, tot = k.itens.length;
  return `<div class="nv-kit-top u-mb-0"><span class="nv-chip">${esc(k.nome)}</span><span class="nv-tempo-est">${dir}</span></div>
      ${tot ? `<p class="nv-fala u-m-0">${na >= tot ? 'tudo na mochila.' : 'toca no que já tá na mochila.'}</p>` : ''}
      ${tot && tot <= 12 ? Novelo.contas({ total: tot, feitos: na, rotulo: na === tot ? 'Tudo amarrado: ' + tot + ' de ' + tot + ' na mochila' : na + ' de ' + tot + ' na mochila', cls: 'kit-contas' }) : `<span class="nv-trilho kit-trilho" aria-hidden="true"><span style="width:${tot ? Math.round(na / tot * 100) : 0}%"></span></span>`}`;
}
function vKits() {
  if (!S.cfg.kits[S.kit]) S.kit = Object.keys(S.cfg.kits)[0] || '';
  if (!S.kit) return `${topo('Saída', 'Kits')}<p class="t-corpo muted u-m-0">Nenhum kit ainda. Cria o primeiro em Pra ajudar.</p>`;
  const t = agora(), { k, html } = kitCorpo(S.kit);
  const saida = M.passosDoDia(S.eventos, t).find((p) => (p.kits || [p.kit]).includes(S.kit) && p.estado === 'pendente');
  return `${topo('Saída', 'Kits')}
    <div class="nv-escolhas" role="group" aria-label="Qual kit" style="grid-template-columns:repeat(${Math.min(3, Object.keys(S.cfg.kits).length)},minmax(0,1fr))">${Object.keys(S.cfg.kits).map((id) => `<button class="nv-chip is-escolha ${id === S.kit ? 'is-selecionado' : 'is-filtro'}" aria-pressed="${id === S.kit}" data-a="kitChip" data-v="${id}">${esc(S.cfg.kits[id].nome.replace(/^Kit /, ''))}</button>`).join('')}</div>
    <section class="bloco kit-hero area-${k.area}" aria-label="${esc(k.nome)}"><div class="mochila-linha">${mochila(k)}<div class="u-col u-flex1 u-gap-2">${kitTopo(k, saida ? 'Sai às ' + M.fmtHora(saida.ms) : k.pronto ? 'Pronto hoje' : 'Sem saída hoje')}</div></div>
      ${html}</section>
    <button class="link-quieto kit-editar" data-a="kitEd" data-v="${esc(S.kit)}">mudar o que sempre vai ›</button>`;
}
// Um botão só pra vários kits: libera quando todos estão na mochila.
function botaoDosKits(ids, t, rotuloFalta) {
  const ks = ids.map((id) => M.kit(S.eventos, t, id)), w = rotuloFalta === 'Pronto' ? '' : '';
  if (ks.some((k) => k.fogo.length)) return `<button class="nv-btn nv-btn-principal"${w} disabled>Antes, desliga o fogo</button>`;
  if (ks.some((k) => k.falta)) return `<button class="nv-btn nv-btn-principal"${w} disabled>${rotuloFalta}</button>`;
  if (ks.every((k) => k.pronto)) return `<div class="nv-btn nv-btn-secundario kit-ok" role="status"${w}>Tudo certo. Boa!</div>`;
  return `<button class="nv-btn nv-btn-principal"${w} data-a="pronto" data-v="${ids.join(',')}">Pronto, pode ir</button>`;
}
// O lembrete é um bilhete de papel: escreve em cima dele, e a frase embaixo diz quando (100). Mesmo jeito da tarefa.
const LEM_ANTES = [[3, '3 dias antes'], [7, 'uma semana antes'], [30, 'um mês antes']], lemAntesTxt = (n) => (LEM_ANTES.find((x) => x[0] === n) || [0, n + ' dias antes'])[1];
function lemEntra(l) { if (V.lemEd && V.lemEd.id === l.id) return;
  V.lemEd = { id: l.id, texto: tiraEmoji(l.texto) || l.texto, emo: pegaEmoji(l.texto) || (l.semEmoji ? '' : undefined), modo: l.data ? 'data' : 'semana', data: l.data ? hzDiaDe(l) : M.inicioDoDia(agora()) + DIA, hora: l.hora || '', dias: (l.dias || (l.data ? [new Date(l.data).getDay()] : [])).slice(), antes: l.antes || 6, area: l.area || '', vou: l.vou ? l.vouModo || 'idaVolta' : 'nao', desloc: l.desloc === undefined ? 20 : l.desloc, ef: l.efeito ? l.efeito.aid : '', quem: l.efeito ? l.efeito.quem : '', aba: null, mexeu: false }; }
// Bilhete novo (107): V.lemNovo guarda só o que o dedo escolheu; o resto segue o que a pessoa escreve.
function lemDoMais(q) { const N = V.lemNovo = V.lemNovo || {}, d = (k, v) => (N[k] !== undefined ? N[k] : v), ef = d('ef', '');
  return { texto: V.capTexto || '', emo: (V.pd || {}).emo, modo: d('modo', q.lem.modo), data: d('data', q.lem.data), hora: d('hora', q.hora || ''), dias: d('dias', q.lem.dias).slice(), antes: d('antes', 7), area: d('area', V.capArea || (q.area !== 'casa' ? q.area || '' : '')), vou: d('vou', 'nao'), desloc: d('desloc', 20), ef, quem: d('quem', ef ? quemCostuma() : ''), aba: N.aba || null }; }
const lemGuarda = () => V.lemEd || (V.captura ? (V.lemNovo = V.lemNovo || {}) : null), lemVale = () => V.lemEd || (V.captura ? lemDoMais(capLer()) : null);
function lemPoeNo(l, E) { // grava as escolhas no lembrete; o que ele tinha a mais (nota, já virou tarefa) fica
  if (E.emo === '') l.semEmoji = true; else delete l.semEmoji; if (E.area) l.area = E.area; ['dias', 'data', 'hora', 'antes', 'vou', 'vouModo', 'desloc', 'efeito'].forEach((k) => { delete l[k]; });
  if (E.hora) l.hora = E.hora; if (E.ef) l.efeito = { aid: E.ef, perna: 'volta', quem: String(E.quem || '').trim() || quemCostuma() };
  if (E.modo === 'semana') { l.dias = E.dias.slice(); return; } l.data = E.data; l.antes = E.antes; if (E.hora && E.vou !== 'nao') { l.vou = true; if (E.vou === 'periodo') l.vouModo = 'periodo'; l.desloc = E.desloc; }
}
function lemSolta() { const E = V.lemEd; V.lemEd = null; if (!E.mexeu || E.salvou) return; V.toast = { texto: 'Fechei sem mudar o bilhete.', acao: 'Voltar pra ele', ate: Date.now() + 6000 }; V.desfazerFn = () => { V.lemEd = E; V.lemFolha = E.id; render(true); }; }
function lemFrase(E) {
  const b = edParte(E.aba), L = [], ivs = S.cfg.ancoras.filter((a) => a.volta), ef = ivs.find((a) => a.id === E.ef), pt = /^(sábado|domingo)/.test(falaDias(E.dias)) ? 'todo ' : /^todo dia/.test(falaDias(E.dias)) ? '' : /^segunda a sexta/.test(falaDias(E.dias)) ? 'de ' : 'toda ';
  const hora = E.hora ? ', às ' + b('hora', hTxt(E.hora)) : ', ' + b('hora', 'sem hora');
  if (E.modo === 'semana') L.push((E.dias.length ? pt + b('quando', falaDias(E.dias)) : b('quando', 'escolhe um dia')) + hora);
  else { L.push(b('quando', edDiaTxt(E.data)) + hora); L.push('te lembro ' + b('antes', lemAntesTxt(E.antes))); if (E.hora) L.push(b('vou', E.vou === 'nao' ? 'não preciso ir até lá' : 'vou até lá' + (E.vou === 'periodo' ? ' e fico' : ', vou e volto'))); }
  if (ivs.length && (ef || E.modo !== 'semana' || E.dias.length)) L.push(ef ? b('efeito', (E.quem || 'outra pessoa') + ' faz "' + semEmo(ef.volta.nome) + '"') : 'a rotina ' + b('efeito', 'não muda') + (E.modo === 'semana' && E.dias.length > 1 ? ' nesses dias' : ' nesse dia'));
  if (AREAS[E.area]) L.push('é de ' + b('area', AREAS[E.area])); else L.push(b('area', 'sem área'));
  return L.map((x) => `<p>${x}</p>`).join('');
}
// O emoji do bilhete: o que a pessoa escolheu; se não escolheu, o que o texto sugere. Tocar nele abre a mesma lista da tarefa.
const lemEmoDe = (escolhido, texto, nome) => (escolhido !== undefined ? escolhido : pegaEmoji(texto || '') || emojiDoTexto(nome === undefined ? texto || '' : nome)), comEmoji = (emo, texto) => ((emo ? emo + ' ' : '') + tiraEmoji(texto)).trim();
const blEmo = (id, a, emo) => `<button type="button" class="bl-emo ${emo ? '' : 'is-vazio'}" id="${id}" data-a="${a}" aria-haspopup="dialog" aria-label="${emo ? 'Trocar o emoji' : 'Escolher um emoji'}">${emo || '+'}</button>`;
function blEmoPoe(id, emo) { const b = $(id); if (!b) return; if (b.textContent !== (emo || '+')) { b.textContent = emo || '+'; if (emo) rtAnima(b, [{ scale: 0.5 }, { scale: 1.18, offset: 0.6 }, { scale: 1 }], { duration: 320, easing: 'ease-out' }); } b.classList.toggle('is-vazio', !emo); b.setAttribute('aria-label', emo ? 'Trocar o emoji' : 'Escolher um emoji'); }
// Só troca a frase quando ela muda mesmo: sair de um campo tocando nela não pode comer o toque.
function fraseMuda(id, html) { const el = $(id), d = document.createElement('div'); d.innerHTML = html; if (el.innerHTML !== d.innerHTML) el.innerHTML = d.innerHTML; }
const lemPode = (E) => !!tiraEmoji(E.texto).trim() && (E.modo === 'data' || E.dias.length > 0), LEM_DICA = 'só pra lembrar: sem botão e sem cobrança.';
const lemLeu = (E, titulo) => (tiraEmoji(E.texto).trim() ? `<b>${esc(tiraEmoji(titulo))}</b> · ${esc(E.modo === 'semana' ? (E.dias.length ? falaDias(E.dias) : 'escolhe um dia') : edDiaTxt(E.data))}${E.hora ? ', às ' + hTxt(E.hora) : ''}` : 'escreve do teu jeito: “prova sexta às 10h”');
function lemNovoSync(escrevendo) { const q = capLer(), f = document.querySelector('form.lem-novo'); if (!f || q.dest !== 'lembrete') return; const N = V.lemNovo || {}; if (escrevendo && N.aba) { N.aba = null; const a = f.querySelector('.ed-ab'); if (a) a.outerHTML = '<p class="ed-dica"></p>'; } const E = lemDoMais(q), ok = $('capOk'), dica = f.querySelector('.ed-dica');
  fraseMuda('leFrase', lemFrase(E)); $('lemLeu').innerHTML = lemLeu(E, q.titulo); blEmoPoe('capEmo', capEmoDe(q)); if (dica) dica.textContent = tiraEmoji(E.texto).trim() ? 'toca no que tu quer mudar.' : LEM_DICA; ok.disabled = !lemPode(E); ok.textContent = lemPode(E) || !tiraEmoji(E.texto).trim() ? 'Guardar lembrete' : 'Escolhe um dia'; }
function lemSync() { const E = V.lemEd; if (!E) { lemNovoSync(); return; } if (!$('leFrase')) return; fraseMuda('leFrase', lemFrase(E)); blEmoPoe('leEmo', lemEmoDe(E.emo, E.texto)); const ok = $('leOk'), pode = lemPode(E); ok.disabled = !pode; ok.textContent = pode ? 'Pronto' : E.texto.trim() ? 'Escolhe um dia' : 'Escreve o bilhete'; const f = document.querySelector('.lem-folha'); if (f) f.classList.toggle('mexeu', E.mexeu); }
function lemCorpo(E, dica) { // a frase, e embaixo só a parte que a pessoa tocou
  const ch = (k, v, txt, on) => `<button type="button" class="nv-chip is-escolha ${on ? 'is-selecionado' : 'is-filtro'}" aria-pressed="${on}" data-a="lemPoe" data-k="${k}" data-v="${v}">${txt}</button>`, ivs = S.cfg.ancoras.filter((a) => a.volta);
  const abas = { quando: () => `<div class="nv-escolhas" role="group" aria-label="Quando">${ch('modo', 'data', 'num dia', E.modo === 'data')}${ch('modo', 'semana', 'toda semana', E.modo === 'semana')}</div>${E.modo === 'data' ? diaCampo('le-data', dataIso(E.data)) : `<div class="rt-dias" role="group" aria-label="Dias">${ordemSemana().map((d) => `<button type="button" data-a="lemPoe" data-k="dia" data-v="${d}" aria-pressed="${E.dias.includes(d)}" aria-label="${M.NOME_DIA[d]}">${DIA_CURTO[d]}</button>`).join('')}</div>`}`,
    hora: () => horaCampo('le-hora', E.hora, '', { vazio: 'sem hora' }), antes: () => `<div class="nv-escolhas">${LEM_ANTES.map(([n, r]) => ch('antes', n, r, E.antes === n)).join('')}</div>`,
    vou: () => `<div class="nv-escolhas">${ch('vou', 'nao', 'não preciso ir', E.vou === 'nao')}${ch('vou', 'idaVolta', 'vou e volto', E.vou === 'idaVolta')}${ch('vou', 'periodo', 'vou e fico lá', E.vou === 'periodo')}</div>${E.vou === 'nao' ? '' : `<span class="rot">Quanto tempo de caminho?</span><div class="nv-escolhas">${[0, 10, 20, 30, 45].map((n) => ch('desloc', n, n ? n + ' min' : 'sem caminho', E.desloc === n)).join('')}</div>`}`,
    efeito: () => `<div class="nv-escolhas">${ch('ef', '', 'não muda', !E.ef)}${ivs.map((a) => ch('ef', a.id, esc(semEmo(a.volta.nome)), E.ef === a.id)).join('')}</div>${E.ef ? `<label class="rot" for="le-quem">Quem faz nesse dia?</label><input class="campo" id="le-quem" value="${esc(E.quem)}" placeholder="quem busca">` : ''}`,
    area: () => `<div class="pd-areas ed-areas">${Object.entries(AREAS).map(([k, n]) => `<button type="button" class="pd-op area-${k} ${E.area === k ? 'is-on' : ''}" aria-pressed="${E.area === k}" data-a="lemPoe" data-k="area" data-v="${k}"><i class="ar-dot" aria-hidden="true"></i>${esc(n)}</button>`).join('')}</div>` };
  return `<div class="ed-frase" id="leFrase">${lemFrase(E)}</div>${E.aba && abas[E.aba] ? `<div class="ed-ab is-aberta" data-ab="${E.aba}">${abas[E.aba]()}</div>` : `<p class="ed-dica">${dica}</p>`}`;
}
function vLemFolha() {
  const l = (S.cfg.lembretes || []).find((x) => x.id === V.lemFolha); if (!l) { V.lemFolha = null; return ''; } lemEntra(l);
  const E = V.lemEd, id = esc(l.id);
  return `<div class="veu nv-veu" data-a="fecharLem"><form class="folha nv-folha pd-folha lem-folha ${E.mexeu ? 'mexeu' : ''}" data-form="bilhete" data-v="${id}" aria-label="Bilhete">
    <div class="pd-topo"><span class="nv-rotulo">bilhete, só pra lembrar</span><button type="button" class="ic-btn" data-a="fecharLem" aria-label="Fechar">✕</button></div>
    <div class="pd-cena"><svg id="pdFio" aria-hidden="true"></svg><div class="pd-foto pd-bilhete le-papel" id="pdFoto"><i class="vr-prend e" aria-hidden="true"></i><i class="vr-prend d" aria-hidden="true"></i><div class="bl-linha">${blEmo('leEmo', 'leEmoji', lemEmoDe(E.emo, E.texto))}<label class="sr" for="le-texto">O que é pra lembrar</label><textarea class="campo" id="le-texto" rows="1" enterkeyhint="done">${esc(E.texto)}</textarea></div>${l.nota ? `<p class="le-nota">${esc(l.nota)}</p>` : ''}</div></div>
    ${lemCorpo(E, 'toca no que tu quer mudar.')}
    ${l.virouTarefa ? '<p class="ed-dica">já virou tarefa desta vez. continua aqui porque repete toda semana.</p>' : ''}
    <div class="acoes-2 ${l.data ? 'de-2' : 'de-1'} le-acoes"><button type="button" class="nv-btn nv-btn-secundario" data-a="lemVirar" data-v="${id}">Virar tarefa</button>${l.data ? `<button type="button" class="nv-btn nv-btn-secundario" data-a="lemAntesTarefa" data-v="${id}">Tarefa antes</button>` : ''}</div>
    <div class="pd-pe"><button class="nv-btn nv-btn-principal u-w100" type="submit" id="leOk">Pronto</button><div class="ed-links"><button type="button" class="link" data-a="tirarLembrete" data-v="${id}">Rasgar o bilhete</button></div></div></form></div>`;
}
// Rasgou: o papel parte no meio e as duas metades caem.
function lemRasga() {
  const f = $('pdFoto'); if (!f || vrQuieto() || !f.animate) return; const b = f.getBoundingClientRect(), z = [50, 46, 54, 47, 53, 48, 52, 50].map((x, i) => [x, i * 100 / 7]);
  [0, 1].forEach((k) => { const c = f.cloneNode(true); c.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id')); c.removeAttribute('id'); const ta = c.querySelector('textarea'); if (ta) { ta.value = V.lemEd ? V.lemEd.texto : ''; ta.style.height = $('le-texto') ? $('le-texto').offsetHeight + 'px' : ''; } c.setAttribute('aria-hidden', 'true'); c.className += ' pd-voa'; const L = z.map(([x, y]) => `${x}% ${y}%`);
    c.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;rotate:0deg;clip-path:polygon(${k ? `${L.join(',')},120% 120%,120% -20%` : `-20% -20%,${L.join(',')},-20% 120%`})`; document.body.append(c); const s = k ? 1 : -1, a = c.animate([{ transform: 'none' }, { transform: `translate(${s * 26}px,-8px) rotate(${s * 7}deg)`, offset: 0.35, easing: 'cubic-bezier(.5,0,.9,.5)' }, { transform: `translate(${s * 64}px,${window.innerHeight - b.top}px) rotate(${s * 38}deg)`, opacity: 0.9 }], { duration: 760, fill: 'forwards' }); a.onfinish = () => c.remove(); setTimeout(() => c.remove(), 1000); });
}

// Uma ficha só pra criar, editar ou ver qualquer tarefa, venha de onde vier (+, Rotina, Agenda, Na Mira, Painel).
// Duas alturas: a rápida (nome, quando, bloco) e "Mais detalhes" (área, formato, tempo, por quê, primeiro passo, par, kit, timer, meta).
// Por baixo ela grava onde cada coisa já mora: Semana → rotina (ou ida e volta); Data / Na Mira → anotação com data ou sem data.
function fichaFonte() {
  if (V.editar) return { k: 'passo', novo: V.editar === 'novo', id: V.editar === 'novo' ? null : V.editar, pre: V.prePasso || {} };
  if (V.editarAnc) return { k: 'ancora', novo: V.editarAnc === 'nova', id: V.editarAnc === 'nova' ? null : V.editarAnc, pre: V.preAnc || {} };
  if (V.editCap && !V.soVirar) return { k: 'cap', novo: false, id: V.editCap, pre: {} };
  return null;
}
// Os valores da ficha, lidos de onde a tarefa mora hoje.
function fichaValores(src, preMais) {
  const t = agora(), dia = V.dia === null ? M.diaSemana(t) : V.dia, hoje = M.inicioDoDia(t);
  const v = { titulo: '', area: 'pessoal', quando: 'semana', rep: 'modelo', dias: [dia], data: hoje + DIA, hora: '', bloco: null, formato: 'simples', dur: 15, porque: '', passo: '', par: '', essencial: false, firme: false, kitsDe: {}, timerMin: '', metas: [], volta: null, desloc: 0, rel: null, pid: null };
  if (src.k === 'passo' && !src.novo) {
    const p = S.cfg.passos.find((x) => x.id === src.id) || {};
    Object.assign(v, { titulo: p.titulo, area: p.area, hora: p.rel ? hm2(horaDoPasso(p)) : p.hora || '', bloco: p.bloco || null, dur: p.dur || 15, porque: p.porque || '', passo: p.passo || '', par: p.par || '', essencial: !!p.essencial, firme: !!p.firme, kitsDe: p, timerMin: p.timerMin || '', rel: p.rel || null, pid: p.id, ativo: p.ativo });
    if (p.dias) { v.rep = 'dias'; v.dias = p.dias.slice(); } else if (p.data) { v.quando = 'data'; v.data = p.data; }
  } else if (src.k === 'ancora' && !src.novo) {
    const a = S.cfg.ancoras.find((x) => x.id === src.id) || {};
    Object.assign(v, { titulo: a.nome, area: a.area, hora: a.hora, bloco: a.bloco || null, dur: a.dur || 30, porque: a.porque || '', passo: a.passo || '', firme: !!a.firme, kitsDe: a, rep: 'dias', dias: (a.dias || []).slice(), formato: ehPeriodo(a) ? 'periodo' : a.volta ? 'idaVolta' : 'simples', volta: a.volta ? Object.assign({}, a.volta) : null, desloc: a.desloc || 0, pfim: a.fim || '', pinicio: a.inicio || 'toque', par: a.par || '', timerMin: a.timerMin || '', essencial: !!a.essencial });
    if (a.data) { v.quando = 'data'; v.data = a.data; }
  } else if (src.k === 'cap') {
    const c = M.capturas(S.eventos).find((x) => x.cid === src.id) || {}, x = c.x || {};
    Object.assign(v, { titulo: c.titulo, area: c.area, quando: c.prazo === null ? 'mira' : 'data', data: c.prazo === null ? hoje + DIA : c.prazo, hora: c.hora || '', bloco: c.bloco || null, dur: x.dur || 15, porque: x.porque || '', passo: x.passo || '', par: x.par || '', essencial: !!x.essencial, firme: !!x.firme, kitsDe: x, timerMin: x.timerMin || '', pid: 'cap-' + c.cid });
  } else {
    const pre = Object.assign({}, src.pre, preMais || {});
    if (src.k === 'ancora') { v.formato = pre.volta ? 'idaVolta' : 'simples'; v.rep = 'dias'; v.dur = 30; v.hora = pre.hora || '08:00'; }
    if (pre.nome || pre.titulo) v.titulo = pre.nome || pre.titulo; if (pre.area) v.area = pre.area; if (pre.bloco) v.bloco = pre.bloco; if (pre.hora) v.hora = pre.hora;
    if (pre.quando) v.quando = pre.quando; if (pre.data) v.data = pre.data; if (pre.dias) { v.rep = 'dias'; v.dias = pre.dias.slice(); }
  }
  if (!AREAS[v.area]) v.area = NOME_AREA[v.area] ? Object.keys(AREAS).find((k) => AREAS[k] === NOME_AREA[v.area]) || 'pessoal' : 'pessoal';
  if (!v.bloco) v.bloco = (M.blocoDaHora(hoje + (v.hora ? M.hm(v.hora) : M.hm('12:00')) * MIN) || {}).id;
  if (v.pid) v.metas = M.metasDoPasso(v.pid).map((m) => m.id);
  if (v.formato === 'idaVolta' && !v.volta) v.volta = { nome: v.titulo ? nomeVolta(v.titulo) : '', hora: '12:00', dias: v.dias.slice(), dur: 20, outro: '' };
  return v;
}
const hm2 = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
// Controles da ficha com a cara do app: hora em "14h" com − e +, dia pela faixa da semana, números em chips.
// O campo de verdade continua lá (escondido), então salvar e os testes leem igual; tocar no valor abre o teclado do celular.
const fmtMin = (n) => n === '' ? 'nenhum' : +n < 60 ? n + ' min' : hTxt(hm2(+n));
function horaCampo(id, valor, rot, o) {
  o = o || {};
  return `<div class="hc" data-hc="${id}">${rot ? `<label class="rot" for="${id}">${rot}</label>` : ''}<div class="hc-linha">
    <button type="button" class="hc-btn" data-a="horaPasso" data-v="-15" data-alvo="${id}" aria-label="15 minutos antes">−</button>
    <button type="button" class="hc-val" data-a="horaDigitar" data-alvo="${id}" aria-label="Digitar a hora">${valor ? hTxt(valor) : o.vazio || '—'}</button>
    <button type="button" class="hc-btn" data-a="horaPasso" data-v="15" data-alvo="${id}" aria-label="15 minutos depois">+</button>
    ${o.vazio ? `<button type="button" class="link hc-tira" data-a="horaLimpar" data-alvo="${id}" ${valor ? '' : 'hidden'}>tirar hora</button>` : ''}</div>
    <input class="campo hc-input sr" type="time" id="${id}" value="${valor || ''}" data-vazio="${o.vazio || ''}"></div>`;
}
function diaCampo(id, iso) {
  const t0 = M.inicioDoDia(agora()), ds = Array.from({ length: 7 }, (_, k) => t0 + k * DIA), dentro = ds.some((d) => dataIso(d) === iso);
  return `<div class="dc" data-dc="${id}"><div class="dc-linha" role="group" aria-label="Dia">${ds.map((d, k) => { const dt = new Date(d), on = dataIso(d) === iso;
    return `<button type="button" class="dc-dia ${on ? 'is-on' : ''}" aria-pressed="${on}" data-a="diaEscolhe" data-v="${dataIso(d)}" data-alvo="${id}"><small>${k === 0 ? 'hoje' : DIAS_CURTOS[dt.getDay()].toLowerCase()}</small><b>${dt.getDate()}</b></button>`; }).join('')}
    <button type="button" class="dc-dia dc-outro ${!dentro && iso ? 'is-on' : ''}" data-a="diaOutro" data-alvo="${id}"><small>outro</small><b>${!dentro && iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : '…'}</b></button></div>
    <input class="campo dc-input sr" type="date" id="${id}" value="${iso || ''}"></div>`; // o campo do celular só aparece no "outro"
}
function numChips(id, valor, ops, fmt, o) {
  o = o || {};
  const v = valor === '' || valor == null ? '' : +valor, dentro = ops.includes(v);
  return `<div class="nc" data-nc="${id}"><div class="nc-linha" role="group"${o.rot ? ` aria-label="${o.rot}"` : ''}>${ops.map((n) => `<button type="button" class="nv-chip nc-op ${v === n ? 'is-on' : ''}" aria-pressed="${v === n}" data-a="numEscolhe" data-v="${n}" data-alvo="${id}">${fmt(n)}</button>`).join('')}<button type="button" class="nv-chip nc-op nc-outro ${!dentro && v !== '' ? 'is-on' : ''}" data-a="numOutro" data-alvo="${id}">outro</button></div>
    <input class="campo nc-input ${dentro || v === '' ? 'sr' : ''}" type="number" id="${id}" min="${o.min == null ? 0 : o.min}" max="${o.max || 600}" value="${valor == null ? '' : valor}"${o.rot ? ` aria-label="${o.rot}"` : ''}></div>`;
}
function hcSync(inp) { const b = inp.closest('.hc'); if (!b) return; const v = b.querySelector('.hc-val'); if (v) v.textContent = inp.value ? hTxt(inp.value) : inp.dataset.vazio || '—'; const t = b.querySelector('.hc-tira'); if (t) t.hidden = !inp.value; }
function dcSync(inp) { const b = inp.closest('.dc'); if (!b) return; let achou = false;
  b.querySelectorAll('.dc-dia[data-v]').forEach((x) => { const on = x.dataset.v === inp.value; achou = achou || on; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); });
  const o = b.querySelector('.dc-outro'); if (o) { o.classList.toggle('is-on', !achou && !!inp.value); o.querySelector('b').textContent = !achou && inp.value ? inp.value.slice(8, 10) + '/' + inp.value.slice(5, 7) : '…'; }
  const l = b.querySelector('.dc-linha'), on = l && l.querySelector('.dc-dia.is-on'); if (on && (on.offsetLeft - l.offsetLeft < l.scrollLeft || on.offsetLeft - l.offsetLeft + on.offsetWidth > l.scrollLeft + l.clientWidth)) l.scrollLeft = on.offsetLeft - l.offsetLeft - (l.clientWidth - on.offsetWidth) / 2; } // o dia escolhido nunca nasce cortado na beirada
function ncSync(inp) { const b = inp.closest('.nc'); if (!b) return; const v = inp.value === '' ? '' : String(+inp.value); let achou = false;
  b.querySelectorAll('.nc-op[data-v]').forEach((x) => { const on = x.dataset.v === v; achou = achou || on; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on); });
  const o = b.querySelector('.nc-outro'); if (o) o.classList.toggle('is-on', !achou && v !== ''); }
const avisaMudou = (i) => { i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); };
// Na ficha: a volta e o fim do período nunca ficam antes do começo; o bloco segue a hora até tu mexer nele.
function fichaAjustaFins(mudou) {
  const h = $('ed-hora'); if (!h || !h.value) return; const hm = M.hm(h.value);
  [['nv-vhora', 60], ['ed-pfim', 60]].forEach(([id, mais]) => { const f = $(id); if (f && (!f.value || M.hm(f.value) <= hm)) { f.value = hm2(Math.min(23 * 60 + 45, hm + mais)); hcSync(f); } });
  if (mudou === 'ed-hora') { const bs = $('ed-bloco'); if (bs && !bs.dataset.mexido) { const b = M.blocoDaHora(M.inicioDoDia(agora()) + hm * MIN); if (b && [...bs.options].some((o) => o.value === b.id)) bs.value = b.id; } }
}
// A prévia no fio: onde a tarefa nova vai ficar pendurada (etapas 2 e 3) e como fica o cartão com o que ajuda (etapa 5).
function previaFicha() {
  const fi = document.querySelector('.ficha'); if (!fi) return;
  const val = (id) => { const e = $(id); return e ? e.value : ''; }, marc = (n) => { const e = fi.querySelector(`input[name="${n}"]:checked`); return e ? e.value : ''; };
  const q = marc('f-quando') || fi.dataset.quando, fmt = marc('f-formato') || fi.dataset.formato || 'simples';
  const capT = document.querySelector('.cap-titulo'), tit = tiraEmoji(val('ed-titulo') || (capT ? capT.textContent : '') || '').trim() || 'nova tarefa';
  const nome = tit[0].toLowerCase() + tit.slice(1), box = fi.querySelector('.ficha-previa'), cinto = fi.querySelector('.ficha-cinto');
  if (box) {
    if (q === 'mira') box.innerHTML = '<p class="t-legenda muted u-m-0">sem hora: fica <b>no cesto</b> e aparece pendurada no fio quando couber numa folga.</p>';
    else {
      const hi = M.hm(val('ed-hora') || '09:00'), fimS = fmt === 'idaVolta' ? val('nv-vhora') : fmt === 'periodo' ? val('ed-pfim') : '', hf = fimS ? Math.max(hi + 15, M.hm(fimS)) : null;
      let a = Math.max(0, hi - 90), b = Math.min(24 * 60, (hf || hi) + 90); if (b - a < 240) { const meio = (a + b) / 2; a = Math.max(0, meio - 120); b = Math.min(24 * 60, a + 240); }
      const X = (m) => (14 + (m - a) / (b - a) * 302).toFixed(1), xi = X(hi), xf = hf ? X(hf) : null, hh = (m) => hTxt(hm2(m));
      let dia = '';
      if (q === 'hoje') dia = 'hoje'; else if (q === 'amanha') dia = 'amanhã';
      else if (q === 'data') { const d = val('ed-data'); if (d) { const dt = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)); dia = DIAS_CURTOS[dt.getDay()].toLowerCase() + ', ' + dt.getDate(); } }
      else if (q === 'semana') { const r = marc('ed-rep'), ds = [...fi.querySelectorAll('input[name="ed-dia"]:checked')].map((x) => DIAS_CURTOS[+x.value].toLowerCase()); dia = r === 'dias' && ds.length ? 'toda ' + ds.join(', ') : 'nos dias de ' + M.NOME_MODELO[S.cfg.modeloDoDia[V.dia === null ? M.diaSemana(agora()) : V.dia]].toLowerCase(); }
      const bs = $('ed-bloco'), bloco = bs && bs.selectedOptions[0] ? bs.selectedOptions[0].textContent : '';
      const la = (d, c) => `<path class="nv-la ${c}" d="${d}"></path><path class="nv-la-torcido ${c}" d="${d}"></path>`;
      let fio = '', txt = '';
      if (fmt === 'idaVolta' && xf) { const m = ((+xi + +xf) / 2).toFixed(1), outro = val('nv-voutro');
        fio = la(`M6 18 L${xi} 18 Q${m} 40 ${xf} 18 L324 18`, 'la-vem') + `<path class="fp-arco" d="M${xi} 12 Q${m} 0 ${xf} 12"></path><circle class="fp-no" cx="${xi}" cy="18" r="6"></circle><circle class="fp-no ${outro ? 'is-vazado' : ''}" cx="${xf}" cy="18" r="6"></circle>`;
        txt = `<text class="fp-txt is-fraco" x="${m}" y="46">livre no meio</text><text class="fp-txt" x="${xi}" y="62">ida ${hh(hi)}</text><text class="fp-txt" x="${xf}" y="62">volta ${hh(hf)}</text>`; }
      else if (fmt === 'periodo' && xf) {
        fio = la('M6 18 H324', 'la-vem') + la(`M${xi} 18 H${xf}`, 'la-dentro') + `<circle class="fp-no is-roxo" cx="${xi}" cy="18" r="6"></circle><circle class="fp-no is-roxo" cx="${xf}" cy="18" r="6"></circle>`;
        txt = `<text class="fp-txt is-roxo" x="${((+xi + +xf) / 2).toFixed(1)}" y="46">${esc(nome)} · ${hh(hi)}–${hh(hf)}</text>`; }
      else { fio = la('M6 18 H324', 'la-vem') + `<circle class="fp-no" cx="${xi}" cy="18" r="6"></circle><path class="fp-pend" d="M${xi} 24 C${xi - 4} 31 ${+xi + 4} 35 ${xi} 42"></path>`;
        txt = `<text class="fp-txt" x="${Math.min(240, Math.max(80, +xi))}" y="58">${esc(nome)} · ${hh(hi)}</text>`; }
      txt += `<text class="fp-txt is-fraco is-ini" x="6" y="36">${hh(Math.ceil(a / 60) * 60)}</text><text class="fp-txt is-fraco is-fim" x="324" y="36">${hh(Math.floor(b / 60) * 60)}</text>`;
      box.innerHTML = `<div class="entre"><span class="nv-rotulo">${esc(dia || 'no dia')}${bloco ? ' · ' + esc(bloco) : ''}</span><span class="t-legenda muted">como fica no fio</span></div><svg viewBox="0 0 330 66" class="fp-svg" role="img" aria-label="${esc(nome)} no fio: ${hh(hi)}${hf ? ' até ' + hh(hf) : ''}">${fio}${txt}</svg>`;
    }
  }
  if (cinto) {
    const dur = +val('ed-dur') || 15, tm = val('ed-timer'), par = val('ed-par');
    const kits = [...fi.querySelectorAll('input[name="ed-kit"]:checked')].map((k) => { const l = fi.querySelector(`label[for="${k.id}"]`); return l ? l.textContent.trim().toLowerCase() : ''; }).filter(Boolean);
    const itens = ['contar o tempo'].concat(tm ? ['timer · ' + fmtMin(tm)] : [], kits, par ? ['▶ ' + par] : [], ['me avisa em…']);
    cinto.innerHTML = `<span class="nv-rotulo">assim fica no cartão</span><b class="fc-tit">${esc(tit)}</b>${fmt === 'periodo' ? '' : `<span class="t-legenda muted">leva uns ${fmtMin(dur)}</span>`}<span class="fc-feito">${fmt === 'periodo' ? 'Cheguei' : 'Feito'}</span><span class="nv-rotulo">pra ajudar</span><div class="fc-chips">${itens.map((x) => `<span class="cinto-item">${esc(x)}</span>`).join('')}</div>`;
  }
}
// ---------- Editar (100): a mesma foto do +, já preenchida ----------
// Uma frase diz como a tarefa é. Toca na parte que quer mudar e só ela abre. O verso guarda porquê, timer e o que levar.
// Por baixo os campos são os de sempre (quem grava é o salvarFicha); as escolhas moram em V.pd, igual no +.
const ED_RASC = ['pd', 'capTexto', 'capCtx', 'capTipo', 'capData', 'capArea', 'capBloco', 'capSem', 'capDest', 'capAreaAberta'];
const edLer = () => ({ titulo: tiraEmoji(V.capTexto || ''), area: (V.pd || {}).area || 'pessoal', pre: {}, lido: null, hora: '', ateLido: false });
function edEntra(src) {
  const chave = src.k + '|' + (src.novo ? 'novo' : src.id); if (V.ed && V.ed.chave === chave) return;
  const v = fichaValores(src), hoje = M.inicioDoDia(agora()), pre = V.fichaPre, abre = V.fichaPasso; V.fichaPre = null; V.fichaPasso = null; if (pre) Object.assign(v, pre);
  const p = src.k === 'passo' && !src.novo ? S.cfg.passos.find((x) => x.id === src.id) : null, mod = !!(p && !p.dias && !p.data), dd = v.quando === 'data' ? hzDiaDe({ data: v.data }) : null, dias = v.quando !== 'semana' || (pre && pre.quando === 'semana') ? [M.diaSemana((dd === null ? hoje : dd) + 12 * M.HORA)] : mod ? diasQueExiste(p) || v.dias : v.dias;
  if (!V.ed) V.edGuarda = Object.fromEntries(ED_RASC.map((k) => [k, V[k]])); ED_RASC.forEach((k) => { V[k] = null; }); // o rascunho do + espera do lado de fora
  const vt = v.volta, campos = { 'ed-dur': String(v.dur), 'ed-porque': v.porque || '', 'ed-passo': v.passo || '', 'ed-par': v.par || '', 'ed-timer': String(v.timerMin || ''), 'ed-ess': !!v.essencial, 'ed-firme': !!v.firme, 'ed-ativo': v.ativo !== false, 'nv-desloc': String(v.desloc || 0), 'nv-pdesloc': String(v.desloc || 0) };
  if (vt) { campos['nv-vnome'] = vt.nome || ''; campos['nv-voutro'] = vt.outro || ''; [0, 1, 2, 3, 4, 5, 6].forEach((d) => { campos['nv-vdia:' + d] = (vt.dias || dias).includes(d) || !dias.includes(d); }); }
  V.ed = { chave, src, v, id: src.novo ? null : src.k === 'cap' ? 'cap-' + src.id : src.id, dias0: dias.slice().sort().join(), mod, aba: abre ? 'quando' : null, mexeu: !!pre || src.novo };
  V.capTexto = tiraEmoji(v.titulo || '') || v.titulo || ''; if (!v.hora) V.capBloco = v.bloco;
  V.pd = { emo: pegaEmoji(v.titulo) || '', quando: v.quando === 'data' ? (dd === hoje ? 'hoje' : dd === hoje + DIA ? 'amanha' : 'data') : v.quando, data: dd === null ? undefined : dd, dias, formato: v.quando === 'mira' ? 'simples' : v.formato, hora: v.hora || (v.quando === 'semana' ? inicioDoBloco(v.bloco) || '' : ''), fim: v.formato === 'periodo' ? v.pfim || undefined : vt ? vt.hora : undefined, pinicio: v.pinicio || 'toque', area: v.area, campos };
}
function edSolta() { // fechou: devolve o rascunho do +. Saiu sem gravar uma mudança? Dá pra voltar de onde parou
  const E = V.ed, meu = Object.fromEntries(ED_RASC.map((k) => [k, V[k]])), g = V.edGuarda || {}; V.ed = null; V.edGuarda = null; ED_RASC.forEach((k) => { V[k] = g[k]; });
  if (!E.mexeu || E.salvou || E.src.novo) return;
  V.toast = { texto: 'Fechei sem mudar ' + (semEmo(E.v.titulo) || 'nada') + '.', acao: 'Voltar pra ela', ate: Date.now() + 6000 };
  V.desfazerFn = () => { V.edGuarda = Object.fromEntries(ED_RASC.map((k) => [k, V[k]])); V.ed = E; ED_RASC.forEach((k) => { V[k] = meu[k]; }); if (E.src.k === 'passo') V.editar = E.src.id; else if (E.src.k === 'ancora') V.editarAnc = E.src.id; else { V.editCap = E.src.id; V.soVirar = false; } render(true); };
}
const ED_JEITO = { simples: 'uma foto só', idaVolta: 'vai e volta', periodo: 'dura um tempo' };
const edMexe = () => { if (!V.ed || V.ed.mexeu) return; V.ed.mexeu = true; const f = document.querySelector('.ed-folha'); if (f) f.classList.add('mexeu'); };
const edParte = (aba) => (k, txt, rot) => `<button type="button" class="ed-p ${aba === k ? 'on' : ''}" data-a="edAbre" data-v="${k}" aria-expanded="${aba === k}"${rot ? ` aria-label="${rot}"` : ''}>${esc(txt)}</button>`;
const edDiaTxt = (ms) => { const dia = hzDiaDe({ data: ms }), n = Math.round((dia - M.inicioDoDia(agora())) / DIA), d = new Date(dia + 12 * M.HORA); return n === 0 ? 'hoje' : n === 1 ? 'amanhã' : diaMin(d.getDay()) + ', ' + d.getDate() + ' de ' + HZ_CURTO[d.getMonth()]; };
function edFrase(P) {
  const b = edParte(V.ed.aba), c = V.pd.campos || {}, h = (x) => hTxt(x), dl = +c[P.formato === 'periodo' ? 'nv-pdesloc' : 'nv-desloc'] || 0, cam = dl ? dl + ' min de caminho' : 'sem caminho', L = [];
  const fd = P.dias.length ? falaDias(P.dias) : '', pref = P.dias.length && !/^todo dia/.test(fd) ? (P.dias.length === 1 && (P.dias[0] === 0 || P.dias[0] === 6) || /^sábado|^domingo/.test(fd) ? 'todo ' : /^segunda a sexta/.test(fd) ? 'de ' : 'toda ') : '';
  const q = P.quando === 'mira' ? b('quando', 'no cesto') + ', sem dia' : P.quando === 'semana' ? (fd ? pref + b('quando', fd) : b('quando', 'escolhe um dia')) : b('quando', edDiaTxt(P.diaMs));
  if (P.quando === 'mira') L.push(q); else if (P.formato === 'periodo') L.push(q, 'das ' + b('hora', h(P.hora)) + ' às ' + b('hora', h(P.h2)), 'começa ' + b('caminho', V.pd.pinicio === 'sozinho' ? 'sozinho na hora' : 'quando eu toco') + ', ' + b('caminho', cam));
  else if (P.formato === 'idaVolta') L.push(q + ', às ' + b('hora', h(P.hora)), 'volta às ' + b('hora', h(P.h2)) + ': ' + b('volta', semEmo(c['nv-vnome'] !== undefined ? c['nv-vnome'] : ($('nv-vnome') || {}).value || '').replace(/^Volta: .*/, '') || 'dar um nome'), 'leva ' + b('dur', fmtMin(c['ed-dur'] || 15)) + ', ' + b('caminho', cam));
  else L.push(q + (P.hora ? ', às ' + b('hora', h(P.hora)) : ', ' + b('hora', 'sem hora')));
  if (P.formato === 'simples' || P.quando === 'mira') L.push('leva uns ' + b('dur', fmtMin(c['ed-dur'] || 15)));
  L.push('é de ' + b('area', NOME_AREA[P.area] || '') + (P.quando === 'mira' ? '' : ', ' + b('jeito', ED_JEITO[P.formato])));
  return L.map((x) => `<p>${x}</p>`).join('');
}
function edSync(P) {
  const E = V.ed, f = document.querySelector('form.ed-folha'), fi = f && f.querySelector('.pd-ficha'); if (!fi) return; if (P.quando === 'mira' && ['hora', 'jeito', 'volta', 'caminho'].includes(E.aba)) E.aba = 'quando'; if ((E.aba === 'volta' && P.formato !== 'idaVolta') || (E.aba === 'caminho' && P.formato === 'simples')) E.aba = 'jeito';
  fi.dataset.aba = E.aba || ''; fraseMuda('edFrase', edFrase(P)); f.querySelectorAll('input[name="f-pinicio"]').forEach((i) => { i.checked = i.value === (V.pd.pinicio || 'toque'); });
  const mod = E.mod && P.quando === 'semana' && P.formato === 'simples' && P.dias.slice().sort().join() === E.dias0; $('ed-rep-modelo').checked = mod; $('ed-rep-dias').checked = !mod;
  const c = V.pd.campos || {}, marc = (n) => [...f.querySelectorAll(`input[name="${n}"]:checked`)].map((i) => { const l = f.querySelector(`label[for="${i.id}"]`); return l ? l.textContent.trim().toLowerCase() : ''; }).filter(Boolean), so = P.formato === 'simples' || P.quando === 'mira';
  const tem = [c['ed-porque'] ? 'porquê' : '', c['ed-passo'] ? 'primeiro passo' : '', so && +c['ed-timer'] ? 'timer de ' + c['ed-timer'] + ' min' : '', so && c['ed-par'] ? 'junto com algo bom' : ''].concat(marc('ed-kit'), marc('ed-meta')).filter(Boolean);
  $('edVerso').textContent = tem.length ? 'no verso: ' + (tem.length > 3 ? tem.slice(0, 3).join(', ') + ' e mais' : juntaE(tem)) : 'no verso: porquê, timer e o que levar';
  $('edVale').textContent = E.src.novo ? 'nova' : P.quando === 'semana' ? 'na rotina, vale sempre' : P.quando === 'mira' ? 'no cesto' : 'só dessa vez';
  const rel = E.v.rel && P.hora === E.v.hora && P.quando === 'semana' ? rotPai({ rel: E.v.rel }) : null, dica = $('edDica'); dica.textContent = rel ? 'anda junto com ' + Novelo.falaBaixa(tiraEmoji(rel.nome)) + '. mudar a hora solta dela.' : E.aba === 'hora' ? 'arrasta a foto no fio, ou toca nela pra digitar.' : E.aba ? '' : 'toca no que tu quer mudar.'; dica.hidden = !dica.textContent;
  $('pdSemHora').hidden = !(P.hora && P.formato === 'simples' && P.quando !== 'semana'); const ok = $('capOk'), pode = P.temNome && (P.quando !== 'semana' || P.dias.length > 0); ok.disabled = !pode; ok.textContent = E.src.novo ? 'Pendurar' : !P.temNome ? 'Dá um nome' : pode ? 'Pronto' : 'Escolhe um dia';
}
function edLiga() { const s = $('pdFio'), W = s ? s.clientWidth : 0; if (W) s.innerHTML = Novelo.la('vem', `M-6 14C${W * 0.18} 28,${W * 0.3} 32,${W / 2} 33S${W * 0.82} 28,${W + 6} 14`); pdSync(); }
function vFicha() {
  const src = fichaFonte(); if (!src) return ''; edEntra(src);
  const E = V.ed, v = E.v, P = pdP(), bls = S.cfg.blocos || [], ms = (S.cfg.missoes || []).filter((m) => !m.pausada), passo = src.k === 'passo' && !src.novo, c = V.pd.campos;
  const fechar = src.k === 'passo' ? 'fecharEditor' : src.k === 'ancora' ? 'fecharAnc' : 'fecharCap', links = src.novo ? [] : src.k === 'cap' ? [`<button class="link" type="button" data-a="editarCap" data-c="${esc(src.id)}" data-virar="1">Quebrar ou virar</button>`, `<button class="link" type="button" data-a="apagarTarefa" data-p="cap-${esc(src.id)}">Apagar</button>`]
    : [v.quando === 'semana' ? `<button class="link" type="button" data-a="recolhe" data-v="${esc(src.id)}">${rcDe(src.id) ? 'Mudar a volta' : 'Recolher'}</button>` : '', src.k === 'passo' ? `<button class="link" type="button" data-a="apagarTarefa" data-p="${esc(src.id)}">Apagar</button>` : `<button class="link" type="button" data-a="removerAnc" data-v="${esc(src.id)}">Apagar</button>`].concat((S.cfg.ancoras.find((q) => q.id === src.id) || {}).volta ? [`<button class="link" type="button" data-a="soltarVinculo" data-v="${esc(src.id)}">Separar</button>`] : []);
  const r = (nome, ops, atual, cls) => ops.map(([k, n]) => `<input type="radio" class="sr" name="${nome}" id="${nome}-${k}" value="${k}" ${atual === k ? 'checked' : ''}><label for="${nome}-${k}" class="${cls}">${n}</label>`).join('');
  const dias = (nome, ds) => `<div class="rt-dias" role="group" aria-label="Dias">${ordemSemana().map((d) => `<label><input type="checkbox" class="sr" name="${nome}" value="${d}" ${ds.includes(d) ? 'checked' : ''}><span aria-hidden="true">${DIA_CURTO[d]}</span><span class="sr">${NOME_D[d]}</span></label>`).join('')}</div>`, blocos = (id, a) => `<select class="sr" id="${id}" tabindex="-1" aria-hidden="true">${bls.map((b) => `<option value="${b.id}" ${b.id === a ? 'selected' : ''}>${esc(b.nome)}</option>`).join('')}</select>`;
  const desloc = (id, rot) => `<span class="rot">${rot}</span>${numChips(id, v.desloc || 0, [0, 10, 20, 30, 45], (n) => (+n ? n + ' min' : 'sem caminho'), { max: 120, rot: rot + ', em minutos' })}`;
  return `<div class="veu nv-veu" data-a="${fechar}"><form class="folha nv-folha pd-folha ed-folha ${E.mexeu ? 'mexeu' : ''}" data-form="ficha" aria-label="${src.novo ? 'Nova tarefa' : 'Mudar ' + esc(semEmo(v.titulo))}">
    <div class="pd-topo"><span class="nv-rotulo" id="edVale"></span><button type="button" class="ic-btn" data-a="${fechar}" aria-label="Fechar">✕</button></div>
    <div class="pd-cena"><svg id="pdFio" aria-hidden="true"></svg><div class="pd-foto" id="pdFoto"><i class="vr-prend e" aria-hidden="true"></i><i class="vr-prend d" aria-hidden="true"></i>
      <div class="pd-frente"><div class="pd-im area-${esc(P.area)}" id="pdIm"><button type="button" class="pd-emo" data-a="pdEmoji" aria-label="Trocar o emoji"><span class="vr-emo" id="pdEmo"></span></button><button type="button" class="pd-area" id="pdArea" data-a="edAbre" data-v="area"></button><button type="button" class="pd-gira" data-a="pdVira" aria-label="Ver o verso: porquê, timer e o que levar">${PD_VIRA}</button></div>
        <div class="pd-nome"><label class="sr" for="ed-titulo">Nome</label><input class="campo" id="ed-titulo" autocomplete="off" enterkeyhint="done" value="${esc(V.capTexto || '')}" placeholder="o que é?"><span class="ed-lapis" aria-hidden="true">✎</span></div></div>
      <div class="pd-verso"><button type="button" class="pd-gira" data-a="pdVira" aria-label="Voltar pra frente">${PD_VIRA}</button>
        <label class="rot" for="ed-porque">Por que isso importa</label><input class="campo" id="ed-porque" placeholder="o motivo real, numa frase"><label class="rot" for="ed-passo">Pra começar, só</label><input class="campo" id="ed-passo" placeholder="ex.: abre a torneira">
        <div class="ed-so"><span class="rot">Timer pra lembrar</span>${numChips('ed-timer', v.timerMin || '', ['', 5, 10, 20, 30], fmtMin, { min: 1, max: 600, rot: 'Timer, em minutos' })}<label class="rot" for="ed-par">Junto com algo bom</label><input class="campo" id="ed-par" placeholder="ex.: 1 episódio da série"></div>
        ${vKitsEscolha(v.kitsDe || {}, 'ed-kit')}${ms.length ? `<span class="rot">Amarra em alguma meta?</span><div class="liga-chips chips-radio" role="group" aria-label="Metas">${ms.map((m) => `<input type="checkbox" class="sr" name="ed-meta" id="ed-meta-${m.id}" value="${m.id}" ${(c['ed-meta-' + m.id] !== undefined ? c['ed-meta-' + m.id] : v.metas.includes(m.id)) ? 'checked' : ''}><label for="ed-meta-${m.id}" class="nv-chip is-escolha">${esc(m.nome)}</label>`).join('')}</div>` : ''}
        <div class="ed-so"><input type="checkbox" id="ed-ess" class="sr" ${v.essencial ? 'checked' : ''}><label for="ed-ess" class="opcao-toggle ficha-tg"><span>Vale em dia cansado<small>aparece mesmo com o fio curto</small></span><span class="nv-toggle" aria-hidden="true"></span></label>
        <input type="checkbox" id="ed-firme" class="sr" ${v.firme ? 'checked' : ''}><label for="ed-firme" class="opcao-toggle ficha-tg"><span>Não pode esperar<small>20 min antes o fio esquenta, sem som</small></span><span class="nv-toggle" aria-hidden="true"></span></label>
        ${passo ? `<input type="checkbox" id="ed-ativo" class="sr" ${v.ativo !== false ? 'checked' : ''}><label for="ed-ativo" class="opcao-toggle ficha-tg"><span>Ligada na rotina<small>desligar guarda sem apagar</small></span><span class="nv-toggle" aria-hidden="true"></span></label>` : ''}</div></div></div></div>
    <div class="ed-corpo"><div class="ed-frase" id="edFrase"></div><p class="ed-dica" id="edDica"></p>
    <div class="ficha pd-ficha" data-quando="${P.quando}" data-formato="${P.formato}" data-rep="dias" data-aba="${E.aba || ''}">
      <div class="ed-ab" data-ab="quando"><div class="pd-ops" role="radiogroup" aria-label="Onde pendura">${r('f-quando', [['hoje', 'hoje'], ['amanha', 'amanhã'], ['data', 'num dia'], ['semana', 'toda semana'], ['mira', 'no cesto']], P.quando, 'pd-op')}</div>
        <div class="so-data">${diaCampo('ed-data', dataIso(P.data))}</div><div class="so-semana so-dias">${dias('ed-dia', P.dias)}</div><p class="so-mira nv-fala muted u-m-0">sem dia e sem cobrança, até tu puxar.</p></div>
      <div class="ed-ab" data-ab="hora"><div class="pd-regua" id="pdRegua"></div><p class="pd-dica"><button type="button" class="link" id="pdSemHora" data-a="pdSemHora">deixar sem hora certa</button></p></div>
      <div class="ed-ab" data-ab="dur">${numChips('ed-dur', v.dur, [5, 15, 30, 45, 60, 90], fmtMin, { min: 1, max: 240, rot: 'Leva quanto tempo, em minutos' })}</div>
      <div class="ed-ab" data-ab="area"><div class="pd-areas ed-areas" role="radiogroup" aria-label="Área">${Object.entries(AREAS).map(([k, n]) => `<input type="radio" class="sr" name="ed-area" id="ed-area-${k}" value="${k}" ${P.area === k ? 'checked' : ''}><label for="ed-area-${k}" class="pd-op area-${k}"><i class="ar-dot" aria-hidden="true"></i>${esc(n)}</label>`).join('')}</div></div>
      <div class="ed-ab" data-ab="jeito"><div class="pd-jeitos" role="radiogroup" aria-label="De que jeito">${r('f-formato', PD_JEITOS.map(([k, n, d]) => [k, `<svg viewBox="0 0 62 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>${n}`]), P.formato, 'pd-jeito')}</div></div>
      <div class="ed-ab" data-ab="volta"><label class="rot" for="nv-vnome">Como chama a volta?</label><input class="campo" id="nv-vnome" placeholder="ex.: buscar na escola"><div class="so-semana"><span class="rot">A volta é tua em que dias?</span>${dias('nv-vdia', P.dias)}<label class="rot" for="nv-voutro">Nos outros dias, quem faz?</label><input class="campo" id="nv-voutro" placeholder="quem busca"></div></div>
      <div class="ed-ab" data-ab="caminho"><div class="so-idavolta">${desloc('nv-desloc', 'Quanto tempo de caminho?')}</div><div class="so-periodo"><span class="rot">Começa</span><div class="pd-ops">${r('f-pinicio', [['toque', 'quando eu toco'], ['sozinho', 'sozinho na hora']], V.pd.pinicio || 'toque', 'pd-op')}</div>${desloc('nv-pdesloc', 'Quanto tempo de caminho até lá?')}</div></div>
      <div class="pd-escondido"><input type="radio" class="sr" name="ed-rep" id="ed-rep-modelo" value="modelo" tabindex="-1" aria-hidden="true"><input type="radio" class="sr" name="ed-rep" id="ed-rep-dias" value="dias" checked tabindex="-1" aria-hidden="true"><label class="sr" for="ed-hora">Hora</label><input class="sr" type="time" id="ed-hora"><label class="sr" for="nv-vhora">Hora da volta</label><input class="sr" type="time" id="nv-vhora"><label class="sr" for="ed-pfim">Termina às</label><input class="sr" type="time" id="ed-pfim">${blocos('ed-bloco', v.bloco)}${blocos('nv-vbloco', (v.volta || {}).bloco)}</div>
    </div><button type="button" class="link-quieto ed-verso" id="edVerso" data-a="pdVira"></button></div>
    <div class="pd-pe"><button class="nv-btn nv-btn-principal u-w100" type="submit" id="capOk">Pronto</button>${links.join('') ? `<div class="ed-links">${links.join('')}</div>` : ''}</div>
  </form></div>`;
}

// Lê os campos e grava. Se mudou o "Quando" (Semana ↔ dia ↔ Na Mira) ou o formato, a tarefa muda de lugar sem perder nada.
// Hora de começo de um bloco (o fim do bloco anterior; o primeiro começa às 06:00).
const iniDia = (padrao) => S.cfg.inicioDia || padrao || '05:00'; // começo do primeiro bloco
const inicioDoBloco = (id) => { const bs = S.cfg.blocos || [], i = bs.findIndex((b) => b.id === id); return i < 0 ? null : i > 0 ? (bs[i - 1].ate === '24:00' ? null : bs[i - 1].ate) : (S.cfg.inicioDia || '05:00'); }; // o 1º bloco começa onde o dia começa (igual ao motor)
const prazoTexto = (prazo, t) => { const h = M.inicioDoDia(t), ini = Math.max(h, prazo - 2 * DIA); return 'Prazo ' + (prazo === h ? 'hoje' : dataBr(prazo)) + (ini <= h ? '. Já tá no teu dia.' : '. Começa a aparecer ' + dataBr(ini) + '.'); };
function salvarFicha(src, tituloDoMais, deQuem, doMais) {
  const t = agora(), g = (id) => { const e = $(id); return e ? e.value.trim() : ''; }, r = (n) => { const e = document.querySelector(`input[name="${n}"]:checked`); return e ? e.value : null; };
  const ds = (n) => [...document.querySelectorAll(`input[name="${n}"]:checked`)].map((x) => +x.value).sort();
  const titulo = tituloDoMais || g('ed-titulo'); if (!titulo) { aviso('Dá um nome pra tarefa.'); return false; }
  const qBruto = r('f-quando') || 'semana', quando = qBruto === 'hoje' || qBruto === 'amanha' ? 'data' : qBruto, formato = quando !== 'mira' ? r('f-formato') || 'simples' : 'simples', area = r('ed-area') || 'pessoal';
  const hora = g('ed-hora'), bloco = g('ed-bloco') || null, dur = Math.max(1, Math.min(240, +g('ed-dur') || 15)), timerMin = +g('ed-timer') || null;
  const dataV = qBruto === 'hoje' ? dataIso(M.inicioDoDia(t)) : qBruto === 'amanha' ? dataIso(M.inicioDoDia(t) + DIA) : g('ed-data'), data = dataV ? new Date(+dataV.slice(0, 4), +dataV.slice(5, 7) - 1, +dataV.slice(8, 10)).getTime() : M.inicioDoDia(t) + DIA;
  const rep = r('ed-rep') || 'modelo', diasEsc = ds('ed-dia'), dia = V.dia === null ? M.diaSemana(t) : V.dia, modelo = S.cfg.modeloDoDia[dia];
  const extras = { dur, porque: g('ed-porque'), passo: g('ed-passo'), par: g('ed-par'), essencial: !!($('ed-ess') && $('ed-ess').checked), firme: !!($('ed-firme') && $('ed-firme').checked), timerMin };
  const destino = quando === 'mira' ? 'cap' : formato === 'idaVolta' || formato === 'periodo' || (src.k === 'ancora' && quando === 'semana') ? 'ancora' : quando === 'data' ? 'cap' : 'passo'; // ida e volta num dia só também é hora fixa
  const antes = JSON.parse(JSON.stringify(S.cfg)), n0 = S.eventos.length; let horaAuto = false, aviso60 = false, ate = false;
  // Trocou de tipo mas continua na rotina: é a mesma tarefa (mesmo id), então a história, as metas e o recolhido vão junto.
  const deCasa = !src.novo && (src.k === 'passo' || src.k === 'ancora') && destino !== 'cap', velho = deCasa ? S.cfg[src.k === 'passo' ? 'passos' : 'ancoras'].find((x) => x.id === src.id) || {} : {}, leva = {}; ['guarda', 'etiquetas', 'emoji'].forEach((k) => { if (velho[k] !== undefined) leva[k] = velho[k]; });
  // 1) tira de onde estava, se mudou de lugar
  if (!src.novo && src.k !== destino) {
    if (src.k === 'passo') S.cfg.passos = S.cfg.passos.filter((x) => x.id !== src.id);
    if (src.k === 'ancora') { const velha = S.cfg.ancoras.find((x) => x.id === src.id); if (velha) soltarPresos(velha); S.cfg.ancoras = S.cfg.ancoras.filter((x) => x.id !== src.id); }
    if (src.k === 'cap') emitir('captura.desfeita', { cid: src.id });
  }
  const mesmo = !src.novo && src.k === destino;
  let pid = null, msg = '';
  if (destino === 'passo') {
    const p = mesmo ? S.cfg.passos.find((x) => x.id === src.id) : Object.assign({ id: deCasa ? src.id : uidMais('p'), modelos: [modelo] }, leva, src.pre && src.pre.etiquetas ? { etiquetas: src.pre.etiquetas.slice() } : {});
    p.titulo = titulo; p.area = area; p.bloco = bloco; p.dur = Math.min(60, dur); if (dur > 60) aviso60 = true; p.porque = extras.porque; p.passo = extras.passo || ''; p.par = extras.par; p.essencial = extras.essencial; if (extras.firme) p.firme = true; else delete p.firme;
    if (timerMin) p.timerMin = timerMin; else delete p.timerMin;
    if ($('ed-ativo')) { if ($('ed-ativo').checked) delete p.ativo; else p.ativo = false; }
    if (!p.rel || (hora && hora !== hm2(horaDoPasso(p)))) { if (!hora && !p.hora) horaAuto = true; p.hora = hora || p.hora || inicioDoBloco(bloco) || '20:00'; delete p.rel; } // sem hora: começo do bloco escolhido
    delete p.dias; delete p.data; if (rep === 'dias') p.dias = diasEsc.length ? diasEsc : [dia];
    lerKits(p, 'ed-kit');
    if (!mesmo) S.cfg.passos.push(p);
    pid = p.id; msg = (mesmo ? 'Salvo na rotina.' : 'Entrou na Rotina.') + (horaAuto ? ' Sem hora: ficou às ' + p.hora.replace(':', 'h') + '.' : '');
  } else if (destino === 'ancora') {
    const a = mesmo ? S.cfg.ancoras.find((x) => x.id === src.id) : Object.assign({ id: deCasa ? src.id : uidMais('a') }, leva); pid = a.id; ['par', 'timerMin', 'essencial', 'firme'].forEach((k) => { if (extras[k]) a[k] = extras[k]; else delete a[k]; }); // Ida e volta e Período também ligam em meta (a ida conta no Saí; o período, quando fecha)
    if (!mesmo || a.nome !== titulo) { const curto = titulo[0].toLowerCase() + titulo.slice(1); a.curto = curto; a.depois = 'de ' + curto; }
    if (!hora && !a.hora) horaAuto = true; a.nome = titulo; a.area = area; a.hora = hora || a.hora || inicioDoBloco(bloco) || '08:00'; a.bloco = bloco; a.dur = Math.max(5, dur); a.porque = extras.porque; a.passo = extras.passo;
    const diasA = rep === 'dias' && diasEsc.length ? diasEsc : [0, 1, 2, 3, 4, 5, 6].filter((d) => S.cfg.modeloDoDia[d] === modelo);
    if (quando === 'data') { a.data = data; a.dias = [M.diaSemana(data + 12 * 60 * MIN)]; } else { delete a.data; a.dias = diasA; }
    a.desloc = Math.max(0, +g('nv-desloc') || 0); lerKits(a, 'ed-kit');
    const soltaVolta = () => { if (!a.volta) return; S.cfg.passos.forEach((p) => { if (p.rel && p.rel.a === a.id + '-volta') { p.hora = hm2(M.hm(a.volta.hora) + p.rel.min); delete p.rel; } }); delete a.volta; };
    if (formato === 'periodo') { // um cartão só: começa às, termina às, no toque ou sozinho, caminho de ida e kit
      soltaVolta(); delete a.janela; a.formato = 'periodo'; a.inicio = r('f-pinicio') === 'sozinho' ? 'sozinho' : 'toque'; a.fim = g('ed-pfim') || hm2(Math.min(23 * 60 + 30, M.hm(a.hora) + 60));
      a.desloc = Math.max(0, +g('nv-pdesloc') || 0); if (a.inicio === 'sozinho') a.junto = true; else delete a.junto; a.dur = Math.min(a.dur, 30);
    } else if (formato === 'idaVolta') { delete a.inicio; delete a.fim; delete a.junto; a.formato = 'idaVolta';
      const vd = ds('nv-vdia').filter((d) => diasA.includes(d)), fim = M.hm(a.hora) + a.dur + 240;
      a.volta = { nome: g('nv-vnome') || nomeVolta(titulo), hora: g('nv-vhora') || hm2(Math.min(23 * 60, fim)), dur: (a.volta && a.volta.dur) || 20, dias: a.data ? a.dias.slice() : vd.length ? vd : a.dias.slice(), outro: a.data ? '' : g('nv-voutro'), bloco: g('nv-vbloco') || undefined };
      delete a.janela;
    } else { delete a.formato; delete a.inicio; delete a.fim; delete a.junto; delete a.janela; soltaVolta(); } // Simples
    if (!mesmo) S.cfg.ancoras.push(a);
    msg = (formato === 'periodo' ? 'Período salvo: ' + hFala(M.inicioDoDia(t) + M.hm(a.hora) * MIN) + ' às ' + hFala(M.inicioDoDia(t) + M.hm(a.fim) * MIN) + '.' : formato === 'idaVolta' ? (a.data ? 'Ida e volta marcada pra ' + dataBr(a.data) + '.' : 'Ida e volta salva.') : 'Salvo.') + (horaAuto ? ' Sem hora: ficou às ' + a.hora.replace(':', 'h') + '.' : '');
  } else {
    const prazo = quando === 'mira' ? null : data, extra = Object.assign({}, extras, { dur: Math.min(60, extras.dur) }); if (extras.dur > 60) aviso60 = true; lerKits(extra, 'ed-kit');
    const lt = src.k === 'mais' && V.capTexto ? M.lerTexto(V.capTexto, t) : null; ate = !!(lt && lt.ate && prazo !== null && lt.prazo === prazo); // "até sexta" é prazo; se a pessoa escolheu outro dia, vale o dia
    if (mesmo) emitir('captura.editada', { cid: src.id, titulo, area, prazo, hora: prazo === null ? null : hora || null, bloco, extra });
    else { const cid = uidMais('c'); emitir('captura.criada', Object.assign({ cid, titulo, area, prazo, hora: prazo === null ? null : hora || null, bloco, extra }, ate ? { ate: true } : {}, deQuem ? { deQuem } : {})); src.novoCid = cid; if (prazo === null) V.ctNova = cid; }
    pid = 'cap-' + (mesmo ? src.id : src.novoCid);
    msg = ate ? prazoTexto(prazo, t) : prazo === null ? 'Ficou no cesto, sem cobrança.' : 'Marcado pra ' + (prazo === M.inicioDoDia(t) ? 'hoje' : dataBr(prazo)) + (hora ? ' às ' + hora.replace(':', 'h') : '') + '.';
  }
  // metas: liga e desliga as marcadas
  if (pid) [...document.querySelectorAll('input[name=ed-meta]')].forEach((x) => { const m = S.cfg.missoes.find((y) => y.id === x.value); if (!m) return; m.conta = m.conta || {}; const pids = m.conta.pids || [];
    if (x.checked && !M.metasDoPasso(pid).some((y) => y.id === m.id)) m.conta.pids = pids.concat([pid]);
    if (!x.checked) m.conta.pids = pids.filter((id) => id !== pid); });
  if (doMais) msg = doMais.quando === 'mira' ? 'No cesto: ' + tiraEmoji(titulo) + '. Sem cobrança.' : 'Pendurei: ' + tiraEmoji(titulo) + ', ' + pdQuando(doMais) + '.' + (ate ? ' ' + prazoTexto(data, t) : (doMais.quando === 'data' || doMais.quando === 'amanha') && doMais.diaMs > M.inicioDoDia(t) ? HZ_ATE_LA : '');
  const novos = S.eventos.slice(n0).map((e) => e.id);
  if (V.ed) V.ed.salvou = true; V.editar = null; V.prePasso = null; V.editarAnc = null; V.preAnc = null; V.editCap = null; V.edRep = null; V.edDias = null;
  document.activeElement.blur(); salvarCfg();
  if (aviso60) msg += ' Ficou em 60 min, o teto de uma tarefa: se for maior, quebra em etapas.';
  desfazivel(msg, () => { S.cfg = antes; salvarCfg(); if (novos.length) anular(novos); render(true); });
  render(true); return true;
}
const ET_TITULOS = ['O que é?', 'Quando?', 'Que dia e hora?', 'Por que e como começar?', 'Ajudas (se quiser)'], ET_N = 5;
function etPasso(f, p) { // troca de etapa sem redesenhar (o que você escolheu fica)
  if (!f) return; f.dataset.passo = p; V.capPasso = p; previaFicha(); setTimeout(acertaHist, 0);
  const tt = f.querySelector('#etTitulo'); if (tt) tt.textContent = ET_TITULOS[p - 1];
  f.querySelectorAll('.et-pontos i').forEach((i, k) => { i.classList.toggle('on', k < p); i.classList.toggle('is-atual', k === p - 1); }); f.classList.add('et-anda'); setTimeout(() => f.classList.remove('et-anda'), 300);
  const ok = f.querySelector('#capOk'); if (ok) { ok.textContent = p < ET_N ? 'Salvar já' : 'Salvar tarefa'; ok.classList.toggle('nv-btn-principal', p >= ET_N); ok.classList.toggle('nv-btn-secundario', p < ET_N); }

  f.classList.remove('et-anda'); void f.offsetWidth; f.classList.add('et-anda'); f.scrollTop = 0;
}
// Novelo: o fio do dia enrolado; cada tarefa feita é uma volta a mais (cresce um pouco), com a ponta solta pra amanhã.
function novelo(n) { // fim do dia: o mesmo novelo do fio, grande, com a pontinha solta
  return Novelo.novelo({ cls: 'novelo-fim', ponta: true, tam: Math.min(1.25, 0.95 + n * 0.03).toFixed(2) });
}
// Já volto: guarda onde parou, pra não ter que lembrar na volta.
function vJaVolto() {
  const p = M.passosDoDia(S.eventos, agora()).find((x) => x.id === V.jaVolto); if (!p) return '';
  return `<div class="veu nv-veu" data-a="fecharJaVolto"><form class="folha nv-folha" data-form="jaVolto" role="dialog" aria-label="Já volto">
    <span class="nv-rotulo">${esc(p.titulo)}</span><h2 class="t-titulo u-m-0">Onde parou?</h2>
    <label class="sr" for="jvNota">Onde parou</label><input class="campo" id="jvNota" autocomplete="off" value="${esc(p.parou || '')}" placeholder="Ex.: lavando as panelas grandes" required>
    <p class="t-legenda muted u-m-0">Na volta, o cartão mostra isso no lugar do primeiro passo. No Android, é só falar.</p>
    <div class="nv-trio"><button class="nv-btn nv-btn-principal" type="submit">Guardar</button><button class="nv-btn nv-btn-quieto" type="button" data-a="fecharJaVolto">Cancelar</button></div></form></div>`;
}

// Fechar a casa prepara o amanhã: esvaziar a cabeça, ver a manhã e já dizer como acha que vai estar.
function vNoite() {
  const t = agora(), pv = M.previaAmanha(S.eventos, t), add = V.noite.capturas;
  const manha = pv.ancora ? `${esc(pv.ancora.nome)} às ${M.fmtHora(pv.ancora.ms)}${pv.ancora.desloc ? ', sair às ' + M.fmtHora(pv.ancora.saida) : ''}` : 'Sem hora fixa de manhã';
  return `<div class="veu nv-veu"><form class="folha nv-folha folha-rola" data-form="noite" role="dialog" aria-label="Fechar o dia">
    <span class="nv-rotulo">Casa fechada</span><h2 class="t-titulo u-m-0">Algo na cabeça pra amanhã?</h2>
    <div class="linha u-gap-2"><label class="sr" for="noiteTexto">O que é</label><input class="campo" id="noiteTexto" autocomplete="off" placeholder="Ex.: levar o boleto da escola"><button class="nv-btn nv-btn-secundario" type="submit">Pôr</button></div>
    ${add.length ? `<div class="nv-lista">${add.map((c) => `<div class="nv-linha u-alvo"><span class="check-neutro"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7.5l2.5 2.5L11 4"/></svg></span><span class="nv-linha-texto">${esc(c)}</span></div>`).join('')}</div>` : '<p class="t-legenda muted u-m-0">Vai pro quadro de amanhã. Tira da cabeça e dorme.</p>'}
    <section class="bloco u-bg-raised"><span class="nv-rotulo">${esc(pv.dia)} de manhã</span><p class="t-corpo u-mt-1 u-mr-0 u-mb-0 u-ml-0">${manha}${pv.kit ? `. ${esc(pv.kit.titulo)} às ${M.fmtHora(pv.kit.ms)}` : ''}.</p></section>
    ${(() => { const am = IA ? IA.cargaReal(M.validos(S.eventos), t, M)[1] : null; return am && am.estoura ? '<p class="t-corpo u-m-0">Amanhã é cheio. Só o firme entra fácil; o resto espera um dia com espaço.</p>' : ''; })()}
    <span class="nv-rotulo">Como acha que vai estar amanhã?</span>
    <div class="grade3">${['baixa', 'ok', 'boa'].map((n) => `<button class="nv-btn nv-btn-secundario" type="button" data-a="preverEnergia" data-v="${n}" data-dia="${pv.chave}">${n === 'ok' ? 'Ok' : n[0].toUpperCase() + n.slice(1)}</button>`).join('')}</div>
    <p class="t-legenda muted u-m-0">Amanhã cedo o app já abre do jeito certo, sem pergunta antes do café.</p>
    <div class="linha u-just-centro u-gap-4"><button class="link" type="button" data-a="fecharNoite">Pular, boa noite</button>${V.noite.ids ? '<button class="link" type="button" data-a="noiteDesfazer">Ainda não fechei</button>' : ''}</div></form></div>`;
}
// Só hoje: ajustar o passo do agora sem mexer na rotina. "Mudar na rotina" é o caminho do "sempre".
function vEditorHoje() { // ajustar só hoje: quanto leva e primeiro passo. Hora e dia ficam no Mudar (um lugar só).
  const t = agora(), p = M.passosDoDia(S.eventos, t).find((x) => x.id === V.editHoje), base = S.cfg.passos.find((x) => x.id === V.editHoje);
  if (!p || !base) return '';
  return `<div class="veu nv-veu" data-a="fecharHoje"><form class="folha nv-folha folha-rola" data-form="hoje" role="dialog" aria-label="Ajustar só hoje">
    <span class="nv-rotulo">Ajustar só hoje${p.soHoje ? ' · já ajustado' : ''}</span><h2 class="t-titulo u-m-0">${esc(p.titulo)}</h2>
    <label class="rot" for="hj-dur">Leva hoje (min)</label><input class="campo" id="hj-dur" type="number" min="1" max="60" value="${p.dur}">
    <label class="rot" for="hj-passo">Primeiro passo hoje</label><input class="campo" id="hj-passo" value="${esc(p.passo || '')}" autocomplete="off">
    <button class="nv-btn nv-btn-principal u-w100" type="submit">Salvar só pra hoje</button>
    <div class="linha u-just-centro u-gap-4 u-quebra"><button class="link" type="button" data-a="quandoAbrir" data-p="${esc(p.id)}">Mudar hora ou dia ›</button><button class="link" type="button" data-a="hojeRotina">Mudar sempre ›</button>${p.soHoje ? '<button class="link" type="button" data-a="hojeLimpar">Voltar ao normal</button>' : ''}</div>
  </form></div>`;
}
function vKitExtra() {
  const k = S.cfg.kits[V.kitExtra]; if (!k) return '';
  return `<div class="veu nv-veu" data-a="fecharKitExtra"><form class="folha nv-folha" data-form="kitExtra" role="dialog" aria-label="Item só hoje">
    <span class="nv-rotulo">${esc(k.nome)} · só hoje</span><h2 class="t-titulo u-m-0">O que mais vai hoje?</h2>
    <label class="sr" for="kx-item">Item</label><input class="campo" id="kx-item" required autocomplete="off" placeholder="Ex.: guarda-chuva">
    <p class="t-legenda muted u-m-0">Amanhã o kit volta ao normal. Pra ir sempre, usa "mudar o que sempre vai" na tela Kits.</p>
    <div class="nv-trio"><button class="nv-btn nv-btn-principal" type="submit">Pôr só hoje</button><button class="nv-btn nv-btn-quieto" type="button" data-a="fecharKitExtra">Cancelar</button></div></form></div>`;
}
// Os 7 últimos dias: corrigir dia e hora de cada momento, pôr a pausa que faltou, tirar a que sobrou ou apagar o engano. Registro real fica.
// Rascunho da correção (119): cada momento com o dia (quantos dias atrás) e a hora. Só vale no Salvar.
const rgUns2 = (n) => (n ? 'uns 2, ' + n + (n === 1 ? ' vez' : ' vezes') : 'inteiro'); // uma palavra só pra isso, a do botão
const rgAtras = (ms) => Math.round((M.inicioDoDia(agora()) - M.inicioDoDia(ms)) / DIA);
const rgItem = (k, ms, id) => { const d = rgAtras(ms), h = hhmm(ms); return { k, id: id || '', ms, d, h, d0: d, h0: h }; };
function rgRasc(r) { if (!V.regR || V.regR.bid !== r.bid) V.regR = { bid: r.bid, menos: [], on: 0, l: [rgItem('ab', r.aberto)].concat(r.pausaL.map((p) => rgItem('ps', p.em, p.id)), r.fechado ? [rgItem('fe', r.fechado)] : []) }; return V.regR; }
const rgDiaNome = (d) => { const ms = M.inicioDoDia(agora()) - d * DIA + 12 * M.HORA; return d === 0 ? 'hoje' : d === 1 ? 'ontem' : DIA_CURTO[new Date(ms).getDay()] + ' ' + new Date(ms).getDate(); };
// Um pendurado direto no fio, pela piteira (121). resta: 1 inteiro, encurta a cada uns 2. aceso: brasa na ponta.
const rgPau = (resta, aceso) => `<i class="rg-pau ${aceso ? 'is-aceso' : ''}" style="--h:${(20 + 42 * resta).toFixed(0)}px" aria-hidden="true"></i>`;
function rgLinha(l, peso, fazer) { const W = ($('tela') && $('tela').clientWidth) || 412, LW = Math.min(560, W), n = l.length, vai = n * 86 > LW, passo = vai ? Math.max(LW / n, 52) : fazer === 'momentos' ? LW / n : 86, larg = Math.max(LW, passo * n), Y = (x) => 8 + peso * 4 * (x / larg) * (1 - x / larg); let q = ''; for (let x = -8; x <= larg + 8; x += 12) q += (q ? 'L' : 'M') + x + ' ' + Y(x).toFixed(1);
  return `<div class="rg-corda ${n ? '' : 'is-lisa'}" data-rola="rg"><div style="width:${larg.toFixed(0)}px;height:${n ? (peso + (fazer === 'momentos' ? 122 : 116)).toFixed(0) : 26}px"><svg class="rg-fio" aria-hidden="true">${Novelo.la('vem', q)}</svg>${l.map((x, k) => { const cx = passo * (k + 0.5); return `<button type="button" class="rg-pend ${x.on ? 'is-on' : ''}" style="left:${cx.toFixed(1)}px;top:${Y(cx).toFixed(1)}px;width:${Math.min(84, passo).toFixed(0)}px;--r:${[-4, 3, -2, 4][k % 4]}deg" ${x.at} aria-label="${x.al}">${rgPau(x.resta, x.aceso)}<b class="nv-num">${x.h}</b><small>${x.s}</small></button>`; }).join('')}</div></div>`; }
const rgDiaFala = (d) => (d < 2 ? rgDiaNome(d) : naDia(new Date(M.inicioDoDia(agora()) - d * DIA + 12 * M.HORA).getDay()));
function rgNovo(d) { const m = (k) => ({ k, id: '', d, h: '', nova: true }); return { bid: 'novo', novo: true, menos: [], on: 0, l: [m('ab'), m('ps'), m('fe')] }; } // esqueceu um inteiro: vem sem hora nenhuma, e ele vai perguntando
function vRgMomentos(R, r, doDia) {
  const x = R.l[R.on] || R.l[0], ps = R.l.filter((y) => y.k === 'ps').length, nome = { ab: 'Bolei', ps: 'uns 2', fe: 'Acabou' }; let n = 0, i = R.l.indexOf(x);
  const l = R.l.map((y, k) => { if (y.k === 'ps') n++; const resta = y.k === 'ab' ? 1 : y.k === 'fe' ? 0 : Math.max(0.12, 1 - n / (Math.max(4, ps) + 1)); return { resta, aceso: y.k === 'ps', h: y.h ? hTxt(y.h) : '?', s: nome[y.k], on: k === i, at: `data-a="regOn" data-v="${k}" aria-pressed="${k === i}"`, al: `${nome[y.k]}, ${rgDiaNome(y.d)} ${y.h ? hTxt(y.h) : 'sem hora'}. Tocar pra acertar` }; });
  const ab = R.l[0], dd = rgDiaNome(V.regDia), tit = dd[0].toUpperCase() + dd.slice(1), falta = R.novo ? R.l.findIndex((y, k) => !y.h && k !== i) : -1, prox = R.novo && !x.h ? null : falta;
  const chip = (on, at, n) => `<button type="button" class="nv-chip is-escolha ${on ? 'is-selecionado' : 'is-filtro'}" aria-pressed="${on}" ${at}>${n}</button>`;
  return `<form class="registro-corrigir" data-form="corrigirReg" data-b="${esc(R.bid)}" aria-label="${R.novo ? 'Pôr um que faltou' : 'Corrigir'}">
    <div class="entre"><div class="tc-cab"><h2 class="t-titulo u-m-0">${tit}</h2><p class="t-corpo muted u-m-0">${R.novo ? 'qual tu esqueceu? põe a hora de cada um.' : 'toca num momento e acerta.'}</p></div><button type="button" class="link" data-a="fecharRegistros">Fechar</button></div>
    ${doDia.length ? `<div class="rg-quais" role="group" aria-label="Qual deles">${doDia.map((y) => chip(!R.novo && y.bid === R.bid, `data-a="corrigirReg" data-b="${esc(y.bid)}"`, hFala(y.aberto))).join('')}${chip(R.novo, `data-a="regNovo" data-v="${V.regDia}"`, '+ esqueci um')}</div>` : ''}
    ${rgLinha(l, 16, 'momentos')}
    <div class="rg-links"><button type="button" class="link" data-a="regMais">+ uns 2</button>${x.k === 'ps' ? `<button type="button" class="link" data-a="regMenos" data-v="${i}">tirar esse</button>` : ''}${R.l.some((y) => y.k === 'fe') ? '' : '<button type="button" class="link" data-a="regFim">já acabou</button>'}</div>
    <span class="rot">${{ ab: 'Bolei que horas?', ps: 'Esse uns 2 foi que horas?', fe: 'Acabou que horas?' }[x.k]}</span>
    <div class="rt-hora"><button type="button" data-a="regHora" data-d="-5" aria-label="5 minutos antes">−</button><label><span class="sr">${nome[x.k]}: hora</span><input type="time" class="rt-hora-campo nv-num" id="rg-h" data-rgq="${i}" data-c="h" value="${x.h}"></label><button type="button" data-a="regHora" data-d="5" aria-label="5 minutos depois">+</button></div>
    <div class="rt-dias rg-dias" role="group" aria-label="Que dia">${[6, 5, 4, 3, 2, 1, 0].map((d) => `<button type="button" data-a="regDia" data-v="${d}" aria-pressed="${d === x.d}">${rgDiaNome(d).replace(' ', '<br>')}</button>`).join('')}</div>
    ${x.auto && x.h ? `<p class="nv-fala u-m-0 tc-dica">${hTxt(x.h)} já é ${rgDiaFala(x.d)}, no dia seguinte.</p>` : x.h && x.h < '03:00' ? '<p class="nv-fala muted u-m-0 tc-dica">até 3h ainda é a noite desse dia.</p>' : ''}
    ${prox === null ? '<button class="nv-btn nv-btn-principal u-w100" type="button" disabled>Põe a hora</button>' : prox >= 0 ? `<button class="nv-btn nv-btn-principal u-w100" type="button" data-a="regOn" data-v="${prox}">Agora: ${nome[R.l[prox].k]}</button>` : `<button class="nv-btn nv-btn-principal u-w100" type="submit">${R.novo ? 'Pendurar ' + rgDiaFala(ab.d) : 'Pronto'}</button>`}
    ${R.novo ? '' : `<button type="button" class="nv-folha-apagar" data-a="apagarReg" data-b="${esc(r.bid)}">Foi engano: apagar este</button>`}</form>`;
}
document.addEventListener('change', (ev) => { const e = ev.target, q = e && e.dataset && e.dataset.rgq, R = V.regR; if (q === undefined || !R || !R.l[q]) return; if (!rgPoeHora(+q, e.value)) e.value = R.l[q].h; render(true); });
// A hora de um momento no tempo de verdade: antes das 3h é a madrugada seguinte.
function rgMs(x, d) { const t = agora(), [h, m] = x.h.split(':').map(Number), b0 = M.inicioDoDia(t) - (d === undefined ? x.d : d) * DIA, y = b0 + h * M.HORA + m * MIN; return y < M.abreDia(b0) && y + DIA <= t ? y + DIA : y; }
const rgAntes = (k) => V.regR.l.slice(0, k).reverse().find((y) => y.h) || null;
// Os momentos andam pra frente (122). Hora menor que a de antes só vale se for do dia seguinte, e ele diz isso; se nem assim dá, não aceita.
function rgPoeHora(k, h, passo) { const x = V.regR.l[k]; if (!h) { x.h = ''; return true; } const t = agora(), y = Object.assign({}, x, { h }), a = rgAntes(k), nm = { ab: 'Bolei', ps: 'uns 2', fe: 'Acabou' }, m0 = a ? Math.floor(rgMs(a) / MIN) : 0, da = (d) => { const m = Math.floor(rgMs(y, d) / MIN); return m >= m0 && m * MIN <= t; };
  let d = x.d; if (a && (x.auto || !x.h) && !x.mexi) d = a.d; // a hora mudou: tenta primeiro no mesmo dia do momento de antes
  if (!da(d)) { const futuro = rgMs(y, d) > t, prox = a && !futuro && !passo ? [d - 1, a.d - 1].find((n) => n >= 0 && n < a.d && da(n)) : undefined;
    if (prox === undefined) { vibrar(20); aviso(futuro ? hTxt(h) + ' ainda não chegou.' : hTxt(h) + ' fica antes do ' + nm[a.k] + ', às ' + hTxt(a.h) + '.'); return false; } x.auto = true; d = prox; } else if (a && d === a.d) x.auto = false;
  x.h = h; x.d = d; return true; }
function rgMudaDia(k, d) { const R = V.regR, x = R.l[k], n = d - x.d; if (!n) return; const a = rgAntes(k), z = x.h ? rgMs(x, d) : 0; if (z > agora()) return aviso(hTxt(x.h) + ' ainda não chegou.'); if (a && z && z < rgMs(a) - MIN) return aviso('Aí ele fica antes do ' + (a.k === 'ab' ? 'Bolei' : 'uns 2') + ', às ' + hTxt(a.h) + '.'); x.d = d; x.auto = false; if (x.k === 'ab') R.l.forEach((y) => { if (y !== x && !y.mexi) y.d = Math.max(0, y.d + n); }); else x.mexi = true; } // mudou o dia do começo: o resto vai junto
function vRegistros() {
  if (S.discreto && !V.liberado) { V.verRegistros = false; return ''; }
  const rs = M.registrosRecentes(S.eventos, agora());
  const novo = V.corrigir === 'novo' && V.regR && V.regR.novo, r = novo ? null : rs.find((x) => x.bid === V.corrigir); if (!novo && !r) { V.verRegistros = false; V.corrigir = null; return ''; }
  const doDia = rs.filter((x) => rgAtras(x.aberto) === V.regDia).sort((a, b) => a.aberto - b.aberto);
  return `<div class="veu nv-veu" data-a="fecharRegistros"><div class="folha nv-folha folha-rola tc-folha" role="dialog" aria-label="Registro: ${rgDiaNome(V.regDia)}">${vRgMomentos(novo ? V.regR : rgRasc(r), r, doDia)}</div></div>`;
}
// O que já passou hoje. Neutro: sem cor de alerta, sem cobrança. Cada item volta pro quadro com um toque.
// Verbo da tarefa no passado, falado: "Lavar a louça" → "lavou a louça"; sem verbo, o nome mesmo
const IRREG = { fazer: 'fez', ir: 'foi', 'pôr': 'pôs', por: 'pôs', ver: 'viu', ter: 'teve', trazer: 'trouxe', dar: 'deu', ler: 'leu', vir: 'veio', dizer: 'disse', ser: 'foi', estar: 'esteve', sair: 'saiu', cair: 'caiu', pegar: 'pegou' };
function passado(titulo) { const tt = String(titulo || '').replace(/\s*\([^()]{1,24}\)\s*$/, '').trim(), m = tt.match(/^(\S+)(.*)$/); if (!m) return Novelo.falaBaixa(tt);
  const w = m[1].toLowerCase(), resto = m[2];
  const v = IRREG[w] || (/^[a-zà-ú]{3,}ar$/.test(w) ? w.slice(0, -2) + 'ou' : /^[a-zà-ú]{3,}er$/.test(w) ? w.slice(0, -2) + 'eu' : /^[a-zà-ú]{2,}ir$/.test(w) ? w.slice(0, -2) + 'iu' : null);
  return v ? v + resto : Novelo.falaBaixa(tt); }
const verboCurto = (titulo) => { const v = passado(titulo).split(' ')[0]; return v === Novelo.falaBaixa(String(titulo).split(' ')[0]) ? 'fez' : v; };
const quemFez = (quem) => quem && quem !== 'Alguém' ? quem : 'alguém';
const porOutro = (titulo, quem, em) => quemFez(quem) + ' ' + verboCurto(titulo) + ' às ' + hFala(em); // "fulana lavou às 21h49"
// Resumo carinhoso (COMUNICACAO §7): o que rolou, com as palavras da pessoa, sem número
const juntaE = (xs) => xs.length <= 1 ? xs.join('') : xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1];
function diaFrases(feitos) { return [...new Set(feitos.map((f) => f.por ? quemFez(f.por) + ' ' + passado(f.titulo) : passado(f.titulo)))]; } // crédito a quem fez
function diaCarinhoso(feitos) { const ts = diaFrases(feitos); return 'hoje: ' + juntaE(ts.slice(0, 4)) + (ts.length > 4 ? ' e mais umas coisas' : '') + '.'; }
function resumoCarinhoso(r, aberta) { const p = [];
  const nDias = (r.porDia || []).filter(Boolean).length || 1;
  if (aberta && r.feitos) p.push(r.feitos / nDias >= 7 ? 'já rolou bastante coisa' : 'umas coisas feitas, no teu ritmo'); // semana no meio: não diz como ela "foi"
  else if (r.feitos) p.push(r.feitos > 25 ? 'semana cheia de coisa feita' : r.feitos > 8 ? 'uma semana boa de coisa feita' : 'umas coisas feitas, no teu ritmo');
  if (r.treinos) p.push(r.treinos > 2 ? 'treino em vários dias' : 'teve treino');
  if (r.noites) p.push(r.noites > 3 ? 'quase toda noite dormindo com a casa fechada' : 'umas noites com a casa fechada');
  if (r.esperas) p.push('deu pra esperar 15 min antes');
  if (r.soltas) p.push('umas pontas que tu soltou');
  return p.length ? juntaE(p) + '.' : aberta ? 'a semana tá só começando.' : 'semana calma. tá tudo bem também.'; }
// A semana (segunda a domingo) se enrola de sexta em diante. Antes disso ela tá no meio.
const diaDaSemana = (t) => (new Date(M.inicioDoDia(t) + 12 * 60 * MIN).getDay() + 6) % 7, semanaAberta = (t) => diaDaSemana(t) < 4;
function vDia() {
  const rd = M.resumoDoDia(S.eventos, agora());
  const linha = (it) => `<div class="nv-linha u-alvo-principal"><span class="ponto area-${it.area}" aria-hidden="true"></span><span class="nv-linha-texto">${esc(it.titulo)}<br><span class="nv-linha-valor nv-num">${M.fmtHora(it.em)}</span></span><button class="link" data-a="resgatar" data-ids="${it.ids.join(',')}" data-n="${esc(it.titulo)}" aria-label="Voltar ${esc(it.titulo)} pro quadro">Voltar pro quadro</button></div>`;
  return `<div class="veu nv-veu" data-a="fecharDia"><div class="folha nv-folha folha-rola" role="dialog" aria-label="O que passou hoje">
    <div class="entre"><div><span class="nv-rotulo">Hoje</span><h2 class="t-titulo u-mt-1 u-mr-0 u-mb-0 u-ml-0">O que já passou</h2></div><button class="link" data-a="fecharDia">Fechar</button></div>
    ${rd.feitos.length ? `<p class="nv-fala t-corpo u-m-0">${esc(diaCarinhoso(rd.feitos))}</p>` : ''}
    <p class="t-legenda muted u-m-0">Tocou errado ou mudou de ideia? Traz de volta.</p>
    ${rd.feitos.length ? `<span class="nv-rotulo">O que rolou</span><div class="nv-lista">${rd.feitos.map(linha).join('')}</div>` : ''}
    ${rd.deixados.length ? `<span class="nv-rotulo">Pra outro dia</span><div class="nv-lista">${rd.deixados.map(linha).join('')}</div>` : ''}
    ${!rd.feitos.length && !rd.deixados.length ? '<p class="t-corpo muted u-m-0">Nada por aqui.</p>' : ''}</div></div>`;
}
function vKitFolha() {
  const { k, html } = kitCorpo(V.kitFolha);
  return `<div class="veu nv-veu" data-a="fecharKit"><div class="folha nv-folha area-${k.area} folha-rola" role="dialog" aria-label="${esc(k.nome)}">
    ${V.voltarItem ? '<button class="link voltar u-self-inicio" data-a="voltarItem">‹ Voltar</button>' : ''}
    <div class="entre"><span class="nv-rotulo">Saída</span><button class="link" data-a="fecharKit">Fechar</button></div>
    <div class="mochila-linha">${mochila(k)}<div class="u-col u-flex1 u-gap-2">${kitTopo(k, k.pronto ? 'Pronto hoje' : '')}</div></div>${html}</div></div>`;
}

function vTimer() {
  const t = agora(), ativos = M.timers(S.eventos, t).filter((a) => a.tipo !== 'pausa').sort((a, b) => a.pausado - b.pausado || a.restaMs - b.restaMs);
  const foco = ativos.find((a) => a.tid === V.timerFoco) || ativos[0], editando = !!V.timerAberto;
  let h = topo('Nada queima', 'Timer');
  if (foco) {
    const status = foco.acabou ? 'Acabou' : foco.pausado ? 'Pausado' : foco.tipo === 'maquina' ? 'Rodando' : 'No fogo';
    h += `<section class="bloco timer-hero tipo-${foco.tipo} ${foco.pausado ? 'is-pausado' : ''}" aria-label="${esc(foco.nome)}"><div class="nv-kit-top u-mb-0"><span class="nv-chip">${status}</span><span class="nv-tempo-est">Começou ${M.fmtHora(foco.inicio)}</span></div>
      <h2 class="t-titulo u-mt-1 u-mr-0 u-mb-0 u-ml-0 u-tc">${esc(foco.nome)}</h2>${anelTimer(foco, 208)}
      ${foco.extraMin ? `<p class="t-legenda muted u-m-0 u-tc">+${Math.round(foco.extraMin)} min além do combinado</p>` : ''}${controlesTimer(foco)}</section>`;
    const outros = ativos.filter((a) => a !== foco);
    if (outros.length) h += `<span class="nv-rotulo">Também ${outros.length === 1 ? 'ligado' : 'ligados'}</span><div class="nv-lista">${outros.map((a) => `<button class="nv-linha linhabotao" data-a="timerFoco" data-t="${a.tid}"><span class="timer-mini tipo-${a.tipo}">${iconeTimer(a.tipo)}</span><span class="nv-linha-texto">${esc(a.nome)}<br><span class="nv-linha-valor">${a.pausado ? 'pausado' : 'pronto às ' + M.fmtHora(a.fim)}</span></span><b class="nv-num timer-resto">${mmss(a.restaMs)}</b></button>`).join('')}</div>`;
  } else h += `<section class="bloco timer-vazio"><span class="timer-mini is-apagado">${iconeTimer('cozinha', 30)}</span><div><h2 class="t-titulo u-m-0">Nada no fogo</h2><p class="t-corpo muted u-mt-1 u-mr-0 u-mb-0 u-ml-0">Escolhe um aqui embaixo. Toca até tirar, com o fio aberto na tela.</p></div></section>`;
  const tam = (m) => m < 60 ? [m, 'min'] : [durTimer(m), ''];
  h += `<div class="entre"><span class="nv-rotulo">${editando ? 'Toca pra mudar' : 'Começar'}</span><button class="link" data-a="timerModo">${editando ? 'Pronto' : 'Mudar'}</button></div>
    <div class="grade2">${S.cfg.timersProntos.map((p, i) => { const [n, u] = tam(p.min); return `<button class="timer-atalho tipo-${p.tipo} ${editando ? 'is-editando' : ''}" data-a="${editando ? 'timerEditar' : 'timer'}" data-i="${i}"${editando ? '' : ' data-segurar="timerEditar"'} aria-label="${editando ? 'Mudar' : 'Começar'} ${esc(p.nome)}, ${durTimer(p.min)}">
      <span class="timer-mini tipo-${p.tipo}">${iconeTimer(p.tipo)}</span><span class="timer-atalho-nome">${esc(p.nome)}</span><span class="timer-atalho-dur nv-num">${n}<small>${u}</small></span>${p.tipo === 'maquina' ? '<span class="t-legenda muted">depois: estender</span>' : ''}</button>`; }).join('')}
      ${editando ? '<button class="timer-atalho is-novo" data-a="timerEditar" data-i="novo">+ Novo timer</button>' : ''}</div>
    <p class="t-legenda muted u-m-0">${editando ? 'Toca num timer pra mudar nome, tempo ou tipo.' : 'Segura um timer pra mudar. Timer de fogo toca até tirar e deixa a tela acesa. Se tu sair do fio ou bloquear o celular, ele não toca: aí, usa o timer do celular.'}</p>`;
  return h;
}
const durTimer = (m) => m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : '');
function vEditorTimer() {
  const novo = V.editTimer === 'novo', p = novo ? { nome: '', min: 10, tipo: 'cozinha' } : S.cfg.timersProntos[+V.editTimer];
  if (!p) return '';
  return `<div class="veu nv-veu" data-a="fecharTimer"><form class="folha nv-folha" data-form="timer">
    <span class="nv-rotulo">${novo ? 'Novo timer' : 'Editar timer'}</span>
    <label class="rot" for="tm-nome">Nome</label><input class="campo" id="tm-nome" value="${esc(p.nome)}" required placeholder="Ex.: Feijão na pressão">
    <label class="rot" for="tm-min">Quanto tempo (min)</label><input class="campo" id="tm-min" type="number" min="1" max="600" value="${p.min}" required>
    <span class="nv-rotulo">Que tipo?</span>
    <div class="nv-escolhas" role="group" aria-label="Tipo">${[['cozinha', 'Cozinha'], ['maquina', 'Máquina']].map((o) => `<button type="button" class="nv-chip is-escolha ${p.tipo === o[0] ? 'is-selecionado' : 'is-filtro'} tmq" aria-pressed="${p.tipo === o[0]}" data-a="tmTipo" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>
    <input type="hidden" id="tm-tipo" value="${p.tipo}">
    <p class="t-legenda muted u-m-0" id="tm-leitura">${p.tipo === 'maquina' ? 'Avisa no fim e deixa estender. Não trava a saída.' : 'Toca até tirar do fogo e trava o kit de saída enquanto estiver ligado.'}</p>
    <div class="nv-trio"><button class="nv-btn nv-btn-principal" type="submit">Salvar</button><button class="nv-btn nv-btn-quieto" type="button" data-a="fecharTimer">Cancelar</button></div>
    ${novo ? '' : `<button class="nv-folha-apagar" type="button" data-a="timerTirar" data-i="${V.editTimer}">Apagar este timer</button>`}</form></div>`;
}

// ---------- Registro ----------
// O varal do dia (95): cada um que acabou vira uma fotinha com a hora; o aceso fica pendurado, soltando fumaça e encurtando.
// O que cresce e acende é o INTERVALO, nunca o consumo: o limão só entra no fio entre o último e agora. O "Uns 2" não é limão (limão é "faz").
// E não tem lugar vazio esperando o próximo: vazio pede pra ser preenchido, e o combinado é "até", não "faltam".
const RG_TOCO = '<svg viewBox="0 0 40 24" class="rg-toco" aria-hidden="true"><rect class="pi" x="4" y="8" width="17" height="9" rx="4.5"/><rect class="pa" x="18" y="8.500" width="12" height="8" rx="2"/><path class="ci" d="M30 9l3 2-2 2 2 3h-3z"/></svg>'.replace('8.500', '8.5');
const rgTempo = (min) => { const h = min / 60; return min < 60 ? min + ' min' : h < 48 ? Math.floor(h) + 'h' + (min % 60 >= 1 && h < 10 ? String(min % 60).padStart(2, '0') : '') : Math.floor(h / 24) + ' dias'; };
function rgFio(W) { const Y = (x) => 46 + 22 * 4 * (x / W) * (1 - x / W); return { Y, seg: (a, b) => { let q = ''; const n = Math.max(1, Math.ceil((b - a) / 10)); for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; q += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + Y(x).toFixed(1); } return q; } }; }
function vRgDia(b, t) {
  const W = ($('tela') && $('tela').clientWidth) || 412, { Y, seg } = rgFio(W), a = b.atual, rec = M.registrosRecentes(S.eventos, t).filter((r) => r.dia === 'hoje' || r.dia === 'ontem'), u = M.registrosUltimo(S.eventos, t);
  let ls = rec.filter((r) => r.dia === 'hoje' && r.fechado && (!a || r.bid !== a.bid)).sort((x, y) => x.aberto - y.aberto).map((r) => ({ bid: r.bid, tira: hFala(r.aberto), fim: r.fechado }));
  if (!ls.length && !a && u) { const r = rec.find((x) => x.fechado === u.fim); ls = [{ bid: r ? r.bid : '', tira: r ? hFala(r.aberto) : DIA_CURTO[new Date(u.fim).getDay()], fim: u.fim, de: r ? 'ontem' : '' }]; } // de manhã, o fio continua do último de ontem
  const teto = a ? Math.min(W * 0.2, 44 + (ls.length - 1) * 12) : W * 0.46, passo = ls.length > 1 ? Math.min(a ? 12 : 70, (teto - 44) / (ls.length - 1)) : 0, X = (k) => (ls.length === 1 && !a ? 60 : 44 + passo * k);
  const fotos = ls.map((r, k) => { const x = X(k), dentro = `<i class="vr-prend" aria-hidden="true"></i><span class="rg-im">${RG_TOCO}</span><b class="nv-num">${r.tira}</b>${r.de ? `<em>${r.de}</em>` : ''}`, st = `left:${x.toFixed(1)}px;top:${(Y(x) + 5).toFixed(1)}px;--r:${[-3, 2, -1.5, 3][k % 4]}deg`;
    return r.bid ? `<button class="rg-foto ${V.rgNova === r.bid ? 'is-nova' : ''}" style="${st}" data-a="regFoto" data-b="${esc(r.bid)}" aria-label="O das ${r.tira}${r.de ? ', ' + r.de : ''}. Tocar pra corrigir">${dentro}</button>` : `<span class="rg-foto" style="${st}">${dentro}</span>`; }).join('');
  const hoje = b.hojeTotal, lim = b.limite, quantos = hoje ? hoje + ' hoje' : 'nada hoje';
  if (a) { // o aceso, pendurado
    const esq = ls.length ? X(ls.length - 1) + 40 : 18, larg = Math.min(360, W - esq - 14), s = larg / 300, ini = ls.length ? esq : (W - larg) / 2, pct = a.pct, papel = 236 * (1 - pct * 0.96), x1 = ini + (pct > 0.7 ? 34 : 74) * s, x2 = ini + (44 + papel * 0.8) * s, meio = ini + 150 * s, inteiro = !a.pausas, desde = a.acendeu || a.aberto, min = Math.max(0, Math.floor((t - desde) / MIN)), ontem = desde < M.inicioDoDia(t);
    const fala = inteiro ? 'inteiro' : ontem ? 'guardado de ontem' : min < 1 ? 'acendeu agora' : min <= 90 ? 'aceso há ' + min + ' min' : 'aceso desde ' + hFala(desde);
    return `<div class="rg-varal tem-aceso"><svg class="rg-fio" aria-hidden="true">${Novelo.la('vem', seg(-8, W + 8))}</svg>${fotos}
      <button class="rg-aceso ${inteiro ? 'is-inteiro' : ''}" style="left:${ini.toFixed(1)}px;width:${larg.toFixed(1)}px;top:${(Math.min(Y(x1), Y(x2)) - 50 * s + 5).toFixed(1)}px" data-a="regFoto" data-b="${esc(a.bid)}" aria-label="${inteiro ? 'Inteiro' : 'Aceso'}, ${rgUns2(a.pausas)}. Tocar pra corrigir"><svg class="nv-baseado-arte arte" id="arte" viewBox="0 0 300 96" aria-hidden="true">
        <rect class="papel" x="44" y="50" width="236" height="24" rx="12" style="transform:scaleX(${1 - pct * 0.96})"/><rect class="piteira" x="10" y="52" width="44" height="20" rx="10"/>
        <g class="frente" style="transform:translateX(${(-226 * pct).toFixed(1)}px)"><path class="fumaca" d="M280 48c-6-8 6-14 0-22s6-14 0-22"/><path class="fumaca f2" d="M280 48c6-8-6-14 0-22"/><circle class="brasa" cx="280" cy="62" r="12"/></g></svg></button>
      <i class="vr-prend rg-p" style="left:${x1.toFixed(1)}px;top:${(Y(x1) - 10).toFixed(1)}px" aria-hidden="true"></i><i class="vr-prend rg-p rg-p2 ${pct > 0.7 ? 'some' : ''}" data-x="${ini.toFixed(1)}" data-s="${s.toFixed(4)}" style="left:${x2.toFixed(1)}px;top:${(Y(x2) - 10).toFixed(1)}px" aria-hidden="true"></i></div>
      <p class="rg-num is-fala">${fala}</p><p class="rg-fala"><b>${inteiro ? 'bolado ' + (a.aberto < M.inicioDoDia(t) ? 'ontem' : 'às ' + hFala(a.aberto)) + '.' : rgUns2(a.pausas) + '.'}</b> marcou errado? toca nele.</p>`; }
  if (!u) return `<div class="rg-varal is-vazio"><svg class="rg-fio" aria-hidden="true">${Novelo.la('vem', seg(-8, W + 8))}</svg><i class="rg-novelo" style="left:${(W / 2).toFixed(1)}px;top:${Y(W / 2).toFixed(1)}px">${Novelo.novelo({ tamanho: 'sm', parado: true })}</i></div><p class="rg-fala">quando bolar, marca aqui. o fio conta o tempo entre um e outro.</p>`;
  const min = Math.max(0, Math.floor((t - u.fim) / MIN)), alvo = Math.max(60, u.costume || 240), xa = X(ls.length - 1), xk = W - 46, passou = u.costume && min > u.costume, xn = passou ? W - 21 : xa + 45 + (xk - 26 - xa - 45) * Math.min(1, min / alvo), hr = Math.max(34, Math.min(W - 34, xn));
  const resto = passou ? 'já passou do teu costume. fio bem esticado.' : !hoje ? 'o fio vai esticando.' : hoje === lim ? 'agora o fio volta a esticar.' : hoje > lim ? 'o fio volta a esticar.' : 'o fio vai esticando.';
  return `<div class="rg-varal" role="group" aria-label="${rgTempo(min)} desde o último"><svg class="rg-fio" aria-hidden="true">${Novelo.la('vem', seg(-8, W + 8))}${Novelo.la('foi', seg(xa, xn))}</svg>${u.costume ? `<i class="rg-costume" style="left:${xk}px;top:${Y(xk).toFixed(1)}px"></i><span class="rg-legenda" style="left:${xk}px;top:${(Y(xk) + 13).toFixed(1)}px">teu costume</span>` : ''}${fotos}
    <span class="rg-hora nv-num" style="left:${hr.toFixed(1)}px;top:${(Y(xn) - 46).toFixed(1)}px" aria-hidden="true">${M.fmtHora(t)}</span><i class="rg-novelo" style="left:${xn.toFixed(1)}px;top:${Y(xn).toFixed(1)}px">${Novelo.novelo({ tamanho: 'sm', parado: min > 600 })}</i></div>
    ${min < 1 ? '<p class="rg-num is-fala">acabou agora</p>' : `<p class="rg-num nv-num">${rgTempo(min)}<small>desde o último</small></p>`}<p class="rg-fala"><b>${quantos}${hoje && hoje === lim ? ',' : '.'}</b> ${hoje && hoje === lim ? 'teu combinado. ' : ''}${resto}</p>`;
}
// A semana pesa: cada um fica pendurado no dia dele, e o fio cede. Passou do combinado, cede mais. Sem número, sem vermelho.
function vRgSemana(b, t) {
  const W = ($('tela') && $('tela').clientWidth) || 412, col = W / 7, X = (k) => col * (k + 0.5), y = (n) => 14 + Math.min(46, n * 6 + Math.max(0, n - b.limite) * 7), sem = b.semana, d0 = M.inicioDoDia(t);
  const pts = [[-10, 10]].concat(sem.map((d, k) => [X(k), y(d.qtd)])).concat([[W + 10, 10]]); let q = 'M' + pts[0].join(' ');
  for (let i = 0; i < pts.length - 1; i++) { const a = pts[Math.max(0, i - 1)], p = pts[i], r = pts[i + 1], z = pts[Math.min(pts.length - 1, i + 2)]; q += 'C' + [p[0] + (r[0] - a[0]) / 6, p[1] + (r[1] - a[1]) / 6, r[0] - (z[0] - p[0]) / 6, r[1] - (z[1] - p[1]) / 6, r[0], r[1]].map((v) => v.toFixed(1)).join(' '); }
  const dias = sem.map((d, k) => { const sp = Math.min(14, (col - 18) / Math.max(1, d.qtd - 1)), nm = d.hoje ? 'hoje' : DIA_CURTO[new Date(d0 - (6 - k) * DIA + 12 * 60 * MIN).getDay()], itens = Array.from({ length: d.qtd }, (_, i) => { const m = i - (d.qtd - 1) / 2; return `<i class="rg-um" style="left:${(col / 2 + m * sp).toFixed(1)}px;top:${(y(d.qtd) - 6).toFixed(1)}px;--r:${(m * 5).toFixed(1)}deg;--i:${k + i}"></i>`; }).join(''), dentro = `${itens}<b class="${d.hoje ? 'is-hoje' : ''}">${nm}${d.treino ? '<u></u>' : ''}</b>`, st = `left:${(col * k).toFixed(1)}px;width:${col.toFixed(1)}px`, al = `${nm}: ${d.qtd || 'nenhum'}${d.treino ? ', com treino' : ''}`;
    return `<button class="rg-dia" style="${st}" data-a="verRegistros" data-v="${6 - k}" aria-label="${al}. ${d.qtd ? 'Ver e corrigir' : 'Pôr um que faltou'}">${dentro}</button>`; }).join('');
  const f = IA ? IA.energiaERegistro(iaLogs()) : null, tr = b.mediaComTreino !== null && b.mediaSemTreino !== null ? (b.mediaComTreino < b.mediaSemTreino ? 'nos dias com treino (ponto), foi menos.' : b.mediaComTreino > b.mediaSemTreino ? 'nos dias com treino (ponto), foi um pouco mais.' : 'com ou sem treino (ponto), deu no mesmo.') : '';
  return `<section class="rg-semana"><span class="nv-rotulo">A semana</span><div class="rg-peso"><svg class="rg-fio" aria-hidden="true">${Novelo.la('vem', q)}</svg>${dias}</div>
    <p class="rg-fala">${[tr || 'quanto mais pesa, mais o fio cede.', b.esperasSemana ? 'deu pra esperar 15 min antes nesta semana.' : ''].filter(Boolean).join(' ')}</p>${f ? `<p class="rg-fala">${esc(f)}</p>` : ''}</section>`;
}
// PIN do modo discreto: 4 números, guardados embaralhados só neste celular. Protege de quem pega teu celular, não de um perito.
const pinHash = (s) => { let a = 0x811c9dc5, b = 0x9e3779b9; for (let r = 0; r < 4000; r++) for (let i = 0; i < s.length; i++) { a = Math.imul(a ^ s.charCodeAt(i), 0x01000193); b = Math.imul(b ^ a, 0x85ebca6b) ^ (b >>> 13); } return ((a >>> 0).toString(36) + (b >>> 0).toString(36)); };
function vPin(modo) {
  const p = V.pin || (V.pin = { d: '', erro: '' }), tit = modo === 'abrir' ? 'teu PIN' : modo === 'criar' ? (p.um ? 'mais uma vez, pra conferir' : 'escolhe 4 números') : 'teu PIN pra desligar';
  return `<div class="pin" data-modo="${modo}"><p class="nv-fala t-subtitulo u-m-0" role="status">${esc(p.erro || tit)}</p><div class="pin-bolas" aria-label="${p.d.length} de 4">${[0, 1, 2, 3].map((i) => `<i class="${i < p.d.length ? 'is-on' : ''}"></i>`).join('')}</div>
    <div class="pin-teclas">${['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', '‹'].map((k) => (k ? `<button type="button" data-a="pinTecla" data-v="${k}" data-modo="${modo}" ${k === '‹' ? 'aria-label="Apagar"' : ''}>${k}</button>` : '<span></span>')).join('')}</div></div>`;
}
function vRegistro() {
  if (S.discreto && !V.liberado) return `${topo('Só tu', 'Registro')}${vPin('abrir')}<button class="link-quieto u-self-centro" data-a="pinEsqueci">${S.cfg.pinSolta ? (t0x => t0x <= Date.now() ? 'abrir sem o PIN' : 'o PIN solta amanhã às ' + M.fmtHora(t0x))(S.cfg.pinSolta) : 'esqueci o PIN'}</button>`;
  const t = agora(), b = M.baseados(S.eventos, t), a = b.atual, mt = S.cfg.metas;
  return `${S.discreto ? topo('Registro', 'Baseado') : `<div class="entre topo-tela"><div><span class="nv-rotulo">Registro</span><h1 class="t-display u-mt-1 u-mr-0 u-mb-0 u-ml-0">Baseado</h1></div>${avatar()}</div>`}
    ${b.pergunta ? vPergunta(b.pergunta.bid) : ''}
    <section class="rg area-metas">${vRgDia(b, t)}
      ${a ? '<div class="rg-botoes"><button class="nv-btn rg-claro" data-a="uns2">Uns 2</button><div class="acoes-2 de-2"><button class="nv-btn nv-btn-secundario" data-a="acabou">Acabou</button><button class="nv-btn nv-btn-quieto" data-a="bolei">Bolei outro</button></div></div>'
        : '<div class="rg-botoes"><button class="nv-btn nv-btn-secundario u-w100" data-a="bolei">Bolei</button></div>'}</section>
    ${a || M.registrosUltimo(S.eventos, t) ? vRgSemana(b, t) : ''}
    <nav class="rg-linhas"><button class="linhabotao" data-a="regMeta"><span><b>até ${mt.limiteBaseado} por dia</b> · ${mt.pausa15 ? 'com' : 'sem'} pausa de 15 min</span>${SETA}</button><button class="linhabotao" data-a="aba" data-v="revisao"><span><b>como foi a semana</b></span>${SETA}</button></nav>`;
}
function vRegMeta() { const mt = S.cfg.metas; return `<div class="veu nv-veu" data-a="regMetaFecha"><div class="folha nv-folha area-metas" role="dialog" aria-label="Teu combinado">
    <div class="entre"><div><span class="nv-rotulo">No teu ritmo</span><h2 class="t-titulo u-mt-1 u-mr-0 u-mb-0 u-ml-0">Teu combinado</h2></div><button class="link" data-a="regMetaFecha">Fechar</button></div>
    <div class="entre"><span class="t-corpo muted">Até <b class="u-cor-ink">${mt.limiteBaseado}</b> por dia</span>${step(mt.limiteBaseado, 'limiteBaseado', 'Meta por dia')}</div>
    <div class="entre"><span class="t-corpo u-flex1">Pausa de 15 min antes do "Uns 2"</span>${tog(mt.pausa15, 'pausa15', '', 'Pausa de 15 minutos')}</div></div></div>`; }

// ---------- Você e telas de ajuste ----------
// Áreas: lista + folha de edição. Pausar até uma data tira do dia tudo daquela área (rotina, início e fim, avisos, kits ligados) sem contar como deixado.
function usoDaArea(id) { const t = agora(); return S.cfg.passos.filter((p) => p.area === id).length + S.cfg.ancoras.filter((a) => a.area === id).length + (S.cfg.compromissos || []).filter((x) => x.area === id).length + M.capturas(S.eventos, t).filter((c) => c.area === id && !c.feita).length; }
// Junta uma área em outra (133): rotina, metas, kits, lembretes, cesto e o que já foi mudam de lã juntos, e a que ficou vazia sai. Devolve o jeito de voltar.
function juntaAreas(de, pra) {
  const cfg0 = JSON.parse(JSON.stringify(S.cfg)), evs0 = new Map(), tem = (o) => !!o && typeof o === 'object' && (o.area === de || Object.values(o).some(tem)), troca = (o) => { if (!o || typeof o !== 'object') return; if (o.area === de) o.area = pra; Object.values(o).forEach(troca); };
  Object.keys(S.cfg).forEach((k) => { if (k !== 'areas') troca(S.cfg[k]); }); S.eventos.forEach((e) => { if (tem(e)) { evs0.set(e.id, JSON.stringify(e)); troca(e); } }); S.cfg.areas = S.cfg.areas.filter((x) => x.id !== de); salvarCfg(); salvar();
  return () => { S.cfg = cfg0; S.eventos.forEach((e, i) => { if (evs0.has(e.id)) S.eventos[i] = JSON.parse(evs0.get(e.id)); }); salvarCfg(); salvar(); };
}
function areaGuardaCampos() { V.areaRasc = V.areaRasc || {}; const n = $('ar-nome'), tb = $('ar-trab'); if (n) V.areaRasc.nome = n.value; if (tb) V.areaRasc.trabalho = tb.checked; }
// ---------- Pra ajudar: kits e timers (o mesmo nome do cinto no cartão) ----------
// Mesmo jeito das Áreas: lista, e tocar abre a folha de editar. A cor do kit vem da área dele (coerência: uma cor, um sentido).
const vCampo = (id) => { const e = $(id); return e ? e.value.trim() : ''; };
const kitUsadoEm = (id) => S.cfg.passos.filter((p) => (p.kits || (p.kit ? [p.kit] : [])).includes(id)).map((p) => p.titulo).concat((S.cfg.ancoras || []).filter((a) => a.kit === id || (a.kits || []).includes(id)).map((a) => a.nome));
function timersAprendidos() { // usados em 2 dias diferentes (3 semanas), que não estão na lista e você não mandou esquecer
  const ini = M.inicioDoDia(agora()) - 21 * DIA, d = {}, esq = new Set(S.cfg.timersEsquecidos || []), tem = new Set((S.cfg.timersProntos || []).map((x) => x.nome.toLowerCase()));
  M.validos(S.eventos).filter((e) => e.t === 'timer.iniciado' && e.em >= ini && e.nome).forEach((e) => { const k = e.nome.toLowerCase(); if (esq.has(k) || tem.has(k)) return; (d[k] = d[k] || { nome: e.nome, tipo: e.tipo || 'cozinha', min: Math.round((e.fim - e.em) / MIN), dias: new Set() }).dias.add(M.chaveDia(e.em)); });
  return Object.values(d).filter((x) => x.dias.size >= 2);
}
function vAjudar() {
  const ks = Object.entries(S.cfg.kits || {}), ts = S.cfg.timersProntos || [], ap = timersAprendidos();
  return `${topo('Kits e timers', 'Pra ajudar')}
    <p class="t-corpo muted u-m-0">O que leva em cada saída e os timers que o cartão te oferece.</p>
    <div class="entre"><span class="nv-rotulo">Kits</span><button class="link-quieto nv-rotulo" data-a="aba" data-v="kits">conferir hoje ›</button></div><div class="nv-lista">${ks.map(([id, k]) => { const us = kitUsadoEm(id);
      return `<button class="nv-linha linhabotao area-${esc(k.area || 'casa')} aj-linha" data-a="kitEd" data-v="${esc(id)}"><span class="aj-ponto" aria-hidden="true"></span><span class="nv-linha-texto">${esc(k.nome)}<br><span class="nv-linha-valor">${k.itens.length} ${k.itens.length === 1 ? 'coisa' : 'coisas'}${us.length ? ' · em ' + esc(us.slice(0, 2).map((x) => Novelo.falaBaixa(x)).join(', ')) : ' · ainda em nenhuma tarefa'}</span></span>${SETA}</button>`; }).join('')}</div>
    <button class="nv-btn nv-btn-secundario" data-a="kitEd" data-v="novo">+ Novo kit</button>
    <div class="entre"><span class="nv-rotulo">Timers</span><button class="link-quieto nv-rotulo" data-a="aba" data-v="timer">ligar ›</button></div><div class="nv-lista">${ts.map((p, i) => `<button class="nv-linha linhabotao aj-linha" data-a="timerEditar" data-i="${i}"><span class="timer-mini tipo-${p.tipo}">${iconeTimer(p.tipo)}</span><span class="nv-linha-texto">${esc(p.nome)}<br><span class="nv-linha-valor">${durTimer(p.min)}${p.tipo === 'cozinha' ? ' · no fogo: toca até tirar' : ' · avisa e deixa estender'}</span></span>${SETA}</button>`).join('')}</div>
    <button class="nv-btn nv-btn-secundario" data-a="timerEditar" data-i="novo">+ Novo timer</button>
    ${ap.length ? `<span class="nv-rotulo">O app aprendeu</span><p class="t-legenda muted u-m-0">Tu usou esses em dias diferentes. Fixa pra ficar na lista, ou esquece.</p><div class="nv-lista">${ap.map((x) => `<div class="nv-linha aj-linha"><span class="timer-mini tipo-${x.tipo}">${iconeTimer(x.tipo)}</span><span class="nv-linha-texto">${esc(x.nome)}<br><span class="nv-linha-valor">${durTimer(x.min)} · em ${x.dias.size} dias</span></span><span class="linha u-gap-3"><button class="link" data-a="timerFixar" data-n="${esc(x.nome)}" data-tipo="${esc(x.tipo)}" data-min="${x.min}">fixar</button><button class="link-quieto" data-a="timerEsquecer" data-n="${esc(x.nome)}">esquecer</button></span></div>`).join('')}</div>` : ''}`;
}
function vKitEd() {
  const id = V.kitEd, novo = id === 'novo', k = novo ? { nome: '', area: 'casa', itens: [] } : S.cfg.kits[id]; if (!k) { V.kitEd = null; return ''; }
  const r = V.kitRasc || (V.kitRasc = { nome: k.nome, area: k.area || 'casa', itens: k.itens.slice() }), us = novo ? [] : kitUsadoEm(id);
  return `<div class="veu nv-veu" data-a="kitEdFechar"><form class="folha nv-folha area-${esc(r.area)} kit-ed folha-rola" data-form="kitEd" role="dialog" aria-label="${novo ? 'Novo kit' : esc(k.nome)}">
    <div class="entre"><span class="nv-rotulo">${novo ? 'Novo kit' : 'Kit'}</span><button type="button" class="link" data-a="kitEdFechar">Fechar</button></div>
    <label class="rot" for="ke-nome">Nome</label><input class="campo" id="ke-nome" value="${esc(r.nome)}" placeholder="Ex.: Kit praia" autocomplete="off" required>
    <span class="rot">Área (a cor vem dela)</span><div class="ke-areas" role="radiogroup" aria-label="Área">${(S.cfg.areas || []).map((a) => `<button type="button" class="nv-chip is-escolha area-${esc(a.id)} ${r.area === a.id ? 'is-selecionado' : 'is-filtro'}" role="radio" aria-checked="${r.area === a.id}" data-a="kitEdArea" data-v="${esc(a.id)}"><span class="ponto"></span>${esc(a.nome)}</button>`).join('')}</div>
    <span class="rot">O que vai nele</span><ol class="ke-itens">${r.itens.map((n, i) => `<li><span class="u-flex1">${esc(n)}</span>${i ? `<button type="button" class="link-quieto" data-a="kitEdSobe" data-i="${i}" aria-label="Subir ${esc(n)}">↑</button>` : ''}<button type="button" class="link" data-a="kitEdTira" data-i="${i}" aria-label="Tirar ${esc(n)}">tirar</button></li>`).join('') || '<li class="muted">nada ainda</li>'}</ol>
    <div class="linha u-gap-2"><label class="sr" for="ke-item">Novo item</label><input class="campo" id="ke-item" placeholder="Novo item" autocomplete="off"><button type="button" class="nv-btn nv-btn-quieto" data-a="kitEdPoe">+ Pôr</button></div>
    ${us.length ? `<p class="t-legenda muted u-m-0">Aparece em: ${esc(us.join(', '))}</p>` : ''}
    <button class="nv-btn nv-btn-principal" type="submit">${novo ? 'Criar kit' : 'Salvar'}</button>
    ${novo ? '' : `<button class="nv-folha-apagar" type="button" data-a="kitApagar" data-v="${esc(id)}">Apagar este kit</button>`}</form></div>`;
}
function vAreas() {
  const ls = S.cfg.areas || [];
  return `${topo('Cada uma é uma cor de lã', 'Áreas')}
    <p class="t-corpo muted u-m-0">Toda tarefa mora numa área, e a semana se enrola com a cor de cada uma. Pausar uma área tira tudo dela do dia até a data que tu escolher.</p>
    <div class="nv-lista ar-lista">${ls.map((a) => { const n = usoDaArea(a.id), pz = pausaTxt(a);
      return `<button class="nv-linha linhabotao area-${a.id} ar-linha ${pz ? 'is-pausada' : ''} ${n ? '' : 'is-vazia'}" data-a="areaEd" data-v="${esc(a.id)}"><span class="ar-novelo">${Novelo.novelo({ tam: 1.25, parado: true })}</span><span class="nv-linha-texto"><span class="ar-nome">${esc(a.nome)}<span class="ar-ic" aria-hidden="true">${iconeArea(a.id)}</span></span><br><span class="nv-linha-valor">${pz ? `<b class="ar-pausa">${pz}</b> · ` : ''}${n ? n + (n === 1 ? ' coisa' : ' coisas') : 'nada por enquanto'}${a.trabalho ? ' · conta como trabalho' : ''}</span></span>${SETA}</button>`; }).join('')}</div>
    <button class="nv-btn nv-btn-secundario" data-a="areaEd" data-v="nova">+ Nova área</button>`;
}
function vAreaEd() {
  const id = V.areaEd, nova = id === 'nova', a = nova ? { id: '', nome: '', cor: corLivre() } : areaDe(id); if (!a) return '';
  const rasc = V.areaRasc || {}, cor = rasc.cor || a.cor, ic = rasc.icone !== undefined ? rasc.icone : a.icone || '', pz = pausaTxt(a), n = nova ? 0 : usoDaArea(a.id);
  const amanha = dataIso(M.inicioDoDia(agora()) + 7 * DIA), donos = {}; (S.cfg.areas || []).forEach((x) => { if (x.id !== a.id) donos[corOk(x.cor)] = x; });
  const LW = Math.min(560, ($('tela') && $('tela').clientWidth) || 412), yf = (v) => 8 + 22 * 4 * (v / LW) * (1 - v / LW); let fio = ''; for (let v = -8; v <= LW + 8; v += 14) fio += (fio ? 'L' : 'M') + v + ' ' + yf(v).toFixed(1);
  return `<div class="veu nv-veu" data-a="areaFechar"><form class="folha nv-folha area-ed area-${esc(a.id || 'x')} folha-rola" data-form="area" role="dialog" aria-label="${nova ? 'Nova área' : 'Área ' + esc(a.nome)}">
    <div class="entre"><span class="nv-rotulo">${nova ? 'Nova área' : 'Área'}</span><button type="button" class="link" data-a="areaFechar">Fechar</button></div>
    <div class="rt-linha tc-linha rc-linha ar-foto" aria-hidden="true"><svg>${Novelo.la('vem', fio)}</svg><span class="rt-foto" style="--area:var(--cor-${corOk(cor)});left:50%;top:${(yf(LW / 2) + 7).toFixed(1)}px"><i class="vr-prend"></i><span class="vr-emo">${ic || AREA_SVG[a.id] || iconeArea(a.id)}</span><small class="nv-num">8h</small><em><b>${esc((rasc.nome !== undefined ? rasc.nome : a.nome) || 'tua área')}</b></em></span></div>
    <label class="rot" for="ar-nome">Nome</label><input class="campo" id="ar-nome" value="${esc(rasc.nome !== undefined ? rasc.nome : a.nome)}" placeholder="Ex.: Escola" autocomplete="off" required>
    <span class="rot">Cor da lã</span><div class="ar-cores" role="radiogroup" aria-label="Cor">${PALETA.map(([k, n]) => { const de = donos[k]; return `<button type="button" class="ar-cor ${cor === k ? 'is-sel' : ''}" style="--c:var(--cor-${k})" data-a="areaCor" data-v="${k}" role="radio" aria-checked="${cor === k}" aria-label="${n}${de ? ', ' + esc(de.nome) + ' já usa' : ''}">${Novelo.novelo({ tamanho: 'sm', parado: true })}${de ? `<span class="ar-usada" aria-hidden="true">${iconeArea(de.id)}</span>` : ''}</button>`; }).join('')}</div>
    <p class="nv-fala muted ar-diz">${(PALETA.find((x) => x[0] === cor) || ['', ''])[1].toLowerCase()}${donos[cor] ? '. ' + esc(donos[cor].nome) + ' já usa essa' : ''}</p>
    <span class="rot">Ícone no fio</span><div class="ar-icones" role="radiogroup" aria-label="Ícone">${(AREA_SVG[a.id] ? [''] : []).concat(ic && !ICONES_AREA.includes(ic) ? [ic] : [], ICONES_AREA).map((e) => `<button type="button" class="ar-icone ${ic === e ? 'is-sel' : ''}" data-a="areaIcone" data-v="${e}" role="radio" aria-checked="${ic === e}" aria-label="${e || 'Ícone padrão'}">${e || AREA_SVG[a.id]}</button>`).join('')}<button type="button" class="ar-icone ar-todos" data-a="areaEmoji" aria-label="Ver todos os emojis">+</button></div>
    <input type="checkbox" id="ar-trab" class="sr" ${(rasc.trabalho !== undefined ? rasc.trabalho : a.trabalho) ? 'checked' : ''}><label for="ar-trab" class="opcao">Conta como trabalho (no horário de trabalho, as Pontas sugerem só dessa área)</label>
    <button class="nv-btn nv-btn-principal" type="submit">${nova ? 'Criar área' : 'Salvar'}</button>
    ${nova ? '' : `<div class="ar-pausa-box"><span class="rot">Pausar (férias)</span>
      ${pz ? `<p class="t-corpo u-mt-0 u-mr-0 u-mb-2 u-ml-0"><b>${esc(a.nome)}</b> tá ${pz}. Tudo dela volta sozinho no dia seguinte.</p><button type="button" class="nv-btn nv-btn-secundario" data-a="areaDespausa">Tirar a pausa agora</button>`
      : `<p class="t-legenda muted u-mt-0 u-mr-0 u-mb-2 u-ml-0">Some do dia: rotina, início e fim, avisos e kits ligados. Nada conta como deixado.</p><label class="rot" for="ar-ate">Até (último dia de pausa)</label><input class="campo" type="date" id="ar-ate" value="${amanha}"><button type="button" class="nv-btn nv-btn-secundario" data-a="areaPausar">Pausar até essa data</button>`}</div>
      ${n ? `<div class="ar-pausa-box ar-junta"><span class="rot">Apagar esta área</span><p class="t-legenda muted u-mt-0 u-mr-0 u-mb-2 u-ml-0">${n === 1 ? 'Tem 1 coisa' : 'Tem ' + n + ' coisas'} nela. Toca pra onde ${n === 1 ? 'vai' : 'vão'}, e a área sai:</p><div class="ke-areas">${(S.cfg.areas || []).filter((x) => x.id !== a.id).map((x) => `<button type="button" class="nv-chip is-escolha is-filtro area-${esc(x.id)}" data-a="areaJunta" data-v="${esc(x.id)}"><span class="ponto"></span>${esc(x.nome)}</button>`).join('')}</div></div>` : `<button type="button" class="link link-perigo u-self-centro" data-a="areaApagar">Apagar área</button>`}`}
  </form></div>`;
}
// A rotina em miniatura: as primeiras fotos de cada dia, no fio. Toca e cai na Agenda, em "Toda semana".
function vVoceRotina() {
  const ids = new Set(), dias = [1, 2, 3, 4, 5, 6, 0].map((d) => { const l = rotItens(d).filter((x) => !x.off && !x.guarda); l.forEach((x) => ids.add(x.id.replace(/-volta$/, ''))); return { d, l }; }), n = ids.size;
  return `<button class="bloco voce-semana voce-rotina u-col u-gap-2" data-a="aba" data-v="semana" aria-label="Tua rotina: ${n ? n + (n === 1 ? ' coisa se repete' : ' coisas se repetem') : 'nada ainda'}. Abrir"><span class="entre"><span class="nv-rotulo">Tua rotina</span><span class="voce-ver">montar ›</span></span>
      <span class="vt-dias" aria-hidden="true"><svg viewBox="0 0 400 14" preserveAspectRatio="none">${Novelo.la('vem', 'M-6 3Q200 13 406 3')}</svg>${dias.map(({ d, l }) => `<span class="vt-dia"><span class="vt-fotos">${l.slice(0, 3).map((x) => `<i class="area-${esc(x.area || 'pessoal')}">${pegaEmoji(x.tit) || iconeArea(x.area)}</i>`).join('')}</span><small>${DIA_CURTO[d]}</small><b class="nv-num">${l.length || ''}</b></span>`).join('')}</span>
      <span class="nv-fala t-corpo">${n ? (n === 1 ? 'uma coisa se repete.' : n + ' coisas se repetem.') + ' é daqui que sai a tua agenda.' : 'nada se repete ainda. é daqui que sai a tua agenda.'}</span></button>`;
}
function vVoce() {
  const t = agora(), hoje = M.inicioDoDia(t), ms = M.missoes(S.eventos, t).filter((m) => !m.completa), d = new Date(t);
  const dia = M.NOME_DIA[d.getDay()].toLowerCase() + ' · ' + String(M.NOME_MODELO[M.modeloDe(S.eventos, t)] || '').toLowerCase();
  // Tua semana: os novelos (sem número) e a frase de amigo
  const r = M.revisao(S.eventos, t), hojeK = (d.getDay() + 6) % 7, letras = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
  const sem = (r.porDia || []).map((n, k) => ({ rotulo: letras[k], n, hoje: k === hojeK, futuro: k > hojeK }));
  // O que vem: o dia mais perto do horizonte, com tudo o que tem nele
  const adi = hzAdiante(t), d0 = adi.length ? hzDiaDe(adi[0]) : null, doDia = adi.filter((l) => hzDiaDe(l) === d0);
  const hzTxt = adi.length ? hzFalta(adi[0], hoje) + ': ' + doDia.slice(0, 3).map((l) => l.texto).join(', ') : 'nada chegando ainda';
  const areas = (S.cfg.areas || []), pausadas = areas.filter((a) => pausaTxt(a));
  const linha = (aba, nome, valor) => `<button class="nv-linha linhabotao" data-a="aba" data-v="${aba}"><span class="nv-linha-texto">${nome}</span><span class="nv-linha-valor">${valor}</span>${SETA}</button>`;
  const novRoxo = `<span class="voce-ico is-roxo">${Novelo.novelo({ parado: true })}</span>`;
  const icoHz = '<span class="voce-ico" aria-hidden="true"><svg viewBox="0 0 16 32"><path d="M8 2 L8 30" class="vi-fio"/><circle cx="8" cy="9" r="4" class="vi-hoje"/><circle cx="8" cy="22" r="4.2" class="vi-no"/></svg></span>';
  const linha2 = (aba, ico, nome, sub) => `<button class="nv-linha linhabotao voce-linha2" data-a="aba" data-v="${aba}">${ico}<span class="nv-linha-texto"><span class="voce-nome">${nome}</span><span class="voce-sub">${sub}</span></span>${SETA}</button>`;
  const ENGRENAGEM = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/></svg>';
  return `<div class="entre voce-topo"><div class="linha u-gap-3"><button class="av-pegar av-papel ${S.cfg.foto ? 'tem-foto' : ''}" data-a="fotoEscolher" aria-label="${S.cfg.foto ? 'Trocar tua foto' : 'Pôr tua foto'}">${rostoAv()}<span class="av-cam" aria-hidden="true">📷</span></button><div><h1 class="t-display u-m-0">${esc(S.cfg.nome || 'Você')}</h1><p class="t-corpo muted u-m-0">${esc(dia)}</p></div></div><button class="nv-avatar is-pequeno engrenagem" data-a="aba" data-v="ajustes" aria-label="Ajustes: tema, avisos, voz, nome">${ENGRENAGEM}</button></div>
    <button class="bloco voce-semana u-col u-gap-2" data-a="aba" data-v="revisao" aria-label="Tua semana: abrir"><span class="entre"><span class="nv-rotulo">Tua semana</span><span class="voce-ver">ver ›</span></span>
      ${sem.length ? Novelo.semana(sem) : ''}<span class="nv-fala t-corpo">${esc(resumoCarinhoso(r, semanaAberta(t)))}</span></button>
    ${vVoceRotina()}
    <span class="nv-rotulo">Pra frente</span><nav class="nv-lista" aria-label="Pra frente">
      ${linha2('planejamento', icoHz, 'O que vem', esc(hzTxt))}
      ${linha2('metas', novRoxo, 'Metas', ms.length ? esc(ms.slice(0, 3).map((m) => Novelo.falaBaixa(m.nome)).join(', ')) : 'nenhuma ainda')}
      ${S.discreto ? linha('radar', 'Cesto', 'esperando um lugar, sem pressa') : ''}</nav>
    <span class="nv-rotulo">Como teu dia é montado</span><nav class="nv-lista" aria-label="Como teu dia é montado">
      ${linha('areas', 'Áreas', `<span class="voce-areas">${areas.map((a) => `<span class="area-${esc(a.id)}" title="${esc(a.nome)}"><span class="ponto"></span></span>`).join('')}</span>${pausadas.length ? ' ' + esc(pausadas.length === 1 ? pausadas[0].nome + ' de pausa' : pausadas.length + ' de pausa') : ''}`)}
      ${linha('ajudar', 'Pra ajudar', 'kits e timers')}</nav>
    <div class="voce-pe">
      <button class="bloco voce-pe-cartao" data-a="aba" data-v="resumo"><span class="t-corpo">Resumo pra terapia</span><span class="t-legenda muted">só o que escolher</span></button>
      ${S.discreto ? `<button class="bloco voce-pe-cartao" data-a="aba" data-v="registro"><span class="t-corpo">Registro</span><span class="t-legenda muted">só tu vê</span></button>` : ''}</div>`;
}
// ---------- Pontas soltas ----------
// O que foi anotado sem data. Um jeito só de ver (lista por área, como a Agenda); o que cabe no tempo livre de agora ganha contorno.
const vRadar = () => vPontas();
function desdePonta(c) { const m = M.validos(S.eventos).filter((e) => e.t === 'captura.mantida' && e.cid === c.cid).pop(); return Math.max(c.em, m ? m.em : 0); }
// Próximo tempo livre de hoje que cabe a ponta (respeita o contexto: dentro da janela presencial só entra o que é dela).
function proximoLivre(t, dur, area) {
  const passo = 5 * MIN, fimDia = M.inicioDoDia(t) + 22 * 60 * MIN, d = dur * MIN;
  const ocupado = M.itensDoDia(S.eventos, t).filter((x) => x.k === 'ancora' || (x.estado !== 'feito' && x.estado !== 'deixado')).map((x) => [x.ms - (x.k === 'ancora' ? (x.desloc || 0) * MIN : 0), x.ms + (x.dur || 10) * MIN]);
  const cands = [Math.ceil((t + 5 * MIN) / passo) * passo].concat(ocupado.map((o) => Math.ceil(o[1] / passo) * passo)).filter((s) => s > t).sort((a, b) => a - b);
  for (const s of cands) {
    if (s + d > fimDia) break;
    if (!cabeNoContexto(area, contextoAgora(t, s))) continue;
    if (!ocupado.some((o) => o[0] < s + d && o[1] > s)) return s;
  }
  return null;
}
// Um fio só, em zigue-zague: vai, faz a curva na beira e volta. r = fileira; so = só uma plaquinha nela; fim = última.
const laFila = (r, fim, so) => { const ida = r % 2 === 0, x = (v) => (ida ? v : 100 - v), a = r === 0 ? 1 : 6, z = fim && so && ida ? 58 : 94;
  return `<svg class="pt-la" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${Novelo.la('vem', `M${x(a)} 0 C ${x(a + 10)} 0, ${x(24)} 3.4, ${x(z / 2 + 3)} 1.2 S ${x(z - 12)} 0, ${x(z)} 0` + (fim ? '' : ` C ${x(103.5)} 0, ${x(103.5)} 100, ${x(94)} 100`))}</svg>`; };
// Volta pro cesto: perde o dia e a hora, guarda todo o resto (tempo, porquê, kit). Se tinha sido puxada pra hoje, solta também.
function praOCesto(cid, t) { const c = M.capturas(S.eventos, t).find((x) => x.cid === cid); if (!c) return; const pux = M.validos(S.eventos).filter((e) => e.t === 'captura.puxada' && e.cid === cid && M.chaveDia(e.em) === M.chaveDia(t)).map((e) => e.id);
  agir('Voltou pro cesto: ' + tiraEmoji(c.titulo) + '.', 'Desfazer', () => { if (pux.length) V.grupo.push(anular(pux)); emitir('captura.editada', { cid, titulo: c.titulo, area: c.area, prazo: null, hora: null }); }); }
// A foto voa de um lugar pro outro (do cartão pro cesto, do cesto pro varal)
function ctVoa(el, alvo) { if (!el || vrQuieto() || !el.animate) return; const b = el.getBoundingClientRect(), c = el.cloneNode(true); c.removeAttribute('id'); c.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id')); c.className += ' pd-voa'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px;overflow:hidden`; document.body.append(c);
  setTimeout(() => { const q = document.querySelector(alvo), r = q ? q.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight, width: 0, height: 0 }, a = c.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${r.left + r.width / 2 - b.left - b.width / 2}px,${r.top + r.height / 2 - b.top - b.height / 2}px) scale(${Math.min(1, 46 / b.width)}) rotate(9deg)`, opacity: 0.85 }], { duration: 480, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' }); const fim = () => { if (!c.isConnected) return; c.remove(); rtAnima(q, [{ scale: 1 }, { scale: 1.18 }, { scale: 1 }], { duration: 320, easing: 'ease-out' }); }; a.onfinish = fim; setTimeout(fim, 650); }, 20); }
function vPontas() {
  const t = agora(), todas = M.capturas(S.eventos, t).filter((c) => M.noRadar(c, t)), dur = (c) => (c.x && c.x.dur) || 15, sabe = (c) => !!(c.x && c.x.dur && (c.x.dur !== 15 || c.x.durDita)); // 15 min é o padrão da ficha: só vira número se a pessoa disse
  const dias = (c) => Math.max(0, Math.round((M.inicioDoDia(t) - M.inicioDoDia(desdePonta(c))) / DIA));
  // Cabe agora: o tempo livre de agora até a próxima coisa do dia
  const v = M.agoraEProximo(S.eventos, t); let livre = 0, ateNome = '', ateMs = 0;
  if (!v.agora) { const prox = M.itensDoDia(S.eventos, t).filter((x) => (x.k === 'ancora' || x.estado === 'pendente') && (x.k === 'ancora' ? x.ms - (x.desloc || 0) * MIN : x.ms) > t).sort((a, b) => a.ms - b.ms)[0];
    const bl = M.blocoDeAgora(t), fimBl = M.inicioDoDia(t) + M.hm(bl.ate === '24:00' ? '23:59' : bl.ate) * MIN, ate = prox ? (prox.k === 'ancora' ? prox.ms - (prox.desloc || 0) * MIN - 5 * MIN : prox.ms) : fimBl;
    livre = Math.floor((ate - t) / MIN); ateMs = ate; ateNome = prox ? (prox.titulo || prox.nome || '').toLowerCase() : 'o fim do bloco'; }
  const baixa = M.energia(S.eventos, t) === 'baixa', ctx = contextoAgora(t);
  if (ctx.respiro && !livre) { livre = Math.min(ctx.curtoMax, Math.floor((ctx.ateMs - t) / MIN)); ateMs = ctx.ateMs; ateNome = 'o fim do ' + Novelo.falaBaixa(ctx.respiro.titulo); } // respiro: um tempinho curto pra coisa pessoal
  const lug = lugarDeAgora(t), cabe = (c) => cabeNoVao({ titulo: c.titulo, area: c.area, dur: (c.x || {}).dur, durDita: (c.x || {}).durDita }, livre, lug, t);
  const nCabe = todas.filter(cabe).length;
  const ars = [...new Set(todas.map((c) => c.area).filter((a) => AREAS[a]))];
  const filtro = ars.length > 1 && (todas.length > 8 || V.miraArea) ? `<div class="liga-chips ag-filtro" role="group" aria-label="Filtrar por área">${[['', 'Tudo']].concat(ars.map((a) => [a, AREAS[a]])).map(([k, n]) => `<button class="nv-chip is-escolha ${(V.miraArea || '') === k ? 'is-selecionado' : 'is-filtro'} ${k ? 'area-' + k : ''}" aria-pressed="${(V.miraArea || '') === k}" data-a="miraArea" data-v="${k}">${k ? '<span class="ponto"></span> ' : ''}${n}</button>`).join('')}</div>` : '';
  const vis = todas.filter((c) => !V.miraArea || c.area === V.miraArea);
  // Sem data à vista (TDAH: idade da ponta vira cobrança). O nome sai limpo; o "(Viagem)" que veio da migração vira etiqueta.
  const parte = (c) => { const m = String(c.titulo).match(/^(.*?)\s*\(([^()]{1,24})\)\s*$/); return m ? { nome: m[1], de: m[2] } : { nome: c.titulo, de: '' }; };
  const sub = (c) => { const pt = parte(c); return [c.deQuem ? esc(c.deQuem) + ' pediu' : '', pt.de ? esc(pt.de) : AREAS[c.area] ? esc(AREAS[c.area]) : ''].filter(Boolean).join(' · '); };
  // O volante da tela: a ponta que cabe agora (ou a mais curta). "Outra" gira entre as candidatas.
  const cands = (nCabe ? vis.filter(cabe) : vis.filter((c) => !M.areaPausada(c.area, t))).sort((a, b) => a.em - b.em);
  const ix = cands.length ? (V.ptIdx || 0) % cands.length : 0, hero = cands[ix] || null;
  // Ainda importa? Uma só, no máximo uma vez por dia, sem dizer há quanto tempo.
  let jaPerguntou = false; try { jaPerguntou = mget('fio.importa') === M.chaveDia(t); } catch (e) {}
  const velhas = todas.filter((c) => dias(c) >= 14 && (!hero || c.cid !== hero.cid)), imp = !jaPerguntou && velhas.length ? velhas[Math.floor(t / DIA) % velhas.length] : null;
  const resto = vis.filter((c) => (!hero || c.cid !== hero.cid)).sort((a, b) => a.em - b.em);
  // As fotos dentro do cesto: as novas por cima, as antigas no fundo. A ordem já diz quem espera há mais tempo, sem número nem cobrança.
  const acende = new Set(nCabe ? cands.filter((c) => !hero || c.cid !== hero.cid).slice(0, 3).map((c) => c.cid) : []), W = ($('tela') && $('tela').clientWidth) || 412, POR = Math.max(3, Math.min(8, Math.floor((W - 40) / 86))), TORTO = [-4, 3, -2, 5, 2, -5, 4, -3]; // cabe quase tudo? acende só três: luz em tudo não ajuda a escolher
  const emoC = (c) => pegaEmoji(c.titulo) || iconeArea(c.area), nomeC = (c) => semEmo(parte(c).nome);
  const nova = V.ctNova; V.ctNova = null; const foto = (c, k) => `<div class="pt ${acende.has(c.cid) ? 'is-cabe' : ''} ${nova === c.cid ? 'caiu' : ''} ${k < POR ? 'is-cima' : ''}" data-c="${esc(c.cid)}" style="--torto:${TORTO[k % 8]}deg"><button class="pt-btn ct-foto area-${c.area}" data-a="pontaAbrir" data-c="${esc(c.cid)}" aria-label="${esc(nomeC(c))}${acende.has(c.cid) ? ', cabe hoje' : ''}. Toca pra ver, segura pra pendurar num dia"><span class="ct-papel"><span class="vr-emo">${emoC(c)}</span></span><span class="pt-tit">${esc(nomeC(c))}</span>${acende.has(c.cid) ? '<span class="pt-cabe">cabe hoje</span>' : c.deQuem ? `<span class="ct-sub">${esc(c.deQuem)} pediu</span>` : ''}</button></div>`;
  const vHero = hero ? `<div class="ct-vez"><svg id="ctFio" aria-hidden="true">${Novelo.la('vem', `M-6 12C${W * 0.18} 25,${W * 0.3} 29,${W / 2} 30S${W * 0.82} 25,${W + 6} 12`)}</svg><article class="pt-hero area-${hero.area} ${nCabe ? 'is-cabe' : ''} ${V.ptAnda ? 'anda-' + V.ptAnda : ''}" aria-label="Foto da vez: ${esc(nomeC(hero))}"><i class="vr-prend e" aria-hidden="true"></i><i class="vr-prend d" aria-hidden="true"></i>
      <button class="pt-hero-abre" data-a="pontaAbrir" data-c="${esc(hero.cid)}" aria-label="${esc(nomeC(hero))}. Abrir"><span class="ct-im"><span class="vr-emo">${emoC(hero)}</span></span><span class="ct-txt"><span class="pt-hero-chip">${nCabe ? 'hoje · tempo livre até ' + hFala(ateMs) : cands.length < 2 ? 'a foto da vez' : ix ? 'essa também tá esperando' : 'tá esperando há mais tempo'}</span><span class="cartao-tit">${esc(nomeC(hero))}</span><span class="ct-sub">${sub(hero)}</span></span></button>
      <div class="acoes-cartao">${acoesDaFoto(pontaComoPasso(hero), t, {}, { hero: true })}${cands.length > 1 && !(V.resp && V.resp.pid === 'cap-' + hero.cid) ? '<button type="button" class="link u-self-centro" data-a="ptOutra">outra foto</button>' : ''}</div></article></div>` : '';
  const vImp = imp ? `<div class="pt-importa"><i class="vr-prend" aria-hidden="true"></i><span><b>${esc(nomeC(imp))}</b> ainda importa?</span><div><button class="nv-btn nv-btn-secundario" data-a="manter" data-c="${esc(imp.cid)}">Sim</button><button class="nv-btn nv-btn-quieto" data-a="soltar" data-c="${esc(imp.cid)}">Soltar</button></div></div>` : '';
  const dentro = resto.slice().sort((a, b) => desdePonta(b) - desdePonta(a));
  const cesto = `<section class="ct-cesto" aria-label="No cesto"><svg class="ct-alca" viewBox="0 0 400 70" preserveAspectRatio="none" aria-hidden="true"><path d="M70 70C76 4 324 4 330 70"/></svg><div class="ct-borda" aria-hidden="true"></div><div class="ct-corpo ${dentro.length ? '' : 'is-vazio'}">${dentro.length ? `<div class="pt-lista" style="--por:${POR}">${dentro.map(foto).join('')}</div>` : `<p class="nv-fala u-m-0">${todas.length ? (vis.length ? 'só tinha essa no cesto.' : 'nada dessa área no cesto.') : 'cesto vazio. toca no + e joga aqui o que tu precisa fazer uma hora.'}</p>`}</div></section>`;
  return `<div class="entre topo-tela"><h1 class="t-display u-m-0">Cesto</h1>${avatar()}</div>
    <p class="hz-sub">o que tu precisa fazer uma hora. sem pressa.</p>
    ${filtro}${vHero}${vImp}${cesto}${dentro.length ? '<p class="nv-fala ct-dica">segura uma foto e leva pro dia. mudou de ideia, ela volta pra cá.</p>' : ''}`;
}
// O que dá pra levar pra outro dia no Horizonte. Lembrete e tarefa de um dia só mudam de data; o que vem de outro lugar ou se repete diz onde muda.
function hzAlvo(kid) { const t = agora(), i = kid.indexOf('|'), k = kid.slice(0, i), id = kid.slice(i + 1), c = id.startsWith('cap-') ? M.capturas(S.eventos, t).find((x) => 'cap-' + x.cid === id) : null;
  if (k === 'compromisso') return { nao: 'Essa vem da agenda do celular. Muda por lá.' }; if (k === 'volta') return { nao: 'Essa tá recolhida. Toca pra mudar o dia da volta.' };
  if (c) return { area: c.area, dia: c.prazo === null ? null : hzDiaDe({ data: c.prazo }), poe: (dia, q) => { const passou = dia === M.inicioDoDia(t) && c.hora && M.hm(c.hora) * MIN + dia <= t, l = dia === M.inicioDoDia(t) && (passou || !c.hora) ? proximoLivre(t, (c.x && c.x.dur) || 15, c.area) : null, hora = l ? hhmm(l) : passou ? null : c.hora || null;
    agir(semEmo(c.titulo) + ' foi pra ' + q + (hora ? ', às ' + hTxt(hora) : '') + '.', 'Desfazer', () => emitir('captura.editada', { cid: c.cid, titulo: c.titulo, area: c.area, prazo: dia, hora, ate: false })); } };
  const lista = k === 'lembrete' ? 'lembretes' : k === 'evento' ? 'horizonte' : k === 'saida' ? 'ancoras' : 'passos', o = (S.cfg[lista] || []).find((x) => x.id === id); if (!o) return { nao: 'Não achei essa.' };
  if (!o.data) return { nao: o.dias ? 'Essa se repete toda semana. Toca pra mudar os dias.' : 'Essa ainda não tem dia. Toca pra ver.' };
  return { area: o.area, dia: hzDiaDe(o), poe: (dia, q) => mudarCfg(semEmo(o.texto || o.titulo || o.nome) + ' foi pra ' + q + '.', () => { (S.cfg[lista].find((x) => x.id === id) || o).data = dia + (o.data - hzDiaDe(o)); }) }; }
// Segurar uma foto do cesto (ou do Horizonte): aparece o fio dos próximos 7 dias em cima. Soltou num dia, pendurou.
let CT = null;
document.addEventListener('pointerdown', (ev) => { const m = ev.target.closest('.ct-foto, #hz-fio .hz-no'); if (!m || /^feriado/.test(m.dataset.hz || '') || ev.button > 0 || CT) return; CT = { m, cid: m.dataset.c, hz: m.dataset.hz || '', x: ev.clientX, y: ev.clientY, on: false }; CT.timer = setTimeout(ctPega, ev.pointerType === 'mouse' ? 180 : 280); }, true);
function ctPega() { const r = CT; if (!r) return; if (r.hz && !(r.alvo = hzAlvo(r.hz)).poe) { vibrar([8, 40, 8]); aviso(r.alvo.nao); r.mudo = true; return; } const t = agora(), h = M.inicioDoDia(t); r.on = true; V.arrastando = true; vibrar(16);
  const d = document.createElement('div'); d.className = 'ct-dias'; d.setAttribute('aria-hidden', 'true'); d.innerHTML = Array.from({ length: 7 }, (_, k) => { const x = new Date(h + k * DIA + 12 * 60 * MIN); return `<span data-dia="${M.inicioDoDia(x.getTime())}"><i class="vr-prend"></i>${k === 0 ? 'hoje' : k === 1 ? 'amanhã' : DIA_CURTO[x.getDay()]}<b>${x.getDate()}</b></span>`; }).join(''); document.body.append(d); r.dias = d;
  const c = r.hz ? document.createElement('span') : r.m.querySelector('.ct-papel').cloneNode(true); if (r.hz) { c.className = 'ct-papel' + (r.m.classList.contains('is-lembra') ? ' is-lembra' : ''); c.append(r.m.querySelector('.vr-emo').cloneNode(true)); } c.className += ' rt-pega ct-pega area-' + (r.m.className.match(/area-(\S+)/) || [])[1]; r.b = document.createElement('strong'); c.append(r.b); document.body.append(c); r.c = c; r.m.classList.add('some'); ctLeva(); }
function ctLeva() { const r = CT; r.c.style.transform = `translate(${r.x - 26}px,${r.y - 60}px) rotate(-4deg) scale(1.22)`; const y = r.y - 20, el = document.elementFromPoint(r.x, r.y), d = (el && el.closest('.ct-dias [data-dia]')) || [...r.dias.children].find((q) => { const b = q.getBoundingClientRect(); return r.x >= b.left && r.x < b.right && y < b.bottom; }) || null, ms = d ? +d.dataset.dia : null;
  if (ms !== r.dia) { if (r.dia !== undefined && ms) vibrar(6); r.dia = ms; [...r.dias.children].forEach((q) => q.classList.toggle('sobre', q === d)); const hoje = M.inicioDoDia(agora()); r.b.textContent = ms === null ? 'leva pra um dia' : ms === hoje ? 'hoje' : ms === hoje + DIA ? 'amanhã' : DIA_CURTO[new Date(ms).getDay()] + ', dia ' + new Date(ms).getDate(); }
  const lb = r.b.offsetWidth * 0.61; r.b.style.translate = Math.max(lb + 8 - r.x, Math.min(0, window.innerWidth - 8 - lb - r.x)) / 1.22 + 'px 0'; }
document.addEventListener('pointermove', (ev) => { const r = CT; if (!r) return; if (!r.on) { if (Math.hypot(ev.clientX - r.x, ev.clientY - r.y) > 9) { clearTimeout(r.timer); CT = null; } return; } r.x = ev.clientX; r.y = ev.clientY; ctLeva(); }, true);
document.addEventListener('touchmove', (ev) => { if (CT && CT.on && ev.cancelable) ev.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', (ev) => { if (ev.target.closest('.ct-foto, .hz-no')) ev.preventDefault(); });
function ctSolta(cancela) { const r = CT; if (!r) return; CT = null; clearTimeout(r.timer); if (r.mudo) V.calaAte = Date.now() + 350; if (!r.on) return; V.calaAte = Date.now() + 350; V.arrastando = false; r.m.classList.remove('some'); const c = r.c, some = () => { c.remove(); r.dias.remove(); }, t = agora(), hoje = M.inicioDoDia(t), k = r.hz ? { area: r.alvo.area, hz: r.alvo } : M.capturas(S.eventos, t).find((x) => x.cid === r.cid);
  if (cancela || !r.dia || !k || (k.hz && r.dia === k.hz.dia)) { const b = (r.m.querySelector('.ct-papel') || r.m).getBoundingClientRect(), a = rtAnima(c, [{ transform: c.style.transform }, { transform: `translate(${b.left}px,${b.top}px)` }], { duration: 220, easing: 'ease-out', fill: 'forwards' }); if (a) { a.onfinish = some; setTimeout(some, 300); } else some(); render(true); return; }
  const dur = (k.x && k.x.dur) || 15, l = r.dia === hoje ? proximoLivre(t, dur, k.area) : null, hora = l ? hhmm(l) : null, d = new Date(r.dia); vibrar([10, 40, 14]); const alvo = r.dias.querySelector('.sobre'), b = alvo.getBoundingClientRect(), a = rtAnima(c, [{ transform: c.style.transform }, { transform: `translate(${b.left + b.width / 2 - 26}px,${b.top + 6}px) scale(.5)`, opacity: 0.4 }], { duration: 230, easing: 'ease-in', fill: 'forwards' }); if (a) { a.onfinish = some; setTimeout(some, 320); } else some();
  if (k.hz) { k.hz.poe(r.dia, r.dia === hoje ? 'hoje' : r.dia === hoje + DIA ? 'amanhã' : diaMin(d.getDay()) + ', dia ' + d.getDate()); return; }
  agir('Pendurei: ' + tiraEmoji(k.titulo) + ', ' + (r.dia === hoje ? 'hoje' + (hora ? ' às ' + hTxt(hora) : '') : r.dia === hoje + DIA ? 'amanhã' : DIA_CURTO[d.getDay()] + ', dia ' + d.getDate()) + '.' + (r.dia > hoje ? HZ_ATE_LA : ''), 'Desfazer', () => emitir('captura.editada', { cid: k.cid, titulo: k.titulo, area: k.area, prazo: r.dia, hora, ate: false })); }
document.addEventListener('pointerup', () => ctSolta(false), true); document.addEventListener('pointercancel', () => ctSolta(true), true);
// ===== Gaveta do Quando: o único jeito de mudar quando uma tarefa acontece =====
// Serve pra qualquer tarefa (ponta solta, tarefa de um dia, rotina). Rotina pergunta antes: só hoje ou sempre.
// Ida e volta no Quando: igual rotina; "Sempre" muda a hora/bloco daquela perna na ficha de ida e volta.
function ivComoRot(id) { const r = S.cfg.ancoras.find((x) => x.id === id || x.id + '-volta' === id); if (!r) return null; const volta = id !== r.id, perna = volta ? r.volta : r;
  return perna ? { id, titulo: perna.nome || r.nome, area: r.area || 'familia', dur: perna.dur || 20, bloco: perna.bloco, hora: perna.hora, idaVolta: { raiz: r.id, volta } } : null; }
function quandoAlvo(id) {
  const t = agora(), rot = S.cfg.passos.find((x) => x.id === id) || ivComoRot(id), cid = String(id).startsWith('cap-') ? id.slice(4) : null;
  const c = cid ? M.capturas(S.eventos, t).find((x) => x.cid === cid) : null, hoje = M.passosDoDia(S.eventos, t).find((x) => x.id === id);
  return { id, rot, c, hoje, titulo: (rot && rot.titulo) || (c && c.titulo) || (hoje && hoje.titulo) || 'Tarefa', area: (rot && rot.area) || (c && c.area) || 'pessoal', dur: (rot && rot.dur) || (c && c.x && c.x.dur) || (hoje && hoje.dur) || 15 };
}
// Põe a tarefa num dia (e hora/bloco). Ponta ou tarefa de um dia: muda a data dela. Rotina (só hoje): hoje muda a hora; outro dia: pula hoje e vira tarefa daquele dia.
function quandoPor(a, dia, hora, bloco, txt) {
  const t = agora(), hoje = M.inicioDoDia(t);
  const onde = dia > hoje ? HZ_ATE_LA : '';
  if (a.c) { agir(a.titulo + ': ' + txt + '.' + onde, 'Desfazer', () => emitir('captura.editada', Object.assign({ cid: a.c.cid, titulo: a.c.titulo, area: a.c.area, prazo: dia, hora, ate: false }, bloco ? { bloco } : {}))); return; }
  if (!a.rot) return;
  if (dia === hoje) { agir('Só hoje: ' + a.titulo + ' ' + txt + '.', 'Desfazer', () => emitir('passo.hoje', { dia: M.chaveDia(t), pid: a.id, muda: Object.assign({ bloco: bloco || a.rot.bloco || M.blocoDaHora(t).id }, hora ? { hora } : {}) })); return; }
  const p = a.rot, extra = { dur: p.dur, porque: p.porque, passo: p.passo, par: p.par, timerMin: p.timerMin, kits: p.kits };
  agir('Só hoje: ' + a.titulo + ' vai pra ' + txt + '.' + onde, 'Desfazer', () => { const cid = 'c' + Date.now().toString(36); emitir('passo.deixado', { pid: p.id, motivo: 'mudou', pra: dia, cid }); emitir('captura.criada', Object.assign({ cid, titulo: p.titulo, area: p.area, prazo: dia, hora, extra }, bloco ? { bloco } : {})); });
}
// Bloco de rotina editável (nome e até que horas), como no caderno. Toca no título do bloco pra mudar.
// O bloco é a âncora: começa na primeira tarefa do dia e termina na última. A faixa vem das tarefas, não de um campo.
function vBlocoCab(bl) {
  const bs0 = S.cfg.blocos || [], ib0 = bs0.findIndex((b) => b.id === bl.id), comeca = ib0 > 0 ? bs0[ib0 - 1].ate : iniDia(), termina = bl.ate === '24:00' ? '00:00' : bl.ate;
  const fx = ib0 >= 0 ? hTxt(comeca) + '–' + hTxt(termina === '00:00' ? '0:00' : termina) : '';
  if (V.editBloco !== bl.id) return `<button class="bloco-cab rot-cab" data-m="${M.hm(comeca)}" data-a="editBloco" data-v="${bl.id}" aria-label="${esc(bl.nome)}, ${fx}. Mudar o nome ou o horário"><span class="nv-rotulo">${esc(nomeCurto(bl.nome))}</span><span class="ag-faixa">${fx}</span><span class="rot-lapis" aria-hidden="true">✎</span></button>`;
  const bs = S.cfg.blocos || [];
  return `<form class="bloco bloco-edita u-col u-gap-3" data-form="bloco" data-v="${bl.id}">
    <span class="nv-rotulo">${bl.id === 'novo' ? 'Novo bloco' : 'Editar bloco'}</span>
    <label class="rot" for="bl-nome">Nome</label><input class="campo" id="bl-nome" value="${esc(bl.nome)}" placeholder="Ex.: Rotina da tarde">
    ${bl.id === 'novo' ? `<label class="rot" for="bl-depois">Vem depois de</label><select class="campo" id="bl-depois">${bs.map((b, i) => `<option value="${b.id}" ${i === bs.length - 1 ? 'selected' : ''}>${esc(b.nome)}</option>`).join('')}</select>` : ''}
    <div class="acoes-2"><label class="u-col u-gap-1"><span class="rot">Começa às</span><input class="campo" type="time" id="bl-ini" value="${bl.id === 'novo' ? '' : comeca}"></label><label class="u-col u-gap-1"><span class="rot">Termina às</span><input class="campo" type="time" id="bl-fim" value="${bl.id === 'novo' ? '' : termina}"></label></div>
    <p class="t-legenda muted u-m-0">Os blocos ficam colados: mudou o começo, o bloco de antes termina ali; mudou o fim, o de depois começa ali. Cada tarefa cai no bloco pela hora dela.</p>
    <div class="nv-trio"><button class="nv-btn nv-btn-principal" type="submit">Salvar bloco</button><button class="nv-btn nv-btn-quieto" type="button" data-a="editBloco" data-v="">Cancelar</button>${bl.id !== 'novo' && bs.length > 1 ? `<button class="nv-btn nv-btn-quieto" type="button" data-a="tirarBloco" data-v="${bl.id}">Tirar bloco</button>` : ''}</div>
  </form>`;
}
// Recorrência da tarefa: nos dias do modelo (padrão), em dias escolhidos da semana, ou uma vez só numa data.
const LETRA_D = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'], NOME_D = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
// Conta pra meta: qualquer tarefa pode contar pra uma ou mais metas. Marca aqui, sem sair do editor.
function vMetasDoEditor(p, novo) {
  const ms = (S.cfg.missoes || []).filter((m) => !m.pausada), ligadas = novo ? [] : M.metasDoPasso(p.id).map((m) => m.id);
  if (!ms.length) return `<span class="rot">Conta pra alguma meta?</span><p class="t-legenda muted u-m-0">Nenhuma meta ainda. Cria uma no + e liga depois.</p>`;
  return `<span class="rot">Conta pra alguma meta?</span><div class="liga-chips chips-radio" role="group" aria-label="Metas">${ms.map((m) => `<input type="checkbox" class="sr" name="ed-meta" id="ed-meta-${m.id}" value="${m.id}" ${ligadas.includes(m.id) ? 'checked' : ''}><label for="ed-meta-${m.id}" class="nv-chip is-escolha">◎ ${esc(m.nome)}</label>`).join('')}</div>`;
}
function vRepete(p, novo) { // tudo em campo de formulário: escolher não redesenha a folha, então nada do que você digitou se perde
  const modo = p.dias ? 'dias' : p.data ? 'uma' : 'modelo', dia = V.dia === null ? M.diaSemana(agora()) : V.dia, mod = S.cfg.modeloDoDia[dia], dias = p.dias || [dia];
  const ch = (v, txt) => `<input type="radio" class="sr" name="ed-rep" id="ed-rep-${v}" value="${v}" ${modo === v ? 'checked' : ''}><label for="ed-rep-${v}" class="nv-chip is-escolha">${txt}</label>`;
  return `<div class="repete" data-modo="${modo}"><span class="rot">Repete</span><div class="liga-chips chips-radio" role="radiogroup" aria-label="Repete">${ch('modelo', 'Dias de ' + M.NOME_MODELO[mod])}${ch('dias', 'Dias que eu escolher')}${ch('uma', 'Uma vez só')}</div>
    <div class="rep-dias dias-escolha" role="group" aria-label="Dias">${[1, 2, 3, 4, 5, 6, 0].map((d) => `<label><input type="checkbox" name="ed-dia" value="${d}" ${dias.includes(d) ? 'checked' : ''}><span>${LETRA_D[d]}</span><span class="sr">${NOME_D[d]}</span></label>`).join('')}</div>
    <div class="rep-data"><label class="sr" for="ed-data">Data</label><input class="campo" type="date" id="ed-data" value="${dataIso(p.data || M.inicioDoDia(agora()) + DIA)}"></div></div>`;
}
// ---------- Rotina: o varal que se repete (85) ----------
// Cada bloco é um pedaço de fio com as fotos penduradas na ordem da hora. Tocar abre a foto; segurar leva pra outro dia ou outro lugar do fio.
const diaMin = (d) => M.NOME_DIA[d].toLowerCase(), naDia = (d) => (d === 0 || d === 6 ? 'no ' : 'na ') + diaMin(d), daDia = (d) => (d === 0 || d === 6 ? 'do ' : 'da ') + diaMin(d);
const hMin = (m) => hFala(M.inicioDoDia(agora()) + m * MIN), minHora = (m) => String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), semEmo = (x) => tiraEmoji(x) || String(x);
const rotDiaAtual = () => (V.dia === null ? M.diaSemana(agora()) : V.dia);
const iniDoBloco = (id) => { const bs = S.cfg.blocos || [], i = bs.findIndex((b) => b.id === id); return M.hm(i > 0 ? bs[i - 1].ate : iniDia('06:00')); };
function rotPai(p) { return p && p.rel ? S.cfg.ancoras.find((x) => x.id === p.rel.a.replace(/-volta$/, '')) || null : null; }
// O que tá por trás de uma foto da Rotina: a tarefa, a ida ou a volta de um horário fixo.
function rotAcha(id) {
  const p = S.cfg.passos.find((x) => x.id === id);
  if (p) return { k: 'p', o: p, tit: p.titulo, area: p.area, hora: p.hora || '', fim: '', dias: diasQueExiste(p) || [], junto: p.rel ? rotPai(p) || {} : null, dur: p.dur || 15 };
  const a = S.cfg.ancoras.find((x) => x.id === id || (x.volta && x.id + '-volta' === id)); if (!a) return null; const v = a.id !== id, q = v ? a.volta : a;
  return { k: v ? 'v' : 'a', o: q, raiz: a, tit: q.nome || a.nome, area: a.area, hora: q.hora || '12:00', fim: !v && ehPeriodo(a) ? a.fim || '' : '', dias: q.dias || [], junto: null, dur: q.dur || 20 };
}
function rotPoe(id, muda) { // grava na configuração (chamar dentro de mudarCfg)
  const x = rotAcha(id); if (!x) return; const o = x.o;
  if (muda.dias) { o.dias = muda.dias.slice().sort(); if (x.k === 'p') delete o.modelos; }
  if (muda.hora) { o.hora = muda.hora; if (x.k === 'p') o.bloco = M.blocoDaHora(M.inicioDoDia(agora()) + M.hm(muda.hora) * MIN).id; }
  if (muda.fim) o.fim = muda.fim; if (muda.tit) o[x.k === 'p' ? 'titulo' : 'nome'] = muda.tit;
}
function rotItens(dia) {
  const modelo = S.cfg.modeloDoDia[dia], out = [], base = M.inicioDoDia(agora());
  S.cfg.passos.filter((p) => !p.data && (p.dias ? p.dias.includes(dia) : (p.modelos || []).includes(modelo))).forEach((p) => { const pai = rotPai(p); // de um dia só não se repete: mora na Agenda e no horizonte
    out.push({ k: 'p', id: p.id, m: p.rel || p.hora ? horaDoPasso(p) : iniDoBloco(p.bloco), semHora: !p.rel && !p.hora, tit: p.titulo, area: p.area, dur: p.dur || 15, off: p.ativo === false,
      junto: p.rel ? (pai ? Novelo.falaBaixa(tiraEmoji(pai.nome)) : 'um horário fixo') : '', sub: p.ativo === false ? 'desligada' : p.rel ? Math.abs(p.rel.min) + ' min ' + (p.rel.min < 0 ? 'antes' : 'depois') : !p.hora ? 'sem hora' : '' }); });
  S.cfg.ancoras.filter((a) => !a.data).forEach((a) => {
    const vem = a.dias.includes(dia), volta = !!(a.volta && a.volta.dias.includes(dia)), per = ehPeriodo(a) && a.fim;
    if (vem) out.push({ k: 'a', id: a.id, fixa: true, m: M.hm(a.hora || '12:00'), fim: per ? M.hm(a.fim) : 0, per: !!per, tit: a.nome, area: a.area, dur: a.dur || 20, laco: volta, sub: per ? 'até ' + hTxt(a.fim) : volta ? 'vai e volta' : '' });
    if (volta) out.push({ k: 'v', id: a.id + '-volta', fixa: true, m: M.hm(a.volta.hora || '12:00'), tit: a.volta.nome || a.nome, area: a.area, dur: a.volta.dur || 20, laco: vem, sub: 'volta' }); });
  S.cfg.compromissos.filter((c) => c.dias.includes(dia)).forEach((c) => out.push({ k: 'c', id: 'c-' + (c.id || c.nome), fixa: true, m: M.hm(c.hora || '12:00'), tit: c.nome, area: c.area || 'trabalho', dur: 30, sub: 'do celular' }));
  out.forEach((x) => { const g = x.k === 'c' ? null : rcDe(x.id); if (g) { x.guarda = true; x.sub = rcFala(g); } });
  if (modelo === 'livre') out.forEach((x) => { const r = x.k === 'c' || x.off || x.guarda ? null : rotAcha(x.id); if (r && M.saiNaFolga(r.raiz || r.o)) { x.guarda = true; x.folga = true; x.sub = 'sai na folga'; } }); // dia de folga: o trabalho guarda o lugar, mas não vai pro fio // recolhida: guarda o lugar, apagada, com o dia em que volta
  out.forEach((x, i) => { x.i = i; x.bl = M.blocoDaHora(base + x.m * MIN).id; });
  return out.sort((a, b) => a.m - b.m || (b.semHora ? 1 : 0) - (a.semHora ? 1 : 0) || a.i - b.i);
}
const rotFoto = (x, left, top) => `<button class="rt-foto area-${esc(x.area || 'pessoal')} ${x.per ? 'is-per' : ''} ${x.off ? 'is-off' : ''} ${x.guarda ? 'is-guarda' : ''}" style="left:${left.toFixed(1)}px;top:${top.toFixed(1)}px" data-rt="${esc(x.id)}" data-m="${x.m}" ${x.k === 'c' ? 'data-celular' : ''} data-a="rotAbre" data-v="${esc(x.id)}" aria-label="${esc(tiraEmoji(x.tit))}, ${x.semHora ? 'sem hora' : hMin(x.m)}${x.per ? ' às ' + hMin(x.fim) : ''}${x.sub && !x.per && !x.semHora ? ', ' + esc(x.sub) : ''}. Toca pra mudar${x.k === 'c' ? '' : ', segura pra levar pra outro dia'}"><i class="vr-prend" aria-hidden="true"></i><span class="vr-emo">${pegaEmoji(x.tit) || iconeArea(x.area)}</span><small class="nv-num">${x.semHora ? '·' : hMin(x.m)}</small><em><b>${esc(semEmo(x.tit))}</b>${x.sub ? `<i>${esc(x.sub)}</i>` : ''}</em></button>`;
function vSemana() {
  const dia = rotDiaAtual(), modelo = S.cfg.modeloDoDia[dia], bs = S.cfg.blocos || [], itens = rotItens(dia), W = ($('tela') && $('tela').clientWidth) || 412, POR = Math.max(3, Math.min(8, Math.floor(W / 88)));
  const X = (k) => W * (k + 0.5) / POR, pers = itens.filter((x) => x.per && !x.folga); let nl = 0;
  const linha = (l, li, ls) => { const ant = nl++, Y = (x) => 17 + 15 * 4 * (x / W) * (1 - x / W) * (0.55 + 0.45 * l.length / POR) + 2.5 * Math.sin(x / 58 + ant * 2.1); let d = '', pano = '', laco = '';
    for (let i = 0; i <= 28; i++) { const x = -6 + (W + 12) * i / 28; d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + Y(x).toFixed(1); }
    pers.forEach((q) => { const den = l.map((x, k) => (x === q || (x.m >= q.m && x.m < q.fim && itens.indexOf(x) > itens.indexOf(q)) ? k : -1)).filter((k) => k >= 0); if (!den.length) return; // o pano: do período até a última foto que cabe nele
      const a = den[0], b = den[den.length - 1], ult = l[b], prox = itens[itens.indexOf(ult) + 1], x0 = l[a] === q ? X(a) - 38 : -8, x1 = prox && prox.m < q.fim && b === l.length - 1 ? W + 8 : Math.min(W + 8, X(b) + 42); let c = '';
      for (let i = 0; i <= 12; i++) { const x = x0 + (x1 - x0) * i / 12; c += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + Y(x).toFixed(1); } pano += `<path class="rt-pano" d="${c}V152H${x0.toFixed(1)}Z"/>`; });
    l.forEach((x, k) => { if (!x.laco) return; const par = l.findIndex((y) => y.id === (x.k === 'a' ? x.id + '-volta' : '')), y = Y(X(k)) - 9; // o laço que junta ida e volta; se a volta mora noutro pedaço do fio, ele sai pela beirada
      if (x.k === 'a') laco += par >= 0 ? `<path class="rt-laco" d="M${X(k)} ${y}C${X(k) + 24} -8,${X(par) - 24} -8,${X(par)} ${Y(X(par)) - 9}"/>` : `<path class="rt-laco" d="M${X(k)} ${y}C${X(k) + 22} -4,${W - 30} 2,${W + 8} 0"/>`;
      else if (!l.some((q) => q.k === 'a' && q.id + '-volta' === x.id)) laco += `<path class="rt-laco" d="M-8 0C30 2,${X(k) - 22} -4,${X(k)} ${y}"/>`; });
    return `<div class="rt-linha"><svg aria-hidden="true">${pano}${Novelo.la('vem', d)}${laco}</svg>${l.map((x, k) => rotFoto(x, X(k), Y(X(k)) + 7)).join('')}</div>`; };
  const corpo = bs.map((bl) => { const xs = itens.filter((x) => x.bl === bl.id), ls = []; for (let i = 0; i < xs.length; i += POR) ls.push(xs.slice(i, i + POR));
    const ini = xs.length ? Math.min(23 * 60 + 30, xs[xs.length - 1].m + xs[xs.length - 1].dur) : iniDoBloco(bl.id), fim = M.hm(bl.ate === '24:00' ? '23:59' : bl.ate), h = Math.ceil((ini < fim ? ini : xs[xs.length - 1].m) / 5) * 5;
    return `<section class="rot-trecho" data-bloco="${esc(bl.id)}" data-ini="${iniDoBloco(bl.id)}"><div class="rt-topo">${vBlocoCab(bl)}${V.editBloco === bl.id ? '' : `<span class="rt-vaga" data-v="${esc(bl.id)}" data-h="${minHora(h)}" aria-hidden="true"><i class="vr-prend"></i></span>`}</div>${ls.length ? ls.map(linha).join('') : `<div class="rt-linha is-vazia"><svg aria-hidden="true">${Novelo.la('vem', `M-6 8Q${W / 2} 30 ${W + 6} 8`)}</svg></div>`}</section>`; }).join('');
  return `<div class="entre topo-tela topo-painel"><h1 class="t-display u-m-0">Agenda</h1>${avatar()}</div>
    ${agLados(true)}
    <div class="nv-dias rt-sem" role="group" aria-label="Dia da semana">${ordemSemana().map((d) => { const n = rotItens(d).filter((x) => !x.off && !x.guarda).length; return `<button class="nv-dia ${d === dia ? 'is-on' : ''}" aria-pressed="${d === dia}" data-a="dia" data-v="${d}" aria-label="${M.NOME_DIA[d]}, ${M.NOME_MODELO[S.cfg.modeloDoDia[d]]}, ${n} ${n === 1 ? 'foto pendurada' : 'fotos penduradas'}">${DIA_CURTO[d]}<small>${n}</small></button>`; }).join('')}</div>
    <p class="nv-fala rot-dica"><b>é a tua rotina: vale pra ${dia === 0 || dia === 6 ? 'todo' : 'toda'} ${diaMin(dia)}.</b> toca na foto, ou segura e leva pra outro dia.</p>
    <div class="rot-tipo" role="group" aria-label="${M.NOME_DIA[dia]} é dia de"><span class="t-legenda muted">${diaMin(dia)} é dia de</span><div class="nv-escolhas">${modelos.map(([k, n]) => `<button class="nv-chip is-escolha ${k === modelo ? 'is-selecionado' : 'is-filtro'}" aria-pressed="${k === modelo}" data-a="modeloDoDia" data-d="${dia}" data-v="${k}">${esc(n)}</button>`).join('')}</div></div>
    <div class="rot-fio" id="rot-fio">${corpo}</div>
    ${V.editBloco === 'novo' ? vBlocoCab({ id: 'novo', nome: '', ate: '23:00' }) : '<button class="link u-self-inicio" data-a="editBloco" data-v="novo">+ Novo bloco</button>'}`;
}
// A foto aberta: em que dias, que horas, qual emoji. Nada vale até o "Pronto"; fechar por fora não muda nada (e oferece mudar assim mesmo).
const rotMudou = (r) => { const x = rotAcha(r.id); return !!x && (r.tit !== x.tit || r.hora !== x.hora || r.fim !== x.fim || r.dias.slice().sort().join() !== x.dias.slice().sort().join()); };
function vRotFolha() {
  const r = V.rotFolha, x = rotAcha(r.id); if (!x) return ''; const dia = rotDiaAtual(), so = x.dias.length <= 1, per = x.k === 'a' && !!x.fim;
  const hora = (k, rot, v) => `<div class="rt-hora"><button type="button" data-a="rotHora" data-k="${k}" data-d="-5" aria-label="${rot}: 5 minutos antes">−</button><label><span class="sr">${rot}</span><input type="time" class="rt-hora-campo nv-num" data-rth="${k}" value="${v}"></label><button type="button" data-a="rotHora" data-k="${k}" data-d="5" aria-label="${rot}: 5 minutos depois">+</button></div>`;
  return `<div class="veu nv-veu" data-a="rotFecha"><div class="folha nv-folha rt-folha" role="dialog" aria-label="${esc(tiraEmoji(r.tit))}">
    <header class="area-${esc(x.area || 'pessoal')} ${per ? 'is-per' : ''}"><button type="button" class="rt-capa" data-a="rotEmoji" aria-label="Trocar o emoji"><i class="vr-prend" aria-hidden="true"></i><span class="vr-emo">${pegaEmoji(r.tit) || iconeArea(x.area)}</span><span class="rt-capa-lapis" aria-hidden="true">✎</span></button><div><h2>${esc(semEmo(r.tit))}</h2><p class="muted u-m-0">${esc([(areaDe(x.area) || {}).nome, x.k === 'v' ? 'volta' : x.k === 'a' && x.raiz.volta ? 'ida' : per ? '' : x.dur + ' min', x.k === 'p' && x.o.ativo === false ? 'desligada' : ''].filter(Boolean).join(' · '))}</p></div></header>
    <span class="rot">Em que dias?</span><div class="rt-dias" role="group" aria-label="Em que dias">${ordemSemana().map((d) => `<button type="button" data-a="rotDia" data-v="${d}" aria-pressed="${r.dias.includes(d)}" aria-label="${M.NOME_DIA[d]}">${DIA_CURTO[d]}</button>`).join('')}</div>
    ${x.junto ? `<p class="nv-fala u-m-0">vai junto com ${esc(Novelo.falaBaixa(tiraEmoji(x.junto.nome || 'um horário fixo')))}, ${Math.abs(x.o.rel.min)} min ${x.o.rel.min < 0 ? 'antes' : 'depois'}. muda a hora de lá que ela vai atrás.</p>` : `<span class="rot">${per ? 'De que horas até que horas?' : 'Que horas?'}</span>${per ? `<div class="rt-horas-2">${hora('hora', 'Começa', r.hora)}${hora('fim', 'Termina', r.fim)}</div>` : hora('hora', 'Hora', r.hora)}`}
    ${rcDe(r.id) ? `<div class="rc-ta"><p class="nv-fala u-m-0">tá recolhida. ${rcDe(r.id).ate ? 'volta ' + rcData(rcDe(r.id).ate + 12 * M.HORA) + '.' : 'volta quando tu chamar.'}</p><button type="button" class="link" data-a="rcVolta" data-v="${esc(r.id)}">Voltar agora</button></div>` : ''}
    <button type="button" class="nv-btn nv-btn-principal u-w100" data-a="rotPronto" ${r.dias.length ? '' : 'disabled'}>${r.dias.length ? 'Pronto' : 'Escolhe um dia'}</button>
    <div class="rt-duas"><button type="button" class="link" data-a="rotFicha">Mudar o resto</button><button type="button" class="link" data-a="recolhe" data-v="${esc(r.id)}">${rcDe(r.id) ? 'Mudar a volta' : 'Recolher'}</button>${x.dias.includes(dia) && !(so && x.k !== 'p') ? `<button type="button" class="link" data-a="${so ? 'passoPraFila' : 'rotTira'}" data-p="${esc(r.id)}">${so ? 'Tirar da rotina' : 'Tirar ' + daDia(dia)}</button>` : ''}</div></div></div>`;
}
const rotSalva = (r, extra) => { const x = rotAcha(r.id), nm = semEmo(r.tit), quando = [r.dias.slice().sort().join() !== x.dias.slice().sort().join() ? falaDias(r.dias) : '', r.hora && (r.hora !== x.hora || r.fim !== x.fim) ? (r.fim ? 'das ' + hTxt(r.hora) + ' às ' + hTxt(r.fim) : 'às ' + hTxt(r.hora)) : ''].filter(Boolean).join(', ');
  mudarCfg((extra || '') + nm + (quando ? ' agora é ' + quando : ' de emoji novo') + '.', () => rotPoe(r.id, { dias: r.dias.slice().sort().join() !== x.dias.slice().sort().join() ? r.dias : null, hora: r.hora !== x.hora ? r.hora : null, fim: r.fim !== x.fim ? r.fim : null, tit: r.tit !== x.tit ? r.tit : null })); };

// Hora do passo em minutos, inclusive o que anda junto com uma âncora (um kit 8 min antes de sair).
function horaDoPasso(p) {
  if (!p.rel) return M.hm(p.hora || '12:00');
  const v = /-volta$/.test(p.rel.a), a = S.cfg.ancoras.find((x) => x.id === p.rel.a.replace(/-volta$/, ''));
  if (!a) return M.hm(p.hora || '12:00');
  return v && a.volta ? M.hm(a.volta.hora) + p.rel.min : M.hm(a.hora) - (p.rel.min < 0 ? (a.desloc || 0) : 0) + p.rel.min;
}

// Uma âncora com ida e volta aparece como um par: ponto cheio na ida, ponto vazado na volta, ligados por uma linha.
const hTxt = (h) => { if (!h) return ''; const [H, m] = h.split(':'); return +H + 'h' + (m === '00' ? '' : m); }; // mesmo formato do quadro: 7h40, 9h
function parAncora(a, dia, perna, durante) {
  const dur = durante ? ' · ' + esc(durante) : '';
  const semDia = dia === null, dias = (ds) => ds.map((d) => LETRA[d]).join(' ');
  const hora = (h, c, nome) => semDia ? `<input class="nv-horario" type="time" value="${h}" data-c="${c}" aria-label="Horário de ${esc(nome)}">` : `<span class="hora-linha nv-num">${hTxt(h)}</span>${SETA}`;
  const editar = semDia ? '' : `data-a="editarAnc" data-v="${a.id}"`;
  const tag = semDia ? 'span' : 'button';
  const ida = `<div class="nv-linha perna ${a.volta ? 'ida' : 'so'}"><span class="no u-py-2 u-px-0" aria-hidden="true"></span>
    <${tag} class="nv-linha-texto ${semDia ? '' : 'linhabotao'}" ${editar}>${esc(a.nome)}<br><span class="nv-linha-valor">${a.volta ? 'ida' : a.junto ? 'fica junto' : 'hora fixa'} · ${dias(a.dias)}${perna === 'volta' ? '' : dur}${a.desloc ? ' · ' + a.desloc + ' min de caminho' : ''}${kitsLig(a).length ? '<br>leva: ' + kitsLig(a).map((k) => esc(S.cfg.kits[k.id].nome) + (k.modelos ? ' (' + NOME_MOD_CURTO(k.modelos).toLowerCase() + ')' : '')).join(', ') : ''}</span></${tag}>
    ${hora(a.hora, 'ancora:' + a.id, a.nome)}</div>`;
  if (!a.volta) return `<div class="par area-${a.area}">${ida}</div>`;
  const minha = semDia || a.volta.dias.includes(dia);
  const volta = minha
    ? `<div class="nv-linha perna volta"><span class="no u-py-2 u-px-0" aria-hidden="true"></span><${tag} class="nv-linha-texto ${semDia ? '' : 'linhabotao'}" ${editar}>${esc(a.volta.nome)}<br><span class="nv-linha-valor">volta · ${dias(a.volta.dias)}${a.volta.outro ? ' · outros dias: ' + esc(a.volta.outro) : ''}</span></${tag}>
      ${hora(a.volta.hora, 'volta:' + a.id, a.volta.nome)}</div>`
    : `<div class="nv-linha perna volta fora"><span class="no u-py-2 u-px-0" aria-hidden="true"></span><${tag} class="nv-linha-texto linhabotao" ${editar}><span class="nv-linha-valor u-fs-legenda">Volta: ${a.volta.outro ? 'hoje é com ' + esc(a.volta.outro) : 'não é tua nesse dia'}</span></${tag}></div>`;
  return `<div class="par area-${a.area}">${ida}${volta}</div>`;
}

// Missão: nome, meta, semana ou 4 semanas, pausar e apagar. Nova = conta os dias em que um passo foi feito.
// Meta por dentro (CONCEITO §5.3): o que conta, em chips com ×, e "+ Ligar outra atividade". O vínculo mora na meta.
const NOME_ETIQUETA = { treino: 'Tudo que é treino', almoco: 'Todo almoço de verdade', casa: 'Fechar a casa (toda noite)' };
function vContaMeta(m) {
  const c = m.conta || {}, pids = c.pids || [], livres = S.cfg.passos.filter((p) => !pids.includes(p.id) && !(c.etiqueta && M.temEtiqueta(p, c.etiqueta)));
  const chips = (c.etiqueta ? [`<button type="button" class="nv-chip is-filtro" data-a="missaoTirar" data-m="${m.id}" data-k="etiqueta" aria-label="Parar de contar: ${esc(NOME_ETIQUETA[c.etiqueta] || c.etiqueta)}">${esc(NOME_ETIQUETA[c.etiqueta] || c.etiqueta)} ×</button>`] : [])
    .concat(pids.map((pid) => { const p = S.cfg.passos.find((x) => x.id === pid); return `<button type="button" class="nv-chip is-filtro" data-a="missaoTirar" data-m="${m.id}" data-k="pid" data-v="${pid}" aria-label="Parar de contar: ${esc(p ? p.titulo : pid)}">${esc(p ? p.titulo : pid)} ×</button>`; }));
  return `<span class="rot">Conta quando faz</span>
    <div class="nv-escolhas meta-conta" role="group" aria-label="Conta quando faz">${chips.join('') || '<span class="t-legenda muted">Nada ligado ainda: nada conta.</span>'}</div>
    ${livres.length ? `<div class="linha u-gap-2"><label class="sr" for="mi-ligar">Atividade pra ligar</label>${sel(livres.map((p) => [p.id, p.titulo]), livres[0].id, '').replace('<select', '<select id="mi-ligar"')}<button type="button" class="nv-btn nv-btn-quieto u-flex1" data-a="missaoLigar" data-m="${m.id}">+ Ligar</button></div>` : ''}`;
}
function metaTarefas() { // tarefas e compromissos que podem dar volta, um por nome (dois "Banho" viram um só)
  const por = {}; S.cfg.passos.filter((p) => p.ativo !== false).map((p) => [p.id, p.titulo, p.area]).concat((S.cfg.ancoras || []).map((a) => [a.id, a.nome, a.area])).forEach(([id, nome, area]) => { const k = semAcento(tiraEmoji(nome)); (por[k] = por[k] || { nome, area, ids: [] }).ids.push(id); });
  return Object.values(por);
}
function vEditorMissao() {
  const nova = V.editMissao === 'nova', m = nova ? { nome: '', meta: 3, janela: 'semana', conta: { pids: [] }, area: 'pessoal' } : (S.cfg.missoes || []).find((x) => x.id === V.editMissao);
  if (!m) { V.editMissao = null; return ''; }
  const jan = V.missaoJanela || m.janela, c = m.conta || {}, liga = (id) => (c.pids || []).includes(id) || (!!c.etiqueta && S.cfg.passos.some((p) => p.id === id && M.temEtiqueta(p, c.etiqueta)));
  return `<div class="veu nv-veu" data-a="fecharMissao"><form class="folha nv-folha folha-rola meta-ficha" data-form="missao" role="dialog" aria-label="Meta"><h2 class="t-titulo u-m-0">${nova ? 'novo novelo' : esc(m.nome)}</h2>
    <label class="rot" for="mi-nome">O que tu quer fazer mais?</label><input class="campo" id="mi-nome" value="${esc(m.nome)}" required placeholder="Ex.: Treinar" autocomplete="off">
    <span class="rot">Quais tarefas dão uma volta nele?</span><div class="liga-chips chips-radio meta-tarefas" role="group" aria-label="Tarefas que contam">${metaTarefas().map((x, k) => `<input type="checkbox" class="sr" name="mi-t" id="mi-t${k}" value="${esc(x.ids.join(','))}" ${x.ids.some(liga) ? 'checked' : ''}><label for="mi-t${k}" class="nv-chip is-escolha area-${esc(x.area || 'pessoal')}">${esc(x.nome)}</label>`).join('')}</div>
    <div class="entre"><label class="rot" for="mi-meta">Quantos dias enchem o novelo?</label><input class="campo meta-num" id="mi-meta" type="number" inputmode="numeric" min="1" max="28" value="${m.meta}"></div>
    <div class="nv-escolhas u-grade-2" role="group" aria-label="Em quanto tempo">${[['semana', 'Por semana'], ['4sem', 'Em 4 semanas']].map((o) => `<button type="button" class="nv-chip is-escolha ${jan === o[0] ? 'is-selecionado' : 'is-filtro'}" aria-pressed="${jan === o[0]}" data-a="missaoJanela" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>
    ${nova ? '' : `<input type="checkbox" id="mi-pausa" class="sr" ${m.pausada ? 'checked' : ''}><label for="mi-pausa" class="entre opcao-toggle"><span>Deixar descansando<br><span class="t-legenda muted">nada conta até voltar</span></span><span class="nv-toggle" aria-hidden="true"></span></label>`}
    <div class="nv-trio"><button class="nv-btn nv-btn-principal" type="submit">${nova ? 'Começar' : 'Salvar'}</button><button class="nv-btn nv-btn-quieto" type="button" data-a="fecharMissao">Cancelar</button></div>
    ${nova ? '' : `<button class="nv-folha-apagar" type="button" data-a="apagarMissao" data-v="${m.id}">Apagar esta meta</button>`}</form></div>`;
}
function vEditorCaptura() {
  const c = M.capturas(S.eventos).find((x) => x.cid === V.editCap); if (!c) return '';
  const hoje = M.inicioDoDia(agora()), q = c.prazo === null ? 'fila' : c.prazo === hoje ? 'hoje' : c.prazo === hoje + DIA ? 'amanha' : 'data';
  return `<div class="veu nv-veu" data-a="fecharCap"><form class="folha nv-folha" data-form="editarCap">
    <div class="entre"><span class="nv-rotulo">${V.soVirar ? 'Virar em…' : 'Anotado'}</span><button class="link" type="button" data-a="fecharCap">Fechar</button></div>
    ${V.soVirar ? `<h2 class="t-titulo u-m-0">${esc(c.titulo)}</h2>` : `    <label class="rot" for="ec-titulo">O que é</label><input class="campo" id="ec-titulo" value="${esc(c.titulo)}" required>
    <span class="nv-rotulo">Quando?</span>
    <div class="nv-escolhas" role="group" aria-label="Quando">${[['hoje', 'Hoje'], ['amanha', 'Amanhã'], ['data', 'Escolher dia'], ['fila', 'Sem data']].map((o) => `<button type="button" class="nv-chip is-escolha ${q === o[0] ? 'is-selecionado' : 'is-filtro'} ecq" aria-pressed="${q === o[0]}" data-a="ecQuando" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>
    <div class="grade2 ec-quando" ${q === 'fila' ? 'hidden' : ''}><div><label class="rot" for="ec-data">Dia</label><input class="campo" type="date" id="ec-data" value="${dataIso(c.prazo)}"></div>
      <div><label class="rot" for="ec-hora">Às (opcional)</label><input class="campo" type="time" id="ec-hora" value="${c.hora || ''}"></div></div>
    <p class="t-legenda muted u-m-0" id="ec-leitura">${c.prazo === null ? 'Fica no cesto, sem cobrança, até puxar.' : 'Aparece no quadro 2 dias antes do prazo.'}</p>
    <label class="rot" for="ec-area">Área</label>${sel(Object.entries(AREAS), c.area, '').replace('<select', '<select id="ec-area"')}
    <div class="nv-trio"><button class="nv-btn nv-btn-principal" type="submit">Salvar</button><button class="nv-btn nv-btn-secundario" type="button" data-a="capFeita" data-c="${c.cid}">Já fiz</button><button class="nv-btn nv-btn-quieto" type="button" data-a="tirarFila" data-c="${c.cid}">Tirar da fila</button></div>
`}
    ${V.soVirar ? '' : '<span class="nv-rotulo">Virar…</span>'}
    <div class="nv-lista">
      ${c.prazo !== null ? `<button type="button" class="nv-linha linhabotao" data-a="capRadar" data-c="${c.cid}"><span class="nv-linha-texto">Pro cesto<br><span class="nv-linha-valor">tira a data: espera sem cobrança</span></span>${SETA}</button>` : ''}
      <button type="button" class="nv-linha linhabotao" data-a="quebrar" data-c="${c.cid}"><span class="nv-linha-texto">Quebrar em 3 pedaços<br><span class="nv-linha-valor">é grande demais: vira 3 fotos no cesto</span></span>${SETA}</button>
      <button type="button" class="nv-linha linhabotao" data-a="capVirar" data-v="passo" data-c="${c.cid}"><span class="nv-linha-texto">Passo da rotina<br><span class="nv-linha-valor">entra na semana modelo; o horário dá pra ajustar</span></span>${SETA}</button>
    </div></form></div>`;
}


const nomeVolta = (nome) => nome.replace(/^levar/i, 'Buscar').replace(/ à /, ' na ').replace(/ ao /, ' no ');
function ligarAncora() {
  const n = $('nv-nome'), chk = $('nv-tem-volta'), vn = $('nv-vnome'); if (!n || n.dataset.ligado) return;
  n.dataset.ligado = '1';
  // escreveu "Levar ..."? então tem volta: já liga e sugere "Buscar ..."
  n.addEventListener('input', () => { if (/^levar\b/i.test(n.value.trim())) { if (!vn.dataset.mexeu) { chk.checked = true; vn.value = nomeVolta(n.value.trim()); } } });
  vn.addEventListener('input', () => { vn.dataset.mexeu = '1'; });
}

// ---------- Trocar o jeito do dia (96) ----------
// Era presencial e virou home: a folha mostra o que sai e o que entra no fio, só naquele dia. Tocar numa foto muda ela de lado; o app lembra da correção na próxima troca igual.
const TC_NOME = { home: 'de home', correria: 'presencial', leve: 'presencial', livre: 'de folga' }, tcPadrao = (ms) => S.cfg.modeloDoDia[M.diaSemana(ms)];
const tcHoje = (ms) => M.chaveDia(ms) === M.chaveDia(agora());
const tcSo = (ms) => { const d = Math.round((M.inicioDoDia(ms) - M.inicioDoDia(agora())) / DIA), q = M.diaSemana(ms); return d === 0 ? 'hoje' : d === 1 ? 'amanhã' : d < 7 ? (q === 0 || q === 6 ? 'esse ' : 'essa ') + diaMin(q) : 'dia ' + new Date(ms).getDate(); };
function tcAbre(ms, para, fer) { // para null = ainda escolhendo o jeito. fer = é feriado (118)
  if (!para) { V.troca = { ms, para: null }; return render(true); }
  const pad = tcPadrao(ms), atual = M.modeloDe(S.eventos, ms); const ja = M.NOME_MODELO[para] === M.NOME_MODELO[atual];
  if (M.NOME_MODELO[para] === M.NOME_MODELO[pad]) { if (!ja) return tcVolta(ms); if (para !== 'livre') { V.troca = null; return render(true); } } // folga da Rotina: abre pra ver o que ela tirou
  const c = M.trocaDoDia(S.eventos, ms, para, tcHoje(ms)), tl = S.cfg.trocaLembra || {}, l = (fer && tl.feriado) || tl[M.NOME_MODELO[pad] + '>' + M.NOME_MODELO[para]] || {}, noDia = tcNoDia(ms).map((x) => x.id);
  const vira = c.sai.filter((id) => (l.fica || []).includes(id)).concat(c.entra.filter((id) => (l.nao || []).includes(id))), mais = (l.sai || []).filter((id) => noDia.includes(id) && !c.sai.includes(id)); const esco = fer ? fer.ids.escola : []; esco.forEach((id) => { if (!mais.includes(id) && !((tl.feriado || {}).fica || []).includes(id)) mais.push(id); });
  if (ja) { const x = M.excecoes(S.eventos, ms), fio = new Set(M.passosDoDia(S.eventos, ms).map((p) => p.id)); vira.splice(0, vira.length, ...c.sai.filter((id) => x.fica.has(id) || ((l.fica || []).includes(id) && fio.has(id) && !x.sai.has(id))), ...c.entra.filter((id) => (l.nao || []).includes(id) && !x.entra.has(id)));
    x.sai.forEach((id) => { if (noDia.includes(id) && !c.sai.includes(id) && !mais.includes(id)) mais.push(id); }); x.entra.forEach((id) => { if (rotAcha(id) && !c.entra.includes(id)) c.entra.push(id); }); } // tocou no jeito que já tá valendo: abre pra ajustar
  const vazia = !c.sai.length && !c.entra.length && !mais.length; if (vazia && (!noDia.length || M.NOME_MODELO[para] === M.NOME_MODELO[pad])) return ja ? (V.troca = null, render(true)) : tcFaz(ms, para, [], []);
  V.troca = { ms, para, sai: c.sai, entra: c.entra, vira, mais, resto: vazia, vazia, ja, ...(fer ? { fer: { nome: fer.nome, fac: fer.fac }, esco } : {}) }; render(true);
}
function tcVolta(ms) { V.troca = null; agir(diaMin(M.diaSemana(ms))[0].toUpperCase() + diaMin(M.diaSemana(ms)).slice(1) + ' voltou pra ' + TC_NOME[tcPadrao(ms)].replace('de ', '') + '.', 'Desfazer', () => emitir('dia.modelo', { dia: M.chaveDia(ms), modelo: null, sai: [], entra: [] })); }
function tcFaz(ms, para, sai, entra, fica) {
  const nm = diaMin(M.diaSemana(ms)), ns = sai.length, ne = entra.length, conta = [ns ? ns + (ns > 1 ? ' saíram' : ' saiu') : '', ne ? ne + (ne > 1 ? ' entraram' : ' entrou') : ''].filter(Boolean).join(', ');
  V.troca = null; V.janCache = null; agir(nm[0].toUpperCase() + nm.slice(1) + ' ' + TC_NOME[para] + ', só ' + tcSo(ms) + '.' + (conta ? ' ' + conta[0].toUpperCase() + conta.slice(1) + '.' : ''), 'Desfazer', () => emitir('dia.modelo', { dia: M.chaveDia(ms), modelo: para, sai, entra, ...(fica && fica.length ? { fica } : {}) }));
}
// O que o dia tem na Rotina (o de sempre), já sem o desligado, o recolhido e o que foi feito.
function tcNoDia(ms) {
  const b = M.inicioDoDia(ms), k = M.chaveDia(ms), ok = new Set(M.validos(S.eventos).filter((e) => (e.t === 'passo.feito' || e.t === 'periodo.comecou' || e.t === 'periodo.saiu') && M.chaveDia(e.em) === k).map((e) => e.pid));
  return rotItens(M.diaSemana(ms)).filter((x) => x.k !== 'c' && !x.off && !ok.has(x.id) && !(() => { const r = rotAcha(x.id); return r && (M.recolhida(r.o, b) || (r.raiz && M.recolhida(r.raiz, b))); })());
}
const tcHora = (id) => { const x = rotAcha(id); if (!x) return 0; return x.k === 'p' && x.o.rel ? horaDoPasso(x.o) : M.hm(x.hora || '12:00'); };
const tcFinal = (q) => ({ sai: q.sai.filter((id) => !q.vira.includes(id)).concat(q.mais), entra: q.entra.filter((id) => !q.vira.includes(id)) });
function tcFotos(ids, lado, q) {
  const W = Math.min(560, ($('tela') && $('tela').clientWidth) || 412) - 8, POR = Math.max(3, Math.min(6, Math.floor(W / 92))), xs = ids.map((id) => ({ id, x: rotAcha(id), m: tcHora(id) })).filter((y) => y.x).sort((a, b) => a.m - b.m), ls = []; for (let i = 0; i < xs.length; i += POR) ls.push(xs.slice(i, i + POR));
  return ls.map((l, n) => { const larg = Math.min(W / POR, 104), x0 = l.length === POR ? W / POR / 2 : 62, passo = l.length === POR ? W / POR : larg, Y = (x) => 8 + 15 * 4 * (x / W) * (1 - x / W) + 2 * Math.sin(x / 58 + n * 2); let d = ''; for (let i = 0; i <= 26; i++) { const x = -8 + (W + 16) * i / 26; d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + Y(x).toFixed(1); }
    return `<div class="rt-linha tc-linha is-${lado}"><svg aria-hidden="true">${Novelo.la('vem', d)}</svg>${l.map((y, k) => { const virou = q.vira.includes(y.id), fora = lado === 'sai' ? !virou : lado === 'entra' ? virou : false, per = y.x.k === 'a' && y.x.fim, cx = x0 + passo * k, sub = virou ? (lado === 'sai' ? 'fica' : 'não entra') : per ? 'até ' + hTxt(y.x.fim) : '';
      return `<button type="button" class="rt-foto tc-foto area-${esc(y.x.area || 'pessoal')} ${per ? 'is-per' : ''} ${fora ? 'is-fora' : ''} ${virou ? 'virou' : ''}" style="left:${cx.toFixed(1)}px;top:${(Y(cx) + 7).toFixed(1)}px;--n:${k}" data-a="tcVira" data-v="${esc(y.id)}" data-l="${lado}" aria-pressed="${!fora}" aria-label="${esc(tiraEmoji(y.x.tit))}, ${hMin(y.m)}. ${fora ? 'Fora do fio' : 'No fio'}. Toca pra trocar de lado"><i class="vr-prend" aria-hidden="true"></i><span class="vr-emo">${pegaEmoji(y.x.tit) || iconeArea(y.x.area)}</span><small class="nv-num">${hMin(y.m)}</small><em><b>${esc(semEmo(y.x.tit))}</b>${sub ? `<i>${esc(sub)}</i>` : ''}</em></button>`; }).join('')}</div>`; }).join('');
}
const ferCab = (q, so) => (so === 'hoje' ? 'Hoje' : so === 'amanhã' ? 'Amanhã' : ((n) => n[0].toUpperCase() + n.slice(1))(diaMin(M.diaSemana(q.ms))) + ', dia ' + new Date(q.ms).getDate() + ',') + (q.fer.fac ? ' é ' : ' é feriado: ') + q.fer.nome;
function vTroca() {
  const q = V.troca, d = M.diaSemana(q.ms), pad = tcPadrao(q.ms), atual = M.modeloDe(S.eventos, q.ms), so = tcSo(q.ms), cab = (h, p) => `<div class="tc-cab"><h2 class="t-titulo u-m-0">${h}</h2><p class="t-corpo muted u-m-0">${p}</p></div>`;
  if (!q.para) return `<div class="veu nv-veu" data-a="tcFecha"><div class="folha nv-folha tc-folha" role="dialog" aria-label="Que dia é esse?">${cab(diaMin(d) + ' vai ser…', 'só ' + so + '. a Rotina continua igual.')}
    <div class="tc-jeitos" role="group" aria-label="Jeito do dia">${TIPOS_DIA.map((m) => { const on = M.NOME_MODELO[m] === M.NOME_MODELO[atual]; return `<button type="button" class="nv-chip is-escolha ${on ? 'is-selecionado' : 'is-filtro'}" aria-pressed="${on}" data-a="tcPara" data-v="${m}">${M.NOME_MODELO[m]}</button>`; }).join('')}</div></div></div>`;
  const resto = tcNoDia(q.ms).filter((x) => !q.sai.includes(x.id) && !q.mais.includes(x.id)), f = tcFinal(q), nada = !f.sai.length && !f.entra.length, sai = q.sai.concat(q.mais);
  return `<div class="veu nv-veu" data-a="tcFecha"><div class="folha nv-folha folha-rola tc-folha" role="dialog" aria-label="${esc(q.fer ? ferCab(q, so) : diaMin(d) + ' ' + TC_NOME[q.para])}">${q.fer ? cab(esc(ferCab(q, so)), 'deixo de folga? a Rotina continua igual.') : cab(diaMin(d) + ' ' + TC_NOME[q.para], 'só ' + so + '. a Rotina continua igual.')}
    ${sai.length ? `<div class="tc-parte"><span class="nv-rotulo">Sai do fio</span>${tcFotos(sai, 'sai', q)}</div>` : ''}${q.entra.length ? `<div class="tc-parte"><span class="nv-rotulo">Entra no fio</span>${tcFotos(q.entra, 'entra', q)}</div>` : ''}
    <p class="nv-fala muted u-m-0 tc-dica">${q.vazia ? 'não achei nada que seja só de dia ' + TC_NOME[pad] + '. toca no que sai do fio.' : q.fer && q.esco.some((id) => q.mais.includes(id)) ? 'a escola também sai. se ela fica, toca nela.' : 'errei alguma? toca nela e ela troca de lado.'}</p>
    ${resto.length ? `<button type="button" class="link tc-resto" data-a="tcResto" aria-expanded="${q.resto}">${q.resto ? 'o resto fica. toca no que sai também' : 'o resto fica: ' + resto.length + (resto.length > 1 ? ' fotos' : ' foto')} <span aria-hidden="true">${q.resto ? '▴' : '▾'}</span></button>${q.resto ? `<div class="tc-parte">${tcFotos(resto.map((x) => x.id), 'resto', q)}</div>` : ''}` : ''}
    <div class="tc-pe"><button type="button" class="nv-btn nv-btn-principal u-w100" data-a="tcVai">${q.fer ? 'Deixa de folga' : nada ? 'Só mudar o nome' : 'Trocar só ' + so}</button>${q.fer ? '<button type="button" class="nv-btn nv-btn-quieto u-w100" data-a="ferNormal">Dia normal</button>' : `<button type="button" class="nv-btn nv-btn-quieto u-w100" data-a="tcFecha">Deixar ${q.ja ? 'como tá' : TC_NOME[pad].replace('de ', '')}</button>`}</div></div></div>`;
}
// Na hora de trocar: o que sai solta do pregador e cai, o que entra balança, e a folha desce. A gravação já foi; isso é só o gesto.
function tcAnima() {
  const f = document.querySelector('.tc-folha'); if (!f || vrQuieto()) return; const v = f.parentElement.cloneNode(true); v.classList.add('tc-indo'); v.removeAttribute('data-a'); v.setAttribute('aria-hidden', 'true'); v.querySelectorAll('[data-a]').forEach((e) => e.removeAttribute('data-a')); v.querySelectorAll('[id]').forEach((e) => e.removeAttribute('id'));
  const y = f.scrollTop; document.body.append(v); v.firstElementChild.scrollTop = y; setTimeout(() => v.remove(), 900);
}

// ---------- Feriados (118) ----------
// O fio sabe o feriado, mas não decide: pergunta. O que sai é o mesmo da folga (trocaDoDia), mais a escola, e a folha mostra tudo antes.
const ferEscola = (n) => /escol|creche|col[ée]gio/i.test(n || '');
function ferIds(ms) { const no = tcNoDia(ms), c = M.trocaDoDia(S.eventos, ms, 'livre', tcHoje(ms)).sai, e = new Set(no.filter((x) => ferEscola(x.tit) && !c.includes(x.id)).map((x) => x.id)); no.forEach((x) => { const p = x.k === 'p' && S.cfg.passos.find((q) => q.id === x.id), pai = p && p.rel ? p.rel.a : x.id.replace(/-volta$/, ''); if (!c.includes(x.id) && e.has(pai)) e.add(x.id); }); return { trab: c, escola: [...e] }; } // o que tá preso na escola (a mochila, a volta) vai junto
function ferDia(ms) { // null se não é feriado. pede = tem trabalho ou escola nesse dia e tu ainda não disse nada
  const f = M.feriado(ms); if (!f) return null; const k = M.chaveDia(ms), x = M.excecoes(S.eventos, ms), folga = x.folga, disse = M.validos(S.eventos).some((e) => e.dia === k && (e.t === 'feriado.normal' || e.t === 'dia.modelo')), foi = M.inicioDoDia(ms) < M.inicioDoDia(agora());
  const ids = folga || foi ? { trab: [], escola: [] } : ferIds(ms), comecou = S.cfg.ancoras.concat(S.cfg.passos).some((q) => M.saiNaFolga(q) && x.comecou(q.id)); return Object.assign(f, { ms, folga, ids, tem: ids.trab.length + ids.escola.length > 0, pede: !folga && !foi && !disse && !comecou && ids.trab.length + ids.escola.length > 0 }); }
const ferTxt = (f, n) => (n === 1 ? (f.fac ? 'amanhã é ' + f.nome : 'amanhã é feriado') : f.fac ? f.nome[0].toUpperCase() + f.nome.slice(1) : 'feriado: ' + f.nome);
function ferBilhetes(t) { // no próprio dia, o bilhete só lembra. Na véspera, só se tiver o que perguntar
  const hj = M.chaveDia(t) === M.chaveDia(agora()), out = [], f = ferDia(t), am = hj ? ferDia(M.inicioDoDia(t) + DIA + 12 * M.HORA) : null, seu = (ms) => M.lembretesDoDia(ms).some((l) => /feriad/i.test(l.texto));
  const vez = (f) => f.pede && mget('fio.feriado') !== M.chaveDia(f.ms); // ainda não viu a pergunta: vem na frente, e um toque já abre ela
  if (am && am.pede) out.push({ id: 'fer1', fer: am.ms, vez: vez(am), texto: am.emo + ' ' + ferTxt(am, 1) }); if (f && (f.pede || !seu(t))) out.push({ id: 'fer0', fer: f.ms, vez: vez(f), texto: f.emo + ' ' + ferTxt(f, 0) }); return out; }
const bilhetesDe = (t) => { const fs = ferBilhetes(t); return fs.filter((x) => x.vez).concat(M.lembretesDoDia(t), fs.filter((x) => !x.vez), repBilhete(t)); }, bilheteAbre = (l) => (l.rep ? 'data-a="repAbre"' : l.fer ? `data-a="ferAbre" data-v="${l.fer}"` : `data-a="lemFolha" data-v="${esc(l.id)}"`);
function ferAbre(ms) { const f = ferDia(ms); if (!f) return; V.bilhetes = false; mset('fio.feriado', M.chaveDia(ms)); if (f.folga || !f.tem) return aviso(f.nome[0].toUpperCase() + f.nome.slice(1) + '. ' + (f.folga ? 'O dia já é de folga.' : 'Nada do trabalho nesse dia.')); tcAbre(ms, 'livre', f); }
function ferNormal(ms) { const n = diaMin(M.diaSemana(ms)); V.troca = null; agir(n[0].toUpperCase() + n.slice(1) + ' segue normal.', 'Desfazer', () => emitir('feriado.normal', { dia: M.chaveDia(ms) })); }
function ferFolga(ms, em) { const f = ferDia(ms); if (!f || !f.tem) return false; const l = (S.cfg.trocaLembra || {}).feriado || {}, fica = (id) => (l.fica || []).includes(id); emitir('dia.modelo', { dia: M.chaveDia(ms), modelo: 'livre', sai: f.ids.trab.concat(f.ids.escola).filter((id) => !fica(id)), entra: M.trocaDoDia(S.eventos, ms, 'livre', tcHoje(ms)).entra.filter((id) => !(l.nao || []).includes(id)), fica: f.ids.trab.filter(fica) }, em); return true; } // respondeu "Folga" no aviso
function ferPergunta() { // não viu na véspera: pergunta de manhã, uma vez
  const t = agora(), k = M.chaveDia(t); if (S.aba !== 'hoje' || !emPaz() || V.troca || V.deckId || V.fioBloco || avisosDeTeste() || !M.feriado(t) || t > M.inicioDoDia(t) + 12 * M.HORA || mget('fio.feriado') === k || madrugada(t)) return; const f = ferDia(t); if (f && f.pede) ferAbre(t); }
// O próximo feriado também mora em O que vem: um só, pra não encher.
function comFeriado(l, t, dias) { const f = M.proxFeriado(t, dias); if (!f || l.some((x) => x.dia === f.dia && /feriad/i.test(x.titulo))) return l; const x = { k: 'feriado', id: 'fer', titulo: f.emo + ' ' + f.nome, texto: f.emo + ' ' + f.nome, dia: f.dia, data: f.dia, ms: f.dia, n: f.n, hora: null, area: 'pessoal', fer: f.dia + 12 * M.HORA }, i = l.findIndex((y) => y.n === null || y.ms > x.ms); const r = l.slice(); r.splice(i < 0 ? l.length : i, 0, x); return r; }

// ---------- O fio repara na Rotina (120) ----------
// Domingo de noite e segunda, um bilhete só, sem som. Responder ou deixar passar: só na outra semana. "Deixa assim": 60 dias sem tocar nisso.
const repSem = (t) => { const d = M.diaSemana(t), noite = new Date(t).getHours() >= 17 || t >= M.inicioDoDia(t) + DIA; return d === 0 && noite ? M.chaveDia(t) : d === 1 && !madrugada(t) ? M.chaveDia(M.inicioDoDia(t) - DIA + 12 * M.HORA) : null; };
let repCache = {};
function repAgora(t) { const s = repSem(t); if (!s || mget('fio.repSem') === String(s)) return null; const k = s + '|' + S.eventos.length + '|' + M.chaveDia(t);
  if (repCache.k !== k || repCache.c !== S.cfg) repCache = { k, c: S.cfg, l: M.reparos(S.eventos, t) }; return repCache.l.find((r) => rotAcha(r.pid) && !(+(mget('fio.rep.' + r.id) || 0) > t - 60 * DIA)) || null; }
const repEmo = (x) => pegaEmoji(x.tit) || '🧶';
function repBilhete(t) { if (M.chaveDia(t) !== M.chaveDia(agora())) return []; const r = repAgora(t); return r ? [{ id: 'rep', rep: true, texto: repEmo(rotAcha(r.pid)) + ' reparei numa coisa' }] : []; }
function repFecha(r, quieto) { V.reparo = null; mset('fio.repSem', repSem(agora()) || M.chaveDia(agora())); if (quieto) mset('fio.rep.' + r.id, agora()); }
const repSai = (x, min) => { const m = (M.hm(x.hora) - min + 1440) % 1440; return hTxt(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')); };
function repTexto(r) { const x = rotAcha(r.pid), nm = esc(semEmo(x.tit)), d = r.wd;
  return r.tipo === 'hora' ? { t: nm + ' tem saído ' + hTxt(r.para), p: 'na Rotina tá ' + hTxt(r.de) + '. mudo?', d: 'o que vem depois continua na mesma hora.', b: 'Muda pra ' + hTxt(r.para) }
    : r.tipo === 'dia' ? { t: nm + ' não tem rolado ' + naDia(d), p: 'nos outros dias, sim. tiro ' + daDia(d) + '?', d: 'sai só ' + daDia(d) + '. o resto fica igual.', b: 'Tira ' + daDia(d) }
    : r.tipo === 'caminho' ? { t: 'O caminho tem levado ' + r.para + ' min', p: nm + ': na Rotina tá ' + (r.de ? r.de + ' min' : 'sem caminho') + '. chamo mais ' + (r.para > r.de ? 'cedo' : 'tarde') + '?', d: 'contado do teu Saí até o Cheguei.', b: 'Muda pra ' + r.para + ' min' }
    : { t: nm + ' não tem rolado', p: (r.n === r.de_n ? 'nenhuma das últimas ' + r.n : r.n + ' das últimas ' + r.de_n) + ' vezes' + (r.n === r.de_n ? '.' : ' não teve.') + ' recolho um tempo?', d: 'ela sai dos dias e volta quando tu quiser.', b: 'Recolher' }; }
function vReparo() {
  const r = V.reparo, x = rotAcha(r.pid); if (!x) return ''; const T = repTexto(r), W = ($('tela') && $('tela').clientWidth) || 412, LW = Math.min(560, W), Y = (v) => 17 + 15 * 4 * (v / LW) * (1 - v / LW); let q = ''; for (let v = -8; v <= LW + 8; v += 12) q += (q ? 'L' : 'M') + v + ' ' + Y(v).toFixed(1);
  const foto = (cx, h, em, fora, n) => `<span class="rt-foto tc-foto area-${esc(x.area || 'pessoal')} ${fora ? 'is-fora' : ''}" style="left:${cx.toFixed(1)}px;top:${(Y(cx) + 7).toFixed(1)}px;--n:${n}"><i class="vr-prend" aria-hidden="true"></i><span class="vr-emo">${pegaEmoji(x.tit) || iconeArea(x.area)}</span><small class="nv-num">${h}</small><em><b>${em}</b></em></span>`;
  const vezes = r.n === r.de_n ? 'nas últimas ' + r.n + ' vezes' : r.n + ' das últimas ' + r.de_n + ' vezes'; let fotos, nos = '';
  if (r.tipo === 'dia') { const ds = ordemSemana().filter((d) => x.dias.includes(d)), p = LW / ds.length; fotos = ds.map((d, k) => foto(p * (k + 0.5), hTxt(x.hora || '12:00'), DIA_CURTO[d], d === r.wd, k)).join(''); }
  else if (r.tipo === 'tudo') fotos = foto(LW / 2, x.hora ? hTxt(x.hora) : '', '', true, 0);
  else { const cam = r.tipo === 'caminho', cx = LW / 2; fotos = foto(LW * 0.16, cam ? repSai(x, r.de) : hTxt(r.de), 'na Rotina', true, 0) + foto(LW * 0.84, cam ? repSai(x, r.para) : hTxt(r.para), cam ? 'pra dar tempo' : 'na vida', false, 1);
    nos = r.dif.map((_, k) => { const px = cx + (k - (r.dif.length - 1) / 2) * Math.min(12, LW * 0.34 / r.dif.length); return `<circle class="rep-no" cx="${px.toFixed(1)}" cy="${Y(px).toFixed(1)}" r="3.8"/>`; }).join('') + `<text class="rep-leg" x="${cx}" y="${(Y(cx) + 34).toFixed(1)}" text-anchor="middle"><tspan x="${cx}">${r.n === r.de_n ? 'nas últimas' : r.n + ' das últimas'}</tspan><tspan x="${cx}" dy="16">${r.de_n} vezes</tspan></text>`; }
  return `<div class="veu nv-veu" data-a="repFora"><div class="folha nv-folha folha-rola tc-folha" role="dialog" aria-label="${T.t}"><div class="tc-cab"><h2 class="t-titulo u-m-0">${T.t}</h2><p class="t-corpo muted u-m-0">${T.p}</p></div>
    <div class="rt-linha tc-linha" role="img" aria-label="${vezes}"><svg aria-hidden="true">${Novelo.la('vem', q)}${nos}</svg>${fotos}</div><p class="nv-fala muted u-m-0 tc-dica">${T.d}</p>
    <div class="tc-pe"><button type="button" class="nv-btn nv-btn-principal u-w100" data-a="repMuda">${T.b}</button><button type="button" class="nv-btn nv-btn-quieto u-w100" data-a="repDeixa">Deixa assim</button></div></div></div>`;
}
function repMuda() { const r = V.reparo, x = r && rotAcha(r.pid); if (!x) return; repFecha(r);
  if (r.tipo === 'tudo') return rcAbre(r.pid);
  if (r.tipo === 'caminho') return mudarCfg('O caminho agora é de ' + r.para + ' min.', () => { x.raiz.desloc = r.para; });
  const y = { id: r.pid, tit: x.tit, hora: x.hora, fim: x.fim, dias: x.dias.slice() }; if (r.tipo === 'hora') y.hora = r.para; else y.dias = y.dias.filter((d) => d !== r.wd); rotSalva(y); }

// ---------- Recolher do fio (97) ----------
// Férias, pausa, obra: a foto some dos dias até uma data e volta sozinha. Nada conta como deixado, e a Rotina guarda o lugar dela.
const rcData = (ms) => { const d = new Date(ms); return d.getDate() + ' de ' + HZ_CURTO[d.getMonth()]; };
const rcDe = (id) => { const x = rotAcha(id); if (!x) return null; const g = x.o.guarda || (x.raiz && x.raiz.guarda) || null, h = M.inicioDoDia(agora()); return g && (g.ate === null || g.ate === undefined || g.ate > h) ? g : null; }; // tá recolhida agora (ou a partir de amanhã)
const rcFala = (g) => g.ate ? 'volta ' + (g.ate - M.inicioDoDia(agora()) < 7 * DIA ? DIA_CURTO[M.diaSemana(g.ate + 12 * M.HORA)] + ' ' : '') + rcData(g.ate + 12 * M.HORA).replace(' de ', ' ') : 'recolhida';
function rcAte(q) { const h = M.inicioDoDia(agora()), d = new Date(h + 12 * M.HORA); if (q.modo === 'chamar') return null; if (q.modo === 'dia') return q.dia ? M.inicioDoDia(new Date(q.dia + 'T12:00').getTime()) : null;
  if (q.modo === 'mes') { const m = d.getMonth(); d.setMonth(m + 1); if (d.getMonth() !== (m + 1) % 12) d.setDate(0); } else d.setDate(d.getDate() + 7); return M.inicioDoDia(d.getTime()); }
// Quem costuma ir junto: a volta e o que tá preso nela vão sempre; o que tem o mesmo nome próprio, ou é da mesma área nos mesmos dias, vira sugestão.
function rcJunto(id) {
  const x = rotAcha(id); if (!x) return { vai: [], sug: [] }; const vai = [], sug = [], raiz = x.k === 'v' ? null : x.raiz;
  if (raiz && raiz.volta) vai.push(raiz.id + '-volta');
  S.cfg.passos.filter((p) => p.id !== id && p.rel && (p.rel.a === id || (raiz && p.rel.a === raiz.id + '-volta'))).forEach((p) => vai.push(p.id));
  const nomes = (tt) => semEmo(tt).split(/[^\p{L}]+/u).slice(1).filter((w) => w.length > 2 && /^\p{Lu}/u.test(w)), meus = nomes(x.tit), ds = x.dias.slice().sort().join();
  S.cfg.passos.filter((p) => !p.data && p.ativo !== false).map((p) => p.id).concat(S.cfg.ancoras.filter((a) => !a.data).map((a) => a.id)).filter((k) => k !== id && !(x.k === 'v' && x.raiz.id === k) && !vai.includes(k) && !rcDe(k)).forEach((k) => { const y = rotAcha(k), nm = nomes(y.tit).some((w) => meus.includes(w)), mesma = y.area === x.area && x.area !== 'pessoal' && x.area !== 'casa' && y.dias.slice().sort().join() === ds; if (nm || mesma) sug.push([nm ? 0 : 1, k]); });
  return { vai, sug: sug.sort((a, b) => a[0] - b[0]).slice(0, 5).map((y) => y[1]) };
}
function vRecolhe() {
  const q = V.recolhe, x = rotAcha(q.id); if (!x) return ''; const g = rcDe(q.id), j = rcJunto(q.id), ate = rcAte(q), t = agora(), min = dataIso(M.inicioDoDia(t) + DIA + 12 * M.HORA), W = ($('tela') && $('tela').clientWidth) || 412, LW = Math.min(560, W), so = (id) => { const y = rotAcha(id); return (pegaEmoji(y.tit) ? pegaEmoji(y.tit) + ' ' : '') + esc(semEmo(y.tit)); };
  const chip = (m, n) => `<button type="button" class="nv-chip is-escolha ${q.modo === m ? 'is-selecionado' : 'is-filtro'}" aria-pressed="${q.modo === m}" data-a="rcModo" data-v="${m}">${n}</button>`, certo = q.modo === 'chamar' || !!ate;
  const y = (v) => 8 + 22 * 4 * (v / LW) * (1 - v / LW); let d = ''; for (let v = -8; v <= LW + 8; v += 14) d += (d ? 'L' : 'M') + v + ' ' + y(v).toFixed(1);
  return `<div class="veu nv-veu" data-a="rcFecha"><div class="folha nv-folha folha-rola tc-folha rc-folha" role="dialog" aria-label="Recolher do fio"><div class="tc-cab"><h2 class="t-titulo u-m-0">${g ? 'Tá recolhida' : 'Recolher do fio'}</h2><p class="t-corpo muted u-m-0">${g ? (g.ate ? 'volta sozinha, ' + rcData(g.ate + 12 * M.HORA) + '.' : 'volta quando tu chamar.') : 'some do dia e volta sozinha. nada conta como deixado.'}</p></div>
    <div class="rt-linha tc-linha rc-linha"><svg aria-hidden="true">${Novelo.la('vem', d)}</svg><span class="rt-foto area-${esc(x.area || 'pessoal')} ${x.fim ? 'is-per' : ''} ${g ? 'is-guarda' : ''}" style="left:50%;top:${(y(LW / 2) + 7).toFixed(1)}px"><i class="vr-prend" aria-hidden="true"></i><span class="vr-emo">${pegaEmoji(x.tit) || iconeArea(x.area)}</span><small class="nv-num">${hMin(tcHora(q.id))}</small><em><b>${esc(semEmo(x.tit))}</b></em></span></div>
    ${g ? `<button type="button" class="nv-btn nv-btn-principal u-w100" data-a="rcVolta" data-v="${esc(q.id)}">Voltar agora</button>` : ''}
    <span class="nv-rotulo">${g ? 'Ou muda até quando' : 'Até quando?'}</span><div class="nv-escolhas rc-quando" role="group" aria-label="Até quando">${chip('semana', '1 semana')}${chip('mes', '1 mês')}${chip('dia', 'num dia')}${chip('chamar', 'até eu chamar')}</div>
    ${q.modo === 'dia' ? `<label class="rc-dia"><span class="rot">Volta em</span><input class="campo" type="date" id="rc-dia" value="${q.dia || ''}" min="${min}"></label>` : ''}
    ${j.vai.length || j.sug.length ? `<span class="nv-rotulo">Recolhe junto?</span><div class="nv-escolhas rc-junto" role="group" aria-label="Recolhe junto">${j.vai.map((id) => `<button type="button" class="rc-c is-on is-preso" aria-pressed="true" data-a="rcPreso"><i aria-hidden="true">✓</i>${so(id)}</button>`).join('')}${j.sug.map((id) => { const on = q.junto.includes(id); return `<button type="button" class="rc-c ${on ? 'is-on' : ''}" aria-pressed="${on}" data-a="rcJunta" data-v="${esc(id)}"><i aria-hidden="true">${on ? '✓' : ''}</i>${so(id)}</button>`; }).join('')}</div>` : ''}
    ${g && certo && (g.ate || null) === ate && !q.junto.length ? '' : `<button type="button" class="nv-btn ${g ? 'nv-btn-quieto' : 'nv-btn-principal'} u-w100 rc-vai" data-a="rcVai" ${certo ? '' : 'disabled'}>${!certo ? 'Escolhe o dia da volta' : ate ? 'Recolher até ' + rcData(ate + 12 * M.HORA) : 'Recolher até eu chamar'}</button>`}</div></div>`;
}
function rcAbre(id) { const x = rotAcha(id); if (!x) return; const g = rcDe(id); V.rotFolha = null; V.lemFolha = null; V.recolhe = { id, modo: g ? (g.ate ? 'dia' : 'chamar') : 'semana', dia: g && g.ate ? dataIso(g.ate + 12 * M.HORA) : '', junto: [] }; render(true); }
function rcFaz(ids, ate) { // o de hoje já foi feito? então recolhe a partir de amanhã
  const t = agora(), h = M.inicioDoDia(t), k = M.chaveDia(t), ok = new Set(M.validos(S.eventos).filter((e) => (e.t === 'passo.feito' || e.t === 'periodo.comecou' || e.t === 'periodo.saiu') && M.chaveDia(e.em) === k).map((e) => e.pid)), dono = rotAcha(ids[0]);
  mudarCfg(semEmo(dono.tit) + (ids.length > 1 ? ' e mais ' + (ids.length - 1) : '') + (ate ? ': recolhi até ' + rcData(ate + 12 * M.HORA) + '. Volta sozinha.' : ': recolhi. Volta quando tu chamar.'), () => ids.forEach((id, i) => { const x = rotAcha(id); if (!x || (ate && ate <= h)) return; const v = x.o.guarda, de = v && v.de <= h && (!v.ate || v.ate > h) ? v.de : ok.has(id) || (x.k === 'a' && ok.has(x.raiz.id)) ? h + DIA + 6 * M.HORA : h; x.o.guarda = Object.assign({ de: M.inicioDoDia(de + (de === h ? 12 * M.HORA : 6 * M.HORA)), ate }, i ? { com: ids[0] } : {}); }));
  V.janCache = null;
}
function rcVolta(id) { // volta agora, e quem foi recolhido junto volta também
  const h = M.inicioDoDia(agora()), x = rotAcha(id); if (!x) return; const g = rcDe(id), lider = (g && g.com) || (x.k === 'v' && !x.o.guarda ? x.raiz.id : id), todos = S.cfg.passos.map((p) => p.id).concat(...S.cfg.ancoras.map((a) => [a.id, a.id + '-volta'])).filter((k) => { const y = rotAcha(k); return y && y.o && y.o.guarda && (k === lider || k === id || y.o.guarda.com === lider); });
  mudarCfg(semEmo(rotAcha(lider).tit) + ' voltou pro fio.', () => todos.forEach((k) => { const o = rotAcha(k).o; if (o.guarda.de < h) o.guarda.ate = h; else delete o.guarda; })); V.janCache = null;
}
// Duas semanas depois da volta, o aviso de recolhido já não serve pra nada (até lá, os dias que passaram continuam contando a história certa).
function rcLimpa() { const lim = M.inicioDoDia(agora()) - 14 * DIA; let n = 0; S.cfg.passos.concat(S.cfg.ancoras, S.cfg.ancoras.map((a) => a.volta)).forEach((o) => { if (o && o.guarda && o.guarda.ate && o.guarda.ate < lim) { delete o.guarda; n++; } }); return n; }

const diaExc = () => M.chaveDia(agora() + (V.exc || 0) * DIA);
function vExcecao() {
  const alvo = agora() + V.exc * DIA, d = M.diaSemana(alvo), ex = M.excecoes(S.eventos, alvo);
  const linhas = [];
  S.cfg.ancoras.filter((a) => a.data ? M.inicioDoDia(a.data + 12 * M.HORA) === M.inicioDoDia(alvo) : (ex.entra.has(a.id) || (a.dias.includes(d) && !ex.sai.has(a.id) && !M.folgaTira(a, ex))) && !M.recolhida(a, M.inicioDoDia(alvo))).forEach((a) => {
    linhas.push({ aid: a.id, nome: a.nome, hora: ex.hora[a.id] || a.hora, tem: !ex.cancel.has(a.id), volta: false });
    if (a.volta && !ex.cancel.has(a.id)) {
      const vid = a.id + '-volta', meu = ex.entra.has(vid) || (a.volta.dias.includes(d) && !ex.sai.has(vid)), quem = ex.quem[vid] || (meu ? 'eu' : (a.volta.outro || 'outra pessoa'));
      linhas.push({ aid: vid, nome: a.volta.nome, hora: ex.hora[vid] || a.volta.hora, tem: !ex.cancel.has(vid), volta: true, quem });
    }
  });
  const quemOps = (q) => { const qc = quemCostuma(), base = ['eu'].concat(qc !== 'outra pessoa' ? [qc] : [], ['outra pessoa']); if (!base.includes(q)) base.splice(1, 0, q); return base.map((x) => [x, x === 'eu' ? 'Eu' : x[0].toUpperCase() + x.slice(1)]); };
  return `<div class="veu nv-veu" data-a="fecharExc"><div class="folha nv-folha folha-rola" role="dialog" aria-label="Dia diferente">
    <span class="nv-rotulo">Imprevisto</span><h2 class="t-display u-m-0">${V.exc ? 'Amanhã' : 'Hoje'} tá diferente?</h2>
    <div class="linha u-gap-2">${['Hoje', 'Amanhã'].map((n, i) => `<button class="nv-chip is-escolha ${V.exc === i ? 'is-selecionado' : 'is-filtro'}" data-a="excDia" data-v="${i}">${n}</button>`).join('')}</div>
    <p class="t-legenda muted u-m-0">Vale só pra ${V.exc ? 'amanhã' : 'hoje'}. A semana modelo continua igual.</p>
    <span class="nv-rotulo">${V.exc ? 'Amanhã' : 'Hoje'} é dia de</span>
    <div class="nv-escolhas" role="group" aria-label="Tipo do dia">${TIPOS_DIA.map((m) => { const on = M.modeloDe(S.eventos, alvo) === m; return `<button type="button" class="nv-chip is-escolha ${on ? 'is-selecionado' : 'is-filtro'}" aria-pressed="${on}" data-a="exModelo" data-v="${m}">${M.NOME_MODELO[m]}</button>`; }).join('')}</div>
    <span class="nv-rotulo">Compromissos</span>
    ${linhas.length ? `<div class="nv-lista">${linhas.map((l) => `<div class="nv-linha" style="flex-wrap:wrap;padding-top:8px;padding-bottom:8px;${l.volta ? 'padding-left:32px' : ''}">
      <span class="nv-linha-texto" style="${l.tem ? '' : 'color:var(--ink-muted);text-decoration:line-through'}">${esc(l.nome)}</span>
      ${l.tem ? `<input class="nv-horario" type="time" value="${l.hora}" data-c="exHora:${l.aid}" aria-label="Horário de ${esc(l.nome)} ${V.exc ? 'amanhã' : 'hoje'}">` : ''}
      ${tog(l.tem, 'exTem', `data-v="${l.aid}" data-on="${!l.tem}"`, (l.tem ? 'Cancelar ' : 'Voltar ') + l.nome)}
      ${l.volta && l.tem ? `<div class="linha u-w100 u-gap-2"><label class="rot u-m-0" for="q-${l.aid}">Quem busca</label><span class="u-flex1">${sel(quemOps(l.quem), l.quem, 'exQuem:' + l.aid).replace('<select', '<select id="q-' + l.aid + '"')}</span></div>` : ''}</div>`).join('')}</div>`
      : '<p class="t-corpo muted u-m-0">Nenhuma tarefa com hora fixa nesse dia.</p>'}
    <p class="t-legenda muted u-m-0">Desligar a ida tira também a volta e os kits presos a ela (sem escola, sem o kit dela).</p>
    <div class="nv-trio"><button class="nv-btn nv-btn-principal" data-a="fecharExc">Pronto</button><button class="nv-btn nv-btn-quieto" data-a="exLimpar">Voltar ao normal</button></div></div></div>`;
}

// Etapas: a primeira edição copia o modelo pro evento; daí em diante, é tudo da pessoa.
const hzBy = (id) => S.cfg.horizonte.find((x) => x.id === id);
const etapasCfg = (h) => { if (!h.etapas) h.etapas = M.etapasPadrao(h).map((x) => Object.assign({}, x)); return h.etapas; };
function vEditorEtapa() {
  const h = hzBy(V.editEtapa.h); if (!h) return '';
  const nova = V.editEtapa.e === 'nova', e = nova ? { t: '', d: -3 } : (h.etapas || M.etapasPadrao(h)).find((x) => x.e === V.editEtapa.e);
  if (!e) return '';
  const semData = e.d === null;
  return `<div class="veu nv-veu" data-a="fecharEtapa"><form class="folha nv-folha" data-form="etapa" role="dialog" aria-label="Etapa">
    <span class="nv-rotulo">${esc(h.nome)} · ${nova ? 'nova etapa' : 'etapa'}</span>
    <label class="rot" for="et-nome">O que é</label><input class="campo" id="et-nome" value="${esc(e.t)}" required placeholder="Ex.: Comprar a passagem">
    <span class="nv-rotulo">Quando aparece no quadro?</span>
    <div class="nv-escolhas" role="group" aria-label="Quando aparece">${[['antes', 'Dias antes da data'], ['sem', 'Enquanto não tem data']].map((o) => `<button type="button" class="nv-chip is-escolha ${(o[0] === 'sem') === semData ? 'is-selecionado' : 'is-filtro'} etq" aria-pressed="${(o[0] === 'sem') === semData}" data-a="etQuando" data-v="${o[0]}">${o[1]}</button>`).join('')}</div>
    <div id="et-diasLinha" class="linha" ${semData ? 'hidden' : ''}><label class="rot u-m-0 u-flex1" for="et-dias">Quantos dias antes</label><input class="campo u-w-num" id="et-dias" type="number" min="0" max="365" value="${semData ? 3 : Math.abs(e.d)}"></div>
    <input type="hidden" id="et-modo" value="${semData ? 'sem' : 'antes'}">
    <div class="nv-trio"><button class="nv-btn nv-btn-principal" type="submit">Salvar</button><button class="nv-btn nv-btn-quieto" type="button" data-a="fecharEtapa">Cancelar</button></div>
    ${nova ? '' : `<button class="nv-folha-apagar" type="button" data-a="apagarEtapa">Apagar esta etapa</button>`}</form></div>`;
}

// As linhas de um dia (tarefas + horários fixos), do jeito que o fio vertical mostra: Agenda e folha do bloco usam as mesmas.
function linhasDoDia(t, base) {
  const ls = linhasDoDiaBase(t, base), d0 = M.inicioDoDia(base);
  ancorasComPeriodo().filter(ehPeriodo).forEach((r) => { const ida = ls.find((l) => l.id === r.id); if (!ida) return; ida.periodo = true;
    const est = M.chaveDia(base) === M.chaveDia(t) ? janelasDoDia(t).find((j) => j.id === r.id) : null, fim = est ? est.fim : d0 + M.hm(r.fim || '18:00') * MIN;
    ls.push({ ms: fim, k: 'periodoFim', id: r.id + '-fim', pai: r.id, titulo: 'fim · ' + Novelo.falaBaixa(r.curto || r.nome).replace(/^(o|a) /, ''), area: ida.area, estado: 'marca', feito: false, dur: 0, bloco: M.blocoDaHora(fim).nome, blocoReal: M.blocoDaHora(fim).nome, blocoRealId: M.blocoDaHora(fim).id, periodoFim: true, sub: '' }); });
  return ls;
}
function linhasDoDiaBase(t, base) {
  return M.itensDoDia(S.eventos, t, base).filter((i) => !String(i.id).endsWith('-kit')).map((i) => ({ ms: i.ms, k: i.k, id: i.id, tipo: i.face, reu: !!i.reuniao, atras: i.atras || null, pilha: i.pilha ? i.pilha.length : 0, titulo: i.titulo, area: i.area, selo: i.selo, estado: i.estado, motivo: i.motivo || null, pra: i.pra || null, por: i.por || null, feito: i.estado === 'feito', dur: i.dur || 0, perna: i.perna || (i.idaVolta && i.idaVolta.perna) || '', bloco: i.blocoNome || M.blocoDaHora(i.ms).nome,
    rotina: i.k !== 'ancora' && S.cfg.passos.some((x) => x.id === i.id), kit: i.kit && S.cfg.kits[i.kit] ? S.cfg.kits[i.kit].nome : null, blocoReal: M.blocoDaHora(i.ms).nome, blocoRealId: M.blocoDaHora(i.ms).id,
    sub: i.k === 'ancora' ? (i.externo ? i.dur + ' min' : i.perna === 'volta' ? 'volta' : i.perna === 'ida' ? 'ida' : i.junto ? 'vai e fica junto' : 'vai') : i.estado === 'feito' ? 'feito' : i.estado === 'deixado' ? respDe(i) : i.dur + ' min' }));
}
const janAgora = (tm) => janelasDoDia(agora()).find((j) => j.comecou && tm >= j.inicioReal && tm <= j.fim) || null;

// Semana fixa (domingo a sábado por padrão; cfg.inicioSemana = 1 pra segunda): vira no domingo. V.semana: 0 = esta, 1 = a que vem.
const iniSemana = () => (S.cfg.inicioSemana === 1 ? 1 : 0);
const ordemSemana = () => [0, 1, 2, 3, 4, 5, 6].map((k) => (k + iniSemana()) % 7);
function agBase(t, dia) { const hojeD = M.diaSemana(t), ini = iniSemana(), semIni = M.inicioDoDia(t) - ((hojeD - ini + 7) % 7) * DIA;
  return semIni + (V.semana || 0) * 7 * DIA + ((dia - ini + 7) % 7) * DIA + 12 * M.HORA; }
const DIA_CURTO = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
// ---------- Agenda: o varal deste dia (89) ----------
// Rotina = todo dia assim. Agenda = este dia: o mesmo varal por bloco, só que vivo. O novelo anda no fio, o que passou acende, o que vem fica apagado.
const agDiaMs = () => { const t = agora(); return agBase(t, V.dia === null ? (V.semana ? iniSemana() : M.diaSemana(t)) : V.dia); };
// Dia que já foi: na frente da pilha fica a que ele marcou Fui. Hoje e pra frente, quem decide é o motor.
function semPilha(ls, foi) { if (!foi) return ls.filter((l) => !l.atras); const r = ls.filter((l) => l.reu), g = new Set(r.filter((l) => l.pilha).map((l) => l.ms)); if (!g.size) return ls; const fora = new Set(), n = new Map();
  g.forEach((ms) => { const l = r.filter((x) => x.ms === ms), f = l.find((x) => x.feito) || l.find((x) => x.pilha && x.estado !== 'deixado') || l.find((x) => x.estado !== 'deixado') || l[0]; n.set(f.id, l.length); l.forEach((x) => { if (x !== f) fora.add(x.id); }); }); return ls.filter((l) => !fora.has(l.id)).map((l) => (l.reu && g.has(l.ms) ? Object.assign({}, l, { pilha: n.get(l.id) || 0 }) : l)); }
function agFotos(t, base) {
  const hoje = M.chaveDia(base) === M.chaveDia(t), foi = !hoje && base < t, ls = semPilha(linhasDoDia(t, base), foi), info = new Map(ls.map((l) => [l.id, l])), d0 = M.inicioDoDia(base); let ps;
  const mexidos = new Set(M.validos(S.eventos).filter((e) => e.t === 'passo.hoje' && e.dia === M.chaveDia(base) && !e.limpar).map((e) => e.pid));
  if (hoje) { const ag = M.quadroDoAgora(S.eventos, t).agora, kit = ag && String(ag.id).endsWith('-kit') && ag.rel ? ag.rel.a : null; ps = vrParadas(t, ag ? kit || ag.id : null); }
  else { const pers = new Map(M.periodos(S.eventos, base, ancorasComPeriodo().filter(ehPeriodo)).map((j) => [j.id, j])), teve = (id) => { const j = pers.get(id); return !!j && !j.deixado && (j.comecou || !j.comToque); };
    ps = ls.filter((l) => !(l.periodoFim && pers.has(l.pai) && pers.get(l.pai).deixado)).map((l) => (l.periodoFim ? { id: l.id, k: 'fim', pai: l.pai, ms: (foi && pers.has(l.pai) && pers.get(l.pai).fechadoEm) || l.ms, titulo: (info.get(l.pai) || l).titulo, area: l.area, per: true, estado: !foi ? 'vem' : teve(l.pai) ? 'ok' : 'pulou' }
    : { id: l.id, k: l.k, ms: l.ms, pilha: l.pilha || 0, titulo: l.titulo, area: l.area, per: !!l.periodo, motivo: l.motivo || '', por: l.por || '', estado: l.feito || (foi && l.periodo && teve(l.id)) ? 'ok' : l.estado === 'deixado' ? 'deixado' : foi ? (l.k === 'ancora' || l.reu ? 'foi' : 'pulou') : 'vem' })); }
  return ps.map((x) => { const l = info.get(x.id) || {}, fim = x.per && x.k !== 'fim' ? ps.find((y) => y.pai === x.id) : null;
    return Object.assign({}, x, { m: Math.round((x.ms - d0) / MIN), dur: l.dur || 15, bl: M.blocoDaHora(x.ms).id, fimM: fim ? Math.round((fim.ms - d0) / MIN) : 0,
      nome: x.per && (fim || x.k === 'fim') ? agCurto(semEmo(x.titulo)) : '', sub: x.pilha ? '+' + (x.pilha - 1) + (x.pilha > 2 ? ' juntas' : ' junta') : x.k === 'fim' ? 'fim' : l.por ? porDe(l) : x.estado === 'deixado' ? respDe(l) : mexidos.has(x.id) ? 'só ' + (hoje ? 'hoje' : 'nesse dia') : fim ? 'início' : l.perna ? l.perna : /pediu$/.test(l.selo || '') ? l.selo : '' }); }).sort((a, b) => a.ms - b.ms || (a.k === 'fim' ? 1 : 0) - (b.k === 'fim' ? 1 : 0));
}
const agCurto = (n) => { if (n.length <= 13) return n; const p = n.split(/\s+/); return p[0].length > 3 ? p[0] : p.slice(0, 2).join(' '); }; // "Trabalho Presencial" vira "Trabalho": cabe numa linha, com início ou fim embaixo
const AG_FALA = { aberta: ', rolando', ok: ', feita', agora: ', agora', pulou: ', sem resposta', deixado: ', hoje não', foi: '', vem: '' };
const agFoto = (x, left, top, diaMs) => `<button class="rt-foto ag-foto area-${esc(x.area || 'pessoal')} ${x.pilha ? 'is-pilha' : ''} is-${x.estado} ${x.motivo ? 'm-' + x.motivo : ''} ${x.per ? 'is-per' : ''}" style="left:${left.toFixed(1)}px;top:${top.toFixed(1)}px" data-rt="${esc(x.id)}" data-ms="${x.ms}" data-m="${x.m}" ${x.pilha ? 'data-v="' + x.ms + '"' : ''} data-a="${x.pilha ? 'pilhaAbre' : 'abrirItem'}" data-k="${x.k === 'fim' ? 'ancora' : x.k}" data-id="${esc(x.k === 'fim' ? x.pai : x.id)}"${diaMs ? ` data-dia="${diaMs}"` : ''} aria-label="${x.k === 'fim' ? 'Fim: ' : ''}${esc(tiraEmoji(x.titulo))}, ${M.fmtHora(x.ms)}${x.por ? ', ' + porDe(x) : x.motivo ? ', ' + respDe(x) : AG_FALA[x.estado] || ''}. Abrir"><i class="vr-prend" aria-hidden="true"></i><span class="vr-emo">${pegaEmoji(x.titulo) || iconeArea(x.area)}</span><small class="nv-num">${hFala(x.ms)}</small>${x.estado === 'ok' ? okDe(x) : ''}<em><b>${esc(x.nome || semEmo(x.titulo))}</b>${x.sub ? `<i>${esc(x.sub)}</i>` : ''}</em></button>`;
// A Agenda tem dois lados: a semana com data e a que se repete (a Rotina), de onde ela sai. O dia aberto vai junto na troca.
const agLados = (toda) => `<div class="ag-lados" role="group" aria-label="Qual semana">${[['agenda', (toda ? V.ladoSem : V.semana) ? 'Semana que vem' : 'Essa semana', !toda], ['semana', 'Toda semana', toda]].map(([v, n, on]) => `<button type="button" class="${on ? 'is-on' : ''}" aria-pressed="${!!on}" data-a="agLado" data-v="${v}">${n}</button>`).join('')}</div>`;
function vAgenda() {
  const t = agora(), hojeD = M.diaSemana(t), dia = V.dia === null ? (V.semana ? iniSemana() : hojeD) : V.dia, base = agBase(t, dia), d0 = M.inicioDoDia(base);
  const ehHoje = M.chaveDia(base) === M.chaveDia(t), foiDia = !ehHoje && base < t, diaAttr = ehHoje ? null : base, tm = Math.floor(t / MIN) * MIN, nowM = Math.round((tm - d0) / MIN); // dia que já passou: fica pra olhar, sem cobrança
  const cg = {}; M.carga(S.eventos, t).forEach((d) => { cg[M.chaveDia(d.ms)] = d; });
  const dias = ordemSemana().map((d) => { const ms = agBase(t, d), c = cg[M.chaveDia(ms)], mod = M.modeloDe(S.eventos, ms), eh = M.chaveDia(ms) === M.chaveDia(t), foi = M.inicioDoDia(ms) < M.inicioDoDia(t), dt = new Date(ms).getDate();
    return `<button class="nv-dia ${d === dia ? 'is-on' : ''} ${eh ? 'is-hoje' : ''} ${foi ? 'is-foi' : ''} ${d === dia && !foi ? 'troca-jeito' : ''} ${M.feriado(ms) ? 'is-feriado' : ''}" aria-pressed="${d === dia}" data-a="dia" data-v="${d}" aria-label="${M.NOME_DIA[d]} ${dt}${M.feriado(ms) ? ', ' + esc(ferTxt(M.feriado(ms), 0)) : ''}${eh ? ', hoje' : ''}, ${M.NOME_MODELO[mod] || ''}${c ? ', ' + c.nivel : ''}"><span class="dia-nome">${DIA_CURTO[d]}</span><b class="dia-num nv-num">${dt}</b><small>${eh ? 'hoje' : ({ home: 'home', correria: 'pres.', leve: 'pres.', livre: 'folga' })[mod] || ''}</small></button>`; }).join('');
  const fotos = agFotos(t, base), bls = S.cfg.blocos || [], W = ($('tela') && $('tela').clientWidth) || 412, POR = Math.max(3, Math.min(8, Math.floor(W / 88))), X = (k) => W * (k + 0.5) / POR, blHoje = ehHoje ? M.blocoDaHora(tm).id : null; let nl = 0;
  const pers = fotos.filter((x) => x.per && x.k !== 'fim' && x.estado !== 'deixado'), jAb = ehHoje ? janelasDoDia(t).find((j) => (j.periodo || j.comToque) && j.comecou && tm >= j.inicioReal && (j.comToque || tm < j.fim) && fotos.some((x) => x.id === j.id)) || null : null; // o que tá rolando deixa o fio roxo, do começo de verdade até agora
  const linha = (l, k0, k1) => { // l: fotos; k0–k1: o pedaço do dia que esse fio cobre, em minutos
    const ant = nl++, Y = (x) => 17 + 15 * 4 * (x / W) * (1 - x / W) * (0.55 + 0.45 * l.length / POR) + 2.5 * Math.sin(x / 58 + ant * 2.1), cv = (a, b) => { let q = ''; const n = Math.max(2, Math.ceil(Math.abs(b - a) / 14)); for (let i = 0; i <= n; i++) { const x = a + (b - a) * i / n; q += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + Y(x).toFixed(1); } return q; };
    const em = (m) => { if (m <= k0) return -8; if (m >= k1) return W + 8; const pt = [[k0, -8]]; l.forEach((x, k) => { const a = Math.max(k0, x.m), z = Math.min(l[k + 1] ? l[k + 1].m : k1, x.m + (x.per ? 5 : x.dur)); pt.push([a, X(k) - 24]); if (z > a) pt.push([z, X(k) + 28]); }); pt.push([k1, W + 8]); for (let i = 1; i < pt.length; i++) if (m <= pt[i][0]) { const p = pt[i - 1], r = pt[i]; return p[1] + (r[1] - p[1]) * (m - p[0]) / Math.max(1, r[0] - p[0]); } return W + 8; };
    const aqui = ehHoje && nowM >= k0 && nowM < k1, xn = foiDia ? W + 8 : ehHoje ? em(nowM) : -8, xv = aqui ? Math.max(23, Math.min(W - 23, xn)) : xn; let pano = '';
    pers.forEach((q) => { const den = l.map((x, k) => (x.id === q.id || x.pai === q.id || (x.m >= q.m && x.m < q.fimM) ? k : -1)).filter((k) => k >= 0); if (!den.length) return; const a = den[0], b = den[den.length - 1], x0 = l[a].id === q.id ? X(a) - 38 : -8, x1 = l[b].pai === q.id ? X(b) + 38 : b === l.length - 1 ? W + 8 : X(b) + 42; pano += `<path class="rt-pano" d="${cv(x0, x1)}V152H${x0.toFixed(1)}Z"/>`; });
    const pI = jAb ? Math.round((perDesde(jAb, fotos) - d0) / MIN) : null, xp = jAb ? (nowM > k0 && pI < k1 ? em(pI) : W + 8) : W + 8;
    return `<div class="rt-linha ag-linha ${l.length ? '' : 'is-vazia'} ${aqui ? 'tem-agora' : ''}"><svg aria-hidden="true">${pano}${Novelo.la('vem', cv(-8, W + 8))}${xv > -8 ? Novelo.la('foi', cv(-8, Math.min(xv, xp))) : ''}${jAb && xv > xp + 1 ? Novelo.la('dentro', cv(xp, xv)) : ''}</svg>${l.map((x, k) => agFoto(x, X(k), Y(X(k)) + 7, diaAttr)).join('')}${aqui ? `<button class="ag-novelo ${jAb && xv > xp + 1 ? 'is-roxo' : ''}" data-a="agPainel" style="left:${xv.toFixed(1)}px;top:${Y(xv).toFixed(1)}px;--hx:${Math.max(0, 34 - xv) + Math.min(0, W - 34 - xv)}px" aria-label="Agora, ${M.fmtHora(tm)}. Ver em Hoje"><span class="nv-novelo-gira">${NOVELO_SVG}</span><span class="vr-hora nv-num">${M.fmtHora(tm)}</span></button>` : ''}</div>`; };
  const corpo = bls.map((bl, ib) => { const a = M.hm(ib > 0 ? bls[ib - 1].ate : iniDia()), z = bl.ate === '24:00' ? 24 * 60 : M.hm(bl.ate), its = fotos.filter((x) => x.bl === bl.id), aqui = blHoje === bl.id, passou = ehHoje && !aqui && z <= nowM; if (!its.length && (passou || foiDia)) return ''; // bloco vazio que já foi não ocupa a tela
    const ls = []; for (let i = 0; i < its.length; i += POR) ls.push(its.slice(i, i + POR)); if (!ls.length) ls.push([]);
    const fim = aqui ? 48 * 60 : z, rows = ls.map((l, i) => linha(l, i ? l[0].m : aqui && ib === 0 ? -1 : Math.min(a, l.length ? l[0].m : a), i < ls.length - 1 ? ls[i + 1][0].m : ehHoje && !aqui ? (z <= nowM ? nowM : Math.max(z, nowM + 1)) : fim)).join('');
    const chave = M.chaveDia(base) + '|' + bl.id, ab = V.agEstado && chave in V.agEstado ? V.agEstado[chave] : !passou, ult = its[its.length - 1], de = Math.max(aqui ? Math.ceil((nowM + 5) / 5) * 5 : a, ult && ult.m + ult.dur < z ? ult.m + ult.dur : a), faixa = hMin(a) + '–' + (bl.ate === '24:00' ? '0h' : hMin(z)); // o bloco que já passou começa fechado; toca pra abrir
    return `<details class="ag-bloco ${passou ? 'is-passou' : ''} ${aqui ? 'is-aqui' : ''}" data-bloco="${esc(bl.nome)}" data-id="${esc(bl.id)}" data-chave="${esc(chave)}" ${ab ? 'open' : ''}><summary><span class="nv-rotulo">${esc(nomeCurto(bl.nome))}</span><span class="ag-faixa">${faixa}</span>${passou || foiDia ? '' : `<span class="rt-vaga" data-h="${minHora(Math.ceil(Math.min(23 * 60 + 30, de) / 5) * 5)}" data-v="${esc(bl.id)}" aria-hidden="true"><i class="vr-prend"></i></span>`}</summary>${rows}</details>`; }).join('');
  const modD = M.modeloDe(S.eventos, base), trocou = !foiDia && M.NOME_MODELO[modD] !== M.NOME_MODELO[S.cfg.modeloDoDia[dia]];
  const nReorg = ehHoje ? new Set(M.validos(S.eventos).filter((e) => e.t === 'passo.hoje' && e.reorg && e.dia === M.chaveDia(t)).map((e) => e.pid)).size : 0;
  return `<div class="entre topo-tela topo-painel"><h1 class="t-display u-m-0">Agenda</h1>${vBilhete(base)}${avatar()}</div>
    ${agLados(false)}
    <div class="ag-semana">${V.semana ? '<button class="link-quieto ag-semana-seta" data-a="agSemana" data-v="0">‹ essa semana</button>' : ''}<span class="t-legenda muted"${V.semana ? ' aria-label="semana que vem"' : ''}>${new Date(agBase(t, iniSemana())).getDate()} a ${new Date(agBase(t, (iniSemana() + 6) % 7)).getDate()} de ${['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][new Date(agBase(t, (iniSemana() + 6) % 7)).getMonth()]}</span>
      ${V.semana ? '<button class="link-quieto ag-semana-seta" data-a="aba" data-v="planejamento">o que vem ›</button>' : '<button class="link-quieto ag-semana-seta" data-a="agSemana" data-v="1">semana que vem ›</button>'}</div>
    <div class="nv-dias rt-sem ${foiDia ? 'de-dia-foi' : ''}" role="group" aria-label="Dia">${dias}</div>
    ${vSugReorg()}
    ${trocou ? `<div class="ag-acoes tc-volta"><span class="nv-fala muted">${diaMin(dia)} ${TC_NOME[modD]}, só ${tcSo(base)}.</span><button class="link-quieto" data-a="tcVolta">voltar pra ${TC_NOME[tcPadrao(base)].replace('de ', '')}</button></div>` : ''}
    ${nReorg ? `<div class="ag-acoes"><button class="link-quieto" data-a="reorgNormal">voltar hoje ao normal (${nReorg} ${nReorg > 1 ? 'mudanças' : 'mudança'})</button></div>` : ''}
    <div class="agenda-corpo" id="ag-fio" data-desliza-dia="1">${fotos.length ? '' : `<p class="nv-fala muted u-m-0">nada pendurado ${foiDia ? 'nesse dia' : 'ainda'}.</p>`}${corpo}</div>${fotos.length && !foiDia ? '<p class="nv-fala ct-dica">toca na foto pra abrir. segura e leva pra outra hora ou outro dia, sem mexer na Rotina.</p>' : ''}`;
}
// O que dá pra levar de um lugar pro outro, só nesse dia: o que é da rotina e o que é solto. Feito, fim e hora fixa ficam onde estão, e dizem por quê.
function agAcha(id) {
  const t = agora(), base = agDiaMs(), x = agFotos(t, base).find((y) => y.id === id); if (!x) return { nao: 'Não achei essa foto.' }; if (id.startsWith('ag-')) return { nao: 'Essa vem da agenda do celular. Muda por lá.' };
  if (M.inicioDoDia(base) < M.inicioDoDia(t)) return { nao: 'Esse dia já foi. Toca na foto pra ver.' };
  if (x.k === 'fim') return { nao: 'O fim anda com o começo. Toca pra mudar.' }; if (x.estado === 'ok') return { nao: 'Essa já foi feita. Toca pra ajustar.' }; if (x.estado === 'aberta') return { nao: 'Esse tá rolando. Toca pra fechar.' };
  const c = String(id).startsWith('cap-') ? M.capturas(S.eventos, t).find((y) => 'cap-' + y.cid === id) : null, p = S.cfg.passos.find((y) => y.id === id);
  return { k: c ? 'c' : p ? 'p' : 'a', o: c || p, tit: x.titulo, area: x.area, hora: minHora(x.m), m: x.m, dur: x.dur, base, junto: null, dias: [] };
}
function agSoltaDia(id, x, n) { const t = agora(), ms = agBase(t, n), alvo = M.inicioDoDia(ms), d = new Date(ms), nm = semEmo(x.tit), quando = alvo === M.inicioDoDia(t) ? 'hoje' : alvo === M.inicioDoDia(t) + DIA ? 'amanhã' : diaMin(n) + ', dia ' + d.getDate();
  if (alvo < M.inicioDoDia(t)) { aviso('Esse dia já foi.'); return false; }
  if (x.k === 'c') { agir(nm + ' foi pra ' + quando + (x.o.hora ? ', às ' + hTxt(x.o.hora) : '') + '.', 'Desfazer', () => emitir('captura.editada', { cid: x.o.cid, titulo: x.o.titulo, area: x.o.area, prazo: alvo, hora: x.o.hora || null, ate: false })); return true; }
  if (x.k === 'a') { aviso(nm + ' tem hora fixa. Pra mudar só um dia, toca nela.'); return false; }
  if (M.passosDoDia(S.eventos, ms).some((p) => p.id === id)) { aviso(nm + ' já tá pendurada ' + naDia(n) + '.'); return false; }
  agir('Só dessa vez: ' + nm + ' foi pra ' + quando + '.', 'Desfazer', () => emitir('passo.mudado', { pid: id, de: M.chaveDia(x.base), para: M.chaveDia(ms) })); return true; }
function agSoltaHora(id, x, m) { const t = agora(), h = minHora(m), nm = semEmo(x.tit), hoje = M.chaveDia(x.base) === M.chaveDia(t), bloco = M.blocoDaHora(M.inicioDoDia(x.base) + m * MIN).id, cola = agFotos(t, x.base).find((q) => q.k === 'ancora' && !q.per && q.m >= m && q.m < m + x.dur), fica = cola ? ' Fica em cima de ' + semEmo(cola.titulo) + ', ' + hMin(cola.m) + '.' : '';
  if (x.k === 'c') agir('Pendurei: ' + nm + ' às ' + hMin(m) + '.' + fica, 'Desfazer', () => emitir('captura.editada', { cid: x.o.cid, titulo: x.o.titulo, area: x.o.area, prazo: M.inicioDoDia(x.base), hora: h, bloco, ate: false }));
  else { agir('Só ' + (hoje ? 'hoje' : 'nesse dia') + ': ' + nm + ' às ' + hMin(m) + '.' + fica, 'Desfazer', () => emitir('passo.hoje', { dia: M.chaveDia(x.base), pid: id, muda: { bloco, hora: h }, reorg: true })); if (hoje && !V.reorgSug) { V.reorgSug = sugestaoFixa(); if (V.reorgSug) render(true); } } }
function idsReorgHoje(t) { return M.validos(S.eventos).filter((e) => e.t === 'passo.hoje' && e.reorg && e.dia === M.chaveDia(t)).map((e) => e.id); }
// Ponte pro fixo: mexeu a mesma tarefa pro mesmo horário em 3 dias? O app pergunta se vira o normal.
function sugestaoFixa() {
  const nao = S.cfg.reorgNao || [], por = {};
  M.validos(S.eventos).filter((e) => e.t === 'passo.hoje' && e.reorg && e.muda && e.muda.hora).forEach((e) => { (por[e.pid] = por[e.pid] || {})[e.dia] = e.muda; });
  for (const pid of Object.keys(por)) {
    const p = S.cfg.passos.find((x) => x.id === pid); if (!p || nao.includes(pid)) continue;
    const ms = Object.values(por[pid]), ult = ms[ms.length - 1], perto = ms.filter((m) => Math.abs(M.hm(m.hora) - M.hm(ult.hora)) <= 15).length;
    if (perto >= 3 && p.hora !== ult.hora) return { pid, titulo: p.titulo, hora: ult.hora, bloco: ult.bloco, vezes: perto };
  }
  return null;
}
function vSugReorg() {
  const s = V.reorgSug; if (!s) return '';
  return `<section class="bloco sug-fixa" role="status"><span class="nv-rotulo">Teu jeito</span><p class="t-corpo u-mt-1 u-mr-0 u-mb-3 u-ml-0">Já pôs <b>${esc(s.titulo)}</b> perto das ${s.hora.replace(':', 'h')} em ${s.vezes} dias. Deixar assim na Rotina?</p>
    <button class="nv-btn nv-btn-principal" data-a="reorgFixar">Deixar assim sempre</button><button class="link u-self-centro u-mt-2" data-a="reorgSugNao">Agora não</button></section>`;
}

// Meta viva: um pote que enche com cada dia feito (o mesmo jeito do baseado: o desenho é o dado).
// Os dias desta semana que contaram pra meta (bolinhas, sem vermelho).
function diasDaMeta(mid, t) {
  const cfgM = (S.cfg.missoes || []).find((x) => x.id === mid); if (!cfgM) return '';
  const c = cfgM.conta || {}, conta = (pid) => (c.pids || []).includes(pid) || (!!c.etiqueta && S.cfg.passos.some((p) => p.id === pid && M.temEtiqueta(p, c.etiqueta)));
  const sem = M.inicioSemana(t), dias = new Set(M.validos(S.eventos).filter((e) => e.t === 'passo.feito' && e.em >= sem && conta(e.pid)).map((e) => M.chaveDia(e.em)));
  return `<span class="meta-dias">${[0, 1, 2, 3, 4, 5, 6].map((i) => { const d = sem + i * DIA + 12 * 60 * MIN, k = M.chaveDia(d); return `<i class="${dias.has(k) ? 'is-ok' : ''} ${k === M.chaveDia(t) ? 'is-hoje' : ''}" title="${LETRA_D[new Date(d).getDay()]}"></i>`; }).join('')}</span>`;
}
// Metas: um cesto de novelos. Cada dia feito é uma volta; o contorno pontilhado é o tamanho cheio. Fechou, vai pra prateleira.
const voltasTxt = (m) => (!m.feitos ? 'esperando a primeira volta' : m.completa ? 'novelo cheio' : m.feitos + (m.feitos === 1 ? ' volta' : ' voltas'));
function prateleira(t) { // semanas fechadas, das últimas 8 (só metas de semana)
  const out = [], sem = M.inicioSemana(t), ids = new Set((S.cfg.missoes || []).filter((m) => m.janela !== '4sem' && !m.pausada).map((m) => m.id)); if (!ids.size) return out;
  for (let k = 1; k <= 8; k++) { const ini = sem - k * 7 * DIA; M.missoes(S.eventos, ini + 6 * DIA + 20 * 60 * MIN).filter((m) => ids.has(m.id) && m.completa).forEach((m) => out.push({ nome: m.nome, area: m.area, ini })); }
  return out;
}
function vMetas() {
  const t = agora(), ms = M.missoes(S.eventos, t), pr = prateleira(t);
  return `${topo('Cada dia feito é uma volta', 'Metas')}
    ${ms.length ? '' : Novelo.vazio({ titulo: 'Nenhum novelo ainda', texto: 'Escolhe uma coisa que tu quer fazer mais. Cada vez que fizer, o novelo dá uma volta.' })}
    <div class="cesto">${ms.map((m) => `<button class="cesto-item area-${esc(AREAS[m.area] ? m.area : 'pessoal')} ${m.pausada ? 'is-pausada' : ''} ${m.completa ? 'is-cheio' : ''}" data-a="editMissao" data-v="${m.id}" aria-label="${esc(m.nome)}: ${voltasTxt(m)}. Abrir">
      <span class="cesto-novelo"><i class="cesto-cheio" aria-hidden="true"></i>${Novelo.cresce({ pct: m.meta ? m.feitos / m.meta : 0, completo: m.completa })}</span>
      <span class="cesto-nome">${esc(m.nome)}</span><span class="cesto-sub">${m.pausada ? 'descansando' : voltasTxt(m)}</span>${diasDaMeta(m.id, t)}</button>`).join('')}
      <button class="cesto-item is-novo" data-a="editMissao" data-v="nova"><span class="cesto-mais" aria-hidden="true">+</span><span class="cesto-nome">Novo novelo</span></button></div>
    ${pr.length ? `<span class="nv-rotulo">Na prateleira</span><div class="prateleira" role="list">${pr.map((x) => `<span class="prat-item area-${esc(AREAS[x.area] ? x.area : 'pessoal')}" role="listitem">${Novelo.cresce({ pct: 1, completo: true })}<b>${esc(x.nome)}</b><small>semana de ${dataBr(x.ini)}</small></span>`).join('')}</div>` : ms.length ? '<p class="t-legenda muted u-m-0">Novelo cheio na semana vai pra prateleira. Se não encher, recomeça na segunda, sem placar.</p>' : ''}`;
}

// Planejamento: a fábrica de atividades. Eventos (horizonte) e projetos numa tela só.
// O que vem (117): a Agenda, mais pra frente. Esta semana, semana que vem, o que vem: o mesmo fio andando.
const vPlanejamento = () => `<div class="entre topo-tela topo-painel"><h1 class="t-display u-m-0">O que vem</h1>${avatar()}</div><div class="ag-semana"><button class="link-quieto ag-semana-seta" data-a="agSemana" data-v="1">‹ semana que vem</button><button class="link-quieto ag-semana-seta" data-a="agSemana" data-v="0">essa semana</button></div>${vLembretes()}`;
// Lembretes (fio): o que te pedem e outras coisas pra não esquecer. Sem Feito; tirar tem Desfazer.
// No horizonte: o mesmo varal, mais pra frente. O que é pra fazer é foto, o que é só pra lembrar é bilhete. Perto é aceso, longe é apagado.
// O horizonte: o dia certo de cada lembrete, a ordem (data e hora) e a distância falada
const hzDiaDe = (l) => M.inicioDoDia(l.data + 12 * 3600000); // data salva à meia-noite ou ao meio-dia: conta o dia certo
const HZ_MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
function hzFalta(l, hoje) { const k = Math.round((hzDiaDe(l) - hoje) / DIA), d = new Date(hzDiaDe(l)), h = new Date(hoje), mesmoMes = d.getMonth() === h.getMonth() && d.getFullYear() === h.getFullYear();
  const sem = (ms) => ms - ((new Date(ms).getDay() - iniSemana() + 7) % 7) * DIA, semanas = Math.round((sem(hzDiaDe(l)) - sem(hoje)) / (7 * DIA));
  return k === 0 ? 'hoje' : k === 1 ? 'amanhã' : k < 7 ? ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'][d.getDay()] : semanas === 1 ? 'semana que vem' : mesmoMes ? 'ainda este mês' : 'lá pra ' + HZ_MESES[d.getMonth()]; }
// Lembrete e tarefa com data, na mesma lista (o que se repete toda semana fica no grupo dele).
const hzAdiante = (t) => M.adiante(S.eventos, t).filter((x) => x.n !== null && !x.semanal).map((x) => Object.assign({}, x, { texto: x.titulo, data: x.dia, tarefa: x.k !== 'lembrete' })), hzComFer = (t) => comFeriado(hzAdiante(t), t, 90);
function vLembretes() {
  const t = agora(), hoje = M.inicioDoDia(t), ls = S.cfg.lembretes || [], semana = ls.filter((l) => !l.data && l.dias), comData = hzComFer(t); // o mais perto pela data E pela hora; o que passou sai sem rastro
  const W = ($('tela') && $('tela').clientWidth) || 412, POR = Math.max(3, Math.min(8, Math.floor(W / 88))), X = (k) => W * (k + 0.5) / POR; let nl = 0;
  const linha = (l) => { const a = nl++, Y = (x) => 17 + 15 * 4 * (x / W) * (1 - x / W) * (0.55 + 0.45 * l.length / POR) + 2.5 * Math.sin(x / 58 + a * 2.1); let q = ''; for (let x = -8; x <= W + 8; x += 14) q += (q ? 'L' : 'M') + x + ' ' + Y(x).toFixed(1);
    return (cls) => `<div class="rt-linha"><svg aria-hidden="true">${Novelo.la('vem', q)}</svg>${l.map((x, k) => hzFoto(x, `left:${X(k).toFixed(1)}px;top:${(Y(X(k)) + 7).toFixed(1)}px`, cls)).join('')}</div>`; };
  const trecho = (nome, l, cls) => { if (!l.length) return ''; let h = ''; for (let i = 0; i < l.length; i += POR) h += linha(l.slice(i, i + POR))(cls); return `<section class="hz-trecho ${cls || ''}"><h2 class="nv-rotulo u-m-0">${nome}</h2>${h}</section>`; };
  const prox = comData[0] || null, resto = comData.slice(1);
  const hero = prox ? (() => { const d = new Date(prox.dia), y = (x) => 14 + 15 * Math.sin(Math.PI * Math.max(0, Math.min(1, x / W)));
    let q = '', v = ''; for (let x = -6; x <= W + 6; x += 10) { const p = (q ? 'L' : 'M') + x + ' ' + y(x).toFixed(1); q += p; if (x <= 34) v += p; }
    return `<div class="ct-vez hz-vez"><svg aria-hidden="true">${Novelo.la('vem', q)}${Novelo.la('foi', v)}</svg><span class="hz-hoje" aria-hidden="true" style="top:${(y(34) - 15).toFixed(1)}px">${Novelo.novelo({ tamanho: 'sm', parado: true })}<small>hoje</small></span>
      <article class="pt-hero hz-hero area-${esc(prox.area || 'pessoal')} ${hzLembra(prox) ? 'is-lembra' : ''} ${prox.n <= 1 ? 'is-perto' : ''}" aria-label="O mais perto: ${esc(hzNome(prox))}"><i class="vr-prend e" aria-hidden="true"></i><i class="vr-prend d" aria-hidden="true"></i>
      <button class="pt-hero-abre" ${hzAbre(prox)} aria-label="${esc(hzNome(prox))}. Abrir"><span class="ct-im"><span class="vr-emo">${hzEmo(prox)}</span></span><span class="ct-txt"><span class="hz-hero-chip">${prox.n > 1 && prox.n < 7 ? 'daqui a ' + prox.n + ' dias' : hzFalta({ data: prox.dia }, hoje)}${prox.ate ? ', ou antes' : ''}</span><span class="cartao-tit">${esc(hzNome(prox))}</span><span class="ct-sub">${DIA_CURTO[d.getDay()]}, ${d.getDate()} de ${HZ_CURTO[d.getMonth()]}${prox.hora ? ' · ' + hTxt(prox.hora) : ''}</span></span></button>
      ${prox.k === 'volta' ? `<div class="acoes-2 de-2"><button class="nv-btn nv-btn-secundario" data-a="rcVolta" data-v="${esc(prox.id)}">Voltar agora</button><button class="nv-btn nv-btn-quieto" data-a="recolhe" data-v="${esc(prox.id)}">Mudar o dia</button></div>` : prox.k === 'feriado' ? ((f) => (f && f.pede ? `<div class="acoes-cartao"><button class="nv-btn nv-btn-secundario u-w100" data-a="ferAbre" data-v="${prox.fer}">Vai ser de folga?</button></div>` : ''))(ferDia(prox.fer)) : hzLembra(prox) ? `<div class="acoes-2 de-2"><button class="nv-btn nv-btn-secundario" data-a="lemAntesTarefa" data-v="${esc(prox.id)}">+ Tarefa antes</button><button class="nv-btn nv-btn-quieto" data-a="lemVirar" data-v="${esc(prox.id)}">Virar tarefa</button></div>` : ((f) => (f ? `<div class="acoes-cartao">${acoesDaFoto(f, t, {}, {})}</div>` : ''))(fotoDe(prox.id, prox.dia + 12 * 60 * MIN))}</article></div>`; })() : '';
  return `<p class="hz-sub">tem dia marcado e tá fora da rotina. foto é pra fazer, bilhete é só pra lembrar.</p>
    ${!ls.length && !comData.length ? Novelo.vazio({ titulo: 'nada vindo por aí', texto: 'Médico, aniversário, tarefa com dia: toca no + e pendura aqui.' }) : ''}
    ${hero}<div class="hz-tela" id="hz-fio">${trecho('nos próximos dias', resto.filter((x) => x.n < 7))}${trecho('mais pra frente', resto.filter((x) => x.n >= 7 && x.n < 31), 'is-medio')}${trecho('lá longe', resto.filter((x) => x.n >= 31), 'is-longe')}${trecho('toda semana', semana.map((l) => ({ k: 'lembrete', id: l.id, titulo: l.texto, area: l.area, dias: l.dias, hora: l.hora || null })))}</div>
    ${!ls.length && comData.length && comData.every((x) => x.k === 'feriado') ? '<p class="nv-fala ct-dica">médico, aniversário, tarefa com dia: toca no + e pendura aqui.</p>' : resto.some((x) => x.k !== 'feriado') ? '<p class="nv-fala ct-dica">segura e leva pra outro dia.</p>' : ''}`;
}

// A semana. Seg a qui: até aqui, os sete dias no fio. Sex a dom: escolhe o que fica pro fim de semana e enrola tudo num novelo só.
// Enrolada (ou de antes): um novelo com a lã de cada área. As de antes ficam na prateleira, sem número.
function vRevisao() {
  const t = agora(), r = M.revisao(S.eventos, t), k = diaDaSemana(t), aberta = k < 4;
  if (V.escolha === null) V.escolha = r.escolhidas.filter((c) => r.fila.some((x) => x.cid === c));
  const antes = [1, 2, 3, 4, 5, 6].map((n) => M.semanaDe(S.eventos, t, n)).filter((x) => x.feitos), vendo = V.semVer ? antes.find((x) => x.atras === V.semVer) || null : null;
  const de = (x) => dataBr(x.ini + 12 * 60 * MIN) + ' a ' + dataBr(x.ini + 6 * DIA + 12 * 60 * MIN), letras = ['seg', 'ter', 'qua', 'qui', 'sex', 'sáb', 'dom'];
  const deQue = (x) => x.areas.length ? `<p class="sem-areas" aria-label="De que ela foi feita, do maior pro menor">${x.areas.slice(0, 6).map((a) => `<span class="area-${esc(a.id)}"><span class="ponto"></span>${esc(String(AREAS[a.id] || a.id).toLowerCase())}</span>`).join('')}</p>` : '';
  const enrolada = !vendo && r.fechada && !V.semReabre, x = vendo || r, max = Math.max(1, ...antes.map((a) => a.feitos), r.feitos);
  const ok = (txt) => `<div class="linha"><span class="check-neutro"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7.5l2.5 2.5L11 4"/></svg></span><span class="t-corpo">${txt}</span></div>`;
  const fica = r.escolhidas.map((c) => M.capturas(S.eventos).find((y) => y.cid === c)).filter((c) => c && !c.feita);
  const bola = `<section class="bloco sem-bloco is-enrolada ${V.semPula ? 'pula' : ''}">${Novelo.semanaEnrolada({ areas: x.areas, ponta: true, tam: 2.6 })}<p class="nv-fala t-subtitulo u-m-0">${esc(resumoCarinhoso(vendo ? Object.assign({ esperas: 0 }, x) : r))}</p>${deQue(x)}
      ${enrolada && fica.length && k > 3 ? `<p class="t-corpo u-m-0 sem-fica"><span class="t-legenda muted">${k === 6 ? 'pra hoje' : 'pro fim de semana'}</span>${fica.map((c) => `<button class="link" data-a="pontaAbrir" data-c="${esc(c.cid)}">${esc(c.titulo)}</button>`).join('')}</p>` : ''}
      ${vendo ? `<button class="link" data-a="semVer" data-v="">‹ voltar pra esta semana</button>` : enrolada && k > 3 && !(k === 6 && new Date(t).getHours() >= 18) && r.fila.length ? '<button class="link-quieto" data-a="semReabre">mexer no que ficou pro fim de semana</button>' : ''}</section>`;
  const fio = `<section class="bloco sem-bloco">${Novelo.semana((r.porDia || []).map((n, i) => ({ rotulo: letras[i], n, hoje: i === k, futuro: i > k })))}<p class="nv-fala t-corpo u-m-0">${esc(resumoCarinhoso(r, aberta))}</p>${deQue(r)}${aberta ? '<p class="t-legenda muted u-m-0">na sexta dá pra enrolar tudo num novelo só.</p>' : ''}</section>`;
  V.semPula = false;
  // O que fica pro fim de semana: as pontas no mesmo fio em zigue-zague; escolher é dar o laço.
  const podeEscolher = !vendo && !aberta && !enrolada && !(k === 6 && new Date(t).getHours() >= 18), lista = r.fila.slice().sort((a, b) => (V.escolha.includes(b.cid) ? 1 : 0) - (V.escolha.includes(a.cid) ? 1 : 0) || a.em - b.em).slice(0, V.filaToda ? 99 : 6), pares = []; if (V.semOrdem) { const o = V.semOrdem; lista.sort((a, b) => (o.indexOf(a.cid) + 1 || 99) - (o.indexOf(b.cid) + 1 || 99)); } V.semOrdem = podeEscolher ? lista.map((c) => c.cid) : null; for (let i = 0; i < lista.length; i += 2) pares.push(lista.slice(i, i + 2)); // tocar não muda a ordem
  const pega = (c, i) => { const on = V.escolha.includes(c.cid); return `<div class="pt area-${esc(c.area)} ${on ? 'is-cabe' : ''}" style="--i:${i}"><span class="pt-ponta" aria-hidden="true">${Novelo.pontaSolta({ comp: 18, cabe: on, inteira: false })}${on ? `<i class="sem-laco">${Novelo.nos.no}</i>` : ''}</span>
      <div class="pt-placa"><button class="pt-btn" data-a="escolher" data-c="${esc(c.cid)}" aria-pressed="${on}"><span class="pt-txt"><span class="pt-tit">${esc(c.titulo)}</span><span class="pt-sub"><span class="ponto"></span>${on ? '<b class="pt-cabe">amarrada</b>' : esc(AREAS[c.area] || '')}</span></span></button></div><span class="pt-fim" aria-hidden="true">${on ? '' : Novelo.fiapo(false)}</span></div>`; };
  const escolhe = !podeEscolher ? '' : r.fila.length ? `<div class="entre"><span class="nv-rotulo">${k === 6 ? 'Pra hoje, se quiser' : 'Pro fim de semana, se quiser'}</span><span class="t-legenda muted">até 3</span></div><div class="pt-varal is-pega">${pares.map((par, n) => `<div class="pt-fila">${laFila(n, n === pares.length - 1, par.length === 1)}${par.map((c, i) => pega(c, n * 2 + i)).join('')}</div>`).join('')}</div>${r.fila.length > 6 && !V.filaToda ? '<button class="link u-self-inicio" data-a="semFila">ver todas as pontas ›</button>' : ''}` : '';
  const sug = vendo ? null : S.cfg.passos.filter((p) => p.ativo !== false && !V.realOk.has(p.id)).map((p) => ({ p, real: M.tempoReal(S.eventos, t, p) })).filter((y) => y.real)[0], ach = !vendo && IA ? IA.efeitosDomino(iaLogs()).slice(0, 2) : [];
  return `${topo('Sem pressa', vendo ? (vendo.atras === 1 ? 'Semana passada' : 'Semana de ' + dataBr(vendo.ini + 12 * 60 * MIN)) : aberta ? 'A semana até aqui' : 'Como foi a semana', vendo ? 'revisao' : null)}
    ${vendo || enrolada ? bola : fio}
    ${escolhe}
    ${!vendo && !aberta && !enrolada ? '<button class="nv-btn nv-btn-principal" data-a="fecharSemana">Enrolar a semana</button>' : ''}
    ${ach.length ? `<section class="bloco u-col u-gap-2"><span class="nv-rotulo">Coisas que funcionaram</span>${ach.map((y) => ok(esc(y.texto))).join('')}<p class="t-legenda muted u-m-0">Só tu com tu mesmo, nas últimas semanas.</p></section>` : ''}
    ${sug ? `<section class="bloco u-col u-gap-3"><span class="nv-rotulo">Tempo de verdade</span><p class="t-corpo u-m-0"><b>${esc(sug.p.titulo)}</b>: no plano ${sug.p.dur} min, costuma levar uns ${sug.real}.</p>
        <div class="grade2"><button class="nv-btn nv-btn-secundario" data-a="ajustarReal" data-p="${sug.p.id}" data-v="${sug.real}">Ajustar pra ${sug.real}</button><button class="nv-btn nv-btn-quieto" data-a="realOk" data-p="${sug.p.id}">Deixa</button></div></section>` : ''}
    ${antes.length ? `<span class="nv-rotulo">Na prateleira</span><div class="prateleira sem-prat" role="list">${antes.map((a) => `<button class="prat-item ${vendo && vendo.atras === a.atras ? 'is-sel' : ''}" role="listitem" data-a="semVer" data-v="${a.atras}" aria-label="Semana de ${de(a)}. Ver"><span class="sem-prat-bola">${Novelo.semanaEnrolada({ areas: a.areas, tam: (0.8 + 0.45 * a.feitos / max).toFixed(2) })}</span><b>${a.atras === 1 ? 'passada' : dataBr(a.ini + 12 * 60 * MIN)}</b></button>`).join('')}</div>` : ''}
    ${vendo ? '' : `<nav class="nv-lista" aria-label="Peso dos próximos dias"><button class="nv-linha linhabotao" data-a="aba" data-v="carga"><span class="nv-linha-texto">Peso dos próximos dias</span><span class="nv-linha-valor">leve ou cheio</span>${SETA}</button></nav>`}`;
}

function vCarga() {
  const t = agora(), cg = M.carga(S.eventos, t), sug = cg.find((d) => d.sugestao && !V.cargaOk.has(d.sugestao.id));
  const real = IA ? IA.cargaReal(M.validos(S.eventos), t, M) : [], aperta = real.find((d) => d.fator < 0.95 && d.estoura);
  return `${topo('Próximos 7 dias', 'Peso dos dias')}
    <section class="bloco u-col u-gap-2"><div class="entre"><span class="nv-rotulo">Por dia</span><span class="t-legenda muted">traço = teu limite</span></div>
      ${cg.map((d) => `<div class="carga-linha"><span class="t-legenda muted">${d.nome}</span><div class="nv-carga is-${d.nivel}"><span style="width:${Math.min(100, Math.round(d.pct * 88))}%"></span><i class="carga-limite"></i></div><span class="t-legenda nv-num u-tr">${d.nivel === 'estourada' ? 'pesado' : d.nivel}</span></div>`).join('')}</section>
    ${sug ? `<section class="bloco"><p class="u-mt-0 u-mr-0 u-mb-3 u-ml-0 u-fs-subtitulo u-lh-24 u-negrito-forte">${sug.nome} tá pesado demais. ${esc(sug.sugestao.titulo)} vai pra semana seguinte?</p>
      <div class="nv-trio"><button class="nv-btn nv-btn-principal" data-a="adiarCaptura" data-c="${sug.sugestao.id.slice(4)}">Vai</button><button class="nv-btn nv-btn-quieto" data-a="cargaOk" data-v="${sug.sugestao.id}">Deixa assim</button></div></section>`
      : '<p class="t-corpo muted u-my-0 u-mx-1">Nenhum dia pesado demais.</p>'}
    ${aperta ? `<p class="t-legenda muted u-my-0 u-mx-1">No teu ritmo de verdade, ${esc(aperta.nome.toLowerCase())} rende uns ${aperta.capReal} min (o molde conta ${aperta.cap}). O porteiro já segura o que não é firme.</p>` : ''}`;
}


// Levar meus dados: um arquivo (ou texto) com a rotina e o histórico. Trazer troca tudo, com confirmação e Desfazer.
const pacoteDados = () => JSON.stringify({ app: 'fio', versao: 1, guardadoEm: agora(), dados: { cfg: S.cfg, eventos: S.eventos, marcas: S.marcas || {} } });
function lerPacote(txt) { let o; try { o = JSON.parse(String(txt || '').trim()); } catch (e) { return null; }
  const d = o && o.app === 'fio' && o.dados ? o.dados : o && o.cfg && o.eventos ? o : null; // aceita também o estado cru do app
  return d && d.cfg && typeof d.cfg === 'object' && Array.isArray(d.eventos) ? { cfg: d.cfg, eventos: d.eventos, marcas: d.marcas && typeof d.marcas === 'object' ? d.marcas : null, em: (o && o.guardadoEm) || null } : null; }
function trazerPacote(txt) { const d = lerPacote(txt); if (!d) { aviso('esse arquivo não é dos dados do fio. confere e tenta de novo'); return; } V.trazer = d; V.colarDados = false; if (!S.pronto) { trazerAplica(); return; } render(true); }
function trazerAplica() { const d = V.trazer; if (!d) return; V.trazer = null; const antes = JSON.stringify({ cfg: S.cfg, eventos: S.eventos }), era = S.pronto;
  S.cfg = d.cfg; S.eventos = d.eventos; if (d.marcas) S.marcas = d.marcas; if (!era && S.marcas) ['fio.celChamei', 'fio.celFila', 'fio.apkTem', 'fio.apkVi'].forEach((k) => delete S.marcas[k]); S.pronto = true; // aparelho novo: ele tem que pedir de novo pra te chamar
  V.janCache = null; novaEpoca(); salvarCfg();
  try { const r = S.modoTeste && localStorage.getItem(CHAVE_REAL); if (r) { const o = JSON.parse(r); o.cfg = d.cfg; o.eventos = d.eventos; if (d.marcas) o.marcas = d.marcas; o.pronto = true; localStorage.setItem(CHAVE_REAL, JSON.stringify(o)); } } catch (e) {} // com o modo teste ligado, o trazido também vale pros dados de verdade (não some ao desligar)
  if (!era) { aviso('dados trazidos. tá tudo aqui'); return; }
  desfazivel('dados trazidos. tá tudo aqui', () => { const a = JSON.parse(antes); S.cfg = a.cfg; S.eventos = a.eventos; V.janCache = null; novaEpoca(); salvarCfg(); }); }
function vMeusDados() {
  const tr = V.trazer, quando = tr && tr.em ? dataBr(tr.em) + ' ' + M.fmtHora(tr.em) : null;
  return `<span class="nv-rotulo">Meus dados</span><div class="bloco u-col u-gap-2 meus-dados">
      <p class="t-legenda muted u-m-0">Guarda uma cópia da rotina e do histórico. Serve pra levar pra outro celular ou pra voltar se algo der errado.</p>${vCelGoogle()}
      <span class="t-legenda muted">guardar</span><div class="acoes-2 de-2"><button class="nv-btn nv-btn-secundario" data-a="guardarDados">Baixar</button><button class="nv-btn nv-btn-secundario" data-a="copiarDados">Copiar</button></div>
      <span class="t-legenda muted">trazer</span><div class="acoes-2 de-2"><label class="nv-btn nv-btn-quieto trazer-arq">Arquivo<input type="file" id="trazerArq" accept=".json,application/json,text/plain" class="sr"></label><button class="nv-btn nv-btn-quieto" data-a="colarDados" aria-expanded="${!!V.colarDados}">Colar</button></div>
      ${V.colarDados ? `<label class="sr" for="colarTxt">Cole aqui os dados copiados</label><textarea class="campo" id="colarTxt" rows="4" placeholder="cola aqui o que tu copiou"></textarea><button class="nv-btn nv-btn-principal" data-a="trazerColado">Trazer</button>` : ''}
      ${tr ? `<div class="trazer-confirma" role="alertdialog" aria-label="Trocar os dados"><p class="nv-fala u-m-0">isso troca tudo pelo que veio${quando ? ' (guardado em ' + quando + ')' : ''}: ${tr.cfg.passos ? tr.cfg.passos.length : 0} tarefas, ${tr.eventos.length} registros. dá pra desfazer logo depois.</p>
        <div class="acoes-2 de-2"><button class="nv-btn nv-btn-principal" data-a="trazerConfirma">Trocar</button><button class="nv-btn nv-btn-quieto" data-a="trazerCancela">Cancelar</button></div></div>` : ''}
    </div>`;
}
function vAjustes() {
  // Ajustes com cara de fio: teu nome em cima, como o fio te chama, o descanso como um trecho de fio parado, o tema em miniatura, teus dados juntos. Modo teste lá embaixo.
  const c = S.cfg, L = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'], nAv = c.avisos.limite;
  const mini = (k, nome) => `<button class="aj-tema tema-${k} ${(c.tema || 'escuro') === k ? 'is-sel' : ''}" data-a="cfgEsc" data-c="tema" value="${k}" aria-pressed="${(c.tema || 'escuro') === k}"><svg viewBox="0 0 60 30" aria-hidden="true"><path d="M4 18 C 16 8, 28 26, 40 14 S 54 12, 56 16" class="aj-tema-fio"/><circle cx="40" cy="14" r="4.5" class="aj-tema-no"/></svg><span>${nome}</span></button>`;
  return `${topo('Do teu jeito', 'Ajustes')}
    <div class="aj-eu"><button class="av-pegar av-papel ${S.cfg.foto ? 'tem-foto' : ''}" data-a="fotoEscolher" aria-label="${S.cfg.foto ? 'Trocar tua foto' : 'Pôr tua foto'}">${rostoAv()}<span class="av-cam" aria-hidden="true">📷</span></button><div class="aj-nome u-flex1"><label class="nv-rotulo" for="cfgNome">Teu nome</label><input class="aj-nome-campo" id="cfgNome" value="${esc(c.nome)}" data-c="nome" autocomplete="off">${c.foto ? '<button class="link-quieto aj-foto-tira" data-a="fotoTirar">tirar a foto</button>' : '<button class="link-quieto aj-foto-tira" data-a="fotoEscolher">pôr uma foto</button>'}</div></div>
    <span class="nv-rotulo">Como o fio te chama</span><div class="bloco u-col u-gap-3">
      <div class="entre"><span class="t-corpo">Avisos por dia, no máximo</span>${step(nAv, 'limiteAvisos', 'Avisos por dia')}</div>
      <div class="aj-nos" aria-hidden="true"><svg viewBox="0 0 100 12" preserveAspectRatio="none">${Novelo.la('vem', 'M0 6 C 30 9, 70 3, 100 6')}</svg>${Array.from({ length: Math.min(nAv, 15) }, (_, i) => `<i style="left:${(4 + i * (92 / Math.max(1, Math.min(nAv, 15) - 1))).toFixed(1)}%"></i>`).join('')}</div>
      <p class="t-legenda muted u-m-0">Poucos e certeiros: cada nó é um aviso que pode chegar.</p>
      ${cel() ? celLinhas(true) : '<p class="t-legenda aj-honesto u-m-0">aqui eu só te chamo com o app aberto na tela. com o celular bloqueado, só no app do Android.</p>'}
      <div class="entre"><span class="t-corpo">Aviso 5 min antes de trocar</span>${tog(c.avisos.transicao, 'transicao', '', 'Aviso de transição')}</div>
      <div class="entre"><span class="t-corpo">Ler o lembrete em voz alta</span>${tog(c.avisos.voz, 'voz', '', 'Ler em voz alta')}</div></div>
    <span class="nv-rotulo">Descanso protegido</span><div class="bloco u-col u-gap-3">
      <div class="aj-semana" role="radiogroup" aria-label="Dia do descanso">${ORDEM.map((d) => `<button class="aj-dia ${c.descanso.dia === d ? 'is-sel' : ''}" data-a="cfgEsc" data-c="descDia" value="${d}" role="radio" aria-checked="${c.descanso.dia === d}"><i></i><span>${L[d]}</span></button>`).join('')}</div>
      <div class="entre"><span class="t-corpo">Começa às</span>${sel(Array.from({ length: 24 }, (_, h) => [String(h).padStart(2, '0') + ':00', h + 'h']), (c.descanso.hora || '19:00').slice(0, 2) + ':00', 'descHora')}</div>
      <p class="t-legenda muted u-m-0">Nessas ${c.descanso.horas} horas o fio não te oferece nada do cesto. O que já tá marcado continua.</p></div>
    <span class="nv-rotulo">Aparência</span><div class="aj-temas">${mini('escuro', 'Escuro')}${mini('claro', 'Claro')}${mini('auto', 'Igual ao celular')}</div>
    <span class="nv-rotulo">Privacidade</span><div class="bloco u-col u-gap-3">
      <div class="entre"><span class="t-corpo">Modo discreto<br><span class="t-legenda muted">Registro sai da barra e abre com PIN</span></span>${tog(S.discreto, 'discreto', '', 'Modo discreto')}</div>
      <p class="t-legenda muted u-m-0">${cel() && celEstado().google !== undefined ? 'Teus dados ficam neste celular. A única coisa que sai é a cópia, pro teu Google, trancada com a senha da tela. Vai tudo nela, até o Registro.' : 'Tudo fica só neste celular, sempre.'}</p></div>
    ${vCelAgenda()}
    ${vMeusDados()}
    ${vVersao()}
    ${(() => { const at = M.validos(S.eventos).filter((e) => e.t === 'atrito.anotado'); return `<span class="nv-rotulo">O que te travou</span><div class="bloco u-col u-gap-2"><p class="t-legenda muted u-m-0">segura o novelo, na tela Hoje, pra anotar na hora.</p>${at.slice(-8).reverse().map((e) => `<p class="t-corpo u-m-0">${esc(e.texto)}<br><span class="t-legenda muted">${M.fmtHora(e.em)}${e.onde ? ' · ' + esc(Novelo.falaBaixa(e.onde)) : ''}</span></p>`).join('') || '<p class="t-corpo muted u-m-0">nenhum ainda.</p>'}${at.length ? `<button class="link" data-a="atritosCopiar">copiar os ${at.length}</button>` : ''}</div>`; })()}
    <span class="nv-rotulo aj-teste">Teste</span><div class="nv-lista"><div class="nv-linha"><span class="nv-linha-texto">Modo teste<br><span class="nv-linha-valor">Mostra o relógio de teste no topo, pra simular dia e hora. Desligado, o app usa a hora de agora.</span></span>${tog(S.modoTeste, 'modoTeste', '', 'Modo teste')}</div></div>
`;
}

// Widgets da tela inicial: o mesmo "objeto vivo" do app, em 4 tamanhos. Mostram o agora, o tempo que falta e o que vem.
function vWidget() {
  const t = agora(), w = M.widget(S.eventos, t), qd = M.quadroDoAgora(S.eventos, t), at = qd.agora, fb = M.fioDoBloco(S.eventos, t), nh = M.noHorizonte(S.eventos, t)[0];
  const area = (at || w.proximo || {}).area || w.area || 'casa';
  // O que o anel mede: a tarefa de agora (quanto falta pra terminar) ou, sem tarefa, a próxima saída.
  let alvo = null;
  const fimAt = at ? at.ms + (at.dur || 15) * MIN : 0;
  if (at && fimAt > t) { const tot = (at.dur || 15) * MIN; alvo = { min: Math.ceil((fimAt - t) / MIN), pct: Math.max(0, Math.min(1, (fimAt - t) / tot)), rot: 'pra terminar', tit: at.titulo }; }
  else if (w.ancora && w.ancora.faltam <= 120) alvo = { min: w.ancora.faltam, pct: Math.max(0, Math.min(1, w.ancora.faltam / 60)), rot: 'pra sair', tit: at ? at.titulo : 'Sair pra ' + w.ancora.curto };
  const reta = alvo && alvo.pct <= 0.2, R = 40, C = 2 * Math.PI * R;
  const anel = (tam) => `<svg class="wg-anel ${reta ? 'is-reta' : ''}" width="${tam}" height="${tam}" viewBox="0 0 96 96" aria-hidden="true"><circle cx="48" cy="48" r="${R}" class="trilho"/><circle cx="48" cy="48" r="${R}" class="prog" style="stroke-dasharray:${C.toFixed(1)};stroke-dashoffset:${(C * (1 - (alvo ? alvo.pct : 0))).toFixed(1)}"/></svg>`;
  const num = alvo ? faltaTxt(alvo.min) : null;
  const prox = w.proximo ? `<span>Depois: <b>${esc(w.proximo.titulo)}</b></span><span class="nv-num">${M.fmtHora(w.proximo.ms)}</span>` : '<span>Depois: nada marcado</span>';
  const contas = fb.contas.slice(0, 8).map((c) => `<i class="wc is-${c.estado}" title="${esc(c.titulo)}"></i>`).join('');
  return `${topo('Tela inicial do celular', 'Widgets')}
    <p class="t-legenda muted u-m-0">No Android, eles atualizam a cada minuto e o anel anda sozinho. Tocar abre o app no cartão de agora. O registro nunca aparece neles.</p>

    <span class="nv-rotulo">Pequeno · 2×2</span>
    <section class="wg wg-p area-${area}" aria-label="Widget pequeno">
      <div class="wg-anel-box">${anel(120)}<div class="wg-anel-num">${num ? `<b class="nv-num">${num.n}</b><span>${num.u || '&nbsp;'}</span>` : '<b class="nv-num">✓</b><span>livre</span>'}</div></div>
      <span class="wg-p-tit">${esc(alvo ? alvo.tit : w.titulo)}</span>
    </section>

    <span class="nv-rotulo">Médio · 4×2</span>
    <section class="wg wg-m area-${area}" aria-label="Widget médio">
      <span class="pavio wg-pavio ${reta ? 'is-reta' : ''}" aria-hidden="true"><span style="width:${alvo ? Math.round(alvo.pct * 100) : 0}%"></span></span>
      <div class="wg-m-top"><span class="nv-rotulo">${({ fogo: 'No fogo', transicao: 'Hora de sair', agora: 'Agora', livre: 'Tempo livre', fechado: 'Dia fechado' })[w.modo] || 'Agora'}</span>${num ? `<span class="wg-m-falta ${reta ? 'is-reta' : ''}"><b class="nv-num">${num.n}</b> ${num.u} ${esc(alvo.rot)}</span>` : ''}</div>
      <h2 class="wg-m-tit">${esc(at ? at.titulo : w.titulo)}</h2>
      <div class="wg-prox">${prox}</div>
      <div class="wg-acoes"><span class="wg-btn is-ok">Fiz</span><span class="wg-btn">+10 min</span></div>
    </section>

    <span class="nv-rotulo">Grande · 4×4</span>
    <section class="wg wg-g area-${area}" aria-label="Widget grande">
      <div class="wg-m-top"><span class="nv-rotulo">${esc(Novelo.falaBaixa(fb.bloco.nome))}</span>${fb.ancora ? `<span class="nv-rotulo">${M.fmtHora(fb.ancora.saida || fb.ancora.ms)}</span>` : ''}</div>
      <div class="wg-contas" aria-label="Tarefas do bloco">${contas}${fb.ancora ? '<i class="wc no"></i>' : ''}</div>
      <div class="wg-g-meio">${anel(92)}<div><span class="nv-rotulo">${at ? 'Agora' : 'Sem tarefa agora'}</span><h2 class="wg-m-tit u-my-meio u-mx-0">${esc(at ? at.titulo : w.titulo)}</h2>${num ? `<span class="wg-m-falta ${reta ? 'is-reta' : ''}"><b class="nv-num">${num.n}</b> ${num.u} ${esc(alvo.rot)}</span>` : ''}</div></div>
      <div class="wg-prox">${prox}</div>
      ${nh ? `<div class="wg-linha"><span>O que vem · ${esc(nh.q)}</span><b>${esc(nh.titulo)}</b></div>` : ''}
    </section>

    <span class="nv-rotulo">Tela de bloqueio</span>
    <section class="wg-bloq area-${area}" aria-label="Widget da tela de bloqueio">${anel(28)}<span>${num ? `<b class="nv-num">${num.n}${num.u ? ' ' + num.u : ''}</b> · ` : ''}${esc(alvo ? alvo.tit : w.titulo)}</span></section>

    <span class="nv-rotulo">Modo discreto</span>
    <section class="nv-widget is-discreto u-w100"><span class="nv-marca" aria-hidden="true"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="4" r="2"/><path d="M10 6v11M6.5 9h7M3.5 11.5A6.5 6.5 0 0 0 10 17a6.5 6.5 0 0 0 6.5-5.5"/></svg></span><span>${esc(at ? at.titulo : w.titulo)}</span></section>`;
}

function vResumo() {
  const txt = M.resumoTerapia(S.eventos, agora());
  return `${topo('Pra levar na sessão', 'Resumo pra terapia')}
    <label class="sr" for="resumo">Resumo</label><textarea class="campo u-py-3 u-px-4 u-lh-24" id="resumo" rows="10" readonly>${esc(txt)}</textarea>
    <button class="nv-btn nv-btn-principal" data-a="copiar">Copiar</button><p class="t-legenda muted u-m-0">Esse resumo só sai daqui se tu copiar.</p>`;
}

// ---------- Camadas ----------
function obNome(v) { S.cfg.nome = v.trim(); cfgSujo = true; salvar(); }
function vOnboarding() {
  const c = S.cfg, passo = V.ob;
  const conteudo = [
    `<span class="nv-rotulo">Primeiro uso · 1 de 4</span><h1 class="t-display u-m-0">${celGuardada() ? 'Oi de novo!' : 'Oi! Bora montar tua semana?'}</h1>${celGuardada() ? `<p class="t-corpo muted u-m-0">Teu fio tá guardado aqui${celGuardada() > 1 ? ', do jeito que tava ' + diaFala(celGuardada()) + ', às ' + hFala(celGuardada()) : ''}.</p><button type="button" class="nv-btn nv-btn-principal" data-a="celVolta">Pegar meu fio de volta</button><span class="nv-fala">ou começa um novo:</span>` : '<p class="t-corpo muted u-m-0">Leva uns 2 minutos. Depois é só ir pondo as coisas no +.</p>'}<label class="rot" for="ob-nome">Como te chamo?</label><input class="campo" id="ob-nome" value="${esc(c.nome || '')}" placeholder="Teu nome" autocomplete="given-name" oninput="obNome(this.value)"><div class="ob-traz"><span class="nv-fala">${celGuardada() ? 'ou traz de um arquivo:' : 'já usa o fio?'}</span><label class="nv-btn nv-btn-quieto trazer-arq">Trazer minha cópia<input type="file" id="trazerArq" accept=".json,application/json,text/plain" class="sr"></label></div>`,
    `<span class="nv-rotulo">2 de 4</span><h1 class="t-display u-m-0">Que tipo de dia é cada um?</h1><div class="nv-lista">${ORDEM.map((d) => `<div class="nv-linha"><span class="nv-linha-texto">${M.NOME_DIA[d]}</span><span class="u-w-180">${sel(modelos, c.modeloDoDia[d], 'modelo:' + d)}</span></div>`).join('')}</div>`,
    `<span class="nv-rotulo">3 de 4</span><h1 class="t-display u-m-0">Horários firmes</h1><p class="t-corpo muted u-m-0">Levar, buscar, compromissos. O resto do dia se organiza em volta deles.</p>${c.ancoras.length ? `<div class="nv-lista">${c.ancoras.map((a) => parAncora(a, null)).join('')}</div>` : '<p class="t-corpo u-m-0">Ainda não tem nenhum. Tu põe depois, no +, escolhendo Ida e volta ou Período.</p>'}`,
    `<span class="nv-rotulo">4 de 4</span><h1 class="t-display u-m-0">Avisos</h1><div class="nv-lista"><div class="nv-linha"><span class="nv-linha-texto">Quantos por dia, no máximo</span>${step(c.avisos.limite, 'limiteAvisos', 'Avisos por dia')}</div></div><p class="t-corpo muted u-m-0">${cel() ? 'Já já eu te peço pra liberar os avisos. Aí eu te chamo até com o celular bloqueado.' : 'Eu te chamo com o app aberto na tela. Pra te chamar com o celular bloqueado, só no app do Android.'}</p>`
  ][passo];
  return `<div class="veu nv-veu"><div class="folha nv-folha cheia u-just-inicio u-pt-7 u-rola">${conteudo}<div class="u-flex1"></div>
    <div class="nv-trio"><button class="nv-btn nv-btn-principal" data-a="obNext">${passo === 3 ? 'Começar' : 'Bora'}</button>${passo ? '<button class="nv-btn nv-btn-quieto" data-a="obVolta">Voltar</button>' : ''}</div></div></div>`;
}

// Camada = a folha aberta (se houver) + o aviso. O aviso nunca some atrás de uma folha:
// com folha aberta ele sobe pro topo, pra não cobrir os botões dela.
function vCamada() { const folha = vFolhaAberta(); if (!folha && avisoDoFim(agora())) return vAvisoFim() + vAviso(true); if (!folha && S.aba !== 'hoje' && avisoDaHora(agora())) return vAvisoHora() + vAviso(true); return folha + vAviso(!!folha); }
function vAviso(sobreFolha) {
  if (!V.toast || V.toast.ate <= Date.now()) return '';
  return `<div class="toast nv-aviso ${!V.toast.acao || sobreFolha ? 'topo' : ''} ${sobreFolha ? 'sobre' : ''}" role="status"><span>${esc(V.toast.texto)}</span>${V.toast.sentido ? '<span class="sentido" role="group" aria-label="Como foi? (opcional)"><span class="sentido-rot">Como foi? (se quiser)</span><button data-a="sentido" data-v="leve">Leve</button><button data-a="sentido" data-v="pesou">Pesou</button></span>' : ''}${V.toast.acao ? `<button data-a="desfazer">${esc(V.toast.acao)}</button>` : ''}</div>`;
}
function vFolhaAberta() {
  const t = agora();
  if (!S.pronto) return vOnboarding();
  if (celPergunta()) return vCelPergunta();
  if (V.pinFolha) return `<div class="veu nv-veu" data-a="pinFecha"><div class="folha nv-folha" role="dialog" aria-label="PIN">${vPin(V.pinFolha)}<button class="link-quieto u-self-centro" data-a="pinFecha">deixa pra lá</button></div></div>`;
  if (V.fioCurto) return vFioCurto();
  if (V.rotFolha) return vRotFolha();
  if (V.bilhetes && !V.lemFolha) return vBilhetes();
  if (V.fioLongo) return vFioLongo();
  if (M.recomeco(S.eventos, t)) {
    const dias = Math.floor((M.inicioDoDia(t) - M.inicioDoDia(M.ultimoUso(M.validos(S.eventos), t).em)) / DIA);
    return `<div class="veu nv-veu"><div class="folha nv-folha cheia"><span class="nv-rotulo">Faz ${dias} dias</span><h1 class="t-display u-m-0">Oi de novo${S.cfg.nome ? ', ' + esc(S.cfg.nome) : ''}.</h1><p class="t-corpo muted u-m-0">O que ficou desses dias não virou atraso. Não precisa pôr nada em dia.</p>
      <section class="nv-card is-agora area-familia u-w100 u-p-4"><span class="nv-rotulo">Proposta</span><h2 class="nv-card-titulo u-mt-2 u-mr-0 u-mb-4 u-ml-0">Bora retomar o fio? Só pela manhã, por dois dias.</h2>
      <button class="nv-btn nv-btn-principal u-w100" data-a="recomecar">Bora</button><button class="nv-btn nv-btn-quieto u-w100 u-mt-2" data-a="diaInteiro">Ver o dia inteiro</button></section></div></div>`;
  }
  const tocando = M.timers(S.eventos, t).filter((x) => x.acabou)[0];
  if (tocando) {
    const tipo = tocando.tipo, tit = { maquina: 'A máquina acabou.', pausa: 'Passaram 15 min.', cozinha: esc(tocando.nome) + ' pronto!' }[tipo];
    const sub = { maquina: 'Bora estender a roupa? Já tá no teu quadro.', pausa: 'Se ainda quiser, tudo bem. Esperar já contou.', cozinha: 'Tira do fogo antes de qualquer coisa.' }[tipo];
    return `<div class="veu nv-veu"><div class="folha nv-folha" role="alertdialog" aria-label="${esc(tocando.nome)}"><span class="nv-rotulo">${{ maquina: 'Máquina', pausa: 'Pausa', cozinha: 'Fogo' }[tipo]}</span><h2 class="t-display u-m-0">${tit}</h2><p class="t-corpo muted u-m-0">${sub}</p>
      <button class="nv-btn nv-btn-principal u-w100" data-a="tirar" data-t="${tocando.tid}" data-ir="${tipo === 'maquina' ? 'hoje' : ''}">${{ maquina: 'Ver no quadro', pausa: 'Ok', cozinha: 'Tirei' }[tipo]}</button>
      ${tipo === 'pausa' ? '' : `<button class="nv-btn nv-btn-secundario u-w100" data-a="estender" data-t="${tocando.tid}" data-min="${tipo === 'maquina' ? 10 : 3}">${tipo === 'maquina' ? 'Ainda tá batendo: +10 min' : 'Ainda não: +3 min'}</button>`}</div></div>`;
  }
  if (V.junto && V.junto.fora && V.junto.fim <= Date.now()) V.junto.fora = false; // acabou o tempo: volta pra perguntar
  if (V.junto && !V.junto.fora) {
    const resta = Math.max(0, V.junto.fim - Date.now()), total = V.junto.total;
    return `<div class="veu nv-veu"><div class="folha nv-folha cheia"><span class="nv-rotulo">Fazendo junto</span><h1 class="t-display u-m-0">${esc(V.junto.titulo)}</h1>
      <div class="nv-num relogio-gigante">${mmss(resta)}</div>
      <div class="nv-trilho area-familia u-h-14"><span style="width:${Math.round(resta / total * 100)}%;background:var(--agora-fill)"></span></div>
      <p class="t-corpo muted u-m-0 u-tc">${resta ? 'Tô aqui. Só esses minutos, nada além disso.' : 'Acabou o tempo. Como ficou?'}</p>
      <div class="nv-trio"><button class="nv-btn nv-btn-principal" data-a="juntoFeito">Fiz</button><button class="nv-btn nv-btn-secundario" data-a="juntoMais">+5 min</button><button class="nv-btn nv-btn-quieto" data-a="juntoParar">Parar</button></div></div></div>`;
  }
  if (V.pausa) return `<div class="veu nv-veu" data-a="pausaFecha"><div class="folha nv-folha"><span class="nv-rotulo">Antes do Uns 2</span><h2 class="t-display u-m-0">Espera 15 min?</h2>
    <div class="nv-porque area-metas u-m-0"><span class="nv-rotulo">Por quê</span><p>${M.energia(S.eventos, t) === 'baixa' && !S.cfg.metas.pausa15 ? 'Hoje a energia tá baixa. Esperar um pouco ajuda a manhã de amanhã.' : esc((IA && IA.mensagemDePausa(iaLogs(), IA.perfilDeEnergia(iaLogs()), t)) || 'Mais energia de manhã' + ((n) => n ? ' e mais presente com ' + (/a$/i.test(n) ? 'a ' : '') + n : '')(nomeDaFamilia()) + '.')}</p></div>
    <div class="nv-trio"><button class="nv-btn nv-btn-principal" data-a="esperar">Espero 15 min</button><button class="nv-btn nv-btn-quieto" data-a="pausaNao">Agora não</button></div></div></div>`;
  if (V.editar || V.editarAnc || (V.editCap && !V.soVirar)) return vFicha(); // ficha única pra toda tarefa
  if (V.editCap) return vEditorCaptura();
  if (V.editMissao) return vEditorMissao();
  if (V.ciclo) {
    const p = M.passosDoDia(S.eventos, t).find((x) => x.id === V.ciclo); if (!p) { V.ciclo = null; return ''; }
    const elo = M.eloDe(p.id);
    return `<div class="veu nv-veu" data-a="fecharCiclo"><div class="folha nv-folha area-casa" role="dialog" aria-label="Só hoje ou parar o ciclo?">
      <span class="nv-rotulo">Ciclo da roupa</span><h2 class="t-titulo u-m-0">${esc(p.titulo)}: só hoje ou parar o ciclo?</h2>
      <p class="t-corpo muted u-m-0">${elo.atual === 1 ? 'Amanhã de novo: volta amanhã às 18h30. Parar: a roupa segue por fora e o app não pede pra recolher.' : 'Amanhã de novo: volta amanhã às 18h30. Parar: o ciclo fecha aqui.'}</p>
      <div class="nv-trio"><button class="nv-btn nv-btn-secundario" data-a="cicloAmanha">Amanhã de novo</button><button class="nv-btn nv-btn-secundario" data-a="cicloParar">Parar o ciclo</button></div>
      <button class="link u-self-centro" data-a="fecharCiclo">Cancelar</button></div></div>`;
  }
  if (V.ativasFolha) return vAtivasFolha();
  if (V.areaEd) return vAreaEd();
  if (V.kitEd) return vKitEd();
  if (V.atrito) return `<div class="veu nv-veu" data-a="atritoFechar"><form class="folha nv-folha" data-form="atrito" role="dialog" aria-label="Anotar um atrito">
    <div class="entre"><span class="nv-rotulo">o que te travou?</span><button type="button" class="link" data-a="atritoFechar">Fechar</button></div>
    <p class="t-corpo muted u-m-0">uma frase basta. fica guardado pra melhorar o fio, não vira tarefa.</p>
    <label class="sr" for="atr-txt">O que travou</label><textarea class="campo" id="atr-txt" rows="3" placeholder="ex.: não achei onde mudar só hoje" required></textarea>
    <button class="nv-btn nv-btn-principal" type="submit">Anotar</button></form></div>`;
  if (V.item) return vItem(); if (V.pilha) { const h = vPilha(); if (h) return h; }
  if (V.lemFolha) return vLemFolha();
  if (V.timerVivo) return vTimerVivo();
  if (V.verRegistros) return vRegistros();
  if (V.regMeta) return vRegMeta();
  if (V.verDia) return vDia();
  if (V.editHoje) return vEditorHoje();
  if (V.kitExtra) return vKitExtra();
  if (V.kitFolha) return vKitFolha();
  if (V.noite) return vNoite();
  if (V.jaVolto) return vJaVolto();
  if (V.editEtapa) return vEditorEtapa();
  if (V.editTimer !== null && V.editTimer !== undefined) return vEditorTimer();
  if (V.recolhe) return vRecolhe();
  if (V.troca) return vTroca();
  if (V.reparo) return vReparo();
  if (V.exc !== null && V.exc !== undefined) return vExcecao();
  if (V.captura) return vMais();
  return '';
}

function vNav() {
  const it = [['hoje', 'Hoje', '<path d="M2.5 5.5c5.5 3 13.5 3 19 0"/><path d="M12 6v5" stroke-width="3"/><rect x="6.5" y="10" width="11" height="11" rx="2"/>'], ['agenda', 'Agenda', '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>'],
    ['fab'], ['radar', 'Cesto', '<path d="M3 10h18l-2 10H5z"/><path d="M7 10c0-8 10-8 10 0M9 14v3M15 14v3M12 14v3"/>']];
  it.push(S.discreto ? ['voce', 'Você', '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>'] : ['registro', 'Registro', '<rect x="3" y="12" width="18" height="5" rx="2.5"/><path d="M17 9c0-2 2-2 2-4M14 9c0-1.5 1.5-1.5 1.5-3"/>']);
  return it.map((x) => x[0] === 'fab' ? `<button class="fab" data-a="captura" aria-label="Captura rápida"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg></button>`
    : `<button data-a="aba" data-v="${x[0]}" ${S.aba === x[0] || x[0] === 'agenda' && (S.aba === 'planejamento' || S.aba === 'semana') ? 'aria-current="page"' : ''}><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${x[2]}</svg>${x[1]}</button>`).join('');
}

// ---------- Render ----------
const TELAS = { stats: () => vRevisao(), areas: vAreas, ajudar: vAjudar, hoje: vHoje, kits: vKits, timer: vTimer, registro: vRegistro, voce: vVoce, semana: vSemana, agenda: vAgenda, metas: vMetas, planejamento: vPlanejamento, radar: vRadar, revisao: vRevisao, carga: vCarga, ajustes: vAjustes, widget: vWidget, resumo: vResumo };
const $ = (id) => document.getElementById(id);
// Porteiro (CONCEITO §4.4): empurrar avisa uma vez só, por item e dia.
const DIA_NOME = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
function avisoPorteiro() {
  if (S.aba !== 'hoje' || V.toast || V.captura || V.item) return;
  const t = agora(), k = M.chaveDia(t); S.porteiroVisto = S.porteiroVisto || {};
  const novos = M.foraDoDia(S.eventos, t).filter((x) => (x.motivo === 'correria' || x.motivo === 'cheio') && !S.porteiroVisto[k + '|' + x.id]);
  if (!novos.length) return;
  novos.forEach((x) => { S.porteiroVisto[k + '|' + x.id] = true; }); salvar();
  const x = novos[0], causa = x.motivo === 'correria' ? 'Dia de presencial' : 'Semana cheia', alvo = x.para ? 'foi pra ' + DIA_NOME[new Date(x.para).getDay()] : 'espera um dia com espaço';
  setTimeout(() => aviso(causa + ': ' + x.titulo.replace(/^\p{Lu}/u, (c) => c.toLowerCase()) + ' ' + alvo + (novos.length > 1 ? ' (e mais ' + (novos.length - 1) + ').' : '.')), 0);
}
// Troca só o que mudou (em vez de apagar e redesenhar tudo): as animações de entrada não recomeçam e a tela não pisca.
function morfar(alvo, html) {
  const tpl = document.createElement('template'); tpl.innerHTML = html; filhos(alvo, tpl.content);
  function filhos(a, b) {
    const na = [...a.childNodes], nb = [...b.childNodes];
    nb.forEach((x, i) => { const y = na[i]; if (!y) a.appendChild(x); else no(y, x); });
    for (let i = nb.length; i < na.length; i++) na[i].remove();
  }
  function no(a, b) {
    if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) { a.replaceWith(b); return; }
    if (a.nodeType !== 1) { if (a.nodeValue !== b.nodeValue) a.nodeValue = b.nodeValue; return; }
    if (a.isEqualNode(b)) return;
    for (const at of [...a.attributes]) if (!b.hasAttribute(at.name) && !(at.name === 'open' && a.tagName === 'DETAILS')) a.removeAttribute(at.name);
    for (const at of [...b.attributes]) if (a.getAttribute(at.name) !== at.value) a.setAttribute(at.name, at.value);
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) && a !== document.activeElement) { if ('value' in a && a.type !== 'file') a.value = b.tagName === 'TEXTAREA' ? b.textContent : b.getAttribute('value') || (a.tagName === 'SELECT' ? a.value : ''); if (a.type === 'checkbox' || a.type === 'radio') a.checked = b.hasAttribute('checked'); }
    if (a.tagName === 'SELECT') { a.innerHTML = b.innerHTML; const sel = b.querySelector('option[selected]'); if (sel && a !== document.activeElement) a.value = sel.value; return; }
    filhos(a, b);
  }
}
// "Fechou que horas?" pergunta uma vez por dia: aparece, e se ficar sem resposta vale o horário marcado, sem pendência.
// Fica na tela enquanto o app tá aberto (V.janVista); reabriu depois, não volta.
function fechaPergunta(id) { V.janVista = V.janVista || {}; if (V.janVista[id] === false) return false; if (V.janVista[id]) return true;
  if (falaDia('fio.janFecha').ids.includes(id)) return false; falaMarca('fio.janFecha', id); V.janVista[id] = true; return true; }
// ---------- A fala do fio (COMUNICACAO.md): Dica recusada não volta no mesmo dia; Virada uma vez por momento ----------
function falaDia(chave) { let o = {}; try { o = JSON.parse(mget(chave) || '{}'); } catch (e) {} const k = M.chaveDia(agora()); return o.dia === k ? o : { dia: k, ids: [] }; }
function falaMarca(chave, id) { const o = falaDia(chave); if (!o.ids.includes(id)) o.ids.push(id); mset(chave, JSON.stringify(o)); }
// Efeito do feito no Painel (igual à Agenda): o cartão fica da cor da área, o título é riscado, um ✓, e ele sai pro lado (a direção do fio).
// O carimbo cai no próprio cartão; quando a próxima foto entra, o varal leva a feita embora (vrAntes guarda a cópia, vrDepois anda).
function efeitoFeito(card) {
  try {
    if (!card || card.classList.contains('feito-fantasma')) return;
    card.classList.add('feito-fantasma', 'is-feito');
    const ok = document.createElement('span'); ok.className = 'feito-ok'; ok.setAttribute('aria-hidden', 'true'); ok.textContent = '✓'; card.appendChild(ok);
    if (card.querySelector('.chip-meta')) { const v = document.createElement('span'); v.className = 'feito-volta'; v.setAttribute('aria-hidden', 'true'); v.innerHTML = Novelo.novelo({ tam: 1.3 }); card.appendChild(v); card.classList.add('anda'); } // conta pra uma meta: o novelo dela dá uma volta pelo cartão
    VR.feitoAte = Date.now() + 520; vrEmpurra(90);
  } catch (e) {}
}
// Fala do Feito (COMUNICACAO §5), um momento só: meta fechada > dia fechado > bloco fechado > volta na meta > "boa. agora: X" (às vezes só o nó)
function falaDoFeito(pid, t, el) {
  const evs = S.eventos.concat([M.evento('passo.feito', t, { pid })]), ps = M.passosDoDia(evs, t), p = ps.find((x) => x.id === pid); if (!p) return;
  const ef = M.efeitosDoFeito(evs, t, pid), fechou = ef.ecos.find((e) => e.completa), volta = ef.ecos[0];
  const pend = ps.filter((x) => x.estado === 'pendente' && !String(x.id).endsWith('-kit') && x.id !== pid);
  const bl = M.blocoDaHora(p.ms), noBloco = pend.filter((x) => M.blocoDaHora(x.ms).id === bl.id), bls = S.cfg.blocos || [], ib = bls.findIndex((b) => b.id === bl.id), prox = bls[ib + 1];
  const no = document.querySelector('.varal .vr-novelo'), alvo = no && no.getBoundingClientRect().width ? no : el;
  const nome = (x) => Novelo.falaBaixa(String(x || '').replace(/\s*\([^()]{1,24}\)\s*$/, ''));
  if (fechou) { V.viradaNoite = true; Novelo.virada({ frase: nome(fechou.eco || fechou.nome) + (fechou.semana ? ' a semana toda. boa.' : ' as quatro semanas. boa.'), aoFim: viradaSaiu }); return; }
  if (!pend.length && ehNoite(t)) { V.viradaNoite = true; falaMarca('fio.viradas', 'dia'); Novelo.virada({ frase: 'dia fechado', proximo: amanhaComeca(t), aoFim: viradaSaiu }); return; }
  if (!pend.length) { V.viradaNoite = true; Novelo.virada({ frase: (M.inicioDoDia(t) + 12 * 60 * MIN > t ? 'manhã' : 'tarde') + ' livre. boa.', proximo: 'o que tinha pra agora tá feito', aoFim: viradaSaiu }); return; }
  if (!noBloco.length && prox && !falaDia('fio.viradas').ids.includes('bloco:' + bl.id)) { falaMarca('fio.viradas', 'bloco:' + bl.id); V.viradaNoite = true;
    Novelo.virada({ frase: fechadaDe(bl.nome), proximo: nomeCurto(prox.nome) + ' às ' + hFala(M.inicioDoDia(t) + M.hm(bl.ate) * MIN), aoFim: viradaSaiu }); return; }
  if (volta) { document.querySelectorAll('.chip-meta[data-v="' + volta.meta + '"]').forEach((c) => c.classList.add('da-volta')); Novelo.eco('mais uma volta: ' + nome(volta.nome), document.querySelector('.chip-meta[data-v="' + volta.meta + '"]') || alvo); return; }
  const n = M.validos(S.eventos).filter((e) => e.t === 'passo.feito' && M.chaveDia(e.em) === M.chaveDia(t)).length; // varia pelo dia, sem sorteio (dá pra testar)
  if (n % 5 === 4) return; // às vezes só o nó
  const FALAS = ['boa', 'foi', 'uma a menos', 'pronto'], seg = pend.sort((a, b) => a.ms - b.ms)[0];
  Novelo.eco(FALAS[n % FALAS.length] + (seg ? '. agora: ' + nome(seg.titulo) : ''), alvo);
}
// A folha da noite espera a Virada terminar
function viradaSaiu() { if (V.viradaNoite) { V.viradaNoite = false; if (V.noiteEspera) { V.noite = V.noiteEspera; V.noiteEspera = null; render(true); } } }
const dicaRecusada = (id) => falaDia('fio.dicasNao').ids.includes(id);
// Virada de bloco (COMUNICACAO §5): quando um bloco acaba com o app aberto, o fio dá o nó final: "manhã fechada" e o próximo horário. Uma vez por bloco e dia.
const hFala = (ms) => M.fmtHora(ms).replace(/h00$/, 'h'); // fala do fio: "9h", "7h20"
const fechadaDe = (n) => { const c = nomeCurto(n).toLowerCase(); return c + (/o$/.test(c) ? ' fechado' : ' fechada'); }; // "manhã fechada", "trabalho fechado"
const nomeCurto = (n) => String(n || '').replace(/^Rotina d[aoe]s? /i, '');
function viradaDeBloco() {
  const t = agora(), b = M.blocoDeAgora(t); if (!b) return; const ant = V.blocoVisto; V.blocoVisto = b.id;
  if (!ant || ant === b.id || S.aba !== 'hoje') return;
  const bs = S.cfg.blocos || [], iA = bs.findIndex((x) => x.id === ant), bA = bs[iA], id = 'bloco:' + ant; if (!bA || falaDia('fio.viradas').ids.includes(id)) return;
  // só quando a virada acabou de acontecer: o bloco de antes é o vizinho e a troca foi há pouco (celular parado ou app aberto horas depois não dispara "manhã fechada" de noite)
  const iniB = M.inicioDoDia(t) + M.hm(bA.ate) * MIN; if (bs[iA + 1] !== b || t - iniB > 30 * MIN || t < iniB) return;
  falaMarca('fio.viradas', id); vibrar([10, 30, 10]);
  Novelo.virada({ frase: fechadaDe(bA.nome), proximo: nomeCurto(b.nome) + ' às ' + hFala(M.inicioDoDia(t) + M.hm(bA.ate) * MIN) });
}
// Dicas de amigo (COMUNICACAO §6), no máximo uma por momento, sempre com porquê e "Agora não":
// tempo de verdade (o cartão de agora costuma levar mais), contexto do dia (amanhã é correria: mochila hoje?), padrão observado (a saída costuma apertar nesse dia).
function dicaAmigo(t, agoraP) {
  const nome = (x) => Novelo.falaBaixa(String(x || '').replace(/\s*\([^()]{1,24}\)\s*$/, ''));
  // tempo de verdade
  if (agoraP && S.cfg.passos.some((x) => x.id === agoraP.id)) { const real = M.tempoReal(S.eventos, t, agoraP), id = 'real:' + agoraP.id;
    if (real && !dicaRecusada(id) && !V.realOk.has(agoraP.id)) return Novelo.dica({ id, texto: nome(agoraP.titulo) + ' costuma levar ' + real + ' min. ajusto?', porque: 'foi o que levou nas últimas vezes; no plano tá ' + agoraP.dur, acao: { rotulo: 'Ajustar', attrs: `data-a="ajustarReal" data-p="${esc(agoraP.id)}" data-v="${real}"` } }); }
  const h = new Date(t).getHours(), amanha = M.inicioDoDia(t) + 36 * 60 * MIN;
  // contexto do dia: à noite, se amanhã é correria e hoje não, e tem kit de saída amanhã
  if (h >= 17) { const mA = M.modeloDe(S.eventos, amanha), mH = M.modeloDe(S.eventos, t), id = 'mochila:' + M.chaveDia(amanha);
    const kitAm = M.passosDoDia(S.eventos, amanha).find((x) => x.kit && S.cfg.kits[x.kit]);
    if (mA === 'correria' && mH !== 'correria' && kitAm && !dicaRecusada(id)) return Novelo.dica({ id, texto: 'amanhã é ' + String(M.NOME_MODELO[mA] || 'correria').toLowerCase() + '. deixa a ' + String(S.cfg.kits[kitAm.kit].nome).toLowerCase() + ' pronta hoje?', porque: 'de manhã é ' + nome(kitAm.titulo) + ' às ' + hFala(kitAm.ms), acao: { rotulo: 'Ver o kit', attrs: `data-a="abrirKit" data-v="${esc(kitAm.kit)}"` } }); }
  // padrão observado: nas últimas 4 semanas, nesse dia da semana, a saída foi feita depois da hora 2 vezes ou mais
  const ida = M.passosDoDia(S.eventos, t).find((x) => x.idaVolta && x.idaVolta.perna === 'ida' && x.estado === 'pendente' && x.ms > t && x.ms - t < 3 * 60 * MIN);
  if (ida) { const id = 'padrao:' + ida.id; let tarde = 0;
    for (let k = 1; k <= 4; k++) { const d = t - k * 7 * DIA, pk = M.passosDoDia(S.eventos, d).find((x) => x.id === ida.id), f = pk && S.eventos.filter((e) => e.t === 'passo.feito' && e.pid === ida.id && M.chaveDia(e.em) === M.chaveDia(d)).pop(); if (f && f.em - pk.ms > 5 * MIN) tarde++; }
    if (tarde >= 2 && !dicaRecusada(id)) return Novelo.dica({ id, texto: M.NOME_DIA[new Date(t).getDay()].toLowerCase() + ' ' + nome(ida.titulo) + ' costuma apertar. quer sair 10 min antes?', porque: 'nas últimas semanas, nesse dia, a saída passou da hora', acao: { rotulo: 'Sair 10 min antes', attrs: `data-a="sairAntes" data-p="${esc(ida.id)}" data-ate="${ida.ms - 10 * MIN}"` } }); }
  return '';
}
function render(forcar) {
  if (V.animando) return;
  const foco = document.activeElement, editando = foco && /^(INPUT|TEXTAREA|SELECT)$/.test(foco.tagName);
  if (editando && !forcar) return; // não atrapalha quem está digitando
  if (!forcar && V.arrastando) return;
  if (!forcar && (V.captura || (V.verRegistros && V.corrigir) || V.editar || V.editarAnc || (V.editCap && !V.soVirar) || V.lemFolha || V.areaEd || (V.resp && document.querySelector('.et-abre input')))) return; // ficha aberta: o relógio não redesenha por cima do que você está escolhendo
  if (V.toast && V.toast.ate <= Date.now()) V.toast = null;
  const n = S.eventos.length; S.eventos = S.eventos.concat(M.rodarRegras(S.eventos, agora())); if (S.eventos.length !== n) salvar();
  trilhar();
  if (V.ed && !fichaFonte()) edSolta(); if (V.lemEd && V.lemFolha !== V.lemEd.id) lemSolta();
  const dev = vDev(), tela = (TELAS[S.aba] || vHoje)(), nav = vAtivas() + vNav(), camada = vCamada();
  if (!forcar && dev + tela + nav + camada === V.ultimo) return;
  const abertos = [...document.querySelectorAll('details[open] summary')].map((s) => s.textContent);
  vrAntes(tela);
  const trocou = V.abaDesenhada !== S.aba; V.abaDesenhada = S.aba; // mudou de tela: desenha do zero (com a entrada); mesma tela: só o que mudou
  [['dev', dev], ['tela', tela], ['nav', nav], ['camada', camada]].forEach(([id, html]) => { if (trocou && id === 'tela') $(id).innerHTML = html; else morfar($(id), html); });
  document.querySelectorAll('details summary').forEach((s) => { if (abertos.includes(s.textContent)) s.parentElement.open = true; });
  { const tr = document.querySelector('.passou-trilho'); if (tr && V.passouIdx) { tr.scrollLeft = V.passouIdx * tr.clientWidth; pontosPassou(tr); } } // o deslize do "Passou" não volta pro começo
  if (V.ed) edLiga(); if (V.lemEd) { const s = $('pdFio'), W = s ? s.clientWidth : 0; if (W) s.innerHTML = Novelo.la('vem', `M-6 14C${W * 0.18} 28,${W * 0.3} 32,${W / 2} 33S${W * 0.82} 28,${W + 6} 14`); }
  if (V.captura) { const c = $('capTexto'); if (c) { if (document.activeElement !== $('capData') && !(V.lemNovo && V.lemNovo.dedo)) { c.focus(); c.setSelectionRange(c.value.length, c.value.length); } ligarCaptura(); } }
  document.querySelectorAll('.hc-input').forEach(hcSync); document.querySelectorAll('.dc-input').forEach(dcSync); document.querySelectorAll('.nc-input').forEach(ncSync); previaFicha();
  V.ultimo = dev + tela + nav + camada; tickCrono(); vrDepois();
  viradaDeBloco();
  avisoPorteiro();
  acertaHist();
}
// ---------- Voltar: o gesto do Android e o ‹ do topo ----------
// O navegador só sabe voltar pra onde a gente disse que passou. Cada passo pra dentro (tela, folha, etapa, verso do cartão) vira um degrau no histórico;
// voltar desce um degrau só: primeiro o que tá por cima, depois a tela de onde se veio. No Painel, sem nada aberto, não sobra degrau: aí sim o app fecha.
// Voltar nunca marca, registra nem apaga nada: é o mesmo que fechar.
function trocaTela(v) { const T = V.trilha, u = T && T[T.length - 1]; if (u && u.a === S.aba) { u.dia = V.dia; u.semana = V.semana; } S.aba = v; V.captura = false; V.escolha = null; V.dia = null; V.semana = 0; V.ladoSem = 0; V.semVer = 0; V.semReabre = false; V.semOrdem = null; V.filaToda = false; V.reorg = false; V.reorgSel = null; V.novoEvento = V.novoProjeto = false; }
function trilhar() { // V.trilha: as telas por onde se passou até aqui (a primeira é sempre o Painel), com a rolagem e o dia de cada uma
  const a = S.aba, nav = V.peloNav; V.peloNav = false;
  if (!V.trilha) { const c = [a]; while (c[0] !== 'hoje' && c.length < 6) c.unshift(PAI_TELA[c[0]] || 'hoje'); V.trilha = c.map((x) => ({ a: x })); return; }
  const T = V.trilha, ult = T[T.length - 1]; if (ult.a === a && !(nav && T.length > 2)) return;
  if (ult.a !== a) ult.y = window.scrollY;
  if (a === 'hoje') { V.trilha = [{ a }]; return; }
  if (nav) { V.trilha = [T[0], { a }]; return; } // pela barra: o caminho recomeça do Painel
  const i = T.findIndex((x) => x.a === a); if (i >= 0) T.length = i + 1; else T.push({ a });
}
// Etapas da ficha já andadas (a ficha de editar pode abrir direto numa etapa: dali pra trás é fechar)
function etapasAtras(f) { let p = +f.dataset.passo || 1, n = 0; const q = f.querySelector('input[name=f-quando]:checked'), ini = f.dataset.form === 'ficha' ? V.fichaIni || 1 : 1; while (p > ini && n < 6) { p = p === 4 && q && q.value === 'mira' ? 2 : p - 1; n++; } return n; }
const FOLHAS = ['bilhetes', 'rotFolha', 'troca', 'reparo', 'recolhe', 'pinFolha', 'fioCurto', 'fioLongo', 'pausa', 'editMissao', 'ciclo', 'ativasFolha', 'areaEd', 'kitEd', 'atrito', 'item', 'pilha', 'lemFolha', 'timerVivo', 'regMeta', 'verRegistros', 'verDia', 'editHoje', 'kitExtra', 'kitFolha', 'noite', 'jaVolto', 'editEtapa', 'captura'];
const veuDeCima = () => [...document.querySelectorAll('#camada .veu')].pop() || null;
const versoNoPainel = () => S.aba === 'hoje' && V.verso && document.querySelector('#tela #cartao.is-verso, #tela #cartao .is-verso');
const perguntaAberta = () => V.resp && !!(veuDeCima() || document).querySelector('.et-abre');
function camadas() { // quantos degraus tem por cima da tela
  if (!S.pronto) return 0;
  let n = (document.querySelector('.nv-virada:not(.is-saindo)') ? 1 : 0) + ($('emoji-folha') ? 1 : 0) + (document.querySelector('.pd-foto.is-verso') ? 1 : 0); const veu = veuDeCima();
  if (veu) {
    const fecha = veu.dataset.a || (V.junto && !V.junto.fora) || veu.querySelector('[data-a=fecharNoite], [data-a=tirar]');
    if (fecha) { let k = FOLHAS.filter((x) => V[x]).length + (V.editar || V.editarAnc || V.editCap ? 1 : 0) + (V.junto && !V.junto.fora ? 1 : 0);
      ['editTimer', 'exc'].forEach((x) => { if (V[x] !== null && V[x] !== undefined) k++; });
      if (V.kitFolha && V.voltarItem) k++;
      const et = veu.querySelector('form.em-etapas'); n += Math.max(1, k) + (et ? etapasAtras(et) : 0); }
  }
  if (versoNoPainel()) n++;
  if (perguntaAberta()) n++; // as etiquetas são um degrau: voltar traz os botões de volta
  if (S.aba === 'revisao' && V.semVer) n++;
  return n;
}
function voltarUm() {
  if (emojisFecha()) return; { const v = document.querySelector('.pd-foto.is-verso'); if (v) { v.classList.remove('is-verso'); return; } }
  const vir = document.querySelector('.nv-virada:not(.is-saindo) .nv-virada-ok'); if (vir) { vir.click(); return; }
  if (perguntaAberta()) { V.resp = null; render(true); return; }
  const veu = S.pronto ? veuDeCima() : null;
  if (veu) {
    if (veu.querySelector('[data-a=tirar]')) { vibrar(12); return; } // alarme tocando: só sai no Tirei
    if (veu.querySelector('[data-a=juntoParar]')) { V.junto.fora = true; render(true); aviso('sigo contando. toca no novelo pra voltar'); return; } // sai da tela, o tempo continua
    const et = veu.querySelector('form.em-etapas'); if (et && etapasAtras(et)) { et.querySelector('.et-volta').click(); return; }
    const dentro = veu.querySelector('[data-a=voltarItem], [data-a=fecharNoite]'); if (dentro) { dentro.click(); return; }
    if (veu.dataset.a) { V.calaAte = 0; veu.click(); return; }
  }
  if (versoNoPainel()) { V.girar = V.verso; V.verso = null; render(true); return; }
  if (S.aba === 'revisao' && V.semVer) { V.semVer = 0; render(true); window.scrollTo(0, 0); return; }
  const T = V.trilha || []; if (T.length < 2) return;
  T.pop(); const v = T[T.length - 1]; if (v.dia === undefined) v.dia = null; trocaTela(v.a); V.dia = v.dia; V.semana = v.semana || 0; salvar(); render(true); window.scrollTo(0, v.y || 0);
}
// O histórico acompanha: sobe degrau no toque da pessoa; quando algo fecha pela tela, desce junto. Dentro de outra página (a prévia no Claude) fica quieto.
const HIST = (() => { try { return window.top === window && !!history.pushState; } catch (e) { return false; } })(), hist = { n: 0, mudo: 0 };
if (HIST) { try { history.scrollRestoration = 'manual'; hist.n = (history.state && +history.state.fio) || 0; } catch (e) {} }
function acertaHist() {
  if (!HIST || hist.mudo || !V.trilha) return;
  const d = V.trilha.length - 1 + camadas();
  try { while (hist.n < d) history.pushState({ fio: ++hist.n }, '');
    if (hist.n > d) { const m = hist.mudo = Date.now(); history.go(d - hist.n); setTimeout(() => { if (hist.mudo === m) { hist.mudo = 0; hist.n = (history.state && +history.state.fio) || 0; acertaHist(); } }, 600); } } catch (e) {}
}
if (HIST) window.addEventListener('popstate', (ev) => {
  const n = (ev.state && +ev.state.fio) || 0;
  if (hist.mudo) { hist.mudo = 0; hist.n = n; acertaHist(); return; } // fomos nós, acompanhando a tela
  let passos = hist.n - n; hist.n = n; hist.mudo = 1; // enquanto fecha, não mexe no histórico
  try { while (passos-- > 0 && V.trilha.length - 1 + camadas() > n) voltarUm(); } finally { hist.mudo = 0; }
  acertaHist();
});
document.addEventListener('click', () => setTimeout(acertaHist, 0));
// ---------- Folha do "+" (CONCEITO §4.1) ----------
let uidSeq = 0; const uidMais = (p) => p + Date.now().toString(36) + (uidSeq++).toString(36);
// Um campo. O leitor sugere; a pessoa corrige com 1 toque. Trocar o destino nunca apaga o texto. Fechar guarda rascunho.
// O "+" do fio (desenho, telas 6–8): escreve o que é e escolhe o tipo. Tarefa, Lembrete ou Meta (Timer quando o texto pede).
const TIPOS_MAIS = [['tarefa', 'Tarefa'], ['lembrete', 'Lembrete']]; // meta nasce em Metas e liga pela ficha da tarefa
const DIAS_CURTOS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
function capLer() {
  const t = agora(), hoje = M.inicioDoDia(t), pre = pdPre(tiraEmoji(V.capTexto || '')), r = M.lerTexto(pre.txt, t), ctx = V.capCtx || {}; if (pre.dias) r.dias = pre.dias; if (pre.hora) r.hora = pre.hora; const ateLido = !!r.ate, soLido = r.prazo;
  const sem = V.capSem || {};
  // Vira bilhete (lembrete) só quando a frase pede: "lembrar", aniversário, feriado. O resto é foto: toda terça, médico, ligar pra alguém.
  const lido0 = /\blembr|\banivers|\bferiado/.test(emoTxt(V.capTexto || '')) ? 'lembrete' : r.tipo === 'timer' || r.tipo === 'ciclo' ? 'timer' : r.tipo === 'meta' && !pre.dias ? 'meta' : 'tarefa';
  const dest = V.capDest || (ctx.fio ? 'tarefa' : lido0);
  if (V.capArea) r.area = V.capArea;
  if (sem.de) r.deQuem = null;
  if (sem.hora) r.hora = null;
  if (!r.template) r.template = 'evento';
  let tipo = V.capTipo, prazo = null;
  const lido = r.prazo !== null ? r.prazo : ctx.prazo !== undefined ? ctx.prazo : null;
  if (!tipo) tipo = lido === null ? 'fila' : lido === hoje ? 'hoje' : 'data';
  if (tipo === 'hoje') prazo = hoje; else if (tipo === 'data') prazo = V.capData || lido || hoje + DIA;
  if (!r.hora && ctx.hora && prazo === hoje) r.hora = ctx.hora;
  const maquina = r.tipo === 'ciclo' || /m[áa]quina|roupa/i.test(V.capTexto || '');
  const pronto = (S.cfg.timersProntos || []).find((x) => x.tipo === (maquina ? 'maquina' : 'cozinha'));
  const min = V.capMin || r.min || (pronto ? pronto.min : 10);
  const timerLido = lido0 === 'timer';
  const lem = { modo: r.dias ? 'semana' : 'data', dias: r.dias || (r.prazo !== null ? [new Date(r.prazo).getDay()] : [new Date(t).getDay()]), data: V.capData || r.prazo || (ctx.prazo > hoje ? ctx.prazo : hoje + DIA) };
  const fio = dest === 'tarefa' && prazo === hoje ? (V.capFio !== undefined ? V.capFio : ctx.fio || null) : null;
  const bloco = V.capBloco || (r.hora ? M.blocoDaHora(hoje + M.hm(r.hora) * MIN).id : M.blocoDeAgora(t).id);
  return Object.assign(r, { pre, ateLido, lido: soLido !== null ? soLido : ctx.prazo !== undefined ? ctx.prazo : null, dest, quando: tipo, prazo, maquina, minTimer: Math.min(240, min), timerLido, lem, fio, bloco });
}
// O botão diz exatamente o que vai acontecer.
function capBotao(q) {
  if (q.dest === 'timer') return q.maquina ? 'Ligar a máquina · ' + durTimer(q.minTimer) : 'Ligar timer · ' + durTimer(q.minTimer);
  if (q.dest === 'lembrete') return 'Guardar lembrete';
  if (q.dest === 'tarefa') return 'Salvar tarefa';
  if (q.dest === 'meta') return 'Criar meta';
  if (V.capRep) return 'Repetir toda ' + V.capRep.map((d) => DIAS_CURTOS[d].toLowerCase()).join(', ');
  if (q.quando === 'fila') return 'Pro cesto';
  const hoje = M.inicioDoDia(agora());
  return q.prazo === hoje ? 'Pôr no dia' + (q.hora ? ' às ' + q.hora.replace(':', 'h') : '') : 'Salvar pra ' + dataBr(q.prazo);
}
function capDica(q) {
  if (q.dest === 'tarefa') return '';
  if (!V.capTexto) return 'Escreve ou fala. Eu entendo o resto.';
  if (q.dest === 'timer') return q.maquina ? 'Avisa no fim e já põe "estender a roupa" no teu dia.' : 'Toca até tirar do fogo.';
  if (q.dest === 'meta') return 'Depois tu liga as tarefas que contam. Ligada, a meta aparece na tarefa, no cartão de agora e na Agenda.';
  if (q.quando === 'fila') return 'Sem data: espera no cesto, sem cobrança, até puxar.';
  return q.prazo === M.inicioDoDia(agora()) ? (q.fio ? 'Entra no fio, antes de sair.' : 'Entra no teu dia, na ordem.') : 'Aparece no teu dia ' + dataBr(q.prazo) + '.';
}
// Linha de leitura: o que eu entendi, em chips. Tocar corrige.
function capChips(q) {
  if (!V.capTexto) return '';
  const c = [];
  if (q.dest === 'tarefa') c.push(`<button type="button" class="nv-chip is-filtro" data-a="capArea" aria-label="Área: ${NOME_AREA[q.area]}. Toca pra trocar">${NOME_AREA[q.area]}</button>`);
  if (q.deQuem) c.push(`<button type="button" class="nv-chip is-filtro" data-a="capSem" data-v="de" aria-label="De ${q.deQuem}. Toca pra tirar">de: ${esc(q.deQuem)} ×</button>`);
  if (q.dest === 'tarefa' && q.hora) c.push(`<button type="button" class="nv-chip is-filtro" data-a="capSem" data-v="hora" aria-label="Às ${hTxt(q.hora)}. Toca pra tirar">às ${hTxt(q.hora)} ×</button>`);
  if (q.dest === 'timer') c.push(`<button type="button" class="nv-chip is-filtro" data-a="capMin" aria-label="${q.minTimer} minutos. Toca pra mais 5">${durTimer(q.minTimer)} +5</button>`);
  return `<p class="cap-titulo t-subtitulo u-m-0">${esc(q.titulo)}</p>${c.length ? `<div class="nv-escolhas cap-leitura" role="group" aria-label="O que eu entendi">${c.join('')}</div>` : ''}`;
}
const chipSel = (on, attrs, txt) => `<button type="button" class="nv-chip is-escolha ${on ? 'is-selecionado' : 'is-filtro'}" aria-pressed="${on}" ${attrs}>${txt}</button>`;
const PD_MIC = `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/></svg>`, PD_VIRA = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 0 0-14-4.500L4 8M4 4v4h4M4 13a8 8 0 0 0 14 4.500L20 16M20 20v-4h-4"/></svg>';
// ---------- O +: uma foto em branco no fio (86) ----------
// Escreve o que é; o app lê emoji, área, dia e hora, e pendura. O que tu escolhe com o dedo vale mais que o que ele leu.
// As escolhas moram em V.pd (rascunho: fechar não perde). Os campos de verdade seguem no formulário, então quem grava é a mesma ficha de sempre.
const EMO_SABE = [[/\blixo/, '🗑️'], [/mercado|compras|feira\b/, '🛒'], [/\bpao\b|padaria/, '🥖'], [/louca|\bpia\b/, '🧽'], [/maquina de lavar|\broupa/, '🧺'], [/varrer|faxina|limpar|arrumar a casa/, '🧹'], [/banheiro/, '🪣'], [/dentista|dente/, '🦷'], [/vacina|exame|sangue/, '🩸'], [/medic[oa]|consulta|pediatra/, '🩺'], [/remedio|vitamina|comprimido/, '💊'], [/academia|treino|treinar|muscula/, '🏋️'], [/corrida|correr\b/, '🏃'], [/pedalar|\bbike|bicicleta/, '🚴'], [/natacao|nadar|piscina/, '🏊'], [/jiu|judo|karate|luta/, '🥋'], [/futebol|pelada\b/, '⚽'], [/yoga|meditar|respirar/, '🧘'], [/caminhar|caminhada/, '🚶'], [/banho/, '🚿'], [/dormir|cochilo/, '😴'], [/acordar/, '🛌'], [/cafe/, '☕'], [/almoco|almocar/, '🥘'], [/janta/, '🍽️'], [/lanche|marmita/, '🍱'], [/descongelar/, '🧊'], [/cozinhar|receita/, '🍳'], [/agua\b/, '💧'], [/planta|regar|jardim/, '🪴'], [/cachorr|passear/, '🐕'], [/\bgat[oa]\b|areia/, '🐱'], [/peixe|aquario/, '🐟'], [/veterin/, '🐾'], [/escola|creche|mochila/, '🎒'], [/tarefa de casa|licao/, '✏️'], [/faculdade|\baula|prova\b/, '🎓'], [/estudar|estudo|curso/, '📚'], [/\bler\b|livro|leitura/, '📖'], [/e-?mails?\b/, '✉️'], [/reuniao|\bcall\b|daily/, '💬'], [/relatorio|planilha|apresenta/, '📊'], [/trabalho|escritorio/, '💼'], [/terapia|psicolog/, '🧠'], [/ligar|telefonar/, '📞'], [/mensagem|responder|whats/, '💬'], [/pagar|boleto|conta de|imposto|ipva|iptu/, '💸'], [/banco\b/, '🏦'], [/cabelo|barbeir|barba/, '💈'], [/unha|manicure/, '💅'], [/carro|oficina/, '🚗'], [/gasolina|abastecer/, '⛽'], [/onibus/, '🚌'], [/viagem|aeroporto|\bvoo\b/, '✈️'], [/mala\b/, '🧳'], [/praia/, '🏖️'], [/anivers/, '🎂'], [/presente/, '🎁'], [/festa/, '🎉'], [/filme|cinema|serie/, '🍿'], [/show\b|musica|violao/, '🎵'], [/jogar|videogame/, '🎮'], [/lampada/, '💡'], [/consertar|arrumar|trocar/, '🔧'], [/documento|cnh|passaporte|renovar/, '🪪'], [/correio|encomenda|entrega/, '📦'], [/bebe|fralda/, '🍼'], [/igreja|missa|rezar/, '🙏'], [/buscar/, '🚗'], [/comprar/, '🛍️']];
function emojiDoTexto(txt) {
  const k = semAcento(tiraEmoji(txt)); if (k.length < 3) return '';
  const meu = [].concat(S.cfg.passos.map((p) => p.titulo), S.cfg.ancoras.map((a) => a.nome)).find((x) => pegaEmoji(x) && semAcento(tiraEmoji(x)) === k); if (meu) return pegaEmoji(meu); // já usou esse nome: o teu emoji
  const r = EMO_SABE.find((x) => x[0].test(k)); return r ? r[1] : '';
}
// O que a frase diz da semana e do intervalo ("toda terça e quinta", "segunda a sexta", "das 9h às 18h"). O resto segue pro leitor do motor.
const DIAS_TXT = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
function pdPre(txt) {
  let a = String(txt || '').normalize('NFC'), dias = null, hora = null, fim = null, m; const D = '(?:' + DIAS_TXT.join('|') + ')(?:s|-feiras?)?';
  const corta = (re) => { const x = re.exec(emoTxt(a)); if (!x) return null; a = (a.slice(0, x.index) + ' ' + a.slice(x.index + x[0].length)).replace(/\s+/g, ' ').trim(); return x; }, h2 = (h, q) => (+h < 24 && +(q || 0) < 60 ? String(+h).padStart(2, '0') + ':' + String(q || '0').padStart(2, '0') : null);
  if (corta(/\b(?:de\s+)?seg(?:unda)?(?:-feira)?\s+a\s+sex(?:ta)?(?:-feira)?\b/)) dias = [1, 2, 3, 4, 5];
  else if (corta(/\btod[ao]s?\s+(?:os\s+)?dias?\b/)) dias = [0, 1, 2, 3, 4, 5, 6];
  else if (corta(/\btodos?\s+(?:os\s+)?(?:fim|fins)\s+de\s+semana\b/)) dias = [0, 6];
  else if ((m = corta(new RegExp('\\btod[ao]s?\\s+(?:[ao]s?\\s+)?' + D + '(?:\\s*(?:,|\\be\\b)\\s*(?:tod[ao]s?\\s+)?' + D + ')*\\b'))) || (m = corta(new RegExp('\\b' + D + '(?:\\s*,\\s*' + D + ')*\\s+e\\s+' + D + '\\b')))) dias = DIAS_TXT.map((n, i) => (m[0].includes(n) ? i : -1)).filter((i) => i >= 0);
  m = corta(/\bd[ae]s?\s+(\d{1,2})(?:h(\d{2})?|:(\d{2}))?\s*(?:ate\s+as|ate|as|a)\s+(\d{1,2})(?:h(\d{2})?|:(\d{2}))(?!\d)/); if (m) { hora = h2(m[1], m[2] || m[3]); fim = h2(m[4], m[5] || m[6]); if (!hora || !fim || M.hm(fim) <= M.hm(hora)) fim = null; }
  return { txt: a, dias, hora, fim };
}
// As fotos que já moram no dia onde a nova vai ficar.
function pdItens(quando, dia, dSem, t) {
  const eu = V.ed && V.ed.id, meu = (id) => !!eu && (id === eu || id === eu + '-volta' || id === eu + '-fim'); // editando: ela mesma não conta como vizinha
  if (quando === 'semana') return rotItens(dSem).filter((x) => !x.off && !x.guarda && !meu(x.id)).map((x) => ({ m: x.m, fim: x.per ? x.fim : 0, dur: x.dur, tit: x.tit, area: x.area }));
  const hoje = M.inicioDoDia(t), ref = dia === hoje ? t : dia + 12 * 60 * MIN, base = M.inicioDoDia(ref);
  return M.itensDoDia(S.eventos, ref).filter((x) => !String(x.id).endsWith('-kit') && !meu(x.id) && x.estado !== 'deixado' && x.estado !== 'feito' && (dia !== hoje || x.ms >= t)).map((x) => { const per = S.cfg.ancoras.find((a) => a.id === x.id && ehPeriodo(a) && a.fim);
    return { m: Math.round((x.ms - base) / MIN), fim: per ? M.hm(per.fim) : 0, dur: x.dur || 15, tit: x.titulo || x.nome || '', area: x.area }; }).sort((a, b) => a.m - b.m);
}
function pdVao(it, de, dur) { for (let m = de; m < 22 * 60; m += 5) if (!it.some((x) => !x.fim && x.m < m + dur && x.m + x.dur > m)) return m; return de; }
function pdP(q) {
  q = q || (V.ed ? edLer() : capLer()); const t = agora(), hoje = M.inicioDoDia(t), nowM = Math.round((t - hoje) / MIN), d = V.pd = V.pd || {}, ctx = V.capCtx || {}, pre = q.pre, lido = q.lido, c = d.campos || {}, dur = +c['ed-dur'] || 15;
  const doPrazo = (p) => (p === null ? 'mira' : p === hoje ? 'hoje' : p === hoje + DIA ? 'amanha' : 'data');
  const dita = pre.hora || q.hora || '', acaba = pre.fim || dita, jaFoi = !!dita && M.hm(acaba) < nowM - 30; // "curso 10h" escrito às 17h é pra amanhã; até meia hora atrás ainda vale hoje
  let quando = d.quando || (V.capTipo === 'hoje' ? 'hoje' : V.capTipo === 'data' ? 'data' : V.capTipo === 'fila' ? 'mira' : pre.dias ? 'semana' : lido !== null ? doPrazo(lido) : ctx.quando || (S.aba === 'radar' ? 'mira' : nowM >= 23 * 60 || jaFoi ? 'amanha' : 'hoje'));
  const data = d.data || V.capData || (lido !== null && lido > hoje ? lido : hoje + 2 * DIA), dias = d.dias || pre.dias || ctx.dias || [V.dia === null ? M.diaSemana(t) : V.dia], formato = quando === 'mira' ? 'simples' : d.formato || (pre.fim ? 'periodo' : 'simples');
  const diaMs = quando === 'amanha' ? hoje + DIA : quando === 'data' ? data : hoje, itens = quando === 'mira' ? [] : pdItens(quando, diaMs, dias.length ? dias[0] : M.diaSemana(t), t);
  let hora = quando === 'mira' ? '' : d.hora !== undefined ? d.hora : pre.hora || q.hora || (quando === ctx.quando || ctx.prazo === diaMs ? ctx.hora : '') || '';
  if (!hora && d.hora === undefined && quando === 'hoje') { const l = proximoLivre(t, dur, q.area); hora = hm2(l ? Math.round((l - hoje) / MIN) : Math.min(23 * 60 + 55, Math.ceil((nowM + 10) / 5) * 5)); }
  if (!hora && (quando === 'semana' || (formato !== 'simples' && quando !== 'mira'))) hora = hm2(pdVao(itens, 9 * 60, dur));
  const h2 = formato === 'simples' || !hora ? '' : (() => { const x = d.fim || pre.fim, m = M.hm(hora), pad = formato === 'periodo' ? 60 : 90; return x && M.hm(x) > m ? x : hm2(Math.min(23 * 60 + 55, m + pad)); })();
  const emo = d.emo !== undefined ? d.emo : pegaEmoji(V.capTexto || '') || emojiDoTexto(q.titulo || '');
  return { q, quando, data, dias, formato, hora, h2, itens, emo, area: q.area, temNome: !!tiraEmoji(V.capTexto || '').trim(), diaMs, t, nowM, titulo: q.titulo };
}
const pdQuando = (P, curto) => { const h = P.hora ? (P.h2 && P.formato === 'periodo' && !curto ? ' das ' + hTxt(P.hora) + ' às ' + hTxt(P.h2) : ' às ' + hTxt(P.hora)) : '', dt = new Date(P.diaMs);
  return P.quando === 'mira' ? 'no cesto' : P.quando === 'semana' ? (!P.dias.length ? 'escolhe um dia' : (P.dias.length === 1 ? (P.dias[0] === 0 || P.dias[0] === 6 ? 'todo ' : 'toda ') : '') + falaDias(P.dias) + h) : (P.quando === 'hoje' ? 'hoje' : P.quando === 'amanha' ? 'amanhã' : (P.q.ateLido && !(V.pd || {}).data && (V.pd || {}).quando === undefined ? 'até ' : '') + DIA_CURTO[dt.getDay()] + ', dia ' + dt.getDate()) + h; };
const PD_CESTO = '<svg viewBox="0 0 104 80" aria-hidden="true"><path d="M12 34 H92 L84 74 H20Z" fill="#8d7450"/><path d="M12 34 H92M15 47H89M18 60H86M32 34l5 40M52 34v40M72 34l-5 40" stroke="#5d4a30" stroke-width="2.5" fill="none"/><path d="M24 34C24 4 80 4 80 34" stroke="#8d7450" stroke-width="5" fill="none"/><g transform="rotate(-12 40 26)"><rect x="28" y="12" width="24" height="24" rx="3" fill="#ece6d8"/><rect x="31" y="15" width="18" height="14" fill="#62c283"/></g><g transform="rotate(10 64 26)"><rect x="52" y="13" width="24" height="24" rx="3" fill="#ece6d8"/><rect x="55" y="16" width="18" height="14" fill="#6f9ff2"/></g></svg>';
const PD_JEITOS = [['simples', 'uma foto', '<rect x="20" y="8" width="22" height="22" rx="3"/><path d="M2 5 C 20 10,42 10,60 5"/>'], ['idaVolta', 'vai e volta', '<rect x="6" y="9" width="18" height="19" rx="3"/><rect x="38" y="9" width="18" height="19" rx="3"/><path d="M2 5 C 20 10,42 10,60 5"/><path d="M15 6 C 22 -3,40 -3,47 6" stroke-dasharray="2 4"/>'], ['periodo', 'dura um tempo', '<path d="M8 8 H54 V29 Q48 25 42.500 29 T31 29 T19.500 29 T8 29Z" fill="var(--progresso)" fill-opacity=".35" stroke="var(--progresso)"/><path d="M2 5 C 20 10,42 10,60 5"/>']];
const capEmoDe = (q) => lemEmoDe((V.pd || {}).emo, V.capTexto, q.titulo || '');
const pdNome = (emo) => { const voz = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition); return `<div class="pd-nome">${emo === undefined ? '' : blEmo('capEmo', 'pdEmoji', emo)}<label class="sr" for="capTexto">O que é?</label><input class="campo" id="capTexto" autocomplete="off" enterkeyhint="done" value="${esc(V.capTexto || '')}" placeholder="o que é?">${voz ? `<button type="button" class="cap-voz" data-a="capVoz" aria-label="Falar">${PD_MIC}</button>` : ''}</div>`; };
function vPendura(q) {
  const P = pdP(q), v = fichaValores({ k: 'mais', novo: true, pre: {} }), bls = S.cfg.blocos || [], ms = (S.cfg.missoes || []).filter((m) => !m.pausada);
  const r = (nome, ops, atual, cls) => ops.map(([k, n]) => `<input type="radio" class="sr" name="${nome}" id="${nome}-${k}" value="${k}" ${atual === k ? 'checked' : ''}><label for="${nome}-${k}" class="${cls}">${n}</label>`).join('');
  const dias = (nome, ds) => `<div class="rt-dias" role="group" aria-label="Dias">${ordemSemana().map((d) => `<label><input type="checkbox" class="sr" name="${nome}" value="${d}" ${ds.includes(d) ? 'checked' : ''}><span aria-hidden="true">${DIA_CURTO[d]}</span><span class="sr">${NOME_D[d]}</span></label>`).join('')}</div>`, blocos = (id) => `<select class="sr" id="${id}" tabindex="-1" aria-hidden="true">${bls.map((b) => `<option value="${b.id}">${esc(b.nome)}</option>`).join('')}</select>`;
  return `<div class="pd-cena"><svg id="pdFio" aria-hidden="true"></svg><div class="pd-foto" id="pdFoto"><i class="vr-prend e" aria-hidden="true"></i><i class="vr-prend d" aria-hidden="true"></i>
      <div class="pd-frente"><div class="pd-im" id="pdIm"><button type="button" class="pd-emo" data-a="pdEmoji" aria-label="Escolher o emoji"><span class="vr-emo" id="pdEmo"></span></button><button type="button" class="pd-area" id="pdArea" data-a="pdAreas" aria-expanded="false"></button><button type="button" class="pd-gira" data-a="pdVira" aria-label="Ver as costas da foto: tempo, porquê e ajudas">${PD_VIRA}</button></div>${pdNome()}<p class="pd-leu" id="pdLeu"></p></div>
      <div class="pd-verso"><button type="button" class="pd-gira" data-a="pdVira" aria-label="Voltar pra frente">${PD_VIRA}</button>
        <div class="nao-periodo"><span class="rot">Leva uns</span>${numChips('ed-dur', v.dur, [5, 15, 30, 45, 60, 90], fmtMin, { min: 1, max: 240, rot: 'Leva quanto tempo, em minutos' })}</div>
        <label class="rot" for="ed-porque">Por que isso importa</label><input class="campo" id="ed-porque" placeholder="o motivo real, numa frase"><label class="rot" for="ed-passo">Pra começar, só</label><input class="campo" id="ed-passo" placeholder="ex.: abre a torneira">
        <span class="rot">Timer pra lembrar</span>${numChips('ed-timer', '', ['', 5, 10, 20, 30], fmtMin, { min: 1, max: 600, rot: 'Timer, em minutos' })}<label class="rot" for="ed-par">Junto com algo bom</label><input class="campo" id="ed-par" placeholder="ex.: 1 episódio da série">
        ${vKitsEscolha({}, 'ed-kit')}${ms.length ? `<span class="rot">Amarra em alguma meta?</span><div class="liga-chips chips-radio" role="group" aria-label="Metas">${ms.map((m) => `<input type="checkbox" class="sr" name="ed-meta" id="ed-meta-${m.id}" value="${m.id}"><label for="ed-meta-${m.id}" class="nv-chip is-escolha">${esc(m.nome)}</label>`).join('')}</div>` : ''}
        <input type="checkbox" id="ed-ess" class="sr"><label for="ed-ess" class="opcao-toggle ficha-tg"><span>Vale em dia cansado<small>aparece mesmo com o fio curto</small></span><span class="nv-toggle" aria-hidden="true"></span></label></div></div></div>
    <div class="ficha pd-ficha" data-quando="${P.quando}" data-formato="${P.formato}" data-rep="dias">
      <div class="pd-areas" role="radiogroup" aria-label="Área">${Object.entries(AREAS).map(([k, n]) => `<input type="radio" class="sr" name="ed-area" id="ed-area-${k}" value="${k}"><label for="ed-area-${k}" class="pd-op area-${k}"><i class="ar-dot" aria-hidden="true"></i>${esc(n)}</label>`).join('')}</div>
      <span class="rot">Onde pendura?</span><div class="pd-ops" role="radiogroup" aria-label="Onde pendura">${r('f-quando', [['hoje', 'hoje'], ['amanha', 'amanhã'], ['data', 'num dia'], ['semana', 'toda semana'], ['mira', 'no cesto']], P.quando, 'pd-op')}</div>
      <div class="so-data">${diaCampo('ed-data', dataIso(P.data))}</div>
      <div class="so-semana">${dias('ed-dia', P.dias)}<input type="radio" class="sr" name="ed-rep" id="ed-rep-dias" value="dias" checked tabindex="-1" aria-hidden="true"></div>
      <div class="nao-mira"><div class="pd-regua" id="pdRegua"></div><p class="pd-dica"><span id="pdDicaTxt"></span><button type="button" class="link" id="pdSemHora" data-a="pdSemHora">sem hora certa</button></p></div>
      <div class="so-mira pd-cesto">${PD_CESTO}<p class="nv-fala muted u-m-0">sem dia e sem cobrança. quando sobrar um vão no teu dia, eu te mostro uma daqui.</p></div>
      <div class="nao-mira"><span class="rot">De que jeito?</span><div class="pd-jeitos" role="radiogroup" aria-label="De que jeito">${r('f-formato', PD_JEITOS.map(([k, n, d]) => [k, `<svg viewBox="0 0 62 32" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>${n}`]), P.formato, 'pd-jeito')}</div></div>
      <div class="so-idavolta"><label class="rot" for="nv-vnome">Como chama a volta?</label><input class="campo" id="nv-vnome" placeholder="ex.: buscar na escola"><div class="so-semana"><span class="rot">A volta é tua em que dias?</span>${dias('nv-vdia', P.dias)}<label class="rot" for="nv-voutro">Nos outros dias, quem faz?</label><input class="campo" id="nv-voutro" placeholder="quem busca"></div><span class="rot">Caminho</span>${numChips('nv-desloc', 0, [0, 10, 20, 30, 45], (n) => (+n ? n + ' min' : 'sem caminho'), { max: 120, rot: 'Caminho, em minutos' })}</div>
      <div class="so-periodo"><span class="rot">Começa</span><div class="pd-ops">${r('f-pinicio', [['toque', 'quando eu toco'], ['sozinho', 'sozinho na hora']], 'toque', 'pd-op')}</div><span class="rot">Caminho até lá</span>${numChips('nv-pdesloc', 0, [0, 10, 20, 30, 45], (n) => (+n ? n + ' min' : 'sem caminho'), { max: 120, rot: 'Caminho até lá, em minutos' })}</div>
      <div class="pd-escondido"><label class="sr" for="ed-hora">Hora</label><input class="sr" type="time" id="ed-hora"><label class="sr" for="nv-vhora">Hora da volta</label><input class="sr" type="time" id="nv-vhora"><label class="sr" for="ed-pfim">Termina às</label><input class="sr" type="time" id="ed-pfim">${blocos('ed-bloco')}${blocos('nv-vbloco')}</div>
    </div>`;
}
// Tudo que depende do que tu escreveu ou escolheu se ajeita aqui, sem redesenhar a folha (nada do que tu digitou se perde).
function pdSync(soRegua) {
  const f = document.querySelector('form.pd-folha'), fi = f && f.querySelector('.pd-ficha'); if (!fi) return; const P = pdP(), d = V.pd, c = d.campos || {}, marca = (n, v) => f.querySelectorAll(`input[name="${n}"]`).forEach((i) => { i.checked = i.value === v; }), poe = (id, v) => { const e = $(id); if (e && e !== document.activeElement && e.value !== v) e.value = v; };
  fi.dataset.quando = P.quando; fi.dataset.formato = P.formato; marca('f-quando', P.quando); marca('f-formato', P.formato); marca('ed-area', P.area);
  f.querySelectorAll('input[name=ed-dia]').forEach((i) => { i.checked = P.dias.includes(+i.value); }); f.querySelectorAll('input[name=nv-vdia]').forEach((i) => { const on = P.dias.includes(+i.value), k = 'nv-vdia:' + i.value; i.checked = on && c[k] !== false; i.parentElement.hidden = !on; });
  poe('ed-hora', P.hora); poe('nv-vhora', P.h2); poe('ed-pfim', P.h2); if ($('ed-data')) { poe('ed-data', dataIso(P.data)); dcSync($('ed-data')); }
  const bl = (h, id) => { const s = $(id); if (s) s.value = (h ? M.blocoDaHora(M.inicioDoDia(P.t) + M.hm(h) * MIN) : P.quando === 'hoje' ? M.blocoDaHora(P.t) : M.blocoDaHora(M.inicioDoDia(P.t) + 12 * 60 * MIN)).id; }; bl(P.hora, 'ed-bloco'); bl(P.h2, 'nv-vbloco'); if (V.capBloco && !P.hora) $('ed-bloco').value = V.capBloco;
  if (c['nv-vnome'] === undefined && P.titulo) { const nv = nomeVolta(P.titulo); poe('nv-vnome', P.temNome ? (nv !== P.titulo ? nv : 'Volta: ' + P.titulo[0].toLowerCase() + P.titulo.slice(1)) : ''); }
  Object.entries(c).forEach(([k, v]) => { const e = k.includes(':') ? null : $(k); if (e && e !== document.activeElement) { if (e.type === 'checkbox') e.checked = v; else if (e.value !== v) { e.value = v; if (e.classList.contains('nc-input')) ncSync(e); } } });
  const im = $('pdIm'); if (!soRegua) { const antes = im.className; im.className = 'pd-im ' + (P.temNome || d.area ? 'area-' + P.area : 'is-branca'); $('pdEmo').innerHTML = P.emo || (P.temNome ? iconeArea(P.area) : '<span class="pd-mais">+</span>'); $('pdArea').hidden = !(P.temNome || d.area); $('pdArea').textContent = NOME_AREA[P.area] || ''; if (antes.includes('is-branca') && !im.className.includes('is-branca')) rtAnima($('pdFoto'), [0, 3, -2, 0.8, 0].map((g) => ({ rotate: g + 'deg' })), { duration: 850, easing: 'ease-out' }); }
  if (V.ed) { edSync(P); if (V.ed.aba === 'hora') pdRegua(P, soRegua); return; }
  $('pdLeu').innerHTML = P.temNome ? `<b>${esc(P.titulo)}</b> · ${esc(pdQuando(P))}${P.q.deQuem ? ` · <button type="button" class="link" data-a="capSem" data-v="de" aria-label="De ${esc(P.q.deQuem)}. Toca pra tirar">de ${esc(P.q.deQuem)} ×</button>` : ''}` : 'escreve do teu jeito: “lixo toda terça às 20h”';
  pdRegua(P, soRegua); const pode = P.temNome && (P.quando !== 'semana' || P.dias.length > 0), ok = $('capOk'); ok.disabled = !pode; ok.textContent = P.quando === 'mira' ? 'Deixar no cesto' : P.temNome ? 'Pendurar · ' + pdQuando(P, true) : 'Pendurar';
  $('pdSemHora').hidden = !(P.hora && P.formato === 'simples' && P.quando !== 'semana'); $('pdDicaTxt').textContent = P.hora ? 'arrasta a foto, ou toca nela pra digitar a hora. ' : 'sem hora certa: fica no dia. arrasta pra dar uma hora.';
}
// A régua do dia: o fio com as fotos que já moram ali. Onde a nova fica, essa é a hora.
let PR = null; // o dedo na régua
// As vizinhas abrem espaço: quem vem antes anda pra trás, quem vem depois anda pra frente. Nada fica escondido atrás da foto nova.
function pdEscala(P, W) { const a = P.quando === 'hoje' ? Math.min(23 * 60, Math.ceil(Math.min(P.nowM, V.ed && P.hora ? M.hm(P.hora) : P.nowM) / 5) * 5) : M.hm(iniDia()), b = 23 * 60 + 55, n = P.itens.length, x0 = 94, L = Math.max(W, x0 * 2 + (n + 1) * 60 + (P.h2 ? 60 : 0)), x1 = L - x0 - (P.h2 ? 60 : 0);
  const pt = [[a, x0]].concat(P.itens.map((x, i) => [Math.max(a, x.m), x0 + (x1 - x0) * (i + 1) / (n + 1)])).concat([[b, x1]]);
  const X = (m) => { for (let i = 1; i < pt.length; i++) if (m <= pt[i][0]) { const p = pt[i - 1], r = pt[i]; return p[1] + (r[1] - p[1]) * Math.max(0, m - p[0]) / Math.max(1, r[0] - p[0]); } return x1; };
  const H = (x) => { for (let i = 1; i < pt.length; i++) if (x <= pt[i][1]) { const p = pt[i - 1], r = pt[i]; return p[0] + (r[0] - p[0]) * Math.max(0, x - p[1]) / Math.max(1, r[1] - p[1]); } return b; };
  const h = P.hora ? M.hm(P.hora) : -1, h2 = P.h2 ? M.hm(P.h2) : 0, x = P.hora ? X(h) : 52, bx = P.itens.map((q, i) => pt[i + 1][1]), esq = [], meio = [], dir = []; P.itens.forEach((q, i) => (q.m <= h ? esq : h2 && q.m < h2 ? meio : dir).push(bx[i]));
  const dE = esq.length ? Math.min(0, x - 56 - esq[esq.length - 1]) : 0, dM = meio.length ? Math.max(0, x + 56 - meio[0]) : 0, x2 = h2 ? Math.max(X(h2) + dM, x + 58, meio.length ? meio[meio.length - 1] + dM + 56 : 0) : 0, dD = dir.length ? Math.max(dM, (x2 || x) + (P.hora ? 56 : 66) - dir[0]) : dM;
  const lado = (m) => (m <= h ? dE : h2 && m < h2 ? dM : dD);
  return { a, b, L, X, H, x, x2, pos: P.itens.map((q, i) => bx[i] + lado(q.m)), em: (m) => X(m) + lado(m) }; }
function pdRegua(P, soMexe) {
  const el = $('pdRegua'); if (!el || P.quando === 'mira') return; const W = el.clientWidth || 380, e = pdEscala(P, W), L = e.L, Y = (x) => 44 + 5 * Math.sin(x / 62), x = e.x, x2 = e.x2; let d = '';
  const curva = (a, b, n) => { let s = ''; for (let i = 0; i <= n; i++) { const k = a + (b - a) * i / n; s += (i ? 'L' : 'M') + k.toFixed(1) + ' ' + Y(k).toFixed(1); } return s; }, pano = (a, b, c) => `<path class="${c}" d="${curva(a, b, 12)}V128H${a.toFixed(1)}Z"/>`; d = curva(-8, L + 8, 60);
  const svg = `<svg width="${L}" height="136" aria-hidden="true">${P.itens.map((q, i) => (q.fim ? pano(e.pos[i] - 32, Math.max(e.pos[i] + 32, e.em(q.fim)), 'rt-pano') : '')).join('')}${P.formato === 'periodo' ? pano(x - 32, x2 + 32, 'pd-pano') : ''}${Novelo.la('vem', d)}${P.formato === 'idaVolta' ? `<path class="rt-laco" d="M${x} ${Y(x) - 8}C${x + (x2 - x) * 0.25} 2,${x + (x2 - x) * 0.75} 2,${x2} ${Y(x2) - 8}"/>` : ''}</svg>`;
  const nova = (k, px, h, emo, rot) => `<button type="button" class="pd-mini is-nova area-${P.area} ${P.temNome ? '' : 'is-vazia'}" data-pd="${k}" style="left:${px.toFixed(1)}px;top:${(Y(px) + 7).toFixed(1)}px" aria-label="${rot} ${h ? 'às ' + hTxt(h) : 'sem hora certa'}. Arrasta, usa as setas, ou toca pra digitar"><i class="vr-prend" aria-hidden="true"></i><strong class="nv-num">${h ? hTxt(h) : 'sem hora'}</strong><span class="vr-emo">${emo}</span></button>`;
  const meuEmo = P.emo || (P.temNome ? iconeArea(P.area) : '?');
  if (soMexe && PR) { const s0 = el.querySelector('svg'), tp = document.createElement('template'); tp.innerHTML = svg; s0.replaceWith(tp.content.firstChild); [['h', x, P.hora], ['f', x2, P.h2]].forEach(([k, px, h]) => { const b = el.querySelector(`[data-pd="${k}"]`); if (b) { b.style.left = px.toFixed(1) + 'px'; b.style.top = (Y(px) + 7).toFixed(1) + 'px'; b.querySelector('strong').textContent = h ? hTxt(h) : 'sem hora'; } }); el.querySelectorAll('.pd-mini:not(.is-nova)').forEach((m, i) => { m.style.left = e.pos[i].toFixed(1) + 'px'; }); }
  else { const rola = el.scrollLeft, dia = P.quando + P.diaMs + P.dias[0]; el.innerHTML = `<div class="pd-trilho" style="width:${L}px">${svg}${P.itens.map((q, i) => { const px = e.pos[i]; return `<span class="pd-mini area-${esc(q.area || 'pessoal')} ${q.fim ? 'is-per' : ''}" style="left:${px.toFixed(1)}px;top:${(Y(px) + 7).toFixed(1)}px" title="${esc(tiraEmoji(q.tit))}" aria-hidden="true"><i class="vr-prend"></i><span class="vr-emo">${pegaEmoji(q.tit) || iconeArea(q.area)}</span><small class="nv-num">${hMin(q.m)}</small></span>`; }).join('')}${P.h2 ? nova('f', x2, P.h2, P.formato === 'periodo' ? '🏁' : '↩️', P.formato === 'periodo' ? 'Termina' : 'Volta') : ''}${nova('h', x, P.hora, meuEmo, 'Pendurar')}</div>`;
    if (L > W + 1) el.scrollLeft = el.dataset.dia === dia && el.dataset.h === P.hora ? rola : x - W / 2; el.dataset.dia = dia; el.dataset.h = P.hora; }
}
document.addEventListener('pointerdown', (ev) => { const m = ev.target.closest('#pdRegua [data-pd]'); if (!m || ev.button > 0) return; const b = m.getBoundingClientRect(); PR = { k: m.dataset.pd, m, dx: ev.clientX - b.left - b.width / 2, x: ev.clientX, x0: ev.clientX, on: false, ult: 0 }; try { m.setPointerCapture(ev.pointerId); } catch (e) {} });
function pdLeva() { const r = PR, el = $('pdRegua'); if (!r || !el) return; edMexe(); const P = pdP(), e = pdEscala(P, el.clientWidth), d = V.pd; if (r.k === 'f' && r.desl === undefined) r.desl = e.x2 - e.X(M.hm(P.h2)); const px = r.x - r.dx - (r.desl || 0) - el.getBoundingClientRect().left + el.scrollLeft, m = Math.max(e.a, Math.min(e.b, Math.round(e.H(px) / 5) * 5));
  if (r.k === 'h') { const vao = P.h2 ? M.hm(P.h2) - M.hm(P.hora) : 0; d.hora = hm2(m); if (vao) d.fim = hm2(Math.min(e.b, m + vao)); } else d.fim = hm2(Math.max(M.hm(P.hora) + 15, m));
  if (m !== r.ult) { if (Math.abs(m - r.ult) >= 15) vibrar(4); r.ult = m; pdSync(true); } }
document.addEventListener('pointermove', (ev) => { const r = PR; if (!r) return; r.x = ev.clientX; if (!r.on) { if (Math.abs(ev.clientX - r.x0) < 6) return; r.on = true; r.m.classList.add('is-pega'); vibrar(8); if (V.pd.hora === '') { V.pd.hora = undefined; }
    const rola = () => { const q = PR, el = $('pdRegua'); if (!q || !el) return; const b = el.getBoundingClientRect(), v = q.x < b.left + 40 ? -(b.left + 40 - q.x) / 5 : q.x > b.right - 40 ? (q.x - b.right + 40) / 5 : 0; if (v) { const s = el.scrollLeft; el.scrollLeft += Math.max(-9, Math.min(9, v)); if (el.scrollLeft !== s) pdLeva(); } q.raf = requestAnimationFrame(rola); }; r.raf = requestAnimationFrame(rola); }
  pdLeva(); });
const pdLarga = (cancela) => { const r = PR; if (!r) return; PR = null; cancelAnimationFrame(r.raf); if (r.on) { pdSync(); V.calaPd = Date.now() + 300; rtAnima(document.querySelector(`#pdRegua [data-pd="${r.k}"]`), [0, 7, -4, 0].map((g) => ({ rotate: g + 'deg' })), { duration: 500, easing: 'ease-out' }); } };
document.addEventListener('pointerup', () => pdLarga()); document.addEventListener('pointercancel', () => pdLarga(true));
document.addEventListener('click', (ev) => { const m = ev.target.closest('#pdRegua [data-pd]'); if (!m || Date.now() < (V.calaPd || 0)) return; const i = $(m.dataset.pd === 'h' ? 'ed-hora' : V.pd && pdP().formato === 'periodo' ? 'ed-pfim' : 'nv-vhora'); if (!i) return; try { i.focus({ preventScroll: true }); i.showPicker(); } catch (e) { i.classList.add('pd-hora-aberta'); i.classList.remove('sr'); i.focus(); } });
document.addEventListener('keydown', (ev) => { const m = ev.target.closest && ev.target.closest('#pdRegua [data-pd]'); if (!m || !/^Arrow(Left|Right)$/.test(ev.key)) return; ev.preventDefault(); edMexe(); const P = pdP(), s = ev.key === 'ArrowRight' ? 5 : -5, k = m.dataset.pd; if (k === 'h') V.pd.hora = hm2(Math.max(0, Math.min(23 * 60 + 55, M.hm(P.hora || '09:00') + s))); else V.pd.fim = hm2(Math.max(M.hm(P.hora) + 5, Math.min(23 * 60 + 55, M.hm(P.h2) + s))); pdSync(); const n = document.querySelector(`#pdRegua [data-pd="${k}"]`); if (n) n.focus(); });
// Uma escolha tua no formulário vira rascunho e manda no que o app leu.
function pdCampo(i) {
  const d = V.pd = V.pd || {}, n = i.name, v = i.value; if (i.id === 'capTexto' || i.id === 'emo-busca') return; const f = i.closest('form'); if (V.ed) edMexe();
  if (i.id === 'ed-titulo') { V.capTexto = v; const e = pegaEmoji(v); if (e) d.emo = e; pdSync(); return; } if (n === 'f-pinicio') { if (i.checked) { d.pinicio = v; vibrar(6); } }
  if (n === 'f-quando') { if (!i.checked) return; if (d.quando !== v && d.hora === '') d.hora = undefined; d.quando = v; if (V.capTipo) V.capTipo = null; vibrar(6); }
  else if (n === 'f-formato') { if (!i.checked) return; d.formato = v; vibrar(6); } else if (n === 'ed-dia') { d.dias = [...f.querySelectorAll('input[name=ed-dia]:checked')].map((x) => +x.value).sort(); vibrar(6); }
  else if (n === 'ed-area') { if (!i.checked) return; d.area = v; V.capArea = v; f.classList.remove('areas-abertas'); $('pdArea').setAttribute('aria-expanded', 'false'); vibrar(6); }
  else if (i.id === 'ed-data') { if (!v) return; d.data = new Date(+v.slice(0, 4), +v.slice(5, 7) - 1, +v.slice(8, 10)).getTime(); } else if (i.id === 'ed-hora') { d.hora = v; i.classList.add('sr'); } else if (i.id === 'nv-vhora' || i.id === 'ed-pfim') { d.fim = v; i.classList.add('sr'); }
  else { d.campos = d.campos || {}; if (n === 'nv-vdia') d.campos['nv-vdia:' + v] = i.checked; else if ((i.type === 'radio' && n !== 'f-pinicio') || i.id === 'ed-bloco') return; else if (i.id && i.type !== 'radio') d.campos[i.id] = i.type === 'checkbox' ? i.checked : v; if (!V.ed && !['ed-dur', 'nv-vdia'].includes(i.id || n)) return; }
  pdSync();
}
['input', 'change'].forEach((e) => document.addEventListener(e, (ev) => { const i = ev.target; if (!i || !i.closest || !i.closest('form.lem-folha') || !/^le-/.test(i.id)) return; const E = lemGuarda(), v = i.value; if (!E) return; // o bilhete, novo ou já pendurado
  if (i.id === 'le-texto') { const pe = pegaEmoji(v); if (pe) E.emo = pe; if (pe && ev.type === 'change') i.value = tiraEmoji(v); else if (E.texto === v) return; E.texto = i.value.replace(/\n/g, ' '); } else if (i.id === 'le-data') { if (!v) return; E.data = M.inicioDoDia(new Date(v + 'T12:00').getTime()); } else if (i.id === 'le-hora') { if (E.hora === v) return; E.hora = v; if (!v) E.vou = 'nao'; } else if (i.id === 'le-quem') E.quem = v; else return; E.mexeu = true; lemSync(); }));
['input', 'change'].forEach((e) => document.addEventListener(e, (ev) => { const i = ev.target; if (i && i.closest && i.closest('form.pd-folha') && document.querySelector('.pd-ficha')) pdCampo(i); }));
// Pendurou: a foto voa pro lugar dela (o varal, a Agenda, o cesto).
function pdVoa(P) {
  const f = $('pdFoto'); if (!f || vrQuieto() || !f.animate) return () => {}; const b = f.getBoundingClientRect(), c = f.cloneNode(true); c.removeAttribute('id'); c.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id')); c.classList.remove('is-verso'); c.className += ' pd-voa'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = `left:${b.left}px;top:${b.top}px;width:${b.width}px`; const inp = c.querySelector('input.campo'); if (inp) inp.value = P.titulo;
  return () => { document.body.append(c); const doDia = P.quando === 'hoje' && S.aba === 'hoje', alvo = P.alvo ? document.querySelector(P.alvo) || document.querySelector('#nav [data-v="hoje"]') : doDia ? vrEl() : P.quando === 'semana' && S.aba === 'semana' ? document.querySelector('.rt-sem') : document.querySelector(`#nav [data-v="${P.quando === 'mira' ? 'radar' : P.quando === 'hoje' ? 'hoje' : 'agenda'}"]`), r = alvo ? alvo.getBoundingClientRect() : { left: window.innerWidth / 2, top: 0, width: 0, height: 60 };
    const x = doDia ? window.innerWidth - 34 : r.left + r.width / 2, y = doDia ? r.top + 70 : r.top + r.height / 2, a = c.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${x - b.left - b.width / 2}px,${y - b.top - b.height / 2}px) scale(.16) rotate(8deg)`, opacity: 0.85 }], { duration: 520, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' });
    const fim = () => { if (!c.isConnected) return; c.remove(); if (!doDia) rtAnima(alvo, [{ scale: 1 }, { scale: 1.16 }, { scale: 1 }], { duration: 320, easing: 'ease-out' }); }; a.onfinish = fim; setTimeout(fim, 700); };
}
// O bilhete guardado voa pra onde vai morar: do lado da foto, se é de hoje; senão, o Horizonte.
function lemVoa(E, titulo) { const t = agora(), h = E.modo === 'semana' ? E.dias.includes(M.diaSemana(t)) : E.data === M.inicioDoDia(t); return pdVoa({ titulo, alvo: h ? '.bilhete, .avatar' : S.aba === 'hoje' ? '#tela .hz-faixa .hz-linha' : '#nav [data-v="hoje"]' }); }
function vMais() {
  const q = capLer(), tar = q.dest === 'tarefa', lem = q.dest === 'lembrete' ? lemDoMais(q) : null, ctx = V.capCtx || {}, tipos = TIPOS_MAIS.concat(q.timerLido || q.dest === 'timer' ? [['timer', 'Timer']] : []); let corpo = '';
  if (q.dest === 'meta') {
    corpo = `<span class="nv-rotulo">Como conta</span><div class="nv-escolhas cap-quando" role="group" aria-label="Como conta">${chipSel((V.metaModo || 'dias') === 'dias', 'data-a="metaModo" data-v="dias"', 'Dias que fiz')}${chipSel(V.metaModo === 'vezes', 'data-a="metaModo" data-v="vezes"', 'Vezes (ex.: episódios)')}</div>`;
  }
  return `<div class="veu nv-veu" data-a="fecharCaptura"><form class="folha nv-folha pd-folha ${tar ? '' : 'is-bilhete'} ${lem ? 'lem-folha lem-novo' : ''}" data-form="captura" aria-label="Novo">
    <div class="pd-topo"><div class="pd-tipos" role="group" aria-label="Tipo">${tipos.map((o) => `<button type="button" aria-pressed="${q.dest === o[0]}" data-a="capDest" data-v="${o[0]}">${o[1]}</button>`).join('')}</div><button type="button" class="ic-btn" data-a="fecharCaptura" aria-label="Fechar">✕</button></div>
    ${ctx.rotulo ? `<p class="nv-fala muted u-m-0">${esc(ctx.rotulo)}</p>` : ''}
    ${tar ? vPendura(q) : lem ? `<div class="pd-cena"><svg id="pdFio" aria-hidden="true"></svg><div class="pd-foto pd-bilhete le-papel" id="pdFoto"><i class="vr-prend e" aria-hidden="true"></i><i class="vr-prend d" aria-hidden="true"></i>${pdNome(capEmoDe(q))}<p class="pd-leu" id="lemLeu">${lemLeu(lem, q.titulo)}</p></div></div>${lemCorpo(lem, tiraEmoji(lem.texto).trim() ? 'toca no que tu quer mudar.' : LEM_DICA)}` : `<div class="pd-cena"><svg id="pdFio" aria-hidden="true"></svg><div class="pd-foto pd-bilhete" id="pdFoto"><i class="vr-prend" aria-hidden="true"></i>${pdNome()}</div></div><div id="capLeitura" class="cap-bloco">${capChips(q)}</div>${corpo}<p class="t-legenda muted u-m-0 u-min-18" id="capDica">${capDica(q)}</p>`}
    <div class="pd-pe"><button class="nv-btn nv-btn-principal u-w100" type="submit" id="capOk" ${(lem ? lemPode(lem) : V.capTexto) ? '' : 'disabled'}>${tar ? 'Pendurar' : lem && V.capTexto && !lemPode(lem) ? 'Escolhe um dia' : capBotao(q)}</button></div>
  </form></div>`;
}
function ligarCaptura() {
  { const s = $('pdFio'), W = s ? s.clientWidth : 0; if (W) s.innerHTML = Novelo.la('vem', `M-6 14C${W * 0.18} 28,${W * 0.3} 32,${W / 2} 33S${W * 0.82} 28,${W + 6} 14`); } pdSync();
  const c = $('capTexto'), d = $('capData');
  c.oninput = () => {
    const antes = capLer();
    V.capTexto = c.value; V.capMin = null;
    const q = capLer();
    if (q.dest === 'tarefa' && antes.dest === 'tarefa') { pdSync(); return; }
    if (q.dest === 'lembrete' && antes.dest === 'lembrete') { lemNovoSync(true); return; }
    if (q.dest !== antes.dest || q.quando !== antes.quando || !!q.fio !== !!antes.fio ) { render(true); return; }
    $('capLeitura').innerHTML = capChips(q); $('capDica').textContent = capDica(q);
    const b = $('capOk'); b.textContent = capBotao(q); b.disabled = !V.capTexto;
  };
  if (d) d.onchange = () => { const v = d.value; V.capData = v ? new Date(+v.slice(0, 4), +v.slice(5, 7) - 1, +v.slice(8, 10)).getTime() : null; if (capLer().dest === 'tarefa') V.capTipo = 'data'; render(true); };
}
function abrirMais(ctx) { V.toast = null; V.captura = true; V.capCtx = ctx || null; if (!V.capTexto) V.pd = null; else if (ctx && V.pd) ['quando', 'dias', 'data', 'hora', 'fim'].forEach((k) => { delete V.pd[k]; }); if (ctx) { V.capTipo = null; V.capData = null; V.capFio = undefined; } render(true); }

// Lembrete que virou tarefa: com data, sai dos lembretes (a tarefa toma o lugar); toda semana, fica e marca que virou desta vez
function levaLembrete() { const id = V.capLembrete; V.capLembrete = null; if (!id) return; const l = (S.cfg.lembretes || []).find((x) => x.id === id); if (!l) return;
  if (l.data) S.cfg.lembretes = S.cfg.lembretes.filter((x) => x.id !== id); else l.virouTarefa = true; salvarCfg(); }
function limparMais() { V.pd = null; V.capAreaAberta = false; V.capLembrete = null; V.captura = false; V.capTexto = ''; V.capDest = null; V.capTipo = null; V.capData = null; V.capCtx = null; V.capSem = null; V.capArea = null; V.capTpl = null; V.capMin = null; V.capFio = undefined; V.capBloco = null; V.capRep = null; V.lemNovo = null; V.capPasso = null; V.metaModo = null; }
// Salvar: cada tipo faz uma coisa só, com Desfazer.
function salvarMais() {
  const t = agora(), q = capLer(); if (!V.capTexto) return;
  const titulo = q.titulo;
  if (q.dest === 'timer') {
    limparMais(); document.activeElement.blur();
    agir((q.maquina ? 'Máquina ligada: ' : titulo + ': ') + durTimer(q.minTimer) + '. Eu te chamo.', 'Desfazer', () => emitir('timer.iniciado', { tid: uidMais('t'), nome: q.maquina ? (titulo === 'Lavar roupa' ? 'Máquina' : titulo) : titulo, tipo: q.maquina ? 'maquina' : 'cozinha', fim: t + q.minTimer * MIN }));
    return;
  }
  if (q.dest === 'lembrete') {
    const E = lemDoMais(q), texto = comEmoji(capEmoDe(q), titulo) || titulo; if (!lemPode(E)) return; const voa = lemVoa(E, titulo);
    limparMais(); document.activeElement.blur(); vibrar([8, 30, 12]);
    // Viagem, médico, aniversário: tudo é lembrete (com hora e aviso antes). Se precisar fazer algo, vira tarefa.
    mudarCfg('Guardado. Aparece no topo ' + (E.modo === 'data' ? 'no dia ' + dataBr(E.data) : (E.dias.length === 1 ? (E.dias[0] % 6 ? 'toda ' : 'todo ') : '') + falaDias(E.dias)) + '.', () => { const nl = { id: uidMais('l'), texto }; lemPoeNo(nl, E); S.cfg.lembretes = (S.cfg.lembretes || []).concat([nl]); });
    V.janCache = null; render(true); voa(); return;
  }
  if (q.dest === 'meta') {
    const id = uidMais('m'), modo = V.metaModo || 'dias';
    limparMais(); document.activeElement.blur();
    mudarCfg('Meta criada. Liga as tarefas que contam.', () => { S.cfg.missoes.push({ id, nome: titulo, area: 'pessoal', conta: { pids: [] }, janela: 'semana', meta: q.meta ? q.meta.vezes : 4, modo }); });
    V.editMissao = id; V.missaoJanela = null; render(true); return;
  }
  if (q.dest === 'tarefa' && document.querySelector('.nv-folha .ficha')) { // ficha única: o + grava igual a qualquer outra porta
    pdSync(); const P = pdP(q), voa = pdVoa(P), ok = salvarFicha({ k: 'mais', novo: true, pre: {} }, (P.emo ? P.emo + ' ' : '') + tiraEmoji(titulo), q.deQuem, P); if (ok) { levaLembrete(); limparMais(); vibrar([8, 30, 12]); } render(true); if (ok) voa(); return;
  }
  if (V.capRep) {
    const bs = S.cfg.blocos || [], b = bs.find((x) => x.id === q.bloco) || bs[0], ib = bs.indexOf(b), ini = ib > 0 ? bs[ib - 1].ate : iniDia('06:00');
    const np = { id: uidMais('p'), titulo, area: q.area, hora: q.hora || (ini === '24:00' ? '20:00' : ini), dur: 15, modelos: [S.cfg.modeloDoDia[M.diaSemana(t)]], dias: V.capRep.slice(), bloco: b.id, porque: '', passo: '' };
    const txt = 'Toda ' + np.dias.map((d) => DIAS_CURTOS[d].toLowerCase()).join(', ') + ': ' + titulo + ' na ' + b.nome + '.';
    levaLembrete(); limparMais(); document.activeElement.blur(); mudarCfg(txt, () => { S.cfg.passos.push(np); }); render(true); return;
  }
  const cid = uidMais('c'), dados = { cid, titulo, area: q.area, prazo: q.quando === 'fila' ? null : q.prazo, deQuem: q.deQuem || null, hora: q.prazo === M.inicioDoDia(t) ? q.hora : null, fio: q.fio || null, bloco: q.quando === 'fila' ? null : q.bloco };
  { const lt = M.lerTexto(V.capTexto || '', t); if (!V.capData && lt.ate && dados.prazo !== null && lt.prazo === dados.prazo) dados.ate = true; } // "até sexta" é prazo; dia escolhido é o dia
  const dias = dados.prazo === null ? null : Math.round((dados.prazo - M.inicioDoDia(t)) / DIA);
  levaLembrete(); limparMais(); document.activeElement.blur();
  agir('Salvo: ' + titulo + '. ' + (dias === null ? 'Foi pro cesto.' : dias === 0 ? (dados.fio ? 'Tá no fio.' : 'Já tá no teu dia.') : dados.ate ? prazoTexto(dados.prazo, t) : 'Aparece dia ' + dataBr(dados.prazo) + '.'), 'Desfazer', () => emitir('captura.criada', dados));
}

// ---------- Ações ----------
document.addEventListener('click', (ev) => {
  const emo = ev.target.closest('[data-emojis]'); if (emo) { emojisAbre(emo.parentElement.querySelector('input.campo') || $('ed-titulo') || $('capTexto')); return; } // emoji do nome
  const el = ev.target.closest('[data-a]'); if (!el) return;
  const a = el.dataset.a, t = agora();
  if (['feito', 'janelaFechaAgora', 'feitoAntes'].includes(a) && el.closest('#carretel #cartao')) efeitoFeito(el.closest('#cartao')); // o feito acontece no próprio cartão
  if (el.classList.contains('veu') && ev.target !== el) return; // clique dentro da folha não fecha
  if (V.ativasFolha && ['feito', 'retomarTarefa', 'jaVolto'].includes(a)) V.ativasFolha = false; // agiu na folha das abertas: ela fecha
  if (V.resp && el.closest('.et-abre') && !/^(resp|hora)/.test(a)) V.resp = null; // a etiqueta levou pra outro lugar: a pergunta fecha
  if (V.verso && el.closest('.verso') && ['comecarTarefa', 'junto', 'timerRapido', 'timerTarefa', 'cintoTimer'].includes(a)) V.verso = null; // pediu ajuda no verso: a foto vira de volta
  if (V.ponta && el.closest('.ponta-folha') && !['fecharPonta', 'amarrar'].includes(a)) V.ponta = null; // escolheu algo na ponta: a folha fecha antes de agir
  // Qualquer ação dentro da folha do item fecha a folha antes de agir (abrir o Editar, recolher…); as etiquetas ficam nela.
  if (V.item && el.closest('.folha-item') && a !== 'fecharItem') {
    if (['quandoAbrir', 'respAbre', 'respFecha', 'respDiz', 'horaPasso', 'horaDigitar', 'horaLimpar', 'timerAqui', 'perReabre', 'ligarMeta', 'ligarMetaEm', 'novoCheck', 'moverBloco', 'item', 'virar', 'kitNoCartao', 'comecarTarefa', 'pronto', 'adiar', 'apagarTarefa', 'reuPerg', 'reuEmo', 'reuEntra', 'notaToca', 'notaTira', 'notaVira'].includes(a)) V.itemAntes = V.item; // marcar item do kit não fecha a folha
    if (a === 'kitFolha') V.voltarItem = V.item; // 2º nível: o kit abre por cima e "‹ Voltar" devolve o cartão
    if (a === 'feitoAntes') { V.itemEco = M.efeitosDoFeito(S.eventos.concat([M.evento('passo.feito', t, { pid: el.dataset.p })]), t, el.dataset.p).texto; V.itemFeito = true; V.itemFeitoTitulo = (el.closest('.folha-item').getAttribute('aria-label') || '').split(': ').slice(1).join(': '); } // fica aberto 1,2 s mostrando "Feito" e fecha sozinho
    else if (!V.itemAntes) { V.ultItem = V.item; V.item = null; }
    V.itemAntes = null;
  }
  const acoes = {
    guardarDados: () => { try { const a = document.createElement('a'), d = new Date(agora()), nome = 'fio-dados-' + d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') + '.json';
        if (cel()) { aviso(cel().guarda(nome, pacoteDados()) ? 'guardei em Downloads: ' + nome : 'não consegui guardar aqui. usa o Copiar'); return; }
        a.href = URL.createObjectURL(new Blob([pacoteDados()], { type: 'application/json' })); a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        aviso('baixei uma cópia. se não aparecer, usa o Copiar'); } catch (e) { aviso('não consegui baixar aqui. usa o Copiar'); } },
    copiarDados: () => { const txt = pacoteDados(); const ok = () => aviso('copiado. cola no outro lugar em Ajustes › Meus dados › Colar'), falhou = () => { V.colarDados = true; render(true); aviso('não consegui copiar sozinho aqui'); };
      try { navigator.clipboard.writeText(txt).then(ok, falhou); } catch (e) { falhou(); } },
    colarDados: () => { V.colarDados = !V.colarDados; render(true); },
    trazerColado: () => trazerPacote(($('colarTxt') || {}).value),
    trazerCancela: () => { V.trazer = null; render(true); },
    trazerConfirma: () => trazerAplica(),
    dev: () => { S.dev = !S.dev; salvar(); render(true); },
    modoTeste: () => {
      if (!S.modoTeste) { guardarReal(); S.modoTeste = true; novaEpoca(); salvar(); render(true); aviso('Modo teste ligado: o relógio aparece no topo. Teus dados ficam guardados e voltam quando desligar.'); return; }
      const ep = S.epoca || 0, voltou = voltarProReal(); S.epoca = Math.max(S.epoca || 0, ep); novaEpoca(); V.exibidos = null; V.vibrados.clear(); V.escolha = null; syncAreas(); M.config(S.cfg); simplificar(); salvar(); render(true);
      aviso(voltou ? 'Modo teste desligado: teus dados voltaram como estavam antes do teste.' : 'Modo teste desligado: o app voltou pra hora de agora.'); },
    verdade: () => { S.relogio.verdade = !S.relogio.verdade; if (!S.relogio.verdade) { S.relogio.sim = Date.now(); S.relogio.real = Date.now(); } salvar(); render(true); },
    preset: () => { relogio(PRESETS[+el.dataset.i][1]); emitir('app.aberto'); },
    pular: () => { relogio(t + (+el.dataset.m) * MIN); if (+el.dataset.m < 4320) emitir('app.aberto'); },
    vel: () => relogio(t, S.relogio.vel > 1 ? 1 : 60),
    zerar: () => aviso('Segura 2 segundos pra zerar o teste.'),
    aba: () => { V.resp = null; V.peloNav = !!el.closest('#nav'); trocaTela(el.dataset.v); salvar(); render(true); window.scrollTo(0, 0); if (S.aba === 'planejamento') rtEntra(1);
      if (S.aba === 'agenda') setTimeout(() => { const m = document.querySelector('.ag-novelo'); if (m && m.getBoundingClientRect().top > window.innerHeight * 0.55) window.scrollTo({ top: m.getBoundingClientRect().top + window.scrollY - window.innerHeight * 0.4 }); }, 30); },
    voltarTela: () => { voltarUm(); },
    juntoAbrir: () => { if (V.junto) V.junto.fora = false; render(true); },
    energia: () => { const n = el.dataset.v; V.energia = false; vibrar(12);
      if (n === 'baixa') { V.fioCurto = { sel: fioCurtoLista(t).palpite }; render(true); return; }
      V.fioCurto = null; emitir('energia.definida', { nivel: n }); if (n === 'boa' && M.capturas(S.eventos, t).some((c) => M.noRadar(c, t))) V.fioLongo = true; render(true); },
    fioCurtoSel: () => { const s = V.fioCurto.sel, v = el.dataset.v, i = s.indexOf(v); if (i >= 0) s.splice(i, 1); else { if (s.length >= 3) s.shift(); s.push(v); } vibrar(10); render(true); },
    fioCurtoOk: () => { const fica = V.fioCurto.sel.slice(); V.fioCurto = null; agir('fio curto. o resto descansa.', 'Desfazer', () => emitir('energia.definida', { nivel: 'baixa', fica })); },
    fioCurtoFecha: () => { V.fioCurto = null; render(true); },
    fioLongoFecha: () => { V.fioLongo = false; render(true); },
    fioLongoPor: () => { const c = M.capturas(S.eventos, t).find((x) => x.cid === el.dataset.c), ms = +el.dataset.ms || null; V.fioLongo = false; if (!c) return; const d = ms && new Date(ms), hora = ms ? String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') : null;
      agir(c.titulo + ': ' + (ms ? 'hoje às ' + hFala(ms) : 'entrou no teu dia') + '.', 'Desfazer', () => emitir('captura.editada', { cid: c.cid, titulo: c.titulo, area: c.area, prazo: M.inicioDoDia(t), hora, ate: false })); },
    mudarEnergia: () => { V.energia = true; S.aba = 'hoje'; render(true); },
    sairAntes: () => { const ate = +el.dataset.ate; agir('beleza, saída ' + hFala(ate), 'Desfazer', () => emitir('passo.adiado', { pid: el.dataset.p, ate })); },
    dicaNao: () => { falaMarca('fio.dicasNao', el.dataset.v); vibrar(6); render(true); },
    feito: () => {
      // O Feito vale pra tarefa do botão (Painel, folha das Abertas…), nunca pra "a do agora" por tabela.
      const pid = el.dataset.p; if (!pid || (V.concluindo || new Set()).has(pid)) return; // 2º toque durante a animação não grava de novo
      const todos = M.agoraEProximo(S.eventos, t).todos || [], p = todos.find((x) => x.id === pid) || null;
      if (p && p.estado === 'feito') return;
      (V.concluindo = V.concluindo || new Set()).add(pid);
      const cartaoEl = el.closest('.nv-card'), card = cartaoEl && cartaoEl.id === 'cartao' ? cartaoEl : null;
      if (card) { const r = card.getBoundingClientRect(); card.style.setProperty('--x', (ev.clientX - r.left) + 'px'); card.style.setProperty('--y', (ev.clientY - r.top) + 'px'); card.classList.add('concluindo'); }
      vibrar([12, 40, 18]); V.animando = true;
      const eco = p ? M.efeitosDoFeito(S.eventos.concat([M.evento('passo.feito', t, { pid })]), t, pid).texto : null;
      falaDoFeito(pid, t, el); // a fala do fio: eco, volta na meta ou virada (uma só)
      setTimeout(() => { V.animando = false; V.concluindo.delete(pid); if (p && M.temEtiqueta(p, 'casa')) { if (Novelo.viradaAberta()) V.noiteEspera = { capturas: [] }; else V.noite = { capturas: [] }; }
        const g = agir(p && p.timer ? 'Fechou. ' + p.timer.nome + ' ligada: ' + durTimer(p.timer.min) + '.' : 'Fechou.', 'Desfazer', () => {
          if (el.dataset.kits) el.dataset.kits.split(',').forEach((k) => emitir('kit.pronto', { kit: k })); // saiu com tudo: a tarefa de arrumar a mochila fecha junto
          emitir('passo.feito', { pid }); // o Feito desliga o timer ligado de dentro da tarefa (motor: feitoDesligaTimer); timer solto do + segue
          if (p && p.timer) emitir('timer.iniciado', { tid: 'm' + Date.now().toString(36), nome: p.timer.nome, tipo: p.timer.tipo, fim: agora() + p.timer.min * MIN });
        }, () => { V.noite = null; });
        if (V.noite) { V.noite.ids = g; V.toast = null; V.desfazerFn = null; render(true); } // a folha da noite tem o próprio 'Ainda não fechei'
        else perguntarSentido(pid);
      }, card ? (eco ? 1500 : 650) : 0);
    },
    adiar: () => { const ate = +el.dataset.ate; agir('beleza, volto ' + hFala(ate),  'Desfazer', () => emitir('passo.adiado', { pid: el.dataset.p, ate })); },
    hojeNao: () => { // elo do ciclo da roupa: pergunta se é só hoje ou se o ciclo para aqui
      const elo = M.eloDe(el.dataset.p); if (elo && elo.raiz && !el.dataset.ciclo) { V.ciclo = el.dataset.p; render(true); return; } abreFoto(el.dataset.p, 'nao', el.dataset.dia); },
    quandoAbrir: () => { const cx = capDe(el.dataset.p); abreFoto(el.dataset.p, cx && cx.prazo === null ? 'pendura' : 'muda', el.dataset.dia); },
    respAbre: () => { const pid = el.dataset.p, elo = el.dataset.k === 'nao' ? M.eloDe(pid) : null; if (elo && elo.raiz) { V.ciclo = pid; render(true); return; } V.resp = { pid, k: el.dataset.k, dia: el.dataset.dia || '' }; vibrar(6); render(true); if (el.dataset.k === 'nome') setTimeout(() => { const cn = $('rs-nome'); if (cn) cn.focus(); }, 0); },
    respFecha: () => { V.resp = null; render(true); },
    respDiz: () => { const p = fotoDe(el.dataset.p, el.dataset.dia), r = el.dataset.r; if (!p) return; let em = el.dataset.em ? +el.dataset.em : null, real; const por = el.dataset.por || (vCampo('rs-nome') || '').trim() || 'Alguém';
      if (el.dataset.campo) { const v = ($(el.dataset.campo) || {}).value; if (!v) return; const hd = horaNoDia(v, p.ms || t, p.ms); em = hd.em; real = hd.real; if (em > t) { aviso('Essa hora ainda não chegou.'); return; } }
      if (r === 'naoDeu' && p.ms && M.inicioDoDia(p.ms) > M.inicioDoDia(t) && capDe(p.id)) { V.resp = null; V.item = null; mudaDia(p, null); return; } // dia que vem, tarefa de um dia: não vai dar é voltar pro cesto
      if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); const semData = p.estado === 'semdata', eco = r === 'fiz' && !semData && !perDe(p.id) && M.chaveDia(p.ms) === M.chaveDia(t); vibrar(r === 'fiz' || r === 'outra' ? [12, 40, 18] : 10);
      V.reuPerg = p.reuniao && r === 'fiz' && !reuNotas(p.id).length ? p.id : null;
      if (semData && r === 'fiz') ctVoa(el.closest('.pt-hero, .nv-card'), '#nav [data-v=agenda]'); V.resp = null; responde(p, r, { em, por, real }); if (eco) falaDoFeito(p.id, t, el);
      if (semData || r === 'limpa') { V.item = null; V.deckId = r === 'limpa' && S.aba === 'hoje' ? p.id : null; render(true); } else carimba(p); },
    respHora: () => { const p = fotoDe(el.dataset.p, el.dataset.dia), v = ($('rs-hora') || {}).value; if (!p || !v) return; document.activeElement.blur(); V.resp = null; V.item = null; V.deckId = null; vibrar(10); mudaHora(p, v); },
    respDia: () => { const p = fotoDe(el.dataset.p, el.dataset.dia); let ms = el.dataset.v ? +el.dataset.v : null; if (el.dataset.campo) { const v = ($(el.dataset.campo) || {}).value; if (!v) return; ms = new Date(+v.slice(0, 4), +v.slice(5, 7) - 1, +v.slice(8, 10)).getTime(); if (ms < M.inicioDoDia(t)) { aviso('Esse dia já passou.'); return; } } const horaD = el.dataset.campo && $('rs-dhora') ? $('rs-dhora').value || null : undefined;
      if (!p || ms === null) return; if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); V.resp = null; V.item = null; V.deckId = null; vibrar([10, 40, 14]); mudaDia(p, ms, horaD); },
    respCesto: () => { const p = fotoDe(el.dataset.p, el.dataset.dia); if (!p) return; ctVoa(el.closest('#cartao, .nv-card, .pt-hero'), '#nav [data-v=radar]'); V.resp = null; V.item = null; V.deckId = null; vibrar([8, 30, 12]); mudaDia(p, null); },
    areaEd: () => { V.areaEd = el.dataset.v; V.areaRasc = {}; render(true); },
    fotoEscolher: () => { let i = $('fotoInput'); if (!i) { i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.id = 'fotoInput'; i.className = 'sr'; document.body.appendChild(i); } i.value = ''; i.click(); },
    fotoTirar: () => { mudarCfg('Foto tirada.', () => { delete S.cfg.foto; }); },
    atritoFechar: () => { V.atrito = false; render(true); },
    atritosCopiar: () => { const l = M.validos(S.eventos).filter((e) => e.t === 'atrito.anotado').map((e) => new Date(e.em).toLocaleString('pt-BR') + ' · ' + (e.onde ? e.onde + ' · ' : '') + e.texto).join('\n');
      try { navigator.clipboard.writeText(l).then(() => aviso('atritos copiados'), () => aviso('não consegui copiar aqui')); } catch (e) { aviso('não consegui copiar aqui'); } },
    voltouOk: () => { V.voltou = 'ok'; salvar(); render(true); },
    cfgEsc: () => { el.dispatchEvent(new Event('change', { bubbles: true })); },
    kitEd: () => { V.kitEd = el.dataset.v; V.kitRasc = null; render(true); },
    kitEdFechar: () => { V.kitEd = null; V.kitRasc = null; render(true); },
    kitEdArea: () => { const r = V.kitRasc; r.nome = vCampo('ke-nome'); r.area = el.dataset.v; render(true); },
    kitEdTira: () => { const r = V.kitRasc; r.nome = vCampo('ke-nome'); r.itens.splice(+el.dataset.i, 1); render(true); },
    kitEdSobe: () => { const r = V.kitRasc, i = +el.dataset.i; r.nome = vCampo('ke-nome'); [r.itens[i - 1], r.itens[i]] = [r.itens[i], r.itens[i - 1]]; render(true); },
    kitEdPoe: () => { const r = V.kitRasc, n = vCampo('ke-item'); r.nome = vCampo('ke-nome'); if (n) { r.itens.push(n); render(true); setTimeout(() => { const c = $('ke-item'); if (c) c.focus(); }, 0); } },
    kitApagar: () => { const id = el.dataset.v, k = S.cfg.kits[id]; if (!k) return; V.kitEd = null; V.kitRasc = null;
      mudarCfg(k.nome + ' apagado.', () => { delete S.cfg.kits[id]; S.cfg.passos.forEach((p) => { if (p.kits) p.kits = p.kits.filter((x) => x !== id); if (p.kit === id) delete p.kit; }); (S.cfg.ancoras || []).forEach((a) => { if (a.kit === id) delete a.kit; if (a.kits) a.kits = a.kits.filter((x) => x !== id); }); if (S.kit === id) S.kit = Object.keys(S.cfg.kits)[0]; }); },
    timerFixar: () => { const p = { nome: el.dataset.n, min: Math.max(1, +el.dataset.min || 10), tipo: el.dataset.tipo || 'cozinha' }; mudarCfg(p.nome + ' fixado nos timers.', () => { S.cfg.timersProntos.push(p); }); },
    timerEsquecer: () => { const n = el.dataset.n; mudarCfg('Esqueci ' + n + '.', () => { (S.cfg.timersEsquecidos = S.cfg.timersEsquecidos || []).push(n.toLowerCase()); }); },
    areaFechar: () => { V.areaEd = null; V.areaRasc = null; render(true); },
    areaCor: () => { areaGuardaCampos(); V.areaRasc.cor = el.dataset.v; render(true); },
    areaEmoji: () => { areaGuardaCampos(); emojisAbre(null, (e) => { if (!V.areaEd) return; V.areaRasc = V.areaRasc || {}; V.areaRasc.icone = e; render(true); }); },
    areaIcone: () => { areaGuardaCampos(); V.areaRasc.icone = el.dataset.v; render(true); },
    areaPausar: () => { const a = areaDe(V.areaEd), v = $('ar-ate') && $('ar-ate').value; if (!a || !v) { aviso('Escolhe a data.'); return; }
      const ult = new Date(+v.slice(0, 4), +v.slice(5, 7) - 1, +v.slice(8, 10)).getTime(), ate = M.inicioDoDia(ult + 12 * 60 * MIN) + DIA; if (ate <= M.inicioDoDia(t)) { aviso('Escolhe um dia de hoje em diante.'); return; }
      V.areaEd = null; V.areaRasc = null; mudarCfg(a.nome + ' de pausa até ' + dataBr(ate - DIA) + '. Volta sozinha no dia seguinte.', () => { areaDe(a.id).pausa = { ate, desde: M.inicioDoDia(t) }; }); },
    areaDespausa: () => { const a = areaDe(V.areaEd); if (!a) return; V.areaEd = null; V.areaRasc = null; mudarCfg(a.nome + ' de volta ao dia.', () => { delete areaDe(a.id).pausa; }); },
    areaJunta: () => { const a = areaDe(V.areaEd), b = areaDe(el.dataset.v); if (!a || !b || a.id === b.id) return; const n = usoDaArea(a.id); V.areaEd = null; V.areaRasc = null; vibrar([10, 40, 14]); const volta = juntaAreas(a.id, b.id); desfazivel((n === 1 ? '1 coisa foi' : n + ' coisas foram') + ' pra ' + b.nome + '. ' + a.nome + ' saiu.', volta); render(true); },
    areaApagar: () => { const a = areaDe(V.areaEd); if (!a || usoDaArea(a.id)) return; V.areaEd = null; V.areaRasc = null; mudarCfg('Área apagada: ' + a.nome + '.', () => { S.cfg.areas = S.cfg.areas.filter((x) => x.id !== a.id); }); },
    ouvir: () => { const p = (el.dataset.p && M.passosDoDia(S.eventos, t).find((x) => x.id === el.dataset.p)) || M.agoraEProximo(S.eventos, t).agora; if (p) falar([p.titulo + '.', p.porque || '', p.passo ? 'Primeiro passo: ' + p.passo + '.' : ''].filter(Boolean).join(' ')); },
    junto: () => { const p = M.agoraEProximo(S.eventos, t).agora; if (!p) return; V.junto = { pid: p.id, titulo: p.titulo, fim: Date.now() + 10 * 60000, total: 10 * 60000 };
      try { navigator.wakeLock && navigator.wakeLock.request('screen').then((w) => { V.trava = w; }).catch(() => {}); } catch (e) {} render(true); },
    juntoMais: () => { V.junto.fim = Math.max(V.junto.fim, Date.now()) + 5 * 60000; V.junto.total = V.junto.fim - Date.now(); render(true); },
    juntoParar: () => { const pid = V.junto && V.junto.pid; V.junto = null; V.jaVolto = pid; try { V.trava && V.trava.release(); } catch (e) {} render(true); },
    juntoFeito: () => { const pid = V.junto.pid; V.junto = null; if (S.cfg.passos.some((x) => x.id === pid && M.temEtiqueta(x, 'casa'))) V.noite = { capturas: [] }; try { V.trava && V.trava.release(); } catch (e) {} vibrar(12); const g = agir('Fechou. Feito junto.', 'Desfazer', () => emitir('passo.feito', { pid }), () => { V.noite = null; }); if (V.noite) { V.noite.ids = g; V.toast = null; V.desfazerFn = null; render(true); } },
    verDepois: () => { V.item = { k: 'passo', id: el.dataset.p, y: window.scrollY }; render(true); },
    pularEtapa: () => { agir('Etapa pulada.', 'Desfazer', () => emitir('etapa.pulada', { evento: el.dataset.h, e: el.dataset.e })); },
    cicloAmanha: () => { const pid = V.ciclo; V.ciclo = null; agir('beleza, volto amanhã 18h30', 'Desfazer', () => emitir('passo.deixado', { pid, motivo: 'mudou', pra: M.inicioDoDia(t) + DIA })); },
    cicloParar: () => { const pid = V.ciclo, elo = M.eloDe(pid); V.ciclo = null; agir(elo.atual === 1 ? 'Ciclo parado. Nada de recolher amanhã.' : 'Ciclo fechado por aqui.', 'Desfazer', () => emitir('ciclo.cancelado', { raiz: elo.raiz, pid })); },
    fecharCiclo: () => { V.ciclo = null; render(true); },
    missaoTirar: () => {
      const m = S.cfg.missoes.find((x) => x.id === el.dataset.m); if (!m) return;
      mudarCfg('Parou de contar pra ' + m.nome + '.', () => { if (el.dataset.k === 'etiqueta') delete m.conta.etiqueta; else m.conta.pids = (m.conta.pids || []).filter((x) => x !== el.dataset.v); });
    },
    missaoLigar: () => {
      const m = S.cfg.missoes.find((x) => x.id === el.dataset.m), pid = $('mi-ligar') && $('mi-ligar').value; if (!m || !pid) return;
      const p = S.cfg.passos.find((x) => x.id === pid);
      mudarCfg((p ? p.titulo : 'Atividade') + ' agora conta pra ' + m.nome + '.', () => { m.conta.pids = (m.conta.pids || []).concat([pid]); });
    },
    editMissao: () => { V.editMissao = el.dataset.v; V.missaoJanela = null; render(true); },
    fecharMissao: () => { V.editMissao = null; V.preMissao = null; render(true); },
    missaoJanela: () => { V.missaoJanela = el.dataset.v; el.parentElement.querySelectorAll('button').forEach((b) => { const on = b === el; b.classList.toggle('is-selecionado', on); b.classList.toggle('is-filtro', !on); b.setAttribute('aria-pressed', on); }); },
    apagarMissao: () => { V.editMissao = null; mudarCfg('Meta apagada.', () => { S.cfg.missoes = S.cfg.missoes.filter((m) => m.id !== el.dataset.v); }); },
    capVirar: () => {
      const v = el.dataset.v, cid = el.dataset.c, c = M.capturas(S.eventos).find((x) => x.cid === cid); if (!c) return;
      if (v !== 'passo') { V.capVirar = V.capVirar === v ? null : v; render(true); return; }
      const antes = JSON.parse(JSON.stringify(S.cfg)), id = 'p' + Date.now().toString(36), modelo = S.cfg.modeloDoDia[M.diaSemana(t)];
      S.cfg.passos.push({ id, titulo: c.titulo, area: c.area, hora: '20:00', dur: 15, modelos: [modelo], porque: '', passo: '' }); M.config(S.cfg);
      const ids = emitir('captura.convertida', { cid, para: 'passo' }).concat(emitir('cartao.convertido', { cid, de: 'avulsa', para: 'rotina' })); V.editCap = null; V.capVirar = null; V.editar = id; salvarCfg();
      desfazivel('Virou passo da rotina. Ajusta o horário e o porquê.', () => { V.editar = null; S.cfg = antes; salvarCfg(); anular(ids); });
    },
    quebrar: () => { const cid = el.dataset.c, c = M.capturas(S.eventos).find((x) => x.cid === cid); if (!c) return; V.editCap = null; V.soVirar = false; V.item = null;
      agir(c.titulo + ': quebrada em 3 pedaços no cesto.', 'Desfazer', () => { emitir('captura.convertida', { cid, para: 'pedacos' }); ['começar', 'meio', 'terminar'].forEach((x, k) => emitir('captura.criada', { cid: cid + 'p' + k, titulo: c.titulo + ' · ' + (k + 1) + '/3 (' + x + ')', area: c.area, prazo: null, extra: { dur: 15 } })); }); },
    capEtapa: () => {
      const cid = el.dataset.c, c = M.capturas(S.eventos).find((x) => x.cid === cid), h = hzBy(el.dataset.h), hz = M.horizonte(S.eventos, t).find((x) => x.id === el.dataset.h); if (!c || !h) return;
      const antes = JSON.parse(JSON.stringify(S.cfg)), lista = etapasCfg(h);
      lista.push({ e: 'c' + Date.now().toString(36), t: c.titulo, d: hz && hz.dias !== null ? -Math.max(0, hz.dias) : null }); M.config(S.cfg);
      const ids = emitir('captura.convertida', { cid, para: 'etapa', evento: h.id }).concat(emitir('cartao.convertido', { cid, de: 'avulsa', para: 'etapa' })); V.editCap = null; V.capVirar = null; salvarCfg();
      desfazivel('Virou etapa de ' + h.nome + '.', () => { S.cfg = antes; salvarCfg(); anular(ids); });
    },
    capProjeto: () => {
      const cid = el.dataset.c, c = M.capturas(S.eventos).find((x) => x.cid === cid), pj = S.cfg.projetos.find((x) => x.id === el.dataset.p); if (!c || !pj) return;
      const antes = JSON.parse(JSON.stringify(S.cfg)); pj.proximo = c.titulo;
      const ids = emitir('captura.convertida', { cid, para: 'projeto', projeto: pj.id }).concat(emitir('cartao.convertido', { cid, de: 'avulsa', para: 'bloco' })); V.editCap = null; V.capVirar = null; salvarCfg();
      desfazivel('Virou o próximo passo de ' + pj.nome + '.', () => { S.cfg = antes; salvarCfg(); anular(ids); });
    },
    passoPraFila: () => {
      const p = S.cfg.passos.find((x) => x.id === el.dataset.p); if (!p) return;
      const antes = JSON.parse(JSON.stringify(S.cfg)); p.ativo = false; M.config(S.cfg); V.editar = null; V.rotFolha = null;
      const ids = emitir('captura.criada', { cid: 'c' + Date.now().toString(36), titulo: p.titulo, area: p.area, prazo: null }); salvarCfg();
      desfazivel(p.titulo + ' saiu da rotina e foi pro cesto.', () => { S.cfg = antes; salvarCfg(); anular(ids); });
    },
    abrirItem: () => { V.resp = null; V.verso = null; V.item = { k: el.dataset.k, id: el.dataset.id, dia: el.dataset.dia || null, y: window.scrollY }; render(true); },
    fecharItem: () => { V.resp = null; V.reuPerg = null; V.notaAb = null; const y = V.item ? V.item.y : null; V.item = null; V.itemFeito = false; render(true); if (y !== null) window.scrollTo(0, y); },
    janelaIni: () => { const id = el.dataset.v, v = ($(el.dataset.campo || 'jq-ini-' + id) || {}).value; if (!v) return; const em = Math.min(t, horaNoDia(v, t, (fotoDe(id) || {}).ms).em); vibrar(12);
      const per = ancorasComPeriodo().some((x) => x.id === id && ehPeriodo(x));
      const antes = M.validos(S.eventos).filter((e) => (e.t === 'passo.feito' || e.t === 'periodo.comecou') && e.pid === id && M.chaveDia(e.em) === M.chaveDia(t)).map((e) => e.id); // ajuste: o começo novo substitui o antigo
      agir('começou às ' + hFala(em) + '. anotado', 'Desfazer', () => { if (antes.length) V.grupo.push(anular(antes)); emitir(per ? 'periodo.comecou' : 'passo.feito', { pid: id }, em); }); V.janCache = null; },
    janelaFim: () => { (V.janVista = V.janVista || {})[el.dataset.v] = false; const id = el.dataset.v, j = janelasDoDia(t).find((x) => x.id === id), v = ($('jq-fim-' + id) || {}).value; if (!j || !v) return;
      const em = Math.max(j.inicioReal, Math.min(t, horaNoDia(v, t).em)); vibrar(12);
      agir('fechou às ' + hFala(em) + '. anotado', 'Desfazer', () => j.periodo ? emitir('periodo.fechado', { pid: j.id }, em) : emitir('passo.feito', { pid: j.voltaPid }, em)); V.janCache = null; },
    periodoMais: () => { const id = el.dataset.v, j = janelasDoDia(t).find((x) => x.id === id); if (!j) return; vibrar(10); if (V.janVista) delete V.janVista[id];
      const novo = Math.max(j.fim, t) + 30 * MIN, min = Math.round((novo - j.fim) / MIN); try { const o = falaDia('fio.janFecha'); o.ids = o.ids.filter((x) => x !== id); mset('fio.janFecha', JSON.stringify(o)); } catch (e) {}
      agir('mais 30. fecha às ' + hFala(novo), 'Desfazer', () => emitir('periodo.estendido', { pid: id, min })); V.janCache = null; },
    janelaFechaAgora: () => { const j = janelasDoDia(t).find((x) => x.id === el.dataset.v); if (!j || !(j.voltaPid || j.periodo)) return; vibrar(12); V.item = null;
      agir('fechou às ' + hFala(t), 'Desfazer', () => j.periodo ? emitir('periodo.fechado', { pid: j.id }) : emitir('passo.feito', { pid: j.voltaPid })); V.janCache = null; },
    janelaNao: () => { const id = el.dataset.v; agir('Beleza, não teve.', 'Desfazer', () => emitir('passo.deixado', { pid: id, motivo: 'naoTeve' })); V.janCache = null; },
    janelaAinda: () => { V.janVista = V.janVista || {}; V.janVista[el.dataset.v] = false; aviso('beleza. quando sair, fecha no cartão do trabalho. não pergunto de novo'); render(true); },
    janelaDepois: () => { V.janAdia = V.janAdia || {}; V.janAdia[el.dataset.v] = t + 60 * MIN; render(true); },
    saiu: () => { const pid = el.dataset.p, ks = (el.dataset.kits || '').split(',').filter(Boolean); if (!pid) return; vibrar([12, 40, 18]);
      agir('Boa ida. Chegou, toca em Cheguei.', 'Desfazer', () => { ks.forEach((k) => emitir('kit.pronto', { kit: k })); emitir('periodo.saiu', { pid }); }); V.deckId = null; V.janCache = null; render(true); },
    naoSai: () => { const pid = el.dataset.p, ids = M.validos(S.eventos).filter((e) => e.t === 'periodo.saiu' && e.pid === pid && M.chaveDia(e.em) === M.chaveDia(t)).map((e) => e.id); if (!ids.length) return; vibrar(8); anular(ids); aviso('Beleza, ainda em casa.'); },
    cheguei: () => { const pid = el.dataset.p, r = (S.cfg.ancoras || []).find((x) => x.id === pid), j = janelasDoDia(t).find((x) => x.id === pid); vibrar(12);
      const per = ancorasComPeriodo().some((x) => x.id === pid && ehPeriodo(x)); // Período: Cheguei é começo, não Feito
      agir('começou às ' + hFala(t) + (j ? '. rolando até ' + hFala(j.fim) : ''), 'Desfazer', () => emitir(per ? 'periodo.comecou' : 'passo.feito', { pid })); V.janCache = null; },
    feitoAntes: () => {
      const pid = el.dataset.p, ja = (M.agoraEProximo(S.eventos, t).todos || []).find((x) => x.id === pid); if (ja && ja.estado === 'feito') return; // 2º toque não grava de novo
      vibrar(12); V.resp = null; V.carimbo = { pid, ate: Date.now() + 1300 }; agir('Fechou.', 'Desfazer', () => emitir('passo.feito', { pid })); perguntarSentido(pid);
      if (V.itemFeito) setTimeout(() => { if (V.itemFeito) { V.item = null; V.itemFeito = false; V.itemFeitoTitulo = null; render(true); } }, 1200);
    },
    verDia: () => { V.verDia = true; render(true); },
    fecharDia: () => { V.verDia = false; render(true); },
    resgatar: () => { const id = anular(el.dataset.ids.split(',')); desfazivel(el.dataset.n + ' voltou pro quadro.', () => anular([id])); },
    editHoje: () => { V.resp = null; V.item = null; V.editHoje = el.dataset.p; render(true); },
    fecharHoje: () => { V.editHoje = null; render(true); },
    hojeMover: () => { const pid = V.editHoje, p = S.cfg.passos.find((x) => x.id === pid); V.editHoje = null;
      agir('Fechou. ' + p.titulo + ' foi pra ' + el.dataset.n.toLowerCase() + '.', 'Desfazer', () => emitir('passo.mudado', { pid, de: M.chaveDia(t), para: el.dataset.v })); },
    hojeLimpar: () => { const pid = V.editHoje; V.editHoje = null; agir('Voltou ao normal.', 'Desfazer', () => emitir('passo.hoje', { dia: M.chaveDia(t), pid, limpar: true })); },
    hojeRotina: () => { V.editar = V.editHoje; V.dia = M.diaSemana(t); V.editHoje = null; render(true); },
    kitExtra: () => { V.kitExtra = el.dataset.v; render(true); setTimeout(() => { const c = $('kx-item'); if (c) c.focus(); }, 0); },
    fecharKitExtra: () => { V.kitExtra = null; render(true); },
    kitFolha: () => { V.kitFolha = el.dataset.v; render(true); },
    preverEnergia: () => { const n = el.dataset.v, q = V.noite ? V.noite.capturas.length : 0; V.noite = null; emitir('energia.prevista', { dia: el.dataset.dia, nivel: n });
      aviso((q ? q + (q === 1 ? ' coisa anotada' : ' coisas anotadas') + ' pra amanhã. ' : '') + (n === 'baixa' ? 'Amanhã começa no modo mínimo. Boa noite.' : 'Boa noite.')); },
    noiteDesfazer: () => { const ids = V.noite && V.noite.ids; V.noite = null; anular(ids); aviso('Fechar a casa voltou pro quadro.'); },
    fecharNoite: () => { const q = V.noite ? V.noite.capturas.length : 0; V.noite = null; aviso(q ? 'Anotado pra amanhã. Boa noite.' : 'Boa noite.'); },
    retomarTarefa: () => { vibrar(10); agir('De volta: rodando de novo.', 'Desfazer', () => { if (el.dataset.p.startsWith('ag-')) reuPausa(el.dataset.p); emitir('passo.retomado', { pid: el.dataset.p }); }); },
    irAtiva: () => { V.ativasFolha = false; S.aba = 'hoje'; V.fioBloco = null; V.deckId = el.dataset.p; render(true); },
    ativasFolha: () => { V.ativasFolha = true; render(true); },
    ativasFechar: () => { V.ativasFolha = false; render(true); },
    fimFechar: () => { V.avisoFim = null; render(true); },
    fimFeito: () => { const pid = el.dataset.p; V.avisoFim = null; vibrar(12); const pr = pid.startsWith('ag-') && M.passosDoDia(S.eventos, t).find((x) => x.id === pid); agir('Fechou.', 'Desfazer', () => emitir('passo.feito', pr ? { pid, area: pr.area, dur: pr.dur } : { pid })); },
    fimMais: () => { const pid = el.dataset.p; V.avisoFim = null; const min = maisDez(pid, agora()); agir('Mais 10 min. Rolando.', 'Desfazer', () => emitir('passo.estendido', { pid, min })); },
    avisoFechar: () => { V.avisoHora = null; render(true); },
    avisoIniciar: () => { const p = M.passosDoDia(S.eventos, t).find((x) => x.id === el.dataset.p); V.avisoHora = null; if (!p) return; vibrar(12); S.aba = 'hoje'; V.deckId = null;
      agir('bora: ' + Novelo.falaBaixa(p.titulo) + '.', 'Desfazer', () => { emitir('passo.exibido', { pid: p.id }); if (p.timerMin) emitir('timer.iniciado', { tid: 't' + Date.now().toString(36), nome: p.titulo, tipo: 'cozinha', pid: p.id, fim: t + p.timerMin * MIN }); }); },
    avisoFiz: () => { const pid = el.dataset.p; V.avisoHora = null; agir('feito. um a menos', 'Desfazer', () => emitir('passo.feito', { pid })); },
    avisoDepois: () => { const pid = el.dataset.p, ate = t + 10 * MIN; V.avisoHora = null; agir('beleza, volto ' + hFala(ate), 'Desfazer', () => emitir('passo.adiado', { pid, ate })); },
    avisoHojeNao: () => { abreFoto(el.dataset.p, 'nao'); },
    jaVolto: () => { V.ativasFolha = false; V.jaVolto = el.dataset.p; render(true); setTimeout(() => { const c = $('jvNota'); if (c) c.focus(); }, 0); },
    fecharJaVolto: () => { V.jaVolto = null; render(true); },
    sentido: () => { const s0 = V.toast && V.toast.sentido; if (!s0) return; passivo('passo.sentido', { pid: s0.pid, como: el.dataset.v, pergunta: s0.pergunta }); V.toast.sentido = null; V.toast.texto += el.dataset.v === 'leve' ? ' Anotado: leve.' : ' Anotado: pesou.'; render(true); },
    manter: () => { try { mset('fio.importa', M.chaveDia(t)); } catch (e) {} emitir('captura.mantida', { cid: el.dataset.c }); aviso('Fechou, fica no cesto.'); }, // o fiozinho encurta: a espera recomeça
    soltar: () => { { const f = document.querySelector('.pt-lista .pt[data-c="' + CSS.escape(el.dataset.c) + '"]'); if (f) Novelo.cair(f); } try { mset('fio.importa', M.chaveDia(t)); } catch (e) {} agir('Solto. Saiu do cesto.', 'Desfazer', () => emitir('captura.solta', { cid: el.dataset.c })); },
    ajustarReal: () => { const p = S.cfg.passos.find((x) => x.id === el.dataset.p); if (!p) return; mudarCfg(p.titulo + ' agora leva ' + el.dataset.v + ' min.', () => { p.dur = +el.dataset.v; }); },
    realOk: () => { V.realOk.add(el.dataset.p); render(true); },
    fecharKit: () => { V.kitFolha = null; V.voltarItem = null; render(true); },
    voltarItem: () => { V.kitFolha = null; V.item = V.voltarItem; V.voltarItem = null; render(true); },
    abrirKit: () => { S.kit = el.dataset.v; S.aba = 'kits'; V.item = null; salvar(); render(true); window.scrollTo(0, 0); },
    abrirKitEd: () => { V.editar = null; V.prePasso = null; S.kit = el.dataset.v; S.aba = 'kits'; salvar(); render(true); window.scrollTo(0, 0); },
    kitChip: () => { S.kit = el.dataset.v; salvar(); render(true); },
    kitTirar: () => { const k = S.cfg.kits[S.kit], nome = el.dataset.v, pos = k.itens.indexOf(nome); if (pos < 0) return; k.itens.splice(pos, 1); salvarCfg();
      desfazivel(nome + ' saiu do ' + k.nome + '.', () => { k.itens.splice(pos, 0, nome); salvarCfg(); }); },
    item: () => { const on = el.dataset.on === 'true', sai = el.classList.contains('sai-it'), pula = on && !sai ? pulaNaMochila(el) : null; if (sai && on) V.saiNovo = el.dataset.k + '|' + el.dataset.v; vibrar(sai && on && document.querySelectorAll('.sai-it:not(.is-ok)').length === 1 ? [12, 60, 24] : 8); emitir('kit.item', { kit: el.dataset.k || S.kit, item: el.dataset.v, on }); if (pula) pula(); },
    pronto: () => { const ids = (el.dataset.v || S.kit).split(','), id = ids[0], g = el.closest('.folha, main').querySelector('.nv-kit-grid'); if (g) g.classList.add('onda'); vibrar([10, 60, 10]); V.animando = true;
      setTimeout(() => { V.animando = false; const passo = M.agoraEProximo(S.eventos, agora()).todos.find((p) => (p.kits || [p.kit]).includes(id) && p.estado === 'pendente'); V.kitFolha = null; agir('tudo na mochila. pode ir', 'Desfazer', () => ids.forEach((k) => emitir('kit.pronto', { kit: k }))); }, 500); },
    tirar: () => {
      V.timerVivo = null;
      const doAlarme = !!el.closest('#camada'), tm = M.timers(S.eventos, agora()).find((x) => x.tid === el.dataset.t), rodando = tm && !tm.acabou;
      // Só dá pra dizer "ainda tá no fogo" se o timer ainda corria: depois do alarme, voltar o timer só tocaria de novo.
      const g = rodando ? agir('Tirado do fogo.', 'Ainda tá no fogo', () => emitir('timer.tirado', { tid: el.dataset.t })) : emitir('timer.tirado', { tid: el.dataset.t });
      if (el.dataset.ir) { S.aba = el.dataset.ir; render(true); return; }
      // Tirou do fogo com saída em até 15 min? O próximo passo é o kit.
      const anc = M.proximaAncora(agora(), S.eventos), kp = M.agoraEProximo(S.eventos, agora()).todos.find((p) => p.kit && p.estado === 'pendente' && !M.kit(S.eventos, agora(), p.kit).pronto);
      const naPorta = !!M.porta(S.eventos, agora());
      if (doAlarme && !naPorta && anc && (anc.desloc ? anc.saida : anc.ms) - agora() <= 15 * MIN && kp) { S.aba = 'hoje'; V.kitFolha = kp.kit; salvar(); render(true); if (rodando) desfazivel('Fogo desligado. Agora o ' + S.cfg.kits[kp.kit].nome + '.', () => { V.kitFolha = null; anular(g); }, 'Ainda tá no fogo'); else aviso('Fogo desligado. Agora o ' + S.cfg.kits[kp.kit].nome + '.'); }
    },
    timer: () => { const p = S.cfg.timersProntos[+el.dataset.i]; emitir('timer.iniciado', { tid: 't' + Date.now().toString(36), nome: p.nome, tipo: p.tipo, fim: t + p.min * MIN }); aviso(p.nome + ': ' + durTimer(p.min) + '. Eu te chamo.'); },
    estender: () => {
      const tid = el.dataset.t, min = +el.dataset.min, tm = M.timers(S.eventos, agora()).find((x) => x.tid === tid); if (!tm) return;
      // A máquina que ainda bate: o "Estender a roupa" sai do quadro e volta no fim novo.
      const passo = tm.acabou && tm.tipo === 'maquina' ? M.validos(S.eventos).filter((e) => e.t === 'passo.criado' && e.passo.id === 'estender-' + tid).map((e) => e.id) : [];
      // Depois do alarme, os minutos contam a partir de agora, não do fim que já passou.
      const ids = emitir('timer.estendido', { tid, min: tm.acabou ? min + (agora() - tm.fim) / MIN : min }).concat(passo.length ? [anular(passo)] : []);
      desfazivel('Mais ' + min + ' min: ' + tm.nome + '.', () => anular(ids));
    },
    pausar: () => { const tm = M.timers(S.eventos, agora()).find((x) => x.tid === el.dataset.t); if (tm) agir(tm.nome + ' pausado. Não toca enquanto isso.', 'Desfazer', () => emitir('timer.pausado', { tid: tm.tid })); },
    retomar: () => { const tm = M.timers(S.eventos, agora()).find((x) => x.tid === el.dataset.t); if (tm) agir(tm.nome + ' correndo de novo.', 'Desfazer', () => emitir('timer.retomado', { tid: tm.tid })); },
    verRegistros: () => { const d = +(el.dataset.v || 0), l = M.registrosRecentes(S.eventos, t).filter((r) => rgAtras(r.aberto) === d); V.verRegistros = true; V.regDia = d; V.regR = l.length ? null : rgNovo(d); V.corrigir = l.length ? l[0].bid : 'novo'; render(true); const c = document.querySelector('.rg-quais .is-selecionado'); if (c) c.parentElement.scrollLeft = c.offsetLeft - 60; }, // tocou no dia: já abre nele
    regFoto: () => { const r = M.registrosRecentes(S.eventos, t).find((x) => x.bid === el.dataset.b); if (!r) return; V.verRegistros = true; V.regDia = rgAtras(r.aberto); V.regR = null; V.corrigir = r.bid; render(true); },
    regMeta: () => { V.regMeta = true; render(true); },
    regMetaFecha: () => { V.regMeta = null; render(true); },
    fecharRegistros: () => { V.verRegistros = false; V.corrigir = null; render(true); },
    corrigirReg: () => { V.corrigir = el.dataset.b || null; V.regR = null; render(true); },
    regNovo: () => { V.regR = rgNovo(+el.dataset.v); V.corrigir = 'novo'; render(true); },
    regOn: () => { if (V.regR) V.regR.on = +el.dataset.v; vibrar(4); render(true); },
    regDia: () => { const R = V.regR; if (!R) return; rgMudaDia(R.on, +el.dataset.v); vibrar(4); render(true); },
    regHora: () => { const R = V.regR, x = R && R.l[R.on]; if (!x) return; const a = rgAntes(R.on), de = x.h || (a ? a.h : V.regDia ? '12:00' : hhmm(t)); rgPoeHora(R.on, x.h || a ? minHora((M.hm(de) + +el.dataset.d + 1440) % 1440) : minHora(Math.floor(M.hm(de) / 5) * 5), true); vibrar(4); render(true); },
    regMais: () => { const R = V.regR; if (!R) return; const f = R.l.findIndex((x) => x.k === 'fe'), i = f < 0 ? R.l.length : f, a = R.l[i - 1]; R.l.splice(i, 0, { k: 'ps', id: '', d: a.d, h: R.novo ? '' : a.h, nova: true }); R.on = i; render(true); },
    regMenos: () => { const R = V.regR; if (!R) return; const x = R.l.splice(+el.dataset.v, 1)[0]; if (x && x.id) R.menos.push(x.id); R.on = Math.max(0, R.on - 1); render(true); },
    regFim: () => { const R = V.regR; if (!R) return; const a = R.l[R.l.length - 1]; R.l.push({ k: 'fe', id: '', d: a.d, h: a.h, nova: true }); R.on = R.l.length - 1; render(true); },
    apagarReg: () => { const r = M.registrosRecentes(S.eventos, agora()).find((x) => x.bid === el.dataset.b); if (!r) return; V.corrigir = null; const id = anular(r.ids); desfazivel('Registro apagado.', () => anular([id])); },
    timerFoco: () => { V.timerFoco = el.dataset.t; render(true); },
    timerVivo: () => { V.timerVivo = el.dataset.t; render(true); },
    fecharTimerVivo: () => { V.timerVivo = null; render(true); },
    timerModo: () => { V.timerAberto = !V.timerAberto; render(true); },
    timerEditar: () => { V.editTimer = el.dataset.i; V.timerAberto = true; render(true); },
    fecharTimer: () => { V.editTimer = null; render(true); },
    timerTirar: () => { const i = +el.dataset.i, p = S.cfg.timersProntos[i]; if (!p) return; V.editTimer = null; V.timerAberto = true; S.cfg.timersProntos.splice(i, 1); salvarCfg();
      desfazivel(p.nome + ' saiu da lista.', () => { S.cfg.timersProntos.splice(i, 0, p); salvarCfg(); }); },
    tmTipo: () => { const v = el.dataset.v; $('tm-tipo').value = v; document.querySelectorAll('.tmq').forEach((b) => { const on = b.dataset.v === v; b.classList.toggle('is-selecionado', on); b.classList.toggle('is-filtro', !on); b.setAttribute('aria-pressed', on); }); $('tm-leitura').textContent = v === 'maquina' ? 'Avisa no fim e deixa estender. Não trava a saída.' : 'Toca até tirar do fogo e trava o kit de saída enquanto estiver ligado.'; },
    liberar: () => { V.liberado = true; render(true); },
    pinTecla: () => { const p = V.pin = V.pin || { d: '' }, k = el.dataset.v, modo = el.dataset.modo; p.erro = ''; if (k === '‹') { p.d = p.d.slice(0, -1); render(true); return; } if (p.d.length < 4) p.d += k; vibrar(8); if (p.d.length < 4) { render(true); return; }
      const h = pinHash('fio' + p.d);
      if (modo === 'criar') { if (!p.um) V.pin = { d: '', um: h }; else if (p.um === h) { S.cfg.pin = h; S.discreto = true; celAgenda(); V.pin = null; V.pinFolha = null; salvarCfg(); aviso('Modo discreto ligado. O Registro abre em Você, com o PIN.'); return; } else V.pin = { d: '', erro: 'não bateu. começa de novo' }; }
      else if (h === S.cfg.pin || !S.cfg.pin) { V.pin = null; if (modo === 'desligar') { S.discreto = false; celAgenda(); V.pinFolha = null; delete S.cfg.pin; salvarCfg(); aviso('Modo discreto desligado.'); return; } V.liberado = true; if (S.cfg.pinSolta) { delete S.cfg.pinSolta; salvarCfg(); return; } }
      else { vibrar([60, 40, 60]); V.pin = { d: '', erro: 'não é esse' }; } render(true); },
    pinEsqueci: () => { if (!S.cfg.pinSolta) { S.cfg.pinSolta = Date.now() + DIA; salvarCfg(); aviso('Amanhã a esta hora ele abre sem o PIN. Assim ninguém abre na tua frente.'); return; } if (S.cfg.pinSolta > Date.now()) return; delete S.cfg.pinSolta; delete S.cfg.pin; S.discreto = false; V.pin = null; salvarCfg(); aviso('PIN solto. O modo discreto desligou.'); },
    pinFecha: () => { V.pin = null; V.pinFolha = null; render(true); },
    uns2: () => { if ((S.cfg.metas.pausa15 || M.energia(S.eventos, t) === 'baixa') && !V.pausaPulada) { V.pausa = true; render(true); return; } V.pausaPulada = false; animarUns2(); },
    pausaFecha: () => { V.pausa = null; render(true); }, // tocar fora ou voltar: só fecha, não registra
    pausaNao: () => { V.pausa = null; V.pausaPulada = true; render(true); setTimeout(() => acoes.uns2(), 50); },
    esperar: () => { const b = M.baseados(S.eventos, t).atual; V.pausa = null; emitir('baseado.esperou', { bid: b ? b.bid : undefined }); emitir('timer.iniciado', { tid: 'p' + Date.now().toString(36), nome: 'Pausa', tipo: 'pausa', fim: agora() + 15 * MIN }); aviso('Fechou. Eu te chamo em 15 min.'); },
    bolei: () => { const b = M.baseados(S.eventos, t).atual; agir('Anotado.', 'Foi sem querer', () => { if (b) emitir('baseado.fechado', { bid: b.bid }); emitir('baseado.aberto', { bid: 'b' + Date.now().toString(36) }); }); },
    acabou: () => { const b = M.baseados(S.eventos, t).atual; if (b) V.rgNova = b.bid; if (b) agir('Fechou.', 'Ainda tá aceso', () => emitir('baseado.fechado', { bid: b.bid })); },
    respondeu: () => emitir('baseado.respondido', { bid: el.dataset.b }),
    guardado: () => emitir('baseado.guardado', { bid: el.dataset.b }),
    discreto: () => { V.pin = null; V.liberado = false; if (S.discreto && !S.cfg.pin) { S.discreto = false; celAgenda(); salvar(); } else V.pinFolha = S.discreto ? 'desligar' : 'criar'; render(true); },
    apagarTarefa: () => { V.editar = null; V.editCap = null; const pid = el.dataset.p, cap = String(pid).startsWith('cap-') ? pid.slice(4) : null, rot = S.cfg.passos.find((x) => x.id === pid); V.item = null; V.deckId = null;
      if (cap) { const c = M.capturas(S.eventos).find((x) => x.cid === cap); agir('Apagada: ' + (c ? c.titulo : 'tarefa') + '. Não conta como feita.', 'Desfazer', () => emitir('captura.desfeita', { cid: cap })); return; }
      if (rot) mudarCfg('Saiu da rotina: ' + rot.titulo + '. Não conta como feita.', () => { S.cfg.passos = S.cfg.passos.filter((p) => p.id !== pid); (S.cfg.missoes || []).forEach((m) => { if (m.conta && m.conta.pids) m.conta.pids = m.conta.pids.filter((x) => x !== pid); }); }); },
    // Soltar o vínculo: o fim vira uma tarefa de hora fixa sozinha (mesmo nome, hora, dias e bloco); a janela some.
    soltarVinculo: () => { const r = S.cfg.ancoras.find((x) => x.id === el.dataset.v); if (!r || !r.volta) return; V.item = null; V.editarAnc = null; const v = r.volta;
      mudarCfg('Vínculo solto: ' + r.nome + ' e ' + v.nome + ' agora vivem sozinhas.', () => { const x = S.cfg.ancoras.find((y) => y.id === r.id), vv = x.volta, nid = uidMais('a');
        S.cfg.ancoras.push({ id: nid, nome: vv.nome, curto: vv.nome[0].toLowerCase() + vv.nome.slice(1), depois: 'de ' + vv.nome.toLowerCase(), hora: vv.hora, dur: vv.dur || 20, dias: (vv.dias || x.dias).slice(), area: x.area, bloco: vv.bloco, desloc: 0, ...(x.data ? { data: x.data } : {}) });
        S.cfg.passos.forEach((p) => { if (p.rel && p.rel.a === x.id + '-volta') p.rel.a = nid; });
        delete x.volta; delete x.janela; }); },
    tirarFila: () => { V.editCap = null; agir('Tirado do cesto.', 'Desfazer', () => emitir('captura.desfeita', { cid: el.dataset.c })); },
    editarCap: () => { V.editCap = el.dataset.c; V.soVirar = !!el.dataset.virar; V.capVirar = null; render(true); },
    fecharCap: () => { V.editCap = null; V.capVirar = null; V.soVirar = false; render(true); },
    capRadar: () => { const c = M.capturas(S.eventos).find((x) => x.cid === el.dataset.c); if (!c) return; V.editCap = null; V.soVirar = false; agir('Foi pro cesto. Sem data, sem cobrança.', 'Desfazer', () => { emitir('captura.editada', { cid: c.cid, titulo: c.titulo, area: c.area, prazo: null, hora: null }); emitir('cartao.convertido', { cid: c.cid, de: 'avulsa', para: 'radar' }); }); },
    capFeita: () => { V.editCap = null; vibrar(12); agir('Fechou.', 'Desfazer', () => emitir('passo.feito', { pid: 'cap-' + el.dataset.c })); },
    ecQuando: () => {
      const v = el.dataset.v, d = $('ec-data'), hoje = M.inicioDoDia(t), l = $('ec-leitura');
      document.querySelectorAll('.ecq').forEach((b) => { const on = b === el; b.classList.toggle('is-selecionado', on); b.classList.toggle('is-filtro', !on); b.setAttribute('aria-pressed', on); });
      d.hidden = false; const qd = document.querySelector('.ec-quando'); if (qd) qd.hidden = v === 'fila';
      if (v === 'hoje') d.value = dataIso(hoje); else if (v === 'amanha') d.value = dataIso(hoje + DIA); else if (v === 'data') { if (!d.value) d.value = dataIso(hoje + 2 * DIA); d.focus(); }
      l.textContent = v === 'fila' ? 'Fica no cesto, sem cobrança, até puxar.' : v === 'data' ? 'Aparece no quadro 2 dias antes do prazo.' : 'Já entra no teu quadro.';
    },
    captura: () => {
      const ctx = el.dataset.ctx, hoje = M.inicioDoDia(t);
      if (ctx === 'livre') { const h = new Date(Math.ceil(t / (5 * MIN)) * 5 * MIN); abrirMais({ prazo: hoje, hora: String(h.getHours()).padStart(2, '0') + ':' + String(h.getMinutes()).padStart(2, '0'), rotulo: 'Encaixar no tempo livre' }); }
      else if (ctx === 'fio') { const a = M.ancorasDoDia(t, true, S.eventos).find((x) => x.id === el.dataset.v); abrirMais({ prazo: hoje, fio: el.dataset.v, rotulo: 'Mais uma conta antes de ' + (a ? (a.desloc ? 'sair pra ' + a.curto : a.curto || a.nome) : 'sair') }); }
      else if (ctx === 'dia') abrirMais({ prazo: M.inicioDoDia(+el.dataset.d), rotulo: 'Pra ' + (M.inicioDoDia(+el.dataset.d) === hoje ? 'hoje' : dataBr(M.inicioDoDia(+el.dataset.d))) });
      // O + é um só, o de baixo, e sabe de onde tu tá olhando: outro dia da Agenda, aquele dia da Rotina, o Horizonte (bilhete), o Cesto (sem dia, em pdP).
      else if (S.aba === 'agenda' && M.inicioDoDia(agDiaMs()) > hoje) { const ms = agDiaMs(), d = M.inicioDoDia(ms); abrirMais({ quando: d === hoje + DIA ? 'amanha' : 'data', prazo: d, rotulo: 'Pra ' + diaMin(new Date(ms).getDay()) + ', dia ' + new Date(ms).getDate() }); }
      else if (S.aba === 'semana') abrirMais({ quando: 'semana', dias: [rotDiaAtual()] });
      else if (S.aba === 'planejamento' && !V.capTexto) { abrirMais(null); V.capDest = 'lembrete'; render(true); }
      else abrirMais(null);
    },
    fecharCaptura: () => { V.captura = false; render(true); },
    capQuando: () => { V.capTipo = el.dataset.v; if (V.capTipo === 'data' && !V.capData) V.capData = capLer().prazo; render(true); if (V.capTipo === 'data') { const d = $('capData'); if (d) d.focus(); } },
    capDest: () => { V.capDest = el.dataset.v; if (V.lemNovo) { V.lemNovo.dedo = false; V.lemNovo.aba = null; } render(true); },
    capFio: () => { V.capFio = el.dataset.v || null; render(true); },
    capBloco: () => { V.capBloco = el.dataset.v; render(true); },
    capRep: () => { V.capRep = el.dataset.v ? [M.diaSemana(t)] : null; render(true); },
    capRepDia: () => { const d = +el.dataset.v, ds = (V.capRep || []).slice(), i = ds.indexOf(d); if (i >= 0) { if (ds.length > 1) ds.splice(i, 1); } else ds.push(d); V.capRep = ds.sort(); render(true); },
    lemAntesTarefa: () => { const l = (S.cfg.lembretes || []).find((x) => x.id === el.dataset.v); if (!l) return; V.lemFolha = null; const d = Math.max(M.inicioDoDia(t), M.inicioDoDia(l.data + 12 * M.HORA) - 2 * DIA);
      abrirMais({ prazo: d, rotulo: 'Antes de ' + l.texto }); V.capDest = 'tarefa'; render(true); },
    metaModo: () => { V.metaModo = el.dataset.v; render(true); },
    capArea: () => { const ks = Object.keys(AREAS), k = ks.indexOf(capLer().area); V.capArea = ks[(k + 1) % ks.length]; render(true); },
    capSem: () => { V.capSem = Object.assign({}, V.capSem, { [el.dataset.v]: true }); render(true); },
    capMin: () => { V.capMin = Math.min(240, capLer().minTimer + 5); render(true); },
    capVoz: () => {
      const R = window.SpeechRecognition || window.webkitSpeechRecognition; if (!R) return;
      const r = new R(); r.lang = 'pt-BR'; r.interimResults = false;
      r.onresult = (e) => { V.capTexto = ((V.capTexto ? V.capTexto + ' ' : '') + e.results[0][0].transcript).trim(); render(true); };
      r.start(); aviso('Pode falar.');
    },
    desfazer: () => { const fn = V.desfazerFn; V.desfazerFn = null; V.toast = null; if (fn) fn(); render(true); },
    recomecar: () => emitir('recomeco.aceito'),
    diaInteiro: () => emitir('recomeco.recusado'),
    // ajustes e edição
    dia: () => { if (S.aba === 'agenda' && +el.dataset.v === M.diaSemana(agDiaMs()) && M.inicioDoDia(agDiaMs()) >= M.inicioDoDia(t)) { tcAbre(tcHoje(agDiaMs()) ? t : M.inicioDoDia(agDiaMs()) + 12 * M.HORA, null); return; } // o dia que já tá aberto: toca de novo pra trocar o jeito dele
      const o = ordemSemana(), de = o.indexOf(rotDiaAtual()); V.dia = +el.dataset.v; render(true); if (S.aba === 'semana' || S.aba === 'agenda') { const p = o.indexOf(V.dia); if (p !== de) { vibrar(6); rtEntra(p > de ? 1 : -1); } } },
    bilhetes: () => { V.bilhetes = +el.dataset.v || true; render(true); },
    bilhetesFecha: () => { V.bilhetes = false; render(true); },
    rotAbre: () => { const x = rotAcha(el.dataset.v); if (!x) { aviso('Essa vem da agenda do celular. Muda por lá.'); return; } V.rotFolha = { id: el.dataset.v, dias: x.dias.slice(), hora: x.hora, fim: x.fim, tit: x.tit }; render(true); },
    rotDia: () => { const r = V.rotFolha, d = +el.dataset.v; r.dias = r.dias.includes(d) ? r.dias.filter((q) => q !== d) : r.dias.concat(d); vibrar(6); render(true); },
    rotHora: () => { const r = V.rotFolha, k = el.dataset.k, x = rotAcha(r.id), m = r[k] ? M.hm(r[k]) + +el.dataset.d : iniDoBloco((x.o && x.o.bloco) || '') ; r[k] = minHora(Math.max(0, Math.min(23 * 60 + 55, m))); vibrar(4); render(true); },
    rotEmoji: () => { emojisAbre(null, (e) => { const r = V.rotFolha; if (!r) return; r.tit = (e ? e + ' ' : '') + tiraEmoji(r.tit); render(true); }); },
    rotPronto: () => { const r = V.rotFolha; V.rotFolha = null; if (!rotMudou(r)) { render(true); return; } rotSalva(r); rtBalanca(r.id, true); },
    rotFecha: () => { const r = V.rotFolha; V.rotFolha = null; if (!rotMudou(r) || !r.dias.length) { render(true); return; } desfazivel('Fechei sem mudar ' + semEmo(rotAcha(r.id).tit) + '.', () => rotSalva(r), 'Mudar assim mesmo'); },
    rotTira: () => { const r = V.rotFolha, d = rotDiaAtual(), x = rotAcha(r.id); V.rotFolha = null; mudarCfg('Tirei ' + daDia(d) + ': ' + semEmo(x.tit) + '.', () => rotPoe(r.id, { dias: x.dias.filter((q) => q !== d) })); },
    rotFicha: () => { const r = V.rotFolha, x = rotAcha(r.id); V.rotFolha = null; if (rotMudou(r) && r.dias.length) rotSalva(r); if (x.k === 'p') { V.editar = r.id; V.prePasso = null; V.edRep = null; V.edDias = null; } else { V.editarAnc = x.raiz.id; V.preAnc = null; } render(true); },
    modeloDoDia: () => { const d = +el.dataset.d, v = el.dataset.v; if (S.cfg.modeloDoDia[d] === v) return; mudarCfg(M.NOME_DIA[d] + ' agora é dia de ' + M.NOME_MODELO[v].toLowerCase() + '.' + (v === 'livre' && rotItens(d).some((x) => { const r = x.k === 'c' || x.off ? null : rotAcha(x.id); return r && M.saiNaFolga(r.raiz || r.o); }) ? ' O que é de trabalho sai do fio nesse dia, toda semana.' : ''), () => { S.cfg.modeloDoDia[d] = v; }); },
    agLado: () => { const v = el.dataset.v; if (v === S.aba) return; const toda = v === 'semana', dia = toda && V.dia === null && V.semana ? iniSemana() : V.dia, sem = toda ? V.semana : V.ladoSem || 0; vibrar(6); trocaTela(v); V.dia = dia; V.semana = toda ? 0 : sem; V.ladoSem = toda ? sem : 0; salvar(); render(true); window.scrollTo(0, 0);
      const on = document.querySelector('.ag-lados .is-on'); if (on && !vrQuieto() && on.animate) on.animate([{ transform: `translateX(${toda ? -100 : 100}%)` }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.3,1.3,.5,1)', pseudoElement: '::before' }); rtEntra(toda ? 1 : -1); },
    agSemana: () => { if (S.aba !== 'agenda') { trocaTela('agenda'); salvar(); window.scrollTo(0, 0); } V.semana = +el.dataset.v; V.dia = V.semana ? iniSemana() : null; render(true); },
    pontaAbrir: () => { V.item = { k: 'passo', id: 'cap-' + el.dataset.c }; render(true); },
    fecharPonta: () => { V.ponta = null; render(true); },
    amarrar: () => { const c = M.capturas(S.eventos, t).find((x) => x.cid === el.dataset.c); if (!c) return; V.ponta = null; vibrar([10, 30, 14]);
      const q = el.dataset.quando, prazo = q === 'amanha' ? M.inicioDoDia(t) + DIA : M.inicioDoDia(t), hora = q === 'livre' ? hhmm(+el.dataset.ms) : null;
      agir(c.titulo + ': pendurada ' + (q === 'amanha' ? 'amanhã' : 'hoje às ' + M.fmtHora(+el.dataset.ms)) + '.', 'Desfazer', () => emitir('captura.editada', Object.assign({ cid: c.cid, titulo: c.titulo, area: c.area, prazo, hora, ate: false }, q === 'livre' ? { bloco: M.blocoDaHora(+el.dataset.ms).id } : {}))); },
    cabeBora: () => { const cid = el.dataset.c, c = M.capturas(S.eventos, t).find((x) => x.cid === cid); vibrar(12); V.miraIdx = 0; ctVoa(el.closest('.pt-hero'), '#varal .vr-peca, #varal'); V.deckId = null; trocaTela('hoje'); window.scrollTo(0, 0); agir('Pendurei agora: ' + tiraEmoji(c ? c.titulo : '') + '.', 'Desfazer', () => emitir('captura.puxada', { cid })); },
    ptOutra: () => { V.ptIdx = (V.ptIdx || 0) + 1; V.ptAnda = 'esq'; vibrar(6); render(true); setTimeout(() => { V.ptAnda = null; }, 400); },
    miraDepois: () => { V.miraIdx = (V.miraIdx || 0) + 1; V.miraVai = 'esq'; render(true); },
    etProx: () => { const f = el.closest('form'), p = +f.dataset.passo, q = f.querySelector('input[name=f-quando]:checked'); etPasso(f, p === 2 && q && q.value === 'mira' ? 4 : Math.min(ET_N, p + 1)); },
    etVoltar: () => { const f = el.closest('form'), p = +f.dataset.passo, q = f.querySelector('input[name=f-quando]:checked'); if (p <= 1) return; etPasso(f, p === 4 && q && q.value === 'mira' ? 2 : p - 1); },
    etIr: () => { etPasso(el.closest('form'), +el.dataset.v); },
    horaPasso: () => { const i = $(el.dataset.alvo); if (!i) return; const m = i.value ? M.hm(i.value) + +el.dataset.v : M.hm('09:00'); i.value = hm2(Math.max(0, Math.min(23 * 60 + 45, m))); hcSync(i); avisaMudou(i); vibrar(4); },
    horaDigitar: () => { const i = $(el.dataset.alvo); if (!i) return; i.classList.remove('sr'); i.focus(); try { if (i.showPicker) i.showPicker(); } catch (e) { /* sem seletor: o campo fica à vista */ } },
    horaLimpar: () => { const i = $(el.dataset.alvo); if (!i) return; i.value = ''; hcSync(i); avisaMudou(i); },
    diaEscolhe: () => { const i = $(el.dataset.alvo); if (!i) return; i.value = el.dataset.v; dcSync(i); avisaMudou(i); vibrar(4); },
    diaOutro: () => { const i = $(el.dataset.alvo); if (!i) return; i.classList.remove('sr'); i.focus(); try { if (i.showPicker) i.showPicker(); } catch (e) { /* idem */ } },
    numEscolhe: () => { const i = $(el.dataset.alvo); if (!i) return; i.value = el.dataset.v; i.classList.add('sr'); ncSync(i); avisaMudou(i); vibrar(4); },
    numOutro: () => { const i = $(el.dataset.alvo); if (!i) return; i.classList.remove('sr'); i.focus(); },
    miraArea: () => { V.miraArea = el.dataset.v || null; V.miraIdx = 0; render(true); },
    agArea: () => { V.agArea = el.dataset.v || null; render(true); },
    editar: () => { V.editar = el.dataset.p; V.prePasso = null; V.edRep = null; V.edDias = null; render(true); },
    fecharEditor: () => { V.editar = null; V.prePasso = null; V.edRep = null; V.edDias = null; render(true); },
    editarAnc: () => { V.editarAnc = el.dataset.v; V.preAnc = null; render(true); },
    virarIdaVolta: () => { // a tarefa nova vira ida e volta: leva o que já foi digitado pro editor de ida e volta, com a volta ligada
      const ar = document.querySelector('input[name=ed-area]:checked');
      V.preAnc = { nome: ($('ed-titulo') || {}).value || '', hora: ($('ed-hora') || {}).value || '', bloco: $('ed-bloco') ? $('ed-bloco').value : null, area: ar ? ar.value : null, volta: true };
      V.editar = null; V.prePasso = null; V.editarAnc = 'nova'; render(true); },
    excecao: () => { V.exc = 0; render(true); },
    excDia: () => { V.exc = +el.dataset.v; render(true); },
    fecharExc: () => { V.exc = null; render(true); },
    exTem: () => { emitir(el.dataset.on === 'true' ? 'ancora.voltou' : 'ancora.cancelada', { aid: el.dataset.v, dia: diaExc() }); },
    exLimpar: () => { emitir('dia.normal', { dia: diaExc() }); aviso('Fechou: o dia volta ao normal.'); },
    // Tipo do dia só pra hoje/amanhã. Escolher o da semana modelo limpa a exceção.
    soComeca: () => { const p = fotoDe(el.dataset.p); if (!p) return; vibrar(12); agir((p.passo ? 'só isso: ' + Novelo.falaBaixa(p.passo) : 'só 5 minutinhos') + '. depois tu vê.', 'Desfazer', () => emitir('passo.comecou', { pid: p.id, so: 5 })); },
    soSigo: () => { vibrar(12); agir('segue o fio.', 'Desfazer', () => emitir('passo.segue', { pid: el.dataset.p })); },
    soParo: () => { vibrar(8); V.deckId = null; agir('começou, já valeu.', 'Desfazer', () => emitir('passo.deixado', { pid: el.dataset.p, motivo: 'comecou' })); },
    comecarTarefa: () => { const p = M.passosDoDia(S.eventos, t).find((x) => x.id === el.dataset.p); if (!p) return; vibrar(12); if (p.estado === 'passou') { V.deckId = null; V.verso = null; V.item = null; V.fioBloco = null; if (S.aba !== 'hoje') trocaTela('hoje'); }
      agir('Começou: ' + p.titulo + (p.timerMin ? '. Timer de ' + p.timerMin + ' min ligado.' : '. Bora.'), 'Desfazer', () => { if (p.estado === 'passou' || (p.ms > t && podeContar(p))) emitir('passo.puxado', { pid: p.id }); emitir('passo.comecou', { pid: p.id }); // atrasada ou adiantada: a foto vem pra agora
        if (p.timerMin) emitir('timer.iniciado', { tid: 't' + Date.now().toString(36), nome: p.titulo, tipo: 'cozinha', pid: p.id, fim: t + p.timerMin * MIN }); }); },
    deckVer: () => { V.resp = null; V.deckId = el.dataset.v; render(true); }, // se for a que já tá na frente, o vHoje solta
    deckAgora: () => { V.deckId = null; V.fioBloco = null; render(true); },
    fioIr: () => { fioIrPara(el.dataset.v); vibrar(6); render(true); },
    agendaAmanha: () => { const am = M.inicioDoDia(t) + DIA + 12 * M.HORA; trocaTela('agenda'); V.dia = M.diaSemana(am); V.semana = am >= agBase(t, ordemSemana()[6]) + DIA ? 1 : 0; vibrar(8); salvar(); render(true); window.scrollTo(0, 0); },
    agendaBloco: () => { const nome = el.dataset.v; S.aba = 'agenda'; V.dia = null; V.semana = 0; salvar(); render(true); // o nome do bloco leva pra Agenda de hoje, já nele
      let d = [...document.querySelectorAll('#tela .ag-bloco[data-bloco]')].find((x) => x.dataset.bloco === nome); if (d && !d.open) { V.agEstado = Object.assign(V.agEstado || {}, { [d.dataset.chave]: true }); render(true); d = [...document.querySelectorAll('#tela .ag-bloco[data-bloco]')].find((x) => x.dataset.bloco === nome); }
      window.scrollTo(0, d ? Math.max(0, d.getBoundingClientRect().top + window.scrollY - 90) : 0); },
    comecar: () => { // começar outra tarefa do bloco agora: ela vira o cartão, e a de agora fica pra logo depois (o app anota a troca pra achar padrões)
      const pid = el.dataset.p, todos = M.passosDoDia(S.eventos, t), p = todos.find((x) => x.id === pid), ag = M.quadroDoAgora(S.eventos, t).agora; if (!p) return;
      V.deckId = null; vibrar(12); if (S.aba !== 'hoje') { S.aba = 'hoje'; window.scrollTo(0, 0); } // da Agenda: começar leva pro Painel
      const agAberta = ag && M.ativas(S.eventos, t).some((x) => x.pid === ag.id), fixa = !!p.idaVolta; // início e fim: hora marcada não anda // a de agora já iniciada continua aberta (pode ter mais de uma)
      agir('bora: ' + Novelo.falaBaixa(p.titulo) + ' agora.' + (ag && ag.id !== pid ? ' ' + ag.titulo + (agAberta ? ' continua aberta.' : ' fica pra depois.') : ''), 'Desfazer', () => {
        if (pid.startsWith('cap-')) emitir('captura.puxada', { cid: pid.slice(4) });
        else if (!fixa) emitir('passo.puxado', Object.assign({ pid }, ag && ag.id !== pid && !agAberta ? { pulou: ag.id } : {}));
        if (!fixa && ag && ag.id !== pid && !agAberta && !String(ag.id).startsWith('cap-') && ag.estado === 'pendente') emitir('passo.puxado', { pid: ag.id, ate: agora() + (p.dur || 15) * MIN, trocou: pid });
      }); },
    agPainel: () => { V.deckId = null; V.fioBloco = null; V.peloNav = true; trocaTela('hoje'); salvar(); render(true); window.scrollTo(0, 0); },
    reorgNormal: () => { const ids = idsReorgHoje(t), evs = S.eventos.filter((e) => ids.includes(e.id)); if (!ids.length) return;
      anular(ids); desfazivel('Hoje voltou ao normal.', () => { const g = []; V.grupo = g; try { evs.forEach((e) => emitir('passo.hoje', { dia: e.dia, pid: e.pid, muda: e.muda, reorg: true })); } finally { V.grupo = null; } }); },
    reorgEmpurra: () => { const n = +el.dataset.v, ps = M.passosDoDia(S.eventos, t), p0 = ps.find((x) => x.id === el.dataset.p); if (!p0) return;
      const vao = ps.filter((p) => p.ms >= p0.ms && p.estado === 'pendente' && S.cfg.passos.some((x) => x.id === p.id));
      const ancs = M.ancorasDoDia(t, false, S.eventos), bate = vao.map((p) => ancs.find((a) => a.ms >= p.ms + p.dur * MIN && a.ms < p.ms + (p.dur + n) * MIN)).filter(Boolean)[0];
      agir(vao.length + (vao.length === 1 ? ' tarefa andou ' : ' tarefas andaram ') + n + ' min, só hoje.' + (bate ? ' Atenção: chega perto de ' + bate.nome + ' (' + M.fmtHora(bate.ms) + ').' : ''), 'Desfazer', () => vao.forEach((p) => emitir('passo.hoje', { dia: M.chaveDia(t), pid: p.id, muda: { bloco: p.bloco || M.blocoDaHora(p.ms).id, hora: hhmm(p.ms + n * MIN) }, reorg: true }))); },
    reorgFixar: () => { const s = V.reorgSug, p = s && S.cfg.passos.find((x) => x.id === s.pid); V.reorgSug = null; if (!p) return render(true);
      mudarCfg(p.titulo + ' agora é às ' + s.hora.replace(':', 'h') + ', na Rotina.', () => { p.hora = s.hora; if (s.bloco) p.bloco = s.bloco; delete p.rel; }); },
    reorgSugNao: () => { const s = V.reorgSug; V.reorgSug = null; if (s) { S.cfg.reorgNao = (S.cfg.reorgNao || []).concat([s.pid]); salvarCfg(); } render(true); },
    agIr: () => { const d = [...document.querySelectorAll('.ag-bloco')].find((x) => x.dataset.bloco === el.dataset.v); if (!d) { aviso('Nada em ' + el.dataset.v + ' nesse dia.'); return; }
      d.open = true; window.scrollTo({ top: d.getBoundingClientRect().top + window.scrollY - 140, behavior: 'smooth' }); },
    perReabre: () => { const pid = el.dataset.p, e = M.validos(S.eventos).filter((x) => (x.t === 'periodo.fechado' || x.t === 'passo.feito') && x.pid === pid && M.chaveDia(x.em) === M.chaveDia(t)).pop(); if (!e) return; const id = anular([e.id]); V.janCache = null; desfazivel('Reabriu. Tá rolando.', () => { anular([id]); V.janCache = null; }); },
    qAgora: () => { const a = quandoAlvo(el.dataset.p); V.item = null; if (a.c) { agir(a.titulo + ' agora.', 'Desfazer', () => { if (a.c.prazo !== M.inicioDoDia(t)) emitir('captura.editada', { cid: a.c.cid, titulo: a.c.titulo, area: a.c.area, prazo: M.inicioDoDia(t), hora: null }); emitir('captura.puxada', { cid: a.c.cid }); }); S.aba = 'hoje'; return; }
      const ag = M.quadroDoAgora(S.eventos, t).agora; S.aba = 'hoje'; V.deckId = null;
      agir('Bora: ' + a.titulo + ' agora.', 'Desfazer', () => { emitir('passo.puxado', Object.assign({ pid: a.id }, ag && ag.id !== a.id ? { pulou: ag.id } : {})); if (ag && ag.id !== a.id && !String(ag.id).startsWith('cap-') && ag.estado === 'pendente') emitir('passo.puxado', { pid: ag.id, ate: t + a.dur * MIN, trocou: a.id }); }); },
    qLivre: () => { const a = quandoAlvo(el.dataset.p), ms = +el.dataset.ms; quandoPor(a, M.inicioDoDia(t), hhmm(ms), M.blocoDaHora(ms).id, 'hoje às ' + M.fmtHora(ms)); },
    hzHoje: () => { const a = quandoAlvo(el.dataset.p); if (a && a.c) quandoPor(a, M.inicioDoDia(t), null, null, 'hoje'); },
    virar: () => { V.resp = null; V.verso = V.verso === el.dataset.p ? null : el.dataset.p; V.girar = el.dataset.p; render(true); },
    kitNoCartao: () => { V.kitCartao = V.kitCartao === el.dataset.p ? null : el.dataset.p; render(true); },
    lemFolha: () => { V.lemFolha = el.dataset.v; render(true); },
    fecharLem: () => { V.lemFolha = null; render(true); },
    lemVirar: () => { // vira tarefa com data (próxima vez que o lembrete aparece), já com título e área; salvou a tarefa, o lembrete sai do horizonte
      const l = (S.cfg.lembretes || []).find((x) => x.id === el.dataset.v); if (!l) return;
      let d = l.data; if (!d) { const b = M.inicioDoDia(t); for (let i = 0; i < 8; i++) if (l.dias.includes(M.diaSemana(b + i * DIA + 12 * 60 * MIN))) { d = b + i * DIA; break; } }
      V.lemFolha = null;
      abrirMais(); V.capLembrete = l.id; V.capTexto = l.texto; V.capDest = 'tarefa'; V.capTipo = d && d > M.inicioDoDia(t) ? 'data' : 'hoje'; V.capData = d || null; if (l.area) V.capArea = l.area; render(true); },
    vaoOutra: () => { if (V.amarrando || !V.vao) return; vibrar(6); V.vao.i++; V.vao.cai = true; render(true); },
    vaoPega: () => { if (V.amarrando) return; const k = el.dataset.k, id = el.dataset.v, dia = M.chaveDia(t); V.amarrando = true; vibrar(12);
      vgVoa(el.querySelector('.ct-papel'), () => { V.amarrando = false; V.vao = null; V.deckId = null; const h = agora(), c = k === 'meta' ? null : M.capturas(S.eventos, h).find((x) => x.cid === id); if (k !== 'meta' && !c) { render(true); return; }
        agir(k === 'meta' ? 'Pendurada, só hoje.' : k === 'data' ? 'Adiantou: pendurada hoje.' : 'Pendurada.', 'Desfazer', () => {
          if (k === 'meta') { emitir('passo.mudado', { pid: id, de: 'extra-' + dia, para: dia }); emitir('passo.hoje', { dia, pid: id, muda: { hora: hhmm(h), bloco: M.blocoDaHora(h).id } }); return; } // mais uma vez, só hoje: a Rotina não muda e o feito conta pra meta
          if (c.prazo !== null) emitir('captura.editada', { cid: id, titulo: c.titulo, area: c.area, prazo: M.inicioDoDia(h), hora: null }); emitir('captura.puxada', { cid: id }); }); }); },
    vaoRespira: () => { V.rede = { k: el.dataset.v, t0: Date.now() }; VR.bx = 0; VR.bv = 0.55; mset('fio.respira', el.dataset.v); vibrar([8, 60, 8]); render(true); },
    noiteVer: () => { V.rede = null; mset('fio.noite', M.chaveDia(t)); vibrar(8); render(true); }, // de madrugada: quero ver o dia
    ferAbre: () => ferAbre(+el.dataset.v),
    repAbre: () => { V.bilhetes = false; V.reparo = repAgora(agora()); render(true); },
    repFora: () => { V.reparo = null; render(true); },
    repMuda: () => repMuda(),
    repDeixa: () => { const r = V.reparo; if (!r) return; repFecha(r, true); aviso('beleza, fica como tá.'); },
    ferNormal: () => ferNormal(V.troca.ms),
    vaoVolta: () => { V.rede = null; mset('fio.respira', ''); if (V.vao) V.vao.cai = true; render(true); },
    redeEmpurra: () => redeEmpurra(ev.clientX),
    pendAbrir: () => { V.pend = V.pend === el.dataset.v ? null : el.dataset.v; render(true); },
    passouFiz: () => { const pid = el.dataset.p; vibrar(12); V.pend = null; agir('Anotado: feito.', 'Desfazer', () => emitir('passo.feito', { pid })); },
    passouNao: () => { const pid = el.dataset.p; V.pend = null; agir('Tudo bem. Segue o dia.', 'Desfazer', () => emitir('passo.deixado', { pid })); },
    cintoTimer: () => { const pid = el.dataset.p, nome = el.dataset.n, min = +el.dataset.min || 10; vibrar(10);
      agir(nome + ': ' + durTimer(min) + '. Eu te chamo, mesmo se tu fechar o cartão.', 'Desfazer', () => emitir('timer.iniciado', { tid: 't' + Date.now().toString(36), nome, tipo: el.dataset.tipo || 'cozinha', pid, solto: true, fim: t + min * MIN })); },
    timerAqui: () => { V.timerAqui = V.timerAqui === el.dataset.p ? null : el.dataset.p; render(true); },
    timerRapido: () => { const pr = S.cfg.timersProntos[+el.dataset.i], min = pr ? pr.min : +(($('tmMin') && $('tmMin').value) || 0); if (!min) return;
      const nome = pr ? pr.nome : 'Timer', pid = V.timerAqui; V.timerAqui = null;
      agir(nome + ': ' + durTimer(min) + '. Eu te chamo, mesmo se tu fechar o cartão.', 'Desfazer', () => emitir('timer.iniciado', { tid: 't' + Date.now().toString(36), nome, tipo: pr ? pr.tipo : 'cozinha', pid, solto: !!pid, fim: t + min * MIN })); },
    timerTarefa: () => { const p = M.passosDoDia(S.eventos, t).find((x) => x.id === el.dataset.p); if (!p || !p.timerMin) return;
      agir(p.titulo + ': timer de ' + p.timerMin + ' min. Eu te chamo, mesmo depois do Feito.', 'Desfazer', () => emitir('timer.iniciado', { tid: 't' + Date.now().toString(36), nome: p.titulo, tipo: 'cozinha', pid: p.id, fim: t + p.timerMin * MIN })); },
    moverBloco: () => { const b = (S.cfg.blocos || []).find((x) => x.id === el.dataset.v), bs = S.cfg.blocos || [], i = bs.indexOf(b);
      const ini = i > 0 ? bs[i - 1].ate : iniDia('06:00'); V.item = V.item || V.itemAntes; V.mover = { pid: el.dataset.p, bloco: b.id, hora: ini === '24:00' ? '20:00' : ini }; render(true); },
    moverJa: () => { const mv = V.mover; if (!mv) return; const hora = ($('mvHora') && $('mvHora').value) || mv.hora, b = S.cfg.blocos.find((x) => x.id === mv.bloco), p = S.cfg.passos.find((x) => x.id === mv.pid); V.mover = null;
      if (el.dataset.v === 'hoje') agir('Só hoje: ' + (p ? p.titulo : 'tarefa') + ' foi pra ' + b.nome + ', às ' + hora.replace(':', 'h') + '.', 'Desfazer', () => emitir('passo.hoje', { dia: M.chaveDia(t), pid: mv.pid, muda: { bloco: mv.bloco, hora } }));
      else if (p) mudarCfg(p.titulo + ' agora mora em ' + b.nome + ', às ' + hora.replace(':', 'h') + '.', () => { p.bloco = mv.bloco; p.hora = hora; delete p.rel; }); },
    ligarMeta: () => { V.item = V.item || V.itemAntes; V.ligarMeta = V.ligarMeta === el.dataset.p ? null : el.dataset.p; render(true); },
    ligarMetaEm: () => { const m = S.cfg.missoes.find((x) => x.id === el.dataset.v), pid = el.dataset.p; if (!m) return; V.ligarMeta = null;
      mudarCfg('Agora conta pra ' + m.nome + '.', () => { m.conta = m.conta || {}; m.conta.pids = (m.conta.pids || []).concat([pid]); }); },
    novoCheck: () => { V.novoCheck = el.dataset.p; render(true); setTimeout(() => { const c = $('ckNovo'); if (c) c.focus(); }, 0); },
    tirarLembrete: () => { const l = (S.cfg.lembretes || []).find((x) => x.id === el.dataset.v); if (!l) return; lemRasga(); vibrar([6, 40, 6, 40, 14]); if (V.lemEd) V.lemEd.salvou = true; V.lemFolha = null; mudarCfg('Bilhete rasgado: ' + l.texto + '.', () => { S.cfg.lembretes = S.cfg.lembretes.filter((x) => x.id !== l.id); }); },
    edRep: () => { V.edRep = el.dataset.v; if (V.edRep === 'dias' && !V.edDias) { const p = S.cfg.passos.find((x) => x.id === V.editar); V.edDias = (p && p.dias) ? p.dias.slice() : [V.dia === null ? M.diaSemana(t) : V.dia]; } render(true); },
    edDia: () => { const d = +el.dataset.v, ds = (V.edDias || []).slice(), i = ds.indexOf(d); if (i >= 0) { if (ds.length > 1) ds.splice(i, 1); } else ds.push(d); V.edDias = ds.sort(); render(true); },
    pdEmoji: () => { emojisAbre(null, (e) => { V.pd = V.pd || {}; V.pd.emo = e; edMexe(); pdSync(); blEmoPoe('capEmo', e); }); },
    leEmoji: () => { emojisAbre(null, (e) => { const E = V.lemEd; if (!E) return; E.emo = e; E.mexeu = true; lemSync(); }); },
    edAbre: () => { const E = V.ed || lemGuarda(), k = el.dataset.v; if (!E) return; if (!V.ed && !V.lemEd) E.dedo = true; const a = document.activeElement; if (a && a.blur) a.blur(); E.aba = E.aba === k ? null : k; vibrar(6); if (V.ed) pdSync(); else render(true); const ab = document.querySelector(V.ed ? `.ed-ab[data-ab="${E.aba}"]` : '.ed-ab.is-aberta'); if (ab) { const f = ab.closest('.folha'), r = ab.getBoundingClientRect(), fr = f.getBoundingClientRect(), pe = f.querySelector('.pd-pe').offsetHeight; if (r.bottom > fr.bottom - pe) f.scrollBy({ top: r.bottom - fr.bottom + pe + 8, behavior: vrQuieto() ? 'auto' : 'smooth' }); } },
    lemPoe: () => { const G = lemGuarda(), E = lemVale(), k = el.dataset.k, v = el.dataset.v; if (!E) return; if (V.lemEd) G.mexeu = true; else G.dedo = true; vibrar(6);
      if (k === 'dia') { const d = +v; G.dias = E.dias.includes(d) ? E.dias.filter((x) => x !== d) : E.dias.concat(d).sort(); } else G[k] = k === 'antes' || k === 'desloc' ? +v : v; if (k === 'ef' && v && !E.quem) G.quem = quemCostuma(); render(true); },
    pdAreas: () => { const f = el.closest('form'), on = f.classList.toggle('areas-abertas'); el.setAttribute('aria-expanded', on); },
    pdVira: () => { const f = $('pdFoto'); f.classList.toggle('is-verso'); vibrar(8); if (!f.classList.contains('is-verso')) return; const c = document.activeElement; if (c && c.blur) c.blur(); },
    pdSemHora: () => { edMexe(); V.pd.hora = ''; vibrar(6); pdSync(); },
    editBloco: () => { V.editBloco = el.dataset.v || null; render(true); if (V.editBloco) setTimeout(() => { const c = $('bl-nome'); if (c) c.focus(); }, 0); },
    tirarBloco: () => { const b = S.cfg.blocos.find((x) => x.id === el.dataset.v); if (!b) return; V.editBloco = null;
      mudarCfg('Bloco ' + b.nome + ' tirado. As tarefas dele entram pelo horário.', () => { S.cfg.blocos = S.cfg.blocos.filter((x) => x.id !== b.id); S.cfg.passos.forEach((p) => { if (p.bloco === b.id) delete p.bloco; }); }); },
    saidaMuda: () => {
      const a = M.ancorasDoDia(t, true, S.eventos).find((x) => x.id === el.dataset.v); if (!a) return;
      const nova = new Date(a.ms + (+el.dataset.d) * MIN), hh = String(nova.getHours()).padStart(2, '0') + ':' + String(nova.getMinutes()).padStart(2, '0');
      agir('Só hoje: ' + a.nome + ' às ' + hh.replace(':', 'h') + '.', 'Desfazer', () => emitir('ancora.hora', { aid: a.id, dia: M.chaveDia(t), hora: hh }));
    },
    trocaModelo: () => { V.trocaModelo = !V.trocaModelo; render(true); },
    modeloHoje: () => { V.trocaModelo = false; tcAbre(t, el.dataset.v); },
    exModelo: () => tcAbre((V.exc || 0) ? M.inicioDoDia(agora()) + V.exc * DIA + 12 * M.HORA : agora(), el.dataset.v),
    tcPara: () => tcAbre(V.troca.ms, el.dataset.v),
    tcFecha: () => { V.troca = null; render(true); },
    tcResto: () => { V.troca.resto = !V.troca.resto; render(true); },
    tcVolta: () => tcVolta(agDiaMs()),
    tcVira: () => { const q = V.troca, id = el.dataset.v, l = el.dataset.l, tira = (k) => { q[k] = q[k].filter((x) => x !== id); }; vibrar(6);
      if (l === 'resto') q.mais = q.mais.concat(id); else if (q.mais.includes(id)) tira('mais'); else if (q.vira.includes(id)) tira('vira'); else q.vira = q.vira.concat(id); render(true); },
    tcVai: () => { const q = V.troca, f = tcFinal(q), k = q.fer ? 'feriado' : M.NOME_MODELO[tcPadrao(q.ms)] + '>' + M.NOME_MODELO[q.para], junta = (velho, viu, agoraSim) => (velho || []).filter((id) => !viu.includes(id)).concat(agoraSim), l = (S.cfg.trocaLembra || {})[k] || {}, noDia = tcNoDia(q.ms).map((x) => x.id);
      S.cfg.trocaLembra = Object.assign({}, S.cfg.trocaLembra, { [k]: { fica: junta(l.fica, q.sai.concat(q.esco || []), q.sai.filter((id) => q.vira.includes(id)).concat((q.esco || []).filter((id) => !q.mais.includes(id)))), nao: junta(l.nao, q.entra, q.entra.filter((id) => q.vira.includes(id))), sai: junta(l.sai, noDia, q.mais) } }); salvarCfg();
      vibrar(12); tcAnima(); tcFaz(q.ms, q.para, f.sai, f.entra, q.sai.filter((id) => q.vira.includes(id))); },
    recolhe: () => rcAbre(el.dataset.v || el.dataset.p),
    rcFecha: () => { V.recolhe = null; render(true); },
    rcModo: () => { V.recolhe.modo = el.dataset.v; vibrar(6); render(true); if (el.dataset.v === 'dia' && !V.recolhe.dia) { const i = $('rc-dia'); if (i) { i.focus(); try { i.showPicker(); } catch (e) {} } } },
    rcPreso: () => aviso('Essa anda junto com ela. Vai e volta com ela.'),
    rcJunta: () => { const q = V.recolhe, id = el.dataset.v; q.junto = q.junto.includes(id) ? q.junto.filter((x) => x !== id) : q.junto.concat(id); vibrar(6); render(true); },
    rcVai: () => { const q = V.recolhe, ate = rcAte(q), j = rcJunto(q.id), x = rotAcha(q.id), ids = [q.id].concat(x.k === 'a' && x.raiz.volta ? [x.raiz.id + '-volta'] : [], j.vai.filter((k) => S.cfg.passos.some((p) => p.id === k)), q.junto); vibrar(12); tcAnima(); V.recolhe = null; rcFaz(ids.concat(...q.junto.map((k) => rcJunto(k).vai)).filter((k, i, l) => l.indexOf(k) === i), ate); },
    rcVolta: () => { const id = el.dataset.v; V.recolhe = null; V.rotFolha = null; vibrar(12); rcVolta(id); },
    fecharAnc: () => { V.editarAnc = null; V.preAnc = null; render(true); },
    removerAnc: () => {
      const a = S.cfg.ancoras.find((x) => x.id === el.dataset.v); if (!a) return;
      const antes = JSON.parse(JSON.stringify(S.cfg));
      // passos presos a ela viram passos com horário fixo, pra nada sumir sem aviso
      const presos = { length: soltarPresos(a) };
      S.cfg.ancoras = S.cfg.ancoras.filter((x) => x.id !== a.id); V.editarAnc = null; salvarCfg();
      desfazivel('Tarefa com hora fixa removida.' + (presos.length ? ' ' + presos.length + (presos.length === 1 ? ' passo ficou' : ' passos ficaram') + ' com horário fixo.' : ''), () => { S.cfg = antes; salvarCfg(); });
    },
    removerPasso: () => { V.editar = null; mudarCfg('Passo removido.', () => { S.cfg.passos = S.cfg.passos.filter((p) => p.id !== el.dataset.p); }); },
    limiteBaseado: () => { const antes = JSON.parse(JSON.stringify(S.cfg)); S.cfg.metas.limiteBaseado = Math.max(0, Math.min(9, S.cfg.metas.limiteBaseado + (+el.dataset.d))); salvarCfg(); desfazivel('Meta do Registro: ' + S.cfg.metas.limiteBaseado + ' por dia.', () => { S.cfg = antes; salvarCfg(); }); },
    pausa15: () => { const antes = JSON.parse(JSON.stringify(S.cfg)); S.cfg.metas.pausa15 = !S.cfg.metas.pausa15; salvarCfg(); desfazivel(S.cfg.metas.pausa15 ? 'Pausa de 15 min ligada.' : 'Pausa de 15 min desligada.', () => { S.cfg = antes; salvarCfg(); }); },
    limiteAvisos: () => { const antes = JSON.parse(JSON.stringify(S.cfg)); S.cfg.avisos.limite = Math.max(3, Math.min(30, S.cfg.avisos.limite + (+el.dataset.d))); salvarCfg(); desfazivel('Até ' + S.cfg.avisos.limite + ' avisos por dia.', () => { S.cfg = antes; salvarCfg(); }); },
    trocaVersao: () => trocaVersao(),
    procuraVersao: () => { V.procura = 'indo'; render(true); const fim = (r) => { if (V.procura === 'indo') V.procura = VNOVA.tem ? null : r; render(true); }; setTimeout(() => window.FioNova.procura().then((tem) => fim(tem ? 'baixando' : 'ok')).catch(() => fim('sem')), 350); },
    celBaixa: () => apkBaixa(),
    reuPerg: () => { const pid = el.dataset.p, vir = document.querySelector('.nv-virada:not(.is-saindo) .nv-virada-ok'); if (vir) vir.click(); V.reuPerg = null; V.verso = pid; V.girar = pid; if (!V.item && S.aba === 'hoje') V.deckId = pid; vibrar(10); render(true); const i = $('reuNota'); if (i) i.focus(); },
    reuEmo: () => { const p = fotoDe(el.dataset.p, V.item && V.item.dia), r = p && p.reuniao; if (!r) return; emojisAbre(null, (e) => { const antes = Object.assign({}, S.cfg.reuEmo), poe = (m) => { S.cfg.reuEmo = m; salvarCfg(); celAgenda(); celPlano(true); render(true); }, m = Object.assign({}, antes); if (e) m[r.k] = e; else delete m[r.k]; poe(m); desfazivel(e ? e + ' em todas com esse nome.' : 'Voltou o emoji de antes.', () => poe(antes)); render(true); }); },
    notaToca: () => { V.notaAb = V.notaAb === el.dataset.v ? null : el.dataset.v; vibrar(6); render(true); },
    notaTira: () => { const nid = el.dataset.v; V.notaAb = null; agir('Tirei a anotação.', 'Desfazer', () => emitir('nota.tirada', { nid })); },
    notaVira: () => { const nid = el.dataset.v, e = S.eventos.find((x) => x.t === 'nota.criada' && x.nid === nid); if (!e) return; const cid = 'c' + Date.now().toString(36); vibrar([8, 30, 12]); agir('No cesto: ' + e.tx.slice(0, 40) + (e.tx.length > 40 ? '…' : '') + '.', 'Desfazer', () => { emitir('captura.criada', { cid, titulo: e.tx[0].toUpperCase() + e.tx.slice(1), area: e.area || 'pessoal', prazo: null, hora: null }); emitir('nota.virou', { nid, cid }); }); },
    pilhaAbre: () => { V.resp = null; V.verso = null; V.item = null; V.pilha = { ms: +el.dataset.v }; V.plNova = true; vibrar(10); render(true); V.plNova = false; },
    pilhaFecha: () => { V.pilha = null; render(true); },
    pilhaVou: () => { const p = fotoDe(el.dataset.p, V.pilha && V.pilha.ms); if (!p) return; V.pilha = null; V.deckId = null; vibrar([10, 40, 14]); agir('Na frente: ' + semEmo(tiraEmoji(p.titulo)) + '. ' + (p.pilha || p.atras ? 'As outras esperam.' : ''), 'Desfazer', () => { reuPausa(p.id); emitir('passo.frente', { pid: p.id }); }); },
    pilhaFui: () => { const p = fotoDe(el.dataset.p, el.dataset.dia); if (!p) return; vibrar([12, 40, 18]); responde(p, 'fiz', { em: p.ms }); render(true); },
    reuTo: () => { const p = fotoDe(el.dataset.p); if (!p) return; vibrar([10, 40, 14]); V.deckId = null; V.item = null; V.pilha = null; V.verso = null; agir('Tô nela: ' + semEmo(tiraEmoji(p.titulo)) + '.', 'Desfazer', () => { const velha = p.estado === 'deixado' ? respostasDe(p.id, M.inicioDoDia(t)) : []; if (velha.length) V.grupo.push(anular(velha.map((e) => e.id))); reuPausa(p.id); emitir(M.ativas(S.eventos, t).some((a) => a.pid === p.id) ? 'passo.retomado' : 'passo.comecou', { pid: p.id }); }); if (S.aba !== 'hoje') { trocaTela('hoje'); render(true); } },
    reuEntra: () => { vibrar(12); if (cel() && cel().reuniao) cel().reuniao(el.dataset.v); },
    agLiga: () => { const id = el.dataset.v, l = (V.agendas || {}).l || []; cel().agendaUsa(JSON.stringify(l.filter((x) => (x.id === id ? !x.on : x.on)).map((x) => x.id))); V.agendas = null; celAgenda(); celPlano(true); vibrar(8); render(true); },
    celPoe: () => { if (cel() && cel().poe) cel().poe(el.dataset.v); },
    celPede: () => { if (cel()) cel().pede(el.dataset.v); },
    celPronto: () => { mset('fio.celChamei', 1); V.cel = null; render(true); },
    celVolta: () => { if (cel()) trazerPacote(cel().ultimaCopia()); },
    celTopo: () => { const antes = JSON.parse(JSON.stringify(S.cfg)); S.cfg.avisos.topo = S.cfg.avisos.topo === false; salvarCfg(); desfazivel(S.cfg.avisos.topo ? 'O fio fica no topo.' : 'Tirei o fio do topo.', () => { S.cfg = antes; salvarCfg(); }); },
    transicao: () => { const antes = JSON.parse(JSON.stringify(S.cfg)); S.cfg.avisos.transicao = !S.cfg.avisos.transicao; salvarCfg(); desfazivel(S.cfg.avisos.transicao ? 'Aviso de transição ligado.' : 'Aviso de transição desligado.', () => { S.cfg = antes; salvarCfg(); }); },
    voz: () => { const antes = JSON.parse(JSON.stringify(S.cfg)); S.cfg.avisos.voz = !S.cfg.avisos.voz; salvarCfg(); desfazivel(S.cfg.avisos.voz ? 'Leitura em voz alta ligada.' : 'Leitura em voz alta desligada.', () => { S.cfg = antes; salvarCfg(); }); if (S.cfg.avisos.voz) falar('Fechou. Eu leio os lembretes em voz alta.'); },
    refazer: () => { S.pronto = false; V.ob = 0; salvar(); render(true); },
    obNext: () => { if (V.ob < 3) V.ob++; else { S.pronto = true; salvar(); } render(true); },
    obVolta: () => { V.ob = Math.max(0, V.ob - 1); render(true); },
    editEtapa: () => { V.editEtapa = { h: el.dataset.h, e: el.dataset.e }; render(true); },
    fecharEtapa: () => { V.editEtapa = null; render(true); },
    etQuando: () => { const v = el.dataset.v; $('et-modo').value = v; $('et-diasLinha').hidden = v === 'sem';
      document.querySelectorAll('.etq').forEach((b) => { const on = b === el; b.classList.toggle('is-selecionado', on); b.classList.toggle('is-filtro', !on); b.setAttribute('aria-pressed', on); }); },
    apagarEtapa: () => { const h = hzBy(V.editEtapa.h), lista = etapasCfg(h), i = lista.findIndex((x) => x.e === V.editEtapa.e); if (i < 0) return; const e = lista[i]; lista.splice(i, 1); V.editEtapa = null; salvarCfg();
      desfazivel('Etapa apagada.', () => { lista.splice(i, 0, e); salvarCfg(); }); },
    compTirar: () => { mudarCfg('Compromisso tirado.', () => { S.cfg.compromissos = S.cfg.compromissos.filter((c) => c.id !== el.dataset.v); }); },
    escolher: () => { const c = el.dataset.c, i = V.escolha.indexOf(c); if (i >= 0) V.escolha.splice(i, 1); else if (V.escolha.length < 3) V.escolha.push(c); else aviso('Três já tá ótimo. Tira uma pra pôr outra.'); render(true); },
    fecharSemana: () => { if (V.amarrando) return; const cids = V.escolha.slice(), dom = diaDaSemana(t) === 6; V.amarrando = true; vibrar([10, 40, 10, 40, 22]); window.scrollTo(0, 0);
      Novelo.enrolar(document.querySelector('.sem-bloco .nv-semana'), { areas: M.semanaDe(S.eventos, t, 0).areas, aoFim: () => { V.amarrando = false; V.semReabre = false; V.semPula = true; vibrar(20); agir('semana enrolada. ' + (dom ? 'bom descanso.' : 'bom fim de semana.'), 'Desfazer', () => emitir('fds.escolhidas', { cids }), () => { V.escolha = cids; }); } }); },
    semReabre: () => { V.semReabre = true; V.escolha = null; V.semOrdem = null; render(true); },
    semVer: () => { V.semVer = +el.dataset.v || 0; render(true); window.scrollTo(0, 0); },
    semFila: () => { V.filaToda = true; render(true); },
    adiarCaptura: () => { agir('Fechou, foi pra semana seguinte.', 'Desfazer', () => emitir('captura.adiada', { cid: el.dataset.c, ate: M.inicioDoDia(t) + 7 * DIA + 6 * M.HORA })); },
    cargaOk: () => { V.cargaOk.add(el.dataset.v); aviso('Fechou, fica como está.'); },
    statsMes: () => { V.statsMes = el.dataset.v === '1'; render(true); },
    copiar: () => { const txt = $('resumo').value; (navigator.clipboard ? navigator.clipboard.writeText(txt) : Promise.reject()).then(() => aviso('Copiado.')).catch(() => { $('resumo').select(); aviso('Selecionei o texto: é só copiar.'); }); }
  };
  if (acoes[a]) { ev.preventDefault(); acoes[a](); }
});
function animarUns2() {
  const b = M.baseados(S.eventos, agora()).atual; if (!b) return;
  const pct = Math.min(1, b.pct + 0.2), arte = $('arte');
  if (arte) { arte.querySelector('.papel').style.transform = 'scaleX(' + (1 - pct * 0.96) + ')'; const f = arte.querySelector('.frente'); if (f) { f.style.transform = 'translateX(' + (-226 * pct) + 'px)'; f.classList.add('sopro'); const q = document.querySelector('.rg-aceso'), p2 = document.querySelector('.rg-p2'); if (q) q.classList.remove('is-inteiro'); if (p2) { const W = $('tela').clientWidth, x = +p2.dataset.x + (44 + 236 * (1 - pct * 0.96) * 0.8) * +p2.dataset.s; p2.style.left = x + 'px'; p2.style.top = (rgFio(W).Y(x) - 10) + 'px'; p2.classList.toggle('some', pct > 0.7); } } }
  vibrar(8); V.animando = true; if (pct >= 1) V.rgNova = b.bid;
  setTimeout(() => { V.animando = false; agir(pct >= 1 ? 'Fechou: esse acabou.' : 'Anotado.', 'Foi sem querer', () => { emitir('baseado.pausa', { bid: b.bid }); if (pct >= 1) emitir('baseado.fechado', { bid: b.bid }); }); }, 900);
}

// Campos que mudam a rotina (salvos ao sair do campo)
// Segurar (450 ms parado) = ajuste "só hoje". Mexeu mais de 10 px ou soltou antes: é toque normal.
// O clique que vem depois do segurar é engolido, pra não marcar Feito sem querer.
const SEGURAR = {
  editarCapS: (el) => { V.editCap = el.dataset.c; V.soVirar = false; V.capVirar = null; render(true); },
  zerar: () => zerarTeste(),
  atrito: () => { V.atrito = true; render(true); setTimeout(() => { const c = $('atr-txt'); if (c) c.focus(); }, 0); }, // semana real: segurar o novelo anota o que travou
  timerEditar: (el) => { V.editTimer = el.dataset.i; render(true); },
  tirarExtra: (el) => { const kit = el.dataset.k, item = el.dataset.v; agir(item + ' saiu do kit de hoje.', 'Desfazer', () => emitir('kit.extra', { dia: M.chaveDia(agora()), kit, item, on: false })); }
};
let segurando = null;
const pararSegurar = () => { if (segurando) { clearTimeout(segurando.timer); segurando = null; } };
document.addEventListener('pointerdown', (ev) => {
  const el = ev.target.closest('[data-segurar]'); if (!el || ev.button > 0) return;
  pararSegurar();
  const espera = +el.dataset.segurarMs || 450;
  segurando = { x: ev.clientX, y: ev.clientY, timer: setTimeout(() => { segurando = null; V.segurou = true; vibrar(15); const f = SEGURAR[el.dataset.segurar]; if (f) f(el); }, espera) };
});
document.addEventListener('pointermove', (ev) => { if (segurando && Math.hypot(ev.clientX - segurando.x, ev.clientY - segurando.y) > 10) pararSegurar(); });
// Gaveta: puxar a ficha pra baixo pela alça (topo da ficha) fecha, igual o botão Fechar.
let gaveta = null;
document.addEventListener('pointerdown', (ev) => { const f = ev.target.closest('.veu > .nv-folha'); if (!f || ev.button > 0) return; const r = f.getBoundingClientRect(); if (ev.clientY - r.top > 36 || f.scrollTop > 0) return; gaveta = { f, y: ev.clientY, dy: 0 }; f.classList.add('puxando'); });
document.addEventListener('pointermove', (ev) => { if (!gaveta) return; gaveta.dy = Math.max(0, ev.clientY - gaveta.y); gaveta.f.style.transform = `translateY(${gaveta.dy}px)`; });
document.addEventListener('pointerup', () => { if (!gaveta) return; const g = gaveta; gaveta = null; g.f.classList.remove('puxando'); g.f.classList.add('soltou');
  if (g.dy > 90) { const b = g.f.querySelector('[data-a^=fechar]'); V.segurou = true; setTimeout(() => { V.segurou = false; if (b) b.click(); }, 0); } else g.f.style.transform = ''; });
// Agenda: deslizar o corpo pro lado troca de dia (como virar a página do caderno).
// Reorganizar hoje: arrastar pela alça. Solta entre duas tarefas = começa quando a de cima acaba. Bate em horário fixo = não deixa.
document.addEventListener('pointerdown', (ev) => { const sm = ev.target.closest('.ag-bloco > summary'); if (sm) V.agToque = sm.parentElement.dataset.chave; }, true);
// Rotina: segurar a foto solta ela do fio. Em cima de um dia, pendura lá também; entre outras fotos, muda de lugar (e de hora). Soltou no nada, volta pro fio.
let RT = null; const rtBarra = () => document.querySelector('#tela .rt-sem'), rtAnima = (el, q, o) => { if (el && el.animate && !vrQuieto()) return el.animate(q, o); return null; };
document.addEventListener('pointerdown', (ev) => { const m = ev.target.closest('#rot-fio .rt-foto, #ag-fio .rt-foto'); if (!m || ev.button > 0 || RT) return;
  RT = { m, ag: !!m.closest('#ag-fio'), id: m.dataset.rt, x: ev.clientX, y: ev.clientY, on: false }; RT.timer = setTimeout(rtSolta1, ev.pointerType === 'mouse' ? 180 : 280); }, true);
function rtSolta1() { const r = RT; if (!r) return; const x = r.ag ? agAcha(r.id) : rotAcha(r.id);
  if (r.ag && x.nao) { r.mudo = true; vibrar([8, 40, 8]); aviso(x.nao); return; }
  if (!x) { r.mudo = true; vibrar([8, 40, 8]); aviso('Essa vem da agenda do celular. Muda por lá.'); return; }
  r.on = true; r.x0 = x; V.arrastando = true; vibrar(16); const c = r.m.cloneNode(true); ['data-rt', 'data-a', 'data-v', 'id'].forEach((k) => c.removeAttribute(k)); c.querySelector('em').remove(); c.className += ' rt-pega'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = ''; r.b = document.createElement('strong'); c.append(r.b); document.body.append(c); r.c = c;
  r.m.classList.add('some'); document.body.classList.add('rt-levando'); rtLeva(); r.laco = requestAnimationFrame(rtRola); }
// O lugar no fio: antes ou depois da foto de baixo do dedo. A hora sai dos vizinhos.
function rtHoraEm(alvo, antes, eu) { const ls = (RT.ag ? agFotos(agora(), eu.base) : rotItens(rotDiaAtual())).filter((q) => q.id !== RT.id && !q.semHora), i = ls.findIndex((q) => q.id === alvo); if (i < 0) return null; const o = ls[i]; let m;
  if (antes) { const p = ls[i - 1]; m = Math.max(p ? Math.ceil((p.m + o.m) / 2 / 5) * 5 : 0, o.m - Math.max(5, eu.dur)); if (m >= o.m) m = o.m - 5; }
  else { const n = ls[i + 1]; m = o.m + (o.per ? 5 : Math.max(5, o.dur)); if (n && m >= n.m) m = Math.floor((o.m + n.m) / 2 / 5) * 5; if (m <= o.m) m = o.m + 5; }
  return Math.max(0, Math.min(23 * 60 + 55, Math.round(m / 5) * 5)); }
function rtLeva() { const r = RT, x = r.x, y = r.y; r.c.style.transform = `translate(${x - 26}px,${y - 66}px) rotate(-4deg) scale(1.22)`;
  const el = document.elementFromPoint(x, y), d = el && el.closest('.rt-sem [data-v]'), cab = el && el.closest('.ag-bloco > summary, .rt-topo'), mais = cab && cab.querySelector('.rt-vaga'), f = el && el.closest('.rt-foto'), eu = r.x0, hoje = rotDiaAtual(), t = agora(), agHoje = r.ag && M.chaveDia(eu.base) === M.chaveDia(t); let k = '', h = null, txt = 'solta num dia ou no fio', lado = '';
  if (d && r.ag) { const n = +d.dataset.v, ms = M.inicioDoDia(agBase(t, n)); k = 'd' + n; txt = ms === M.inicioDoDia(eu.base) ? 'já tá aqui' : ms < M.inicioDoDia(t) ? 'esse dia já foi' : ms === M.inicioDoDia(t) ? 'pra hoje' : ms === M.inicioDoDia(t) + DIA ? 'pra amanhã' : 'pra ' + DIA_CURTO[n] + ', dia ' + new Date(ms).getDate(); }
  else if (d) { const n = +d.dataset.v; k = 'd' + n; txt = eu.dias.includes(n) ? 'já tá ' + naDia(n) : naDia(n) + ' também'; }
  else if ((mais || f) && f !== r.m && !(!r.ag && f && 'celular' in f.dataset && !rotItens(hoje).some((q) => q.id === f.dataset.rt))) {
    if (eu.junto) { k = 'x'; txt = 'essa vai junto com ' + Novelo.falaBaixa(tiraEmoji(eu.junto.nome || 'um horário')); }
    else if (eu.k !== 'p' && eu.k !== 'c') { k = 'x'; txt = 'hora fixa. toca pra mudar'; }
    else if (mais) { h = M.hm(mais.dataset.h); k = 'b' + mais.dataset.v; txt = hMin(h); }
    else { const b = f.getBoundingClientRect(), antes = x < b.left + b.width / 2; lado = antes ? 'abre-antes' : 'abre-depois'; h = rtHoraEm(f.dataset.rt, antes, eu); k = 'f' + f.dataset.rt + lado; txt = h === null ? '' : hMin(h); }
    if (agHoje && h !== null && h < Math.round((t - M.inicioDoDia(t)) / MIN)) { h = null; k = 'v'; txt = 'essa hora já passou'; } }
  if (k !== r.k) { if (r.k !== undefined && k) vibrar(6); r.k = k; document.querySelectorAll('.rt-foto.abre-antes,.rt-foto.abre-depois,.rt-sem .sobre,.rt-vaga.sobre').forEach((q) => q.classList.remove('abre-antes', 'abre-depois', 'sobre')); if (lado && h !== null) f.classList.add(lado); if (mais && h !== null) mais.classList.add('sobre'); if (d && (r.ag ? /^pra /.test(txt) : !eu.dias.includes(+d.dataset.v))) d.classList.add('sobre'); }
  r.h = h; r.d = d ? +d.dataset.v : null; if (r.b.textContent !== txt) r.b.textContent = txt; const lb = r.b.offsetWidth * 0.61; r.b.style.translate = Math.max(lb + 8 - x, Math.min(0, window.innerWidth - 8 - lb - x)) / 1.22 + 'px 0'; }
function rtRola() { const r = RT; if (!r || !r.on) return; const b = rtBarra(), topo = b ? Math.max(0, b.getBoundingClientRect().bottom) : 60, base = window.innerHeight - 110, v = r.y > topo && r.y < topo + 46 ? -(topo + 46 - r.y) / 4 : r.y > base ? (r.y - base) / 6 : 0;
  if (v) { const a = window.scrollY; window.scrollBy(0, Math.max(-13, Math.min(13, v))); if (window.scrollY !== a) rtLeva(); } r.laco = requestAnimationFrame(rtRola); }
document.addEventListener('pointermove', (ev) => { const r = RT; if (!r) return; if (!r.on) { if (!r.mudo && Math.hypot(ev.clientX - r.x, ev.clientY - r.y) > 9) { clearTimeout(r.timer); RT = null; } return; } r.x = ev.clientX; r.y = ev.clientY; rtLeva(); }, true); // mexeu antes de soltar do fio: era pra rolar a tela
document.addEventListener('touchmove', (ev) => { if (RT && (RT.on || RT.mudo) && ev.cancelable) ev.preventDefault(); }, { passive: false });
document.addEventListener('contextmenu', (ev) => { if (ev.target.closest('.rt-foto')) ev.preventDefault(); });
function rtSolta(cancela) { const r = RT; if (!r) return; RT = null; clearTimeout(r.timer); if (r.on || r.mudo) V.calaAte = Date.now() + 350; if (!r.on) return; // o clique que vem depois de segurar não abre a foto
  cancelAnimationFrame(r.laco); V.arrastando = false; document.body.classList.remove('rt-levando'); r.m.classList.remove('some'); document.querySelectorAll('.rt-foto.abre-antes,.rt-foto.abre-depois,.rt-sem .sobre,.rt-vaga.sobre').forEach((q) => q.classList.remove('abre-antes', 'abre-depois', 'sobre'));
  if (r.ag) { const x = r.x0, some = () => r.c.remove(); vibrar([10, 40, 14]); if (!cancela && r.d !== null && M.inicioDoDia(agBase(agora(), r.d)) !== M.inicioDoDia(x.base) && agSoltaDia(r.id, x, r.d)) { const b = document.querySelector('.rt-sem [data-v="' + r.d + '"]'), q = b.getBoundingClientRect(), a = rtAnima(r.c, [{ transform: r.c.style.transform }, { transform: `translate(${q.left + q.width / 2 - 26}px,${q.top + 4}px) scale(.35)`, opacity: 0.3 }], { duration: 230, easing: 'ease-in', fill: 'forwards' }); if (a) { a.onfinish = some; setTimeout(some, 320); } else some(); rtAnima(b, [{ transform: 'none' }, { transform: 'translateY(4px) scale(1.12)' }, { transform: 'none' }], { duration: 420, delay: 140 }); return; }
    some(); if (!cancela && r.d === null && r.h !== null && r.h !== x.m) { agSoltaHora(r.id, x, r.h); rtBalanca(r.id, true); return; } if (!cancela && r.k === 'x') aviso(semEmo(x.tit) + ' tem hora fixa. Pra mudar só um dia, toca nela.'); else if (!cancela && r.k === 'v') aviso('Essa hora já passou.'); else if (!V.toast) render(true); rtBalanca(r.id, false); return; }
  const x = r.x0, nm = semEmo(x.tit), deu = !cancela && (r.d !== null && !x.dias.includes(r.d) ? 'dia' : r.h !== null && r.d === null && minHora(r.h) !== x.hora ? 'hora' : '');
  const de = r.c.getBoundingClientRect(), voa = (alvo, some) => { const c = r.c, b = alvo && alvo.getBoundingClientRect(); if (!b) { c.remove(); return; } const t0 = c.style.transform, e = some ? 0.35 : 1, a = rtAnima(c, [{ transform: t0 }, { transform: `translate(${b.left + b.width / 2 - 26}px,${b.top + (some ? b.height / 2 - 32 : 0)}px) scale(${e})`, opacity: some ? 0.3 : 1 }], { duration: 230, easing: 'cubic-bezier(.3,.8,.3,1)', fill: 'forwards' }); if (a) { a.onfinish = () => c.remove(); setTimeout(() => c.remove(), 320); } else c.remove(); };
  if (deu === 'dia') { const d = r.d, porTipo = x.k === 'p' && !x.o.dias; mudarCfg('Pendurei ' + naDia(d) + ' também: ' + nm + '.' + (porTipo ? ' Agora ela vai pelos dias, não pelo tipo do dia.' : ''), () => rotPoe(r.id, { dias: x.dias.concat(d) })); const b = document.querySelector('.rt-sem [data-v="' + d + '"]'); voa(b, true); vibrar([10, 40, 14]); rtAnima(b, [{ transform: 'none' }, { transform: 'translateY(4px) scale(1.12)' }, { transform: 'none' }], { duration: 420, delay: 140, easing: 'cubic-bezier(.3,1.5,.5,1)' }); return; }
  if (deu === 'hora') { const h = minHora(r.h), cola = rotItens(rotDiaAtual()).find((q) => q.fixa && !q.per && q.k !== 'c' && q.m >= r.h && q.m < r.h + x.dur); r.c.remove(); vibrar([10, 40, 14]);
    mudarCfg(nm + ' agora é às ' + hMin(r.h) + ', ' + falaDias(x.dias) + '.' + (cola ? ' Fica em cima de ' + semEmo(cola.tit) + ', ' + hMin(cola.m) + '.' : ''), () => rotPoe(r.id, { hora: h })); rtBalanca(r.id, true); return; }
  if (!cancela && r.d !== null && r.d !== rotDiaAtual()) aviso(nm + ' já tá pendurada ' + naDia(r.d) + '.'); else if (!cancela && r.k === 'x') aviso(x.junto ? 'Essa vai junto com ' + Novelo.falaBaixa(tiraEmoji(x.junto.nome || 'um horário fixo')) + '. Muda a hora de lá que ela vai atrás.' : nm + ' tem hora fixa. Toca na foto pra mudar.'); else render(true);
  voa(document.querySelector('.rt-foto[data-rt="' + CSS.escape(r.id) + '"]'), false); rtBalanca(r.id, false); }
document.addEventListener('pointerup', () => rtSolta(false), true);
document.addEventListener('pointercancel', () => rtSolta(true), true);
function rtBalanca(id, cai) { // a foto que chegou cai no fio, e as vizinhas balançam com o tranco
  const f = document.querySelector('.rt-foto[data-rt="' + CSS.escape(id) + '"]'); if (!f) return; const fs = [...f.parentElement.querySelectorAll('.rt-foto')], i = fs.indexOf(f);
  if (cai) { const b = f.getBoundingClientRect(); if (b.top < 120 || b.bottom > window.innerHeight - 100) window.scrollBy({ top: b.top - window.innerHeight * 0.4, behavior: vrQuieto() ? 'auto' : 'smooth' }); rtAnima(f, [{ transform: 'translateY(-34px) scale(1.5)', opacity: 0.2 }, { transform: 'translateY(5px) scale(1)', opacity: 1, offset: 0.6 }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.3,1.2,.5,1)' }); }
  fs.forEach((q, k) => { const n = Math.abs(k - i); if (n || !cai) { const g = (k < i ? -1 : 1) * 7 / (n || 1); rtAnima(q, [0, g, -g * 0.6, g * 0.3, 0].map((v) => ({ transform: `rotate(${v}deg)` })), { duration: 900, delay: cai ? 180 : 60, easing: 'ease-out' }); } }); }
function rtEntra(dir) { // trocou de dia: o varal novo corre pra dentro e assenta
  document.querySelectorAll('#rot-fio .rt-foto, #ag-fio .ag-bloco[open] .rt-foto, #hz-fio .rt-foto').forEach((f, k) => { if (k > 23) return; rtAnima(f, [{ transform: `translateX(${dir * 46}px) rotate(${dir * -11}deg)`, opacity: 0 }, { transform: `rotate(${dir * 6}deg)`, opacity: 1, offset: 0.5 }, { transform: `rotate(${dir * -3}deg)`, offset: 0.76 }, { transform: 'none' }], { duration: 760, delay: (dir > 0 ? k % 4 : 3 - (k % 4)) * 34 + Math.floor(k / 4) * 30, easing: 'ease-out', fill: 'backwards' }); }); }
// ---------- O varal em movimento ----------
// VR.f é o quanto a vista tá deslocada da foto do meio (0 = no lugar; 1 = já na próxima). Tudo (fio, fotos, novelo, pano) sai dele.
// Parado, não gasta nada: o quadro a quadro só roda enquanto algo se mexe.
const VR = { f: 0, vf: 0, ang: 0, vang: 0, raf: 0, ult: 0, soltaEm: 0, feitoAte: 0, antes: null, fant: [], dedo: null, ro: 0, vro: 0, redeDe: 0, bx: 0.2, bv: 0, ten: 0, seg: 0, ave: null, visto: null };
const vrLim = (v, a, b) => Math.max(a, Math.min(b, v)), vrMix = (a, b, k) => a + (b - a) * k, vrSuave = (k) => { k = vrLim(k, 0, 1); return k * k * (3 - 2 * k); };
const vrQuieto = () => !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches), vrEl = () => document.getElementById('varal');
const vrDados = (el) => { if (el._txt !== el.dataset.varal) { el._txt = el.dataset.varal; try { el._d = JSON.parse(el._txt); } catch (e) { el._d = null; } } return el._d; };
const vrX = (W, d) => W / 2 + Math.sign(d) * (W / 2 - 27) * Math.min(1, Math.abs(d)) + Math.sign(d) * Math.max(0, Math.abs(d) - 1) * 66;
// Dia fechado: o novelo descansa na ponta direita e as últimas fotos ficam juntas antes dele. Puxou o fio, cada uma volta pro lugar de sempre.
const vrXFecho = (W, d) => W - 42 + d * Math.min(80, (W - 74) / 4.3);
// A hora vira lugar no fio: dentro da foto, de prendedor a prendedor; depois dela, até a próxima.
function vrXHora(D, W, f, h, i) { const it = D.n[i]; if (!it) return -40; const pe = Math.min(360, W - 76) * 0.36, pr = D.n[i + 1], fim = pr && pr[0] > it[0] ? Math.min(it[1], pr[0]) : it[1], d = i - D.c - f, e = 1 - vrSuave(Math.abs(d) * 1.15), m = vrMix(14, pe, e), c = vrX(W, d), p = (h - it[0]) / Math.max(60, fim - it[0]);
  if (p <= 1 || (i === D.a && D.pior) || !pr) return c + vrMix(-m, m, vrLim(p, 0, 1)); return vrMix(c + m, vrX(W, d + 1) - 12, vrLim((h - fim) / Math.max(60, pr[0] - fim), 0, 1)); }
const vrVe = (x, W) => x >= -24 && x <= W + 24; // o novelo tá na tela?
function vrPinta(so) { // so: parado na rede, só ela e o novelo mexem
  const el = vrEl(), D = el && vrDados(el); if (!D) return; const W = el.clientWidth; if (!W) return;
  const peca = el.querySelector('.vr-peca'), cena = el.querySelector('.vr-cena'), cw = Math.min(360, W - 76), lado = W / 2 - 27, f = VR.f, pe = cw * 0.36, k0 = Math.abs(f);
  const junta = D.fecha ? (f < 0 && D.c ? 1 + f : 1) : D.volta ? vrLim(f, 0, 1) : 0, solto = D.fecha ? vrSuave(k0) : vrSuave(1 - junta); // junta: 1 = dia fechado, 0 = na última foto. Os dois lados da troca usam a mesma conta, então nada pula
  const X0 = (d) => W / 2 + Math.sign(d) * (Math.abs(d) < 1 ? lado * Math.abs(d) : lado + (Math.abs(d) - 1) * 66), X = D.fecha || junta ? (d) => vrMix(vrXFecho(W, d), X0(d), solto) : X0;
  let peso = 1 - 0.45 * vrSuave(Math.min(k0, 1 - Math.min(1, k0)) * 2); if (D.leve || junta) peso = vrMix(0.42, peso, D.leve ? vrSuave(k0) : solto); if (D.reta) peso = vrMix(0.08, peso, vrSuave(k0)); // foto pesa; fio vazio quase não; hora de sair, esticado
  const Y = (x) => { const k = Math.abs(x - W / 2); return 44 + (28 * (1 - vrSuave((k - pe) / (W / 2 - pe + 14))) + (k < pe ? 5 * (1 - (k / pe) ** 2) : 0)) * peso; };
  const G = D.rede || VR.ro > 0 ? redeForma(D, W, X((D.rede ? 0 : VR.redeDe) - f), pe, Y, Math.abs((D.rede ? 0 : VR.redeDe) - f)) : null, ro = G ? vrLim(G.ro, 0, 1) : 0;
  const linha = (a, b) => { let q = ''; const n = G ? 64 : 40; for (let i = 0; i <= n; i++) { const x = vrMix(a, b, i / n), p = G ? G.P(x) : [x, Y(x)]; q += (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); } return q; };
  const xHora = (h, i) => vrXHora(D, W, f, h, i);
  const hs = Math.round(D.t / 1000), xUlt = () => vrXHora({ ...D, n: D.fecha ? D.n.slice(0, D.c) : D.n }, W, f, hs, D.fecha ? D.c - 1 : D.a);
  const xn = D.fecha && f >= 0 ? X(-f) : D.fecha || junta ? vrMix(D.fecha && !D.c ? X(-f) : xUlt(), X(1 - junta), vrSuave(junta)) : D.cedo ? X(-1 - D.c - f) + 12 * (1 - vrSuave(k0)) : D.a >= 0 ? xHora(Math.round(D.t / 1000), D.a) : -40, fim = Math.min(G ? vrMix(xn, G.R, ro) : xn, W + 12);
  // Começou o período com uma foto de antes ainda sem resposta (129): o novelo tá nela, mas a hora já é do período. O roxo sai de onde a hora dele cai entre o começo da foto e o agora.
  const antes = D.per && D.a >= 0 && D.a < D.per[1] && hs > D.per[0], x0 = antes ? xHora(D.n[D.a][0], D.a) : 0, xAnt = antes ? vrMix(x0, xn, vrLim((D.per[0] - D.n[D.a][0]) / Math.max(60, hs - D.n[D.a][0]), 0, 1)) : 1e9;
  const xs = D.per && D.a >= 0 ? Math.min(xAnt, xHora(D.per[0], Math.max(0, D.n.reduce((r, it, i) => (it[0] <= D.per[0] ? i : r), 0)))) : 1e9, corte = D.per ? vrLim(xs, -12, fim) : fim, noPer = D.per && (antes || D.a >= D.per[1] && D.a <= D.per[2]);
  const poe = (k, d) => el.querySelectorAll('[data-l="' + k + '"]').forEach((q) => { if (q.getAttribute('d') !== d) q.setAttribute('d', d); });
  poe('vem', D.fecha && k0 < 0.02 ? '' : linha(vrLim(G ? fim : xn, -12, W + 12), D.fecha || junta ? vrMix(vrLim(xn, -12, W + 12), W + 12, solto) : W + 12)); poe('foi', fim > -12 ? linha(-12, noPer ? corte : fim) : ''); poe('dentro', noPer && fim > corte + 1 ? linha(corte, fim) : '');
  const nov = el.querySelector('.vr-novelo'), nx = G ? vrMix(xn, G.nx, ro) : xn, ny = G ? vrMix(Y(xn) - 3, G.ny, ro) : Y(xn) - 3;
  if (nov && so) { nov.style.transform = `translate(${nx.toFixed(1)}px,${ny.toFixed(1)}px)`; const g = nov.firstElementChild; g.style.transform = `rotate(${(nx * 2.4).toFixed(1)}deg)`; g.style.scale = G.infla.toFixed(3); } // balançando, só o que muda
  else if (nov) { { const g = nov.firstElementChild; g.style.transform = ''; g.style.scale = ''; } nov.style.transform = `translate(${nx.toFixed(1)}px,${ny.toFixed(1)}px)`; nov.style.visibility = vrVe(nx, W) ? '' : 'hidden'; nov.classList.toggle('is-roxo', !!noPer); nov.style.setProperty('--gira', G ? (nx * 2.4).toFixed(1) + 'deg' : (nx * 2.4).toFixed(0) + 'deg'); nov.style.setProperty('--hx', vrLim(0, 30 - nx, W - 30 - nx).toFixed(1) + 'px'); nov.style.setProperty('--infla', G ? vrMix(1, G.infla, ro).toFixed(3) : 1); nov.style.setProperty('--hop', G ? (1 - vrSuave(ro * 1.6)).toFixed(2) : 1); }
  redeTraca(el, W, D, G, ro); if (so) return;
  // fotos dos lados
  const grande = (k) => 1 - vrSuave((k - 0.46) / 0.08), tam = (k) => 1 - vrSuave(k), temGrande = new Set(VR.fant.map((g) => g.d)); if (peca) temGrande.add(0);
  el.querySelectorAll('.vr-fotos>.vr-mini').forEach((m) => { const r = +m.dataset.i - D.c, d = r - f, k = Math.abs(d), g = temGrande.has(r) ? grande(k) : 0, x = X(d); m.style.transform = `translate(${x.toFixed(1)}px,${Y(x).toFixed(1)}px) rotate(${(VR.ang * 1.6 + (+m.dataset.i % 2 ? -3 : 3)).toFixed(2)}deg) scale(${(temGrande.has(r) ? vrMix(1, 3.4, tam(k)) : 1).toFixed(3)})`; m.style.opacity = r === 0 && !peca ? 0 : (1 - g).toFixed(3); m.style.visibility = g > 0.98 || k > (D.fecha || junta ? vrMix(4.6, 1.9, solto) : 1.9) ? 'hidden' : ''; m.style.zIndex = temGrande.has(r) && k < 0.5 ? 5 : 1; });
  const base = D.reta ? 47 : 77, pinta = (q, d) => { const k = Math.abs(d), g = grande(k), parado = k < 0.0005 && Math.abs(VR.ang) < 0.02; q.style.transform = parado ? '' : `translate(${(X(d) - W / 2).toFixed(1)}px,${(Y(X(d)) - base).toFixed(1)}px) rotate(${(VR.ang * tam(k)).toFixed(2)}deg) scale(${vrMix(0.18, 1, tam(k)).toFixed(3)})`; q.style.opacity = parado ? '' : g.toFixed(3); q.style.visibility = g < 0.02 ? 'hidden' : ''; };
  if (peca) pinta(peca, -f); else if (cena) { const o = grande(k0 * 1.2); cena.style.opacity = o > 0.99 ? '' : o.toFixed(3); }
  VR.fant.forEach((g) => pinta(g.el, g.d - f));
  el.querySelectorAll('.vr-vago').forEach((q) => { const x = X(-f) + +q.dataset.lado * cw * 0.33 * tam(k0); q.style.transform = `translate(${(x - 4.5).toFixed(1)}px,${(Y(x) - 12).toFixed(1)}px) rotate(${(VR.ang * 1.2).toFixed(2)}deg)`; q.style.opacity = grande(k0 * 1.2).toFixed(3); });
  // o pano do período, atrás das fotos que caem dentro dele
  const pano = el.querySelector('.vr-pano'), dob = el.querySelector('.vr-dobras');
  if (D.per && D.per[3]) { const da = D.per[1] - D.c - f, db = D.per[2] - D.c - f, borda = (d, g) => (Math.abs(d) < 1 ? vrMix(cw / 2 + 13, g, vrSuave(Math.abs(d))) : g), L = Math.max(-16, X(da) - borda(da, 26)), R = Math.min(W + 16, X(db) + borda(db, 34));
    if (R - L > 24) { const mol = el.querySelector('.jan-moldura'), yb = el.clientHeight - (mol ? 6 : 10), n = 24, x0 = X(-D.c - f); let q = 'M' + L + ' ' + (Y(L) + 2); for (let i = 1; i <= n; i++) { const x = vrMix(L, R, i / n); q += 'L' + x.toFixed(1) + ' ' + (Y(x) + 2).toFixed(1); } for (let i = 0; i <= n; i++) { const x = vrMix(R, L, i / n); q += 'L' + x.toFixed(1) + ' ' + (yb + 4 * Math.sin((x - x0) / 19)).toFixed(1); }
      pano.setAttribute('d', q + 'Z'); let dz = ''; for (let x = Math.ceil((L - x0) / 38) * 38 + x0; x < R - 8; x += 38) if (x > L + 8) dz += `M${x.toFixed(1)} ${(Y(x) + 10).toFixed(1)}Q${(x + 5 + VR.ang).toFixed(1)} ${(yb - 120).toFixed(1)} ${x.toFixed(1)} ${(yb - 9).toFixed(1)}`; dob.innerHTML = `<path d="${dz}"/>`; return; } }
  pano.setAttribute('d', ''); dob.innerHTML = '';
}
function vrQuadro(ag) {
  if (VR.leve && !VR.dedo && ag - VR.ult < (Math.abs(VR.bv) < 0.25 && !(VR.ave && VR.ave.voa && VR.ave.p > 0) ? 46 : 30)) { VR.raf = requestAnimationFrame(vrQuadro); return; } // na rede, 20 a 30 quadros por segundo bastam: poupa bateria
  const dt = Math.min(VR.leve ? 0.06 : 0.034, (ag - VR.ult) / 1000 || 0.016); VR.ult = ag;
  if (!VR.dedo && Date.now() >= VR.soltaEm) { const ac = -VR.f * 170 - VR.vf * 23; VR.vf += ac * dt; VR.f += VR.vf * dt; if (Math.abs(VR.f) < 0.0012 && Math.abs(VR.vf) < 0.01) { VR.f = 0; VR.vf = 0; } }
  const viva = redePasso(dt);
  VR.vang += (-VR.ang * 70 - VR.vang * 4.6 - VR.vf * 46) * dt; VR.ang = vrLim(VR.ang + VR.vang * dt, -8, 8);
  if (!VR.dedo && !VR.f && VR.fant.length) vrLimpa();
  const parou = !VR.dedo && !VR.f && Math.abs(VR.ang) < 0.03 && Math.abs(VR.vang) < 0.06; if (parou && viva) { VR.ang = 0; VR.vang = 0; } vrPinta(parou && viva && VR.leve); VR.leve = parou && viva;
  if (parou && !viva) { VR.ang = 0; VR.vang = 0; VR.raf = 0; vrPinta(); return; }
  VR.raf = requestAnimationFrame(vrQuadro);
}
// ---------- O fio vira rede (114) ----------
// É o mesmo fio: entre os dois pregadores ele cede, abre a malha, e o novelo desce pra dentro. ro vai de 0 (fio) a 1 (rede); puxou o fio de lado, a rede fecha e volta a ser fio.
function redeForma(D, W, cx, hw, Y, longe) {
  const ro = VR.ro * (1 - vrSuave(longe * 1.6)), L = cx - hw, R = cx + hw, ar = vrQuieto() ? 0.5 : (1 - Math.cos((Date.now() - (V.rede ? V.rede.t0 : 0)) / 8e3 * 2 * Math.PI)) / 2, f = vrMix(Math.min(112, hw * 0.92) + ar * 6, 24, vrSuave(VR.ten)), b = VR.bx * hw * 0.38, a = VR.ave, dip = a ? 5 * a.peso : 0, k01 = vrLim(ro, 0, 1.15);
  const ponto = (k, ff, bb) => { const q = 4 * k * (1 - k), x = vrMix(L, R, k); return [x + bb * q * k01, vrMix(Y(x), 60 + ff * q, k01)]; };
  const P = (x) => { if (x > L && x < R) return ponto((x - L) / (R - L), f, b); const e = x <= L ? L : R, vao = Math.max(40, x <= L ? L - 24 : W - 24 - R); return [x, vrMix(Y(x), 44 + 16 * vrSuave(1 - Math.abs(x - e) / vao), k01) + (dip ? dip * Math.exp(-(((x - a.x) / 20) ** 2)) : 0)]; };
  const cabe = Math.min(24, f * 0.24); return { ro, L, R, f, b, P, ponto, nx: cx + b * 0.92, ny: 60 + f - cabe - 3, infla: (cabe / 16) * (1 + ar * 0.1) };
}
const RD_AVE = '<g class="rd-ave"><path d="M-13 -9C-9 -17 3 -18 8 -11C12 -12 14 -9 18 -9C14 -6 12 -6 9 -4C4 2 -7 1 -12 -4L-22 -3C-20 -7 -17 -9 -13 -9Z"/><path class="rd-asa" d="M-9 -9C-6 -14 2 -13 4 -8C0 -3 -7 -4 -9 -9Z"/><circle cx="8" cy="-10" r="1.3"/><path class="rd-pe" d="M-3 0V4M2 0V4"/></g>';
const RD_ASTRO = '<g class="rd-ceu"><g class="rd-estrelas"><circle cx="-128" cy="22" r="1.5"/><circle cx="-74" cy="6" r="1.1"/><circle cx="-18" cy="24" r="1.4"/><circle cx="52" cy="4" r="1.1"/><circle cx="116" cy="26" r="1.6"/></g><circle class="rd-sol" r="13"/><path class="rd-lua" d="M5 -12A12.500 12.500 0 1 0 12 6A10 10 0 0 1 5 -12Z"/></g><path class="rd-fundo"/>';
function redeTraca(el, W, D, G, ro) {
  const tras = el.querySelector('.rd-tras'), fr = el.querySelector('.rd-frente'); if (!tras || !fr) return; if (!G || ro < 0.004) { if (tras.firstChild) { tras.textContent = ''; fr.textContent = ''; } return; }
  if (!tras.firstChild) tras.innerHTML = RD_ASTRO; if (!fr.firstChild) fr.innerHTML = '<path class="rd-malha"/><path class="rd-beira"/><path class="rd-pregos"/>' + RD_AVE;
  const q = (s) => el.querySelector(s), at = (s, k, v) => { const e = q(s); if (e.getAttribute(k) !== v) e.setAttribute(k, v); }, es = (s, k, v) => { const e = q(s), n = String(v); if (e['_' + k] !== n) { e['_' + k] = n; e.style[k] = n; } }, abre = vrSuave((ro - 0.35) / 0.65) * (1 - 0.8 * vrSuave(VR.ten)), curva = (ff, bb) => { let d = ''; for (let i = 0; i <= 30; i++) { const p = G.ponto(i / 30, ff, bb); d += (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); } return d; }, h1 = G.f - G.f * 0.41 * abre, h2 = G.f - G.f * 0.5 * abre;
  at('.rd-beira', 'd', curva(h1, G.b * vrMix(1, 0.8, abre))); at('.rd-fundo', 'd', curva(h2, G.b * vrMix(1, 0.55, abre))); let m = ''; const n = W < 350 ? 14 : 18, xy = (p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1);
  for (let i = 2; i <= n - 2; i++) { const k = i / n, p = xy(G.ponto(k, h1, G.b * 0.8)); m += 'M' + xy(G.ponto(k + 0.8 / n, G.f, G.b)) + 'L' + p + 'L' + xy(G.ponto(k - 0.8 / n, G.f, G.b)); } at('.rd-malha', 'd', m); es('.rd-malha', 'opacity', (abre * 0.55).toFixed(2));
  const yp = G.P(G.L)[1], prego = (x) => `M${(x - 4.5).toFixed(1)} ${(yp - 12).toFixed(1)}h9v24h-9z`; at('.rd-pregos', 'd', prego(G.L) + prego(G.R)); { const o = vrSuave(ro * 3).toFixed(2); if (fr.style.opacity !== o) fr.style.opacity = tras.style.opacity = o; }
  const H = new Date(D.t), h = H.getHours() + H.getMinutes() / 60, dia = h >= 5.5 && h < 18.5, v = dia ? (h - 5.5) / 13 : ((h - 18.5 + 24) % 24) / 11, cx = (G.L + G.R) / 2, ax = cx + vrMix(-1, 1, v) * (W / 2 - 42), ay = 48 - 34 * 4 * v * (1 - v) + (1 - ro) * 24, forca = Math.max(0.35, Math.min(1, v * 9, (1 - v) * 9)); // o sol e a lua andam na hora de verdade
  const onde = `translate(${ax.toFixed(1)} ${ay.toFixed(1)})`; at('.rd-sol', 'transform', onde); at('.rd-lua', 'transform', onde); at('.rd-estrelas', 'transform', `translate(${cx.toFixed(1)} 0)`); es('.rd-sol', 'opacity', dia ? forca : 0); es('.rd-lua', 'opacity', dia ? 0 : forca); es('.rd-estrelas', 'opacity', dia ? 0 : (0.6 + 0.3 * Math.sin(VR.seg * 1.7)).toFixed(1));
  const a = VR.ave, av = q('.rd-ave'); if (!a || a.p <= 0) { if (av.style.display !== 'none') av.style.display = 'none'; return; } if (av.style.display) av.style.display = ''; const py = G.P(a.x)[1] - 4, x = vrMix(a.indo ? a.x - a.l * -70 : a.x + a.l * -90, a.x, a.p), y = vrMix(a.indo ? -34 : -52, py, a.p);
  av.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)}) scale(${(a.l < 0 ? 0.95 : -0.95)} .95) rotate(${a.voa ? -10 : a.bica ? 16 : 0})`); av.style.opacity = vrLim(a.p * 4, 0, 1).toFixed(2); at('.rd-asa', 'transform', a.voa ? 'translate(0 -9) scale(1 ' + (Math.sin(VR.seg * 26) * 1.6).toFixed(2) + ') translate(0 9)' : '');
}
// Um passo da rede: abre ou fecha, balança, estica quando a próxima foto tá chegando, e às vezes chega um passarinho. Devolve se ainda tem o que mexer.
function redePasso(dt) {
  const el = vrEl(), D = el && vrDados(el); if (!D) { VR.ro = 0; VR.redeDe = 0; return false; } VR.seg += dt;
  if (D.rede) { VR.vro += ((1 - VR.ro) * 38 - VR.vro * 7.5) * dt; VR.ro += VR.vro * dt; VR.ten += (vrLim(1 - (D.rede - D.t) / (5 * MIN), 0, 1) - VR.ten) * Math.min(1, dt * 0.9); }
  else if (VR.redeDe) { if (!VR.f && !VR.dedo) { VR.redeDe = 0; VR.ro = 0; } } else if (VR.ro > 0) { VR.ro = Math.max(0, VR.ro - dt / 0.38); VR.vro = 0; }
  if (!D.rede && VR.ro <= 0) { VR.ave = null; VR.ten = 0; return false; }
  VR.bv += (-VR.bx * 1.9 - VR.bv * 0.1 + 0.026 * Math.cos(VR.seg * 1.378)) * dt; VR.bx = vrLim(VR.bx + VR.bv * dt, -1, 1); // nunca para de vez
  const W = el.clientWidth, L = W / 2 - Math.min(360, W - 76) * 0.36, s = VR.seg; let a = VR.ave; if (!a) { const l = Math.random() < 0.6 ? -1 : 1, x = Math.max(52, (L + 42) / 2); a = VR.ave = { l, x: l < 0 ? x : W - x, em: s + (VR.jaVeio ? 50 : 18) + Math.random() * (VR.jaVeio ? 60 : 8), p: 0, peso: 0 }; VR.jaVeio = true; a.vai = a.em + 9 + Math.random() * 8; }
  if (s > a.vai + 1.6 || !D.rede) VR.ave = null; else { a.indo = s < a.vai; a.p = a.indo ? vrSuave((s - a.em) / 2) : 1 - vrSuave((s - a.vai) / 1.6); a.voa = a.p < 0.985; a.peso = a.voa ? a.peso * (1 - Math.min(1, dt * 7)) : a.peso + (1 - a.peso) * Math.min(1, dt * 9); a.bica = !a.voa && Math.sin(s * 2.3 + a.em) > 0.93; }
  return true;
}
function redeEmpurra(x) { const el = vrEl(); if (!el || vrQuieto()) return; const r = el.getBoundingClientRect(); vibrar(8); VR.bv = vrLim(VR.bv + (x && x > r.left + r.width / 2 ? -1 : 1) * 1.15, -1.7, 1.7); if (VR.ave && VR.ave.indo && VR.ave.p > 0) VR.ave.vai = VR.seg; vrAnda(); } // empurrou: o passarinho se manda
// As frases trocam sozinhas: a que sai some, a que entra sobe devagar. Entre uma e outra, um relógio só.
function redeTroca(el, D) {
  clearTimeout(V.redeT); const f = el.querySelector('.rd-fala'); if (!D.rede || !f) { V.redeN = null; return; } V.redeT = setTimeout(() => render(false), Math.max(60, (V.redeFalta || 6e4) + 30)); if (V.redeN === f.dataset.n + f.textContent) return; V.redeN = f.dataset.n + f.textContent;
  if (f.getAnimations) f.getAnimations().forEach((x) => x.cancel()); rtAnima(f, [{ opacity: 0, transform: 'translateY(7px)' }, { opacity: 1, transform: 'none' }], { duration: 900, easing: 'ease-out', fill: 'backwards' }); if (V.redeFalta > 1800) rtAnima(f, [{ opacity: 1 }, { opacity: 0 }], { duration: 700, delay: V.redeFalta - 700, easing: 'ease-in', fill: 'forwards' });
}
const vrAnda = () => { if (VR.raf) return; VR.ult = performance.now(); VR.raf = requestAnimationFrame(vrQuadro); };
function vrEmpurra(v) { if (vrQuieto() || !vrEl()) return; VR.vang += v; vrAnda(); } // um tranco no fio: a foto balança e para
// Fantasmas: cópias das fotos grandes, só pra mostrar o movimento (a de verdade é uma só, a do meio)
function vrCaixa() { let c = document.getElementById('vr-fantasmas'); const el = vrEl(); if (!c) { c = document.createElement('div'); c.id = 'vr-fantasmas'; c.setAttribute('aria-hidden', 'true'); document.body.appendChild(c); }
  if (el) { const r = el.getBoundingClientRect(); c.style.cssText = `left:${r.left + window.scrollX}px;top:${r.top + window.scrollY}px;width:${r.width}px;height:${r.height}px`; } return c; }
function vrLimpa() { VR.fant.forEach((g) => g.el.remove()); VR.fant = []; }
function vrFantasma(q, d) { q.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id')); q.querySelectorAll('[data-a]').forEach((x) => x.removeAttribute('data-a')); q.classList.add('vr-fantasma'); vrCaixa().appendChild(q); VR.fant = VR.fant.filter((g) => g.d !== d || (g.el.remove(), false)); VR.fant.push({ el: q, d }); }
function vrVizinha(d) { // a foto do lado, grande, pra ir aparecendo enquanto o dedo puxa
  const el = vrEl(), m = el && el.querySelector('.vr-mini[data-i="' + ((vrDados(el) || {}).c + d) + '"]'); if (!m || VR.fant.some((g) => g.d === d)) return; const t = agora(), id = m.dataset.v, p = M.passosDoDia(S.eventos, t).find((x) => x.id === id) || ((an) => an && fixoComoPasso(an))(M.ancorasDoDia(t, true, S.eventos).find((x) => x.id === id)); if (!p) return;
  const verso = V.verso, gira = V.girar; let html = ''; V.verso = null; try { html = vCartao(p, t, { vendo: !m.classList.contains('is-agora'), deck: [] }); } finally { V.verso = verso; V.girar = gira; }
  const q = document.createElement('div'); q.className = 'vr-peca'; q.innerHTML = '<i class="vr-prend e"></i><i class="vr-prend d"></i>' + html; vrFantasma(q, d);
}
// Antes de trocar a tela: se a foto do meio vai mudar, guarda a cópia da que tá saindo. (vgPousa: a que vem do cesto já chega voando, o fio não corre junto)
function vrAntes(tela) {
  VR.antes = null; const el = vrEl(), m = S.aba === 'hoje' && /id="varal" data-centro="([^"]*)" data-ms="(\d+)"/.exec(tela); if (!el || !m || V.abaDesenhada !== 'hoje') { if (!m) { vrLimpa(); VR.f = 0; VR.vf = 0; } return; }
  if (esc(el.dataset.centro) === m[1] || V.vgPousa) return; const q = el.querySelector('.vr-peca'); VR.antes = { id: el.dataset.centro, ms: +el.dataset.ms, q: q ? q.cloneNode(true) : null, alt: el.querySelector('.vr-cena').offsetHeight };
}
function vrDepois() {
  const el = vrEl(); if (!el) { if (VR.fant.length) vrLimpa(); VR.visto = null; VR.ro = 0; VR.redeDe = 0; clearTimeout(V.redeT); return; }
  const a = VR.antes, Dr = vrDados(el) || {}, era = VR.visto; VR.antes = null; VR.visto = { c: el.dataset.centro, rede: !!Dr.rede }; if (Dr.rede) VR.redeDe = 0;
  if (Dr.rede && (!era || (!era.rede && era.c !== el.dataset.centro))) { VR.ro = era || vrQuieto() ? 1 : 0.6; VR.vro = 0; VR.ten = vrLim(1 - (Dr.rede - Dr.t) / (5 * MIN), 0, 1); } // abriu o app ou voltou pro agora: já é rede. Do cesto pra rede, o fio cede na tua frente
  if (a) { const D = vrDados(el), m = [...el.querySelectorAll('.vr-mini')].find((x) => x.dataset.v === a.id), r = m ? +m.dataset.i - D.c : a.ms < +el.dataset.ms ? -1 : 1, d = Math.sign(r) || -1; vrLimpa(); if (era && era.rede && !Dr.rede) VR.redeDe = d;
    if (vrQuieto()) { VR.f = 0; VR.vf = 0; } else { VR.f = vrLim(VR.f + d, -1.3, 1.3); if (a.q) { a.q.style.cssText = ''; vrFantasma(a.q, d); } VR.soltaEm = VR.feitoAte > Date.now() ? VR.feitoAte : 0; VR.feitoAte = 0; vrAnda(); } }
  if (vrQuieto()) { VR.ro = Dr.rede ? 1 : 0; VR.redeDe = 0; VR.bx = 0; } VR.leve = false; vrPinta(); redeTroca(el, Dr); if ((Dr.rede || VR.ro > 0) && !vrQuieto()) vrAnda();
}
// ---------- Teclado aberto (105) ----------
// A folha sobe e encosta no teclado, e a foto encolhe enquanto se digita: nome, dia, hora e o botão ficam à vista.
// No Android a página encolhe sozinha (interactive-widget, no index). Onde ela não encolhe (iPhone), --tampa diz quanto o teclado cobre.
const TC = { w: 0, h: 0, on: false };
const tcDigita = () => { const e = document.activeElement; return !!e && !e.readOnly && (e.tagName === 'TEXTAREA' || (e.tagName === 'INPUT' && !/^(radio|checkbox|time|date|range|file|button|submit)$/.test(e.type))); };
function tcMostra() { const e = document.activeElement; if (!TC.on || !tcDigita()) return; const f = e.closest('.folha'); e.scrollIntoView({ block: f ? 'nearest' : 'center' }); }
function tcVe() {
  const vv = window.visualViewport, h = vv ? vv.height : window.innerHeight; if (!navigator.maxTouchPoints || (vv && vv.scale > 1.05)) return; // ampliou com os dedos: não é teclado
  if (window.innerWidth !== TC.w) { TC.w = window.innerWidth; TC.h = 0; } TC.h = Math.max(TC.h, h);
  const r = document.documentElement, on = tcDigita() && h < TC.h - 120, mudou = on !== TC.on; TC.on = on; r.style.setProperty('--tampa', (on && vv ? Math.max(0, Math.round(window.innerHeight - h - vv.offsetTop)) : 0) + 'px');
  if (mudou) r.classList.toggle('teclado', on); if (on) requestAnimationFrame(tcMostra);
}
if (window.visualViewport) window.visualViewport.addEventListener('resize', tcVe); window.addEventListener('resize', tcVe); document.addEventListener('focusin', () => setTimeout(tcVe, 0)); document.addEventListener('focusout', () => setTimeout(tcVe, 60)); tcVe();
let largAntes = window.innerWidth; // só a largura redesenha: o teclado subindo muda a altura, e redesenhar tiraria o dedo da pessoa do campo
window.addEventListener('resize', () => { vrPinta(); if (V.captura && !PR) pdSync(); const mudou = window.innerWidth !== largAntes; largAntes = window.innerWidth; if (mudou && (S.aba === 'semana' || S.aba === 'agenda') && !RT) render(false); });
// Arrastar o varal: pra esquerda vem o que falta, pra direita o que já foi. Só navega: nada é feito, adiado ou marcado por gesto.
document.addEventListener('pointerdown', (ev) => { const el = ev.target.closest('#varal'); if (!el || ev.button > 0 || ev.target.closest('input, label, select, textarea')) return; VR.dedo = { x: ev.clientX, y: ev.clientY, f0: VR.f, on: false, ux: ev.clientX, ut: performance.now(), v: 0 }; });
document.addEventListener('pointermove', (ev) => { const g = VR.dedo; if (!g) return; const dx = ev.clientX - g.x, dy = ev.clientY - g.y, el = vrEl(); if (!el) { VR.dedo = null; return; }
  if (!g.on) { if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { VR.dedo = null; if (VR.f) vrAnda(); return; } if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.2) return; g.on = true; g.x = ev.clientX; V.arrastando = true; pararSegurar(); if (!vrQuieto()) { vrVizinha(-1); vrVizinha(1); } return; }
  const D = vrDados(el), W = el.clientWidth, t1 = performance.now(), esq = !!el.querySelector('.vr-mini[data-i="' + (D.c - 1) + '"]') || !!D.n[D.c - 1], dir = !!D.n[D.c + 1] || !!D.volta; let f = g.f0 - dx / ((W / 2 - 27) * 0.95);
  if (f > 0 && !dir) { if (f > 0.25 && !g.parou) { g.parou = true; vibrar([6, 40, 6, 40, 6]); } f = Math.min(0.16, f * 0.3); } if (f < 0 && !esq) f = Math.max(-0.16, f * 0.3); // na ponta do dia, estica e para
  const c = document.getElementById('cartao'); if (c) c.classList.toggle('vai-esq', !dir && f > 0.05);
  f = vrLim(f, -1.05, 1.05); g.v = vrMix(g.v, (f - VR.f) / Math.max(0.008, (t1 - g.ut) / 1000), 0.4); g.ut = t1; if (!vrQuieto()) { VR.f = f; VR.vf = vrLim(g.v, -6, 6); vrAnda(); } g.f = f; });
function vrSolta(cancela) { const g = VR.dedo; if (!g) return; VR.dedo = null; if (!g.on) { if (VR.f) vrAnda(); return; }
  V.arrastando = false; V.segurou = true; setTimeout(() => { V.segurou = false; }, 0); const el = vrEl(), D = el && vrDados(el), c = document.getElementById('cartao'); if (c) c.classList.remove('vai-esq');
  const f = g.f || 0, alvo = f + vrLim(g.v, -4, 4) * 0.12, ir = cancela || !D ? 0 : alvo > 0.32 ? 1 : alvo < -0.32 ? -1 : 0, prox = ir && D.n[D.c + ir] ? el.querySelector('.vr-mini[data-i="' + (D.c + ir) + '"]') : null;
  if (!ir || (!prox && D.c + ir !== D.a && !D.n[D.c + ir] && !(ir === 1 && D.volta))) { vrAnda(); return; } // passou da última com o dia fechado: volta pro recado
  vibrar(8); V.fioBloco = null; V.deckId = prox ? prox.dataset.v : null; render(true); if (VR.f) vrAnda(); }
document.addEventListener('pointerup', () => vrSolta(false)); document.addEventListener('pointercancel', () => vrSolta(true));
let deslizaDia = null;
document.addEventListener('pointerdown', (ev) => { const c = ev.target.closest('[data-desliza-dia]'); if (!c || ev.button > 0) return; deslizaDia = { x: ev.clientX, y: ev.clientY }; });
document.addEventListener('pointerup', (ev) => { if (!deslizaDia) return; if (V.calaAte && Date.now() < V.calaAte) { deslizaDia = null; return; } const dx = ev.clientX - deslizaDia.x, dy = ev.clientY - deslizaDia.y; deslizaDia = null;
  if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
  const hoje = M.diaSemana(agora()), od = ordemSemana(), atual = V.dia === null ? (V.semana ? od[0] : hoje) : V.dia, i = od.indexOf(atual), j = i + (dx < 0 ? 1 : -1);
  if (j > 6 && !V.semana) V.semana = 1; else if (j < 0 && V.semana) V.semana = 0; else if (j > 6 || j < 0) return;
  const n = od[(j + 7) % 7];
  V.dia = n; V.segurou = true; setTimeout(() => { V.segurou = false; }, 0); V.viraDia = dx < 0 ? 'esq' : 'dir'; render(true); });
// Deslizar o cartão de agora: pra direita = Feito, pra esquerda = adiar (os dois com Desfazer). Só na horizontal; o resto segue normal.
let arrasto = null; // (o cartão do Painel anda com o varal; aqui é só a carta da mira)
document.addEventListener('pointerdown', (ev) => { const c = ev.target.closest('#carta-mira'); if (!c || ev.button > 0 || ev.target.closest('button, input, label, select, textarea, a, .fio-real')) return; arrasto = { c, x: ev.clientX, y: ev.clientY, dx: 0, on: false }; });
document.addEventListener('pointermove', (ev) => { if (!arrasto) return; const dx = ev.clientX - arrasto.x, dy = ev.clientY - arrasto.y;
  const vert = false; // o cartão anda de lado, na direção do fio: pra esquerda o que vem, pra direita o que já foi (puxar pra cima/baixo só rola a tela)
  if (!arrasto.on) { const a = vert ? dy : dx, b = vert ? dx : dy; if (Math.abs(a) > 14 && Math.abs(a) > Math.abs(b) * 1.4) { arrasto.on = true; V.arrastando = true; pararSegurar(); arrasto.c.classList.add('arrastando'); } else if (Math.abs(b) > 14) { arrasto = null; return; } else return; }
  if (vert) { if (!arrasto.c.isConnected) arrasto.c = document.querySelector('#cartao') || arrasto.c;
    if (dy < 0 && arrasto.c.dataset.ultima) { const lim = -40, d = Math.max(lim, dy * 0.3); if (d <= lim && !arrasto.parou) { arrasto.parou = true; vibrar([6, 40, 6, 40, 6]); } arrasto.dx = 0; arrasto.c.style.transform = `translateY(${d}px)`; arrasto.c.classList.toggle('vai-esq', dy < -40); arrasto.c.classList.remove('vai-dir'); return; }
    arrasto.dx = dy; arrasto.c.style.transform = `translateY(${dy * 0.5}px)`; arrasto.c.classList.toggle('vai-dir', dy > 70); arrasto.c.classList.toggle('vai-esq', dy < -70); return; }
  if (!arrasto.c.isConnected) { arrasto.c = document.querySelector('#' + arrasto.c.id) || arrasto.c; arrasto.c.classList.add('arrastando'); }
  if (dx < 0 && arrasto.c.dataset.ultima) { const lim = -48, d = Math.max(lim, dx * 0.35); if (d <= lim && !arrasto.parou) { arrasto.parou = true; vibrar([6, 40, 6, 40, 6]); } arrasto.dx = 0; arrasto.c.style.transform = `translateX(${d}px)`; arrasto.c.classList.toggle('vai-esq', dx < -40); arrasto.c.classList.remove('vai-dir'); return; } // último do bloco: estica e para
  arrasto.dx = dx; arrasto.c.style.transform = `translateX(${dx}px) rotate(${dx / 40}deg)`; arrasto.c.classList.toggle('vai-dir', dx > 70); arrasto.c.classList.toggle('vai-esq', dx < -70); });
document.addEventListener('pointerup', () => { if (!arrasto) return; const a = arrasto; arrasto = null; V.arrastando = false; if (!a.on) return;
  a.c = document.querySelector('#' + a.c.id) || a.c; // o cartão pode ter sido redesenhado no meio
  a.c.classList.remove('arrastando'); a.c.style.transform = ''; V.segurou = true; setTimeout(() => { V.segurou = false; }, 0);
  a.c.classList.remove('vai-dir', 'vai-esq'); if (Math.abs(a.dx) < 70) return;
  vibrar(8); const ir = a.dx < 0 ? 1 : -1; // deslizar só navega: nada é feito, adiado ou marcado por gesto
  if (a.c.id === 'carta-mira') { V.miraIdx = (V.miraIdx || 0) + ir; V.miraVai = ir > 0 ? 'esq' : 'dir'; render(true); return; } });
// O clique que segue o soltar (se houver) é engolido; depois disso o próximo toque vale normal.
function pontosPassou(tr) { const i = Math.round(tr.scrollLeft / Math.max(1, tr.clientWidth)), ps = tr.nextElementSibling; if (ps && ps.classList.contains('passou-pontos')) [...ps.children].forEach((p, k) => p.classList.toggle('on', k === i)); return i; }
document.addEventListener('scroll', (ev) => { const tr = ev.target; if (tr && tr.classList && tr.classList.contains('passou-trilho')) V.passouIdx = pontosPassou(tr); }, true);
document.addEventListener('pointerup', () => { pararSegurar(); if (V.segurou) setTimeout(() => { V.segurou = false; }, 0); });
document.addEventListener('pointercancel', pararSegurar);
document.addEventListener('click', (ev) => { if (V.calaAte && Date.now() < V.calaAte && ev.target.closest('.rot-fio, .ct-cesto, .agenda-corpo, .hz-tela')) { ev.stopPropagation(); ev.preventDefault(); return; } if (V.segurou) { V.segurou = false; ev.stopPropagation(); ev.preventDefault(); } }, true);
document.addEventListener('contextmenu', (ev) => { if (ev.target.closest('[data-segurar]')) ev.preventDefault(); });

// Sanfona da Agenda: a animação de abrir só roda quando você toca (não a cada vez que a tela se atualiza).
document.addEventListener('toggle', (ev) => { const d = ev.target; if (d.classList && d.classList.contains('ag-bloco') && d.dataset.chave && V.agToque === d.dataset.chave) { V.agToque = null; V.agEstado = V.agEstado || {}; V.agEstado[d.dataset.chave] = d.open; }
  if (d.classList && d.classList.contains('ag-bloco') && d.open && !V.redesenhando) { d.classList.add('abriu'); setTimeout(() => d.classList.remove('abriu'), 300); } }, true);
// Tua foto: recorta no meio, 160px, jpeg leve. Fica só neste celular (vai junto no backup).
function guardarFoto(file) { if (!file) return; const r = new FileReader(); r.onload = () => { const img = new Image(); img.onload = () => { const L = 160, c = document.createElement('canvas'); c.width = c.height = L; const k = Math.min(img.width, img.height), g = c.getContext('2d');
  g.drawImage(img, (img.width - k) / 2, (img.height - k) / 2, k, k, 0, 0, L, L); const url = c.toDataURL('image/jpeg', 0.82); mudarCfg('Foto nova.', () => { S.cfg.foto = url; }); }; img.src = r.result; }; r.readAsDataURL(file); }
document.addEventListener('change', (ev) => { if (ev.target && ev.target.name === 'ed-area' && ev.target.closest('form[data-form=captura]')) { V.capArea = ev.target.value; V.capAreaAberta = false; render(true); return; } if (ev.target && ev.target.id === 'fotoInput') guardarFoto(ev.target.files && ev.target.files[0]); }, true);
// A ficha se redesenha sozinha enquanto tu escolhe: rótulos dos controles, fins e a prévia no fio.
['input', 'change'].forEach((tipo) => document.addEventListener(tipo, (ev) => { const x = ev.target; if (!x || !x.closest || !x.closest('.ficha, form[data-form=captura]')) return;
  if (x.classList.contains('hc-input')) hcSync(x); else if (x.classList.contains('dc-input')) dcSync(x); else if (x.classList.contains('nc-input')) ncSync(x);
  if (tipo === 'change' && x.id === 'ed-bloco') x.dataset.mexido = '1';
  if (tipo === 'change' && (x.id === 'ed-hora' || x.id === 'nv-vhora' || x.id === 'ed-pfim')) fichaAjustaFins(x.id);
  previaFicha(); }, true));
document.addEventListener('change', (ev) => {
  if (ev.target.id === 'trazerArq') { const f = ev.target.files && ev.target.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => trazerPacote(r.result); r.onerror = () => aviso('não consegui ler esse arquivo'); r.readAsText(f); ev.target.value = ''; return; }
  if (ev.target.id === 'rc-dia' && V.recolhe) { const v = ev.target.value; V.recolhe.dia = v && M.inicioDoDia(new Date(v + 'T12:00').getTime()) > M.inicioDoDia(agora()) ? v : ''; render(true); return; }
  if (ev.target.dataset && ev.target.dataset.rth && V.rotFolha) { if (ev.target.value) V.rotFolha[ev.target.dataset.rth] = ev.target.value; render(true); return; }
  if (ev.target.name === 'ed-rep') { const box = ev.target.closest('.repete'); if (box) box.dataset.modo = ev.target.value; const fi = ev.target.closest('.ficha'); if (fi) fi.dataset.rep = ev.target.value; return; }
  if (ev.target.name === 'f-quando') { const f = ev.target.closest('form.em-etapas'); if (f && f.dataset.passo === '2') setTimeout(() => etPasso(f, ev.target.value === 'mira' ? 4 : 3), 160); }
  if (ev.target.name === 'f-quando' || ev.target.name === 'f-formato') { const fi = ev.target.closest('.ficha'); if (fi) fi.dataset[ev.target.name === 'f-quando' ? 'quando' : 'formato'] = ev.target.value;
    if (ev.target.name === 'f-formato') { const lb = fi && fi.querySelector('.hc[data-hc="ed-hora"] .rot'); if (lb) lb.textContent = ev.target.value === 'idaVolta' ? 'Hora da ida' : ev.target.value === 'periodo' ? 'Começa às' : 'Hora'; fichaAjustaFins(); }
    if (ev.target.name === 'f-formato' && ev.target.value === 'idaVolta') { const vn = $('nv-vnome'), tt = $('ed-titulo'), ct = document.querySelector('.cap-titulo'), base = tt ? tt.value : ct ? ct.textContent.trim() : ''; if (vn && !vn.value && base) { const nv = nomeVolta(base); vn.value = nv !== base ? nv : 'Volta: ' + base[0].toLowerCase() + base.slice(1); } const fm = fi && fi.querySelector('.ficha-mais'); if (fm) fm.open = true; }
    return; }
  const el = ev.target, c = el.dataset && el.dataset.c; if (!c) return;
  const [tipo, id, i] = c.split(':'), v = el.value, cfg = S.cfg, antesCfg = JSON.parse(JSON.stringify(S.cfg));
  // Toda mudança de configuração tem volta (U3).
  const MSG = { tema: 'Tema trocado.', modelo: 'Modelo do dia trocado.', ancora: 'Horário salvo.', volta: 'Horário da volta salvo.', hzAte: 'Data da volta salva.', hzData: 'Data salva.', hzHora: 'Hora salva: no dia, vira ida e volta.', pjProx: 'Próximo passo salvo.', pjDia: 'Dia do bloco salvo.', pjHora: 'Hora do bloco salva.', descDia: 'Descanso salvo.', descHora: 'Descanso salvo.', nome: 'Nome salvo.' };
  if (tipo === 'modelo') cfg.modeloDoDia[id] = v;
  else if (tipo === 'ancora' && v) cfg.ancoras.find((a) => a.id === id).hora = v;
  else if (tipo === 'exHora') { emitir('ancora.hora', { aid: id, dia: diaExc(), hora: v || null }); el.blur(); return; }
  else if (tipo === 'exQuem') { emitir('ancora.quem', { aid: id, dia: diaExc(), quem: v }); el.blur(); return; }
  else if (tipo === 'volta' && v) cfg.ancoras.find((a) => a.id === id).volta.hora = v;
  else if (tipo === 'descDia') cfg.descanso.dia = +v;
  else if (tipo === 'descHora' && v) cfg.descanso.hora = v;
  else if (tipo === 'nome' && v.trim()) cfg.nome = v.trim();
  else if (tipo === 'tema') cfg.tema = v;
  else return;
  el.blur(); salvarCfg(); desfazivel(MSG[tipo] || 'Salvo.', () => { S.cfg = antesCfg; salvarCfg(); });
});

// Formulários
document.addEventListener('submit', (ev) => {
  const f = ev.target, tipo = f.dataset.form; if (!tipo) return;
  ev.preventDefault();
  const val = (id) => { const e = $(id); return e ? e.value.trim() : ''; }, t = agora(), uid = (p) => p + Date.now().toString(36);
  const antesCfg = JSON.parse(JSON.stringify(S.cfg)), voltaCfg = (msg) => desfazivel(msg, () => { S.cfg = antesCfg; salvarCfg(); });
  if (tipo === 'reuNota') { const tx = val('reuNota').replace(/\s+/g, ' '), p = fotoDe(f.dataset.p, V.item && V.item.dia); if (!tx) { document.activeElement.blur(); return; } $('reuNota').value = ''; vibrar(8); emitir('nota.criada', { nid: uid('n') + Math.random().toString(36).slice(2, 5), pid: f.dataset.p, k: f.dataset.k, tx, area: p ? p.area : 'pessoal' }); const i = $('reuNota'); if (i) { i.value = ''; i.focus(); i.scrollIntoView({ block: 'center' }); } return; }
  if (tipo === 'corrigirReg') {
    const nv = f.dataset.b === 'novo' && V.regR && V.regR.novo, r = nv ? { bid: 'novo', aberto: null, fechado: null } : M.registrosRecentes(S.eventos, t).find((x) => x.bid === f.dataset.b); if (!r) return;
    // A hora vale no dia escolhido: antes da virada é a madrugada seguinte. Se ela ainda não chegou, é a que acabou de passar. O que não foi mexido fica com a hora exata de antes.
    const R = nv ? V.regR : rgRasc(r), noDia = (x) => { if (!x.nova && x.d === x.d0 && x.h === x.h0) return x.ms; return rgMs(x); };
    if (R.l.some((x) => !x.h)) { aviso('Falta uma hora.'); return; }
    const torto = nv ? R.l.findIndex((x, k) => k && rgMs(x) < rgMs(R.l[k - 1]) - MIN) : -1; if (torto > 0) { aviso(hTxt(R.l[torto].h) + ' fica antes de ' + hTxt(R.l[torto - 1].h) + '. acerta esse.'); R.on = torto; render(true); return; }
    const de = (k) => R.l.filter((x) => x.k === k).map((x) => ({ x, em: noDia(x) })), ab = de('ab')[0], fe = de('fe')[0], ps = de('ps'), aberto = ab.em, fechado = fe ? fe.em : null;
    if (aberto > t) { aviso('O começo não pode ser depois de agora.'); return; }
    if (fechado !== null && fechado > t && fechado !== r.fechado) { aviso('O fim não pode ser depois de agora.'); return; }
    if (fechado !== null && fechado < aberto) { aviso('O fim precisa ser depois do começo.'); return; }
    const teto = fechado === null ? t : fechado, fora = ps.find((p) => (p.x.nova || p.em !== p.x.ms) && (Math.floor(p.em / MIN) < Math.floor(aberto / MIN) || p.em > teto + MIN)); if (fora) { aviso('O uns 2 das ' + M.fmtHora(fora.em) + ' tá fora do começo e do fim.'); return; }
    const muda = {}, pausas = {}, mais = []; if (aberto !== r.aberto) muda.aberto = aberto; if (fechado !== null && fechado !== r.fechado) muda.fechado = fechado;
    ps.forEach((p) => { const em = Math.max(aberto, Math.min(teto, p.em)); if (p.x.nova) mais.push(em); else if (em !== p.x.ms) pausas[p.x.id] = em; });
    if (Object.keys(pausas).length) muda.pausas = pausas; if (mais.length) muda.mais = mais; if (R.menos.length) muda.menos = R.menos;
    V.corrigir = null; V.regR = null; document.activeElement.blur(); V.verRegistros = false;
    if (nv) { const bid = 'b' + Date.now().toString(36), dn = rgDiaFala(R.l[0].d); agir('Pendurado ' + dn + '.', 'Desfazer', () => { emitir('baseado.aberto', { bid }); emitir('baseado.corrigido', Object.assign({ bid }, muda)); }); return; }
    if (Object.keys(muda).length) agir('Registro corrigido.', 'Desfazer', () => emitir('baseado.corrigido', Object.assign({ bid: r.bid }, muda))); else render(true);
    return;
  }
  if (tipo === 'hoje') {
    const pid = V.editHoje, p = M.passosDoDia(S.eventos, t).find((x) => x.id === pid); if (!p) return;
    const muda = {}, dur = Math.min(60, parseInt(val('hj-dur'), 10)), hora = val('hj-hora'), passo = val('hj-passo');
    if (dur && dur !== p.dur) muda.dur = Math.max(1, Math.min(240, dur));
    if (hora && hora !== hhmm(p.ms)) muda.hora = hora;
    if (passo && passo !== p.passo) muda.passo = passo;
    V.editHoje = null; document.activeElement.blur();
    if (!Object.keys(muda).length) { render(true); return; }
    agir('Só hoje: ' + p.titulo + (muda.dur ? ' em ' + muda.dur + ' min' : '') + (muda.hora ? ' às ' + muda.hora.replace(':', 'h') : '') + '.', 'Desfazer', () => emitir('passo.hoje', { dia: M.chaveDia(t), pid, muda }));
  } else if (tipo === 'kitExtra') {
    const item = val('kx-item'), kit = V.kitExtra; if (!item || !kit) return;
    V.kitExtra = null; document.activeElement.blur();
    agir(item + ' entra só hoje no ' + S.cfg.kits[kit].nome + '.', 'Desfazer', () => emitir('kit.extra', { dia: M.chaveDia(t), kit, item, on: true }));
  } else if (tipo === 'etapa') {
    const h = hzBy(V.editEtapa.h), lista = etapasCfg(h), nova = V.editEtapa.e === 'nova';
    const d = $('et-modo').value === 'sem' ? null : -Math.max(0, Math.min(365, parseInt(val('et-dias'), 10) || 0));
    if (nova) lista.push({ e: uid('e'), t: val('et-nome') || 'Etapa', d });
    else { const e = lista.find((x) => x.e === V.editEtapa.e); if (e) { e.t = val('et-nome') || e.t; e.d = d; } }
    // ordem: primeiro "enquanto não tem data", depois de longe pra perto
    lista.sort((a, b) => (a.d === null ? -999 : a.d) - (b.d === null ? -999 : b.d));
    V.editEtapa = null; document.activeElement.blur(); salvarCfg(); voltaCfg(nova ? 'Etapa criada.' : 'Etapa salva.');
  } else if (tipo === 'jaVolto') {
    const nota = val('jvNota'), pid = V.jaVolto; if (!nota || !pid) return;
    V.jaVolto = null; document.activeElement.blur(); emitir('passo.pausado', { pid, nota }); aviso('Guardado. Na volta, tá aqui.');
  } else if (tipo === 'noite') {
    const texto = val('noiteTexto'); if (!texto || !V.noite) return;
    const r = M.lerCaptura(texto, t); r.prazo = M.inicioDoDia(t) + DIA;
    V.noite.capturas.push(r.titulo); emitir('captura.criada', Object.assign({ cid: uid('c') }, r));
    setTimeout(() => { const c = $('noiteTexto'); if (c) c.focus(); }, 0);
  } else if (tipo === 'captura') {
    V.capTexto = val('capTexto') || V.capTexto; salvarMais();
  } else if (tipo === 'missao') {
    const nova = V.editMissao === 'nova', meta = Math.max(1, Math.min(28, parseInt(val('mi-meta'), 10) || 4)), janela = V.missaoJanela || (nova ? 'semana' : (S.cfg.missoes.find((m) => m.id === V.editMissao) || {}).janela);
    const nome = val('mi-nome'); if (!nome) return;
    const pids = [...document.querySelectorAll('input[name=mi-t]:checked')].flatMap((x) => x.value.split(',')), dona = S.cfg.passos.concat(S.cfg.ancoras || []).find((x) => x.id === pids[0]);
    mudarCfg(nova ? 'Novelo no cesto.' : 'Meta salva.', () => {
      if (nova) S.cfg.missoes.push({ id: 'm' + Date.now().toString(36), nome, area: dona ? dona.area : 'pessoal', conta: { pids }, janela, meta });
      else { const m = S.cfg.missoes.find((x) => x.id === V.editMissao); const lista = new Set(metaTarefas().flatMap((x) => x.ids)); Object.assign(m, { nome, meta, janela, pausada: $('mi-pausa').checked, conta: { pids: pids.concat(((m.conta || {}).pids || []).filter((id) => !lista.has(id))) } }); if (dona) m.area = dona.area; }
    });
    V.editMissao = null; V.missaoJanela = null; V.preMissao = null; document.activeElement.blur(); render(true);
  } else if (tipo === 'ficha') {
    const src = fichaFonte(); if (!src) return; if (V.ed && !V.ed.mexeu) { V.editar = null; V.editarAnc = null; V.editCap = null; V.prePasso = null; V.preAnc = null; document.activeElement.blur(); render(true); return; } // nada mudou: só fecha
    const P = pdP(); if (salvarFicha(src, (P.emo ? P.emo + ' ' : '') + P.titulo)) vibrar([8, 30, 12]);
  } else if (tipo === 'passo') {
    const antes = JSON.parse(JSON.stringify(S.cfg));
    const novo = V.editar === 'novo', modelo = S.cfg.modeloDoDia[V.dia === null ? M.diaSemana(t) : V.dia];
    const p = novo ? Object.assign({ id: uid('p'), modelos: [modelo] }, V.prePasso && V.prePasso.etiquetas ? { etiquetas: V.prePasso.etiquetas.slice() } : {}, V.prePasso && V.prePasso.bloco ? { bloco: V.prePasso.bloco } : {}) : S.cfg.passos.find((x) => x.id === V.editar);
    p.titulo = val('ed-titulo') || 'Sem nome'; p.porque = val('ed-porque'); p.passo = val('ed-passo') || '';
    if (!p.rel) p.hora = val('ed-hora') || '20:00';
    if ($('ed-bloco')) p.bloco = $('ed-bloco').value;
    { const r = document.querySelector('input[name=ed-rep]:checked'), modo = r ? r.value : 'modelo'; delete p.dias; delete p.data;
      if (modo === 'dias') { const ds = [...document.querySelectorAll('input[name=ed-dia]:checked')].map((x) => +x.value).sort(); p.dias = ds.length ? ds : [M.diaSemana(t)]; }
      else if (modo === 'uma') { const v = val('ed-data'); if (v) p.data = new Date(+v.slice(0, 4), +v.slice(5, 7) - 1, +v.slice(8, 10)).getTime(); }
      V.edRep = null; V.edDias = null; } p.dur = Math.min(60, Math.max(1, +val('ed-dur') || 15)); /* atividade cabe em até 60 min */ { const ar = document.querySelector('input[name=ed-area]:checked'); if (ar) p.area = ar.value; lerKits(p, 'ed-kit'); } p.par = val('ed-par'); p.essencial = $('ed-ess').checked; p.ativo = $('ed-ativo').checked;
    if (novo) S.cfg.passos.push(p);
    { const marcadas = [...document.querySelectorAll('input[name=ed-meta]')]; // liga e desliga as metas marcadas
      marcadas.forEach((x) => { const m = S.cfg.missoes.find((y) => y.id === x.value); if (!m) return; m.conta = m.conta || {}; const pids = m.conta.pids || [];
        if (x.checked && !M.metasDoPasso(p.id).some((y) => y.id === m.id)) m.conta.pids = pids.concat([p.id]);
        if (!x.checked) { m.conta.pids = pids.filter((id) => id !== p.id); if (m.conta.etiqueta && p.etiquetas) { p.etiquetas = p.etiquetas.filter((e) => e !== m.conta.etiqueta); if (!p.etiquetas.length) delete p.etiquetas; } } }); }
    V.editar = null; document.activeElement.blur(); salvarCfg();
    desfazivel(novo ? 'Passo criado.' : 'Salvo na rotina.', () => { S.cfg = antes; salvarCfg(); });
  } else if (tipo === 'ancora') {
    const nova = V.editarAnc === 'nova', nome = val('nv-nome'); if (!nome) return;
    const dias = [...document.querySelectorAll('input[name=nv-dia]:checked')].map((x) => +x.value);
    if (!dias.length) { aviso('Escolhe pelo menos um dia.'); return; }
    const a = nova ? { id: uid('a') } : S.cfg.ancoras.find((x) => x.id === V.editarAnc);
    if (nova || a.nome !== nome) { const curto = nome[0].toLowerCase() + nome.slice(1); a.curto = curto; a.depois = 'de ' + curto; }
    a.nome = nome; a.hora = val('nv-hora') || '08:00'; if ($('nv-bloco')) a.bloco = $('nv-bloco').value; a.dur = Math.max(5, +val('nv-dur') || 30); a.dias = dias.sort(); { const ar = document.querySelector('input[name=nv-area]:checked'); if (ar) a.area = ar.value; }
    a.desloc = Math.max(0, +val('nv-desloc') || 0); lerKits(a, 'nv-kit');
    if ($('nv-tem-volta').checked) {
      const vd = [...document.querySelectorAll('input[name=nv-vdia]:checked')].map((x) => +x.value).filter((d) => dias.includes(d));
      const fim = M.hm(a.hora) + a.dur + 240, hpad = String(Math.min(23, Math.floor(fim / 60))).padStart(2, '0') + ':' + String(fim % 60).padStart(2, '0');
      a.volta = { nome: val('nv-vnome') || nomeVolta(nome), hora: val('nv-vhora') || hpad, dur: Math.max(5, +val('nv-vdur') || 20), dias: (vd.length ? vd : dias).sort(), outro: val('nv-voutro'), bloco: $('nv-vbloco') ? $('nv-vbloco').value : undefined };
      a.janela = !!($('nv-janela') && $('nv-janela').checked);
    } else if (periodoToque(a)) { delete a.formato; delete a.inicio; delete a.fim; // virou Simples
    } else if (a.volta) {
      S.cfg.passos.forEach((p) => { if (p.rel && p.rel.a === a.id + '-volta') { const m = M.hm(a.volta.hora) + p.rel.min; p.hora = String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'); delete p.rel; } });
      delete a.volta;
    }
    if (nova) S.cfg.ancoras.push(a);
    V.editarAnc = null; V.preAnc = null; document.activeElement.blur(); salvarCfg(); voltaCfg(nova ? 'Tarefa com hora fixa criada.' : 'Salvo.');
  } else if (tipo === 'editarCap') {
    const d = $('ec-data'), qd = document.querySelector('.ec-quando'), semData = (qd && qd.hidden) || !d.value;
    const prazo = semData ? null : new Date(+d.value.slice(0, 4), +d.value.slice(5, 7) - 1, +d.value.slice(8, 10)).getTime();
    const cid = V.editCap; V.editCap = null; document.activeElement.blur();
    const hora = prazo === null ? null : val('ec-hora') || null, dias = prazo === null ? null : Math.round((prazo - M.inicioDoDia(t)) / DIA);
    agir(prazo === null ? 'Salvo. Fica no cesto.' : hora && dias === 0 ? 'Salvo. Hoje às ' + hora.replace(':', 'h') + '.' : (() => { const c0 = M.capturas(S.eventos).find((x) => x.cid === cid), an = c0 && c0.ate ? 2 : 0; return dias <= an ? 'Salvo. Já tá no teu quadro.' : 'Salvo. Aparece dia ' + dataBr(prazo - an * DIA) + '.'; })(), 'Desfazer',
      () => emitir('captura.editada', { cid, titulo: val('ec-titulo') || 'Sem nome', area: $('ec-area').value, prazo, hora }));
  } else if (tipo === 'atrito') {
    const txt = val('atr-txt'); if (!txt) return; const ag = M.agoraEProximo(S.eventos, t).agora; V.atrito = false; document.activeElement.blur();
    agir('anotado. valeu', 'Desfazer', () => emitir('atrito.anotado', { texto: txt, tela: S.aba, onde: ag ? ag.titulo : null }));
  } else if (tipo === 'kitEd') {
    const r = V.kitRasc, nome = val('ke-nome'); if (!nome || !r) return; const pend = val('ke-item'); if (pend) r.itens.push(pend);
    const novo = V.kitEd === 'novo', id = novo ? 'k' + Date.now().toString(36) : V.kitEd; V.kitEd = null; V.kitRasc = null; document.activeElement.blur();
    mudarCfg(novo ? nome + ' criado.' : 'Kit salvo.', () => { S.cfg.kits[id] = Object.assign({}, S.cfg.kits[id] || {}, { nome, area: r.area, itens: r.itens.slice() }); });
  } else if (tipo === 'timer') {
    const novo = V.editTimer === 'novo', p = { nome: val('tm-nome') || 'Timer', min: Math.max(1, Math.min(600, parseInt(val('tm-min'), 10) || 10)), tipo: $('tm-tipo').value };
    if (novo) S.cfg.timersProntos.push(p); else S.cfg.timersProntos[+V.editTimer] = p;
    V.editTimer = null; document.activeElement.blur(); salvarCfg(); voltaCfg(novo ? p.nome + ' entrou na lista.' : 'Timer salvo.');
  } else if (tipo === 'bloco') {
    const id = f.dataset.v, nome = val('bl-nome'); if (!nome) return;
    const bs = S.cfg.blocos = (S.cfg.blocos || []).slice();
    const hm2 = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'), fimH = (b) => M.hm(b.ate === '24:00' ? '23:59' : b.ate);
    const vIni = val('bl-ini'), vFim = val('bl-fim');
    if (id === 'novo') { // entra na ordem depois do bloco escolhido; com "Começa às", corta o bloco onde cai
      let i = Math.max(0, bs.findIndex((x) => x.id === val('bl-depois'))); const nv = { id: 'b' + Date.now().toString(36), nome, ate: '' };
      if (vIni) { const k = bs.findIndex((b) => M.hm(vIni) < fimH(b)); if (k >= 0) i = k; }
      const a = bs[i], prox = bs[i + 1], ini0 = i > 0 ? fimH(bs[i - 1]) : M.hm(iniDia());
      const corte = vIni ? M.hm(vIni) : prox ? Math.round((ini0 + fimH(a)) / 2) : Math.min(22 * 60, ini0 + 180);
      const fimA = a.ate; nv.ate = vFim && M.hm(vFim) > corte ? vFim : a.ate; a.ate = hm2(corte); bs.splice(i + 1, 0, nv);
      if (M.hm(nv.ate) < fimH({ ate: fimA })) bs.splice(i + 2, 0, { id: 'b' + (Date.now() + 1).toString(36), nome: a.nome, ate: fimA }); // micro-rotina no meio: o bloco de fora continua depois dela
    } else { const i = bs.findIndex((x) => x.id === id), b = bs[i]; if (b) { b.nome = nome;
      if (vIni) { if (i > 0) bs[i - 1].ate = vIni; else S.cfg.inicioDia = vIni; }
      if (vFim) b.ate = vFim; } }
    bs.forEach((b, i) => { if (i && fimH(b) < fimH(bs[i - 1])) b.ate = bs[i - 1].ate; }); // colados e em ordem
    V.editBloco = null; document.activeElement.blur(); salvarCfg(); voltaCfg('Bloco ' + nome + ' salvo.');
  } else if (tipo === 'checkNovo') {
    const n = val('ckNovo'), pid = f.dataset.p, ps = S.cfg.passos.find((x) => x.id === pid); if (!n || !ps) return;
    if (!ps.kit) { ps.kit = 'chk-' + pid; S.cfg.kits[ps.kit] = { nome: ps.titulo, area: ps.area, itens: [] }; }
    S.cfg.kits[ps.kit].itens.push(n); V.novoCheck = null; document.activeElement.blur(); salvarCfg(); voltaCfg(n + ' entrou no check de ' + ps.titulo + '.');
  } else if (tipo === 'kitNovo') { const n = val('kitNovo'); if (n) { S.cfg.kits[S.kit].itens.push(n); document.activeElement.blur(); salvarCfg(); voltaCfg(n + ' entrou no kit.'); } }
  else if (tipo === 'evento') {
    const nome = val('ev-nome'), d = val('ev-data'); if (!nome) return;
    S.cfg.horizonte.push({ id: uid('h'), nome, data: d ? new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)).getTime() : null, tipo: V.evTipo || 'evento', area: { saude: 'metas', casa: 'casa', entrega: 'projetos' }[V.evTipo] || 'familia' });
    // Viagem, consulta e festa já nascem com o kit de saída (a etapa de separar vira o kit).
    M.kitDoEvento(S.cfg, S.cfg.horizonte[S.cfg.horizonte.length - 1]);
    V.evTipo = null;
    V.novoEvento = false; document.activeElement.blur(); salvarCfg(); voltaCfg(nome + ' entrou no Planejamento.');
  } else if (tipo === 'projeto') { const nome = val('np-nome'); if (nome) { S.cfg.projetos.push({ id: uid('pj'), nome, proximo: '', meta: 0, unidade: 'blocos', feitosAntes: 0, blocos: [] }); V.novoProjeto = false; document.activeElement.blur(); salvarCfg(); voltaCfg('Projeto criado.'); } }
  else if (tipo === 'area') {
    areaGuardaCampos(); const r = V.areaRasc || {}, nome = (r.nome || '').trim(); if (!nome) { aviso('Dá um nome pra área.'); return; }
    const nova = V.areaEd === 'nova', id = nova ? (nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'area') : V.areaEd;
    const idOk = nova && S.cfg.areas.some((x) => x.id === id) ? id + '-' + uidMais('') : id;
    V.areaEd = null; V.areaRasc = null;
    mudarCfg(nova ? 'Área criada: ' + nome + '.' : 'Área salva.', () => { let a = nova ? null : areaDe(idOk); if (!a) { a = { id: idOk, nome, cor: corLivre() }; S.cfg.areas.push(a); }
      a.nome = nome; if (r.cor) a.cor = r.cor; if (r.icone !== undefined) { if (r.icone) a.icone = r.icone; else delete a.icone; } if (r.trabalho) a.trabalho = true; else delete a.trabalho; });
    return;
  }
  else if (tipo === 'bilhete') {
    const E = V.lemEd, l = E && (S.cfg.lembretes || []).find((x) => x.id === E.id); if (!l) return; document.activeElement.blur(); if (!E.mexeu) { V.lemFolha = null; render(true); return; }
    const emo = lemEmoDe(E.emo, E.texto), texto = comEmoji(emo, E.texto); if (!tiraEmoji(texto) || (E.modo === 'semana' && !E.dias.length)) return; E.salvou = true; V.lemFolha = null; vibrar([8, 30, 12]);
    mudarCfg('Bilhete mudado: ' + semEmo(texto) + '.', () => { l.texto = texto; lemPoeNo(l, E); }); V.janCache = null;
  }
  else if (tipo === 'comp') {
    const nome = val('cp-nome'); if (!nome) return;
    const dia = V.dia === null ? M.diaSemana(t) : V.dia;
    S.cfg.compromissos.push({ id: uid('cp'), nome, dias: [dia], hora: val('cp-hora') || '10:00', dur: +val('cp-dur') || 60, area: 'trabalho' });
    document.activeElement.blur(); salvarCfg(); voltaCfg(nome + ' entrou na agenda.');
  }
});
document.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') { if (emojisFecha()) return; if (V.pilha && !V.item) { V.pilha = null; render(true); return; } if (perguntaAberta()) { V.resp = null; render(true); return; } V.bilhetes = false; if (V.recolhe) { V.recolhe = null; render(true); return; } if (V.troca) { V.troca = null; render(true); return; } if (V.reparo) { V.reparo = null; render(true); return; } if (V.rotFolha) { const f = document.querySelector('.rt-folha'); if (f) f.parentElement.click(); return; } V.lemFolha = null; V.ativasFolha = false; V.avisoFim = null; V.avisoHora = null; V.areaEd = null; V.areaRasc = null; V.captura = false; V.editar = null; V.editarAnc = null; V.exc = null; V.editCap = null; V.editTimer = null; V.kitFolha = null; V.noite = null; V.jaVolto = null; V.editEtapa = null; V.editEvento = null; V.editHoje = null; V.kitExtra = null; V.verDia = false; V.timerVivo = null; V.verRegistros = false; V.regMeta = null; V.corrigir = null; V.ciclo = null; V.editProjeto = null; V.editMissao = null; V.capVirar = null; V.pausa = null; if (V.item) { const y = V.item.y; V.item = null; setTimeout(() => window.scrollTo(0, y), 0); } render(true); } });

if (S.pronto) passivo('app.aberto', {}); // uma vez por abertura real da página
// ---------- Alarme do timer: som, vibração e tela acesa ----------
// O navegador só libera som depois de um toque: destrava no primeiro. O som é feito na hora (sem arquivo), então vale sem internet.
let som = null, travaTela = null, travaNao = false; const ALARME = { k: '', n: 0 };
const destravaSom = () => { try { const A = window.AudioContext || window.webkitAudioContext; if (!som && A) som = new A(); if (som && som.state !== 'running') som.resume().catch(() => {}); } catch (e) {} };
['pointerdown', 'click', 'keydown'].forEach((ev) => window.addEventListener(ev, destravaSom, true));
function bipe(tipo) {
  if (!som) return; if (som.state !== 'running') { som.resume().catch(() => {}); return; }
  const notas = tipo === 'cozinha' ? [[880, 0], [1175, 0.18], [880, 0.36], [1175, 0.54]] : [[660, 0], [880, 0.22]], forca = tipo === 'cozinha' ? 0.5 : 0.28;
  notas.forEach(([hz, em]) => { const o = som.createOscillator(), g = som.createGain(), t0 = som.currentTime + em; o.type = 'triangle'; o.frequency.value = hz;
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(forca, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.16); o.connect(g).connect(som.destination); o.start(t0); o.stop(t0 + 0.18); });
}
// Fogo: toca até o Tirei (na primeira hora). Máquina: três vezes. Pausa: uma. Roda separado do desenho da tela, pra tocar mesmo com uma ficha aberta.
function alarmeDoTimer() {
  const t = agora(), ts = S.pronto ? M.timers(S.eventos, t) : [], x = ts.filter((y) => y.acabou)[0] || null;
  segurarTela(ts.some((y) => y.tipo === 'cozinha' && !y.pausado && t < y.fim + 60 * MIN));
  const k = x ? x.tid + '|' + x.fim : ''; if (k !== ALARME.k) { ALARME.k = k; ALARME.n = 0; }
  const vezes = !x ? 0 : x.tipo === 'cozinha' ? (t < x.fim + 60 * MIN ? Infinity : 1) : x.tipo === 'maquina' ? 3 : 1;
  if (x && ALARME.n < vezes * 2) { if (ALARME.n % 2 === 0) { bipe(x.tipo); vibrar(x.tipo === 'cozinha' ? [300, 120, 300, 120, 500] : [200, 100, 200]); } document.body.dataset.toca = x.tipo; } else delete document.body.dataset.toca;
  ALARME.n++;
  // Ficha aberta (a tela não se redesenha pra não perder o que tu tá escrevendo): o alarme aparece numa faixa em cima, com o Tirei.
  const coberto = x && !document.querySelector('#camada [data-a=tirar]'); let f = document.getElementById('alarme-topo');
  if (!coberto) { if (f) f.remove(); return; }
  if (!f) { f = document.createElement('div'); f.id = 'alarme-topo'; f.className = 'nv-fogo'; f.setAttribute('role', 'alert'); document.body.appendChild(f); }
  if (f.dataset.k !== k) { f.dataset.k = k; f.innerHTML = `<span class="nv-fogo-ponto" aria-hidden="true"></span><span class="nv-fogo-nome">${esc(x.nome)} pronto</span><button type="button" class="nv-btn nv-btn-secundario">${x.tipo === 'cozinha' ? 'Tirei' : 'Ok'}</button>`;
    f.querySelector('button').onclick = (ev) => { ev.stopPropagation(); S.eventos.push(M.evento('timer.tirado', agora(), { tid: x.tid })); salvar(); alarmeDoTimer(); }; }
}
function segurarTela(precisa) { // com timer de fogo ligado, a tela não apaga: apagada, o navegador para e o alarme não toca
  if (cel()) return; // no app, quem toca o timer é o celular, até com a tela apagada
  try { if (precisa && !document.hidden && !travaTela && !travaNao && navigator.wakeLock) { travaNao = true; navigator.wakeLock.request('screen').then((w) => { travaTela = w; travaNao = false; w.addEventListener('release', () => { travaTela = null; }); }).catch(() => { setTimeout(() => { travaNao = false; }, 60000); }); }
    else if (!precisa && travaTela) { const w = travaTela; travaTela = null; w.release().catch(() => {}); } } catch (e) {}
}
// ---------- O fio no celular (109) ----------
// Dentro do app do Android existe window.FioApp. A tela manda pra ele a lista do que toca (avisos.js) a cada gravação, e recebe de volta
// o que foi respondido pelo aviso (Fiz, +10 min, Cheguei…), com a hora do toque. Quem decide e grava é sempre daqui. No navegador nada disso roda.
function cel() { return window.FioApp || null; }
const celVale = () => !!cel() && !!S && S.pronto && !S.modoTeste && S.relogio.verdade;
// Reuniões (126): o celular lê a agenda e entrega aqui. Ficam só na memória: nome de reunião não vai pra evento, nem pra cópia. No modo discreto, nem aparece.
// Chave do nome (128): um número que sai do nome da reunião e não volta pra ele. É por ela que o emoji escolhido e o "da última vez" valem toda semana, sem guardar o nome.
const reuChave = (n) => { let h = 5381; for (const c of semAcento(semEmo(tiraEmoji(n || ''))).replace(/[^a-z0-9]+/g, ' ').trim()) h = (h * 33 + c.charCodeAt(0)) | 0; return 'r' + (h >>> 0).toString(36); };
function celAgenda() { if (!cel() || !cel().agenda) return; let l = []; try { l = JSON.parse(cel().agenda() || '[]'); } catch (e) { return; } const tem = (id) => (S.cfg.areas || []).some((a) => a.id === id);
  M.reunioes(l.map((r) => { const n = S.discreto ? 'Reunião' : semEmo(tiraEmoji(r.n || '')) || 'Reunião', k = reuChave(r.n), e = S.discreto ? '🗣️' : (S.cfg.reuEmo || {})[k] || pegaEmoji(r.n || '') || (r.t ? '🧑🏻‍💻' : '🗣️'); return { k, q: S.discreto ? [] : (r.q || []).map(String), qn: r.qn || (r.q || []).length, id: r.id, em: r.em, ate: r.ate, n: e + ' ' + n, e, l: S.discreto ? '' : r.l || '', b: r.b || 'Ver na agenda', area: r.t && tem('trabalho') ? 'trabalho' : tem('pessoal') ? 'pessoal' : ((S.cfg.areas || [])[0] || {}).id || 'pessoal' }; })); CFG_VER++; V.janCache = null; } // CFG_VER: o dia guardado do minuto não vale mais
const reuNao = () => new Set(M.validos(S.eventos).filter((e) => e.t === 'passo.deixado' && String(e.pid).startsWith('ag-')).map((e) => e.pid));
const reuHora = (p, t) => { const r = p.reuniao, h = M.chaveDia(p.ms) !== M.chaveDia(t), tx = 'das ' + hFala(p.ms) + ' às ' + hFala(r.ate); return (h ? M.NOME_DIA[new Date(p.ms).getDay()].toLowerCase() + ', ' + dataBr(p.ms) + ' · ' + tx : t >= r.ate ? 'foi ' + tx : t >= p.ms ? 'rolando até ' + hFala(r.ate) : tx) + ((e) => { const k = e ? M.ficou(S.eventos, p.id, e.em) : 0; return k >= MIN ? ' · fiquei ' + minTxt(k) : ''; })(p.estado === 'feito' ? M.validos(S.eventos).filter((x) => x.t === 'passo.feito' && x.pid === p.id).pop() : null) + (r.l ? ' · ' + r.l : ''); }, reuLapis = (p) => { const n = reuNotas(p.id).length; return n ? ' · ✎ ' + n : ''; };
// O que ele anotou nela. É texto dele: vai pra evento e pra cópia. O nome da reunião e as pessoas, não.
function reuNotas(pid) { const v = M.validos(S.eventos), fora = new Set(v.filter((e) => e.t === 'nota.tirada').map((e) => e.nid)), virou = new Map(v.filter((e) => e.t === 'nota.virou').map((e) => [e.nid, e.cid])); return v.filter((e) => e.t === 'nota.criada' && e.pid === pid && !fora.has(e.nid)).map((e) => ({ nid: e.nid, tx: e.tx, em: e.em, virou: virou.get(e.nid) || null })); }
function reuUltima(p) { const ms = (id) => +String(id).split('-').pop(), l = M.validos(S.eventos).filter((e) => e.t === 'nota.criada' && e.k === p.reuniao.k && ms(e.pid) < p.ms), ult = l.length ? l.reduce((a, b) => (ms(b.pid) > ms(a.pid) ? b : a)).pid : null; return ult ? reuNotas(ult).slice(0, 3) : []; } // reunião que se repete: o que ficou da vez passada
const reuMais = (p) => { const n = p.pilha ? p.pilha.length - 1 : 0; return n ? `<button type="button" class="link pl-mais" data-a="pilhaAbre" data-v="${p.ms}">+${n} na mesma hora</button>` : ''; };
const minTxt = (ms) => { const m = Math.max(1, Math.round(ms / MIN)); return m < 60 ? m + ' min' : Math.floor(m / 60) + 'h' + (m % 60 ? String(m % 60).padStart(2, '0') : ''); }, corta1 = (s, n) => (s.length > n ? s.slice(0, n - 1).trim() + '…' : s);
// Uma reunião por vez: entrou numa, a outra para o relógio e espera.
function reuPausa(menos, em) { M.ativas(S.eventos, em || agora()).filter((a) => a.reu && !a.pausada && a.pid !== menos).forEach((a) => emitir('passo.pausado', { pid: a.pid, nota: '' }, em)); }
// Esqueceu do Saí: meia hora depois do fim, fecha sozinha na hora marcada. Não conta a tarde inteira.
function reuFecha(t) { if (!M.reunioes().length) return; const v = M.validos(S.eventos), ini = v.filter((e) => e.t === 'passo.comecou' && String(e.pid).startsWith('ag-') && e.em > t - 8 * DIA); if (!ini.length) return; const fim = new Set(v.filter((e) => e.t === 'passo.feito' || e.t === 'passo.deixado').map((e) => e.pid));
  [...new Set(ini.map((e) => e.pid))].filter((id) => !fim.has(id)).forEach((id) => { const r = M.reunioes().find((x) => x.id === id); if (!r) return; const f = M.fimDaReu(r, v); if (t >= f + 30 * MIN) emitir('passo.feito', { pid: id, area: r.area, dur: Math.round((r.ate - r.em) / MIN), auto: true }, f); }); }
function reuAcoes(p, t, G, q, linha, Z) { const r = p.reuniao, foi = t >= r.ate, comecou = t >= p.ms, hoje = M.chaveDia(p.ms) === M.chaveDia(t), fui = Z('fiz', ` data-em="${foi ? p.ms : t}"`), lk = (tx, a) => `<button type="button" class="link" ${a}>${tx}</button>`, mais = reuMais(p);
  // Fui (127): dizer que foi é direito, não cobrança. Sem resposta ela fica com cor e sem visto, e o fio não pergunta.
  if (p.estado === 'feito') return (V.reuPerg === p.id ? `<button type="button" class="reu-perg" data-a="reuPerg" data-p="${esc(p.id)}">ficou alguma coisa pra ti?</button>` : '') + `<div class="links-feito">${lk('não fui', Z('naoVou'))}${lk('tirar o visto', Z('limpa'))}</div>` + mais;
  // Tô nela (134): entrar é o meio que faltava. Conta igual a qualquer ativa; o Fui fica pra quem não abriu o relógio.
  const at = p.estado === 'pendente' ? M.ativas(S.eventos, t).find((x) => x.pid === p.id) : null, perto = hoje && t >= p.ms - 20 * MIN, pid = esc(p.id);
  if (at) { const ou = M.passosDoDia(S.eventos, t).filter((x) => x.reuniao && x.id !== p.id && x.estado === 'pendente' && x.ms <= t && t < x.reuniao.ate && x.ms !== p.ms && !M.ativas(S.eventos, t).some((y) => y.pid === x.id))[0]; const sai = Z('fiz', ` data-em="${t}"`);
    return (at.pausada ? G('Retomar', `data-a="retomarTarefa" data-p="${pid}"`) : G('Saí · ' + minTxt(at.decorrido), sai)) + linha([at.pausada ? q('Saí', sai) : q('Já volto', `data-a="jaVolto" data-p="${pid}"`), q('Não fui', Z('naoVou'))]) + (ou ? `<button type="button" class="link pl-mais reu-outra" data-a="deckVer" data-v="${esc(ou.id)}">já começou: ${esc(corta1(semEmo(tiraEmoji(ou.titulo)), 28))} ›</button>` : '') + mais; }
  if (p.estado === 'deixado') return `<div class="links-feito">${perto && !foi ? lk('tô nela, sim', `data-a="reuTo" data-p="${pid}"`) : comecou ? lk('fui, sim', fui) : lk('vou sim', Z('limpa'))}</div>` + mais;
  if (foi) return G('Fui', fui) + linha([q('Não fui', Z('naoVou'))]) + mais;
  // Entrar é no computador (136, 14h49): aqui o botão é sempre Tô nela, e o link mora no verso.
  return (perto ? G('Tô nela', `data-a="reuTo" data-p="${pid}"`) : '') + linha([q('Não vou', Z('naoVou'))]) + mais; }
// O verso da reunião (128): quem vai e o que ele anotar. A frente fica igual; quem não vira a foto não vê nada a mais.
const reuNomes = (q, n) => { const l = q.slice(0, 3); return l.join(', ').replace(/, ([^,]*)$/, n > 3 ? ', $1' : ' e $1') + (n > 3 ? ' e mais ' + (n - 3) : ''); };
function vReuVerso(p, t) { const r = p.reuniao, l = reuNotas(p.id), ant = reuUltima(p), cor = (n) => PALETA[[...n].reduce((h, c) => h + c.charCodeAt(0), 0) % PALETA.length][0], nome = (n) => esc(n.split(' ')[0]);
  return `<div class="verso reu-verso"><h2 class="nv-card-titulo u-bloco u-mt-0 u-mr-0 u-mb-1 u-ml-0">${esc(p.titulo)}</h2><p class="verso-quando">${esc(reuHora(p, t))}</p>
    ${r.q.length ? `<span class="nv-rotulo">${t >= r.ate ? 'quem tava' : 'quem vai'}</span><div class="reu-quem"><span class="reu-bolas" aria-hidden="true">${r.q.slice(0, 3).map((n) => `<i style="background:var(--cor-${cor(n)})">${esc((n[0] || '·').toUpperCase())}</i>`).join('')}</span><span>${esc(reuNomes(r.q.map((n) => n.split(' ')[0]), r.qn))}</span></div>` : ''}
    ${ant.length ? `<span class="nv-rotulo">da última vez</span><ul class="reu-ant">${ant.map((n) => `<li>${esc(n.tx)}</li>`).join('')}</ul>` : ''}
    <span class="nv-rotulo">anota aí</span>${l.length ? `<ul class="reu-notas">${l.map((n) => `<li><button type="button" class="reu-tx" data-a="notaToca" data-v="${esc(n.nid)}" aria-expanded="${V.notaAb === n.nid}">${esc(n.tx)}</button>${V.notaAb === n.nid ? `<button type="button" class="link reu-tira" data-a="notaTira" data-v="${esc(n.nid)}">tirar</button>` : n.virou ? '<b class="reu-ok">✓ no cesto</b>' : `<button type="button" class="reu-vira" data-a="notaVira" data-v="${esc(n.nid)}">vira tarefa</button>`}</li>`).join('')}</ul>` : ''}
    <form class="reu-form" data-form="reuNota" data-p="${esc(p.id)}" data-k="${esc(r.k)}"><label class="sr" for="reuNota">Anotar nessa reunião</label><input class="campo" id="reuNota" autocomplete="off" autocapitalize="sentences" enterkeyhint="done" maxlength="200" placeholder="${l.length ? 'mais alguma?' : 'o que não dá pra esquecer?'}"></form>${M.chaveDia(p.ms) >= M.chaveDia(t) && t < r.ate ? `<button type="button" class="link reu-link" data-a="reuEntra" data-v="${esc(p.id)}">${{ Entrar: 'abrir a reunião', 'Abrir o Teams': 'abrir o Teams' }[r.b] || 'ver na agenda'}</button>` : ''}</div>`; }
// A pilha aberta (128): as da mesma hora em leque, com até que horas cada uma vai, que é o que ajuda a escolher.
function vPilha() { const t = agora(), ms = V.pilha.ms, hoje = M.chaveDia(ms) === M.chaveDia(t), l = M.passosDoDia(S.eventos, hoje ? t : M.inicioDoDia(ms) + 12 * M.HORA).filter((p) => p.reuniao && p.ms === ms).sort((a, b) => a.reuniao.ate - b.reuniao.ate); if (!l.length) { V.pilha = null; return ''; }
  const vivas = l.filter((p) => p.estado === 'pendente' && t < p.reuniao.ate), n = l.length, item = (p, i) => { const r = p.reuniao, foi = t >= r.ate, frente = !!p.pilha && vivas.length > 1, D = hoje ? '' : ` data-dia="${ms}"`, tom = p.estado === 'feito' ? 'is-ok' : p.estado === 'deixado' ? 'is-nao' : !foi && t < p.ms ? 'is-vem' : '', g = (i % 3) - (Math.min(3, n - i + (i % 3)) - 1) / 2;
    return `<div class="pl-item ${tom}" style="--i:${i};--g:${g.toFixed(1)}"><button type="button" class="pl-foto area-${esc(p.area)}" data-a="abrirItem" data-k="passo" data-id="${esc(p.id)}"${D} aria-label="${esc(tiraEmoji(p.titulo))}, até ${hFala(r.ate)}. Abrir"><i class="vr-prend" aria-hidden="true"></i><span class="vr-emo">${r.e}</span><small class="nv-num">até ${hFala(r.ate)}</small>${p.estado === 'feito' ? '<b class="vr-ok" aria-hidden="true">✓</b>' : ''}</button><span class="pl-nome">${esc(tiraEmoji(p.titulo))}</span>
      ${p.estado === 'feito' ? '<span class="pl-diz">fui</span>' : p.estado === 'deixado' ? `<span class="pl-diz">${foi ? 'não fui' : 'não vou'}</span>` : foi ? `<button type="button" class="pl-bt" data-a="pilhaFui" data-p="${esc(p.id)}"${D}>Fui</button>` : M.ativas(S.eventos, t).some((a) => a.pid === p.id && !a.pausada) ? '<span class="pl-diz is-frente">tô nela</span>' : frente ? '<span class="pl-diz is-frente">na frente</span>' : vivas.length > 1 ? `<button type="button" class="pl-bt" data-a="pilhaVou" data-p="${esc(p.id)}">vou nessa</button>` : '<span class="pl-diz"></span>'}</div>`; };
  const dica = vivas.length > 1 ? 'escolhe por qual tu começa. quando ela acabar, a outra vem pra frente.' : l.some((p) => p.estado === 'passou') ? 'foi em mais de uma? marca as que tu foi.' : '';
  return `<div class="veu nv-veu" data-a="pilhaFecha"><div class="folha nv-folha folha-rola pl-folha" role="dialog" aria-label="Reuniões das ${hFala(ms)}"><div class="entre"><span class="nv-rotulo">${hoje ? 'Hoje' : M.NOME_DIA[new Date(ms).getDay()]} · ${M.fmtHora(ms)}</span><button type="button" class="link" data-a="pilhaFecha">Fechar</button></div>
    <div class="pl-leque ${V.plNova ? 'pl-abrindo' : ''}" style="--n:${Math.min(3, n)}"><svg viewBox="0 0 412 40" preserveAspectRatio="none" aria-hidden="true">${Novelo.la('vem', 'M-8 10C90 30,320 30,420 10')}</svg>${l.map(item).join('')}</div>${dica ? `<p class="nv-fala muted u-m-0">${dica}</p>` : ''}</div></div>`; }
// Em Ajustes: de quais agendas eu leio, e os dois pedaços do fio que moram na tela inicial do celular.
function vCelAgenda() { if (!cel() || !cel().agendas) return ''; if (!V.agendas) try { V.agendas = JSON.parse(cel().agendas()); } catch (e) { V.agendas = {}; } const a = V.agendas, l = a.l || [], bt = (k, tx, ac) => `<button type="button" class="nv-btn nv-btn-secundario cel-bt" data-a="${ac || 'celPede'}" data-v="${k}">${tx}</button>`, ln = (n, sub, b) => `<div class="entre cel-linha"><span class="t-corpo">${n}<br><span class="t-legenda muted">${sub}</span></span>${b}</div>`;
  const dica = l.some((x) => x.ms) ? '' : ln('As do Teams', 'moram no Outlook. lá, em Configurações, abre Calendário, depois "Sincronizar calendários", e liga a conta do trabalho', a.outlook ? bt('outlook', 'Abrir') : '');
  return `<span class="nv-rotulo">Reuniões no fio</span><div class="bloco u-col u-gap-3 aj-agenda">${!a.pode ? ln('Agenda do celular', 'penduro tuas reuniões junto com o resto. eu só leio', bt('agenda', 'Liberar')) : (l.length ? l.map((x) => ln(esc(x.nome), esc(x.conta) + (x.on ? ' · ' + (x.n ? x.n === 1 ? '1 reunião nos próximos 7 dias' : x.n + ' reuniões nos próximos 7 dias' : 'nada nos próximos 7 dias') : ''), tog(!!x.on, 'agLiga', `data-v="${esc(x.id)}"`, x.nome))).join('') : '<p class="t-legenda muted u-m-0">não achei nenhuma agenda nesse celular.</p>')}${dica}
      <p class="t-legenda muted u-m-0">Ficam de fora: dia inteiro, recusada, cancelada e a marcada como livre. O nome delas não vai pra tua cópia.</p></div>
    ${a.widget ? `<span class="nv-rotulo">Na tela inicial</span><div class="bloco u-col u-gap-3 aj-widget">${ln('O fio do dia', 'o agora e o que vem, com o Fiz e o Anota aí', bt('varal', 'Pôr', 'celPoe'))}${ln('Anota aí', 'um toque e já tá escrevendo', bt('nota', 'Pôr', 'celPoe'))}</div>` : ''}`; }
function celPlano(ja) {
  if (!cel() || typeof V !== 'object') return; clearTimeout(celPlano.t); celPlano.t = 0; if (!ja) { celPlano.t = setTimeout(() => celPlano(true), 400); return; }
  if (!celVale()) return;
  try { const t = agora(), raiz = getComputedStyle(document.documentElement), cor = (a) => { const x = areaDe(a); return raiz.getPropertyValue('--cor-' + corOk(x ? x.cor : 'areia')).trim() || '#d8cfbd'; };
    const pl = FioAvisos.plano(M, S.eventos, S.cfg, t, { cor, hora: hFala, nome: (n) => semEmo(tiraEmoji(n || '')), temHora: temHoraDela, antigo: celVersao() > 0 && celVersao() < 38, feriado: (ms) => { const f = ferDia(ms); return f && f.pede ? { txt: (f.fac ? 'hoje é ' + f.nome : 'hoje é feriado') + '. deixo de folga?', ids: new Set(f.ids.trab.concat(f.ids.escola)) } : null; }, pers: () => ancorasComPeriodo().filter(ehPeriodo),
      emoji: (p) => { const a = areaDe(p.area); return pegaEmoji(p.titulo) || p.emoji || (a && pegaEmoji(a.icone)) || CEL_EMOJI[p.area] || '🧶'; } });
    if (cel().agenda) { const nao = reuNao(), fui = new Set(M.validos(S.eventos).filter((e) => e.t === 'passo.feito' && String(e.pid).startsWith('ag-')).map((e) => e.pid)), ate = t + 8 * DIA, l = M.reunioes().filter((r) => r.ate > t - DIA && r.em < ate); pl.agenda = { frente: M.validos(S.eventos).filter((e) => /^passo\.(frente|comecou|retomado)$/.test(e.t) && String(e.pid).startsWith('ag-') && e.em > t - 9 * DIA).map((e) => e.pid), atv: Object.fromEntries(M.ativas(S.eventos, t).filter((a) => a.reu).map((a) => [a.pid, a.pausada ? { pau: a.acum, ate: a.fimR, ini: a.ini } : { cr: a.desde - a.acum, ate: a.fimR, ini: a.ini }])), des: Object.fromEntries(M.passosDoDia(S.eventos, t).filter((p) => p.desde > p.ms).map((p) => [p.id, p.desde])), cT: cor('trabalho'), cP: cor('pessoal'), nao: l.filter((r) => nao.has(r.id) || (fui.has(r.id) && M.fimDaReu(r, S.eventos) + 30 * MIN > t)).map((r) => r.id), /* foi e acabou antes: o topo também segue */ emo: Object.fromEntries(l.map((r) => [r.id, r.e])) }; }
    pl.rede = null; try { pl.rede = celRede(pl, t) || celMadrugada(t); } catch (e) { console.error('fio na rede', e); } // sem a rede, o resto dos avisos segue
    pl.fila = +mget('fio.celFila') || 0; pl.priv = !!S.discreto; pl.fundo = raiz.getPropertyValue('--bg').trim(); const txt = JSON.stringify(pl); celPlano.dia = M.chaveDia(t);
    if (txt !== celPlano.foi) { celPlano.foi = txt; cel().plano(txt); }
    if (celPlano.copia !== celPlano.dia) { celPlano.copia = celPlano.dia; celCopia(); } // uma cópia por dia fica guardada dentro do app
  } catch (e) { console.error('fio no celular', e); } }
// A cópia do dia (117): a de hoje se renova quando tu sai do app, se mudou alguma coisa. É ela que o celular leva pro teu Google de noite.
function celCopia() { if (!celVale()) return; try { const txt = pacoteDados(); let h = 7; for (let i = txt.indexOf('"dados"'); i < txt.length; i++) h = (h * 31 + txt.charCodeAt(i)) | 0; h += M.chaveDia(agora()); if (h === celCopia.foi) return; celCopia.foi = h; cel().copiaDoDia(txt); } catch (e) { console.error('cópia do dia', e); } }
function celGuardada() { if (V.guardada === undefined) { V.guardada = 0; try { if (cel() && cel().temCopia()) { const d = lerPacote(cel().ultimaCopia()); V.guardada = d ? d.em || 1 : 0; } } catch (e) { /* sem cópia */ } } return V.guardada; } // de quando é a cópia que tá aqui, na primeira abertura
const diaFala = (ms) => { const n = Math.round((M.inicioDoDia(agora()) - M.inicioDoDia(ms)) / DIA); return n <= 0 ? 'hoje' : n === 1 ? 'ontem' : 'dia ' + dataBr(ms); };
// O Android não deixa saber se o backup do celular tá ligado (a leitura diz que não mesmo quando tá): por isso a tela só fala do que viu, a hora em que ele veio buscar.
function vCelGoogle() { const e = cel() ? celEstado() : {}; if (e.google === undefined) return ''; const g = e.google, sub = g > 0 ? 'o celular buscou ' + diaFala(g) + ', às ' + hFala(g) : g === -2 ? 'põe senha na tela do celular: sem ela, a cópia não vai' : g < 0 ? 'ficou grande demais pro Google. baixa uma cópia aqui' : 'vai sozinha, de noite, carregando e no Wi-Fi. ainda não foi';
  return `<div class="entre cel-linha dados-google"><span class="t-corpo">No teu Google<br><span class="t-legenda muted" role="status">${sub}</span></span>${g > agora() - 3 * DIA ? '<span class="cel-ok">✓ em dia</span>' : `<button type="button" class="nv-btn nv-btn-secundario cel-bt" data-a="celPede" data-v="google">Conferir</button>`}</div>`; }
// A rede também mora na notificação (116). Só vai enquanto ela tá valendo na tela Hoje; se por outra tela entrou coisa no caminho, o topo volta ao normal.
const ceuDe = (ms) => { const d = new Date(ms), h = d.getHours() + d.getMinutes() / 60, dia = h >= 5.5 && h < 18.5; return [!dia, dia ? (h - 5.5) / 13 : ((h - 18.5 + 24) % 24) / 11]; }; // a mesma conta do céu da rede (redeTraca)
function celRede(pl, t) {
  if (V.redeVi === undefined) try { V.redeVi = JSON.parse(localStorage.getItem('fio.redeVi') || 'null'); } catch (e) { V.redeVi = null; } // o app abriu noutra tela
  const r = V.redeVi; celPlano.rede = redeVale(); if (!r || !(r.ate > t) || r.tipo === 'mad' || r.tipo !== 'desc' && !respirando(t, r.ate)) { try { localStorage.removeItem('fio.redeVi'); } catch (e) { /* sem guardar */ } return null; }
  const d = M.chaveDia(t), no = pl.fotos.filter((f) => f.d === d && (f.at || f.s === 'rolando' || f.s === 'vem' && f.h && f.em > t && f.em < r.ate)).map((f) => f.p).join(); if (r.no === undefined) r.no = no; else if (r.no !== no) return null;
  try { localStorage.setItem('fio.redeVi', JSON.stringify(r)); } catch (e) { /* sem guardar */ }
  return FioAvisos.redeDoTopo({ ate: r.ate, tx: r.sub, roxo: r.roxo, frases: (ms) => redeLista(r.k, ms, r.tipo), ceu: ceuDe }, t); }
// De madrugada o topo também deita (118). Vai pronto desde a véspera, com o app fechado: às 3h o celular troca sozinho, sem som.
function celMadrugada(t) { let q = t, m = madrugada(t); if (!m) { q = M.abreDia(M.inicioDoDia(t) + DIA) + MIN; m = madrugada(q); } if (!m) return null; const k = M.chaveDia(q) + '|' + m.ate;
  return FioAvisos.redeDoTopo({ ate: m.ate, tx: m.sub, ch: 'noite', frases: (ms) => redeLista(k, ms, 'mad'), ceu: ceuDe }, q); }
const redeVale = () => (V.redeVi ? V.redeVi.k + V.redeVi.tipo + V.redeVi.sub : ''), redeNoTopo = () => { if (celVale() && celPlano.dia && redeVale() !== celPlano.rede) celPlano(); }; // deitou, saiu da rede ou começou o descanso com o app aberto
const VNOVA = { tem: false, vi: false, tique: Date.now() }; // chegou versão nova das telas: vale até trocar (perder o aviso não perde a versão)
const APK = { v: 69, traz: 'deu o tempo: a pergunta fica no mesmo cartão', url: 'https://github.com/BrunoBassini/Fio/releases/download/app/fio.apk' };
const CEL_EMOJI = { familia: '🏡', trabalho: '💼', casa: '🧺', lazer: '🎈', dieta: '🍽️' };
const celDia = () => { if (celPlano.dia && celVale() && celPlano.dia !== M.chaveDia(agora())) celPlano(true); }; // virou o dia com o app aberto
function celFila() { // o que tu respondeu pelo aviso, na ordem
  if (!celVale()) return; let l = []; try { l = JSON.parse(cel().fila() || '[]'); } catch (e) { return; }
  const ult = +mget('fio.celFila') || 0; l = l.filter((x) => x.n > ult).sort((a, b) => a.n - b.n); if (!l.length) return;
  const g = [], nomes = []; V.grupo = g; try { l.forEach((x) => { const n = celFaz(x); if (n) nomes.push(n); }); } finally { V.grupo = null; }
  V.janCache = null; mset('fio.celFila', l[l.length - 1].n); if (g.length) { V.deckId = null; desfazivel('anotado pelo aviso: ' + [...new Set(nomes)].slice(0, 3).join(', ') + '.', () => anular(g)); } celPlano(true); }
// Mais 10 é 10 a partir do toque: quem demorou a responder não ganha só o resto.
function maisDez(pid, em) { const a = M.ativas(S.eventos, em).find((y) => y.pid === pid); return a && a.decorrido > a.plano ? 10 + Math.ceil((a.decorrido - a.plano) / MIN) : 10; }
function celFaz(x) {
  const em = Math.min(+x.em || agora(), agora()), pid = x.p, p = M.passosDoDia(S.eventos, em).find((q) => q.id === pid), nome = p ? semEmo(tiraEmoji(p.titulo)).toLowerCase() : 'o fio', per = () => M.periodos(S.eventos, em, ancorasComPeriodo().filter((r) => r.id === pid && ehPeriodo(r)))[0];
  if (x.a === 'anota') { const tx = String(x.tx || '').replace(/\s+/g, ' ').trim().slice(0, 120); if (!tx) return ''; emitir('captura.criada', { cid: 'n' + (+x.n || em).toString(36), titulo: tx[0].toUpperCase() + tx.slice(1), area: 'pessoal', prazo: null, hora: null }, em); return 'no cesto, ' + tx.slice(0, 30); } // escrito na notificação, com o app fechado (125)
  if (x.a === 'tirei') { const tm = M.timers(S.eventos, em).find((y) => y.tid === x.tid); if (!tm) return ''; emitir('timer.tirado', { tid: x.tid }, em); return semEmo(tiraEmoji(tm.nome)).toLowerCase(); }
  if (!p) return ''; const fer = ferDia(em), noFer = fer && fer.pede && fer.ids.trab.concat(fer.ids.escola).includes(String(pid).replace(/-kit$/, ''));
  if (noFer) { if (x.a === 'fechei') return ferFolga(em, em) ? 'folga no feriado' : ''; if (x.a !== 'mais10') emitir('feriado.normal', { dia: M.chaveDia(em) }, em); } // o aviso perguntou se o feriado é de folga: qualquer outra resposta é dia normal
  if (x.a === 'fechei' || x.a === 'mais30') { const j = per(); if (!j || j.encerrado || !j.comecou) return ''; if (x.a === 'fechei') emitir('periodo.fechado', { pid }, em); else emitir('periodo.estendido', { pid, min: Math.round((Math.max(j.fim, em) + 30 * MIN - j.fim) / MIN) }, em); return nome; }
  if (p.estado === 'feito' || p.estado === 'deixado') return ''; // já tinha resposta: vale a primeira
  if (x.a === 'tonela') { const at = M.ativas(S.eventos, em).find((y) => y.pid === pid); if (at && !at.pausada) return ''; reuPausa(pid, em); emitir(at ? 'passo.retomado' : 'passo.comecou', { pid }, em); return nome; }
  if (x.a === 'fiz' && p.reuniao) { emitir('passo.feito', { pid, area: p.area, dur: p.dur }, em); return nome; }
  if (x.a === 'maisTempo' && p.reuniao) { const f = M.fimDaReu(p.reuniao, M.validos(S.eventos)); emitir('passo.estendido', { pid, min: Math.max(5, Math.ceil((em + 10 * MIN - f) / MIN)) }, em); return nome; }
  if (x.a === 'fiz') { emitir('passo.feito', { pid }, em); if (p.timer) emitir('timer.iniciado', { tid: 'm' + em.toString(36), nome: p.timer.nome, tipo: p.timer.tipo, fim: em + p.timer.min * MIN }, em); return String(pid).endsWith('-kit') ? 'saída' : nome; }
  if (x.a === 'soComeco') { emitir('passo.comecou', { pid, so: 5 }, em); return nome; } if (x.a === 'sigo') { emitir('passo.segue', { pid }, em); return nome; } if (x.a === 'paro' || x.a === 'hojeNao') { emitir('passo.deixado', x.a === 'paro' ? { pid, motivo: 'comecou' } : { pid }, em); return nome; }
  if (x.a === 'jaVolto' || x.a === 'retomar') { const at = M.ativas(S.eventos, em).find((y) => y.pid === pid); if (!at || at.pausada === (x.a === 'jaVolto')) return ''; if (x.a === 'retomar' && at.reu) reuPausa(pid, em); emitir(x.a === 'jaVolto' ? 'passo.pausado' : 'passo.retomado', x.a === 'jaVolto' ? { pid, nota: '' } : { pid }, em); return nome; }
  if (x.a === 'comecei') { emitir('periodo.comecou', { pid }, em); return nome; }
  if (x.a === 'saiu') { if (!p.saiu) emitir('periodo.saiu', { pid }, em); return 'saída'; }
  if (x.a === 'mais10') { emitir('passo.adiado', { pid, ate: +x.ate || em + 10 * MIN }, em); return nome; }
  if (x.a === 'maisTempo') { emitir('passo.estendido', { pid, min: maisDez(pid, em) }, em); return nome; }
  return ''; }
function celTraz() { let t = ''; try { t = cel().trazida ? cel().trazida() : ''; } catch (e) {} if (t) trazerPacote(t); } // a cópia que tu escolheu nos arquivos do celular: quem lê é ele
const celEstado = () => { if (!V.cel) { try { V.cel = JSON.parse(cel().estado()); } catch (e) { V.cel = {}; } } return V.cel; };
function celLinhas(tudo) { const e = celEstado(), l = (k, ok, nome, sub) => `<div class="entre cel-linha"><span class="t-corpo">${nome}<br><span class="t-legenda muted">${sub}</span></span>${ok ? '<span class="cel-ok">✓ liberado</span>' : `<button type="button" class="nv-btn nv-btn-secundario cel-bt" data-a="celPede" data-v="${k}">Liberar</button>`}</div>`;
  return l('notificar', e.notificar, 'Te chamar', 'na hora da foto, na hora de sair e quando o timer acabar') + l('hora', e.hora, 'Tocar na hora certa', 'sem isso o celular pode atrasar') + l('bateria', e.bateria, 'Fora da economia de bateria', 'pro celular não me fazer dormir')
    + (tudo ? `<div class="entre"><span class="t-corpo">Fio no topo<br><span class="t-legenda muted">o agora e o que vem, na cortina e na tela bloqueada, sem som</span></span>${tog(S.cfg.avisos.topo !== false, 'celTopo', '', 'Fio no topo')}</div>` : ''); }
// Versão (115): o que tá rodando agora, e um botão pra procurar. Quem perdeu o aviso acha aqui.
const versaoTela = () => { const e = document.querySelector('meta[name=fio-versao]'), m = e && /^fio-(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)$/.exec(e.content); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) : 0; };
function vVersao() {
  const v = window.FioNova ? versaoTela() : 0, app = cel() && celVersao() ? `<div class="entre cel-linha cel-app"><span class="t-corpo">App do Android<br><span class="t-legenda muted">versão 1.${celVersao()}${apkVelho() ? ' · tem a 1.' + APK.v + ': ' + APK.traz : ''}</span></span>${apkVelho() ? '<button type="button" class="nv-btn nv-btn-secundario cel-bt" data-a="celBaixa">Baixar</button>' : '<span class="cel-ok">✓ em dia</span>'}</div>` : ''; if (!v && !app) return '';
  const fala = { indo: 'procurando…', baixando: 'baixando a nova…', ok: 'é a mais nova', sem: 'sem internet agora' }[V.procura];
  return `<span class="nv-rotulo">Versão</span><div class="bloco u-col u-gap-2 aj-versao">${v ? `<div class="entre cel-linha vs-telas"><span class="t-corpo">Telas do fio<br><span class="t-legenda muted" role="status">${VNOVA.tem ? 'chegou uma nova. teus dados ficam' : fala || 'de ' + dataBr(v) + ', ' + hFala(v)}</span></span>${VNOVA.tem ? '<button type="button" class="nv-btn nv-btn-secundario cel-bt" data-a="trocaVersao">Trocar agora</button>' : V.procura === 'ok' ? '<span class="cel-ok">✓ em dia</span>' : V.procura === 'indo' || V.procura === 'baixando' ? '' : '<button type="button" class="nv-btn nv-btn-secundario cel-bt" data-a="procuraVersao">Procurar</button>'}</div>` : ''}${app}</div>`;
}
// As telas chegam sozinhas, o fio.apk não: quem avisa que tem um novo é a tela. APK.v é o que tá no ar (o número depois de "1."); muda aqui DEPOIS que o app novo sai.
function celVersao() { const m = /^1\.(\d+)$/.exec(String(celEstado().versao || '')); return m ? +m[1] : 0; }
function apkVelho() { return celVale() && celVersao() > 0 && celVersao() < APK.v; }
function apkBaixa() { vibrar(8); aviso('Quando baixar, abre o arquivo e toca em Atualizar. Teus dados ficam.'); setTimeout(() => { location.href = APK.url; }, 60); }
function avisaApk() { // uma vez por dia, no máximo três dias por versão, e nunca por cima do que tu tá fazendo
  if (!celVale() || V.apkJa || !S.pronto || document.hidden || V.capTexto || document.querySelector('.abre, #camada .veu, #camada .folha') || (V.toast && V.toast.ate > Date.now())) return; const v = celVersao(); if (!v) return; V.apkJa = true;
  const tinha = +mget('fio.apkTem') || 0; if (v !== tinha) mset('fio.apkTem', v); if (tinha && v > tinha) { V.toast = { texto: 'App atualizado: versão 1.' + v + '.', acao: 'Ok', ate: Date.now() + 7000 }; V.desfazerFn = () => { V.toast = null; render(true); }; render(true); return; }
  if (v >= APK.v) return; const dia = M.chaveDia(agora()), [av, ad, an] = String(mget('fio.apkVi') || '').split('|'), n = av === String(APK.v) ? +an || 0 : 0; if ((n && ad === dia) || n >= 3) return;
  mset('fio.apkVi', APK.v + '|' + dia + '|' + (n + 1)); V.toast = { texto: 'Tem app novo pra instalar: ' + APK.traz + '.', acao: 'Baixar', ate: Date.now() + 12000 }; V.desfazerFn = apkBaixa; render(true); }
const celPergunta = () => { if (!celVale() || mget('fio.celChamei')) return false; const e = celEstado(); return !(e.notificar && e.hora && e.bateria) || !!V.celFolha; };
const vCelPergunta = () => `<div class="veu nv-veu" data-a="celPronto"><div class="folha nv-folha u-col u-gap-3" role="dialog" aria-label="Liberar os avisos"><h2 class="t-titulo u-m-0">Deixa eu te chamar?</h2><p class="nv-fala u-m-0">até com o celular bloqueado. poucos e certeiros.</p>${celLinhas(false)}<button type="button" class="nv-btn nv-btn-principal" data-a="celPronto">Pronto</button></div></div>`;
if (rcLimpa()) salvarCfg(); render(true); alarmeDoTimer();
// Chegou versão nova enquanto o app tava aberto (quem avisa é a página do app instalado). Um aviso, e nunca por cima do que tu tá fazendo.
// Perdeu o aviso: saiu do app por mais de um minuto e voltou, ela entra sozinha; e em Ajustes › Versão fica o Trocar agora.
window.addEventListener('fio:nova', () => { VNOVA.tem = true; V.procura = null; });
const emPaz = () => S.pronto && !document.hidden && !V.capTexto && !V.captura && !V.editar && !V.editarAnc && !V.junto && !V.arrastando && !document.querySelector('.abre, #camada .veu, #camada .folha');
// Tava na rede e foi espiar outra foto: 10 segundos sem tocar em nada e o fio volta pra rede sozinho.
let toqueEm = Date.now(); ['pointerdown', 'pointermove', 'scroll', 'keydown'].forEach((e) => document.addEventListener(e, () => { toqueEm = Date.now(); }, { capture: true, passive: true }));
function redeVolta() { if (S.aba !== 'hoje' || !(V.deckId || V.fioBloco) || Date.now() - toqueEm < 1e4 || !emPaz() || V.verso || V.resp || V.item || VR.dedo) return; const [d, a] = String(mget('fio.respira') || '').split('|'); if ((d !== M.chaveDia(agora()) || !(+a > agora())) && !madrugada(agora())) return; V.deckId = null; V.fioBloco = null; render(true); }
function trocaVersao() { salvar(); location.reload(); }
function avisaVersao() {
  const n = Date.now(), fora = n - VNOVA.tique; VNOVA.tique = n; if (!VNOVA.tem) return; if (fora > 6e4 && emPaz()) return trocaVersao(); if (fora > 6e4) VNOVA.vi = false;
  if (VNOVA.vi || !emPaz() || (V.toast && V.toast.ate > n)) return; VNOVA.vi = true; V.toast = { texto: 'O fio ganhou coisa nova.', acao: 'Trocar agora', ate: n + 15000 }; V.desfazerFn = trocaVersao; render(true);
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && VNOVA.tem) avisaVersao(); });
setInterval(() => { sincronizar(); render(false); alarmeDoTimer(); acertaHist(); avisaVersao(); avisaApk(); redeVolta(); redeNoTopo(); ferPergunta(); celDia(); reuFecha(agora()); }, 1000);
if (cel()) { window.addEventListener('fio:fila', () => celFila()); window.addEventListener('fio:copia', () => celTraz()); celTraz(); window.addEventListener('fio:volta', () => { V.cel = null; V.agendas = null; V.apkJa = false; celFila(); celAgenda(); celPlano(true); render(false); }); window.addEventListener('fio:agenda', () => { V.agendas = null; celAgenda(); celPlano(true); render(false); });
  window.addEventListener('fio:abre', (ev) => { celFila(); const pid = ev.detail && ev.detail.p; if (!S.pronto) return; V.item = null; V.resp = null; if (S.aba !== 'hoje') trocaTela('hoje'); V.deckId = pid && M.passosDoDia(S.eventos, agora()).some((p) => p.id === pid && p.estado === 'pendente') ? pid : null; render(true); window.scrollTo(0, 0); });
  celAgenda(); celFila(); celPlano(true); render(false); }
}

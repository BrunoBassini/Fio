/* Novelo DS — família Fio. Uma fonte só para os desenhos do fio, do nó, do novelo e da ponta, e para as peças
   que os usam (contas, novelo que cresce, semana em novelos, estado vazio). Retorna HTML em texto; o estilo mora em novelo/fio.css.
   As telas do fio e as prévias do Novelo DS usam este arquivo: window.Novelo. */
(function () {
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  // O novelo da marca (123): a bola é cortada de verdade, e uma volta é o próprio fio (limão; roxo dentro do período). Mesmo desenho em todo tamanho.
  const DESENHO = '<svg viewBox="-12 -12 24 24" aria-hidden="true"><circle r="10.5" class="nv-novelo-vao"/><path class="nv-novelo-bola" d="M10.42 -1.29L10.24 -2.30L10.05 -3.05L9.70 -4.02L9.26 -4.95L8.87 -5.62L8.28 -6.46L7.60 -7.24L7.05 -7.78L6.25 -8.43L5.62 -8.87L4.72 -9.38L4.02 -9.70L3.29 -9.97L2.30 -10.24L1.29 -10.42L0.44 -10.49L2.36 -9.39L3.68 -8.50L4.95 -7.51L6.17 -6.44L7.33 -5.28L8.43 -4.03L9.46 -2.67L10.43 -1.21ZM-2.05 -10.30L-3.54 -9.89L-4.49 -9.49L-5.18 -9.14L-6.46 -8.28L-7.05 -7.78L-7.77 -7.07L-6.53 -7.26L-5.45 -7.31L-3.87 -7.20L-2.84 -7L-1.34 -6.54L-0.39 -6.13L1.02 -5.35L1.86 -4.78L3.16 -3.73L3.91 -3.03L5.08 -1.73L5.73 -0.92L6.83 0.66L7.78 2.29L8.28 3.26L9.14 5.16L9.60 4.26L9.97 3.29L10.24 2.30L10.44 1.10L9.45 -0.66L8.54 -2.03L7.56 -3.31L6.52 -4.51L5.41 -5.62L3.65 -7.13L2.40 -8.02L0.46 -9.21L-1.57 -10.21L-1.86 -10.33ZM-10.12 -2.80L-10.39 -1.54L-10.50 -0.26L-10.45 1.03L-10.28 2.16L-9.26 1.85L-8.52 1.72L-7.82 1.65L-6.54 1.71L-5.90 1.83L-5.22 2.02L-4.08 2.54L-3.47 2.92L-2.93 3.33L-1.94 4.26L-1.44 4.84L-0.56 6.06L-0.13 6.77L0.62 8.25L1.49 10.39L2.55 10.19L3.78 9.80L4.95 9.26L5.86 8.71L5.23 7.54L4.55 6.01L3.80 4.48L2.54 2.42L2.08 1.80L1.14 0.67L0.16 -0.31L-0.85 -1.13L-1.36 -1.48L-2.39 -2.04L-3.43 -2.45L-4.46 -2.69L-5.51 -2.76L-6.04 -2.74L-7.12 -2.55L-7.98 -2.31L-8.42 -2.28L-8.87 -2.32L-9.29 -2.46L-9.68 -2.67L-10.06 -3ZM-9.97 3.29L-9.70 4.02L-9.26 4.95L-8.43 6.25L-7.42 7.42L-6.86 7.95L-6.05 8.58L-4.72 9.38L-4.02 9.70L-3.05 10.05L-2.30 10.24L-1.29 10.42L-0.52 10.49L0.34 10.49L-0.39 8.73L-1.11 7.32L-1.50 6.67L-2.32 5.53L-2.75 5.03L-3.65 4.18L-4.12 3.83L-5.10 3.28L-5.61 3.07L-6.67 2.82L-7.79 2.77L-8.38 2.83L-9.62 3.11L-9.99 3.24Z"/><path class="nv-novelo-volta" d="M-8.40 -4.55 C-2.10 -6.65 3.85 -1.75 7.00 5.95"/></svg>';
  // Os nós do fio: feito (nó com laço), agora (agulha), pulou (fio frouxo), deixado, vem (fio solto) e o laço da hora fixa.
  const NOS = {
  ok: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8" class="k-ok"/><path d="M7.5 12.5c1.5-3.5 5.5-4 7-1s-3 5-4.5 2.5" class="k-laco"/></svg>',
  agora: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" class="k-agora"/><path d="M8 16 L16 8" class="k-agulha"/><ellipse cx="14.6" cy="9.4" rx="1.6" ry="0.9" transform="rotate(-45 14.6 9.4)" class="k-buraco"/></svg>',
  pulou: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" class="k-frouxo"/></svg>',
  deixado: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6" class="k-deixado"/></svg>',
  vem: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="6" class="k-vem"/></svg>',
  no: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 12 C 6 5, 2 9, 4 12 C 2 15, 6 19, 12 12 Z M12 12 C 18 5, 22 9, 20 12 C 22 15, 18 19, 12 12 Z" class="k-no"/><circle cx="12" cy="12" r="2.4" class="k-no-meio"/></svg>' };
  // A folga: o pedacinho de fio que sai do novelo (h = pro lado, v = pra baixo).
  const FOLGA = { h: '<svg class="fio-folga" viewBox="0 0 24 12" aria-hidden="true"><path d="M0 6 C 6 6, 9 11, 15 10"/></svg>',
    v: '<svg class="fio-folga" viewBox="0 0 12 24" aria-hidden="true"><path d="M6 0 C 6 6, 11 9, 10 15"/></svg>' };
  const PONTA = '<svg class="nv-novelo-ponta" viewBox="0 0 40 20" aria-hidden="true"><path d="M2 4 C 14 4, 16 16, 38 14"/></svg>';

  /** Novelo: o desenho num tamanho. tam: escala (1 = 24px no fio). ponta: pontinha solta. parado: sem girar. */
  function novelo(o) {
    o = o || {};
    return `<span class="nv-novelo ${o.tamanho ? 'is-' + o.tamanho : ''} ${o.parado ? 'is-parado' : ''} ${o.cls || ''}" aria-hidden="true"${o.tam ? ` style="--tam:${o.tam}"` : ''}><span class="nv-novelo-gira">${DESENHO}</span>${o.ponta ? PONTA : ''}</span>`;
  }
  /** Contas: um fio reto com um nó por passo. feitos = nós dados; atual (índice) = o novelo ali; total até 12. */
  function contas(o) {
    const total = Math.max(0, o.total | 0), feitos = Math.min(total, o.feitos | 0), atual = o.atual == null ? -1 : o.atual;
    const rot = o.rotulo || 'fio'; // sem "3 de 5" (COMUNICACAO §1): o desenho mostra
    const nos = Array.from({ length: total }, (_, k) => k === atual ? `<i class="is-atual">${novelo({ tamanho: 'sm', parado: true })}</i>`
      : `<i class="${k < feitos ? 'is-ok' : 'is-vem'}">${k < feitos ? NOS.ok : NOS.vem}</i>`).join('');
    return `<span class="nv-contas ${feitos >= total && total ? 'is-amarrado' : ''} ${o.cls || ''}" role="img" aria-label="${esc(rot)}"><span class="nv-contas-fio" style="--feito:${total > 1 ? Math.min(1, Math.max(0, (Math.max(feitos, atual + 1) - 1) / (total - 1))) : feitos ? 1 : 0}"></span>${nos}</span>`;
  }
  /** Novelo que cresce: o progresso de uma meta enrola o novelo. pct de 0 a 1. */
  function cresce(o) {
    const pct = Math.max(0, Math.min(1, o.pct || 0));
    return `<span class="nv-cresce ${o.completo ? 'is-completo' : ''}" aria-hidden="true" style="--pct:${pct.toFixed(3)}">${novelo({ tamanho: 'lg', ponta: !o.completo, parado: !!o.completo })}${o.completo ? '<svg class="nv-cresce-laco" viewBox="0 0 24 24"><path d="M7 13c2-4 8-4 10 0M12 13l-3 5M12 13l3 5"/></svg>' : ''}</span>`;
  }
  /** Semana em novelos: um por dia, do tamanho do que você fez. dias: [{rotulo, n, hoje, futuro}] */
  function semana(dias) {
    // Um fio só atravessando a semana: lima no que já passou até hoje, neutro (tracejado) no que vem; novelo do tamanho do dia
    const max = Math.max(1, ...dias.map((d) => d.n || 0));
    return `<div class="nv-semana" role="img" aria-label="A semana em novelos: o tamanho de cada um é o que rolou no dia">${dias.map((d, k) => {
      const est = d.futuro ? 'is-futuro' : d.hoje ? 'is-hoje' : 'is-passado', bola = d.futuro ? '' : d.hoje || d.n ? novelo({ tam: (0.55 + 0.45 * ((d.n || 0) / max)).toFixed(2), parado: true }) : '<i class="nv-semana-ponto"></i>';
      return `<span class="nv-semana-dia ${est} ${k === 0 ? 'is-primeiro' : ''} ${k === dias.length - 1 ? 'is-ultimo' : ''} ${!d.futuro && !d.n && !d.hoje ? 'is-solto' : ''}"><span class="nv-semana-bola">${bola}</span><small>${esc(d.rotulo)}</small></span>`; }).join('')}</div>`;
  }

  // A semana enrolada: um novelo só, com a lã de cada área no tanto que ela apareceu.
  const VOLTAS_SEM = ['M-8.5 -6 C -3 -9, 4 -9, 9 -5', 'M-10.2 -2 C -4 -5.5, 4 -5.5, 10.3 -1.5', 'M-9 6 C -4 2.5, 4 2.5, 9 6.5', 'M-9.7 -4 C -3.5 -7.3, 4 -7.3, 9.9 -3.2', 'M-10.3 2 C -4 -1.5, 4 -1.5, 10.2 2.5', 'M-10.4 0 C -4 -3.5, 4 -3.5, 10.4 .6', 'M-9.9 4.1 C -4 .6, 4 .6, 9.7 4.6', 'M-7.3 7.8 C -3 4.9, 3 4.9, 7.4 8', 'M-6.4 -8.3 C -2 -10.4, 3 -10.4, 7 -7.6', 'M-5 9.6 C -2 7.6, 2 7.6, 5.2 9.7', 'M-5.5 -9 C -1 -4, 1 4, 6 9', 'M-1 -10.5 C 3 -5, 5 3, 9.5 5', 'M-3.3 -10 C 1 -4.6, 3 3.6, 7.9 7.1'];
  /** areas: [{id, n}]. Cada volta vira a cor de uma área (classe area-<id>); sem áreas, lã neutra. */
  function semanaEnrolada(o) {
    o = o || {}; const as = (o.areas || []).filter((a) => a.n > 0), tot = as.reduce((x, a) => x + a.n, 0), N = VOLTAS_SEM.length, cota = as.map((a) => ({ id: a.id, q: a.n / tot * N, tem: 0 }));
    const cor = Array.from({ length: tot ? N : 0 }, (_, k) => { const c = cota.slice().sort((a, b) => (b.q * (k + 1) / N - b.tem) - (a.q * (k + 1) / N - a.tem))[0]; c.tem++; return c.id; });
    return `<span class="nv-sem-novelo ${o.cls || ''}" aria-hidden="true"${o.tam ? ` style="--tam:${o.tam}"` : ''}><svg viewBox="-10.6 -10.6 21.2 21.2"><circle r="10.6" class="nv-sem-bola"/>${VOLTAS_SEM.map((d, k) => `<path d="${d}"${cor[k] ? ` class="area-${esc(cor[k])}"` : ''}/>`).join('')}</svg>${o.ponta ? PONTA : ''}</span>`;
  }
  /** Enrolar: um novelo passa pela semana juntando os sete e cresce até o meio do cartão. el = .nv-semana; aoFim depois. */
  function enrolar(el, o) {
    o = o || {}; const fim = () => { if (o.aoFim) o.aoFim(); }, bs = el ? [...el.querySelectorAll('.nv-semana-bola')] : [];
    if (bs.length < 2 || !document.body.animate || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) { fim(); return; }
    const c = (b) => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, a = c(bs[0]), z = c(bs[bs.length - 1]), R = el.getBoundingClientRect(), T = 1500;
    const g = document.createElement('div'); g.className = 'nv-enrola'; g.innerHTML = semanaEnrolada({ areas: o.areas }); g.style.left = (a[0] - 22) + 'px'; g.style.top = (a[1] - 22) + 'px'; document.body.appendChild(g);
    bs.forEach((b, k) => { const at = { delay: T * 0.86 * k / (bs.length - 1), duration: 240, fill: 'forwards', easing: 'ease-in' }; [...b.children].forEach((x) => x.animate([{ transform: 'scale(1)' }, { transform: 'scale(0)' }], at)); try { b.animate([{ opacity: 1 }, { opacity: 0 }], Object.assign({ pseudoElement: '::before' }, at)); } catch (e) {} });
    g.animate([{ transform: 'translateX(0) rotate(0deg) scale(.55)' }, { transform: `translateX(${z[0] - a[0]}px) rotate(1080deg) scale(1.35)`, offset: 0.8, easing: 'cubic-bezier(.4,0,.2,1)' }, { transform: `translateX(${R.left + R.width / 2 - a[0]}px) rotate(900deg) scale(2.6)` }], { duration: T + 380, easing: 'cubic-bezier(.45,.05,.55,.95)', fill: 'forwards' });
    setTimeout(() => { fim(); setTimeout(() => g.remove(), 60); }, T + 390);
  }

  /** Estado vazio: o novelo enrolado esperando, uma frase e (se tiver) uma ação. */
  function vazio(o) {
    return `<div class="nv-vazio ${o.cls || ''}">${novelo({ tamanho: 'lg', ponta: true, parado: true })}<div><p class="t-subtitulo">${esc(o.titulo)}</p>${o.texto ? `<p class="t-legenda nv-vazio-txt">${esc(o.texto)}</p>` : ''}${o.acao || ''}</div></div>`;
  }

  // ---------- A fala do fio (COMUNICACAO §2 e §4): Eco, Dica e Virada. Fala sempre em minúscula, como mensagem de amigo. ----------
  const baixa = (t) => String(t || '').replace(/^\p{Lu}/u, (c) => c.toLowerCase());
  /** Eco: resposta curta ao toque, presa ao nó ou chip, some em ~2s. Mora fora da tela (no body, por cima de tudo): não some junto com o cartão nem fica embaixo de folha ou aviso. */
  function eco(texto, alvo, o) {
    o = o || {}; if (!texto || typeof document === 'undefined') return null;
    const el = document.createElement('div'); el.className = 'nv-eco nv-fala' + (o.cls ? ' ' + o.cls : ''); el.setAttribute('role', 'status'); el.textContent = baixa(texto);
    document.body.appendChild(el);
    const r = alvo && alvo.getBoundingClientRect ? alvo.getBoundingClientRect() : null, w = el.offsetWidth, vw = document.documentElement.clientWidth;
    const x = r && r.width ? r.left + r.width / 2 : vw / 2, y = r && r.height ? r.top : window.innerHeight - 140;
    el.style.left = Math.max(8, Math.min(vw - w - 8, x - w / 2)) + 'px'; el.style.top = Math.max(8, y - el.offsetHeight - 10) + 'px';
    const fora = o.ms || 2000; setTimeout(() => el.classList.add('is-saindo'), fora); setTimeout(() => el.remove(), fora + 400);
    return el;
  }
  /** Dica: uma por vez no Painel, com o porquê e "Agora não" (a tela guarda a recusa e não mostra de novo no mesmo dia). */
  function dica(o) {
    return `<aside class="nv-dica ${o.cls || ''}" data-dica="${esc(o.id)}" aria-label="Dica"><span class="nv-dica-no" aria-hidden="true">${novelo({ tamanho: 'sm', parado: true })}</span>
      <div class="nv-dica-corpo"><p class="nv-fala nv-dica-texto">${esc(baixa(o.texto))}</p>${o.porque ? `<p class="nv-dica-porque">${esc(baixa(o.porque))}</p>` : ''}
      <div class="nv-dica-acoes">${o.acao ? `<button class="nv-btn nv-btn-secundario" ${o.acao.attrs || ''}>${esc(o.acao.rotulo)}</button>` : ''}<button class="nv-btn nv-btn-quieto" data-a="dicaNao" data-v="${esc(o.id)}">Agora não</button></div></div></aside>`;
  }
  /** Virada: fim de bloco, fim do dia, meta fechada. O fio dá o nó final e enrola; uma frase e o próximo horário. Some sozinha (~5s) ou com "Ok". Uma de cada vez. */
  let viradaAtual = null;
  function virada(o) {
    if (typeof document === 'undefined') return null;
    if (viradaAtual) viradaAtual.remove();
    const el = document.createElement('div'); el.className = 'nv-virada'; el.setAttribute('role', 'status'); el.setAttribute('aria-live', 'polite');
    el.innerHTML = `<div class="nv-virada-caixa"><svg class="nv-virada-fio" viewBox="0 0 220 40" aria-hidden="true"><path class="vf-linha" d="M6 20 C 50 8, 90 32, 130 20 S 170 14, 184 20"/><g transform="translate(184 20)"><g class="vf-no"><circle r="7" class="k-ok"/><path d="M-4 1 C -1 4, 2 3, 4 -2" class="k-ok-laco"/></g></g></svg>
      <span class="vf-novelo" aria-hidden="true">${novelo({ tamanho: 'sm' })}</span>
      <p class="nv-fala nv-virada-frase">${esc(baixa(o.frase))}</p>${o.proximo ? `<p class="nv-virada-prox">${esc(baixa(o.proximo))}</p>` : ''}
      <button class="nv-btn nv-btn-quieto nv-virada-ok" type="button">Ok</button></div>`;
    document.body.appendChild(el); viradaAtual = el;
    let foi = false; const sai = () => { if (foi) return; foi = true; el.classList.add('is-saindo'); setTimeout(() => { el.remove(); if (viradaAtual === el) viradaAtual = null; if (o.aoFim) o.aoFim(); }, 450); };
    el.querySelector('.nv-virada-ok').addEventListener('click', (e) => { e.stopPropagation(); sai(); });
    setTimeout(sai, o.ms || 5200);
    return el;
  }


  // ---------- Marca: "fio" e "fio da meada" (Nunito 800 em curvas, cores dos tokens) ----------
  const LETRAS_FIO = 'M172 9Q135 9 116 -11Q96 -31 96 -68V-378H60Q32 -378 16 -393Q1 -408 1 -434Q1 -462 16 -476Q32 -491 60 -491H140L96 -451V-482Q96 -589 150 -642Q203 -695 307 -706L339 -709Q365 -711 380 -701Q396 -691 401 -675Q406 -659 403 -642Q400 -626 390 -614Q379 -601 361 -600L347 -599Q293 -595 270 -574Q247 -552 247 -508V-474L228 -491H318Q347 -491 362 -476Q377 -462 377 -434Q377 -408 362 -393Q347 -378 318 -378H247V-68Q247 9 172 9Z M506 8Q469 8 450 -14Q430 -35 430 -74V-416Q430 -456 450 -478Q469 -499 506 -499Q542 -499 562 -478Q581 -456 581 -416V-74Q581 -35 562 -14Q543 8 506 8ZM506 -581Q464 -581 442 -600Q419 -620 419 -656Q419 -693 442 -712Q464 -732 506 -732Q548 -732 570 -712Q592 -693 592 -656Q592 -620 570 -600Q548 -581 506 -581Z M924 11Q845 11 786 -20Q728 -51 696 -109Q664 -167 664 -246Q664 -305 682 -352Q700 -399 734 -432Q769 -466 817 -484Q865 -501 924 -501Q1003 -501 1062 -470Q1120 -439 1152 -382Q1185 -325 1185 -246Q1185 -186 1166 -139Q1148 -92 1114 -58Q1080 -24 1032 -6Q983 11 924 11ZM924 -102Q957 -102 981 -118Q1005 -134 1019 -166Q1033 -197 1033 -246Q1033 -319 1003 -354Q973 -388 924 -388Q892 -388 868 -373Q843 -358 830 -326Q816 -295 816 -246Q816 -173 846 -138Q876 -102 924 -102Z';
  const LETRAS_MEADA = 'M172 9Q135 9 116 -11Q96 -31 96 -68V-378H60Q32 -378 16 -393Q1 -408 1 -434Q1 -462 16 -476Q32 -491 60 -491H140L96 -451V-482Q96 -589 150 -642Q203 -695 307 -706L339 -709Q365 -711 380 -701Q396 -691 401 -675Q406 -659 403 -642Q400 -626 390 -614Q379 -601 361 -600L347 -599Q293 -595 270 -574Q247 -552 247 -508V-474L228 -491H318Q347 -491 362 -476Q377 -462 377 -434Q377 -408 362 -393Q347 -378 318 -378H247V-68Q247 9 172 9Z M506 8Q469 8 450 -14Q430 -35 430 -74V-416Q430 -456 450 -478Q469 -499 506 -499Q542 -499 562 -478Q581 -456 581 -416V-74Q581 -35 562 -14Q543 8 506 8ZM506 -581Q464 -581 442 -600Q419 -620 419 -656Q419 -693 442 -712Q464 -732 506 -732Q548 -732 570 -712Q592 -693 592 -656Q592 -620 570 -600Q548 -581 506 -581Z M924 11Q845 11 786 -20Q728 -51 696 -109Q664 -167 664 -246Q664 -305 682 -352Q700 -399 734 -432Q769 -466 817 -484Q865 -501 924 -501Q1003 -501 1062 -470Q1120 -439 1152 -382Q1185 -325 1185 -246Q1185 -186 1166 -139Q1148 -92 1114 -58Q1080 -24 1032 -6Q983 11 924 11ZM924 -102Q957 -102 981 -118Q1005 -134 1019 -166Q1033 -197 1033 -246Q1033 -319 1003 -354Q973 -388 924 -388Q892 -388 868 -373Q843 -358 830 -326Q816 -295 816 -246Q816 -173 846 -138Q876 -102 924 -102Z M1681 11Q1617 11 1569 -20Q1520 -51 1493 -109Q1466 -167 1466 -246Q1466 -325 1493 -382Q1520 -439 1569 -470Q1617 -501 1681 -501Q1739 -501 1784 -473Q1828 -445 1844 -400H1833V-637Q1833 -675 1852 -694Q1871 -714 1908 -714Q1944 -714 1964 -694Q1984 -675 1984 -637V-68Q1984 -31 1965 -11Q1945 9 1909 9Q1873 9 1854 -11Q1834 -31 1834 -68V-136L1845 -97Q1831 -48 1786 -18Q1740 11 1681 11ZM1726 -102Q1759 -102 1783 -118Q1807 -134 1821 -166Q1835 -197 1835 -246Q1835 -319 1805 -354Q1775 -388 1726 -388Q1694 -388 1670 -373Q1645 -358 1632 -326Q1618 -295 1618 -246Q1618 -173 1648 -138Q1678 -102 1726 -102Z M2256 11Q2202 11 2159 -10Q2116 -31 2092 -67Q2068 -103 2068 -148Q2068 -202 2096 -234Q2124 -265 2187 -278Q2250 -292 2354 -292H2407V-214H2355Q2304 -214 2273 -208Q2241 -203 2228 -190Q2214 -177 2214 -154Q2214 -126 2234 -108Q2253 -90 2290 -90Q2319 -90 2342 -104Q2364 -117 2377 -140Q2390 -164 2390 -194V-309Q2390 -353 2370 -372Q2350 -390 2302 -390Q2275 -390 2244 -384Q2212 -377 2174 -362Q2152 -352 2135 -358Q2118 -363 2109 -378Q2100 -392 2100 -410Q2100 -427 2110 -444Q2120 -460 2143 -468Q2190 -487 2232 -494Q2273 -501 2308 -501Q2385 -501 2435 -478Q2484 -456 2509 -410Q2534 -363 2534 -290V-68Q2534 -31 2516 -11Q2498 9 2464 9Q2430 9 2412 -11Q2393 -31 2393 -68V-105L2400 -99Q2394 -65 2375 -40Q2355 -16 2325 -2Q2295 11 2256 11Z M2938 9Q2901 9 2882 -11Q2862 -31 2862 -68V-423Q2862 -460 2882 -480Q2901 -499 2936 -499Q2972 -499 2991 -480Q3010 -460 3010 -423V-359L2999 -399Q3019 -445 3061 -473Q3103 -501 3160 -501Q3217 -501 3255 -474Q3293 -447 3309 -391H3295Q3317 -442 3363 -472Q3408 -501 3467 -501Q3524 -501 3561 -478Q3597 -456 3615 -410Q3633 -365 3633 -295V-68Q3633 -31 3614 -11Q3594 9 3558 9Q3521 9 3502 -11Q3482 -31 3482 -68V-290Q3482 -339 3467 -362Q3451 -384 3414 -384Q3371 -384 3347 -354Q3323 -324 3323 -269V-68Q3323 -31 3304 -11Q3284 9 3248 9Q3212 9 3192 -11Q3172 -31 3172 -68V-290Q3172 -339 3157 -362Q3141 -384 3104 -384Q3061 -384 3037 -354Q3013 -324 3013 -269V-68Q3013 9 2938 9Z M3994 11Q3907 11 3845 -20Q3782 -52 3749 -110Q3715 -167 3715 -245Q3715 -321 3747 -378Q3779 -436 3837 -468Q3894 -501 3967 -501Q4020 -501 4063 -484Q4106 -466 4137 -434Q4168 -401 4184 -354Q4200 -308 4200 -251Q4200 -232 4188 -222Q4176 -213 4153 -213H3839V-291H4091L4075 -277Q4075 -318 4063 -346Q4051 -373 4029 -387Q4006 -401 3973 -401Q3936 -401 3910 -384Q3884 -367 3870 -335Q3856 -303 3856 -258V-250Q3856 -174 3892 -138Q3927 -102 3997 -102Q4021 -102 4052 -108Q4083 -114 4110 -127Q4133 -138 4151 -134Q4169 -131 4179 -118Q4189 -105 4191 -88Q4192 -71 4183 -54Q4174 -38 4153 -27Q4119 -8 4077 2Q4034 11 3994 11Z M4444 11Q4390 11 4347 -10Q4304 -31 4280 -67Q4256 -103 4256 -148Q4256 -202 4284 -234Q4312 -265 4375 -278Q4438 -292 4542 -292H4595V-214H4543Q4492 -214 4461 -208Q4429 -203 4416 -190Q4402 -177 4402 -154Q4402 -126 4422 -108Q4441 -90 4478 -90Q4507 -90 4530 -104Q4552 -117 4565 -140Q4578 -164 4578 -194V-309Q4578 -353 4558 -372Q4538 -390 4490 -390Q4463 -390 4432 -384Q4400 -377 4362 -362Q4340 -352 4323 -358Q4306 -363 4297 -378Q4288 -392 4288 -410Q4288 -427 4298 -444Q4308 -460 4331 -468Q4378 -487 4420 -494Q4461 -501 4496 -501Q4573 -501 4623 -478Q4672 -456 4697 -410Q4722 -363 4722 -290V-68Q4722 -31 4704 -11Q4686 9 4652 9Q4618 9 4600 -11Q4581 -31 4581 -68V-105L4588 -99Q4582 -65 4563 -40Q4543 -16 4513 -2Q4483 11 4444 11Z M5016 11Q4952 11 4904 -20Q4855 -51 4828 -109Q4801 -167 4801 -246Q4801 -325 4828 -382Q4855 -439 4904 -470Q4952 -501 5016 -501Q5074 -501 5119 -473Q5163 -445 5179 -400H5168V-637Q5168 -675 5187 -694Q5206 -714 5243 -714Q5279 -714 5299 -694Q5319 -675 5319 -637V-68Q5319 -31 5300 -11Q5280 9 5244 9Q5208 9 5189 -11Q5169 -31 5169 -68V-136L5180 -97Q5166 -48 5121 -18Q5075 11 5016 11ZM5061 -102Q5094 -102 5118 -118Q5142 -134 5156 -166Q5170 -197 5170 -246Q5170 -319 5140 -354Q5110 -388 5061 -388Q5029 -388 5005 -373Q4980 -358 4967 -326Q4953 -295 4953 -246Q4953 -173 4983 -138Q5013 -102 5061 -102Z M5591 11Q5537 11 5494 -10Q5451 -31 5427 -67Q5403 -103 5403 -148Q5403 -202 5431 -234Q5459 -265 5522 -278Q5585 -292 5689 -292H5742V-214H5690Q5639 -214 5608 -208Q5576 -203 5563 -190Q5549 -177 5549 -154Q5549 -126 5569 -108Q5588 -90 5625 -90Q5654 -90 5677 -104Q5699 -117 5712 -140Q5725 -164 5725 -194V-309Q5725 -353 5705 -372Q5685 -390 5637 -390Q5610 -390 5579 -384Q5547 -377 5509 -362Q5487 -352 5470 -358Q5453 -363 5444 -378Q5435 -392 5435 -410Q5435 -427 5445 -444Q5455 -460 5478 -468Q5525 -487 5567 -494Q5608 -501 5643 -501Q5720 -501 5770 -478Q5819 -456 5844 -410Q5869 -363 5869 -290V-68Q5869 -31 5851 -11Q5833 9 5799 9Q5765 9 5747 -11Q5728 -31 5728 -68V-105L5735 -99Q5729 -65 5710 -40Q5690 -16 5660 -2Q5630 11 5591 11Z';
  // A marca (123): o novelo é o que tem pra fazer, o limão é o que já desenrolou, a ponta roxa é o agora. Um fio só, na mesma ordem em toda versão.
  const M_BOLA = 'M75.8 42.3L74.7 37.3L72.5 31.9L69.7 27.5L66.1 23.8L62 20.7L57.5 18.3L52.6 16.7L47.3 16L52.7 19.2L56.5 21.7L63.6 27.6L66.9 30.9L70.1 34.5L73 38.4L75.8 42.5ZM40.1 16.6L35.9 17.8L31.2 19.9L27.5 22.3L23.8 25.8L27.4 25.3L30.4 25.1L34.9 25.4L37.9 26L42.2 27.3L44.9 28.5L48.9 30.7L51.3 32.3L57.2 37.4L62.4 43.4L65.5 47.9L68.2 52.5L72.1 60.8L74.5 55.4L75.3 52.6L75.8 49.1L73 44.1L70.4 40.2L67.6 36.5L64.6 33.1L61.5 29.9L56.4 25.6L52.9 23.1L47.3 19.7L41.5 16.8L40.7 16.5ZM17.1 38L16.3 41.6L16 45.3L16.1 48.9L16.6 52.2L21.7 50.9L23.6 50.7L27.3 50.9L31.1 51.8L34.4 53.3L36.1 54.3L40.5 58.2L44.4 63.3L47.8 69.6L50.3 75.7L53.3 75.1L56.8 74L60.1 72.5L62.7 70.9L60.9 67.5L56.9 58.8L53.2 52.9L49.3 47.9L46.5 45.1L43.6 42.8L39.2 40.2L36.2 39L33.2 38.3L28.7 38.2L21.9 39.5L19.4 39L17.3 37.4ZM17.5 55.4L19.5 60.1L21.9 63.9L24.8 67.2L28.7 70.5L32.5 72.8L37.3 74.7L42.3 75.8L47 76L44.9 70.9L41.7 65.1L38.1 60.4L34.2 56.9L30 54.8L26.9 54.1L23.7 53.9L22 54.1L18.5 54.9L17.5 55.3Z', M_MINI = 'M76 45.3L75.7 41.6L74.7 37.3L73.1 33.2L70.9 29.3L68.2 25.9L65 22.8L61.4 20.3L58.2 18.6L54.7 17.3L50.4 16.3L46 16L41.6 16.3L37.3 17.3L33.2 18.9L29.3 21.1L26.3 23.4L29.8 23.1L33.2 23.2L35.8 23.5L40.3 24.6L45.8 26.7L49.9 29L52.5 30.7L58.6 36L64 42.2L68.7 49.3L71.3 54.2L73.3 58.4L74.5 55.4L75.4 51.9L75.9 48.2ZM16.6 40.1L16.1 43.8L16 47.5L16.4 51.1L17.5 55.3L21.1 54.6L26.3 54.7L29.9 55.6L34.6 58L38.7 61.3L42.5 65.7L45.8 70.9L48.3 75.9L51.9 75.4L54.7 74.7L58.2 73.4L61.1 71.9L59.1 68.4L55.1 59.8L51.6 54.1L47.8 49.3L45.1 46.6L42.4 44.4L38.3 42L35.6 40.9L32.9 40.3L28.9 40.2L23.6 41.4L21.9 41.5L19.4 41.1L16.7 39.6ZM19.9 60.8L21.5 63.3L23.8 66.1L26.4 68.7L29.3 70.9L32.5 72.8L35.2 74L38.7 75.1L42.1 75.7L40.1 72L37 67.7L34.9 65.3L31.5 62.6L27.9 60.8L25.5 60.2L21.6 60L19.7 60.4Z', M_FIO = 'M22 33 C 40 27, 57 41, 66 63 C 73 79, 86 84, 91 74 C 95 63, 86 57, 83 65 C 80.83 71.20, 83.27 78.17, 88.78 80.42', M_PONTA = 'M88.78 80.42 C 92.15 81.81, 96.68 81.42, 102.00 78.00';
  const RABO = '<path class="nv-marca-fio" d="M1182 -170 C 1250 -60, 1370 -50, 1440 -170 C 1500 -280, 1490 -420, 1420 -410 C 1350 -400, 1380 -200, 1500 -150 C 1525 -140, 1550 -136, 1575 -137"/><path class="nv-marca-ponta" d="M1575 -137 C 1640 -139, 1700 -175, 1760 -240"/>';
  const SIMBOLO = (mini) => `<path class="nv-marca-bola" d="${mini ? M_MINI : M_BOLA}"/><path class="nv-marca-fio" d="${M_FIO}"/><path class="nv-marca-ponta" d="${M_PONTA}"/>`;
  /** Marca do app. variante: 'curta' (fio), 'completa' (novelo + fio da meada), 'icone' (ícone do app), 'silhueta' (uma cor, p/ barra de notificação). anima: o lacinho estica e volta. */
  function marca(o) {
    o = o || {}; const v = o.variante || 'curta', anima = o.anima ? ' is-anima' : '', rot = o.rotulo || (v === 'completa' ? 'fio da meada' : 'fio');
    if (v === 'icone' || v === 'silhueta') {
      const mono = v === 'silhueta';
      return `<svg class="nv-marca nv-marca-${v}${anima}" viewBox="${mono ? '10 10 102 88' : '0 0 108 108'}" role="img" aria-label="${esc(rot)}">${mono ? '' : '<rect width="108" height="108" rx="26" class="nv-marca-fundo"/>'}<g class="nv-marca-simbolo"${mono ? '' : ' transform="translate(5.4 10) scale(.8)"'}>${SIMBOLO(mono)}</g></svg>`;
    }
    if (v === 'completa') {
      return `<svg class="nv-marca nv-marca-completa${anima}" viewBox="-1000 -800 7500 940" role="img" aria-label="${esc(rot)}">
        <g class="nv-marca-simbolo" transform="translate(-1100 -790) scale(8)">${SIMBOLO()}</g>
        <path class="nv-marca-letras" d="${LETRAS_MEADA}"/>
        <g transform="translate(4708 0)">${RABO}</g></svg>`;
    }
    return `<svg class="nv-marca nv-marca-curta${anima}" viewBox="-20 -800 1900 940" role="img" aria-label="${esc(rot)}">
      <path class="nv-marca-letras" d="${LETRAS_FIO}"/>${RABO}</svg>`;
  }


  // ---------- Varal: o fio em pé, com plaquinhas penduradas por um fiozinho curto ----------
  // Três trechos de distância: perto (fio firme, nó cheio), médio (fio ondulando), longe (fio frouxo e tracejado, com barriga).
  const TORTO = { perto: 0.7, medio: 1.1, longe: 1.5 };
  const LINHA_VARAL = { perto: 'M8 0 L8 100', medio: 'M8 0 C 4 12, 12 25, 8 37 S 4 62, 8 75 S 12 88, 8 100', longe: 'M8 0 C 8 22, 15 42, 14 58 C 13 78, 8 88, 8 100' };
  // Espaço entre os nós pela raiz do tempo (a mesma escala do fio do Painel): os vazios encolhem.
  const espacoDias = (d) => Math.round(Math.min(52, 8 + 9 * Math.sqrt(Math.max(0, d || 0))));
  const linhaVaral = (dist) => `<svg class="nv-varal-linha" viewBox="0 0 16 100" preserveAspectRatio="none" aria-hidden="true">${la('vem', LINHA_VARAL[dist] || LINHA_VARAL.perto, { fino: dist === 'longe' })}</svg>`; // lã cinza; a distância é o formato (esticado, ondulado, frouxo)
  /** Varal. hoje: rótulo do novelo no topo (true = "hoje"). destaque: {dia, html, rotulo} = trecho lima até um nó com laço preso ao cartão.
      trechos: [{nome, dist:'perto'|'medio'|'longe', itens:[{dia, html, no}]}]; dia = dias a partir de hoje (só pro espaço); no = o nó ('no' laço, 'vem' conta). */
  function varal(o) {
    o = o || {}; let ultimo = 0, k = 0;
    const topo = o.hoje ? `<div class="nv-varal-hoje">${novelo({ tamanho: 'sm' })}<span class="nv-varal-rot">${esc(o.hoje === true ? 'hoje' : o.hoje)}</span></div>` : '';
    const dest = o.destaque ? `<div class="nv-varal-destaque" style="--gap:${espacoDias(o.destaque.dia)}px"><i class="nv-varal-reta is-ativo ${la('foi')}" aria-hidden="true"></i><i class="nv-varal-reta ${la('vem')}" aria-hidden="true"></i><span class="nv-varal-laco" aria-hidden="true">${NOS[o.destaque.no] || NOS.no}</span><i class="nv-varal-elo ${la('foi')}" aria-hidden="true"></i><div class="nv-varal-cartao">${o.destaque.html}</div></div>` : '';
    if (o.destaque) ultimo = o.destaque.dia || 0;
    const trechos = (o.trechos || []).filter((tr) => tr.itens && tr.itens.length).map((tr) => { const dist = TORTO[tr.dist] ? tr.dist : 'perto';
      return `<section class="nv-varal-trecho is-${dist}">${linhaVaral(dist)}${tr.nome ? `<span class="nv-varal-rot">${esc(tr.nome)}</span>` : ''}${tr.itens.map((it) => {
        const gap = espacoDias((it.dia || 0) - ultimo), torto = ((k++ % 2) ? 1 : -1) * TORTO[dist]; ultimo = it.dia || 0;
        return `<div class="nv-varal-item" style="--gap:${gap}px;--torto:${torto}deg"><span class="nv-varal-no" aria-hidden="true">${NOS[it.no] || NOS.no}</span><svg class="nv-varal-cordao" viewBox="0 0 22 14" aria-hidden="true">${la('vem', 'M1 3 C 9 3, 13 7, 21 12', { fino: true })}</svg><div class="nv-varal-placa">${it.html}</div></div>`; }).join('')}</section>`; }).join('');
    return `<div class="nv-varal ${o.cls || ''}">${topo}${dest}${trechos}</div>`;
  }
  // As plaquinhas balançam de leve ao rolar (só com movimento ligado).
  let balancaT = null;
  if (typeof window !== 'undefined') window.addEventListener('scroll', () => {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.querySelectorAll('.nv-varal, .pt-varal').forEach((v) => v.classList.add('is-balanca'));
    clearTimeout(balancaT); balancaT = setTimeout(() => document.querySelectorAll('.nv-varal.is-balanca, .pt-varal.is-balanca').forEach((v) => v.classList.remove('is-balanca')), 900);
  }, { passive: true });

  // ---------- Ponta: fio solto pendurado, ponta desfiada; o comprimento é o tempo da tarefa ----------
  const compPonta = (min) => Math.round(Math.max(22, Math.min(80, 14 + (min || 15) * 0.95))); // 15 min ≈ 28px, 60 min ≈ 71px
  const compEspera = (dias) => Math.round(12 + 34 * Math.min(1, Math.sqrt(Math.max(0, dias || 0) / 21))); // anotada hoje 12px, uma semana 32px, três semanas ou mais 46px: cresce e para
  const FIAPO = (x, y) => `<path class="nv-ps-fiapo" d="M${x} ${y} q-2.5 4 -3.5 9 M${x} ${y} q0.5 5 0 10 M${x} ${y} q2.5 4 3.5 8.5"/>`;
  /** O fim desfiado, quando a plaquinha fica no meio do fio. */
  const fiapo = (cabe) => `<svg class="nv-pontafim ${cabe ? 'is-cabe' : ''}" viewBox="0 0 16 11" aria-hidden="true">${FIAPO(8, 0)}</svg>`;
  /** Ponta solta. min: duração (15 curta, 60 comprida) ou comp: comprimento em px (compEspera). cabe: lima (cabe no tempo livre de agora). inteira:false = sem o desfiado. */
  function pontaSolta(o) {
    o = o || {}; const L = o.comp || compPonta(o.min);
    if (o.inteira === false) return `<svg class="nv-pontasolta ${o.cabe ? 'is-cabe' : ''} ${o.cls || ''}" viewBox="0 0 16 ${L}" style="height:${L}px" aria-hidden="true">${la(o.cabe ? 'foi' : 'vem', `M8 0 C 6 ${Math.round(L * 0.35)}, 10.5 ${Math.round(L * 0.65)}, 8 ${L}`, { cls: 'nv-ps-fio' })}</svg>`;
    return `<svg class="nv-pontasolta ${o.cabe ? 'is-cabe' : ''} ${o.cls || ''}" viewBox="0 0 16 ${L + 11}" style="height:${L + 11}px" aria-hidden="true">${la(o.cabe ? 'foi' : 'vem', `M8 0 C 6 ${Math.round(L * 0.35)}, 10.5 ${Math.round(L * 0.65)}, 8 ${L}`, { cls: 'nv-ps-fio' })}${FIAPO(8, L)}</svg>`;
  }

  // ---------- Amarrar: a ponta sobe, entra no vão do fio de hoje e vira nó ----------
  /** de: elemento de onde a ponta sai; para: o vão. o.min: comprimento da ponta; o.aoFim: depois do nó. Reduzir movimento: só o nó. */
  function amarrar(de, para, o) {
    o = o || {}; const fim = () => { if (o.aoFim) o.aoFim(); };
    const r2 = para && para.getBoundingClientRect && para.getBoundingClientRect(); if (!r2) { fim(); return; }
    const calmo = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    const no = document.createElement('div'); no.className = 'nv-amarra-no'; no.innerHTML = NOS.ok;
    no.style.left = (r2.left + r2.width / 2 - 14) + 'px'; no.style.top = (r2.top + r2.height / 2 - 14) + 'px';
    const daNo = () => { document.body.appendChild(no); const a = calmo || !no.animate ? null : no.animate([{ transform: 'scale(.2)', opacity: 0 }, { transform: 'scale(1.25)', opacity: 1, offset: 0.6 }, { transform: 'scale(1)', opacity: 1 }], { duration: 380, easing: 'ease-out' });
      setTimeout(() => { no.remove(); fim(); }, (a ? 380 : 0) + 520); };
    const r1 = de && de.getBoundingClientRect && de.getBoundingClientRect();
    if (calmo || !r1 || !document.body.animate) { daNo(); return; }
    const voa = document.createElement('div'); voa.className = 'nv-amarra-ponta'; voa.innerHTML = pontaSolta({ min: o.min, cabe: true });
    voa.style.left = (r1.left + r1.width / 2 - 8) + 'px'; voa.style.top = r1.top + 'px'; document.body.appendChild(voa);
    const dx = r2.left + r2.width / 2 - (r1.left + r1.width / 2), dy = r2.top + r2.height / 2 - r1.top;
    voa.animate([{ transform: 'translate(0,0) rotate(0deg)' }, { transform: `translate(${dx * 0.45}px,${dy * 0.45 - 36}px) rotate(-18deg)`, offset: 0.55 }, { transform: `translate(${dx}px,${dy}px) rotate(0deg) scale(.55)`, opacity: 0.4 }], { duration: 640, easing: 'cubic-bezier(.3,.7,.3,1)' })
      .onfinish = () => { voa.remove(); daNo(); };
  }


  // ---------- Cair: soltou, a plaquinha larga o fio e cai ----------
  function cair(el) {
    if (!el || !el.getBoundingClientRect || !document.body.animate || (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    const r = el.getBoundingClientRect(), g = el.cloneNode(true); g.setAttribute('aria-hidden', 'true'); g.querySelectorAll('[id]').forEach((x) => x.removeAttribute('id'));
    Object.assign(g.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', margin: '0', zIndex: '60', pointerEvents: 'none', animation: 'none' }); g.classList.add('nv-caindo'); document.body.appendChild(g);
    const cai = window.innerHeight - r.top + 40;
    g.animate([{ transform: 'translateY(0) rotate(0deg)', opacity: 1 }, { transform: 'translateY(-10px) rotate(-3deg)', opacity: 1, offset: 0.18 }, { transform: `translateY(${Math.round(cai * 0.45)}px) rotate(7deg)`, opacity: 0.95, offset: 0.62 }, { transform: `translateY(${Math.round(cai)}px) rotate(16deg)`, opacity: 0.5 }], { duration: 780, easing: 'cubic-bezier(.45,.05,.75,.6)' }).onfinish = () => g.remove();
    setTimeout(() => g.remove(), 1100);
  }

  // ---------- Lã: a gramática do fio (uma lã só pra todo fio do app) ----------
  // Mesmo traço, espessura e torção do fio do Painel. Estados: vem (cinza, o que não chegou), foi (lima, o que passou ou foi feito),
  // dentro (roxo, dentro de uma tarefa longa ou janela), reta (terracota, reta final). O agora é o novelo.
  // Apagado vale só pra texto e plaquinha: a cor do fio nunca apaga.
  const LA_ESTADOS = { vem: 1, foi: 1, dentro: 1, reta: 1 };
  /** Novelo.la(estado, d, o): com `d`, devolve os dois traços SVG (lã + torção); sem `d`, a classe pra uma linha em HTML (fundo torcido).
      o.fino: o "longe" do Varal (mais fino, sem virar pontilhado). o.attrs: atributos extras nos paths (clip-path etc.). */
  function la(estado, d, o) {
    o = o || {}; const e = LA_ESTADOS[estado] ? estado : 'vem', cls = `la-${e}${o.fino ? ' la-fino' : ''}${o.cls ? ' ' + o.cls : ''}`;
    if (d == null) return `nv-la-fundo ${cls}`;
    const at = o.attrs || '';
    return `<path class="nv-la ${cls}" d="${d}" ${at}/><path class="nv-la-torcido ${cls}" d="${d}" ${at}/>`;
  }

  window.Novelo = Object.assign(window.Novelo || {}, { desenho: DESENHO, nos: NOS, folga: FOLGA, ponta: PONTA, novelo, contas, cresce, semana, semanaEnrolada, enrolar, vazio, esc, eco, dica, virada, falaBaixa: baixa, viradaAberta: () => !!viradaAtual, marca, varal, pontaSolta, amarrar, cair, fiapo, compPonta, compEspera, espacoDias, la });
})();

/* Novelo DS — catálogo. Toda peça oficial do sistema: camada, classe, variantes, estados e onde aparece no fio.
   Uma peça nova entra aqui (e no Novelo DS) antes de ir pra uma tela. Lido pelos testes e pelo DS. */
(function () {
  const P = (nome, classe, o) => Object.assign({ nome, classe, camada: 'primitiva' }, o);
  const C = (nome, classe, o) => Object.assign({ nome, classe, camada: 'componente' }, o);
  const F = (nome, classe, o) => Object.assign({ nome, classe, camada: 'fio' }, o);
  const catalogo = [
    // Primitivas (novelo/primitivas.css)
    P('Botao', 'nv-btn', { variantes: ['nv-btn-principal', 'nv-btn-secundario', 'nv-btn-quieto'], estados: ['disabled (vazado, tracejado)', ':focus-visible'], regra: 'Um principal por tela, 56px; os outros 48px.' }),
    P('TrioAcoes', 'nv-trio', { variantes: ['cartão', 'rodapé de folha'], onde: ['Cartão do agora', 'Folhas'] }),
    P('Chip', 'nv-chip', { variantes: ['área (area-*/cor-*)', 'is-cheio', 'is-filtro', 'is-selecionado', 'is-escolha'], props: ['área'] }),
    P('Toggle', 'nv-toggle', { estados: ['aria-pressed'] }),
    P('Stepper', 'nv-stepper', { props: ['valor', 'mín', 'máx'] }),
    P('Avatar', 'nv-avatar', { variantes: ['is-pequeno'] }),
    P('ItemLista', 'nv-lista + nv-linha', { variantes: ['nv-linha-icone', 'nv-linha-valor'], estados: ['is-desligado'] }),
    P('Folha', 'nv-folha + nv-veu', { estados: ['puxando', 'soltou'], regra: 'Tudo que abre por cima do quadro; ação principal no rodapé.' }),
    P('Aviso', 'nv-aviso', { variantes: ['com Desfazer'] }),
    P('Horario', 'nv-horario', {}),
    P('Campo', 'campo', { variantes: ['campo pequeno', 'select', 'textarea'], props: ['rot (rótulo)'] }),
    P('Link', 'link', { variantes: ['link-quieto', 'link-perigo', 'links-cartao'] }),
    // Componentes (novelo/componentes.css + telas)
    C('Cartao', 'nv-card', { estados: ['agora', 'vem', 'passou', 'feito', 'sem data', 'outro dia', 'fixo'], props: ['tarefa', 'ação principal', 'linha do quando'], regra: 'Um cartão só em todo lugar (vCartao).' }),
    C('FaceCartao', 'nv-card (face)', { props: ['selo de origem', 'por que agora'] }),
    C('Quando', 'gaveta do Quando', { variantes: ['Agora', 'Hoje às', 'Amanhã', 'Escolher dia', 'Toda semana', 'Sem data'], regra: 'Rotina pergunta Só hoje ou Sempre.' }),
    C('FichaEtapas', 'ficha em-etapas', { estados: ['1 O que é', '2 Quando', '3 Dia e hora', '4 Por que e como começar', '5 Ajudas'], usa: ['Etapas do fio'] }),
    C('LinhaAgenda', 'fl', { estados: ['ok', 'pulou', 'agora', 'vem', 'fixo', 'reorganizar'], usa: ['No'] }),
    C('Kit', 'nv-kit-grid + nv-item', { estados: ['is-ok', 'is-extra', 'fogo ligado', 'falta', 'pronto'], usa: ['Contas', 'Mochila'] }),
    C('BarraTempo', 'nv-barra', { variantes: ['is-tocavel'] }),
    C('Meta', 'nv-missao', { estados: ['is-pausada', 'completa'], usa: ['Cresce', 'Contas'] }),
    C('TimerCozinha', 'nv-timer', { variantes: ['tipo-maquina'] }),
    C('Baseado', 'nv-baseado', {}),
    C('Widget', 'nv-widget', { variantes: ['4 tamanhos', 'is-discreto'] }),
    C('Horizonte', 'hz-*', { variantes: ['rodapé do Painel', 'tela No horizonte (varal)'] }),
    C('MedidorCarga', 'nv-carga', { estados: ['is-leve', 'is-cheia', 'is-estourada'] }),
    C('FaixaFogo', 'nv-fogo', {}),
    C('Sugestao', 'sug-*', {}),
    // Família Fio (novelo/fio.css + novelo/novelo.js)
    F('Novelo', 'nv-novelo', { variantes: ['is-sm (20px)', 'md (24px, --tam)', 'is-lg (88px)'], estados: ['girando', 'is-parado'], props: ['ponta'], js: 'Novelo.novelo()', onde: ['Fio do bloco (o agora)', 'Sinal das abertas', 'Fim do dia', 'Etapas', 'Vazios'] }),
    F('No', 'k-*', { estados: ['ok (nó com laço)', 'agora (agulha)', 'pulou (frouxo)', 'deixado', 'vem (solto)', 'no (laço da hora fixa)'], js: 'Novelo.nos' }),
    F('Folga', 'fio-folga', { variantes: ['h', 'v'], js: 'Novelo.folga' }),
    F('Ponta', 'nv-novelo-ponta / pt-no', { onde: ['Pontas soltas', 'Fim do dia'], js: 'Novelo.ponta' }),
    F('FioDoBloco', 'fio-real', { estados: ['nós na hora', 'novelo = agora', 'reta final', 'bloco vazio'], onde: ['Painel'] }),
    F('Contas', 'nv-contas', { props: ['total (até 12)', 'feitos', 'atual', 'rótulo'], estados: ['is-amarrado'], js: 'Novelo.contas()', onde: ['Kit', 'Metas'] }),
    F('Etapas', 'et-pontos', { estados: ['on', 'is-atual (novelo)'], onde: ['Ficha', 'O +'] }),
    F('Cresce', 'nv-cresce', { props: ['pct', 'completo'], js: 'Novelo.cresce()', onde: ['Metas'] }),
    F('Semana', 'nv-semana', { props: ['dias: rótulo, n, hoje, futuro'], js: 'Novelo.semana()', onde: ['Sua semana'] }),
    F('Vazio', 'nv-vazio', { props: ['título', 'texto', 'ação'], js: 'Novelo.vazio()', onde: ['Pontas soltas', 'Metas', 'Sua semana'] }),
    F('SinalAtivas', 'novelo-sinal', { estados: ['is-parado', 'is-passou'], onde: ['acima da barra'] }),
    F('FimDoDia', 'novelo-fim', { onde: ['Painel, depois da última tarefa'] }),
    // A fala do fio (COMUNICACAO §2 e §4): minúscula, curta, uma por momento
    F('Eco', 'nv-eco nv-fala', { estados: ['aparece', 'is-saindo (~2s)'], props: ['texto', 'alvo (nó ou chip)'], js: 'Novelo.eco(texto, alvo)', regra: 'Resposta curta ao toque, presa ao nó/chip; mora no body, por cima de folha e aviso; some em ~2s.', onde: ['Feito'] }),
    F('Dica', 'nv-dica', { props: ['id', 'texto', 'porque', 'ação'], js: 'Novelo.dica({...})', regra: 'Uma por vez no Painel, com o porquê e "Agora não"; recusada não volta no mesmo dia.', onde: ['Painel (tempo livre com ponta que cabe)'] }),
    F('Marca', 'nv-marca', { estados: ['curta', 'completa', 'icone', 'silhueta', 'is-anima'], props: ['variante', 'anima'], js: "Novelo.marca({variante: 'curta'})", regra: 'Curta dentro do app (topo, widget); completa só na abertura e no primeiro uso; ícone no launcher; silhueta (uma cor) na barra de notificação. Fio roxo (o que já foi) vira limão na pontinha (o que se puxa agora). No tema claro a pontinha fica roxa.', onde: ['ainda não aplicada'] }),
    F('Lã', 'nv-la', { estados: ['vem', 'foi', 'dentro', 'reta', 'fino'], props: ['estado', 'd (SVG) ou nada (classe pra linha HTML)', 'fino'], js: "Novelo.la('foi', 'M0 10 L100 10')", regra: 'A gramática do fio: uma lã só, com o traço, a espessura e a torção do fio do Painel. vem = cinza (o que não chegou), foi = lima torcida (o que passou ou foi feito), dentro = roxa (dentro de uma tarefa longa ou janela, correndo junto do fio a janela toda), reta = terracota (reta final). O agora é o novelo. Apagado vale só pra texto e plaquinha: a cor do fio nunca apaga. Distância pelo formato (esticado, ondulado, frouxo com barriga), nunca pontilhado de gráfico.', onde: ['Painel', 'Agenda', 'No horizonte (Varal)', 'Pontas soltas (Ponta, vão de hoje)', 'Registro (ritmo, limite)', 'Tua semana'] }),
    F('Varal', 'nv-varal', { estados: ['perto', 'medio', 'longe', 'destaque', 'is-balanca'], props: ['hoje', 'destaque {dia, html}', 'trechos [{nome, dist, itens [{dia, html}]}]'], js: "Novelo.varal({ hoje: true, destaque, trechos })", regra: 'Fio em pé com plaquinhas penduradas por um fiozinho curto, levemente tortas. Perto: fio firme e nó cheio. Médio: fio ondulando, plaquinha um pouco apagada. Longe: fio frouxo e tracejado, com barriga, nó tracejado. Espaço entre os nós pela raiz do tempo. Plaquinhas balançam de leve ao rolar.', onde: ['No horizonte'] }),
    F('Ponta', 'nv-pontasolta', { estados: ['normal', 'is-cabe'], props: ['min', 'comp', 'cabe', 'inteira'], js: 'Novelo.pontaSolta({ comp: Novelo.compEspera(7), cabe: true })', regra: 'Fio solto pendurado, com o fim desfiado. Nas Pontas soltas, o comprimento cresce com a espera e para em três semanas, sem número e sem cor de alerta. Lima só no que cabe agora.', onde: ['Pontas soltas'] }),
    F('Cair', 'nv-caindo', { estados: ['caindo'], props: ['el'], js: 'Novelo.cair(el)', regra: 'Soltou uma ponta: a plaquinha larga o fio e cai. Com reduzir movimento, só some.', onde: ['Pontas soltas'] }),
    F('Amarrar', 'nv-amarra-no', { estados: ['voando', 'nó'], props: ['de', 'para', 'min', 'aoFim'], js: 'Novelo.amarrar(pontaEl, vaoEl, { aoFim })', regra: 'A ponta sobe, entra no vão do fio de hoje e vira nó. Com reduzir movimento, só aparece o nó.', onde: ['Pontas soltas (Amarrar agora)'] }),
    F('Virada', 'nv-virada', { estados: ['nó final', 'enrola', 'is-saindo'], props: ['frase', 'próximo'], js: 'Novelo.virada({frase, proximo})', regra: 'Fim de bloco, fim do dia, meta fechada; some sozinha (~5s) ou com Ok; uma de cada vez.', onde: ['Painel (fim da manhã)'] }),
  ];
  window.Novelo = Object.assign(window.Novelo || {}, { catalogo });
})();
